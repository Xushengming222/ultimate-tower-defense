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
    g.monsters=[];g.rogue={ranks:{}};g.isPaused=false;
    for(const wave of [140,160,180,200]){
      g.currentWave=wave;generateBoss();const b=g.currentBoss;
      invasion.step(b);
      if(b.form==='虚空巨鲸'){b.barrier=.08*b.maxHealth;b.nextPulse=g.skillClock+800}
      if(b.form==='熔岩泰坦'){b.hits=13;b.lastShot=g.skillClock}
      b.pathIndex=b.route.length-(wave===200?3:12);
      b.position={...b.route[b.pathIndex]};
    }
    resizeCanvas();updateBossHealthBar();renderGame();
    resizeCanvas();
    const pixels=ctx.getImageData(0,0,gameCanvas.width,gameCanvas.height).data;
    if(!pixels.some(v=>v!==0))throw Error('layout cleared canvas');
    const bar=bossHealthBar.textContent;
    for(const s of ['盾 8%','减伤 50%','共生','蓄热 13/16','号核心'])if(!bar.includes(s))throw Error(s+bar);
    if(bossHealthBar.children.length!==5||!bossHealthBar.querySelector('.imminent'))throw Error('boss status');
   });
   if(mobile)await page.evaluate(()=>{
    const r=bossHealthBar.getBoundingClientRect(),n=document.getElementById('session-notice').getBoundingClientRect();
    if(bossHealthBar.querySelector('.imminent').getBoundingClientRect().right>r.right+1)throw Error('critical boss not visible');
    if(n.bottom>r.top&&n.top<r.bottom||r.height>62||bossHealthBar.scrollWidth<=bossHealthBar.clientWidth)throw Error('compact bars '+r.height);
   });
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-commanders.png'});
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
