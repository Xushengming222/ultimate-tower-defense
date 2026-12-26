// 同一基础怪物对比经典与独立玩法，核对百波边界、长局上限及技能成长。
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const rows=[];
    for(const file of ['launch','phone']){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const result=await page.evaluate(()=>{
        const check=(ok,msg)=>{if(!ok)throw Error(msg)},g=gameData;
        startGame('hard');resetWaveQueues();
        const troop=g.monsterTypes.find(m=>m.id==='normal'),boss=g.monsterTypes.find(m=>m.id==='boss');
        const stats=(mode,wave,type=troop)=>{
          g.operation.mode=mode;
          return monsterStats(type,wave,g.difficultySettings[g.difficulty]);
        };
        const ratios=[];
        for(const difficulty of ['easy','normal','hard','hell']){
          g.difficulty=difficulty;
          for(const endless of [true,false]){
            g.waveSettings.endlessMode=endless;
            for(const type of [troop,boss]){
              let last=0;
              for(const w of [50,99,100,101,110,120,130,140,149,150,151,160,161,170,200,300,500,1000]){
                const gold=stats('gold',w,type),classic=stats('classic',w,type);
                check(gold.speed===classic.speed&&gold.coreDamage===classic.coreDamage,'speed or core damage '+w);
                check(classic.health>=last&&classic.health<=gold.health*1.5+1,'nonmonotonic or uncapped '+w);
                if(difficulty!=='hard'||!endless||w<=100)check(classic.health===gold.health,'wrong mode or wave '+w);
                else{
                  if(w>=110)check(classic.health>gold.health,'missing late pressure '+w);
                  if(w>=170)check(Math.abs(classic.health-gold.health*1.5)<=1,'late cap '+w);
                  if(type===troop&&[120,150,200].includes(w))ratios.push(+(classic.health/gold.health).toFixed(3));
                }
                last=classic.health;
              }
            }
          }
        }
        g.difficulty='hard';g.waveSettings.endlessMode=true;g.currentWave=150;
        const skill=g.playerSkills.find(v=>v.id==='ultimate');
        g.operation.mode='gold';const base=playerDamage(skill),reward=waveBonus(150);
        g.operation.mode='classic';check(playerDamage(skill)>base,'skill scaling');
        check(waveBonus(150)===reward&&reward===560,'stipend changed');
        return ratios;
      });
      assert.equal(result.length,3);assert.deepEqual(errors,[]);
      if(rows.length)assert.deepEqual(result,rows[0]);
      rows.push(result);console.log(file,'classic hard HP ratios at 120, 150, 200',result);await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
