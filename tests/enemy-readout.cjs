// 实际鼠标移到画面中的怪物中心，验证高分屏坐标、边界、密集显示和选点互斥。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch'].filter(f=>fs.existsSync(f+'.html'))){
      const errors=[],page=await browser.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1.75});
      page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        startGame('normal');pauseBtn.click();foldPause(true);resetWaveQueues();
        gameData.monsters=[];waveNotification.classList.remove('show');document.getElementById('session-notice').hidden=true;
      });
      const inspect=async(x,y,total=1)=>{
        const {px,py}=await page.evaluate(([x,y,total])=>{
          const g=gameData,r=gameCanvas.getBoundingClientRect(),d=g.pixelRatio||devicePixelRatio;
          const m=i=>({id:i,type:'normal',name:'普通怪物',position:{x,y},speed:3,pathIndex:0,progress:0,
            maxHealth:10000,health:7200,shieldHealth:400,isPoisoned:true,poisonDamage:25,poisonLayers:[10,15],
            vulnerableTime:1,coreDamage:6,reward:20});
          clearCanvasHover();g.monsters=Array.from({length:total},(_,i)=>m(i));
          g.displaySettings.compactCrowd=true;waveStatus.textContent=total+' 只';
          return {px:r.left+(g.gridOffset.x+(x+.5)*g.cellSize)*d*r.width/gameCanvas.width,
            py:r.top+(g.gridOffset.y+(y+.5)*g.cellSize)*d*r.height/gameCanvas.height};
        },[x,y,total]);
        await page.mouse.move(px,py);
        await page.waitForSelector('#enemy-readout:not([hidden])');
        const label=await page.evaluate(()=>{
          const box=document.querySelector('#enemy-readout'),b=box.getBoundingClientRect(),p=box.parentElement.getBoundingClientRect();
          if(b.left<p.left||b.top<p.top||b.right>p.right||b.bottom>p.bottom||
              box.scrollWidth>box.clientWidth+1||box.scrollHeight>box.clientHeight+1)throw Error('tooltip clipping');
          if(getComputedStyle(box).pointerEvents!=='none')throw Error('captures mouse');
          return box.innerText;
        });
        assert.match(label,/72%/);assert.match(label,/中毒 ×2/);assert.match(label,/易伤 ×2/);
        if(total>1)assert.match(label,/同组 10000 只/);
      };
      await inspect(0,0);
      await page.evaluate(()=>{gameData.monsters[0].position.x+=2});
      await page.waitForSelector('#enemy-readout[hidden]',{state:'attached'});
      await inspect(17,11);
      if(process.env.SHOTS_DIR)await page.screenshot({path:process.env.SHOTS_DIR+'/'+file+'-enemy.png'});
      await page.evaluate(()=>{gameData.selectedTower='energy'});
      await page.waitForSelector('#enemy-readout[hidden]',{state:'attached'});
      await page.evaluate(()=>{gameData.selectedTower=null});
      await page.setViewportSize({width:760,height:520});await page.waitForTimeout(120);
      await inspect(9,5,10000);
      await page.evaluate(()=>{gameData.monsters=[]});
      await page.waitForSelector('#enemy-readout[hidden]',{state:'attached'});
      assert.deepEqual(errors,[]);await page.close();console.log(file,'DPI, edges, removal, targeting, grouped hover OK');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
