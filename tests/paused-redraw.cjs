// 时间戳以 60 Hz 送达。只对暂停且没有交互的画面限频，恢复时不能追赶未绘制的帧。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone'),errors=[];
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const totals=await page.evaluate(()=>{
        startGame('normal');resetWaveQueues();pauseBtn.click();foldPause(true);
        const g=gameData,paint=renderGame;
        let painted=0,i=0;
        renderGame=()=>{painted++;paint()};
        const frame=()=>gameLoop(100000+(++i)*1000/60);
        const sample=n=>{const start=painted;for(let j=0;j<n;j++)frame();return painted-start};
        try{
          const before=[g.currentWave,g.skillClock,g.money,g.coreHealth,g.skillPoints,g.monsters.length,g.frameBudgetEma];
          const idle=sample(120);
          if(idle<19||idle>21)throw Error('idle draws '+idle);
          gameCanvas.dispatchEvent(new Event('pointermove',{bubbles:true}));
          const moving=sample(12);if(moving!==12)throw Error('missed input frame '+moving);
          sample(30);
          const after=[g.currentWave,g.skillClock,g.money,g.coreHealth,g.skillPoints,g.monsters.length,g.frameBudgetEma];
          if(JSON.stringify(after)!==JSON.stringify(before))throw Error('paused drift '+[before,after]);
          const prior=g.skillClock;displaySpeed(8);pauseBtn.click();
          // 暂停按钮重置 lastTime，恢复首帧只对时，从第二帧开始按 8 倍推进。
          if(sample(1)!==1||g.skillClock!==prior)throw Error('unexpected time on resync');
          if(sample(1)!==1||Math.abs(g.skillClock-prior-8000/60)>.001)throw Error('time jump '+(g.skillClock-prior));
          if(sample(30)!==30)throw Error('live frames limited');
          return {idle,moving,live:32};
        }finally{renderGame=paint}
      });
      assert.deepEqual(errors,[]);await page.close();console.log(file,JSON.stringify(totals),'OK');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
