const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const report=await page.evaluate(()=>{
        const g=gameData;
        startGame('normal');resetWaveQueues();
        const sample=g.monsters[0],original=healingSweep;
        let sweeps=0;
        const measured=list=>{sweeps++;return original(list)};
        const times=[];
        function make(n,kind){
          const types=['normal','fast','sprinter','mender','berserker','phase','teleporter','healer','heavy'];
          return Array.from({length:n},(_,i)=>{
            const pathIndex=i%(g.path.length-8);
            const p=g.path[pathIndex],q=g.path[pathIndex+1],progress=kind===0?0:(i*53%89)/89;
            const type=kind===0?(i%12?'normal':'healer'):types[i%types.length];
            const m={...sample,type,serial:i,id:String(i),health:kind===0?5000:20.3+i*29%9990,maxHealth:10000,
              pathIndex,progress,position:{x:p.x+progress*(q.x-p.x),y:p.y+progress*(q.y-p.y)},
              isFlying:false,route:g.path,speed:kind===0?1:2+i%9,healerTimer:0,teleportTimer:0,baseCoreDamage:5};
            if(kind){
              if(i%11===0){m.isFrozen=true;m.frozenDuration=.1}
              if(i%13===0)m.healBlockedUntil=3000;
              if(i%21===0){m.isStunned=true;m.stunDuration=1}
              if(i%17===0){m.health=10000;applyPoison(m,31);m.poisonTimer=.99}
              if(i%19===0){m.isBurning=true;m.burnTimer=.99;m.burnDamage=23;m.burnDuration=3}
              if(i%23===0){m.eliteAffix='regenerator';m.eliteAffixTimer=2}
              if(i%27===0){m.type='drone';m.isFlying=true}
              if(i%31===0){m.health=4;applyPoison(m,40);m.poisonTimer=.99}
              if(i%43===0){m.type='bomber';m.bomberTimer=0}
              if(i%61===0){m.type='splitter';m.health=0}
            }
            return m;
          });
        }
        function run(n,kind,fast){
          g.monsters=make(n,kind);g.effects=[];g.explosions=[];g.endlessMode.active=kind!==2;
          g.skillClock=0;g.effectiveDeltaTime=g.deltaTime=.05;g.gameSpeed=8;
          g.money=0;g.currentGameKills=0;g.coreHealth=100;
          healingSweep=fast?measured:()=>null;
          const time=performance.now();
          batchingFrame=true;
          try{updateMonsters()}finally{batchingFrame=false;healingSweep=original}
          const ms=performance.now()-time;
          return {ms,army:g.monsters,cash:g.money,kills:g.currentGameKills};
        }
        for(const [n,kind] of [[1500,1],[3200,2],[10000,0],[10000,1]]){
          const slow=[],fast=[];
          for(let j=0;j<5;j++){
            const a=run(n,kind,false),b=run(n,kind,true);
            if(a.cash!==b.cash||a.kills!==b.kills||a.army.length!==b.army.length)throw Error('settlement');
            for(let i=0;i<a.army.length;i++){
              const m=a.army[i],t=b.army[i];
              if(m.health!==t.health||m.serial!==t.serial||m.pathIndex!==t.pathIndex||m.coreDamage!==t.coreDamage||
                m.progress!==t.progress||m.healerTimer!==t.healerTimer||m.position.x!==t.position.x||m.position.y!==t.position.y)
                throw Error('unit '+[n,kind,i,m.type,m.health,t.health,m.progress,t.progress].join('/'));
            }
            slow.push(a.ms);fast.push(b.ms);
          }
          const median=v=>+v.sort((a,b)=>a-b)[2].toFixed(2);
          times.push([n,kind,median(slow),median(fast)]);
        }
        if(sweeps!==20)throw Error('dense path not used');
        // 少数伤员不应为全体单位建立治疗事件表。
        g.monsters=make(2000,0);g.monsters.forEach((m,i)=>{if(i>15)m.health=m.maxHealth});
        healingSweep=measured;updateMonsters();healingSweep=original;
        if(sweeps!==20)throw Error('sparse path');
        // 终点前方已有医疗兵，抵达核心后不能再收到它的治疗。
        const units=make(2000,0),goal=g.path.at(-1);
        const escaped=units[1999];
        Object.assign(escaped,{position:{...goal},pathIndex:g.path.length-1,coreDamage:1});
        Object.assign(units[0],{position:{...goal},type:'healer',healerTimer:0});
        g.monsters=units;g.coreHealth=100;healingSweep=measured;updateMonsters();healingSweep=original;
        if(sweeps!==21||g.monsters.includes(escaped)||escaped.health!==5000||g.coreHealth!==99)throw Error('breach');
        const stop=make(2000,0);
        Object.assign(stop[1999],{position:{x:0,y:0},type:'healer',healerTimer:0});
        Object.assign(stop[1998],{position:{...goal},pathIndex:g.path.length-1,coreDamage:100});
        const unprocessed=stop[0];unprocessed.position={x:0,y:0};
        g.monsters=stop;g.coreHealth=1;healingSweep=measured;updateMonsters();healingSweep=original;
        if(sweeps!==22||unprocessed.health!==5040||g.coreHealth!==0)throw Error('interrupted step');
        return times;
      });
      console.log(file,'[units, scenario, old ms, new ms]',JSON.stringify(report));assert.deepEqual(errors,[]);await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
