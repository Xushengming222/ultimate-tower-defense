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
   await press('#home-workshop');await press('[data-tab=voyage]');
   await press('.voyage .op-controls button:enabled');
   const run=await page.evaluate(()=>{
    const g=gameData,slots=[];
    for(let x=0;x<18;x++)for(let y=0;y<12;y++)if(isPathValid(x,y))slots.push([x,y]);
    const score=([x,y])=>g.path.filter(p=>Math.hypot(x-p.x,y-p.y)<=4).length;
    slots.sort((a,b)=>score(b)-score(a));
    for(const [i,type] of ['rapid','rocket','prism','rapid','sniper','laser'].entries()){
      if(g.money>=g.towerTypes.find(b=>b.id===type).price){g.selectedTower=type;placeTower(...slots[i])}
    }
    clearBuildChoice();g.isPaused=false;
    for(let i=0;i<5000&&g.gameState==='game';i++){
      g.deltaTime=.05;updateGame();
      if(!g.isWaveActive&&g.gameState==='game')startNextWave();
    }
    return {win:g.isVictory,hp:g.coreHealth,kills:g.currentGameKills,damage:g.gameStats.totalDamage,step:voyage.read().step};
   });
   console.log(run);assert.ok(run.win&&run.damage>0&&run.kills>0&&run.step===1);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
