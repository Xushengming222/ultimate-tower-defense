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
   const n=await page.evaluate(()=>{
    startGame('normal');resetWaveQueues();const g=gameData;
    let seed=13843;const random=()=>((seed=seed*16807%2147483647)/2147483647);
    const routes=mapConfigs.tide.routes;
    g.monsters=Array.from({length:3200},(_,i)=>{
      const route=routes[i%2],pathIndex=Math.floor(random()*(route.length-1));
      return {route,pathIndex,progress:0,position:{...route[pathIndex]},health:i%11?10+i%97:0,
        type:i%7===0?'drone':i%5===0?'healer':i%41===0?'boss':'normal',speed:1+i%9,
        isFlying:i%7===0,isGhostInvisible:i%13===0,isElite:i%19===0,isStunned:i%23===0,stunDuration:.4};
    });
    const queries=Array.from({length:500},(_,i)=>({
      type:['rapid','anti-air','rocket'][i%3],position:{x:Math.floor(random()*18),y:Math.floor(random()*12)},
      targetMode:i<180?'nearest':['highest','lowest','elite','air','boss','unit-healer','farthest','eta','fast','core'][i%10],
      guardRange:i%4===1?0:i%16,range:1+i%11
    }));
    const expected=queries.map(q=>findTarget(q,q.range));
    combatGrid.begin();
    try{
      queries.forEach((q,i)=>{
        if(findTarget(q,q.range)!==expected[i])throw Error('selection changed '+i);
      });
      for(const m of g.monsters.slice(0,200))if(!m.isFlying)stormPush(m);
      const actual=queries.map(q=>findTarget(q,q.range));combatGrid.end();
      queries.forEach((q,i)=>{if(findTarget(q,q.range)!==actual[i])throw Error('post push '+i)});
    }finally{combatGrid.end()}
    return queries.length*2;
   });assert.equal(n,1000);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
