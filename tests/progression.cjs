const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone']) {
      const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const offer=await page.evaluate(()=>{
        const check=(v,msg)=>{if(!v) throw Error(msg)};
        saveAchievements();loadAchievements();
        const g=gameData,a=g.achievements;
        check(a.fastestCompletion===Infinity && a.minMoneySpent===Infinity,'missing records');
        document.querySelector('#rogue-toggle')?.click();
        startGame('hard');resetWaveQueues();
        check(!a.unlockedAchievements.some(id=>/speedRunner|moneySaver/.test(id)),'false unlock');
        const far={type:'normal',health:200,position:{x:1,y:1},route:[{x:1,y:1},{x:1,y:9},{x:0,y:9}],pathIndex:0,progress:0};
        const near={...far,position:{x:3,y:1},route:[{x:3,y:1},{x:0,y:1}]};
        g.monsters=[far,near];
        const gun={type:'sniper',range:20,position:{x:1,y:0},targetMode:'core'};
        check(findTarget(gun)===near,'own route');
        far.isFlying=true;
        check(findTarget(gun)===near,'own drone destination');
        g.monsters=[];
        for(let i=0;i<10;i++)handleKillStreak({type:'boss',spawnWave:i%2+1});
        check(a.maxWaveKills===5 && a.bossKills===10 && a.maxCombo===10 && a.unlockedAchievements.includes('bossSlayer'),'kill tracking');
        recordUpgrade({level:10});
        check(!a.unlockedAchievements.includes('towerMaxLevel'),'low level');
        recordUpgrade({level:MAX_TOWER_LEVEL});
        check(a.unlockedAchievements.includes('towerMaxLevel'),'max level');
        if(isMobileVersion)return null;
        const hunter={...g.towerTypes.find(t=>t.id==='hunter'),type:'hunter',health:2000,position:{x:1,y:2}};
        g.towers=[hunter];g.projectiles=[];
        for(let i=0;i<7;i++) shootTarget(hunter,near);
        check(g.projectiles[0].damage===46 && g.projectiles.at(-1).damage===92,'hunter stacks');
        shootTarget(hunter,{...near});
        check(g.projectiles.at(-1).damage===46,'hunter switched');
        activateSkillEffect('hunter');shootTarget(hunter,near);
        check(g.projectiles.at(-1).damage===92,'hunter active');
        g.towers=[];g.projectiles=[];
        const m={type:'bulwark',health:100,maxHealth:100,position:{x:1,y:1}};
        damageMonster(m,20);damageMonster(m,20);damageMonster(m,20);
        check(m.health===70,'bulwark');
        g.currentWave=5;
        startWave();
        check(g.currentWave===5 && g.isPaused && new Set(g.rogue.offer).size===3,'draft');
        return g.rogue.offer;
      });
      if(offer) {
        if(process.env.PREVIEW)await page.screenshot({path:'../.build-tools/rogue.png'});
        await page.reload();
        await page.evaluate(()=>resumeSession());
        assert.deepEqual(await page.evaluate(()=>gameData.rogue.offer),offer);
        await page.locator('.draft-cards button').first().click({timeout:3000});
        assert.deepEqual(await page.evaluate(()=>[gameData.currentWave,gameData.isPaused,gameData.rogue.last]),[6,false,5]);
      }
      await page.evaluate(()=>{
        const g=gameData;
        resetWaveQueues();
        g.currentWave=20;generateBoss();
        const first=g.currentBoss;
        g.currentWave=40;generateBoss();
        const second=g.currentBoss;
        first.health*=.25;
        updateBossHealthBar();
        const rows=()=>[...document.querySelectorAll('.boss-row')];
        if(rows().length!==2 || !rows()[0].textContent.includes('20波') || !rows()[1].textContent.includes('40波') ||
          !rows()[0].firstChild.style.transform.includes('0.25'))throw Error('boss rows');
        saveSession();resumeSession();
        if(rows().length!==2)throw Error('boss restore');
        g.isPaused=false;
        let bosses=g.monsters.filter(m=>m.type==='boss');
        bosses[0].health=0;
        g.effectiveDeltaTime=.01;g.deltaTime=.01;updateMonsters();
        if(rows().length!==1 || !rows()[0].textContent.includes('40波') || g.currentBoss!==bosses[1])throw Error('wrong boss removed');
        bosses[1].health=0;updateMonsters();
        if(rows().length || g.currentBoss)throw Error('last boss');
        if(!isMobileVersion){
          g.currentWave=45;g.rogue={ranks:{},last:40};
          startWave();const original=g.rogue.offer;
          startWave();
          if(!original || original!==g.rogue.offer)throw Error('rerolled');
          document.querySelector('.draft-cards button').click();
          if(g.currentWave!==46 || g.rogue.last!==45)throw Error('early draft');
        }
        g.waveSettings.endlessMode=false;g.rogue=isMobileVersion?null:{ranks:{},last:45};resetWaveQueues();g.currentWave=49;g.isPaused=false;
        startWave();startWave();
        if(g.currentWave!==50)throw Error('campaign cap');
        resetWaveQueues();g.monsters=[];g.monstersSpawned=g.totalMonstersInWave;
        g.deltaTime=.02;g.isWaveActive=true;updateStep();
        if(g.gameState!=='victory'||g.achievements.hardCompletions!==1)throw Error('clear 50 '+g.gameState);
        document.querySelector('#victory-screen footer button:last-child').click();
        if(g.rogue){if(!g.rogue.offer)throw Error('wave 50 draft');document.querySelector('.draft-cards button').click()}
        if(g.currentWave!==51 || !g.waveSettings.endlessMode || g.isVictory || g.gameState!=='game')throw Error('continue');
      });
      assert.deepEqual(errors,[]);
      console.log(file,'progression OK');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
