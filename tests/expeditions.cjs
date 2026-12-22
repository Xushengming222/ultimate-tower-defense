const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone']){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const press=selector=>mobile?page.tap(selector):page.click(selector);
      const scene=name=>page.waitForFunction(s=>soundManager.scene===s && soundManager.context?.state==='running',name,{polling:40});
      await press('#start-game');
      await scene('menu');
      await page.selectOption('#challenge-mode','attrition');
      assert.equal(await page.locator('[data-difficulty=normal] span').first().textContent(),'720');
      await press('#rogue-toggle');
      if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-mission.png'});
      await press('[data-difficulty=normal]');
      await scene('battle');
      await page.evaluate(()=>{
        resetWaveQueues();
        const g=gameData;
        g.monsters=[];g.currentWave=10;startWave();
      });
      await scene('draft');
      if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-draft.png'});
      await press('[data-contract=escort]');
      await page.evaluate(()=>{
        const g=gameData;
        if(g.coreShield<25)throw Error('missing escort shield');
        damageCore(5);
        if(g.rogue.task.failed)throw Error('shield hit');
        for(const batch of normalQueues)while(spawnBatch(batch)){}
        resetWaveQueues();
        for(const m of g.monsters)m.health=0;
        g.deltaTime=g.effectiveDeltaTime=.02;
        updateMonsters();
        if(g.rogue.task.count!==20 || !saveSession())throw Error('escort count');
      });
      await page.reload();
      await page.evaluate(()=>{
        resumeSession();
        const g=gameData;
        if(g.rogue.task.count!==20 || g.challengeMode!=='attrition')throw Error('resume');
        g.currentWave=15;startWave();
      });
      await press('[data-contract=outpost]');
      await page.evaluate(()=>{
        const g=gameData;
        if(g.vouchers.filter(v=>v.type==='beacon').length!==1 || g.rogue.task || !g.isPaused)throw Error('outpost');
        resetWaveQueues();g.currentWave=25;g.isPaused=false;startWave();
      });
      await press('[data-contract=trial]');
      await page.evaluate(()=>{
        const g=gameData;
        if(Math.abs(shotDamage({type:'energy',damage:100})-118)>.01)throw Error('trial buff');
        for(const batch of endlessQueues)while(spawnBatch(batch)){}
        resetWaveQueues();
        for(const m of g.monsters)m.health=0;
        g.deltaTime=g.effectiveDeltaTime=.02;updateMonsters();
        g.currentWave=30;startWave();
        if(!g.rogue.offer.includes('prototype'))throw Error('missing prototype');
      });
      await page.reload();
      await page.evaluate(()=>resumeSession());
      await press('[data-contract=prototype]');
      await page.evaluate(()=>{
        const g=gameData;
        if(g.rogue.task || !g.vouchers.some(v=>v.type==='hunter' && v.level===3))throw Error('trial reward');
        resetWaveQueues();g.currentWave=40;startWave();
      });
      await press('[data-contract=escort]');
      await page.evaluate(()=>{
        const g=gameData;
        resetWaveQueues();g.coreShield=0;damageCore(1);
        if(!g.rogue.task.failed)throw Error('escort failure');
        g.currentWave=45;startWave();
        if(g.rogue.offer.some(id=>expeditionCards[id]))throw Error('unearned reward');
      });
      await press('.draft-cards button:first-child');
      await page.evaluate(()=>{
        const g=gameData;
        resetWaveQueues();
        const m={type:'normal',health:100,maxHealth:100,position:{...g.path[0]},route:g.path,pathIndex:0,progress:0,speed:0,eliteAffix:'armored'};
        g.monsters=[m];g.shieldMonsters=[];g.endlessMode.event=null;
        damageMonster(m,50);damageMonster(m,1,true);
        if(m.health!==60)throw Error('armor');
        m.eliteAffix='regenerator';m.eliteAffixTimer=1.99;
        damageMonster(m,10);g.effectiveDeltaTime=g.deltaTime=.05;
        for(let i=0;i<39;i++)updateMonsters();
        if(m.health!==50)throw Error('regen not interrupted');
        updateMonsters();if(Math.abs(m.health-51.8)>.001)throw Error('regen');
        generateBoss();
      });
      await scene('boss');
      await page.evaluate(()=>changeGameState('game-over'));
      await press('.report-home');
      await scene('menu');
      assert.deepEqual(errors,[]);
      console.log(file,'missions, elite combat, scene transitions OK');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
