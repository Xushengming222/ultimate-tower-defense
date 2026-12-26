// 弹出面板和窄屏时，提示不遮住金币与建造操作，关闭后再继续计时。
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
    const mobile=file.includes('phone'),errors=[];
    const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference',
      viewport:mobile?{width:320,height:568}:{width:1280,height:720}});
    page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4000);
    await page.goto(pathToFileURL('dist/'+file+'.html').href);
    await page.evaluate(()=>{
      startGame('normal');pauseBtn.click();foldPause(false);document.getElementById('session-notice').hidden=true;
      showAchievementNotification({name:'防线部署',icon:'★',description:'完成第一次建造'});
      showAchievementNotification({name:'协同作战',icon:'★',description:'触发一次联动'});
    });
    const paused=async()=>{
      const el=page.locator('#award-toast');
      assert.equal(await el.isVisible(),false);
      const read=()=>el.evaluate(t=>t.getAnimations()[0].currentTime);
      await page.waitForTimeout(75);const before=await read();await page.waitForTimeout(100);
      assert.equal(before,await read());
    };
    await paused();await page.evaluate(()=>foldPause(true));
    await page.waitForSelector('#award-toast');
    assert.match(await page.innerText('#award-toast'),/共 2 项/);
    await page.evaluate(()=>{
      const el=document.querySelector('#award-toast'),r=el.getBoundingClientRect(),m=gameCanvas.parentElement.getBoundingClientRect();
      if(r.left<m.left||r.right>m.right||r.top<m.top||r.bottom>m.bottom)throw Error('outside map');
      if(getComputedStyle(el).pointerEvents!=='none')throw Error('blocks pointer');
      if(isMobileVersion)toggleMobilePanel('mobile-tower-panel');
      else fieldOps.open('plans');
    });
    await paused();
    await page.evaluate(()=>{
      if(isMobileVersion)toggleMobilePanel();
      else document.getElementById('field-ops').close();
    });
    await page.waitForSelector('#award-toast');
    await page.locator('#award-toast').evaluate(el=>{el.getAnimations()[0].currentTime=2450});
    await page.waitForSelector('#award-toast',{state:'detached'});
    assert.deepEqual(errors,[]);await page.close();console.log(file,'toast deferral, merge, safe placement, expiry OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
