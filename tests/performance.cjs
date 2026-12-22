// 运行 node tests/performance.cjs，传入一个 Git 修订号可以对照历史正式版。
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const url=pathToFileURL('dist/launch.html').href;
    const count=Number(process.env.MOBS||1000);
    const mixed=process.env.MIXED==='1'||process.env.EXPANDED==='1';
    let baseline;
    for(const rev of [...process.argv.slice(2),'current']) {
      const p=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      if(rev!=='current'){
        if(!/^[0-9a-f]{7,40}$/i.test(rev))throw Error('Use a commit hash');
        const body=execFileSync('git',['show',rev+':dist/launch.html'],{encoding:'utf8',maxBuffer:4e6});
        await p.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body}));
      }
      await p.addInitScript(()=>{
        window.nextFrame=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=()=>0;
        let seed=962;Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
      });
      await p.goto(url);
      if(process.env.AUDIO==='1'){
        await p.click('#start-game');
        await p.waitForFunction(()=>soundManager.context?.state==='running',{},{timeout:4000,polling:40});
      }
      const result=await p.evaluate(async({count,mixed,evolved,autosave,special,expanded})=>{
        startGame('normal');resetWaveQueues();
        await new Promise(r=>setTimeout(r,400));
        const g=gameData;
        alertRanges.ground=0;alertRanges.airEnabled=false;
        g.gameSpeed=8;g.currentWave=150;g.endlessMode.active=true;
        g.money=1e6;g.isWaveActive=true;
        g.monstersSpawned=g.totalMonstersInWave=count;
        const types=['rapid','magnetic','laser','repair','ice','energy','rocket','prism','pierce','storm','electro','titan'];
        if(expanded)types.push('capacitor','glaive');
        for(let y=2;y<11 && g.towers.length<60;y++)for(let x=0;x<18 && g.towers.length<60;x++){
          if(g.blockedCells.has(x+','+y))continue;
          g.selectedTower=types[g.towers.length%types.length];placeTower(x,y);
          const tower=g.towers.at(-1);upgradeBy(tower,49);tower.fireTimer=Math.random()*tower.fireRate;
          if(special)tower.guardRange=5;
          // 攻城兽会集中拆塔。扩展负载固定双方耐久，仍实际计算每次伤害与拦截。
          if(expanded)tower.maxHealth=tower.health=1e10;
          if(evolved){
            tower.branch=tower.type==='repair'?'service':tower.type==='rocket'?'swarm':'cadence';
            tower.mastery=tower.type==='repair'?'medic':'opening';
          }
        }
        if(expanded && (!g.towers.some(t=>t.type==='glaive')||!g.towers.some(t=>t.type==='capacitor')))throw Error('new weapons missing');
        g.selectedTower=null;
        const typesInWave=['normal','heavy','fast','carapace','mender','ghost','absorber','phase','bulwark','sprinter','shield','healer','reaper','mech','ice-mage'];
        if(special)typesInWave.push('drone','escort','parasite','jammer','walker','burrow','priest');
        if(expanded)typesInWave.push('phalanx','adaptive','scavenger','decoy','besieger');
        g.monsters=Array.from({length:count},(_,i)=>{
          const pathIndex=i%(g.path.length-8);
          const type=mixed?typesInWave[i%typesInWave.length]:'normal';
          const progress=mixed?(i%97)/97:0,a=g.path[pathIndex],b=g.path[pathIndex+1];
          const isFlying=type==='escort'||type==='drone'||type==='decoy';
          return {id:'load-'+i,type,isFlying,health:1e10,maxHealth:1e10,speed:isFlying ? .01 : mixed?.6:.1,progress,pathIndex,route:g.path,
            position:{x:a.x+progress*(b.x-a.x),y:a.y+progress*(b.y-a.y)},spawnWave:150,
            ghostCooldown:(i%101)/20,healerTimer:(i%101)/101,reaperTimer:(i%103)/36,iceMageTimer:(i%107)/36};
        });
        const frames=[],logic=[],draw=[];
        let last,peak=0,saveMs=0;
        const visuals={laser:0,projectiles:0,explosions:0,particles:0,hit:0};
        const seen=new Set(),weapons=new Set();
        const original=damageMonster;
        damageMonster=(m,...args)=>{seen.add(m);if(args[2])weapons.add(args[2]);return original(m,...args)};
        for(let i=0;i<240;i++){
          const t=await new Promise(window.nextFrame);
          const begin=performance.now();
          if(mixed && i===130)for(let j=0;j<count;j+=4)g.monsters[j].health=0;
          g.deltaTime=1/60;updateGame();
          if(autosave&&i===80){
            lastSaved=-20000;
            const before=performance.now();
            autoSaveSession();
            saveMs=+(performance.now()-before).toFixed(2);
          }
          if(i%3===0)createKillParticles(280,180,'255,100,10',12);
          const paint=performance.now();
          ctx.clearRect(0,0,gameCanvas.width,gameCanvas.height);renderGame();
          const end=performance.now();
          if(i%10===0){
            for(const name of ['projectiles','explosions','particles'])visuals[name]=Math.max(visuals[name],g[name].length);
            for(const name of ['laser','hit'])visuals[name]=Math.max(visuals[name],g.effects.filter(e=>e.type===name||name==='hit'&&e.type.endsWith('_hit')).length);
          }
          if(i>=40){frames.push(t-last);logic.push(paint-begin);draw.push(end-paint)}
          last=t;peak=Math.max(peak,g.effects.length);
        }
        if(autosave){
          const saved=decodeSession(localStorage.getItem(sessionKey)).state;
          if(saved.currentWave!==150||saved.monsters.length!==count||saved.towers.length!==60)
            throw Error('autosave did not preserve the battle');
        }
        const mean=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2);
        const p95=a=>+a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1].toFixed(2);
        if(expanded && (!weapons.has('capacitor')||!weapons.has('glaive')))throw Error('new weapons did not hit');
        return {audio:soundManager.context?.state,voices:soundManager.voices,visuals,casualties:g.currentGameKills,worst:+Math.max(...frames).toFixed(2),targets:seen.size,speed:g.gameSpeed,towers:g.towers.length,mobs:g.monsters.length,peakEffects:peak,
          saveMs,frameMs:mean(frames),p95:p95(frames),over33:frames.filter(t=>t>33.4).length,
          logicMs:mean(logic),drawMs:mean(draw),draw95:p95(draw),damage:Math.round(g.gameStats.totalDamage)};
      },{count,mixed,expanded:process.env.EXPANDED==='1',special:process.env.SPECIAL==='1',evolved:process.env.EVOLVE==='1',autosave:process.env.AUTOSAVE==='1'});
      console.log(rev,JSON.stringify(result));
      assert.equal(result.speed,8);assert.equal(result.towers,60);assert.equal(result.mobs,mixed?count-Math.ceil(count/4):count);
      assert.ok(result.damage>0 && Object.values(result.visuals).every(v=>v>0));
      if(rev==='current') {
        assert.ok(result.peakEffects<600);
        if(baseline)assert.deepEqual([result.damage,result.targets],[baseline.damage,baseline.targets]);
      }else baseline=result;
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
