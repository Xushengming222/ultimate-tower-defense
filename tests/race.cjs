const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      page.setDefaultTimeout(5000);
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        startGame('easy');changeGameState('menu');
        gameData.selectedMap='spiral';gameData.challengeMode='climate';
        window.saved={slot:localStorage.getItem(sessionKey),ach:JSON.stringify(gameData.achievements)};
      });
      const press=s=>mobile?page.tap(s):page.click(s);
      await press('#home-workshop');await press('[data-tab=race]');
      const shot=async name=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+name+'.png'})};
      await press('[data-course=compass]');await press('#race-waves button:last-child');
      await shot('race');
      for(const [width,height] of mobile?[[320,568],[740,360],[390,844]]:[[1440,900]]){
        await page.setViewportSize({width,height});
        assert.ok(await page.evaluate(()=>['#workshop nav','#workshop main'].every(s=>{
          const node=document.querySelector(s);return node.scrollWidth<=node.clientWidth+1&&node.clientHeight>(s.endsWith('nav')?32:100);
        })),'overflow '+width);
        if(width===740)await shot('race-wide');
      }
      await press('[data-course=classic]');await press('#race-play');
      await press('#pause-btn');await press('#wave-status');
      await page.locator('#relic-list .trial-units').first().waitFor({state:'visible'});
      await shot('race-brief');
      const result=await page.evaluate(()=>{
        const g=gameData,check=(x,msg)=>{if(!x)throw Error(msg)};
        soundManager.playSound=()=>{};
        const out=[];
        const plans={
          classic:[[4,1],[5,1],[6,1],[5,3],[6,3],[7,3],[7,4],[6,4]],
          tide:[[8,5,'anti-air'],[9,6,'anti-air'],[5,3],[6,4],[6,3],[6,5],[7,5],[11,8],[11,7],[11,6],[10,6],[10,8]],
          compass:[[8,4,'anti-air'],[9,6,'anti-air'],[7,4],[6,4],[6,6],[7,6],[8,6],[9,4],[10,4],[10,6],[8,3,'rapid'],[9,7,'rapid'],[5,4],[5,6],[10,5],[11,6]]
        };
        function run(speed,overlap,defend=true){
          const s=race.active(),id=s.map;
          check(g.skillClock===0&&race.score()===0&&g.isPaused&&!saveSession()&&g.money===s.gold,'new race');
          check(!g.waveSettings.endlessMode&&g.currentWave===1&&waveDisplay.textContent==='1/'+s.waves.length,'settings');
          g.deltaTime=5;updateGame();check(!g.skillClock&&g.monsters.length===1,'pause');
          if(speed===8&&overlap===1){
            pauseBtn.click();g.gameSpeed=8;createUltimateEffect(1);
            for(const dt of [.016,.024,.010,.05,.025]){g.deltaTime=dt;updateGame()}
            check(g.skillClock===1000&&g.monsters.length===4,'irregular frames');
            check(Math.abs(g.effects.find(e=>e.type==='ultimate_wave'&&e.wave===0).lifetime-.5)<1e-8,'ultimate clock');
            pauseBtn.click();g.deltaTime=30;updateGame();check(g.skillClock===1000,'mid-race pause');
            startGame('normal');check(g.isPaused&&race.score()===0,'reset carry');
          }
          if(defend)for(const [x,y,type='energy'] of plans[id]){
            const tiles=Array.from({length:216},(_,i)=>[i%18,Math.floor(i/18)]);
            const dist=([a,b])=>Math.hypot(x-a,y-b);
            const cell=tiles.filter(([a,b])=>!g.blockedCells.has(a+','+b)).sort((a,b)=>dist(a)-dist(b))[0];
            const n=g.towers.length;g.selectedTower=type;placeTower(...cell);
            check(g.towers.length===n+1,id+' tile '+x+','+y);
          }
          clearBuildChoice();
          for(const skill of g.skills)skill.auto=true;
          function spend(){
            for(let i=0;i<500;i++){
              const t=g.towers.filter(t=>t.level<50).sort((a,b)=>a.level-b.level)[0];
              if(!t||towerUpgradeCost(t)>g.money)break;
              const price=towerUpgradeCost(t);
              g.money-=price;t.invested+=price;g.gameStats.moneySpent+=price;upgradeBy(t,1);
            }
          }
          spend();
          pauseBtn.click();g.gameSpeed=speed;
          let wave=0;
          for(let i=0;i<30000&&g.gameState==='game';i++){
            if(wave!==g.currentWave){
              if(overlap)for(let j=1;j<overlap;j++)startNextWave();
              wave=g.currentWave;spend();
              if(wave===s.waves.length){startNextWave();check(g.currentWave===wave&&nextWaveBtn.disabled,'wave limit')}
            }
            g.deltaTime=.05/speed;updateGame();
            if(i===0)check(g.skillClock===50,'clock');
          }
          const leaks=Object.values(fieldOps.log().breaches).reduce((a,b)=>a+b.count,0);
          check(race.score()===g.skillClock+5000*leaks,'penalty');
          const pb=JSON.parse(localStorage.getItem(sessionKey+'.race.v1.'+id)),record=pb.ms;
          check(pb.splits.length===3&&pb.splits.every((n,i)=>n>0&&n<record&&(!i||n>pb.splits[i-1])),'split record');
          const report=g.isVictory?victoryScreen:gameOverScreen;
          check(report.querySelectorAll('.race-splits>div').length===3,'report splits');
          if(speed===8&&overlap===1)check(report.querySelectorAll('.race-splits span').length===3&&[...report.querySelectorAll('.race-splits span')].every(el=>el.textContent==='持平'),'split equivalence '+id+' '+report.querySelector('.race-splits').innerText);
          const row={id,speed,overlap,state:g.gameState,ms:race.score(),leaks,wave,kills:g.currentGameKills,record};
          out.push(row);
          if(defend)check(g.gameState==='victory'&&record>0&&record<=race.score(),JSON.stringify(row));
          return row;
        }
        for(const id of Object.keys(plans)){
          if(!race.active()){
            document.querySelector('[data-course='+id+']').click();document.getElementById('race-play').click();
          }
          const a=run(1,1);document.getElementById('victory-restart').click();
          const b=run(8,1);check(a.ms===b.ms&&a.kills===b.kills,'speed '+JSON.stringify([a,b]));
          document.getElementById('victory-restart').click();
          const c=run(8,3);check(c.record===Math.min(a.ms,c.ms),'best');
          check(c.ms<a.ms,'overlap should reward this defense');
          document.getElementById('victory-restart').click();
          const d=run(8,12,false);check(d.state==='game-over'&&d.leaks&&d.record===c.record,'loss');
          gameOverScreen.querySelector('.report-home').click();
          check(g.selectedMap==='spiral'&&g.challengeMode==='climate'&&g.waveSettings.endlessMode&&waveStatus.parentElement.dataset.label==='场上怪物','restore');
        }
        check(localStorage.getItem(sessionKey)===saved.slot&&!localStorage.getItem(sessionKey+'.history')&&JSON.stringify(g.achievements)===saved.ach,'progress leak');
        return out;
      });
      assert.deepEqual(errors,[]);console.log(file,JSON.stringify(result));await shot('race-records');await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
