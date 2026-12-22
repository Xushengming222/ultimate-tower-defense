const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone','index','indexphone']){
      const page=await browser.newPage({offline:true,viewport:file.includes('phone')?
        {width:390,height:844}:{width:1366,height:768}});
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        const check=(ok,msg)=>{if(!ok)throw Error(msg)};
        startGame('normal');
        resetWaveQueues();
        const g=gameData;
        const byId=id=>document.getElementById(id);
        const skills=id=>g.playerSkills.find(s=>s.id===id);
        const ult=skills('ultimate');
        const price=playerUpgradeCost(skills('sky'));
        g.money=price;
        upgradePlayerSkill('sky');
        check(!g.money && skills('sky').level===2,'upgrade');
        g.endlessMode.active=true;
        for(const wave of [150,300,600]){
          g.currentWave=wave;
          const hit=playerDamage(ult);
          check(hit>monsterStats(g.monsterTypes.find(m=>m.id==='normal'),wave,g.difficultySettings.normal).health,'scaling');
          const mob={type:'boss',position:{x:6,y:8},health:1e8,maxHealth:1e8};
          g.monsters=[mob];
          g.effects=[];
          executePlayerSkill(ult);
          g.deltaTime=.05;
          for(let i=0;i<50;i++) updateEffects();
          check(1e8-mob.health===hit,'one hit per cast');
          for(const id of ['wind','sky','earth']){
            const hp=mob.health;
            ({wind:executeWindSkill,sky:executeSkySkill,earth:executeEarthSkill})[id](6,8);
            check(hp-mob.health===playerDamage(skills(id)),'damage '+id);
          }
        }
        g.isSkySkillActive=false;
        g.monsters=[];
        g.money=50000;
        g.isPaused=true;
        syncPauseTools();
        for(let x=0;x<2;x++){g.selectedTower='howitzer';placeTower(x,3)}
        const [a,b]=g.towers;
        check(a && b,'build');
        activateSkill('howitzer');
        check(!g.skillCooldowns.howitzer,'unused refresh');
        a.cooldown=b.cooldown=9;
        showTowerInfo(a);
        const paused=()=>!!byId('pause-tools').offsetHeight;
        check(!paused() && byId('aim-panel').hidden,'pause overlap');
        activateSkill('howitzer');
        check(!a.cooldown && !b.cooldown && !g.pendingActions.length && !g.projectiles.length,'nuke refresh');
        byId('fire-howitzer').click();
        check(!paused() && g.isHowitzerTargeting,'aim');
        const rect=gameCanvas.getBoundingClientRect();
        const cell=g.effectiveCellSize || g.cellSize;
        const ratio=(!isMobileVersion && g.pixelRatio) || devicePixelRatio;
        const point={clientX:rect.left+(g.gridOffset.x+5.5*cell)*ratio*rect.width/gameCanvas.width,
          clientY:rect.top+(g.gridOffset.y+6.5*cell)*ratio*rect.height/gameCanvas.height};
        for(let i=0;i<2;i++) {
          if(isMobileVersion){
            const touch={touches:[point],changedTouches:[point],preventDefault(){}};
            handleCanvasTouchStart(touch);
            handleCanvasTouchEnd(touch);
          } else handleCanvasClick(point);
        }
        check(a.cooldown>0 && g.projectiles.length===1 && paused(),'manual shot');
        const button=isMobileVersion?'mobile-player-skill-btn':'player-skills-toggle';
        byId(button).click();
        check(!paused() && !byId('ability-tip')?.offsetWidth,'default compact panel');
        const card=byId('skill-ultimate');
        if(isMobileVersion)card.querySelector('header').click();
        else card.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
        check(byId('ability-tip').offsetWidth && byId('ability-tip').textContent.includes(playerDamage(ult)),'tip');
        g.isPaused=false;
        syncPauseTools();
        g.coreHealth=0;
        updateStep();
        check(g.gameState==='game-over' && byId('restart-game').offsetHeight>0,'defeat');
        byId('restart-game').click();
        check(g.currentWave===1 && g.gameState==='game' && !g.towers.length && skills('sky').level===1,'replay');
        resetWaveQueues();
        changeGameState('victory');
        byId('victory-screen').querySelector('.report-home').click();
        check(g.gameState==='menu','home');
      });
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(file,'damage, reload, pause, report OK');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
