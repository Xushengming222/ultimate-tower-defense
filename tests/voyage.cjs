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
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-voyage.png'});
   await page.evaluate(()=>{
    const g=gameData,q=s=>document.querySelector(s),slot=localStorage.getItem(sessionKey);
    for(let i=0;i<40;i++){
      const r=voyage.read();
      if(r.land!==Math.floor(i/8)||r.step!==i%8)throw Error('progress '+i);
      const btn=q('.voyage .op-controls button:enabled');if(!btn)throw Error('choice '+i);btn.click();
      if(!voyage.active())continue;
      if(!g.isPaused||!g.monsters.length)throw Error('deployment '+i);
      if(r.step===7&&!g.currentBoss?.form)throw Error('boss '+i);
      g.isPaused=false;
      for(let j=0;j<800&&g.gameState==='game';j++){
        for(const m of g.monsters)m.health=0;
        g.deltaTime=.05;updateGame();
        if(!g.isWaveActive&&g.gameState==='game')startNextWave();
      }
      if(!g.isVictory)throw Error('stalled '+i);
      q('#victory-restart').click();
    }
    if(voyage.read().wins!==1||voyage.read().stars!==25||slot!==localStorage.getItem(sessionKey))throw Error('isolation');
    q('.voyage-tech button').click();
    if(voyage.read().tech[0]!==1)throw Error('tech');
   });await page.reload();assert.equal(await page.evaluate(()=>voyage.read().tech[0]),1);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
