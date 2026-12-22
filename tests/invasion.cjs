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
    startGame('normal');resetWaveQueues();const g=gameData;g.skillClock=100;
    const make=type=>({type,position:{...g.path[0]},health:100,maxHealth:100,pathIndex:0,progress:0,speed:3,spawnWave:60});
    function ok(v,k){if(!v)throw Error(k)}
    for(const def of invasionTypes){
      const m=make(def.id),a=make('normal'),d=make('drone');d.isFlying=true;
      g.monsters=[m,a,d];invasion.begin();const t={position:{...m.position},health:100};g.towers=[t];
      invasion.step(m);g.skillClock+=6100;m.health=40;invasion.fallen(a);invasion.step(m);
      if(m.type==='truck')invasion.fallen(m);
      ok(({burrow:m.isGhostInvisible,mirror:g.monsters.length===5,escort:invasion.defend(d,100)===70,
        parasite:invasion.pace(a)>1,jammer:t.silenceUntil>g.skillClock,priest:invasion.pace(m)>1,truck:g.monsters.length===5,walker:m.health===60})[m.type],m.type);
    }
    for(const form of Object.keys(atlas.forms).slice(6)){
      const m=make('boss');m.form=form;g.monsters=[m,make('normal')];invasion.prepare(m);invasion.step(m);g.skillClock+=5100;invasion.step(m);
      if(m.twin){reduceHealth(m.twin,30);ok(m.health===70,form)}
      if(m.modules)ok(invasion.defend(m,100)===50,form);
      if(form==='虚空巨鲸')ok(invasion.defend(m,10)===5,form);
      if(form==='熔岩泰坦'){for(let i=0;i<16;i++)invasion.defend(m,1,true);ok(invasion.pace(m)>1,form)}
      unitArt.icon('enemy','boss',m);
    }
   });
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
