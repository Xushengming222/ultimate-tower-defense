// Run from repository root with Node.js and Playwright.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

async function snapshot(browser, file, original) {
  const mobile = file.includes('phone');
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 3 : 1.25,
    hasTouch: mobile
  });
  try {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:/, route => route.abort());
    await page.addInitScript(() => {
      window.tailwind = {};
      window.requestAnimationFrame = () => 0;
      Math.random = () => 0.42;
      Date.now = () => 1700000000000;
    });
    const url = pathToFileURL(file).href;
    if (original) {
      const body = execFileSync('git', ['show', 'a97018d:' + file], { encoding: 'utf8' });
      await page.route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body }));
    }
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('script[src="src/game.js"]').count(), original ? 0 : 1);
    const result = await page.evaluate(mobile => {
      const read = selector => document.querySelector(selector);
      const click = selector => read(selector).click();
      const tree = [...document.body.querySelectorAll('*:not(script)')]
        // 新增的弹窗和工具入口另由 operations、atlas 和 viewport 检查。
        .filter(el=>!el.closest('.boss-view,#lab-open,#lab-dialog,#recruit-dialog,#field-choice,#map-fit'))
        .filter(el=>!['蓄能炮','回旋炮','超载放电','回风刃阵','盾阵兵','适应兽','吞噬兽','诱饵机','攻城兽'].includes(el.closest('.encyclopedia-item')?.querySelector('h3')?.textContent))
        .filter(el => !el.matches("audio,audio source,#sound-settings,#sound-settings *,.skin-option canvas,#skin-viewer,#skin-viewer *,#mobile-intel-btn,#mobile-intel-btn *") && !el.closest('.quality-extra, #evo-panel, #op-same, #field-ops, #field-meter, #workshop, #admin-screen, #game-over-screen, #victory-screen, #boss-health-bar, #boss-health-text, #menu-screen, #map-screen, #rogue-draft, #difficulty-screen, #random-map-input-screen, #aim-panel, .unit-icon, #alert-section, #resume-game, #pause-tools, #save-warning, #session-notice, #quick-dock, #slot-dialog, #mobile-cancel, .challenge-row') && !el.closest('.settings-section')?.querySelector('input[name="monster-effect-theme"]') && !/甲壳卫士|疾行者|盾壳卫士|再生体|相位行者|脉冲吞噬者|破盾先锋|钻地虫|镜像兽|护航舰|寄生体|干扰车|狂热祭司|重装运输车|时间行者|追猎炮|猎手直觉|速率信标|增幅棱镜|护卫穹顶|信标超频|棱镜过载|穹顶护盾/.test(el.closest('.encyclopedia-item')?.querySelector('h3')?.textContent)).map(el =>
        [el.tagName, el.id, el.matches('.info-item i,#skill-toggle-icon,#toggle-icon') ? 'stat-icon' : el.getAttribute('class'), el.getAttribute('style')]);
      // 空间索引由字典改成了有序数组，比较实际内容。
      // 新地图及随机地图界面由 maps.cjs 单独检查，保留经典地图原始路线对照。
      const data = JSON.stringify({ gameData, classic: mapConfigs.classic.path, achievementDefinitions }, (key, value) => {
        if (key==='playerSkills') return value.map(({cost,...rest})=>rest);
        if (key==='displaySettings') { const {monsterEffectTheme,compactCrowd,...rest}=value; return rest; }
        if (key==='challengeMode') return undefined;
        if (['towerTypes','monsterTypes'].includes(key)) return value.filter(item=>!item.from && !['carapace','sprinter','hunter','beacon','amplifier','bastion','capacitor','glaive'].includes(item.id)).map(item=>[item.id,item.id==="flame"?"烈火炮":item.name]);
        if(key==='colors' && value){const {hunter,beacon,amplifier,bastion,capacitor,glaive,...original}=value;return original}
        if (key === 'skills') return value.filter(s=>!['hunter','beacon','amplifier','bastion','capacitor','glaive'].includes(s.id)).map(({description,name,...stats})=>stats);
        if (key === 'waveSettings') return [value.baseMonsters,value.allMonsters.filter(id=>!['carapace','sprinter'].includes(id)),value.bossWave,value.endlessMode];
        if (key === 'difficultySettings') return Object.keys(value);
        if (key === 'spatialGrid') return Object.values(value);
        return value instanceof Set ? [...value] : value;
      });
      const theme = read('style[type="text/tailwindcss"]').textContent.replace(/\s+/g, ' ');
      click('#start-game');
      click('[data-map="classic"]');
      click('[data-difficulty="normal"]');
      if (mobile) {
        click('#mobile-tower-btn');
        if(read('#quick-dock'))click('#mobile-tower-btn');
      }
      const styles = ['#game-canvas', '.map-container']
        .map(selector => {
          const css = getComputedStyle(read(selector));
          return [css.display, css.width, css.height, css.imageRendering, css.overflow,
            css.fontSize, css.padding, css.minHeight, css.flex, css.marginRight];
        });
      const rect = gameCanvas.getBoundingClientRect();
      const size = gameData.effectiveCellSize || gameData.cellSize;
      const point = {
        clientX: rect.left + gameData.gridOffset.x + size * 2.5,
        clientY: rect.top + gameData.gridOffset.y + size * 2.5
      };
      gameData.selectedTower = 'energy';
      if (mobile) {
        const touch = new Touch({ identifier: 1, target: gameCanvas, ...point });
        for (const type of ['touchstart', 'touchend']) {
          gameCanvas.dispatchEvent(new TouchEvent(type, {
            touches: type === 'touchstart' ? [touch] : [], changedTouches: [touch]
          }));
        }
      } else {
        gameCanvas.dispatchEvent(new MouseEvent('click', point));
      }
      gameData.deltaTime = 1 / 60;
      updateGame();
      renderGame();
      const towers = gameData.towers.map(t => [t.type, t.position]);
      const panel = read('#mobile-tower-panel')?.className.replace(' hidden','');
      const state = [gameData.gameState, gameData.currentWave, gameData.money,
        gameCanvas.width, gameCanvas.height, gameData.gridOffset, gameData.effectiveCellSize];
      click('#pause-btn');
      return { styles, towers, tree, data: JSON.parse(data), theme, panel, state, paused: gameData.isPaused };
    }, mobile);
    assert.deepEqual(errors, []);
    assert.equal(result.state[0], 'game');
    assert.equal(result.towers.length, 1);
    assert.equal(result.paused, true);
    if (!mobile) {
      // 桌面画布现随剩余区域缩放。viewport.cjs 另逐格验证四种面板状态。
      for(const id of ['skill-selection-toggle','tower-selection-toggle']){
        const row=result.tree.find(r=>r[1]===id);
        assert.equal(row[0],original?'DIV':'BUTTON');
        row[0]='BUTTON';
      }
      assert.ok(parseFloat(result.styles[1][1])>=18*38);
      assert.match(result.styles[1][8],/^1 1 0(%|px)$/);
      if(!original) {
        assert.equal(result.styles[0][1],result.styles[1][1]);
        assert.equal(result.styles[0][2],result.styles[1][2]);
        assert.equal(result.state[3],Math.round(parseFloat(result.styles[0][1])*1.25));
        assert.equal(result.state[4],Math.round(parseFloat(result.styles[0][2])*1.25));
        assert.ok(result.state[5].x>=24 && result.state[5].y>=38);
      }
      result.styles[1][1]=result.styles[1][8]=null;
      result.tree.find(row=>row[1]==='game-canvas')[3]=null;
      result.styles[0][8]=result.styles[1][7]=null;
      result.styles[0].splice(1,2);
      result.state.splice(3,3);
      delete result.data.gameData.gridOffset;
      delete result.data.gameData.pixelRatio;
    }
    if (mobile) {
      if (!original) assert.ok(result.state[6]*18 <= 390.01 && result.state[3] <= 1170);
      result.tree.find(row=>row[1]==='game-canvas')[3] = null;
      result.state.splice(3);
      result.styles[0].splice(1,2);
      result.styles[1].splice(1,4); // 手机地图改为自适应剩余空间。
      delete result.data.gameData.effectiveCellSize;
      delete result.data.gameData.gridOffset;
      delete result.data.gameData.cellSize;
    }
    assert.equal(result.state.splice(1,1)[0],original ? 2 : 1);
    return result;
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    for (const file of ['index.html', 'launch.html', 'indexphone.html', 'phone.html']) {
      const before = await snapshot(browser, file, true);
      const after = await snapshot(browser, file, false);
      if(file==='indexphone.html')for(const skill of before.data.gameData.playerSkills){
        assert.equal(skill.upgradeCostBase,125);skill.upgradeCostBase=250; // 与电脑测试版统一。
      }
      for (const key of Object.keys(before)) {
        assert.deepEqual(after[key], before[key], file + ' ' + key);
      }
      console.log(file, 'OK');
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
