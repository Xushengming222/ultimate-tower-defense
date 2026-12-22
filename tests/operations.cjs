const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
  const test=file.startsWith('index'),mobile=file.includes('phone');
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
   for(const [id,expected] of [['bastion',.2],['supply',1.3],['relay',1.08]]){const a=g.operation.sites.find(s=>s.id===id),fake={position:{x:a.x,y:a.y},type:'energy'};ok(id==='bastion'?operations.damageReduction(fake)===expected:id==='supply'?frontier.repair(fake)===expected:operations.power(fake)===expected,id+' terrain');}
   ok(saveSession(false,1),'sites save');changeGameState('menu');resumeSession(1);ok(g.operation.sites?.find(s=>s.id==='ruin').spent&&g.towers.length===1,'restore');
   begin('classic');g.waveSettings.endlessMode=true;g.currentWave=149;startWave();const boss=g.currentBoss;ok(boss?.form==='机械母舰'&&boss.parts.length===2,'boss');
   document.querySelector('.boss-row.has-parts').click();$('field-choice').querySelectorAll('button')[1].click();ok(boss.focusPart===1,'aim');operations.impact(boss,1e10);ok(!boss.parts[1].hp&&boss.parts[0].hp>0,'break');
   begin('classic');const legacy=decodeSession(encodeSession(sessionSnapshot()));delete legacy.state.operation;resumeSession(1,legacy);ok(operations.mode()==='classic','legacy');
   if(g.isPaused)pauseBtn.click();g.money=10000;for(const [i,id] of ['rapid','ice','rapid'].entries()){g.selectedTower=id;placeTower(i+2,0)}g.selectedTower=null;ok(g.towers.length===3,'setup');renderGame();
  });
  assert.equal(await page.locator('#lab-open').count(),test?1:0);
  if(!test)assert.doesNotMatch(fs.readFileSync('dist/'+file+'.html','utf8'),/战场管理员|id="lab-dialog"|function verifyAdmin|data-act="spawn"/);
  if(test){
    await press('#lab-open');await page.fill('#lab-password','invalid');await press('#lab-login button');assert.ok(await page.isVisible('#lab-error'));assert.equal(await page.isVisible('#lab-tools'),false);await press('#lab-close');await page.waitForFunction(()=>!gameData.isPaused,null,{polling:30});
    await page.evaluate(()=>gameData.isAdminMode=true);
    if(mobile)await press('#lab-open');else await page.keyboard.press('F8');
    const act=id=>press('#lab-dialog [data-act="'+id+'"]'),tab=id=>press('#lab-dialog [data-tab="'+id+'"]');
    await tab('building');await page.fill('#lab-level','51');await act('upgrade');
    assert.equal(await page.evaluate(()=>!!gameData.operation.testing),false);
    await tab('building');await page.selectOption('#lab-scope','rapid');await page.fill('#lab-level','30');await act('upgrade');
    assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>t.level)),[30,1,30]);await page.selectOption('#lab-scope','');await page.fill('#lab-level','20');await act('upgrade');assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>t.level)),[30,20,30]);
    await act('voucher');assert.equal(await page.evaluate(()=>gameData.vouchers.at(-1).level),20);
    await page.selectOption('#lab-scope','@0');await page.fill('#lab-level','50');await act('upgrade');
    assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>t.level)),[50,20,30]);
    assert.match(await page.locator('#lab-scope option:checked').innerText(),/Lv\.50/);
    await act('voucher');assert.equal(await page.evaluate(()=>bestVoucher(document.querySelector('#lab-gift').value).level),50);
    await tab('loot');await page.selectOption('#lab-relic','mark');await act('one');await act('one');assert.equal(await page.evaluate(()=>frontier.impact({},{type:'boss'})),1.12);await act('remove');assert.equal(await page.evaluate(()=>frontier.impact({},{type:'boss'})),1);await act('all');assert.equal(await page.evaluate(()=>Object.keys(frontier.inventory()).length),5);
    await tab('state');await act('clear');await act('heal');await act('refill');await act('skills');await act('money');
    assert.equal(await page.evaluate(()=>fieldOps.log().prefs.manual),true);
    await act('hold');assert.equal(await page.evaluate(()=>fieldOps.log().prefs.manual),false);
    await act('hold');assert.equal(await page.evaluate(()=>fieldOps.log().prefs.manual),true);
    await tab('enemy');await page.selectOption('#lab-type','heavy');await page.selectOption('#lab-elite','swift');await page.fill('#lab-count','5');await page.fill('#lab-interval','500');await page.selectOption('#lab-lane','1');await act('spawn');
    await tab('state');await act('second');assert.deepEqual(await page.evaluate(()=>[gameData.monstersSpawned,gameData.operation.reinforcements[0]?.left,gameData.coreShield,gameData.playerSkills[0].level]),[3,2,100,20]);
    assert.equal(await page.evaluate(()=>{
      const g=gameData,map=mapConfigs[g.selectedMap],m=g.monsters.at(-1);
      const o=structuredClone(g.operation);o.reinforcements[0].interval=0;
      return m.route===map.routes[1]&&m.progress===0&&m.eliteAffix==='swift'&&!battleLab.valid(o,map);
    }),true);
    await press('#lab-close');await page.waitForFunction(()=>!gameData.isPaused,null,{polling:30});await page.evaluate(()=>{saveSession(false,3);changeGameState('menu');resumeSession(3);if(!gameData.operation.testing||!gameData.operation.reinforcements?.length||gameData.rogue||!frontier.inventory().mark)throw Error('restore lab')});
    await press('#lab-open');await tab('state');await act('second');assert.equal(await page.evaluate(()=>gameData.monstersSpawned),5);await act('clear');await tab('enemy');await page.selectOption('#lab-type','boss');await page.selectOption('#lab-form','机械母舰');await page.fill('#lab-count','3');await page.fill('#lab-interval','0');await act('spawn');assert.equal(await page.locator('.boss-row.has-parts').count(),3);
    if(mobile)await page.setViewportSize({width:844,height:390});
    for(const name of ['enemy','building','loot','state']){await tab(name);assert.ok(await page.evaluate(()=>{const d=document.getElementById('lab-dialog');return d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().bottom<=innerHeight+1&&d.querySelector('main').clientHeight>75}))}
    await act('clear');await tab('enemy');await press('[data-count="10000"]');assert.equal(await page.evaluate(()=>gameData.monsters.length),10000);await tab('state');await act('tick');await act('clear');await press('#lab-close');assert.equal(await page.evaluate(()=>gameData.isPaused),true);
    await page.waitForFunction(()=>!document.querySelector('#lab-dialog').open,null,{polling:30});
    await press('#lab-open');
    const coverage=await page.evaluate(()=>{
      const g=gameData,el=id=>document.getElementById('lab-'+id);
      const act=id=>el('dialog').querySelector(`[data-act="${id}"]`).click();
      const set=(id,v)=>{el(id).value=v;el(id).dispatchEvent(new Event('change'))};
      set('interval',0);set('count',1);set('wave',150);set('elite','');
      const cases=g.monsterTypes.filter(m=>m.id!=='boss').map(m=>[m.id,'']);
      for(const form of ['',...Object.keys(atlas.forms)])cases.push(['boss',form]);
      for(const [id,form] of cases){
        set('type',id);if(id==='boss')set('form',form);
        act('spawn');
        if(!g.monsters.some(m=>m.type===id&&(m.form||'')===form&&m.health>0&&m.route.length>1))throw Error('entry '+id+form);
        act('tick');renderGame();act('clear');
        if(g.monsters.length||g.currentBoss||g.monstersSpawned||g.totalMonstersInWave)throw Error('clear '+id+form);
      }
      const before=JSON.stringify([atlas.profile(),frontier.history?.()]);
      frontier.archive(false);
      if(before!==JSON.stringify([atlas.profile(),frontier.history?.()]))throw Error('debug game changed career');
      return cases.length;
    });
    console.log(file,coverage,'enemy and boss spawn variants verified');
    await press('#lab-close');
    await page.evaluate(()=>{changeGameState('menu');document.getElementById('rogue-toggle').setAttribute('aria-pressed','true');startGame('normal');if(!gameData.rogue||frontier.inventory()?.mark||gameData.operation.testing)throw Error('lab state leaked')});
    await press('#lab-open');await tab('loot');await act('all');
    assert.equal(await page.evaluate(()=>Object.keys(gameData.rogue.relics).length),5);
    await act('remove');assert.equal(await page.evaluate(()=>Object.keys(gameData.rogue.relics).length),4);
  }
  assert.deepEqual(errors,[]);console.log(file,'operations, economy, save slots, isolation and lab OK');await page.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

