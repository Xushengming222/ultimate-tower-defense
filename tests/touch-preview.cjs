// 使用触屏事件覆盖手指抬起前的放大图、拖出地图、双指缩放以及中途取消。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['phone'].filter(f=>fs.existsSync(f+'.html'))){
      const page=await b.newPage({offline:true,isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:390,height:844}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4000);
      const client=await page.context().newCDPSession(page);
      const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        startGame('normal');pauseBtn.click();foldPause(true);resetWaveQueues();
        const g=gameData;g.money=1600;g.monsters=[];g.vouchers=[{type:'energy',level:30}];
        g.operation.sites=[{id:'high',x:3,y:2}];
        updateGameInfo();updateVoucherLabels();waveStatus.textContent='0 只';waveNotification.classList.remove('show');
        document.getElementById('session-notice').hidden=true;
      });
      await page.tap('#quick-build [data-type=energy]');
      const point=(x,y)=>page.evaluate(([x,y])=>{
        const r=gameCanvas.getBoundingClientRect(),g=gameData;
        return {x:Math.round(r.left+(g.gridOffset.x+(x+.5)*g.cellSize)*mobileView.scale),
          y:Math.round(r.top+(g.gridOffset.y+(y+.5)*g.cellSize)*mobileView.scale)};
      },[x,y]);
      const checkPreview=async (finger,match)=>{
        await page.waitForSelector('#touch-preview:not([hidden])');
        await page.waitForFunction(re=>new RegExp(re).test(document.querySelector('#touch-preview strong').textContent),match.source);
        const text=await page.evaluate(finger=>{
          const el=document.querySelector('#touch-preview'),r=el.getBoundingClientRect(),b=gameCanvas.parentElement.getBoundingClientRect();
          if(r.left<b.left||r.top<b.top||r.right>b.right+1||r.bottom>b.bottom+1)throw Error('preview outside '+[innerWidth,innerHeight,r.x,r.y]);
          if(finger.x>=r.left-12&&finger.x<=r.right+12&&finger.y>=r.top-12&&finger.y<=r.bottom+12)throw Error('preview under finger');
          if(el.lastElementChild.scrollWidth>el.clientWidth+1)throw Error('caption too wide');
          if(getComputedStyle(el).pointerEvents!=='none')throw Error('preview captures touch');
          const canvas=el.firstElementChild,pixels=canvas.getContext('2d').getImageData(0,0,240,180).data;
          let colors=new Set();
          for(let i=0;i<pixels.length;i+=64)colors.add(pixels[i]*256+pixels[i+1]);
          if(colors.size<4)throw Error('empty lens');
          return el.textContent;
        },finger);
        assert.match(text,match);
      };
      for(const [width,height] of [[390,844],[320,568],[844,390],[568,320]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(150);
        const high=await point(3,2),free=await point(2,3),road=await page.evaluate(()=>gameData.path[0]);
        await touch('touchStart',high);await checkPreview(high,/高地/);
        if(process.env.SHOTS_DIR)await page.screenshot({path:process.env.SHOTS_DIR+'/'+file+'-'+width+'-lens.png'});
        await touch('touchMove',free);await checkPreview(free,/免费建造 Lv.30/);
        const blocked=await point(road.x,road.y);
        await touch('touchMove',blocked);await checkPreview(blocked,/无法建造/);
        await touch('touchCancel');
        assert.equal(await page.isVisible('#touch-preview'),false);
        assert.deepEqual(await page.evaluate(()=>[gameData.towers.length,gameData.vouchers.length]),[0,1]);
        await touch('touchStart',high);await touch('touchStart',high,free);
        await touch('touchEnd');assert.equal(await page.isVisible('#touch-preview'),false);
      }
      const pos=await point(3,2);
      await touch('touchStart',pos);await checkPreview(pos,/高地/);await touch('touchEnd');
      assert.deepEqual(await page.evaluate(()=>[gameData.towers.length,gameData.towers[0].level,gameData.money,gameData.vouchers.length]),[1,30,1600,0]);
      assert.equal(await page.isVisible('#touch-preview'),false);
      await page.evaluate(()=>{gameData.money=0;towerSelection.querySelector('[data-id=rocket]').click()});
      const empty=await point(2,3);await touch('touchStart',empty);await checkPreview(empty,/差 .* 金币/);
      await touch('touchCancel');
      await page.evaluate(()=>{
        const g=gameData;g.money=1e6;g.selectedTower='repair';placeTower(2,3);clearBuildChoice();
        const [damaged,healer]=g.towers;
        const test=target=>{
          g.operation.sites=[{...target.position,id:'supply'}];
          damaged.health=500;healer.fireTimer=99;g.effectiveDeltaTime=.1;g.coreHealth=100;
          updateRepairs(.1);return damaged.health-500;
        };
        if(test(damaged)!==52||test(healer)!==40)throw Error('supply bonus applied to wrong tower');
      });
      await page.evaluate(()=>{
        const g=gameData;clearBuildChoice();syncMobileChoice();
        g.monsters=[{type:'normal',position:{x:9,y:5},pathIndex:0,health:1250,maxHealth:2500,speed:3,coreDamage:6,reward:20}];
        waveStatus.textContent='1 只';
      });
      for(const [width,height] of [[568,320],[320,568],[390,844],[844,390]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(120);
        const enemy=await point(9,5);
        await touch('touchStart',enemy);
        await page.waitForSelector('#enemy-readout:not([hidden])');
        assert.match(await page.innerText('#enemy-readout'),/50%/);
        await page.evaluate(p=>{
          const el=document.getElementById('enemy-readout'),r=el.getBoundingClientRect();
          if(r.left<p.x+12&&r.right>p.x-12&&r.top<p.y+12&&r.bottom>p.y-12)throw Error('enemy hidden under thumb '+[p.x,p.y,r.left,r.top,r.width,r.height]);
          if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)throw Error('clipped enemy stats');
        },enemy);
        if(process.env.SHOTS_DIR)await page.screenshot({path:process.env.SHOTS_DIR+'/'+file+'-'+width+'-enemy.png'});
        await touch('touchEnd');
        assert.equal(await page.isVisible('#enemy-readout'),false);
      }
      assert.deepEqual(errors,[]);await page.close();
      console.log(file,'drag, edges, zoom cancel, gift, budget and supply terrain OK');
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
