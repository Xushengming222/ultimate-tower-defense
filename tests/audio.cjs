const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone','index','indexphone']){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      assert.equal(await page.evaluate(()=>soundManager.context===null),true);
      const press=s=>mobile?page.tap(s):page.click(s);
      await press('#settings');
      await page.waitForFunction(()=>soundManager.context?.state==='running');
      await page.evaluate(()=>{
        const a=soundManager;
        window.probe=a.context.createAnalyser();
        a.musicGain.connect(probe);
        window.peak=()=>{
          const samples=new Float32Array(probe.fftSize);
          probe.getFloatTimeDomainData(samples);
          return Math.max(...samples);
        };
      });
      await page.waitForFunction(()=>peak()>.001);
      await press('#sound-settings [data-audio=importantOnly]');
      await press('#sound-settings [data-audio=muted]');
      await page.waitForFunction(()=>soundManager.master.gain.value<.0001 && !soundManager.musicTimer);
      await page.reload();
      assert.deepEqual(await page.evaluate(()=>[soundManager.muted,soundManager.importantOnly]),[true,true]);
      await press('#settings');
      await press('#sound-settings [data-audio=muted]');
      await page.waitForFunction(()=>soundManager.context?.state==='running' && soundManager.musicTimer);
      const result=await page.evaluate(()=>{
        const a=soundManager;
        a.setMusicVolume(.21);a.setSfxVolume(.44);
        a.playSound('cannon');
        const ignored=!a.lastPlayed.has('cannon');
        a.playSound('bossAlertSound');
        const important=a.lastPlayed.has('bossAlertSound');
        a.set('importantOnly',false);
        for(let i=0;i<10000;i++)a.playSound('cannon');
        const voices=a.voices;
        a.toggleMusic();a.toggleSfx();
        const muted=[a.musicEnabled,a.sfxEnabled,a.musicVolume,a.sfxVolume];
        a.toggleMusic();a.toggleSfx();
        return {ignored,important,voices,muted,playing:!!a.musicTimer};
      });
      assert.deepEqual(errors,[]);
      assert.ok(result.ignored && result.important && result.voices>0 && result.voices<=14);
      assert.deepEqual(result.muted,[false,false,.21,.44]);assert.ok(result.playing);
      console.log(file,'audio signal, mute persistence and burst limits OK');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
