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
   await press('#home-workshop');await press('[data-tab=training]');await press('#sim-compare');
   await page.fill('#sim-wave','12');await page.fill('#sim-count','22');await page.fill('#sim-gold','6500');await page.selectOption('#sim-mob','heavy');
   await press('#sim-play');
   const run=async speed=>page.evaluate(speed=>{
    const g=gameData;if(!g.isPaused||!frontier.practice?.duel)throw Error('missing preparation');
    if(!g.towers.length){
      for(let x=0;x<14&&!g.towers.length;x++)if(isPathValid(x,4)){g.selectedTower='rapid';placeTower(x,4)}
      g.selectedTowerForInfo=g.towers[0];sellTower();
      if(g.money!==6500||g.gameStats.moneySpent||g.gameStats.towersBuilt)throw Error('prep refund');
    }
    startWaveEarly();if(g.currentWave!==12||g.money+g.gameStats.moneySpent!==6500)throw Error('reset');
    if(!g.towers.length)for(let x=0;x<14;x++){
      if(!isPathValid(x,4))continue;
      g.selectedTower=x%3===0?'sniper':'rapid';
      if(g.money>=g.towerTypes.find(t=>t.id===g.selectedTower).price)placeTower(x,4);
    }
    const t=g.towers[0];
    if(!frontier.practice.duel.baseline)Object.assign(t,{squadMask:3,guardRange:4,targetMode:'farthest'});
    if(t.squadMask!==3||t.guardRange!==4||t.targetMode!=='farthest')throw Error('opening');
    clearBuildChoice();g.gameSpeed=speed;g.isPaused=false;
    for(let i=0;i<15000&&g.gameState==='game';i++){g.deltaTime=.033;updateGame()}
    if(!g.isVictory)throw Error('no result '+g.gameState+' '+g.monsters.length+' '+g.currentGameKills);
    return [g.skillClock,g.gameStats.totalDamage,g.currentGameKills,g.money];
   },speed);
   const a=await run(1);await press('.sim-reuse');await press('#victory-restart');const b=await run(8);
   assert.deepEqual(a,b);assert.equal(await page.locator('#victory-screen .sim-results .changed').count(),0);
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-compare.png'});
   await press('.sim-replace');await press('#victory-restart');
   await page.evaluate(()=>{
     const g=gameData;g.isPaused=false;g.gameSpeed=8;
     for(let i=0;i<3000&&g.gameState==='game';i++){g.deltaTime=.05;updateGame()}
     if(!document.querySelector('#game-over-screen .sim-results .changed'))throw Error('comparison loss');
     if(!g.gameStats.field.firstBreachAt)throw Error('no first impact');
     if(localStorage.getItem(sessionKey))throw Error('saved');
   });
   await press('#game-over-screen .report-home');assert.equal(await page.evaluate(()=>!!frontier.practice),false);
   await page.selectOption('#sim-mob','custom');
   await page.selectOption('#sim-difficulty','hell');await page.fill('#sim-wave','81');await page.fill('#sim-gold','9000000');
   await page.fill('#sim-roster input >> nth=0','1000');assert.equal(await page.isDisabled('#sim-play'),true);
   await press('#sim-roster button:nth-child(3)');await page.selectOption('#sim-form','静默');
   await press('#sim-compare');await page.fill('#sim-seed','819');
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-custom.png'});
   await press('#sim-play');
   const mixed=async speed=>page.evaluate(speed=>{
     const g=gameData;
     if(g.difficulty!=='hell'||g.currentWave!==81||g.totalMonstersInWave!==27||g.currentBoss?.form!=='静默')throw Error('roster');
     if(!g.towers.length){
       g.selectedTower='sniper';
       for(let x=0;x<15&&!g.towers.length;x++)if(isPathValid(x,4))placeTower(x,4);
       const t=g.towers[0],cost=towerUpgradeCost(t,39);
       g.money-=cost;g.gameStats.moneySpent+=cost;t.invested+=cost;
       upgradeBy(t,39);t.branch='siege';t.mastery='opening';clearBuildChoice();
     }
     const t=g.towers[0];
     if(t.level!==40||t.mastery!=='opening'||t.branch!=='siege')throw Error('level or branch');
     const before=[t.damage,t.range,t.fireRate,t.health,t.invested,g.money];
     g.isPaused=false;g.gameSpeed=speed;
     for(let i=0;i<15000&&g.gameState==='game';i++){g.deltaTime=.021;updateGame()}
     if(g.gameState==='game')throw Error('did not finish');
     return [...before,g.isVictory,g.currentGameKills,g.skillClock,g.gameStats.totalDamage];
   },speed);
   const first=await mixed(1);
   await press('.sim-reuse:visible');await press('.report-card:visible footer button:last-child');
   assert.deepEqual(await mixed(8),first);
   await press('.report-home:visible');
   await page.selectOption('#sim-mob','custom');await press('#sim-roster button:first-child');
   await press('#sim-play');
   assert.deepEqual(await page.evaluate(()=>[gameData.totalMonstersInWave,frontier.practice.roster.escort,!!frontier.practice.duel]),[38,8,false]);
   assert.equal(await page.evaluate(()=>towerRefund({invested:100})),60);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
