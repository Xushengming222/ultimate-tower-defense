// 离线浏览器中验证密集技能结算、施法中存档和战斗筛选。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone','index','indexphone']){
      const phone=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:phone,hasTouch:phone,
        viewport:phone?{width:390,height:844}:{width:1440,height:900}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const report=await page.evaluate(()=>{
        startGame('normal');resetWaveQueues();
        const g=gameData,$=s=>document.querySelector(s);
        const check=(ok,msg)=>{if(!ok)throw Error(msg)};
        const visible=selector=>[...document.querySelectorAll(selector+':not([hidden])')].map(x=>x.dataset.id).sort().join();
        $('#tower-selection [data-filter=air]').click();
        check(visible('.tower-option')==='anti-air,howitzer,prism,rocket,sniper','air filter');
        g.vouchers=[{level:30,type:'rocket'}];updateVoucherLabels();
        $('#tower-selection [data-filter=gift]').click();
        check(visible('.tower-option')==='rocket','voucher filter');
        g.vouchers=[];updateVoucherLabels();
        check($('#tower-selection').dataset.filter==='all','empty voucher filter');
        $('#skill-selection [data-filter=built]').click();
        check(!visible('.skill-option'),'built empty');
        g.towers=[{type:'rocket',health:100,position:{x:1,y:2}}];updateSkillSelection();
        check(visible('.skill-option')==='rocket','built rocket');
        g.towers=[];updateSkillSelection();
        check(!visible('.skill-option'),'removed rocket');
        if(!g.skills.every(s=>s.auto))$('#auto-all').click();
        check(g.skills.every(s=>s.auto),'auto on');
        g.endlessMode.active=true;g.currentWave=300;
        const mob=(i,x,y,h)=>({type:'normal',position:{x,y},route:g.path,spawnWave:300,
          health:h,maxHealth:h,vulnerableTime:i%4===1?2:0,serial:i,pathIndex:0,progress:0});
        const cash=g.money,kills=g.currentGameKills,damage=g.gameStats.totalDamage;
        g.monsters=Array.from({length:10000},(_,i)=>mob(i,i%18,Math.floor(i/18)%12,i%4?300:50));
        const tick=n=>{for(let i=0;i<n;i++){g.deltaTime=.05;updateEffects()}};
        createUltimateEffect(100);
        tick(12);
        const waves=()=>g.effects.filter(e=>e.type==='ultimate_wave');
        const partial=waves()[0].damagedMonsters.size;
        check(partial>0 && partial<7500 && saveSession(),'save mid-cast');
        g.monsters=[];g.effects=[];resumeSession();
        check(waves().length===3 && waves().every(e=>e.damagedMonsters===waves()[0].damagedMonsters),'restore shared set');
        check(waves()[0].damagedMonsters.size===partial,'hit history');
        check(g.skills.every(s=>s.auto),'auto restore');
        $('#auto-all').click();check(g.skills.every(s=>!s.auto),'auto off');
        const legacy=[...waves()[0].damagedMonsters];
        for(const e of waves())e.damagedMonsters=legacy;
        check(saveSession(),'legacy save');resumeSession();
        check(waves().every(e=>e.damagedMonsters instanceof Set && e.damagedMonsters===waves()[0].damagedMonsters),'legacy migration');
        tick(34);
        check(!waves().length && g.monsters.length===7500,'survivors');
        check(g.monsters.every((m,i)=>m.serial===i+1+Math.floor(i/3) && m.health===(m.serial%4===1?100:200)),'order or duplicate damage');
        check(g.gameStats.totalDamage-damage===1125000,'actual damage');
        check(g.money===cash && g.currentGameKills-kills===2500,'ultimate bounty');
        const times=[];
        for(const cast of [executeSkySkill,executeWindSkill,executeEarthSkill]){
          g.monsters=Array.from({length:10000},(_,i)=>mob(i,6,5,1));
          const start=performance.now();
          cast(6,5);
          times.push(Math.round((performance.now()-start)*10)/10);
          check(!g.monsters.length && g.money===cash,'area damage or bounty');
          check(g.floatingTexts.length<=96 && g.effects.length<400,'unbounded effects');
        }
        check(g.currentGameKills-kills===32500 && g.gameStats.totalDamage-damage===1155000,'kill or damage stats');
        return {kills:g.currentGameKills-kills,damage:g.gameStats.totalDamage-damage,castsMs:times};
      });
      assert.deepEqual(errors,[]);
      console.log(file,report);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
