const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const name of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
   const mobile=name.includes('phone'),errors=[];
   const page=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:375,height:740}:{width:1366,height:800}});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(4000);
   await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await page.goto(require('node:url').pathToFileURL('dist/'+name+'.html').href);
   const press=s=>mobile?page.tap(s):page.click(s);
   await press('#home-workshop');await press('[data-tab=voyage]');
   const battles=await page.evaluate(elite=>{
    const g=gameData,hp=[];let seed=962;Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<40;i++){
      const opts=[...document.querySelectorAll('.voyage .op-controls button:enabled')];
      (elite&&opts.find(b=>b.textContent.startsWith('精英路线'))||opts[0]).click();
      if(!voyage.active())continue;
      const slots=[],routes=mapConfigs[g.selectedMap].routes;
      for(let x=0;x<18;x++)for(let y=0;y<12;y++)if(isPathValid(x,y))slots.push([x,y]);
      const score=([x,y])=>routes.reduce((s,path)=>s+path.filter(p=>Math.hypot(x-p.x,y-p.y)<=4.5).length,0);
      slots.sort((a,b)=>score(b)-score(a));
      const roster=['rapid','prism','rocket','sniper','rapid','anti-air','laser','prism','titan','sniper','amplifier','beacon'];
      for(const [j,type] of roster.entries())if(g.money>=g.towerTypes.find(b=>b.id===type).price){
        g.selectedTower=type;placeTower(...slots[j]);
      }
      clearBuildChoice();
      for(let n=0;n<200;n++){
        const t=g.towers.filter(t=>!supportTowers.has(t.type)&&t.level<50&&towerUpgradeCost(t)<=g.money).sort((a,b)=>a.level-b.level)[0];
        if(!t)break;const price=towerUpgradeCost(t);g.money-=price;t.invested+=price;upgradeBy(t,1);
      }
      for(const s of g.skills)s.auto=true;
      g.isPaused=false;
      for(let j=0;j<7000&&g.gameState==='game';j++){
        g.deltaTime=.05;updateGame();
        if(!g.isWaveActive&&g.gameState==='game')startNextWave();
      }
      if(!g.isVictory)throw Error('failed node '+i+' hp '+g.coreHealth+' kills '+g.currentGameKills);
      hp.push(g.coreHealth);document.querySelector('#victory-restart').click();
    }
    return {hp,wins:voyage.read().wins};
   },process.env.ELITE==='1');
   console.log(battles);assert.equal(battles.wins,1);assert.equal(battles.hp.length,25);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
