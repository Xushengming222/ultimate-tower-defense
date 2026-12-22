// 固定边栏、收起边栏、缩放和旋转时检查所有格子的实际可点击区域。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone');
      const p=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        deviceScaleFactor:mobile?2:1.625,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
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
      const checkShop=async gift=>p.evaluate(gift=>{
        const panel=document.querySelector('#tower-selection');
        if(!panel.classList.contains('compact-shop'))panel.querySelector('.shop-switch').click();
        gameData.vouchers=gift?[{type:'howitzer',level:30}]:[];
        updateVoucherLabels();
        const bar=panel.querySelector('.combat-filter');
        if(gift&&!panel.querySelector('.voucher-price')?.textContent.includes('Lv.30'))throw Error('gift');
        for(const b of bar.querySelectorAll('button:not([hidden])'))if(b.scrollWidth>b.clientWidth+1)throw Error('filter clipped '+b.textContent+' '+innerWidth);
        for(const card of panel.querySelectorAll('.tower-option:not([hidden])')){
          const name=document.createRange();name.selectNodeContents(card.querySelector('h3').firstChild);
          const boxes=[card.querySelector('.unit-icon'),name,card.querySelector('.tower-role'),card.querySelector('p')].map(el=>el.getBoundingClientRect()),r=card.getBoundingClientRect();
          if(boxes.some(b=>b.width<1||b.height<1||b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1))throw Error('compact shop info clipped '+card.dataset.id+' '+innerWidth);
          if(boxes.some((b,i)=>i&&b.top<boxes[i-1].bottom-2))throw Error('compact shop info overlaps '+card.dataset.id);
        }
        panel.scrollTop=panel.querySelectorAll('.tower-option')[4].offsetTop-12;
        const r=bar.getBoundingClientRect();
        if(r.top>panel.getBoundingClientRect().top+2)throw Error('gap above filter '+innerWidth);
        for(let x=r.left+6;x<r.right;x+=10)if(!bar.contains(document.elementFromPoint(x,r.top+r.height/2)))throw Error('filter covered '+innerWidth);
      },gift);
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
      for(const [width,height] of mobile?[[390,844],[844,390],[360,740]]:[[1440,900],[1230,640],[1024,700],[900,540],[720,500],[1920,1080]]){
        await p.setViewportSize({width,height});
        await verify();
        if(!mobile){
          await checkShop(false);
          if(process.env.PREVIEW&&width===900)await p.screenshot({path:'../.tmp/'+file+'-compact.png'});
          await checkShop(true);
          const initial=await p.evaluate(()=>gameData.cellSize);
          for(const selector of ['#tower-selection-toggle','#skill-selection-toggle','#tower-selection-toggle','#skill-selection-toggle']){
            await p.click(selector,{timeout:3000});
            await verify();
            await p.evaluate(initial=>{
              const box=id=>document.querySelector(id).getBoundingClientRect();
              const host=box('.map-container');
              let folded=0;
              for(const kind of ['tower','skill']){
                const id='#'+kind+'-selection-',btn=document.querySelector(id+'toggle');
                if(btn.getAttribute('aria-expanded')!=='false')continue;
                folded++;
                const edge=kind==='tower'?'right':'left',expected=kind==='tower'?innerWidth:0;
                if(box(id+'container').width||Math.abs(box(id+'toggle')[edge]-expected)>1||Math.abs(host[edge]-expected)>1)
                  throw Error('collapsed sidebar still reserves space: '+kind);
              }
              if(!folded&&Math.abs(gameData.cellSize-initial)>.01)throw Error('map size not restored');
              if(folded&&innerWidth===1230&&gameData.cellSize<initial*1.1)throw Error('map did not expand');
            },initial);
          }
        }
      }
      assert.deepEqual(errors,[]);
      console.log(file,'216 cells, resizing and input OK');
      await p.close();
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
