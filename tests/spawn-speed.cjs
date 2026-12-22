const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone'),errors=[];
      const page=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,
        viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
      page.on('pageerror',e=>errors.push(e.message));
      await page.clock.install({time:new Date('2025-01-01T00:00:00Z')});
      await page.clock.pauseAt(new Date('2025-01-01T00:00:05Z'));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;Math.random=()=>.29});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        const g=gameData;
        window.beginWave=(wave,speed,endless=false)=>{
          g.selectedMap='compass';g.waveSettings.endlessMode=endless;
          startGame('normal');resetWaveQueues();g.monsters=[];g.currentWave=wave-1;g.isWaveActive=false;
          startWave();g.gameSpeed=speed;alertRanges.ground=0;alertRanges.airEnabled=false;
        };
        window.runForSeconds=(seconds,fps=60)=>{
          const elapsed=g.skillClock;
          const frames=Math.round(seconds*fps);
          for(let i=0;i<frames;i++){g.deltaTime=seconds/frames;updateGame()}
          return [Math.round(g.skillClock-elapsed),g.monstersSpawned];
        };
      });
      // 真实时间推进模拟器的时钟，战斗由每帧的时间差推进。
      for(const wave of [29,32]){
        const runs=[];
        for(const speed of [1,8]){
          await page.evaluate(([w,s])=>beginWave(w,s),[wave,speed]);
          for(let i=0;i<10;i++){
            await page.clock.runFor(speed===1?340:42+i%2);
            const sample=await page.evaluate(s=>runForSeconds(.34/s),speed);
            assert.deepEqual(sample,[340,i+2]);
          }
          runs.push(await page.evaluate(()=>gameData.monsters.map(m=>[
            m.type,mapConfigs.compass.routes.indexOf(m.route),+(m.pathIndex+m.progress).toFixed(6),
            +m.position.x.toFixed(6),+m.position.y.toFixed(6)])));
        }
        assert.deepEqual(runs[0],runs[1]);
      }
      for(const speed of [1,8]){
        const result=await page.evaluate(speed=>{
          beginWave(32,speed);
          const g=gameData,seed=g.monsters[0];
          resetWaveQueues();
          const unit=(type,fields)=>({...seed,type,...fields,speed:0,position:{...seed.position},health:1000,maxHealth:1000});
          const ghost=unit('ghost',{ghostCooldown:0,isGhostInvisible:false});
          const bomber=unit('bomber',{bomberTimer:5,isBomberActivated:false});
          const shield=unit('shielder',{shieldRegenTimer:5,shieldHealth:0});
          const assassin=unit('assassin',{isInvulnerable:true,invulnerableDuration:.5,invulnerableCooldown:4});
          const reaper=unit('reaper',{reaperTimer:3});
          g.monsters=[ghost,bomber,shield,assassin,reaper];
          g.pendingActions=[{monster:reaper,delay:650,damage:10}];
          createUltimateEffect(1);
          const wave=()=>g.effects.find(e=>e.type==='ultimate_wave'&&e.wave===0);
          const tick=s=>runForSeconds(s/speed,80);
          tick(.4);
          const start=[ghost.isGhostInvisible,assassin.isInvulnerable,g.pendingActions.length];
          g.isPaused=true;tick(1);g.isPaused=false;
          tick(.6);
          const mid=[g.pendingActions.length,Math.round(wave().lifetime*100),ghost.isGhostInvisible,assassin.isInvulnerable,Math.round(assassin.invulnerableCooldown*100),Math.round(reaper.reaperTimer*100),Math.round(bomber.bomberTimer*100)];
          tick(4.1);
          return [start,mid,g.monsters.includes(bomber),shield.shieldHealth>0];
        },speed);
        assert.deepEqual(result,[[true,true,1],[0,50,false,false,300,200,400],false,true]);
      }
      const info=await page.evaluate(()=>{
        const g=gameData;
        const check=(ok,msg)=>{if(!ok)throw Error(msg+' '+g.skillClock+'ms '+g.monstersSpawned)};
        for(const [speed,fps] of [[1,90],[2,30],[4,60],[8,60],[8,20]]){
          beginWave(32,speed);
          const [elapsed,spawned]=runForSeconds(4/speed,fps);
          check(elapsed===4000&&spawned===12,'fps '+fps+' speed '+speed);
          const leader=g.monsters[0];
          check(Math.abs(leader.pathIndex+leader.progress-leader.speed*.15*4)<1e-6,'movement');
        }
        beginWave(32,1);
        runForSeconds(.17);
        startWaveEarly();
        check(normalQueues.size===2&&g.monstersSpawned===2,'overlap');
        g.gameSpeed=8;runForSeconds(.02);
        check(g.monstersSpawned===2,'early spawn');
        pauseBtn.click();
        check(saveSession(true,1),'save');
        changeGameState('menu');resumeSession(1);
        check(g.isPaused&&normalQueues.size===2,'load');
        runForSeconds(1);
        check(Math.abs(g.skillClock-330)<1e-6,'pause');
        pauseBtn.click();g.gameSpeed=1;g.deltaTime=.01;updateGame();
        check(g.monstersSpawned===3&&g.monsters.at(-1).spawnWave===32,'phase after load');
        g.gameSpeed=8;g.deltaTime=.17/8;updateGame();
        check(g.monstersSpawned===4&&g.monsters.at(-1).spawnWave===33,'second queue');
        g.gameSpeed=1;g.deltaTime=.17;updateGame();
        check(g.monstersSpawned===5,'slow down');
        beginWave(32,8);
        const n=g.totalMonstersInWave;
        runForSeconds(2.1,20);
        check(!normalQueues.size&&g.monstersSpawned===n&&n===50,'complete');
        beginWave(32,1,true);
        runForSeconds(.32);
        check(g.monstersSpawned===2&&endlessQueues.size===1,'endless spacing');
        beginWave(1,1);
        check(g.monstersSpawned===1&&!endlessQueues.size&&normalQueues.size===1,'reset');
        return n;
      });
      await page.clock.runFor(1500);
      assert.equal(await page.evaluate(()=>gameData.monstersSpawned),1,'wall clock advanced the queue');
      assert.deepEqual(errors,[]);
      console.log(file,'OK 1x = 8x at 3.4s, full wave',info,'overlap, resume, speed change, restart');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
