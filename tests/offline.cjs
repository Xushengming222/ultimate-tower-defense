const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const file of ['launch','phone','index','indexphone']) {
      const mobile = file.includes('phone');
      const page = await browser.newPage({offline:true,viewport:mobile ?
        {width:390,height:844} : {width:1366,height:768}});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
      await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{
        get(){throw new Error('Storage unavailable');}
      }));
      page.setDefaultTimeout(3500);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      assert.equal(await page.locator('#boot-message').count(),0,errors.join(','));
      assert.ok(await page.evaluate(async () => (await document.fonts.load('16px FontAwesome')).length));
      await page.click('#start-game');
      await page.click('[data-difficulty="normal"]');
      await page.waitForFunction(()=>gameData.gameState==='game' && gameData.lastTime>0);
      await page.click('#pause-btn');
      assert.ok(await page.evaluate(()=>gameData.isPaused));
      const result = await page.evaluate(() => {
        const rocket = gameData.towerTypes.find(t => t.id === 'rocket');
        const tower = { ...rocket, type: 'rocket', price: 600, level: 8, position: { x: 3, y: 2 } };
        gameData.money = 389;
        showTowerInfo(tower);
        const button = document.getElementById('upgrade-tower');
        button.click();
        button.click();
        const target = { type: 'normal', position: { x: 7, y: 3 } };
        createRocketProjectile(tower, target);
        showMonsterDefeat(target);
        renderGame();
        return [
          document.querySelectorAll('#funds-notice.visible').length,
          document.querySelector('.funds-detail').textContent,
          gameData.money, tower.level, getComputedStyle(button).userSelect,
          getComputedStyle(document.querySelector('input')).userSelect,
          firing.has(tower), gameData.effects.some(e => e.type === 'monster_death')
        ];
      });
      assert.deepEqual(result, [1, '还差 199 金币', 389, 8, 'none', 'text', true, true]);
      assert.deepEqual(errors,[]);
      console.log(file,'offline OK');
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
