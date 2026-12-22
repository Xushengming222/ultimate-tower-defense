const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone','index','indexphone']) {
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        deviceScaleFactor:mobile?2:1,viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
      page.setDefaultTimeout(4000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const press=s=>mobile?page.tap(s):page.click(s);
      const choose=(n,action)=>press('[data-slot="'+n+'"] [data-action="'+action+'"]');
      const values=()=>page.evaluate(()=>slotNumbers.map(n=>{
        const data=localStorage.getItem(slotKey(n));
        if(!data)return null;
        const g=decodeSession(data).state;
        return [g.currentWave,g.money,g.difficulty];
      }));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await press('#start-game');
      await press('[data-difficulty="normal"]');
      await press('#pause-btn');
      if(mobile){
        const point=()=>page.evaluate(()=>{
          const r=gameCanvas.getBoundingClientRect(),g=gameData;
          return [r.left+g.gridOffset.x+g.cellSize*2.5,r.top+g.gridOffset.y+g.cellSize*2.5];
        });
        await press('#mobile-tower-btn');
        await press('#tower-selection [data-id="energy"]');
        assert.ok(!await page.isVisible('#mobile-tower-panel'));
        await press('#mobile-cancel');
        await press('#pause-btn');
        await press('#quick-build [data-type="energy"]');
        await page.touchscreen.tap(...await point());
        assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>t.position)),[{x:2,y:2}]);
        await press('#mobile-cancel');
        await page.setViewportSize({width:844,height:390});
        await page.waitForFunction(()=>gameData.cellSize>30);
        const [x,y]=await point();
        const cdp=await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        await page.waitForSelector('#tower-readout:visible');
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        assert.ok(!await page.isVisible('#tower-info-screen'));
        await page.touchscreen.tap(x,y);
        await press('#close-tower-info');
        await press('#mobile-skill-btn');
        await press('#skill-selection .skill-auto:first-of-type, #skill-selection .skill-auto');
        assert.ok(await page.evaluate(()=>gameData.skills[0].auto));
        await press('#mobile-skill-btn');
        await page.setViewportSize({width:360,height:740});
        await page.waitForFunction(()=>gameData.cellSize===20);
        const box=await page.evaluate(()=>{
          const g=gameData,r=gameCanvas.getBoundingClientRect();
          g.gifts=[{x:3,y:3,type:'hunter',level:28}];
          return [r.left+g.gridOffset.x+3.5*g.cellSize,r.top+g.gridOffset.y+3.5*g.cellSize];
        });
        await page.touchscreen.tap(...box);
        assert.equal(await page.evaluate(()=>gameData.selectedTower),'hunter');
        await page.touchscreen.tap(...box);
        assert.equal(await page.evaluate(()=>gameData.towers.at(-1).level),28);
        await press('#pause-btn');
      }
      await page.evaluate(()=>{resetWaveQueues();gameData.money=111;gameData.currentWave=11});
      await press('#save-game');
      await press('#save-as');
      await choose(2,'write');
      await page.evaluate(()=>{gameData.money=222;gameData.currentWave=22});
      await press('#back-to-menu-btn');
      await press('#start-game');
      await press('[data-difficulty="easy"]');
      await choose(1,'write');
      assert.match(await page.innerText('#game-confirm-title'),/覆盖 1 号位/);
      assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-confirm-cancel')),true);
      await press('[data-confirm-cancel]');
      await choose(3,'write');
      await press('#pause-btn');
      await page.evaluate(()=>{gameData.money=333;gameData.currentWave=33});
      await press('#back-to-menu-btn');
      const expected=[[11,111,'normal'],[22,222,'normal'],[33,333,'easy']];
      assert.deepEqual(await values(),expected);
      await page.evaluate(()=>{
        const old=decodeSession(localStorage.getItem(sessionKey));
        delete old.savedAt;
        delete old.state.desktopRules;
        delete old.state.gifts;
        delete old.state.vouchers;
        delete old.state.rogue;
        if(old.state.towers.length)old.state.towers[0].level=60;
        localStorage.setItem(sessionKey,encodeSession(old));
      });
      await page.reload();
      for(const n of [1,3,2]){
        await press('#resume-game');
        await choose(n,'load');
        assert.deepEqual(await page.evaluate(()=>[gameData.currentWave,gameData.money,gameData.difficulty,activeSlot,gameData.isPaused,gameData.gameSpeed]),[...expected[n-1],n,true,1]);
        if(mobile && n===1)assert.equal(await page.evaluate(()=>gameData.towers[0].level),50);
        if(n!==2)await press('#back-to-menu-btn');
      }
      await page.evaluate(()=>{
        const write=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){if(k===slotKey(3))throw new Error('quota');return write.call(this,k,v)};
        if(saveSession(true,3)||activeSlot!==2)throw Error('slot switched on failed write');
        Storage.prototype.setItem=write;
        gameData.money=444;lastSaved=-10001;gameData.isPaused=false;autoSaveSession();
        gameData.isPaused=true;
      });
      expected[1][1]=444;
      assert.deepEqual(await values(),expected);
      await press('#save-as');
      await choose(3,'write');
      await press('[data-confirm-accept]');
      expected[2]=[...expected[1]];
      assert.deepEqual(await values(),expected);
      await page.evaluate(()=>changeGameState('game-over'));
      expected[2]=null;
      assert.deepEqual(await values(),expected);
      await page.reload();
      await press('#resume-game');
      await choose(1,'delete');
      assert.match(await page.innerText('#game-confirm-body'),/第 11 波/);
      await page.keyboard.press('Escape');
      await page.waitForSelector('#game-confirm-dialog',{state:'hidden'});
      assert.equal(await page.isVisible('#slot-dialog'),true);
      assert.deepEqual(await values(),expected);
      await choose(1,'delete');
      await press('[data-confirm-accept]');
      expected[0]=null;
      assert.deepEqual(await values(),expected);
      await page.evaluate(()=>localStorage.setItem(sessionKey,'corrupt'));
      await page.reload();
      await press('#resume-game');
      await choose(2,'load');
      assert.equal(await page.evaluate(()=>gameData.money),444);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(file,'slots and controls OK');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
