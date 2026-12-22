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
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const press=s=>mobile?page.tap(s):page.click(s);
      const shot=async name=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+name+'.png'})};
      await shot('home');
      await press('#home-workshop');await press('[data-tab=training]');
      if(mobile){await page.setViewportSize({width:844,height:390});await shot('sandbox');await page.setViewportSize({width:390,height:844})}
      await press('#workshop header button');await press('#start-game');
      await page.selectOption('#challenge-mode','climate');
      await press('[data-difficulty=normal]');await press('#pause-btn');
      await page.evaluate(()=>{
        const g=gameData;
        const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
        const start=g.money;
        g.selectedTower='energy';placeTower(1,2);
        document.getElementById('op-undo').click();
        assert(g.money===start&&g.towers.length===0&&!g.blockedCells.has('1,2'),'paid undo');
        g.vouchers=[{type:'rocket',level:30}];g.selectedTower='rocket';placeTower(1,2);
        document.getElementById('op-undo').click();
        assert(g.vouchers[0].level===30&&!g.towers.length&&g.money===start,'voucher undo');
        g.selectedTower='rocket';placeTower(1,2);clearBuildChoice();
        const t=g.towers[0];t.branch='ember';
        const m={...g.monsters[0],health:10000,maxHealth:10000,type:'normal',position:{x:1,y:0}};
        g.monsters=[m];resolveBlast({type:'rocket',tower:t,damage:100,position:{...m.position},lock:m});
        assert(m.health===9900&&m.isBurning&&m.burnDamage===10,'ember');
        g.effectiveDeltaTime=g.deltaTime=1;m.speed=0;
        for(let i=0;i<3;i++)updateMonsters();
        assert(m.health===9870&&!m.isBurning&&t.record.damage===130,'burn ticks');
        g.currentWave=6;assert(frontier.weather()===1&&frontier.rate(t)===.92,'snow');
        g.currentWave=11;assert(attackRange(t)===t.range-.5,'sand');
        g.currentWave=16;assert(frontier.power(t)===1.15,'thunder');
        g.displaySettings.particleQuality='auto';g.fps=28;
        assert(frontier.detail()===0,'adaptive effects');
        g.fps=60;g.frameBudgetEma=32;
        assert(frontier.detail()===0,'frame budget emergency effects');
        g.frameBudgetEma=20;
        assert(frontier.detail()===1,'frame budget medium effects');
        g.frameBudgetEma=8;
        assert(frontier.detail()===2,'frame budget recovery');
        g.displaySettings.particleQuality='ultra';g.displaySettings.contrastHp=true;
        assert(frontier.detail()===3,'ultra');
        fieldOps.log().prefs={boss:true,danger:true};
        pauseBtn.click();g.gameSpeed=8;g.currentWave=20;generateBoss();fieldOps.flush();
        assert(g.isPaused&&g.gameSpeed===1,'boss auto pause');
        pauseBtn.click();hitTower(t,t.health);fieldOps.flush();
        assert(g.isPaused&&t.guardUsed,'danger auto pause');
        const wanted=g.monsters.length;
        assert(saveSession(),'write mobile');
        const file={format:'td-save-1',edition:fieldEdition,data:localStorage.getItem(slotKey(1))};
        fieldValidate(file);
        resumeSession(1);
        assert(g.challengeMode==='climate'&&g.monsters.length===wanted&&g.towers[0].branch==='ember','climate save');
        showTowerInfo(g.towers[0]);renderGame();
      });
      await shot('evolve');await press('#close-tower-info');
      await page.evaluate(()=>{
        const g=gameData;
        const a=g.towers[0];
        const m={...g.monsters[0],position:{x:1,y:0},type:'normal',health:100,maxHealth:100};
        g.monsters=[m];g.money=10000;g.selectedTower='poison';placeTower(2,2);placeTower(3,2);
        const [t,u]=g.towers.slice(-2);
        applyPoison(m,10,t);applyPoison(m,20,u);m.speed=0;
        g.effectiveDeltaTime=g.deltaTime=1;updateMonsters();
        if(t.record.damage!==20||u.record.damage!==40)throw Error('mixed poison attribution');
        g.selectedTower=null;
        const old=g.money;
        window.confirm=()=>false;
        fieldOps.open('group');
        document.getElementById('op-all').click();document.getElementById('op-sell').click();
        if(g.towers.length!==3||g.money!==old)throw Error('cancel sell');
        const expected=old+g.towers.reduce((s,t)=>s+towerRefund(t),0);
        window.confirm=()=>true;document.getElementById('op-sell').click();
        if(g.money!==expected||g.towers.length||g.blockedCells.has('1,2'))throw Error('sell');
        document.getElementById('field-ops').close();
        changeGameState('game-over');
        document.querySelector('#game-over-screen .op-report').click();
        if(!document.getElementById('field-ops').open)throw Error('report');
        document.getElementById('field-ops').close();changeGameState('menu');frontier.show('history');
        if(!document.querySelector('#workshop article'))throw Error('history');
      });
      assert.deepEqual(errors,[]);await page.close();
      console.log(file,'weather, auto pause, undo, poison, fire, sell, history OK');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
