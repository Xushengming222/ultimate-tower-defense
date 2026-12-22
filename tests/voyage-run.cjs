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
   if(process.env.SIEGE==='1')await press('.journey-mode button:last-child');
   const battles=await page.evaluate(({elite,siege})=>{
    const g=gameData,hp=[];let seed=962;Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<40;i++){
      if(siege)document.querySelector('.voyage-tech button:enabled')?.click();
      const opts=[...document.querySelectorAll('.voyage .op-controls button:enabled')];
      (elite&&opts.find(b=>b.textContent.startsWith('精英路线'))||opts[0]).click();
      if(!voyage.active())continue;
      const slots=[],routes=mapConfigs[g.selectedMap].routes;
      for(let x=0;x<18;x++)for(let y=0;y<12;y++)if(isPathValid(x,y))slots.push([x,y]);
      const score=([x,y])=>routes.reduce((s,path)=>s+path.filter(p=>Math.hypot(x-p.x,y-p.y)<=4.5).length,0);
      slots.sort((a,b)=>score(b)-score(a));
      const roster=['rapid','prism','rocket','sniper','rapid','anti-air','laser','prism','titan','sniper','amplifier','beacon'];
      if(siege&&g.currentBoss)roster.splice(0,12,'titan','sniper','titan','prism','laser','rapid','anti-air','sniper','beacon','amplifier');
      if(siege&&voyage.active().r.land===2&&!g.currentBoss)roster[5]='repair';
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
        if(siege&&g.gameState==='game'&&g.isWaveActive&&availablePoints()>=55&&!(g.forceUntil>g.skillClock)&&
          (g.currentBoss&&g.currentBoss.pathIndex>2||g.monsters.length>=9))usePlayerSkill('force');
        if(!g.isWaveActive&&g.gameState==='game')startNextWave();
      }
      if(!g.isVictory)throw Error('failed node '+i+' hp '+g.coreHealth+' kills '+g.currentGameKills);
      hp.push(g.coreHealth);document.querySelector('#victory-restart').click();
    }
    return {hp,wins:voyage.read().wins,best:voyage.read().best};
   },{elite:process.env.ELITE==='1',siege:process.env.SIEGE==='1'});
   console.log(battles);assert.equal(battles.wins,1);assert.ok(battles.best>=25&&battles.best<=65);assert.equal(battles.hp.length,25);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
