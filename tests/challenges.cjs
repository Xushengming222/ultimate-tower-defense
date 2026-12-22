const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone']){
      const page=await browser.newPage({offline:true,isMobile:file.includes('phone'),hasTouch:file.includes('phone'),viewport:file.includes('phone')?{width:390,height:844}:{width:1366,height:768}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const result=await page.evaluate(()=>{
        const select=document.getElementById('challenge-mode');
        startGame('normal');
        const standard={money:gameData.money,stats:monsterStats(gameData.monsterTypes.find(m=>m.id==='normal'),1,gameData.difficultySettings.normal)};
        select.value='austerity';select.dispatchEvent(new Event('change'));
        startGame('normal');
        const austerity={money:gameData.money,stats:monsterStats(gameData.monsterTypes.find(m=>m.id==='normal'),1,gameData.difficultySettings.normal)};
        select.value='onslaught';select.dispatchEvent(new Event('change'));
        startGame('normal');
        const onslaught={money:gameData.money,stats:monsterStats(gameData.monsterTypes.find(m=>m.id==='normal'),1,gameData.difficultySettings.normal)};
        gameData.challengeMode='attrition';
        const saved=saveSession();gameData.challengeMode='standard';resumeSession();
        const restored=gameData.challengeMode;
        return {select:!!select,standard,austerity,onslaught,saved,restored};
      });
      assert.deepEqual(errors,[]);assert.equal(result.select,true);assert.equal(result.standard.money,800);assert.equal(result.austerity.money,624);assert.equal(result.austerity.stats.health,result.standard.stats.health);assert.ok(result.onslaught.stats.health>result.standard.stats.health);assert.ok(result.onslaught.stats.speed>result.standard.stats.speed);assert.equal(result.saved,true);assert.equal(result.restored,'attrition');console.log(file,'challenges OK',result);await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
