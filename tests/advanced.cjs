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
   await press('#home-workshop');await press('[data-tab=trials]');await press('.trial-chapters button:last-child');
   if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+name+'-advanced.png'});
   const scores=await page.evaluate(()=>{
    let seed=962;Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
    const g=gameData,results=[];
    const plans=[
      ['ice','electro','ice','electro','ice','electro','rapid','energy'],
      ['poison','rocket','poison','rocket','poison','rocket','rapid','laser'],
      ['laser','prism','laser','prism','laser','prism','anti-air','anti-air','rocket'],
      ['anti-air','anti-air','anti-air','anti-air','rapid','titan','titan','laser','rapid','beacon','amplifier','poison'],
      ['pierce','pierce','prism','prism','laser','laser','titan','sniper','anti-air','anti-air','rapid','beacon','amplifier','poison'],
      ['anti-air','anti-air','anti-air','anti-air','titan','titan','titan','titan','titan','titan','beacon','amplifier','rapid','prism','poison','laser']
    ];
    for(const plan of plans){
      const i=results.length;
      document.querySelectorAll('[data-trial]')[i].click();document.getElementById('trial-play').click();
      const stage=trials.active(),slots=[],map=mapConfigs[g.selectedMap];
      for(let y=0;y<12;y++)for(let x=0;x<18;x++)if(isPathValid(x,y))slots.push({x,y});
      const score=p=>map.routes.reduce((sum,r)=>sum+r.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<=5).length,0);
      slots.sort((a,b)=>score(b)-score(a));
      for(const type of plan){
        const {x,y}=slots.shift();g.selectedTower=type;placeTower(x,y);
        const t=g.towers.at(-1);if(!t)throw Error('place');
        t.targetMode=stage.link!=null?'core':type==='anti-air'?'unit-escort':'nearest';
      }
      clearBuildChoice();
      function spend(){
        const cap=Math.min(g.money,(stage.budget||1e9)-g.gameStats.moneySpent);
        let spent=0;
        for(let n=0;n<200;n++){
          const t=g.towers.filter(t=>t.level<50&&towerUpgradeCost(t)<=cap-spent&&!supportTowers.has(t.type)).sort((a,b)=>a.level-b.level)[0];
          if(!t)break;
          const cost=towerUpgradeCost(t);g.money-=cost;spent+=cost;g.gameStats.moneySpent+=cost;t.invested+=cost;upgradeBy(t,1);
        }
      }
      if(i>=3)for(const skill of g.skills)skill.auto=true;
      spend();g.isPaused=false;
      for(let j=0;j<14000&&g.gameState==='game';j++){
        g.deltaTime=.05;updateGame();
        if((i===3||i===5)&&g.currentBoss&&g.currentBoss.pathIndex>=3&&availablePoints()>=55)usePlayerSkill('force');
        if(!g.isWaveActive&&g.gameState==='game'){spend();startNextWave()}
      }
      const stars=JSON.parse(localStorage.getItem(sessionKey+'.trials.v1')||'{}')[stage.id]?.stars||0;
      results.push([stage.id,stars,g.gameStats.field?.links?.[stage.link]?.n||0,g.currentGameDamageTaken,g.gameStats.moneySpent]);
      if(g.gameState==='game')throw Error('stuck '+stage.id);
      changeGameState('menu');frontier.show('trials');
    }
    return results;
   });
   console.log(scores);assert.ok(scores.every(s=>s[1]===3));
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
