const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:375,height:667}:{width:1366,height:768}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const press=s=>mobile?page.tap(s):page.click(s);
      await page.evaluate(()=>{
        const g=gameData;startGame('normal');pauseBtn.click();g.money=200000;
        for(const [x,type] of ['rapid','energy','energy','anti-air','rocket','laser'].entries()){
          g.selectedTower=type;placeTower(x,3);
        }
        upgradeBy(g.towers[2],3);upgradeBy(g.towers[3],48);upgradeBy(g.towers[4],49);
        clearBuildChoice();window.before=g.money;
      });
      await press('#op-group');assert.ok(await page.isDisabled('#op-balance'));await press('#op-all');
      const [first,second]=await page.evaluate(()=>gameData.towers.slice(0,2).map(t=>towerUpgradeCost(t)));
      const initial=first+second;
      for(const value of ['','-1','1.5','0',String(second-1)]){
        await page.fill('#op-budget',value);assert.ok(await page.isDisabled('#op-balance'),value);
      }
      await page.fill('#op-budget',String(initial));
      assert.ok((await page.innerText('#op-balance')).includes('2 座共升 2 级 / '+initial+' 金'));
      if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-budget.png'});
      await press('#op-balance');assert.equal(await page.inputValue('#op-budget'),'0');
      const state=()=>page.evaluate(()=>[before-gameData.money,...gameData.towers.map(t=>t.level)]);
      assert.deepEqual(await state(),[initial,2,2,4,49,50,1]);
      await page.selectOption('#op-type','energy');
      const cost=await page.evaluate(()=>gameData.towers.filter(t=>t.type==='energy').reduce((s,t)=>s+towerUpgradeCost(t,10),0));
      await page.fill('#op-budget',String(cost));await press('#op-balance');
      assert.deepEqual(await state(),[initial+cost,2,12,14,49,50,1]);assert.equal(await page.inputValue('#op-budget'),'0');
      await press('#op-all');await page.fill('#op-budget','999999');
      const total=await page.evaluate(()=>gameData.towers.reduce((s,t)=>s+towerUpgradeCost(t,10),0));
      await press('#op-balance');
      const expected=[initial+cost+total,12,22,24,50,50,11];
      assert.deepEqual(await state(),expected);
      await page.evaluate(()=>{
        const g=gameData;
        if(g.gameStats.moneySpent!==200000-g.money||g.towers.reduce((n,t)=>n+t.invested,0)!==g.gameStats.moneySpent)throw Error('accounting');
        document.getElementById('field-ops').close();changeGameState('menu');resumeSession(1);
      });
      assert.deepEqual(await state(),expected);
      if(mobile)await page.setViewportSize({width:740,height:360});
      await press('#op-group');await press('#op-all');
      await page.evaluate(()=>{gameData.money=1});
      await page.fill('#op-budget','100000');assert.ok(await page.isDisabled('#op-balance'));
      await press('#op-clear');assert.ok(await page.isDisabled('#op-balance'));
      assert.deepEqual(errors,[]);console.log(file,'budget, cap, ten-level discount, reload OK');await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
