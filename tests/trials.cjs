const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
   const mobile=file.includes('phone');
   const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
   const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.setDefaultTimeout(5000);
   await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=962;Math.random=()=>((seed=seed*16807%2147483647)/2147483647)});
   const press=s=>mobile?page.tap(s):page.click(s);
   const shot=async n=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+n+'.png'})};
   await page.goto(pathToFileURL('dist/'+file+'.html').href);
   await page.evaluate(()=>{
    startGame('normal');resetWaveQueues();
    const g=gameData;
    g.isWaveActive=false;g.waveStartTime=Date.now()-10000;g.skillPoints=50;
    fieldOps.log().prefs={manual:true};
    g.deltaTime=.05;updateStep();
    if(g.currentWave!==1||g.skillPoints!==50||!saveSession())throw Error('manual wave');
    resumeSession(1);
    if(!fieldOps.log().prefs.manual)throw Error('manual restored');
    changeGameState('menu');
    window.snapshot=localStorage.getItem(slotKey(1));
    window.originalAwards=JSON.stringify(g.achievements);
   });
   await press('#home-workshop');await press('[data-tab=trials]');
   await press('[data-trial=forge]');await press('#trial-waves button:last-child');
   await press('.trial-units span');
   assert.match(await page.innerText('.enemy-advice'),/过热/);
   assert.equal(await page.locator('.enemy-advice button').count(),0);
   await shot('trial-tip');await press('.trial-units span');
   await shot('trials');
   if(mobile){await page.setViewportSize({width:844,height:390});await shot('trials-wide');await page.setViewportSize({width:390,height:844})}
   await press('[data-trial=bend]');await press('#trial-play');await press('#trial-brief summary');
   await page.locator('#trial-brief .trial-units').first().waitFor({state:'visible'});
   await page.evaluate(()=>renderGame());await shot('brief');
   await press('#trial-brief .trial-units span:has-text("极速士兵")');
   await press('#trial-brief .enemy-advice button');
   assert.equal(await page.inputValue('#cov-type'),'ice');
   assert.match(await page.innerText('#field-ops header small'),/试炼 1\/3/);
   await press('#field-ops header button');
   page.once('dialog',d=>d.dismiss());await press('#trial-back');
   assert.equal(await page.evaluate(()=>trials.active().id),'bend');
   page.once('dialog',d=>d.accept());await press('#trial-retry');
   assert.ok(await page.evaluate(()=>gameData.isPaused&&trials.number()===1));
   page.once('dialog',d=>d.accept());await press('#trial-back');
   await press('#trial-play');
   const results=await page.evaluate(()=>{
    const g=gameData,check=(v,m)=>{if(!v)throw Error(m)};
    const strategies={
     bend:[['energy',6,3],['energy',7,4],['energy',5,4]],
     sky:[['anti-air',8,5],['anti-air',9,6],['energy',8,6],['energy',9,5]],
     armor:[['energy',4,4],['rapid',4,5],['energy',6,4],['laser',6,5],['energy',6,6],['energy',7,5]],
     frost:[['flame',7,4],['energy',5,4],['laser',6,4],['energy',8,4],['rapid',8,6],['energy',6,6],['energy',7,6]],
     echo:[['anti-air',8,5],['energy',5,5],['energy',7,5],['energy',9,5],['energy',11,5],['energy',5,4],['energy',7,4],['energy',9,4],['energy',11,4],['laser',7,6],['rapid',9,6]],
     forge:[['anti-air',8,4],['anti-air',9,6],['energy',7,4],['energy',6,4],['energy',6,6],['energy',7,6],['energy',8,6],['energy',9,4],['energy',10,4],['energy',10,6],['laser',8,3],['rapid',9,7],['energy',5,4],['energy',5,6],['energy',10,5],['energy',11,6]]
    };
    soundManager.playSound=()=>{};
    const out=[];
    for(const [id,plan] of Object.entries(strategies)){
      if(!trials.active()){
        frontier.show('trials');document.querySelector('[data-trial="'+id+'"]').click();document.getElementById('trial-play').click();
      }
      const s=trials.active();check(s.id===id&&g.isPaused&&g.currentWave===s.wave,'start '+id);
      check(!saveSession()&&g.money===s.gold&&nextWaveBtn.disabled,'practice isolation');
      startWaveEarly();check(g.currentWave===s.wave,'overlap');
      for(const [type,x,y] of plan){
        const tiles=Array.from({length:216},(_,i)=>[i%18,Math.floor(i/18)]);
        const dist=([a,b])=>Math.hypot(x-a,y-b);
        const cell=tiles.filter(([a,b])=>!g.blockedCells.has(a+','+b)).sort((a,b)=>dist(a)-dist(b))[0];
        g.selectedTower=type;const count=g.towers.length;placeTower(...cell);
        check(g.towers.length===count+1,'bad tile '+id+' '+x+','+y);
      }
      clearBuildChoice();
      const spend=()=>{
        const towers=g.towers.filter(t=>t.type!=='flame');
        for(let i=0;i<500;i++){
          const t=towers.filter(t=>t.level<50).sort((a,b)=>a.level-b.level)[0];
          if(!t)return;
          const cost=towerUpgradeCost(t);
          if(g.money<cost||g.gameStats.moneySpent+cost>(s.budget||Infinity))break;
          g.money-=cost;t.invested+=cost;g.gameStats.moneySpent+=cost;upgradeBy(t,1);
        }
      };
      for(const skill of g.skills)skill.auto=true;
      spend();pauseBtn.click();
      let waves=0;
      for(const wave of s.waves){
        const actual={};
        const queued=[...endlessQueues].flatMap(b=>b.groups.flatMap(r=>r.queue));
        for(const m of [...g.monsters,...queued])actual[m.type]=(actual[m.type]||0)+1;
        check(Object.keys(wave).length===Object.keys(actual).length&&Object.keys(wave).every(k=>wave[k]===actual[k]),'roster '+id+' '+JSON.stringify(actual));
        if(wave.boss)check(g.currentBoss.form===s.form,'form');
        for(let i=0;i<9000&&g.gameState==='game'&&g.isWaveActive;i++){
          g.deltaTime=.05;updateGame();
          if(g.isPaused)throw Error('unwanted pause');
        }
        waves++;
        if(g.gameState!=='game')break;
        check(!g.isWaveActive&&!nextWaveBtn.disabled,'stalled '+id);
        spend();startNextWave();
      }
      const stars=JSON.parse(localStorage.getItem(sessionKey+'.trials.v1')||'{}')[id]?.stars||0;
      out.push([id,waves,g.gameState,stars,g.currentGameDamageTaken,g.gameStats.moneySpent]);
      check(!localStorage.getItem(sessionKey+'.career.v1')&&!localStorage.getItem(sessionKey+'.history'),'career leak');
      if(id!=='forge'){
        document.querySelector('#victory-screen footer button:last-child').click();
        check(g.gameState==='game'&&g.isPaused&&trials.number()===1&&trials.active().id!==id,'next stage');
      }
    }
    return out;
   });
   console.log(file,JSON.stringify(results));await shot('trial-result');
   assert.ok(results.every(r=>r[3]===3));
   await press('#victory-screen .report-home');await shot('trial-stars');
   await page.evaluate(()=>{
     if(localStorage.getItem(slotKey(1))!==window.snapshot||JSON.stringify(gameData.achievements)!==window.originalAwards||frontier.practice)throw Error('restore');
     document.getElementById('trial-play').click();
     damageCore(200);gameData.isGameOver=true;changeGameState('game-over');
     if(!document.querySelector('#game-over-screen .trial-result')||JSON.parse(localStorage.getItem(sessionKey+'.trials.v1')).forge.stars!==3)throw Error('score lost');
     document.querySelector('#game-over-screen #restart-game').click();
     if(!gameData.isPaused||trials.number()!==1||gameData.coreHealth!==100)throw Error('retry');
     changeGameState('menu');resumeSession(1);
     if(frontier.practice||gameData.selectedMap!=='classic'||!fieldOps.log().prefs.manual)throw Error('slot restore');
   });
   assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
