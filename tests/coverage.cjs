const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
   const mobile=file.includes('phone');
   const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(5000);
   await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
   const press=s=>mobile?page.tap(s):page.click(s);
   const shot=async n=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+n+'.png'})};
   await page.goto(pathToFileURL('dist/'+file+'.html').href);
   await page.evaluate(()=>{
     gameData.selectedMap='tide';startGame('normal');pauseBtn.click();
     const g=gameData,check=(v,m)=>{if(!v)throw Error(m)};
     const t={health:100,position:{x:5,y:3},type:'energy',range:5};
     const route=[{x:0,y:0},{x:10,y:0},{x:10,y:5}];
     const tail=coverage.finalStretch(route,false,7);
     check(tail.length===3&&tail[0].x===8&&tail[0].y===0,'corner tail');
     check(Math.abs(coverage.analyze(coverage.finalStretch(route,true,5),true,[]).total-5)<1e-7,'air tail');
     check(coverage.finalStretch(route,false,30).length===3,'short route');
     let a=coverage.analyze(route,false,[t,t]);
     check(a.total===15&&a.covered===8&&a.longest===6,'circle, overlaps & gap around corner');
     a=coverage.analyze(route,true,[t]);check(a.covered===0&&a.total===Math.hypot(10,5),'air');
     a=coverage.analyze(route,true,[{...t,type:'anti-air',range:18}]);check(a.total===a.covered,'air range');
     check(!coverage.analyze(route,false,[{...t,type:'anti-air'},{...t,type:'howitzer'},{...t,type:'repair'},{...t,isFrozen:true},{...t,health:0}]).covered,'non-attacking towers counted');
     g.money=5000;g.selectedTower='rapid';placeTower(6,3);g.selectedTower='beacon';placeTower(7,3);
     clearBuildChoice();g.vouchers=[{type:'anti-air',level:26}];renderGame();
   });
   await press('#op-stats');await press('#field-ops nav button:nth-child(2)');
   await press('.review-tabs button:nth-child(2)');await shot('coverage');
   const before=parseFloat(await page.innerText('#cov-percent'));
   assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('#cov-route option')).every(o=>o.textContent.includes('%'))));
   await press('#cov-place');
   assert.ok(parseFloat(await page.innerText('#cov-percent'))>before);
   assert.ok(await page.isDisabled('#cov-place'));
   assert.match(await page.innerText('#cov-advice'),/覆盖率 .* → /);
   await page.evaluate(()=>document.querySelector('#cov-place').click());
   assert.equal(await page.evaluate(()=>gameData.towers.length),3);
   await press('#cov-best');
   assert.ok(await page.isEnabled('#cov-place'));
   await press('.review-tabs button:last-child');await page.selectOption('#cov-route','1');
   assert.equal(await page.innerText('#cov-percent'),'0%');
   assert.match(await page.innerText('#cov-place'),/26/);
   await press('.review-tabs button:nth-child(2)');
   assert.equal(await page.inputValue('#cov-route'),'1');
   await press('.review-tabs button:last-child');
   await page.evaluate(()=>gameData.money=0);
   await press('#cov-options summary');
   await page.waitForSelector('#cov-picks button');
   assert.equal(await page.locator('#cov-picks button').count(),1);
   assert.match(await page.innerText('#cov-picks'),/免费/);
   await press('#cov-picks button');
   assert.equal(await page.evaluate(()=>gameData.vouchers.length),1);
   await shot('coverage-air');
   await press('#cov-place');
   assert.ok(await page.evaluate(()=>gameData.towers.at(-1).level===26&&!gameData.vouchers.length));
   assert.ok(parseFloat(await page.innerText('#cov-percent'))>0);
   assert.equal(await page.locator('#cov-picks button').count(),0);
   await page.evaluate(()=>{gameData.money=5000;gameData.towers.at(-1).range=50});
   await press('.review-tabs button:last-child');
   assert.equal(await page.innerText('#cov-percent'),'100%');
   assert.ok(await page.isDisabled('#cov-fill'));
   assert.equal(await page.getAttribute('#cov-boost','aria-pressed'),'true');
   assert.match(await page.innerText('#cov-advice'),/已全线覆盖.*可覆盖/);
   await press('#cov-options summary');await page.waitForSelector('#cov-picks button');
   const offers=await page.locator('#cov-picks button').allTextContents();
   const parsed=offers.map(s=>s.match(/(\d+) 金 \/ ([\d.]+) 格/));
   for(const offer of parsed)if(offer[2]===parsed[0][2])assert.ok(+offer[1]>=+parsed[0][1]);
   await shot('boost');
   await page.selectOption('#cov-scope','5');
   await press('.review-tabs button:nth-child(2)');
   assert.equal(await page.inputValue('#cov-scope'),'5');
   assert.equal(await page.inputValue('#cov-route'),'1');
   assert.ok(parseFloat(await page.innerText('#cov-gap'))<=5);
   await press('#cov-boost');await shot('core-tail');
   await press('#cov-weak');
   assert.equal(await page.evaluate(()=>{
     const opts=[...document.querySelectorAll('#cov-route option')].map(o=>parseFloat(o.textContent.match(/([\d.]+)%/)[1]));
     return Math.min(...opts)===parseFloat(document.querySelector('#cov-percent').textContent);
   }),true);
   await press('.review-tabs button:first-child');
   await press('#field-ops header button');
   await page.evaluate(()=>{
     const g=gameData;
     resetWaveQueues();
     g.monsters=g.monsterTypes.map(m=>({type:m.id,health:1,position:g.path[0],pathIndex:0,progress:0,route:g.path,isFlying:m.id==='drone',form:m.id==='boss'?'静默':undefined}));
     g.monsters.push({...g.monsters.find(m=>m.type==='boss'),form:'熔心'});
     document.getElementById('battle-intel').open=true;showBattleIntel();
     for(const row of document.querySelectorAll('.intel-enemy')){
       row.click();
       if(!row.nextElementSibling?.matches('.enemy-advice')||!row.nextElementSibling.querySelector('canvas'))throw Error('missing advice '+row.textContent);
       if(row.textContent.includes('boss')&&!/静默.*熔心/.test(row.nextElementSibling.textContent))throw Error('multiple forms');
     }
   });
   await press('.intel-enemy:has-text("无人机")');await shot('advice');
   await press('#battle-intel .enemy-advice button');
   assert.equal(await page.inputValue('#cov-type'),'anti-air');
   assert.equal(await page.evaluate(()=>gameData.isPaused),true);
   await page.evaluate(()=>{
     document.getElementById('field-ops').close();damageCore(200);gameData.isGameOver=true;changeGameState('game-over');
   });
   await press('#game-over-screen .op-report');await press('#field-ops nav button:nth-child(2)');
   await press('.review-tabs button:last-child');assert.ok(await page.isHidden('#cov-place'));
   assert.deepEqual(errors,[]);console.log(file,'coverage geometry, advice, construction, vouchers, report OK');await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
