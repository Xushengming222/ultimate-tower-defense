const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {
  for(const file of ['launch','phone','index','indexphone']){
   const phone=file.includes('phone');
   const page=await browser.newPage({offline:true,hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1440,height:900}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(4000);
   await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
   await page.goto(pathToFileURL('dist/'+file+'.html').href);
   const press=s=>phone?page.tap(s):page.click(s);
   await press('#start-game');
   await press('[data-difficulty=normal]');
   await page.evaluate(()=>{
    const g=gameData;
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    resetWaveQueues();
    const sample=g.monsters[0];
    g.monsters=[];g.projectiles=[];
    const enemy=(x,y,type='normal')=>({...sample,type,health:10000,maxHealth:10000,position:{x,y},isFlying:type==='drone',isGhostInvisible:false});
    const tower=type=>({...g.towerTypes.find(t=>t.id===type),level:1,type,health:2000,position:{x:0,y:0}});
    const launcher=tower('rocket');
    g.towers=[];
    activateSkill('rocket');
    check(!g.skillCooldowns.rocket,'absent tower spent cooldown');
    g.towers=[launcher];
    activateSkill('rocket');
    check(!g.skillCooldowns.rocket,'empty wave spent cooldown');
    for(const reason of ['dead','removed','ghost']){
     const m=enemy(4,0),other=enemy(0,5);
     g.monsters=[m,other];g.skillCooldowns={};g.pendingActions=[];g.explosions=[];
     activateSkill('rocket');
     check(g.projectiles.length===5 && !g.pendingActions.length && g.skillCooldowns.rocket>0,'same-frame salvo');
     check(new Set(g.projectiles.map(p=>p.position.y)).size===5,'salvo separation');
     g.effectiveDeltaTime=.03;
     m.position={x:4.5,y:1};updateProjectiles();
     if(reason==='removed')g.monsters.shift();
     else if(reason==='dead')m.health=0;
     else {m.isGhostInvisible=true;m.position={x:9,y:1}}
     updateProjectiles();
     check(g.projectiles.length===5 && g.projectiles.every(p=>!p.lock&&p.lostLock&&p.target.x===4.5&&p.target.y===1),'target lost '+reason);
     m.position.x=10;
     const near=enemy(4.6,1);
     g.monsters.push(near);
     for(let i=0;i<45;i++)updateProjectiles();
     check(!g.projectiles.length && g.explosions.length>=1 && near.health<10000 && other.health===10000,'blast '+reason);
    }
    for(const type of ['anti-air','electro']){
     const m=enemy(5,1,type==='anti-air'?'drone':'normal');
     g.monsters=[m];g.explosions=[];
     shootTarget(tower(type),m);g.monsters=[];
     updateProjectiles();
     check(g.projectiles.length===1 && !g.explosions.length,'instant disappearance '+type);
     for(let i=0;i<60;i++)updateProjectiles();
     check(!g.projectiles.length && g.explosions.length>0,'missing impact '+type);
    }
    // 同一次攻击中位移、同距平局、跨越 32 位边界和复用下标。
    const mobs=g.monsters=Array.from({length:1025},(_,i)=>enemy(i%18,Math.floor(i/18)%12,i%11===0?'drone':'normal'));
    const gun=tower('energy');
    gun.position={x:3,y:4};
    const collect=()=>['nearest','farthest','highest','lowest'].map(mode=>{
      gun.targetMode=mode;
      return mobs.indexOf(findTarget(gun,5));
    }).concat(nearbyHits('rocket',{x:5,y:6},2,10).map(m=>mobs.indexOf(m)));
    const reference=collect();
    combatGrid.begin();collect();
    check(String(collect())===String(reference),'index changed target order');
    const m=mobs.at(-1);
    m.position={x:3.01,y:4.02};combatGrid.moved(m);
    check(nearbyHits('rocket',{x:3,y:4},.1,1,m)[0]===m,'moved across bin');
    combatGrid.end();
    check(onField(m),'present');mobs.pop();
    check(!onField(m),'stale index');
    g.monsters=[];g.towers=[];g.explosions=[];
    startGame('normal');
    resetWaveQueues();
    const alive=enemy(3,1,'drone');
    alive.route=mapConfigs[g.selectedMap].routes[0];
    g.monsters=[alive];
    endlessQueues.add({tick:0,time:0,groups:[{type:'normal',queue:[enemy(1,1),enemy(1,1)]}]});
    normalSpeed();alertRanges.airEnabled=false;alertRanges.ground=0;
    updateWaveStatus();renderGame();
   });
   if(!phone){
    await page.keyboard.press('4');
    assert.equal(await page.evaluate(()=>gameData.gameSpeed),4);
   }
   await press('#wave-status');
   assert.ok(await page.evaluate(()=>gameData.isPaused));
   assert.match(await page.innerText('#battle-intel'),/待入场 2/);
   assert.match(await page.innerText('#battle-intel'),/约 .*秒/);
   assert.match(await page.innerText('#battle-intel'),/最先到达/);
   await page.selectOption('#battle-intel .intel-filter','drone');
   assert.equal(await page.locator('#battle-intel .intel-enemy').count(),1);
   assert.match(await page.innerText('#battle-intel .intel-enemy'),/无人机/);
   await page.selectOption('#battle-intel .intel-filter','all');
   assert.ok(await page.locator('#battle-intel .intel-filter option[value=urgent]').count());
   await page.evaluate(()=>{alertRanges.airEnabled=true;alertRanges.air=999;showBattleIntel()});
   await page.selectOption('#battle-intel .intel-filter','urgent');
   assert.equal(await page.locator('#battle-intel .intel-enemy').count(),1);
   if(phone){
    await page.evaluate(()=>document.getElementById('battle-intel').open=false);
    await press('#mobile-intel-btn');
    assert.ok(await page.evaluate(()=>document.getElementById('battle-intel').open),'mobile intel shortcut');
   }
   assert.ok(await page.isVisible('.intel-warning'));
   if(process.env.PREVIEW)await page.screenshot({path:'../.build-tools/intel-'+file+'.png'});
   await page.evaluate(()=>{
    const g=gameData;
    g.selectedMap='random';
    const map=mapConfigs.random=generateRandomMap(54,5,5);
    generatePath();
    g.monsters=map.cores.map((core,i)=>{
      const route=map.routes.find(r=>r.at(-1).x===core.x && r.at(-1).y===core.y);
      const pathIndex=route.length-4;
      return {route,pathIndex,progress:0,health:100,type:i===1?'drone':i===2?'boss':'normal',
        position:{...route[pathIndex]},isFlying:i===1};
    });
    showBattleIntel();
    renderGame();
   });
   const rows=page.locator('.intel-route');
   assert.equal(await rows.count(),5);
   assert.match(await rows.first().innerText(),/3 格/);
   const mapImage=()=>page.locator('.intel-map').evaluate(c=>c.toDataURL());
   const overview=await mapImage();
   await press('.intel-route[role=button]');
   assert.ok((await mapImage())!==overview,'selected route should be highlighted');
   assert.equal(await rows.first().getAttribute('aria-pressed'),'true');
   if(process.env.PREVIEW)await page.screenshot({path:'../.build-tools/routes-'+file+'.png'});
   await press('.intel-route[aria-pressed=true]');
   assert.equal(await page.locator('.intel-route[aria-pressed=true]').count(),0);
   assert.equal(await page.locator('.intel-map').getAttribute('aria-label'),'全部核心路线');
   assert.ok((await mapImage())===overview,'overview should be restored without redrawing');
   await press('#pause-btn');
   if(!phone){
    await page.keyboard.press('p');
    assert.ok(await page.evaluate(()=>gameData.isPaused));
    await page.keyboard.press('p');
   }
   await page.evaluate(()=>{
    if(gameData.isPaused)throw Error('resume');
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    if(!gameData.isPaused || gameData.lastTime!==0)throw Error('background');
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    if(!gameData.isPaused)throw Error('unattended resume');
   });
   assert.deepEqual(errors,[]);
   console.log(file,'salvo, impact, index, intel, background OK');
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
