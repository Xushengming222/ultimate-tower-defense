const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    for (const file of ['index.html', 'launch.html', 'indexphone.html', 'phone.html']) {
      const mobile = file.includes('phone');
      const page = await browser.newPage({ viewport: mobile ? {width: 390,height: 844} : {width: 1440,height: 900}, deviceScaleFactor: 1.5 });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route(/^https?:/, route => route.abort());
      await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
      await page.goto(pathToFileURL(file).href, {waitUntil:'domcontentloaded'});
      await page.evaluate(() => {
        startGame('normal');
        document.querySelector('.tower-option').click();
        const notice = document.querySelector('#wave-notification');
        notice.classList.remove('show');
        notice.style.transition = 'none';
        notice.textContent = '第34波';
      });
      const point = await page.evaluate(() => {
        const notice = document.querySelector('#wave-notification');
        // 实际提示已移出建造区。将其覆盖到指定空格，确保显示和隐藏都不会拦截点击。
        const rect=gameCanvas.getBoundingClientRect(),cell={x:7,y:4};
        const size=gameData.effectiveCellSize||gameData.cellSize;
        const x=Math.round(rect.left+gameData.gridOffset.x+(cell.x+.5)*size);
        const y=Math.round(rect.top+gameData.gridOffset.y+(cell.y+.5)*size);
        if(getComputedStyle(notice).pointerEvents!=='none')throw Error('wave notice blocks clicks');
        Object.assign(notice.style,{position:'fixed',left:x+'px',top:y+'px',bottom:'auto',transform:'translate(-50%,-50%)'});
        const hidden = document.elementFromPoint(x, y).id;
        notice.classList.add('show');
        const shown = document.elementFromPoint(x, y).id;
        return { x, y, cell, hidden, shown };
      });
      assert.equal(point.hidden, 'game-canvas');
      assert.equal(point.shown, 'game-canvas');
      await page.mouse.move(point.x, point.y);
      assert.deepEqual(await page.evaluate(() => gameData.selectedCell), point.cell);
      await page.mouse.click(point.x, point.y);
      assert.deepEqual(await page.evaluate(() => gameData.towers[0]?.position), point.cell);
      await page.mouse.click(point.x, point.y, {button:'right'});
      assert.equal(await page.evaluate(() => Boolean(gameData.selectedTower || gameData.selectedCell ||
        document.querySelector('.tower-option.selected'))), false);
      await page.evaluate(() => {
        gameData.isHowitzerTargeting = true;
        gameData.selectedTargetCell = { x: 3, y: 2 };
      });
      await page.mouse.click(point.x, point.y, {button:'right'});
      assert.equal(await page.evaluate(() => Boolean(gameData.isHowitzerTargeting || gameData.selectedTargetCell)), false);
      const fields = await page.evaluate(() => {
        const tower = {position:{x:0,y:0},range:4,type:'magnetic',fireTimer:1,fireRate:1};
        gameData.towers = [tower];
        gameData.effectiveDeltaTime = 1;
        const counts = [];
        for (const x of [10, 2]) {
          gameData.monsters = [{position:{x,y:0},health:100,speed:1}];
          updateSpatialGrid();
          updateTowers();
          counts.push(gameData.effects.filter(e => e.type === 'magnetic-field').length);
        }
        return counts;
      });
      assert.deepEqual(fields, [0, 1]);
      assert.deepEqual(errors, []);

      const burst = await page.evaluate(() => {
        gameData.gameSpeed=16;
        gameData.deltaTime=1/60;
        gameData.effectiveDeltaTime=16/60;
        gameData.monsters=Array.from({length:150},(_,i)=>({position:{x:i%18,y:i%8},health:100}));
        updateSpatialGrid();
        const tower={position:{x:0,y:0},range:1196,type:'rapid',damage:1};
        const start=performance.now();
        const found=[...monstersInRange(tower,1196)].length;
        const searchMs=performance.now()-start;
        gameData.monsters=[];
        for(let i=0;i<1000;i++) gameData.effects.push({type:'crit_shockwave',time:0,maxTime:0.4});
        for(let i=0;i<120;i++) updateEffects();
        for(let i=0;i<150;i++) createKillParticles(100,100,'255,0,0');
        for(let i=0;i<50;i++) createProjectile(tower,{position:{x:4,y:0}});
        for(let i=0;i<30;i++){ gameData.effectiveDeltaTime=16/20; updateProjectiles(); }
        return {found,searchMs,expired:gameData.effects.filter(e=>e.type==='crit_shockwave').length, particles:gameData.particles.length,shots:gameData.projectiles.length};
      });
      assert.equal(burst.found, 150);
      assert.equal(burst.expired, 0);
      assert.equal(burst.shots, 0);
      assert.ok(burst.particles <= 240);
      await page.evaluate(() => {
        gameData.particles = [];
        gameData.effects = [];
      });
      const report = await page.evaluate(() => {
        gameData.gameSpeed = 16;
        gameData.deltaTime = 1/30;
        gameData.currentWave = 37;
        const types = ['rapid','magnetic','laser','repair','beacon','energy'];
        gameData.towers = Array.from({length: 48}, (_,i) => ({
          ...gameData.towerTypes.find(t=>t.id === types[i % types.length]),
          type:types[i % types.length], id: 'tower-'+i, level:71, range:1196, fireTimer:0, fireRate:0.1,
          position:{x:i%16, y:2+Math.floor(i/16)}
        }));
        gameData.monsters = Array.from({length: 150}, (_,i) => ({
          id:'m'+i, type:'normal',name:'普通',speed:0.001,health:1e9,maxHealth:1e9,
          position: {...gameData.path[i%10]}, pathIndex:i%10, progress:0, isInitialMonster:true
        }));
        const counts = () => [gameData.effects.length,gameData.particles.length,gameData.projectiles.length];
        const samples = [];
        for(let frame=0;frame<600;frame++) {
          updateGame();
          if(frame%10===0) createKillParticles(100,100,'255,0,0');
          ctx.clearRect(0,0,gameCanvas.width,gameCanvas.height);
          renderGame();
          if(frame%100===99) samples.push(counts());
        }
        gameData.towers=[];
        gameData.monsters=[];
        for(let i=0;i<90;i++){updateProjectiles(); updateEffects(); renderParticles();}
        return {samples, final:counts()};
      });
      console.log(file, burst, report);
      assert.deepEqual(report.final,[0,0,0]);
      assert.ok(report.samples.every(([effects]) => effects > 10 && effects < 2000));
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
