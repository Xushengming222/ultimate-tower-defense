const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
      const errors=[],mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile});
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const total=await page.evaluate(()=>{
        startGame('normal');resetWaveQueues();
        const g=gameData;g.money=1e8;g.isPaused=false;g.isWaveActive=true;
        g.monsters=[];g.totalMonstersInWave=100;g.monstersSpawned=0;
        const all=g.skills.filter(s=>!['howitzer','rocket'].includes(s.id));
        const reference=new Map(),keys=['damage','fireRate','range','maxHealth','level'];
        const compare=(t,other,phase)=>{
          for(const key of keys){
            if(Math.abs(t[key]-other[key])>1e-6)throw Error([phase,t.type,key,t[key],other[key]].join(' '));
          }
        };
        for(const {id} of all){
          const cell=Array.from({length:216},(_,i)=>[i%18,Math.floor(i/18)]).find(([x,y])=>isPathValid(x,y));
          g.selectedTower=id;placeTower(...cell);const t=g.towers.at(-1);
          if(t.type!==id)throw Error('not placed '+id);
          upgradeBy(t,19);const plain={...t};upgradeBy(plain,10);reference.set(id,plain);
          activateSkill(id);if(!t.skillActive)throw Error('not active '+id);
          upgradeBy(t,10);
          g.skillCooldowns[id]=0;activateSkill(id);
          const once={...t};
          g.skillCooldowns[id]=0;activateSkill(id);compare(t,once,'recast');
        }
        clearBuildChoice();
        const a=g.towers.find(t=>t.type==='energy');
        if(!frontier.evolve([a],'cadence',true))throw Error('evolve');
        activateSkill('energy');
        // 通过战斗时钟驱动过期，校验升级、刷新和进化之后的基础属性。
        g.skillClock+=16000;g.deltaTime=.01;updateStep();
        for(const t of g.towers){
          if(t.skillActive||t.originalDamage!==undefined||t.originalFireRate!==undefined||t.originalRange!==undefined)throw Error('lingering buff '+t.type);
          compare(t,reference.get(t.type),'expiry');
        }
        return g.towers.length;
      });
      assert.ok(total>=21);assert.deepEqual(errors,[]);await page.close();
      console.log(file,total,'timed skills refresh and expire without stacking');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
