// 用真实按钮验证取消、Esc、确认后的金额，以及弹窗打开后原选区变化的保护。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
    const mobile=file.includes('phone'),errors=[];
    const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:320,height:568}:{width:1280,height:720}});
    page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4500);
    const press=id=>mobile?page.tap(id):page.click(id);
    const yes=()=>press('#game-confirm-dialog[open] [data-confirm-accept]');
    const no=()=>press('#game-confirm-dialog[open] [data-confirm-cancel]');
    await page.goto(pathToFileURL('dist/'+file+'.html').href);
    const before=await page.evaluate(()=>{
      const g=gameData;g.waveSettings.endlessMode=true;startGame('normal');pauseBtn.click();
      g.money=50000;g.selectedTower='energy';placeTower(2,3);placeTower(3,3);clearBuildChoice();
      const t=g.towers[0];upgradeBy(t,49);t.branch='cadence';t.mastery='cadence_drive';t.health=3215;
      showTowerInfo(t);return [g.money,g.gameStats.moneySpent,t.health];
    });
    const state=()=>page.evaluate(()=>[gameData.money,gameData.gameStats.moneySpent,gameData.towers[0].health]);
    await press('#reset-evolution');await no();assert.deepEqual(await state(),before);
    await press('#reset-evolution');
    assert.match(await page.innerText('#game-confirm-dialog'),/600 金币/);await yes();
    assert.deepEqual(await state(),[before[0]-600,before[1]+600,before[2]]);
    assert.equal(await page.evaluate(()=>!!gameData.towers[0].branch||!!gameData.towers[0].mastery),false);
    await press('#close-tower-info');await page.evaluate(()=>fieldOps.open('group'));
    await press('#op-all');await press('[data-store=A]');await press('#op-clear');
    const members=()=>page.evaluate(()=>gameData.towers.filter(t=>t.squadMask&1).length);
    assert.equal(await members(),2);
    await press('[data-store=A]');await page.keyboard.press('Escape');assert.equal(await members(),2);
    await press('[data-store=A]');await yes();assert.equal(await members(),0);
    await press('#op-all');await press('#op-sell');assert.match(await page.innerText('#game-confirm-dialog'),/1 座达到 20 级/);
    if(process.env.SHOTS_DIR)await page.screenshot({path:process.env.SHOTS_DIR+'/'+file+'-confirm.png'});
    await page.evaluate(()=>document.getElementById('op-clear').click());await yes();
    assert.equal(await page.evaluate(()=>gameData.towers.length),2);
    await press('#op-all');await press('#op-sell');await no();
    const expected=await page.evaluate(()=>gameData.money+gameData.towers.reduce((sum,t)=>sum+towerRefund(t),0));
    await press('#op-sell');await yes();
    assert.deepEqual(await page.evaluate(()=>[gameData.money,gameData.towers.length]),[expected,0]);
    assert.deepEqual(errors,[]);await page.close();console.log(file,'respec, squad, stale selections, confirm and cancel OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
