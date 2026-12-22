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
    startGame('normal');resetWaveQueues();const g=gameData;g.skillClock=200;
    const make=()=>({type:'normal',position:{x:2,y:3},health:5000,maxHealth:5000});
    const m=make(),n=make();g.monsters=[m,n];
    const tower=type=>({type,damage:100,position:{x:1,y:3},range:8});
    const hit=k=>damageMonster(m,100,false,k,tower(k));
    hit('ice');hit('electro');m.isFrozen=true;hit('titan');
    if(m.isFrozen)throw Error('freeze');
    applyPoison(m,10,tower('poison'));hit('storm');hit('rocket');
    if(!n.isPoisoned||m.isPoisoned)throw Error('toxic');
    m.pullMark=2000;hit('electro');hit('laser');createPrismLaserEffect(tower('prism'),m);
    m.health=1400;hit('hunter');hit('sniper');hit('sniper');
    const stats=fieldOps.log().links;
    if(Object.keys(stats).length!==7||Object.values(stats).some(r=>r.n!==1))throw Error(JSON.stringify(stats));
    saveSession();resumeSession(1);renderGame();
    if(!fieldOps.log().links[5].damage)throw Error('save');
   });
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
