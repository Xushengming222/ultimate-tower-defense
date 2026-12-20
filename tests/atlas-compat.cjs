// 传入旧提交可以验证旧版单文件存档在新版本里的兼容性。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const rev=process.argv[2];
    const page=await browser.newPage({offline:true});
    const url=pathToFileURL('dist/launch.html').href;
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    if(rev){
      assert.match(rev,/^[0-9a-f]{7,40}$/i);
      const body=execFileSync('git',['show',rev+':dist/launch.html'],{encoding:'utf8',maxBuffer:4e6});
      await page.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body}));
      await page.goto(url);
      await page.evaluate(()=>{
        startGame('normal');pauseBtn.click();gameData.money=500000;
        gameData.selectedTower='rocket';placeTower(1,2);
        const t=gameData.towers[0];upgradeBy(t,39);t.branch='ember';t.mastery='link';
        if(!saveSession())throw Error('legacy write');
      });
      await page.unroute(url);
    }
    await page.goto(url);
    const result=await page.evaluate(legacy=>{
      const g=gameData;
      if(legacy){
        resumeSession(1);
        const t=g.towers[0];
        if(!g.isPaused||t?.branch!=='ember'||t.mastery!=='link'||t.level!==40||!fieldOps.log().runId)throw Error('legacy resume');
        renderGame();changeGameState('menu');
      }
      const skins=Object.keys(g.towerSkins.availableSkins);
      let renders=0;
      const canvas=document.createElement('canvas');canvas.width=canvas.height=90;
      const c=canvas.getContext('2d',{willReadFrequently:true});
      for(const skin of skins){
        const seen=new Set();
        for(const {id:type} of g.towerTypes){
          function check(level,build){
            c.clearRect(0,0,90,90);
            unitArt.drawTower(c,type,45,45,72,0,0,level,skin,build);
            const pic=canvas.toDataURL();
            if(seen.has(pic))throw Error('duplicate '+[type,level,skin,build?.branch,build?.mastery]);
            seen.add(pic);renders++;
          }
          check(1);check(10);
          for(const branch of frontier.paths({type})){
            for(const n of [20,30])check(n,{branch});
            for(const mastery of frontier.paths({type,branch})){
              for(const n of [40,50])check(n,{branch,mastery});
            }
          }
        }
      }
      for(let i=0;i<3;i++){
        frontier.show('lanes');
        const s=document.getElementById('lane-zone');s.selectedIndex=i;s.onchange();
        document.getElementById('lane-play').click();
        startGame('normal');pauseBtn.click();
        const map=mapConfigs[g.selectedMap];
        if(map.cores.length!==i+1)throw Error('core count');
        for(let wave=1;wave<=16;wave++){
          g.currentWave=wave;
          const route=spawnPosition().route;
          if(route!==map.routes[Math.floor((wave-1)/5)%map.routes.length])throw Error('cycle');
          if(route.some(p=>!g.blockedCells.has(p.x+','+p.y)))throw Error('road');
          renderGame();
        }
        openBattleIntel();
        if(!document.querySelector('.intel-map'))throw Error('route overview');
        changeGameState('menu');
      }
      return {legacy,skins:skins.length,renders,zones:3};
    },!!rev);
    assert.deepEqual(errors,[]);console.log(result);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
