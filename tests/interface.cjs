// 离线检查主要操作路径和窄屏布局。用真实键盘/触摸事件覆盖隐藏与展开状态。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone','index','indexphone']){
      const mobile=file.includes('phone');
      const sizes=mobile?[[320,568],[360,740],[568,320],[844,390],[768,1024],[390,844]]:
        [[720,500],[900,540],[1024,768],[1280,720],[1920,1080],[1366,768]];
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
      page.setDefaultTimeout(7000);
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      const press=s=>mobile?page.tap(s):page.click(s);
      const size=([width,height])=>page.setViewportSize({width,height});
      const attr=(s,name='aria-pressed')=>page.getAttribute(s,name);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const checkHome=async()=>{
        for(const dims of sizes){
          await size(dims);
          await page.evaluate(()=>{
            const menu=document.querySelector('#menu-screen'),r=menu.querySelector('.home-console').getBoundingClientRect();
            if(menu.scrollWidth>menu.clientWidth+1||r.top<-.5||r.bottom>innerHeight+1)throw Error('home '+[innerWidth,innerHeight,r.top,r.bottom]);
            for(const item of menu.querySelectorAll('.menu-button,.volume-slider,.audio-toggle,#admin-mode')){
              const box=item.getBoundingClientRect();
              if(!box.width)continue;
              const edge=item.matches('.menu-button')?r:{left:0,right:innerWidth};
              if(box.top<0||box.bottom>innerHeight+1||box.left<edge.left||box.right>edge.right+1||
                  item.scrollWidth>item.clientWidth+1)throw Error('home control '+[innerWidth,innerHeight,item.id,box.top,box.bottom]);
              const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
              if(!item.contains(hit))throw Error('home overlap '+item.id+' by '+hit?.id+' at '+innerWidth);
            }
          });
        }
      };
      await checkHome();
      await press('#music-toggle');
      assert.equal(await attr('#music-toggle'),'false');
      await page.focus('#music-volume');await page.keyboard.press('ArrowRight');
      assert.equal(await attr('#music-toggle'),'true');
      assert.match(await attr('#music-volume','aria-valuetext'),/%/);
      await press('#settings');
      for(const group of ['skin','display','sound']){
        const selector='#settings-links [aria-controls="'+group+'-settings"]';
        await press(selector);
        assert.equal(await attr(selector,'aria-current'),'location');
        const visible=await page.evaluate(id=>{
          const panel=document.querySelector('.settings-container'),r=panel.getBoundingClientRect();
          const target=document.getElementById(id).getBoundingClientRect();
          return target.top>=r.top-1&&target.top<r.bottom&&panel.scrollWidth<=panel.clientWidth+1;
        },group+'-settings');
        assert.ok(visible,'settings group '+group+' '+file);
      }
      await press('#setting-pause-expanded');
      assert.equal(await attr('#pause-default'),'false');
      await page.keyboard.press('Escape');
      assert.ok(await page.isVisible('#menu-screen'));
      await page.reload();
      assert.equal(await page.isChecked('#setting-pause-expanded'),false);
      await press('#achievements');await press('#reset-achievements');
      assert.ok(await page.isVisible('#game-confirm-dialog'));
      await page.keyboard.press('Escape');
      assert.ok(await page.isVisible('#achievement-screen'));
      await press('#back-from-achievements');
      await press('#encyclopedia');
      await press('.encyclopedia-tab:last-child');
      assert.ok(await page.isVisible('#monsters-encyclopedia .foe-preview-link'));
      await press('#back-from-encyclopedia');
      await press('#choose-mode');
      const checkLevels=()=>page.evaluate(()=>{
        const buttons=Array.from(document.querySelectorAll('[data-difficulty]'));
        if(buttons.length!==4||!buttons.every(el=>{
          const r=el.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight+1;
        }))throw Error('difficulty buttons hidden '+innerWidth+'x'+innerHeight);
      });
      await checkLevels();
      if(mobile){await size([844,390]);await checkLevels();await size([390,844])}
      await page.selectOption('#scenario','gold');
      await press('#gold-auto-toggle');await press('#rogue-toggle');await press('#recruit-toggle');
      await page.selectOption('#challenge-mode','austerity');
      await press('#mission-map');await press('#back-from-map');
      assert.ok(await page.isVisible('#difficulty-screen'));
      await press('#mission-map');
      await page.evaluate(()=>{
        window.mapClicks=0;
        document.querySelector('[data-map=spiral]').addEventListener('click',()=>window.mapClicks++);
      });
      await page.focus('[data-map=spiral]');await page.keyboard.press('Enter');
      assert.deepEqual(await page.evaluate(()=>[window.mapClicks,gameData.selectedMap,command.selected(),gameData.challengeMode]),[1,'spiral','gold','austerity']);
      for(const s of ['#gold-auto-toggle','#rogue-toggle','#recruit-toggle'])assert.equal(await attr(s),'true');
      await page.selectOption('#scenario','convoy');
      assert.equal(await page.isVisible('.mission-modifiers'),false);
      assert.equal(await page.isVisible('#gold-auto-row'),false);
      await page.selectOption('#scenario','classic');await page.selectOption('#challenge-mode','standard');
      await press('#rogue-toggle');await press('#recruit-toggle');
      await press('#mission-map');await press('[data-map=classic]');
      await press('[data-difficulty=normal]');await press('#pause-btn');
      assert.equal(await attr('#pause-btn'),'true');
      assert.equal(await page.isVisible('#pause-tools'),false);
      assert.ok(await page.isVisible('#pause-fold'));
      await press('#pause-fold');await press('#layout-prefs summary');await press('#pause-default');
      assert.equal(await page.isChecked('#setting-pause-expanded'),true);
      await page.evaluate(()=>{
        const p=document.querySelector('#pause-tools');p.scrollTop=p.scrollHeight;
        const heading=document.querySelector('#pause-heading').getBoundingClientRect();
        if(heading.top<p.getBoundingClientRect().top-1||p.scrollWidth>p.clientWidth+1)throw Error('pause header or width');
      });
      await page.keyboard.press('Escape');
      assert.equal(await page.isVisible('#pause-tools'),false);
      await press('#pause-btn');await press('#pause-btn');
      assert.ok(await page.isVisible('#pause-tools'));
      if(mobile){await press('#mobile-intel-btn');assert.equal(await attr('#mobile-intel-btn','aria-expanded'),'true')}
      else await page.keyboard.press('i');
      assert.ok(await page.isVisible('#battle-intel[open]'));
      assert.ok(await page.evaluate(()=>{
        const b=document.querySelector('#pause-btn'),r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),'paused intel covers continue');
      if(mobile)await press('#mobile-intel-btn');else await page.keyboard.press('Escape');
      assert.equal(await page.isVisible('#pause-tools'),false);
      await page.evaluate(()=>{
        const g=gameData,card=document.querySelector('#tower-selection [data-id=energy]'),price=Number(card.dataset.price);
        for(const money of [price-1,price,price-1]){
          g.money=money;updateGameInfo();
          if(card.classList.contains('over-budget')!==(money<price))throw Error('price tier '+money);
        }
        g.money=0;g.vouchers=[{type:'energy',level:30}];updateVoucherLabels();updateGameInfo();
        if(card.classList.contains('over-budget')||!card.getAttribute('aria-label').includes('Lv.30'))throw Error('free tower');
      });
      if(mobile){
        await press('#quick-build [data-type=energy]');await press('#pause-fold');
        assert.equal(await page.evaluate(()=>gameData.selectedTower),null);
        assert.ok(await page.isVisible('#pause-tools'));await press('#mobile-tower-btn');
      }else await press('#pause-fold');
      await press('#tower-selection [data-id=energy]');
      assert.equal(await page.isVisible('#pause-tools'),false);
      assert.equal(await attr('#tower-selection [data-id=energy]'),'true');
      const point=await page.evaluate(()=>{
        const g=gameData,r=gameCanvas.getBoundingClientRect();
        return [r.left+g.gridOffset.x+g.cellSize*2.5,r.top+g.gridOffset.y+g.cellSize*2.5];
      });
      if(mobile)await page.touchscreen.tap(...point);else await page.mouse.click(...point);
      assert.deepEqual(await page.evaluate(()=>[gameData.isPaused,gameData.towers.at(-1)?.level,gameData.money,gameData.vouchers.length]),[true,30,0,0]);
      await page.evaluate(()=>{
        clearBuildChoice();if(isMobileVersion)syncMobileChoice();
        const g=gameData;g.monsters=[];resetWaveQueues();g.money=123456789;g.coreShield=100;
        g.endlessMode.active=true;g.endlessMode.totalKills=148300;
        for(const wave of [100,150,300]){g.currentWave=wave;generateBoss()}
        updateGameInfo();updateBossHealthBar();
      });
      for(const dims of sizes.slice(0,4)){
        await size(dims);await page.waitForTimeout(180);
        await page.evaluate(()=>{
          const g=gameData;resizeCanvas();renderGame();
          const r=gameCanvas.getBoundingClientRect(),boss=bossHealthBar.getBoundingClientRect();
          if(boss.bottom>r.top+g.gridOffset.y+1)throw Error('boss overlap '+[innerWidth,innerHeight,boss.bottom,r.top+g.gridOffset.y]);
          for(let i=0;i<g.gridSize.width;i++){
            const x=r.x+g.gridOffset.x+(i+.5)*g.cellSize,y=r.top+g.gridOffset.y+.5*g.cellSize;
            const hit=document.elementFromPoint(x,y),tile=getGridPoint({clientX:x,clientY:y});
            if(hit!==gameCanvas||tile.gridX!==i||tile.gridY!==0)throw Error('first row '+[innerWidth,i,hit?.id]);
          }
          for(const card of bossHealthBar.children){
            const b=card.getBoundingClientRect();
            for(const line of card.querySelectorAll('b,span,small')){
              const box=line.getBoundingClientRect();
              if(box.top<b.top-1||box.bottom>b.bottom-2)throw Error('boss label outside '+line.textContent);
            }
          }
        });
      }
      await size(sizes.at(-1));
      await page.evaluate(()=>{gameData.monsters=[];updateBossHealthBar();saveSession(true);changeGameState('menu')});
      await checkHome();
      await press('#resume-game');
      assert.equal(await page.isVisible('#slot-dialog [data-action=export]'),file.startsWith('index'));
      assert.deepEqual(errors,[]);
      console.log(file,'home, settings, setup, pause, voucher placement and boss layout OK');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
