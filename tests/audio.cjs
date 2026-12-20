const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone']){
      const page=await browser.newPage({offline:true,isMobile:file.includes('phone'),hasTouch:file.includes('phone'),viewport:file.includes('phone')?{width:390,height:844}:{width:1366,height:768}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const result=await page.evaluate(()=>{
        soundManager.unlocked=true;soundManager.ensureContext();soundManager.playSound('towerPlaceSound');soundManager.playSound('bossAlertSound');soundManager.playBackgroundMusic();
        const active=!!soundManager.context && !!soundManager.sfxGain && !!soundManager.musicGain;
        soundManager.setMusicVolume(.21);soundManager.setSfxVolume(.44);soundManager.toggleMusic();soundManager.toggleSfx();
        const muted=[soundManager.musicEnabled,soundManager.sfxEnabled,soundManager.musicVolume,soundManager.sfxVolume];
        soundManager.toggleMusic();soundManager.toggleSfx();return {active,muted,playing:!!soundManager.musicTimer};
      });
      assert.deepEqual(errors,[]);assert.equal(result.active,true);assert.deepEqual(result.muted,[false,false,.21,.44]);assert.equal(result.playing,true);console.log(file,'audio OK',result);await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
