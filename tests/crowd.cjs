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
     startGame('normal');resetWaveQueues();
     const g=gameData,option=document.getElementById('compact-crowd');
     if(!option.checked)throw Error('compact default');
     const unit=(type,opts={})=>({type,health:100,maxHealth:100,position:{x:4,y:2},...opts});
     const mixed=[unit('normal'),unit('heavy',{health:300,maxHealth:600}),unit('healer'),
       unit('drone',{isFlying:true}),unit('fast',{isElite:true}),unit('ghost',{isGhostInvisible:true}),
       unit('boss'),unit('boss')];
     for(const n of [1000,4000,8000,10000,20000]){
       g.monsters=mixed.concat(Array.from({length:n-mixed.length},()=>unit('normal')));
       const snapshot=g.monsters.slice();
       renderMonsters();
       if(crowdUnits.length!==7||crowdUnits[0]!==mixed[1]||crowdBosses.length!==2)throw Error('category or boss');
       if(crowdCounts[0]!==n-6||crowdLife[0]!==100*(n-7)+300||crowdMax[0]!==100*(n-7)+600)throw Error('sum');
       if(snapshot.length!==g.monsters.length||snapshot.some((m,i)=>m!==g.monsters[i]))throw Error('order');
     }
     option.click();renderMonsters();
     if(crowdUnits.length!==8||g.displaySettings.compactCrowd)throw Error('opt out');
   });
   await page.reload();
   assert.equal(await page.isChecked('#compact-crowd'),false);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
