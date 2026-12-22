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
    startGame('normal');resetWaveQueues();const g=gameData;g.money=10000;g.isPaused=true;
    const ok=(v,k)=>{if(!v)throw Error(k)};
    for(let x=0;x<18&&g.towers.length<3;x++)if(isPathValid(x,0)){g.selectedTower='sniper';placeTower(x,0)}
    const a=g.towers[0];a.targetMode='highest';a.guardRange=3;
    const m={health:500,type:'normal',speed:3,position:{x:0,y:0},pathIndex:0,route:[{x:0,y:0},{x:10,y:0}]};
    const n={...m,health:10,route:[{x:0,y:0},{x:2,y:0}]};
    const air={...m,health:1,type:'drone',isFlying:true,speed:7,route:[{x:0,y:0},{x:3,y:0}]};
    g.monsters=[m,n,air];ok(findTarget(a,20)===air,'first arrival');
    air.isFrozen=true;air.frozenDuration=5;ok(findTarget(a,20)===n,'frozen');
    n.health=air.health=0;ok(findTarget(a,20)===m&&a.targetMode==='highest','restore');
    g.monsters=[];fieldOps.open('group');
   });
   await press('#op-all');await page.selectOption('#ord-guard','6');await press('.ord-queue summary');await press('#ord-go');
   await press('#ord-pause');
   await page.evaluate(()=>{
    const g=gameData,cash=g.money;g.skillClock+=1000;orders.tick();
    if(g.money!==cash||g.towers.some(t=>t.guardRange!==6))throw Error('guard and pause');
   });
   await press('#ord-picks div:first-child button');
   await press('#ord-pause');
   await page.evaluate(()=>{
    const g=gameData,cash=g.money;g.skillClock+=1000;orders.tick();
    if(g.money>=cash||g.towers[0].autoLevel)throw Error('resume');
    document.getElementById('field-ops').close();saveSession();resumeSession(1);
    if(g.towers.some(t=>t.guardRange!==6))throw Error('restore guard');
   });
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
