// 验证几个维修专精的实际结算、减伤归属、停表与读档，不只检查文案。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
    const errors=[],page=await browser.newPage({offline:true,viewport:{width:1024,height:650}});
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL('dist/'+file+'.html').href);
    await page.evaluate(()=>{
      const g=gameData,check=(v,msg)=>{if(!v)throw Error(msg)},near=(a,b,msg)=>check(Math.abs(a-b)<1e-6,msg+' '+a+' expected '+b);
      startGame('normal');pauseBtn.click();resetWaveQueues();g.money=1e7;
      g.monsters=[];g.operation.sites=[];g.coreHealth=100;g.deltaTime=g.effectiveDeltaTime=.05;
      for(const [i,type] of ['repair','energy','bastion','howitzer'].entries()){
        g.selectedTower=type;placeTower(i+1,3);
      }
      clearBuildChoice();
      const [r,t,d,h]=g.towers;
      upgradeBy(r,39);const base=repairBuildingAmount(r),rate=towerInterval(r);
      const freeze=target=>{
        const list=g.towers;g.towers=[target];
        try{advanceEnemySkill({type:'ice-mage',iceMageTimer:0},0,g.path,false,.05)}
        finally{g.towers=list}
        const time=target.frozenTimer;target.isFrozen=false;target.frozenTimer=0;return time;
      };
      r.branch='service';r.mastery='service_cycle';
      near(towerInterval(r),rate/1.25/1.12,'cycle rate');near(repairBuildingAmount(r),base,'cycle amount');
      const frozen=freeze(r);r.mastery='service_drive';near(freeze(r),frozen*.7,'drive thaw');
      near(towerInterval(r),rate/1.25/1.1,'drive rate');near(repairBuildingAmount(r),base,'drive amount');
      r.branch='restore';r.mastery='restore_suture';
      near(repairBuildingAmount(r),base*1.45*1.12,'suture power');near(towerInterval(r),rate,'suture interval');
      r.mastery='restore_shell';near(repairBuildingAmount(r),base*1.45,'shell amount');
      t.health=t.maxHealth-900;g.skillClock=100;
      const heal=()=>{r.fireTimer=99;updateRepairs(.05)};
      heal();near(t.repairGuardUntil,2100,'duration');
      g.skillClock=400;heal();near(t.repairGuardUntil,2400,'refresh');
      t.supportDamageReduction=0;
      function loss(target){const before=target.health;hitTower(target,100);return before-target.health}
      near(loss(t),90,'single guard');near(r.record.prevented,10,'credited repair');
      t.guardSource=d;t.supportDamageReduction=.26;
      g.operation.sites=[{id:'bastion',...t.position}];
      near(loss(t),50,'combined cap');near(r.record.prevented,14,'capped credit');near(d.record.prevented,26,'dome credit');
      g.operation.sites=[];t.supportDamageReduction=0;
      showTowerInfo(t);check(towerInfoSpecial.textContent.includes('维修护甲'),'guard detail');closeTowerInfo();
      h.isFrozen=true;h.frozenTimer=1;showTowerInfo(h);
      check(document.getElementById('fire-howitzer').disabled,'frozen nuke enabled');
      h.isFrozen=false;h.movingUntil=g.skillClock+500;showTowerInfo(h);
      check(document.getElementById('fire-howitzer').disabled,'moving nuke enabled');
      h.movingUntil=0;showTowerInfo(h);document.getElementById('fire-howitzer').click();
      check(g.selectedHowitzer===h,'select nuke');freeze(h);
      check(!g.isHowitzerTargeting&&!g.selectedHowitzer&&!g.projectiles.length,'frozen nuke was not canceled');
      check(saveSession(false,2),'save repair state');resumeSession(2);
      const [saved,damaged]=g.towers;check(damaged.repairGuardSource===saved,'lost source after restore');
      g.isPaused=true;g.deltaTime=8;updateGame();near(g.skillClock,400,'paused clock');
      near(damaged.repairGuardUntil,2400,'restore expiry');
      damaged.supportDamageReduction=0;g.skillClock=2399;near(loss(damaged),90,'last millisecond');
      g.skillClock=2400;near(loss(damaged),100,'expiry');
      saved.fireTimer=0;g.deltaTime=g.effectiveDeltaTime=.05;updateTowers();
      check(!damaged.repairGuardSource&&!damaged.repairGuardUntil,'stale reference');
    });
    assert.deepEqual(errors,[]);await page.close();console.log(file,'repair effects, caps, save, expiry and nuke interlock OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
