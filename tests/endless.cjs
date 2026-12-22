// 从第一波连续运行正式版。可用 node tests/endless.cjs 350 962 修改目标波次和随机种子。
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const lineup=process.argv[4] || 'mixed';
  const difficulty=process.argv[5] || 'normal';
  const goal = Number(process.argv[2] || 300);
  const seed = Number(process.argv[3] || 962);
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({offline:true});
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    if(process.env.EVOLVE==='1')await page.addInitScript(()=>window.evolveLineup=true);
    await page.goto(pathToFileURL('dist/launch.html').href);
    const result = await page.evaluate(({goal,seed,lineup,difficulty,guardWave}) => {
      // 跳过画面和等待时间，保留出怪、伤害、事件、经济与冷却的实际计算。
      let now = 10000000, id = 0;
      const tasks = new Map();
      window.setTimeout = (fn,d=0) => { tasks.set(++id,[now+d,fn]); return id; };
      window.clearTimeout = i => tasks.delete(i);
      window.setInterval = () => 0;
      Date.now = () => now;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      soundManager.playSound = () => {};
      updateGameInfo = updateWaveStatus = updateSkillSelection = showFloatingText = () => {};
      if(lineup==='rogue') document.getElementById('rogue-toggle').click();
      startGame(difficulty);
      const tactics=['smart','rogue','barrage','weapons','support','single','element'].includes(lineup);
      if(lineup!=='mixed') for(const skill of gameData.skills) skill.auto=true;
      const g = gameData;
      const slots = [], log = [];
      for (let y=0; y<12; y++) for (let x=0; x<18; x++) {
        if (!g.blockedCells.has(x+','+y)) slots.push([x,y]);
      }
      const score = ([x,y]) => g.path.filter(p=>Math.hypot(p.x-x,p.y-y)<=5).length + (x<6?5:0);
      slots.sort((a,b)=>score(b)-score(a));
      const strategies={
        weapons:['energy','glaive','capacitor','anti-air','pierce','capacitor','laser','glaive','repair','sniper','rocket','titan'],
        support:['energy','rapid','amplifier','anti-air','laser','beacon','titan','bastion','repair','sniper','rocket','capacitor'],
        single:['energy','rapid','hunter','anti-air','capacitor','sniper','laser','titan'],
        element:['energy','ice','poison','anti-air','storm','prism','laser','shockwave']
      };
      const order = strategies[lineup] || (lineup==='barrage' ? ['rocket','prism','rocket','prism','shockwave','anti-air'] : lineup==='splash' ? ['rocket','prism'] : lineup==='rocket' ? ['rocket'] : ['energy','rapid','pierce','repair','anti-air','laser','titan','sniper','rocket','titan','beacon','laser']);
      let built = 0;
      function evolve(){
        if(!window.evolveLineup)return;
        for(const t of g.towers){
          if(t.level>=20&&!t.branch)t.branch=t.type==='titan'?'siege':frontier.paths(t)[0];
          if(t.level>=40&&!t.mastery)t.mastery=frontier.paths(t).includes('opening')?'opening':frontier.paths(t)[0];
          if(!frontier.validBuild(t))throw Error('invalid evolution '+t.type);
        }
      }
      function buy() {
        while (built < 24) {
          const type = order[built % order.length];
          if (g.money < g.towerTypes.find(t=>t.id===type).price) return;
          g.selectedTower = type;
          const n=g.towers.length;
          placeTower(...slots[built++]);
          if(g.towers.length===n)throw Error('build failed: '+type+' wave '+g.currentWave);
        }
        if(tactics) {
          const force=g.playerSkills.find(s=>s.id==='force');
          const price=regenPrices[g.regenLevel];
          if(price && g.currentWave>=(g.regenLevel+1)*20) {
            if(g.money<price)return;
            upgradeRecovery();
          }
          if(force.level<Math.min(12,1+Math.floor(g.currentWave/16))){
            if(g.money<playerUpgradeCost(force))return;
            upgradePlayerSkill(force.id);
          }
        }
        while (g.towers.length) {
          const tower = g.towers.filter(t=>t.level < MAX_TOWER_LEVEL && !['repair','howitzer'].includes(t.type)).sort((a,b)=>a.level-b.level)[0];
          if (!tower || g.money < towerUpgradeCost(tower)) break;
          const price = towerUpgradeCost(tower);
          g.money -= price;
          tower.invested += price;
          upgradeBy(tower,1);
        }
      }
      for (let tick=0; tick<goal*3000; tick++) {
        while(g.gifts.length){const box=g.gifts[0];collectGift(box);placeTower(box.x,box.y)}
        if(g.rogue?.offer) {
          const options=g.rogue.offer;
          const pick=['power','scope','bounty','overdrive','armor','charge','supply','credit'].find(id=>options.includes(id))||options[0];
          document.querySelector('[data-contract="'+pick+'"]').click();
          if(g.isPaused || g.rogue.offer)throw Error('draft stalled');
        }
        if (tick%10===0) {
          buy();evolve();
          if(guardWave>0&&g.currentWave>=guardWave)for(const t of g.towers)if(fieldOps.isRearGuard(t))t.targetMode='core';
          if(tactics && g.monsters.length) {
            const near=g.monsters.some(m=>m.health>0 && remainingDistance(m)<11);
            if(g.coreHealth<55 && availablePoints()>=40)usePlayerSkill('water');
            else if(near && availablePoints()===100 && g.monsters.length>=12)usePlayerSkill('ultimate');
            else if((near || g.currentBoss || g.monsters.length>=10) && g.skillClock>=(g.forceUntil||0) && availablePoints()>=55)usePlayerSkill('force');
          }
        }
        now += 50;
        for (const [k,[ts,fn]] of tasks) if (ts<=now) {tasks.delete(k); fn();}
        g.deltaTime = .05;
        updateGame();
        if (tick%40===0 && g.monsters.some(m=>!Number.isFinite(m.speed+m.health+m.position.x+m.position.y+m.progress))) {
          throw Error('Invalid monster state on wave '+g.currentWave);
        }
        if (!Number.isFinite(g.money+g.coreHealth) || g.money<0) throw Error('Invalid economy or health');
        if (!g.isWaveActive || g.coreHealth<=0) {
          const wave = g.currentWave;
          if (wave%25===0 || wave===goal || wave===299 || g.coreHealth<=0) {
            log.push({wave,health:g.coreHealth,damageTaken:g.currentGameDamageTaken,towers:g.towers.length,
              income:g.endlessMode.totalMoneyEarned,cash:g.money,casts:g.gameStats.skillsUsed,drafts:(g.rogue?.last||0)/5});
          }
          if (wave>=goal || g.coreHealth<=0) return log;
          startNextWave();
        }
      }
      throw Error('Wave stalled: '+g.currentWave);
    }, {goal,seed,lineup,difficulty,guardWave:Number(process.env.GUARD_WAVE||0)});
    console.log(difficulty,lineup,seed,JSON.stringify(result.at(-1)));
    if(!process.env.SUMMARY) console.table(result);
    assert.ok(result.at(-1).wave>=goal || result.at(-1).health===0);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
