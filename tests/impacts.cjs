const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const name of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
   const mobile=name.includes('phone'),errors=[];
   const page=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:375,height:740}:{width:1366,height:800}});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(4000);
   await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await page.goto(require('node:url').pathToFileURL('dist/'+name+'.html').href);
   const press=s=>mobile?page.tap(s):page.click(s);
   await page.evaluate(()=>{
    const g=gameData;g.selectedMap='tide';startGame('normal');resetWaveQueues();
    const route=mapConfigs.tide.routes[1];g.coreShield=27;g.coreHealth=100;
    const monster={type:'breaker',health:50,maxHealth:100,position:{...route.at(-1)},route,coreDamage:12,spawnWave:1};
    g.monsters=[monster];resolveBreach(0,route.at(-1));
    const row=fieldOps.log().impacts[0];
    if(g.coreHealth!==90||row.lane!==1||row.shield!==27||row.loss!==10)throw Error(JSON.stringify(row));
    g.monsters=[{...monster,type:'escort',isFlying:true}];resolveBreach(0,route.at(-1));
    startWaveEarly();
    g.monsters=[{...monster,type:'normal',spawnWave:1}];resolveBreach(0,route.at(-1));
    g.monsters=[{...monster,type:'escort',isFlying:true,spawnWave:2}];resolveBreach(0,route.at(-1));
    const [a,b]=fieldOps.log().ledger;
    if(a.lost!==3||a.shield!==27||a.life!==34||b.lost!==1||b.life!==12)throw Error('wave attribution');
    startWaveEarly();fieldOps.open();
   });
   await press('.impact-jump');await press('.impact-body button');
   assert.equal(await page.inputValue('#cov-route'),'1');assert.equal(await page.inputValue('#cov-type'),'anti-air');
   await press('.review-tabs button:first-child');await page.selectOption('.op-impact select','1');
   await press('.wave-review summary');await press('.wave-review button[aria-pressed]');
   assert.equal(await page.locator('.wave-list>div').count(),2);
   assert.match(await page.innerText('.wave-list'),/盾 −27.*生命 −34/);
   const links=page.locator('.wave-routes button');
   assert.equal(await links.count(),3);
   await links.filter({hasText:'地面 ×2'}).click();
   assert.equal(await page.inputValue('#cov-route'),'1');assert.equal(await page.inputValue('#cov-type'),'energy');
   await press('.review-tabs button:first-child');
   await page.waitForSelector('.wave-review[open] .wave-routes button');
   assert.equal(await page.locator('.wave-list>div').count(),2);
   await links.first().click();
   assert.equal(await page.inputValue('#cov-type'),'anti-air');
   await press('.review-tabs button:first-child');
   await page.waitForSelector('.wave-review[open] .wave-routes button');
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-impacts.png'});
   await page.evaluate(()=>{
    document.getElementById('field-ops').close();saveSession();resumeSession(1);
    if(fieldOps.log().impacts.length!==4||fieldOps.log().ledger[0].lost!==3)throw Error('lost impacts');
   });
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
