const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const name of ['launch','phone','index','indexphone']){
 const page=await browser.newPage({offline:true,isMobile:name.includes('phone'),hasTouch:name.includes('phone')});
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;Math.random=()=>.19});
 await page.goto(require('node:url').pathToFileURL('dist/'+name+'.html').href);
 for(const speed of [1,8]){
 const result=await page.evaluate(speed=>{
 const g=gameData;g.selectedMap='classic';g.waveSettings.endlessMode=false;startGame('normal');
 g.money=100000;
 for(const [x,y] of [[1,1],[4,3],[7,3]]){
 g.selectedTower='rapid';placeTower(x,y);upgradeBy(g.towers.at(-1),9)
 }
 clearBuildChoice();fieldOps.log().prefs={chain:3,tail:3,breakSeconds:1};
 g.gameSpeed=speed;
 const groups=[],settlements=[];const base=earnGold;
 const bonus=[1,2,3].reduce((a,w)=>a+waveBonus(w),0);
 earnGold=n=>{if(!g.isWaveActive)settlements.push(n);base(n)};
 for(let i=0;i<6000&&g.isWaveActive;i++){
 g.deltaTime=1/60;updateGame();
 if(groups.at(-1)!==g.currentWave)groups.push(g.currentWave);
 }
 earnGold=base;
 return [groups,settlements,bonus,g.currentGameKills,g.monstersSpawned,g.totalMonstersInWave,g.isWaveActive,g.pendingWaveGold,fieldOps.log().ledger.map(r=>r.kills)];
 },speed);
 console.log(name,speed,JSON.stringify(result));
 assert.deepEqual(result,[[1,2,3],[result[2]],result[2],27,27,27,false,0,[7,9,11]]);
 }
 await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
