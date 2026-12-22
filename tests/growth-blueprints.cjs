const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const file of ['launch','phone','index','indexphone']){
   const mobile=file.includes('phone');
   const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
   page.setDefaultTimeout(5000);
   const press=s=>mobile?page.tap(s):page.click(s);
   await page.goto(pathToFileURL('dist/'+file+'.html').href);
   const cost=await page.evaluate(()=>{
    startGame('normal');pauseBtn.click();
    const g=gameData;g.money=100000;g.selectedTower='energy';placeTower(2,3);
    const t=g.towers[0];
    // 模拟连续点击十级升级，计入每次十连的折扣。
    for(const levels of [10,10,10,10,9]){
     const price=towerUpgradeCost(t,levels);
     t.invested+=price;g.money-=price;g.gameStats.moneySpent+=price;upgradeBy(t,levels);
    }
    if(!frontier.evolve([t],'cadence')||!frontier.evolve([t],'cadence_sync'))throw Error('evolution');
    clearBuildChoice();return t.invested;
   });
   await press('#op-plans');await press('#bp-growth');await press('#bp-store');await press('#bp-save');
   assert.match(await page.innerText('#bp-name'),/1 座/);
   await page.evaluate(()=>{
    document.getElementById('field-ops').close();startGame('normal');pauseBtn.click();gameData.money=100000;
   });
   await press('#op-plans');await page.fill('#bp-budget','100000');await press('#bp-apply');
   assert.deepEqual(await page.evaluate(()=>{
    const g=gameData,t=g.towers[0];
    return [t.level,t.branch,t.mastery,t.invested,g.money,g.gameStats.moneySpent];
   }),[50,'cadence','cadence_sync',cost,100000-cost,cost]);
   await page.close();console.log(file,'growth blueprint OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
