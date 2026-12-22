const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.addInitScript(()=>{
        window.requestAnimationFrame=()=>0;
        let seed=962;Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
      });
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        startGame('easy');changeGameState('menu');
        document.getElementById('rogue-toggle').click();
        gameData.selectedMap='spiral';gameData.challengeMode='climate';
        window.saved={slot:localStorage.getItem(sessionKey),random:mapConfigs.random,ach:JSON.stringify(gameData.achievements)};
      });
      const press=s=>mobile?page.tap(s):page.click(s);
      await press('#home-workshop');await press('[data-tab=gauntlet]');
      await page.selectOption('#gauntlet-map','classic');await press('#gauntlet-play');
      await press('#relic-list summary');
      await page.waitForFunction(()=>document.querySelector('#relic-list section').textContent.includes('时隙'),null,{polling:40});
      const result=await page.evaluate(()=>{
        const g=gameData,check=(x,msg)=>{if(!x)throw Error(msg)};
        check(g.isPaused&&!g.rogue&&!saveSession()&&g.difficulty==='normal','startup');
        function build(type,x,y){
          const count=g.towers.length;
          g.selectedTower=type;placeTower(x,y);
          check(g.towers.length===count+1,'build '+type);
        }
        for(const x of [5,6,7])for(const y of [3,4])build('energy',x,y);
        build('anti-air',9,6);
        for(const skill of g.skills)skill.auto=true;
        clearBuildChoice();pauseBtn.click();
        const forms=[];
        for(let w=1;w<=12;w++){
          check(g.currentWave===w&&waveDisplay.textContent===w+'/12'&&nextWaveBtn.disabled,'HUD '+w);
          startNextWave();check(g.currentWave===w,'overlap');
          const queue=[...endlessQueues].flatMap(b=>b.groups.flatMap(r=>r.queue));
          const units=[...g.monsters,...queue];
          check(units.filter(m=>m.type==='boss').length===1&&g.currentBoss.form===Object.keys(atlas.forms)[(w-1)%6],'boss');
          forms.push(g.currentBoss.form);
          for(const [id,n] of Object.entries(frontier.escort()))check(units.filter(m=>m.type===id).length===n,'escort '+id);
          for(let i=0;i<500;i++){
            const t=g.towers.filter(t=>t.level<50).sort((a,b)=>a.level-b.level)[0];
            if(!t||towerUpgradeCost(t)>g.money)break;
            const price=towerUpgradeCost(t);
            g.money-=price;t.invested+=price;g.gameStats.moneySpent+=price;upgradeBy(t,1);
          }
          for(let i=0;i<10000&&g.isWaveActive&&g.gameState==='game';i++){g.deltaTime=.05;updateGame()}
          if(w===12)break;
          check(g.gameState==='game'&&!g.isWaveActive&&!nextWaveBtn.disabled,'battle '+w+' '+g.gameState);
          g.waveStartTime=Date.now()-20000;const clock=g.skillClock;updateGame();
          check(g.currentWave===w&&g.skillClock===clock,'manual wait');
          nextWaveBtn.click();
        }
        check(g.gameState==='victory'&&g.currentWave===12,'failed at '+g.currentWave);
        check(localStorage.getItem(sessionKey)===saved.slot&&!localStorage.getItem(sessionKey+'.history'),'save leak');
        const hp=g.coreHealth;
        document.getElementById('victory-restart').click();
        check(g.currentWave===1&&g.isPaused&&g.currentBoss.form==='铁壁','restart');
        changeGameState('menu');
        check(g.selectedMap==='spiral'&&g.challengeMode==='climate'&&g.waveSettings.endlessMode&&mapConfigs.random===saved.random,'map leak');
        check(document.getElementById('rogue-toggle').getAttribute('aria-pressed')==='true'&&JSON.stringify(g.achievements)===saved.ach,'settings leak');
        return {forms,hp};
      });
      assert.deepEqual(errors,[]);console.log(file,JSON.stringify(result));await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
