const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL('dist/launch.html').href);
    await page.click('#select-map');
    await page.click('[data-map="classic"]');
    await page.click('[data-difficulty="normal"]');
    await page.waitForTimeout(400);
    const coords=await page.evaluate(()=>{
      resetWaveQueues();
      const g=gameData;
      g.currentWave=300;g.money=0;g.isPaused=true;updateGameInfo();
      waveNotification.classList.remove('show');
      const sample=g.monsters[0];
      const types=g.monsterTypes.filter(t=>t.id!=='boss');
      g.monsters=Array.from({length:10000},(_,i)=>{
        const t=types[i%types.length];
        return {...sample,type:t.id,name:t.name,id:'monster-300-1767733986000-'+i,spawnWave:300,
          health:t.health*1.2,progress:i/10000,position:{x:i/10000,y:0},bomberTimer:i/331,
          ...(i%5===0?{isSlowed:true,slowDuration:i/810}:{}),isFlying:t.id==='drone'};
      });
      placeFreeTowers(3);
      g.pendingActions=[{monster:g.monsters[555],damage:50,delay:200}];
      saveSession(true);
      const bytes=localStorage.getItem(sessionKey).length;
      fieldValidate({format:'td-save-1',edition:fieldEdition,data:localStorage.getItem(sessionKey)});
      for(const n of [2,3]){
        g.money=n;
        if(!saveSession(true,n))throw Error('large slot '+n);
        const copy=decodeSession(localStorage.getItem(slotKey(n)));
        if(copy.state.money!==n || copy.state.monsters.length!==10000)throw Error('packed restore');
      }
      g.monsters=[];resumeSession(1);
      if(g.monsters.length!==10000 || g.pendingActions[0]?.monster!==g.monsters[555] ||
        g.monsters[9999].progress!==.9999 || !g.monsters[555].isSlowed || g.gifts.length!==3 ||
        g.monsters[935].route!==g.monsters[0].route)throw Error('large restore '+bytes);
      g.monsters=[];g.pendingActions=[];pauseBtn.click();g.monstersSpawned=0;g.totalMonstersInWave=1;
      const box=g.gifts[0],rect=gameCanvas.getBoundingClientRect();
      const point=(x,y)=>[rect.left+(g.gridOffset.x+(x+.5)*g.cellSize)*g.pixelRatio*rect.width/gameCanvas.width,
        rect.top+(g.gridOffset.y+(y+.5)*g.cellSize)*g.pixelRatio*rect.height/gameCanvas.height];
      return {bytes,type:box.type,pick:point(box.x,box.y),place:point(1,3)};
    });
    await page.mouse.click(...coords.pick);
    assert.equal(await page.evaluate(()=>gameData.selectedTower),coords.type);
    await page.mouse.click(...coords.pick,{button:'right'});
    assert.deepEqual(await page.evaluate(()=>[gameData.selectedTower,gameData.vouchers.length]),[null,1]);
    await page.click('.tower-option[data-id="'+coords.type+'"]');
    await page.mouse.click(...coords.place);
    assert.deepEqual(await page.evaluate(()=>[gameData.money,gameData.vouchers.length,gameData.gifts.length,
      gameData.towers[0]?.level,gameData.towers[0]?.position,gameData.gameStats.moneySpent]),[0,0,2,30,{x:1,y:3},0]);
    assert.deepEqual(errors,[]);
    console.log('10000 mixed save, gift pickup, cancel and free placement OK',coords.bytes,'characters');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
