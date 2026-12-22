const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const file of ['launch','phone','index','indexphone']) {
      const page=await browser.newPage({offline:true,viewport:file.includes('phone')?
        {width:390,height:844}:{width:1366,height:768}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(4000);
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.click('#settings');
      const air=page.locator('#alert-settings [data-alert="air"]');
      await air.fill('3');
      await air.blur();
      await page.click('#alert-settings [data-air-toggle]');
      assert.equal(await air.isVisible(),false);
      await page.click('#back-from-settings');
      await page.click('#select-map');
      await page.click('#random-map');
      await page.click('[data-entries="5"]');
      await page.click('[data-cores="3"]');
      await page.click('#generate-random-map');
      await page.click('[data-difficulty="normal"]');
      const saved=await page.evaluate(()=>{
        function check(ok,msg){if(!ok)throw Error(msg)}
        const g=gameData;
        const sample=g.monsters[0];
        const m={...sample,health:5000,type:'normal',isFlying:false,position:{x:1,y:0},
          route:[{x:0,y:0},{x:0,y:9},{x:1,y:9},{x:1,y:0}],pathIndex:0,progress:0};
        g.monsters=[m];
        g.gameSpeed=16;
        checkCoreAlert();
        check(g.gameSpeed===16 && remainingDistance(m)===19,'path distance');
        m.pathIndex=2; m.progress=3.1;
        checkCoreAlert();
        check(g.gameSpeed===1 && document.querySelector('#speed-slider').value==='1','ground alert');
        m.isFlying=true; m.position={x:3,y:0};
        g.gameSpeed=16;
        checkCoreAlert();
        check(g.gameSpeed===16 && alertRanges.air===3,'air disabled');
        document.querySelector('#pause-alert [data-air-toggle]').click();
        checkCoreAlert();
        check(g.gameSpeed===1,'air enabled');
        const cores=mapCores(),goal=cores[1],ground=cores[0];
        const slow={...m,isFlying:false,speed:1,route:[{x:ground.x+2,y:ground.y},ground],pathIndex:0,progress:0};
        const drone={...m,isFlying:true,type:'drone',speed:5,route:[{x:goal.x+3,y:goal.y},goal],position:{x:goal.x+3,y:goal.y}};
        g.monsters=[slow,drone];g.gameSpeed=8;checkCoreAlert();
        check(g.gameSpeed===1&&alertMarker.monster===drone&&alertMarker.end===goal,'urgent route');
        check(document.getElementById('session-notice').textContent.includes('无人机距2 号核心 3 格'),'target label');
        renderCoreHealth();check(!!alertMarker,'marker visible');
        g.monsters=[slow];renderCoreHealth();check(!alertMarker,'removed alert');
        g.gameSpeed=8;checkCoreAlert();check(alertMarker.monster===slow,'ground marker');
        alertMarker.until=0;renderCoreHealth();check(!alertMarker,'marker timeout');
        g.monsters=[m];
        const make=type=>{
          const base=g.towerTypes.find(t=>t.id===type);
          return {...base,baseStats:base,type,level:1,health:2000,maxHealth:2000,position:{x:0,y:0}};
        };
        const tower=make('pierce');
        g.towers=[tower];
        for(const limit of [5,10]){
          g.monsters=Array.from({length:12},(_,i)=>({...m,isFlying:false,position:{x:6-i*.45,y:0}}));
          if(limit===10) activateSkillEffect('pierce');
          createPierceProjectile(tower,g.monsters[0]);
          check(g.projectiles[0].maxDistance===7,'range');
          g.effectiveDeltaTime=1;
          updateProjectiles();
          check(!g.projectiles.length && g.monsters.every((v,i)=>v.health===5000-(i>=12-limit?(limit===10?64:32)*.5**(11-i):0)),'pierce '+limit);
        }
        const toxin=make('poison');
        upgradeBy(toxin,MAX_TOWER_LEVEL-4);
        check(poisonDose(toxin)>12,'dose');
        g.money=1e6;
        showTowerInfo(toxin);
        const cost=towerUpgradeCost(toxin,3);
        handleUpgrade10Click();
        upgradeTower();
        check(toxin.level===(50) && g.money===1e6-cost,'cap and price');
        document.querySelector('#close-tower-info').click();
        Object.assign(m,{isFlying:false,isFrozen:true,frozenDuration:10,health:100000});
        g.monsters=[m];
        for(let i=0;i<13;i++) applyPoison(m,12);
        check(m.poisonDamage===120 && m.poisonLayers.length===10,'poison cap');
        check(m.poisonDuration===5 && m.vulnerableTime===2,'poison and vulnerability durations');
        damageMonster(m,50);
        check(m.health===99900,'vulnerable');
        g.effectiveDeltaTime=.05;
        for(let i=0;i<40;i++)updateMonsters();
        check(!m.vulnerableTime && m.health===99900-480,'poison time');
        for(let i=0;i<59;i++)updateMonsters();
        check(m.isPoisoned && m.poisonDuration>0 && !m.vulnerableTime,'still poisoned at 4.95 seconds');
        updateMonsters();
        check(!m.isPoisoned && m.poisonLayers.length===0,'poison expiry');
        m.type='boss';
        Object.assign(m,{pathIndex:1,progress:.1,position:{x:1,y:.1},route:[{x:0,y:0},{x:1,y:0},{x:1,y:1}]});
        const pos=JSON.stringify(m.position);
        handleProjectileHit({towerType:'storm',type:'normal',tower:make('storm'),damage:10,position:m.position},m);
        check(!m.isKnockedBack && JSON.stringify(m.position)===pos && m.stormSlow===.1,'boss push');
        resetWaveQueues();
        g.monsters=[];
        g.currentWave=298;
        startNextWave();
        startNextWave();
        check(g.currentBoss && endlessQueues.size,'overlap');
        createPierceProjectile(tower,g.monsters[0]);
        g.projectiles[0].hitTargets.add(g.monsters[0]);
        g.money=123456;
        applyPoison(g.monsters[0],24);
        pauseBtn.click();
        document.querySelector('#save-game').click();
        return [g.monsters.length,g.totalMonstersInWave,JSON.stringify(mapConfigs.random.routes)];
      });
      await page.reload();
      await page.click('#resume-game');
      await page.click('[data-slot="1"] [data-action="load"]');
      await page.evaluate(([count,total,routes])=>{
        const g=gameData;
        function check(ok,msg){if(!ok)throw Error(msg)}
        check(g.isPaused && g.gameSpeed===1 && g.money===123456 && g.currentWave===300,'resume');
        check(alertRanges.airEnabled && alertRanges.air===3,'prefs');
        check(g.monsters.length===count && g.monsters.includes(g.currentBoss),'boss');
        check(JSON.stringify(mapConfigs.random.routes)===routes && mapCores().length===3,'map');
        check(g.projectiles[0].hitTargets.has(g.monsters[0]) && g.projectiles[0].tower===g.towers[0],'references');
        check(g.monsters[0].poisonLayers[0]===24,'status');
        pauseBtn.click();
        advanceSpawnQueues(endlessQueues,100,.32);
        check(g.monstersSpawned===total && endlessQueues.size===0,'queues');
        renderGame();
        changeGameState('victory');
        check(!localStorage.getItem(sessionKey),'finished');
      },saved);
      await page.evaluate(()=>{
        startGame('normal');
        startNextWave();
        pauseBtn.click();
        changeGameState('menu');
      });
      await page.reload();
      await page.click('#resume-game');
      await page.click('[data-slot="1"] [data-action="load"]');
      const before = await page.evaluate(()=>[gameData.monsters.length,gameData.totalMonstersInWave]);
      assert.ok(before[0]<before[1]);
      await page.click('#pause-btn');
      await page.evaluate(()=>{
        for(let i=0;i<180&&normalQueues.size;i++){gameData.deltaTime=1/30;updateGame()}
        if(normalQueues.size)throw Error('normal spawn queue stalled');
      });
      assert.equal(await page.evaluate(()=>gameData.monsters.length),before[1]);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(file,'balance, alerts, save and restore OK');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
