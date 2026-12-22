const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=name=>require('node:url').pathToFileURL('dist/'+name+'.html').href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 const transfers={};
 try{for(const name of ['launch','phone','index','indexphone'].filter(n=>fs.existsSync(n+'.html'))){
  const mobile=name.includes('phone'),edition=name.startsWith('index')?'test':'release';
  const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning')console.log(m.text())});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);page.setDefaultTimeout(4000);
  await page.goto(url(name));const press=s=>mobile?page.tap(s):page.click(s);
  if(mobile&&transfers[edition])await page.evaluate(file=>{
    fieldValidate(file);localStorage.setItem(slotKey(3),file.data);resumeSession(3);
    if(gameData.draft?.ids.length!==5||gameData.towers[0]?.type!=='energy')throw Error('cross-device resume');
    changeGameState('menu');recruitment.toggle(false);activeSlot=1;
  },transfers[edition]);
  await press('#start-game');await press('#recruit-toggle');await press('[data-difficulty=normal]');
  if(!await page.locator('#recruit-dialog').isVisible())await page.evaluate(()=>{activeSlot=1;startGame('normal')});
  assert.equal(await page.locator('#recruit-dialog section button').count(),9);
  for(let i=1;i<=5;i++)await press(`#recruit-dialog section button:nth-child(${i})`);
  await press('#recruit-dialog footer button:first-child');
  const file=await page.evaluate(()=>{
    const g=gameData,ok=(v,k)=>{if(!v)throw Error(k)},$=id=>document.getElementById(id);
    ok(g.draft?.ids.length===5&&g.isPaused&&g.currentWave===1,'draft');
    ok(towerSelection.querySelectorAll('.tower-option').length===5,'filter');
    const cell=()=>{for(let y=0;y<12;y++)for(let x=0;x<18;x++)if(isPathValid(x,y))return [x,y]};
    const add=type=>{g.selectedTower=type;placeTower(...cell());clearBuildChoice()};
    add(g.towerTypes.find(t=>!recruitment.allowed(t.id)).id);ok(!g.towers.length,'locked');
    const money=g.money;$('plan-start').click();ok(campaign.planning,'begin');add('energy');ok(g.towers.length===1&&g.money<money&&!saveSession(),'preview');
    $('plan-cancel').click();ok(!campaign.planning&&!g.towers.length&&g.money===money&&g.isPaused,'rollback');
    $('plan-start').click();add('energy');$('plan-keep').click();ok(g.towers.length===1&&saveSession(),'commit');
    const file={format:'td-save-1',edition:fieldEdition,data:localStorage.getItem(slotKey(activeSlot))};fieldValidate(file);
    g.currentWave=10;g.isWaveActive=false;g.skillPoints=0;g.money=5000;startWave();
    const offer=g.draft.offer.join();ok($('recruit-dialog').open,'reinforcements');$('recruit-dialog').querySelector('aside button:last-child').click();
    ok(g.skillPoints===30&&g.draft.bought,'supply');$('recruit-dialog').close();resumeSession();
    ok(g.draft.offer.join()===offer&&g.draft.bought&&g.skillPoints===30,'draft resume');
    $('recruit-dialog').querySelector('section button:last-child').click();$('recruit-dialog').querySelector('footer button').click();
    ok(g.currentWave===11&&Object.values(g.draft.ranks)[0]===1,'reinforce');
    // 两种模式在同一波触发时，先征召，再选肉鸽奖励。恢复待选项只开一次波。
    g.currentWave=15;g.rogue={last:10,ranks:{},offer:null};g.isWaveActive=false;startWave();
    ok($('recruit-dialog').open&&!$('rogue-draft').open,'draft first');
    $('recruit-dialog').querySelector('section button').click();$('recruit-dialog').querySelector('footer button').click();
    ok(g.currentWave===15&&!$('recruit-dialog').open&&$('rogue-draft').open,'contract second');
    const offers=g.rogue.offer.join();$('rogue-draft').close();resumeSession();
    ok(g.rogue.offer.join()===offers&&$('rogue-draft').open,'dual resume');
    $('rogue-draft').querySelector('[data-contract]').click();
    ok(g.currentWave===16&&g.rogue.last===15&&g.draft.last===15,'dual next');
    campaign.capture(true);g.coreHealth=0;g.isGameOver=true;changeGameState('game-over');
    const before=JSON.stringify(localStorage);document.querySelector('.rewind-block button').click();
    ok(frontier.practice?.rewind&&g.coreHealth>0&&g.isPaused&&!saveSession(),'rewind');
    g.isVictory=true;changeGameState('victory');ok(JSON.stringify(localStorage)===before,'practice persisted');
    changeGameState('menu');ok(!frontier.practice,'leave');return file;
  });
  if(!mobile)transfers[edition]=file;
  await page.evaluate(()=>{
    recruitment.toggle(false);startGame('normal');resetWaveQueues();const g=gameData;
    const ok=(v,k)=>{if(!v)throw Error(k)},make=(type,x=1)=>({type,position:{x,y:1},health:10000,maxHealth:10000,speed:2,progress:0,pathIndex:0,spawnWave:60});
    const gun=type=>({...g.towerTypes.find(t=>t.id===type),level:1,type,health:2000,position:{x:0,y:1},fireTimer:0});
    const c=gun('capacitor'),b=gun('glaive');g.towers=[c];g.monsters=[];g.effectiveDeltaTime=.05;
    for(let i=0;i<82;i++)updateTowers();ok(chargeRatio(c)===1,'stored');
    const m=make('normal');g.monsters=[m];updateTowers();ok(g.projectiles[0].damage===3*c.damage&&chargeRatio(c)===0,'discharge');
    activateSkillEffect('capacitor');ok(shotDamage(c)===3*c.damage,'overload');
    g.towers=[b];ok(!validLayer(b.type,{isFlying:true})&&!validLayer(c.type,{isFlying:true}),'layer');
    for(const step of [.02,.16,1.3])for(const active of [false,true]){
      g.projectiles=[];g.monsters=Array.from({length:5},(_,i)=>make('normal',.7+i*.68));
      b.skillActive=active;shootTarget(b,g.monsters[0]);g.effectiveDeltaTime=step;
      for(let i=0;i<80&&g.projectiles.length;i++)updateProjectiles();
      const hits=g.monsters.map(m=>(10000-m.health)/b.damage);
      ok(!g.projectiles.length&&String(hits)===(active?'3,3,3,3,3':'1,1,2,1,1'),'return '+step+' '+hits);
    }
    g.skillClock=100;const t=make('boss');t.form='深渊双子';g.monsters=[t];invasion.prepare(t);reduceHealth(t,6000);
    ok(t.separated&&t.health===2000&&t.twin.health===2000,'split');invasion.step(t);ok(t.phaseHint==='分离','split hint');
    reduceHealth(t,2000);ok(t.echo&&t.twin.enraged&&!t.twin.echo&&t.twin.twinSide,'rage');
    invasion.step(t.twin);ok(t.twin.phaseHint==='狂暴','rage hint');
    const carrier=make('boss');carrier.form='机械母舰';g.monsters=[carrier];invasion.prepare(carrier);invasion.step(carrier);g.skillClock+=6100;invasion.step(carrier);
    createRocketProjectile(gun('rocket'),carrier);ok(invasion.intercept(g.projectiles.pop())&&!carrier.drones,'intercept');
    for(const def of specialistEnemies){
      const a=make(def.id),z=make('normal');g.monsters=[a,z];invasion.begin();a.health=4000;invasion.fallen(z);invasion.step(a);
      if(def.id==='phalanx')ok(z.guarded>g.skillClock,'shield');
      if(def.id==='adaptive'){invasion.defend(a,100,c);ok(invasion.defend(a,100,c)===88&&invasion.defend(a,100,b)===100,'adapt')}
      if(def.id==='scavenger')ok(a.health===5200,'meal');
      if(def.id==='decoy')ok(g.monsters.length===4&&g.monsters.at(-1).isFlying,'decoy');
      if(def.id==='besieger'){ok(a.aim,'aim');g.skillClock+=1600;invasion.step(a);ok(g.projectiles.at(-1).isBossRocket,'siege')}
      renderGame();
    }
  });
  assert.deepEqual(errors,[]);await page.close();console.log(name,'campaign, weapons, bosses and reinforcements OK');
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
