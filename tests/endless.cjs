// 从第一波连续运行正式版。可用 node tests/endless.cjs 350 962 修改目标波次和随机种子。
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const lineup=process.argv[4] || 'mixed';
  const goal = Number(process.argv[2] || 300);
  const seed = Number(process.argv[3] || 962);
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({offline:true});
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL('dist/launch.html').href);
    const result = await page.evaluate(({goal,seed,lineup}) => {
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
      startGame('normal');
      const g = gameData;
      const slots = [], log = [];
      for (let y=0; y<12; y++) for (let x=0; x<18; x++) {
        if (!g.blockedCells.has(x+','+y)) slots.push([x,y]);
      }
      const score = ([x,y]) => g.path.filter(p=>Math.hypot(p.x-x,p.y-y)<=5).length + (x<6?5:0);
      slots.sort((a,b)=>score(b)-score(a));
      const order = lineup==='splash' ? ['rocket','prism'] : lineup==='rocket' ? ['rocket'] : ['energy','rapid','pierce','flame','anti-air','laser','titan','sniper','rocket','titan','repair','laser'];
      let built = 0;
      function buy() {
        while (built < 24) {
          const type = order[built % order.length];
          if (g.money < g.towerTypes.find(t=>t.id===type).price) return;
          g.selectedTower = type;
          placeTower(...slots[built++]);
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
        if (tick%10===0) buy();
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
              income:g.endlessMode.totalMoneyEarned,cash:g.money});
          }
          if (wave>=goal || g.coreHealth<=0) return log;
          startNextWave();
        }
      }
      throw Error('Wave stalled: '+g.currentWave);
    }, {goal,seed,lineup});
    console.log(lineup,result.at(-1));
    console.table(result);
    if (lineup==='mixed' && goal===300 && seed===962) {
      assert.equal(result.at(-1).wave,300);
      assert.ok(result.at(-1).health>0);
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
