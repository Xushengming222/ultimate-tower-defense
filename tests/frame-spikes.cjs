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
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const timings=await page.evaluate(async()=>{
        const g=gameData,check=(ok,msg)=>{if(!ok)throw Error(msg)};
        startGame('normal');resetWaveQueues();
        const seed=g.monsters[0];
        g.endlessMode.active=true;
        g.effectiveDeltaTime=g.deltaTime=.05;
        // 对照逐只治疗，覆盖跨区移动、范围边界、禁疗及重复受伤。
        g.monsters=Array.from({length:600},(_,i)=>({...seed,type:'normal',health:100,maxHealth:1000,
          position:{x:i%18,y:Math.floor(i/18)%12},healBlockedUntil:i%17===0?1000:0}));
        const expected=Array(600).fill(100);
        for(let j=0;j<30;j++){
          const center={x:j%18,y:j%12};
          if(j===1){
            const m=g.monsters[2];m.position={x:3,y:1};relocateWounded(m);
            const b=g.monsters[3];b.health=1000;expected[3]=1000;woundedThisStep.delete(b);
            reduceHealth(b,200);expected[3]-=200;
          }
          healNearby(center);
          g.monsters.forEach((m,i)=>{
            if(m.healBlockedUntil<=g.skillClock&&(m.position.x-center.x)**2+(m.position.y-center.y)**2<=4)
              expected[i]=Math.min(1000,expected[i]+8);
            check(m.health===expected[i],'heal '+i+' on '+j);
          });
        }
        woundedThisStep=null;
        const time=[];
        for(const n of [200,1000,4000,8000,10000]){
          g.monsters=Array.from({length:n},(_,i)=>({...seed,id:'m-'+i,type:i%12?'normal':'healer',
            health:5000,maxHealth:10000,progress:i/n,pathIndex:i%(g.path.length-3),
            position:{...g.path[i%(g.path.length-3)]},healerTimer:0}));
          const t=performance.now();updateMonsters();const healMs=performance.now()-t;
          g.pendingActions=[{monster:g.monsters[42],delay:80,damage:30}];
          g.projectiles=[{type:'pierce',hitTargets:new Set([g.monsters[42]])}];
          lastSaved=-20000;g.money=n;
          const begin=performance.now();autoSaveSession();const submit=performance.now()-begin;
          check(!!pendingAutoSave,'background job missing');
          g.money=0;
          while(pendingAutoSave)await new Promise(r=>setTimeout(r,5));
          const copy=decodeSession(localStorage.getItem(sessionKey)).state;
          check(copy.money===n&&copy.monsters.length===n,'snapshot '+n);
          check(copy.monsters[42]===copy.pendingActions[0].monster&&copy.projectiles[0].hitTargets.has(copy.monsters[42]),'identity');
          check(copy.monsters[0].route===copy.monsters[42].route,'shared route');
          time.push([n,+healMs.toFixed(2),+submit.toFixed(2)]);
        }
        g.monsters.length=200;
        lastSaved=-20000;autoSaveSession();
        g.money=321;check(saveSession(true),'manual');
        await new Promise(r=>setTimeout(r,100));
        check(decodeSession(localStorage.getItem(sessionKey)).state.money===321,'old job overwrote manual save');
        lastSaved=-20000;autoSaveSession();clearSession();
        await new Promise(r=>setTimeout(r,100));
        check(!localStorage.getItem(sessionKey)&&!pendingAutoSave,'cleared slot revived');
        window.Worker=class{constructor(){throw Error('unavailable')}};
        lastSaved=-20000;autoSaveSession();
        check(decodeSession(localStorage.getItem(sessionKey)).state.money===321,'fallback');
        g.projectiles=[];g.gameSpeed=8;
        for(let i=0;i<100;i++){createCritEffect(1,1);eventRain('gold_rain',24,.1);eventRain('heal_rain',20,.15)}
        check(g.particles.length<=particleLimit(),'particle cap');
        trimCombatVisuals();renderGame();resetGame();
        await new Promise(r=>setTimeout(r,160));
        check(!g.effects.length&&!g.particles.length,'late effects leaked');
        return time;
      });
      assert.deepEqual(errors,[]);
      console.log(file,'[units, heal ms, autosave submit ms]',JSON.stringify(timings));
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
