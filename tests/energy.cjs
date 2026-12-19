const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone']){
      const page=await browser.newPage({offline:true,viewport:file.includes('phone')?
        {width:390,height:844}:{width:1366,height:768}});
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        const check=(ok,msg)=>{if(!ok)throw Error(msg)};
        startGame('normal');
        resetWaveQueues();
        const g=gameData;
        check(g.skillPoints===100 && recoveryRate()===.5,'initial');
        g.money=0;
        document.querySelector('#skill-water .skill-use-button').click();
        check(g.skillPoints===75 && g.money===0,'cast without gold');
        usePlayerSkill('water');
        check(g.skillPoints===75,'cooldown');
        recoverPoints(49);
        usePlayerSkill('ultimate');
        check(g.skillPoints===99.5 && !g.playerSkillCooldowns.ultimate,'full bar required');
        recoverPoints(1);
        usePlayerSkill('ultimate');
        check(g.skillPoints===0 && g.playerSkillCooldowns.ultimate>0,'ultimate');
        g.deltaTime=.02;
        g.gameSpeed=16;
        g.isPaused=true;
        updateGame();
        check(!g.skillPoints,'pause');
        g.isPaused=false;
        updateGame();
        check(Math.abs(g.skillPoints-.16)<1e-6,'speed');
        g.money=299;
        upgradeRecovery();
        check(g.money===299 && !g.regenLevel,'gold');
        g.money=14101;
        for(let i=0;i<7;i++) document.getElementById('upgrade-regen').click();
        check(g.money===1 && recoveryRate()===2,'upgrade cap');
        recoverPoints(5);
        saveSession();
        const old=decodeSession(localStorage.getItem(sessionKey));
        g.skillPoints=0;
        g.regenLevel=0;
        resumeSession();
        check(g.skillPoints>10 && recoveryRate()===2,'resume');
        delete old.state.skillPoints;
        delete old.state.regenLevel;
        old.state.playerSkills.forEach(s=>s.cost=999);
        localStorage.setItem(sessionKey,encodeSession(old));
        resumeSession();
        check(g.skillPoints===100 && recoveryRate()===.5 &&
          g.playerSkills.map(s=>s.cost).join()==='55,35,30,25,15,40,45,100','legacy save');
        const tower={type:'magnetic',position:{x:0,y:0},range:5,damage:0};
        const route=[{x:0,y:1},{x:1,y:1},{x:2,y:1},{x:2,y:2}];
        const enemy=type=>({type,health:100,speed:2,position:{x:2,y:1.3},route,pathIndex:2,progress:.3});
        const [m,boss,mech,air]=g.monsters=[enemy('normal'),enemy(g.waveSettings.bossMonster),enemy('mech'),enemy('drone')];
        air.isFlying=true;
        updateSpatialGrid();
        createMagneticEffect(tower);
        check(m.pathIndex===1 && Math.abs(m.progress-.5)<1e-6 && m.speed===1.1,'corner pull');
        check(boss.pathIndex===2 && air.pathIndex===2 && mech.speed===2 && mech.pathIndex===2,'immunity');
        m.magnetCooldown=0;
        tower.skillActive=true;
        createMagneticEffect(tower);
        check(m.pathIndex===1 && m.speed===.2,'no chain');
        const fresh=enemy('normal');
        pullAlongRoute(fresh,tower.position,1.6);
        check(Math.abs(fresh.position.x-.7)<1e-6,'boost');
        check(g.effects.filter(e=>e.type==='magnetic-field').length===1,'field reuse');
        renderGame();
      });
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(file,'skill points and magnet OK');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
