// 终点致命伤、同帧爆破及多首领结算。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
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
      const result=await page.evaluate(()=>{
        const g=gameData,check=(x,msg)=>{if(!x)throw Error(msg)};
        startGame('normal');resetWaveQueues();
        const seed=g.monsters[0];
        const mob=(type,id)=>({...seed,id,type,speed:0,position:{x:1,y:1},pathIndex:0,progress:0,
          route:g.path,isFlying:false,health:10,maxHealth:10,coreDamage:20,reward:5,spawnWave:1,
          summonTimer:99,rocketTimer:99,bomberTimer:0});
        const a=mob('normal',0),b=mob('boss',1),c=mob('bomber',2),d=mob('normal',3);
        a.pathIndex=g.path.length-1;
        b.pathIndex=g.path.length-2;b.speed=2;b.progress=.999;
        for(const m of [a,c,d]){applyPoison(m,20);m.poisonTimer=.99}
        d.isFrozen=true;d.frozenDuration=2;
        Object.assign(b,{isBurning:true,burnDuration:2,burnDamage:11,burnTimer:.99});
        g.monsters=[a,b,c,d];g.currentBoss=b;
        const cash=g.money;
        g.effectiveDeltaTime=g.deltaTime=.05;
        updateMonsters();
        check(!g.monsters.length&&g.currentGameKills===4&&g.coreHealth===100&&!g.currentBoss,'last tick');
        check(!c.isBomberActivated&&!g.explosions.length&&g.money===cash+20,'lethal damage precedes detonation');
        updateMonsters();check(g.currentGameKills===4&&g.money===cash+20,'no double settlement');
        const wall={type:'energy',position:{x:1,y:1},health:1e8,maxHealth:1e8};
        g.towers=[wall];g.endlessMode.active=true;
        const n=10000;
        const pack=Array.from({length:n},(_,i)=>mob(i%2?'bomber':'normal',i));
        const survivors=pack.filter((m,i)=>i%2===0);
        g.monsters=pack;
        const start=performance.now();updateMonsters();const elapsed=performance.now()-start;
        check(g.explosions.length===1&&wall.health===1e8-240*n/2,'merge graphics only');
        check(g.monsters.length===n/2&&g.monsters.every((m,i)=>m===survivors[i]),'stable survivors');
        check(g.currentGameKills===4&&g.money===cash+20,'self destruct reward');
        const update=updateBossHealthBar;
        let refreshes=0;updateBossHealthBar=()=>{refreshes++;update()};
        const bosses=Array.from({length:60},(_,i)=>({...mob('boss',n+i),health:i<58?0:10}));
        g.monsters.push(...bosses);g.currentBoss=bosses[0];
        batchingFrame=true;try{updateMonsters()}finally{batchingFrame=false}
        check(refreshes===1&&g.currentBoss===bosses[59]&&bossHealthBar.children.length===2,'boss batch');
        check(bossHealthBar.children[0].textContent.includes('#1')&&bossHealthBar.children[1].textContent.includes('#2'),'labels');
        check(g.currentGameKills===62&&g.monsters.length===5002,'kill accounting');
        return {elapsed:+elapsed.toFixed(2),explosions:g.explosions.length,refreshes};
      });
      assert.deepEqual(errors,[]);console.log(file,result);await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
