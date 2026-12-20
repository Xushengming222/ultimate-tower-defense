const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {existsSync}=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const files=['launch','phone','index','indexphone'].filter(file=>existsSync(`dist/${file}.html`));
    for(const file of files){
      const page=await browser.newPage({offline:true,isMobile:file.includes('phone'),hasTouch:file.includes('phone'),viewport:file.includes('phone')?{width:390,height:844}:{width:1366,height:768}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const result=await page.evaluate(()=>{
        startGame('normal');
        const g=gameData;
        const themes=['shards','soul','tech','spores','classic'];
        const samples=[];
        for(const theme of themes){
          g.effects=[];g.particles=[];g.displaySettings.monsterEffectTheme=theme;
          const m={type:'normal',health:0,maxHealth:100,position:{x:4,y:4},isElite:false};
          showMonsterDefeat(m);samples.push([theme,g.effects[0]?.type,g.effects[0]?.theme]);
          renderEffects();
        }
        g.effects=[];g.displaySettings.monsterEffectTheme='soul';
        showMonsterDefeat({type:'boss',health:0,maxHealth:100,position:{x:4,y:4},isElite:false});
        const boss=g.effects[0];
        g.deltaTime=.05;for(let i=0;i<22;i++){updateEffects();renderEffects()}
        return {samples,boss:boss?.boss,expired:g.effects.length,particles:g.particles.length};
      });
      assert.deepEqual(errors,[]);assert.deepEqual(result.samples.map(v=>v[1]),['monster_death','monster_death','monster_death','monster_death','monster_death']);
      assert.deepEqual(result.samples.map(v=>v[2]),['shards','soul','tech','spores','classic']);
      assert.equal(result.boss,true);assert.equal(result.expired,0);assert.equal(result.particles,0);console.log(file,'themes',result);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
