const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
  const mobile=file.includes('phone');
  const page=await browser.newPage({offline:true,viewport:mobile?{width:360,height:740}:{width:1230,height:640},isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});page.on('dialog',d=>d.accept());
  page.setDefaultTimeout(4000);await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL('dist/'+file+'.html').href);
  const press=selector=>mobile?page.tap(selector):page.click(selector);
  await press('#choose-mode');await page.selectOption('#scenario','gold');
  await page.evaluate(()=>{
   const g=gameData,$=id=>document.getElementById(id);
   function ok(x,msg){if(!x)throw Error(msg)}
   function begin(key,sites=false){changeGameState('menu');$('scenario').value=key;$('site-toggle').checked=sites;g.selectedMap='dual';startGame('normal');ok(operations.mode()===key,'start '+key)}
   function finish(){normalQueues.clear();endlessQueues.clear();g.monsters=[];g.monstersSpawned=g.totalMonstersInWave;g.isPaused=false;g.deltaTime=.02;updateGame()}
   startGame('normal');const gold=g.money;ok(operations.mode()==='gold'&&g.pendingWaveGold===3*waveBonus(1),'gold start');
   const towerInfo=$('tower-info-screen');towerInfo.classList.remove('hidden');
   if(!document.querySelector('#tower-info-screen .tower-info-header'))throw Error('tower detail header missing');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   if(!towerInfo.classList.contains('hidden'))throw Error('Escape did not close tower details');
   const m={type:'normal',spawnWave:1,isInitialMonster:true};const k=awardKill(m);ok(awardKill({...m,spawnWave:5})===k*2,'gold tide');ok(awardKill(m,true)===0,'player');
   const small=awardKill({...m,isInitialMonster:false});ok(g.operation.goldKills===2,'no splits');
   for(let i=2;i<24;i++)awardKill(m);ok(saveSession(false,2),'gold save');awardKill(m);ok(g.operation.chestGold===260,'chest');
   activeSlot=1;begin('classic');ok(g.money*4===gold&&awardKill(m)*3===k&&awardKill({...m,isInitialMonster:false})===small,'classic');
   resumeSession(2);ok(g.operation.goldKills===24&&awardKill(m)===k+260,'gold resume');
   begin('convoy');const initial=mapCores()[0],length=g.operation.route.length;startWave();ok(g.currentWave===1,'early');
   for(let i=1;i<=12;i++){ok(g.currentWave===i&&g.isWaveActive,'convoy '+i);if(i===12)ok(g.currentBoss&&g.operation.route.length>length,'escort boss');finish();if(i<12)startWave()}
   ok(g.isVictory&&g.gameState==='victory','convoy win');
   begin('rescue');ok(g.isPaused&&g.towers.length===6&&g.coreHealth===15&&g.currentWave===16,'rescue');
   for(let i=16;i<=18;i++){finish();if(i<18)startWave()}ok(g.isVictory,'rescue win');
   begin('hunt');const first=g.monsters[0];startWave();ok($('field-choice').open,'hunt');$('field-choice').querySelector('[data-hunt="2"]').click();ok(g.currentWave===2&&!first.bountyRate&&g.monsters.at(-1).bountyRate===2.2,'bounty rate');
   startWave();ok(saveSession(false,3),'offer save');changeGameState('menu');resumeSession(3);ok($('field-choice').open,'offer resume');$('field-choice').querySelector('button').click();ok(g.currentWave===3,'offer choose');
   begin('classic',true);g.money=5000;ok(g.operation.sites.length===11,'sites');
   for(const id of ['ruin','ore']){const a=g.operation.sites.find(s=>s.id===id);ok(operations.tap(a.x,a.y),'tap');$('field-choice').querySelector('button').click()}
   ok(g.towers[0]?.level===5&&g.operation.sites.find(s=>s.id==='ore').active&&!g.operation.sites.some(s=>s.id==='gate'),'sites activate');
   for(const [id,expected] of [['bastion',.2],['supply',1.3],['relay',1.08]]){const a=g.operation.sites.find(s=>s.id===id),fake={position:{x:a.x,y:a.y},type:'energy'};ok(id==='bastion'?operations.damageReduction(fake)===expected:id==='supply'?operations.repair(fake)===expected:operations.power(fake)===expected,id+' terrain');}
   ok(saveSession(false,1),'sites save');changeGameState('menu');resumeSession(1);ok(g.operation.sites?.find(s=>s.id==='ruin').spent&&g.towers.length===1,'restore');
   begin('classic');g.waveSettings.endlessMode=true;g.currentWave=149;startWave();const boss=g.currentBoss;ok(boss?.form==='机械母舰'&&boss.parts.length===2,'boss');
   document.querySelector('.boss-row.has-parts').click();$('field-choice').querySelectorAll('button')[1].click();ok(boss.focusPart===1,'aim');operations.impact(boss,1e10);ok(!boss.parts[1].hp&&boss.parts[0].hp>0,'break');
   begin('classic');const legacy=decodeSession(encodeSession(sessionSnapshot()));delete legacy.state.operation;resumeSession(1,legacy);ok(operations.mode()==='classic','legacy');
   if(g.isPaused)pauseBtn.click();g.money=10000;for(const [i,id] of ['rapid','ice','rapid'].entries()){g.selectedTower=id;placeTower(i+2,0)}g.selectedTower=null;ok(g.towers.length===3,'setup');renderGame();
  });
  assert.equal(await page.locator('#lab-open').count(),0);
  assert.doesNotMatch(fs.readFileSync('dist/'+file+'.html','utf8'),/战场管理员|id="lab-dialog"|function verifyAdmin|data-act="spawn"/);
  assert.deepEqual(errors,[]);console.log(file,'operations, economy, save slots, release isolation OK');await page.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

