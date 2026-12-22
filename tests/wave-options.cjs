const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const name of ['launch','phone','index','indexphone']){
   const mobile=name.includes('phone'),errors=[];
   const page=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,
     viewport:mobile?{width:375,height:740}:{width:1366,height:800}});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(4000);
   await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await page.goto(pathToFileURL('dist/'+name+'.html').href);
   const press=s=>mobile?page.tap(s):page.click(s);
   await page.evaluate(()=>{startGame('normal');pauseBtn.click()});
   await press('#op-settings');
   assert.equal(await page.inputValue('#wave-chain'),'0');
   await page.selectOption('#wave-chain','3');
   await page.selectOption('#wave-tail','3');
   await page.selectOption('#wave-breakSeconds','10');
   await press('#field-pref-breach');
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-waves74.png'});
   await page.evaluate(()=>{
    const g=gameData,check=(ok,msg)=>{if(!ok)throw Error(msg+JSON.stringify([g.currentWave,g.monstersSpawned,g.totalMonstersInWave,g.monsters.length,fieldOps.log().waveGroup,fieldOps.log().prefs,normalQueues.size,g.gameSpeed,g.isPaused]))};
    document.getElementById('field-ops').close();
    changeGameState('menu');resumeSession(1);
    check(g.isPaused&&fieldOps.waveDelay()===10000,'restore delay');
    pauseBtn.click();g.gameSpeed=8;
    const step=()=>{g.deltaTime=1/60;updateGame()};
    step();check(g.currentWave===1,'pending enemies');
    const finish=()=>{for(let i=0;i<60&&normalQueues.size;i++)step();g.monsters.length=1};
    finish();
    const m=g.monsters[0],path=m.route;
    m.pathIndex=path.length-3;m.position={...path.at(-3)};step();
    check(g.currentWave===1&&g.gameSpeed===1,'core warning');g.gameSpeed=8;
    m.pathIndex=0;m.progress=0;m.position={...path[0]};step();
    check(g.currentWave===2&&g.monsters.includes(m),'overlap');
    finish();step();check(g.currentWave===3,'group');
    finish();step();check(g.currentWave===3,'group cap');
    g.monsters=[];step();check(!g.isWaveActive,'clear');
    g.waveStartTime=Date.now()-8000;step();check(g.currentWave===3,'rest');
    g.waveStartTime=Date.now()-11000;step();check(g.currentWave===4&&fieldOps.log().waveGroup===1,'new group');
    finish();g.currentWave=19;step();check(g.currentWave===19,'boss');
    g.currentWave=5;g.rogue={last:0,ranks:{},offer:null};step();check(!g.rogue.offer&&g.currentWave===5,'choice');
    g.rogue=null;fieldOps.log().prefs.manual=true;step();check(g.currentWave===5,'manual');
    fieldOps.log().prefs.manual=false;
    fieldOps.breach(g.monsters[0]);step();check(g.currentWave===5,'breach stops chain');
    g.monsters=[];step();check(g.isPaused&&!g.isWaveActive,'breach pause');
    pauseBtn.click();g.waveStartTime=Date.now()-7000;
    const clock=g.skillClock;step();check(g.skillClock===clock,'extra time is preparation only');
    startGame('normal');pauseBtn.click();
    g.money=1000000;g.selectedTower='beacon';placeTower(2,3);clearBuildChoice();
    const tower=g.towers[0];upgradeBy(tower,49);
    frontier.evolve([tower],'aura');frontier.evolve([tower],'aura_power');
   });
   await press('#op-plans');await press('#bp-growth');await press('#bp-store');await press('#bp-save');
   const cost=await page.evaluate(()=>{
     document.getElementById('field-ops').close();startGame('normal');pauseBtn.click();
     const g=gameData;g.money=1000000;g.vouchers=[{type:'beacon',level:30}];
     const price=g.towerTypes.find(t=>t.id==='beacon').price;
     return towerUpgradeCost({level:30,price},10)+towerUpgradeCost({level:40,price},10);
   });
   await press('#op-plans');await press('#bp-vouchers');
   await page.fill('#bp-budget',String(cost-1));assert.ok(await page.isDisabled('#bp-apply'));
   await press('#bp-layout');await press('#bp-apply');
   assert.deepEqual(await page.evaluate(()=>[gameData.towers[0].level,gameData.money,!!gameData.towers[0].branch]),[30,1000000,false]);
   await press('#bp-undo');await press('#bp-layout');await page.fill('#bp-budget',String(cost));
   await press('#bp-apply');
   assert.deepEqual(await page.evaluate(()=>{const g=gameData,t=g.towers[0];return [t.level,t.branch,t.mastery,t.invested,g.money,g.gameStats.moneySpent]}),
    [50,'aura','aura_power',cost,1000000-cost,cost]);
   await press('#bp-undo');
   assert.deepEqual(await page.evaluate(()=>[gameData.money,gameData.towers.length,gameData.vouchers[0].level,gameData.gameStats.moneySpent]),[1000000,0,30,0]);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
