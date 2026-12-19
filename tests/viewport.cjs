// 固定边栏、收起边栏、缩放和旋转时检查所有格子的实际可点击区域。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone']){
      const mobile=file.includes('phone');
      const p=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        deviceScaleFactor:mobile?2:1.25,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(pathToFileURL('dist/'+file+'.html').href);
      await p.evaluate(()=>{
        startGame('normal');resetWaveQueues();
        gameData.isWaveActive=true;
        gameData.totalMonstersInWave=100;
        gameData.monstersSpawned=0;
        waveNotification.classList.remove('show');
      });
      const verify=async()=>{
        await p.waitForTimeout(300);
        await p.evaluate(()=>{
          const g=gameData,r=gameCanvas.getBoundingClientRect();
          if(!(g.cellSize>0 && Math.abs(r.width-gameCanvas.parentElement.clientWidth)<1))throw Error('canvas width');
          for(let x=0;x<18;x++)for(let y=0;y<12;y++){
            const cx=r.left+g.gridOffset.x+(x+.5)*g.cellSize,cy=r.top+g.gridOffset.y+(y+.5)*g.cellSize;
            const target=document.elementFromPoint(cx,cy);
            const hit=getGridPoint({clientX:cx,clientY:cy});
            if(hit.gridX!==x || hit.gridY!==y || target!==gameCanvas)
              throw Error([innerWidth,innerHeight,x,y,hit.gridX,hit.gridY,target?.id,target?.className].join(' / '));
          }
        });
      };
      for(const [width,height] of mobile?[[390,844],[844,390],[360,740]]:[[1440,900],[1024,700],[900,540],[1920,1080]]){
        await p.setViewportSize({width,height});
        await verify();
        if(!mobile){
          for(const selector of ['#skill-selection-toggle','#tower-selection-toggle','#skill-selection-toggle','#tower-selection-toggle']){
            await p.click(selector,{timeout:3000});
            await verify();
          }
        }
      }
      assert.deepEqual(errors,[]);
      console.log(file,'216 cells, resizing and input OK');
      await p.close();
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
