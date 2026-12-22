const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const file of ['launch','index','phone','indexphone']) {
      const mobile = file.includes('phone');
      const page = await browser.newPage({offline:true, viewport:mobile ?
        {width:390,height:844} : {width:1366,height:768}});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(4000);
      await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.click('#select-map');
      {
        assert.equal(await page.locator('.map-card').count(),20);
        assert.equal(await page.locator('.map-card:visible').count(),8);
        await page.click('.map-pages button:nth-child(2)');
        assert.equal(await page.locator('.map-card:visible').count(),8);
        await page.click('.map-pages button:nth-child(3)');
        assert.equal(await page.locator('.map-card:visible').count(),4);
        assert.ok(await page.isVisible('[data-map="delta"]'));
        assert.equal(await page.locator('.map-card canvas').count(),20);
      }
      await page.click('.random-shortcut');
      for(const style of ['cluster','spread','any'])await page.click('[data-style="'+style+'"]');
      await page.fill('#random-map-length', '10.5');
      assert.ok(await page.isDisabled('#generate-random-map'));
      await page.fill('#random-map-length', '114');
      await page.click('[data-entries="5"]');
      const image = () => page.locator('#random-preview').evaluate(c => c.toDataURL());
      const before = await image();
      await page.click('#reroll-map');
      assert.notEqual(await image(),before);
      await page.click('#generate-random-map');
      await page.click('[data-difficulty="normal"]');
      await page.evaluate(() => {
        function check(pass, message) { if (!pass) throw Error(message); }
        function verify(path, length) {
          check(path.length === length, 'length');
          const seen = new Set();
          path.forEach(({x,y},i) => {
            check(x>=0 && x<18 && y>=0 && y<12, 'bounds');
            check(!seen.has(x+','+y),'overlap');
            seen.add(x+','+y);
            if(i) check(Math.abs(path[i-1].x-x)+Math.abs(path[i-1].y-y)===1,'jump');
          });
        }
        verify(gameData.path,114);
        check(mapCores().length === 1 && mapConfigs.random.routes.length===5, 'five entries one core');
        gameData.coreShield=2;
        for (const route of mapConfigs.random.routes) damageCore(1,route.at(-1));
        check(gameData.coreHealth===97 && gameData.coreShield===0,'shared health');
        for (const base of gameData.towerTypes) {
          const single = {...base, type:base.id,level:1}, bulk={...single};
          for(let i=0;i<10;i++) upgradeBy(single,1);
          upgradeBy(bulk,10);
          check(JSON.stringify(single)===JSON.stringify(bulk),'bulk stats '+base.id);
          check(towerRefund({invested:0,price:base.price})===0,'free tower');
        }
        for (const base of gameData.monsterTypes) {
          const stats = n=>monsterStats(base,n,gameData.difficultySettings.normal);
          check(stats(134).health>stats(20).health,'growth');
        }
        const actual = document.createElement('canvas');
        drawPreview(actual, mapConfigs.random);
        check(actual.toDataURL() === document.getElementById('random-preview').toDataURL(), 'preview mismatch');
        for(let n=10;n<=114;n++) for(let k=1;k<=5;k++) for(let h=1;h<=5;h++) {
          const map=generateRandomMap(n,k,h);
          check(map.cores.length===h && map.routes.length===Math.max(k,h),'count');
          for(const {x,y} of map.cores) check(!x || !y || x===17 || y===11,'boundary');
          for(const route of map.routes) verify(route,n);
          const starts=[...new Map(map.routes.map(r=>[r[0].x+','+r[0].y,r[0]])).values()];
          check(starts.length===k,'entry count');
          for(const [i,p] of starts.entries()) {
            check(starts.every((q,j)=>j===i || Math.hypot(p.x-q.x,p.y-q.y)>=2),'entry spacing');
            check(!map.routes.some(r=>r.slice(1).some(q=>p.x===q.x && p.y===q.y)),'shared entry');
          }
          if(k>1)check(new Set(starts.map(p=>p.x)).size>1 && new Set(starts.map(p=>p.y)).size>1,'aligned entries');
          const [a,b]=starts;
          if(k>2)check(starts.some(p=>(p.x-a.x)*(b.y-a.y)!==(p.y-a.y)*(b.x-a.x)),'collinear entries');
        }
        for(const [id,map] of Object.entries(mapConfigs)) {
          gameData.selectedMap=id;
          startGame('normal');
          for(const route of map.routes) {
            verify(route,route.length);
            check(route.every(p=>gameData.blockedCells.has(p.x+','+p.y)),'build on route');
            check(map.cores.some(p=>p.x===route.at(-1).x && p.y===route.at(-1).y),'core');
          }
          renderGame();
        }
        gameData.selectedMap='classic';
        startGame('normal');
        const slider=document.getElementById('speed-slider');
        check(slider.getBoundingClientRect().width>=190,'slider width');
        slider.value='16';
        slider.dispatchEvent(new Event('input'));
        const limit=document.documentElement.dataset.edition==='test' ? 16 : 8;
        check(+slider.max===limit && gameData.gameSpeed===limit && speedBtn.textContent===limit+'×','speed');
        speedBtn.click();
        check(gameData.gameSpeed===1 && slider.value==='1','reset speed');
        slider.value=String(limit);
        slider.dispatchEvent(new Event('input'));
        const m=gameData.monsters[0];
        gameData.monsters=[m];
        m.type='teleporter';
        m.teleportTimer=8;
        m.speed=0;
        gameData.deltaTime=.5/limit;
        gameData.effectiveDeltaTime=gameData.gameSpeed*gameData.deltaTime;
        for(let i=0;i<15;i++) updateMonsters();
        check(m.pathIndex===0,'early teleport');
        updateMonsters();
        check(m.pathIndex===2 && !m.progress,'teleport distance');
        m.teleportTimer=0;
        m.pathIndex=m.route.length-6;
        updateMonsters();
        check(m.pathIndex===m.route.length-6,'teleport to core');
        m.type='carapace';
        m.health=100;
        damageMonster(m,10,false,'rapid');
        check(m.health===96 && m.plates===1,'plate damage');
        damageMonster(m,10,false,'sniper');
        check(m.health===86,'sniper bypass');
        Object.assign(m, {type:'assassin',speed:2,originalSpeed:4,isSlowed:true,slowDuration:1.5});
        gameData.deltaTime=0.5;
        damageMonster(m,1);
        for (let i=0;i<4;i++) updateMonsters();
        check(!m.isInvulnerable && !m.isSlowed && m.speed===4 && Number.isFinite(m.progress),'assassin slow');
        slider.value='1';
        slider.dispatchEvent(new Event('input'));
        gameData.selectedTower='energy';
        placeTower(2,2);
        const t=gameData.towers[0];
        const cost=towerUpgradeCost(t,10);
        gameData.money=cost;
        showTowerInfo(t);
        handleUpgrade10Click();
        check(t.level===11 && gameData.money===0,'bulk price');
        sellTower();
        check(gameData.money===Math.floor(.6*(t.price+cost)),'refund');
        for(const wave of [134,250,500]) {
          gameData.currentWave=wave-1;
          nextWaveBtn.click();
          gameCanvas.width=gameCanvas.width;
          renderGame();
          const cell=gameData.effectiveCellSize||gameData.cellSize;
          const ratio=(!isMobileVersion && gameData.pixelRatio)||devicePixelRatio;
          function alpha(x,y) {
            return ctx.getImageData(Math.floor((gameData.gridOffset.x+x*cell)*ratio),
              Math.floor((gameData.gridOffset.y+y*cell)*ratio),1,1).data[3];
          }
          check(alpha(1.5,.5)>0 && alpha(17.5,10.5)>0,'road/core lost '+wave);
        }
        startGame('normal');
        resetWaveQueues();
        gameData.monsters=[];
        gameData.isWaveActive=false;
        gameData.currentWave=298;
        startNextWave();
        check(gameData.totalMonstersInWave===120 && endlessQueues.size===1,'wave 299');
        gameData.selectedTower='energy';
        placeTower(2,2);
        const energy=gameData.towers[0];
        hitTower(energy,400);
        check(Math.abs(energy.health-1500.4)<1e-6,'wave 299 siege damage');
        activateSkillEffect('energy');
        check(energy.skillActive,'energy active');
        // 这里验证各版本的最高倍速。预警降速单独在 session.cjs 测试。
        alertRanges.ground=0;
        alertRanges.airEnabled=false;
        gameData.gameSpeed=limit;
        gameData.deltaTime=.25/limit;
        const clock=gameData.skillClock;
        gameData.isPaused=true;
        updateGame();
        check(gameData.skillClock===clock,'pause');
        gameData.isPaused=false;
        for(let i=0;i<41;i++) updateGame();
        check(!energy.skillActive && energy.damage===16,'speed and skill duration');
        check((gameData.monstersSpawned===33),'speed and spawns');
        const expectedCap=100;
        check(addCoreShield(expectedCap-20)===expectedCap-20 && addCoreShield(80)===20 && gameData.coreShield===expectedCap,'shield limit');
        startNextWave();
        check(gameData.currentBoss?.spawnWave===300 && !gameData.endlessMode.event,'boss 300');
        gameData.gameSpeed=1;
        gameData.selectedMap='dual';
        startGame('normal');
        const old = gameData.monsters[0];
        old.position = {x:4,y:2.4};
        old.pathIndex=5;
        old.progress=0.4;
        old.health=17;
        old.isSlowed=true;
        const expected = JSON.stringify(old);
        const wave = gameData.currentWave;
        for(let i=0;i<3;i++) nextWaveBtn.click();
        check(gameData.currentWave===wave+3,'advance');
        check(gameData.monsters.includes(old) && JSON.stringify(old)===expected,'old monster changed');
        check(gameData.monsters.every(m=>mapConfigs.dual.routes.includes(m.route)),'random lane validity');
        const second = gameData.monsters[1];
        const beforeProgress=second.pathIndex+second.progress;
        gameData.effectiveDeltaTime = 0.05;
        updateMonsters();
        check(mapConfigs.dual.routes.includes(second.route)&&second.pathIndex+second.progress>beforeProgress,'random lane movement');
        check(gameData.totalMonstersInWave===4*(5+wave*2)+12,'pending count');
        gameData.currentWave=19;
        nextWaveBtn.click();
        const boss=gameData.currentBoss;
        nextWaveBtn.click();
        check(boss && gameData.monsters.includes(boss) && gameData.currentBoss===boss,'boss lost');
        check(gameData.endlessMode.active,'endless mode');
        startGame('normal');
        nextWaveBtn.click();
        check(!gameData.monsters.includes(old) && !gameData.currentBoss,'restart');
      });
      await page.evaluate(()=>{
        for(let i=0;i<180&&normalQueues.size;i++){gameData.deltaTime=1/30;updateGame()}
        if(normalQueues.size)throw Error('normal spawn queue stalled');
      });
      const result = await page.evaluate(()=>{
        const counts=[gameData.totalMonstersInWave,gameData.monstersSpawned,gameData.monsters.length];
        gameData.monsters=[];
        gameData.deltaTime=1/60;
        updateGame();
        return [counts,gameData.isWaveActive,gameData.money];
      });
      assert.deepEqual(result, [[16,16,16],false,921]);
      const breach=await page.evaluate(()=>{
        const g=gameData;
        g.currentWave=20;
        g.difficulty='easy';
        g.coreHealth=g.coreShield=100;
        g.isWaveActive=true;
        generateBoss();
        const boss=g.currentBoss, route=boss.route || g.path;
        boss.pathIndex=route.length-2;
        boss.position={...route.at(-2)};
        boss.progress=.99999;
        g.deltaTime=.05;
        updateGame();
        return [boss.coreDamage,g.coreHealth,g.coreShield,g.isGameOver,g.isVictory];
      });
      assert.deepEqual(breach,[200,0,0,true,false]);
      assert.deepEqual(errors,[]);
      console.log(file,'maps and waves OK');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
