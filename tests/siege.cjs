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
   await press('.journey-mode button:last-child');
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-siege.png'});
   await page.evaluate(()=>{
    const g=gameData,q=s=>document.querySelector(s),key=sessionKey+'.voyage.1';
    const ok=(v,k)=>{if(!v)throw Error(k)};
    const save=localStorage.getItem(key);
    localStorage.setItem(key+'.siege',JSON.stringify({...voyage.read(),land:3,step:7,relics:[2,2]}));
    q('.journey-mode button:last-child').click();
    q('.voyage .op-controls button:enabled').click();
    const v=voyage.active();
    ok(v.hard&&v.form==='深渊双子'&&g.currentBoss?.twin,'twin encounter');
    ok(availablePoints()===100&&v.energy===70,'full');
    const cost=g.playerSkills.find(s=>s.id==='force').cost;
    usePlayerSkill('force');
    ok(availablePoints()===100&&v.energy===70-cost,'reserve');
    const box=document.createElement('section');voyage.brief(box);
    ok(box.textContent.includes('深渊双子')&&box.textContent.includes('重装运输车'),'intel');
    ok(localStorage.getItem(key)===save,'separate saves');
    changeGameState('menu');frontier.show('voyage');
    q('.journey-mode button:first-child').click();ok(voyage.read().step===0,'normal campaign');
   });
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
