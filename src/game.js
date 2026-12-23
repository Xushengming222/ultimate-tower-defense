// 获取DOM元素
let menuScreen, mapScreen, difficultyScreen, adminPasswordScreen, adminScreen, encyclopediaScreen, achievementScreen, gameScreen, gameOverScreen, victoryScreen, towerInfoScreen, settingsScreen;
let adminPasswordInput, towersTableBody, monstersTableBody, towersEncyclopedia, monstersEncyclopedia, towerSelection;
let difficultyDisplay, waveDisplay, moneyDisplay, coreHealthDisplay, waveNotification, bossHealthBar, fpsDisplay;
let endlessKills, endlessMoney;
let gameCanvas, ctx;
let nextWaveBtn, backToMenuBtn, waveStatus, endlessStats, fpsStats, pauseBtn, speedBtn, settingsBtn;
let towerInfoName, towerInfoLevel, towerInfoRange, towerInfoDamage, towerInfoFireRate, towerInfoSpecial, upgradeCost, sellAmount;

function showGameConfirm({title='确认操作',message='',detail='',accept='确认',cancel='取消',accent='normal'}={}){
  return new Promise(resolve=>{
    let d=document.getElementById('game-confirm-dialog');
    if(!d){
      d=document.createElement('dialog');d.id='game-confirm-dialog';
      d.setAttribute('aria-labelledby','game-confirm-title');d.setAttribute('aria-describedby','game-confirm-body');
      d.innerHTML='<header><div class="game-confirm-mark"><i aria-hidden="true"></i></div><h2 id="game-confirm-title"></h2></header><p id="game-confirm-body"></p><section></section><footer><button type="button" data-confirm-cancel></button><button type="button" data-confirm-accept></button></footer>';
      document.body.append(d);
    }
    if(d.open){resolve(false);return}
    d.querySelector('i').className='fa fa-'+(accent==='danger'?'exclamation-triangle':'crosshairs');
    const resume=gameData.gameState==='game'&&!gameData.isPaused;
    if(resume)gameData.isPaused=true;
    d.dataset.accent=accent;d.querySelector('h2').textContent=title;d.querySelector('p').textContent=message;
    const info=d.querySelector('section');info.textContent=detail;info.hidden=!detail;
    d.querySelector('[data-confirm-cancel]').textContent=cancel;d.querySelector('[data-confirm-accept]').textContent=accept;
    let settled=false;
    const finish=value=>{if(settled)return;settled=true;if(d.open)d.close();if(resume&&gameData.gameState==='game')gameData.isPaused=false;gameData.lastTime=0;resolve(value)};
    d.querySelector('[data-confirm-cancel]').onclick=()=>finish(false);
    d.querySelector('[data-confirm-accept]').onclick=()=>finish(true);
    d.oncancel=e=>{e.preventDefault();finish(false)};
    d.onclose=()=>{if(!d.open)finish(false)};
    d.showModal();d.querySelector(accent==='danger'?'[data-confirm-cancel]':'[data-confirm-accept]').focus();
  });
}

function initDOMElements() {
  menuScreen = document.getElementById('menu-screen');
  mapScreen = document.getElementById('map-screen');
  difficultyScreen = document.getElementById('difficulty-screen');
  adminPasswordScreen = document.getElementById('admin-password-screen');
  adminScreen = document.getElementById('admin-screen');
  encyclopediaScreen = document.getElementById('encyclopedia-screen');
  achievementScreen = document.getElementById('achievement-screen');
  statsScreen = document.getElementById('stats-screen');
  settingsScreen = document.getElementById('settings-screen');
  gameScreen = document.getElementById('game-screen');
  gameOverScreen = document.getElementById('game-over-screen');
  victoryScreen = document.getElementById('victory-screen');
  towerInfoScreen = document.getElementById('tower-info-screen');

  console.log('DOM元素检查:');
  console.log('menuScreen:', menuScreen);
  console.log('difficultyScreen:', difficultyScreen);
  console.log('start-game按钮:', document.getElementById('start-game'));

  adminPasswordInput = document.getElementById('admin-password');
  towersTableBody = document.getElementById('towers-table-body');
  monstersTableBody = document.getElementById('monsters-table-body');
  playerSkillsTableBody = document.getElementById('player-skills-table-body');
  towersEncyclopedia = document.getElementById('towers-encyclopedia');
  monstersEncyclopedia = document.getElementById('monsters-encyclopedia');
  towerSelection = document.getElementById('tower-selection');

  difficultyDisplay = document.getElementById('difficulty-display');
  waveDisplay = document.getElementById('wave-display');
  moneyDisplay = document.getElementById('money-display');
  coreHealthDisplay = document.getElementById('core-health-display');
  waveNotification = document.getElementById('wave-notification');
  bossHealthBar = document.getElementById('boss-health-bar');
  fpsDisplay = document.getElementById('fps-display');
  nextWaveBtn = document.getElementById('next-wave-btn');
  backToMenuBtn = document.getElementById('back-to-menu-btn');
  pauseBtn = document.getElementById('pause-btn');
  speedBtn = document.getElementById('speed-btn');
  waveStatus = document.getElementById('wave-status');
  endlessStats = document.getElementById('endless-stats');
  endlessKills = document.getElementById('endless-kills');
  fpsStats = document.getElementById('fps-stats');

  towerInfoName = document.getElementById('tower-info-name');
  towerInfoLevel = document.getElementById('tower-info-level');
  towerInfoRange = document.getElementById('tower-info-range');
  towerInfoDamage = document.getElementById('tower-info-damage');
  towerInfoFireRate = document.getElementById('tower-info-fire-rate');
  towerInfoSpecial = document.getElementById('tower-info-special');
  upgradeCost = document.getElementById('upgrade-cost');
  sellAmount = document.getElementById('sell-amount');

  gameCanvas = document.getElementById('game-canvas');
  ctx = gameCanvas.getContext('2d');
}

// 性能优化：对象池管理
function getFromPool(pool, factory) {
  if (pool.length > 0) {
    return pool.pop();
  }
  return factory();
}

function returnToPool(pool, obj) {
  if (pool.length < 100) { // 限制池大小
    pool.push(obj);
  }
}

// 只遍历有怪物的格子。保持原来的 x、y 和同格生成顺序，避免改变索敌优先级。
function updateSpatialGrid() {
  const cells = new Map();
  for (const monster of gameData.monsters) {
    const x = Math.floor(monster.position.x / gameData.cellSizeSpatial);
    const y = Math.floor(monster.position.y / gameData.cellSizeSpatial);
    const key = x + ',' + y;
    if (!cells.has(key)) cells.set(key, { x, y, monsters: [] });
    cells.get(key).monsters.push(monster);
  }
  gameData.spatialGrid = Array.from(cells.values()).sort((a, b) => a.x - b.x || a.y - b.y);
}

function* monstersInRange(tower, range) {
  const x = Math.floor(tower.position.x / gameData.cellSizeSpatial);
  const y = Math.floor(tower.position.y / gameData.cellSizeSpatial);
  const radius = Math.ceil(range / gameData.cellSizeSpatial);
  for (const cell of gameData.spatialGrid) {
    if (cell.x > x + radius) break;
    if (cell.x < x - radius || Math.abs(cell.y - y) > radius) continue;
    for (const monster of cell.monsters) {
      const dx = monster.position.x - tower.position.x;
      const dy = monster.position.y - tower.position.y;
      if (dx * dx + dy * dy <= range * range) yield monster;
    }
  }
}

// 初始化游戏
function initGame() {
  console.log('初始化游戏');

  // 初始化DOM元素
  initDOMElements();

  // 设置画布大小
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // 初始化路径
  generatePath();

  // 加载成就数据
  loadAchievements();

  // 初始化事件监听
  initEventListeners();
  initSession();

  // 初始化图鉴
  updateEncyclopedia();

  // 开始游戏循环
  requestAnimationFrame(gameLoop);
}

// 初始化事件监听
function initEventListeners() {
  console.log('初始化事件监听器');

  if (isMobileVersion) bindMobilePanels();
  else new ResizeObserver(()=>{if(gameData.gameState==='game')resizeCanvas()}).observe(gameCanvas.parentElement);
  // 炮塔选择界面收缩/展开按钮
  const towerSelectionToggle = document.getElementById('tower-selection-toggle');
  if (towerSelectionToggle) {
    towerSelectionToggle.addEventListener('click', () => {
      toggleTowerSelection();
      soundManager.playSound('buttonClickSound');
    });
  }

  // 技能选择界面收缩/展开按钮
  const skillSelectionToggle = document.getElementById('skill-selection-toggle');
  if (skillSelectionToggle) {
    skillSelectionToggle.addEventListener('click', () => {
      toggleSkillSelection();
      soundManager.playSound('buttonClickSound');
    });
  }

  // 玩家技能栏切换按钮
  const playerSkillsToggle = document.getElementById('player-skills-toggle');
  if (playerSkillsToggle) {
    playerSkillsToggle.addEventListener('click', () => {
      togglePlayerSkills();
      soundManager.playSound('buttonClickSound');
    });
  }

  // 主菜单按钮
  const startGameButton = document.getElementById('start-game');
  console.log('开始游戏按钮元素:', startGameButton);
  if (startGameButton) {
    console.log('添加开始游戏按钮事件监听器');
    startGameButton.addEventListener('click', () => {
      console.log('开始游戏按钮被点击');
      try {
        changeGameState('difficulty');
        soundManager.playSound('buttonClickSound');
      } catch (error) {
        console.error('开始游戏按钮点击错误:', error);
        changeGameState('difficulty');
      }
    });
  } else {
    console.error('开始游戏按钮未找到!');
  }

  const selectMapButton = document.getElementById('select-map');
  let mapParent='menu';
  document.getElementById('mission-map').onclick=()=>{
    mapParent='difficulty';
    changeGameState('map');
    soundManager.playSound('buttonClickSound');
  };
  if (selectMapButton) {
    selectMapButton.addEventListener('click', () => {
      mapParent='menu';
      changeGameState('map');
      soundManager.playSound('buttonClickSound');
    });
  }

  const encyclopediaButton = document.getElementById('encyclopedia');
  if (encyclopediaButton) {
    encyclopediaButton.addEventListener('click', () => {
      changeGameState('encyclopedia');
      soundManager.playSound('buttonClickSound');
    });
  }

  const achievementsButton = document.getElementById('achievements');
  if (achievementsButton) {
    achievementsButton.addEventListener('click', () => {
      changeGameState('achievements');
      soundManager.playSound('buttonClickSound');
    });
  }

  const settingsButton = document.getElementById('settings');
  if (settingsButton) {
    settingsButton.addEventListener('click', () => {
      changeGameState('settings');
      soundManager.playSound('buttonClickSound');
    });
  }

  const adminModeButton = document.getElementById('admin-mode');
  if (adminModeButton) {
    adminModeButton.addEventListener('click', () => {
      changeGameState('admin-password');
      soundManager.playSound('buttonClickSound');
    });
  }

  // 难度选择按钮
  document.querySelectorAll('.difficulty-button').forEach(button => {
    button.addEventListener('click', () => {
      const difficulty = button.dataset.difficulty;
      startInSlot(difficulty);
      soundManager.playSound('buttonClickSound');
    });
  });

  // 无尽模式切换按钮
  const endlessModeToggle = document.getElementById('endless-mode-toggle');
  if (endlessModeToggle) {
    endlessModeToggle.addEventListener('click', () => {
      gameData.waveSettings.endlessMode = !gameData.waveSettings.endlessMode;

      endlessModeToggle.setAttribute('aria-pressed',String(gameData.waveSettings.endlessMode));
      if (gameData.waveSettings.endlessMode) {
        endlessModeToggle.textContent = '已启用';
        endlessModeToggle.classList.remove('inactive');
        endlessModeToggle.classList.add('active');
      } else {
        endlessModeToggle.textContent = '已禁用';
        endlessModeToggle.classList.remove('active');
        endlessModeToggle.classList.add('inactive');
      }

      soundManager.playSound('buttonClickSound');
    });

    // 初始化按钮状态
    if (gameData.waveSettings.endlessMode) {
      endlessModeToggle.textContent = '已启用';
      endlessModeToggle.classList.remove('inactive');
      endlessModeToggle.classList.add('active');
    } else {
      endlessModeToggle.textContent = '已禁用';
      endlessModeToggle.classList.remove('active');
      endlessModeToggle.classList.add('inactive');
    }
  }

  const challengeModeSelect=document.getElementById('challenge-mode');
  if(challengeModeSelect) challengeModeSelect.addEventListener('change',()=>{
    gameData.challengeMode=challengeModeSelect.value;
    refreshMissionStats();
    soundManager.playSound('buttonClickSound');
  });

  // 返回按钮
  document.getElementById('back-from-difficulty').addEventListener('click', () => {
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });
  document.getElementById('back-from-password').addEventListener('click', () => {
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });
  document.getElementById('back-from-admin').addEventListener('click', () => {
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });

  // 下一波按钮
  if (nextWaveBtn) {
    nextWaveBtn.addEventListener('click', () => {
      if (!gameData.isGameOver) {
        startNextWave();
        if(gameData.isPaused)showBattleIntel();
        soundManager.playSound('buttonClickSound');
      }
    });
  }

  // 返回主菜单按钮
  const backToMenuBtn = document.getElementById('back-to-menu-btn');
  if (backToMenuBtn) {
    backToMenuBtn.addEventListener('click', () => {
      changeGameState('menu');
      soundManager.playSound('buttonClickSound');
    });
  }

  // 暂停按钮
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      if(campaign.planning){foldPause(false);sessionNotice('请确认或撤销布防方案');return}
      gameData.isPaused = !gameData.isPaused;
      syncPauseTools();
      if (gameData.isPaused) saveSession();
      pauseBtn.textContent = gameData.isPaused ? '继续' : '暂停';
      pauseBtn.className = gameData.isPaused ?
        'bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg btn-3d transition-all' :
        'bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg btn-3d transition-all';
      gameData.lastTime=0;
      soundManager.playSound('buttonClickSound');
    });
  }

  // 速度按钮 - 单击回到默认1倍速
  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      displaySpeed(1);
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `游戏速度 ${gameData.gameSpeed}×`, '#10B981', 2);
      soundManager.playSound('buttonClickSound');
    });
  }

  // 速度滑块 - 拖动调整游戏速度
  const speedSlider = document.getElementById('speed-slider');
  if (speedSlider) bindSpeedSlider(speedSlider);

  // 设置按钮
  // 设置界面事件
  document.getElementById('back-from-settings').addEventListener('click', () => {
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });

  // 初始化设置界面的值
  const settingDamageNumbers = document.getElementById('setting-damage-numbers');
  const settingFloatingText = document.getElementById('setting-floating-text');
  const particleQualityRadios = document.querySelectorAll('input[name="particle-quality"]');
  const monsterEffectRadios = document.querySelectorAll('input[name="monster-effect-theme"]');
  try {
    const saved = JSON.parse(localStorage.getItem('td.displaySettings') || '{}');
    for (const key of ['showDamageNumbers','showFloatingText','particleQuality','monsterEffectTheme','reduceFlash','contrastHp','compactCrowd']) {
      if (saved[key] !== undefined) gameData.displaySettings[key] = saved[key];
    }
  } catch {}

  if (settingDamageNumbers) {
    settingDamageNumbers.checked = gameData.displaySettings.showDamageNumbers;
  }
  if (settingFloatingText) {
    settingFloatingText.checked = gameData.displaySettings.showFloatingText;
  }
  particleQualityRadios.forEach(radio => {
    radio.checked = (radio.value === gameData.displaySettings.particleQuality);
  });
  monsterEffectRadios.forEach(radio => {
    radio.checked = (radio.value === gameData.displaySettings.monsterEffectTheme);
  });
  const saveDisplaySettings = () => {
    try { localStorage.setItem('td.displaySettings', JSON.stringify(gameData.displaySettings)); } catch {}
  };

  for(const [id,key] of [['reduce-flash','reduceFlash'],['contrast-hp','contrastHp'],['compact-crowd','compactCrowd']]){
    const el=document.getElementById(id);
    el.checked=!!gameData.displaySettings[key];
    el.onchange=()=>{gameData.displaySettings[key]=el.checked;saveDisplaySettings()};
  }
  document.getElementById('setting-damage-numbers').addEventListener('change', (e) => {
    gameData.displaySettings.showDamageNumbers = e.target.checked;
    saveDisplaySettings();
  });

  document.getElementById('setting-floating-text').addEventListener('change', (e) => {
    gameData.displaySettings.showFloatingText = e.target.checked;
    saveDisplaySettings();
  });

  document.querySelectorAll('input[name="particle-quality"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      gameData.displaySettings.particleQuality = e.target.value;
      saveDisplaySettings();
    });
  });
  monsterEffectRadios.forEach(radio => radio.addEventListener('change', e => {
    gameData.displaySettings.monsterEffectTheme = e.target.value;
    saveDisplaySettings();
  }));

  renderSkinSelection();

  document.getElementById('back-from-encyclopedia').addEventListener('click', () => {
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });

  const backFromAchievements = document.getElementById('back-from-achievements');
  if (backFromAchievements) {
    backFromAchievements.addEventListener('click', () => {
      changeGameState('menu');
      soundManager.playSound('buttonClickSound');
    });
  }

  const resetAchievements = document.getElementById('reset-achievements');
  if (resetAchievements) {
    resetAchievements.addEventListener('click', async () => {
      if (await showGameConfirm({title:'重置全部成就？',message:'将清空成就进度与累计统计，并恢复默认皮肤。',detail:'已解锁的皮肤需要重新获得。此操作无法撤销。',accept:'确认重置',cancel:'保留进度',accent:'danger'})) {
        restoreAchievements();
        gameData.towerSkins.unlockedSkins = ['default'];
        gameData.towerSkins.currentSkin = 'default';
        updateEncyclopedia();
        saveAchievements();
        renderAchievements();
        renderSkinSelection();
        soundManager.playSound('buttonClickSound');
      }
    });
  }

  const statsButton = document.getElementById('stats');
  if (statsButton) {
    statsButton.addEventListener('click', () => {
      changeGameState('stats');
      renderStats();
      soundManager.playSound('buttonClickSound');
    });
  }

  const backFromStats = document.getElementById('back-from-stats');
  if (backFromStats) {
    backFromStats.addEventListener('click', () => {
      changeGameState('menu');
      soundManager.playSound('buttonClickSound');
    });
  }

  setupMapPages();setupRogue();
  document.querySelectorAll('.map-card').forEach(card => {
    card.addEventListener('click', () => {
      const mapId = card.dataset.map;

      if (mapId === 'random') {
        reroll();
        changeGameState('random-map-input');
      } else {
        gameData.selectedMap = mapId;
        changeGameState('difficulty');
      }
      soundManager.playSound('buttonClickSound');
    });
  });

  const lengthInput = document.getElementById('random-map-length');
  const preview = document.getElementById('random-preview');
  const confirm = document.getElementById('generate-random-map');
  const summary = document.getElementById('route-summary');
  const counts={entries:1,cores:1};
  for(const key of Object.keys(counts)) {
    const options=document.querySelectorAll('[data-'+key+']');
    for(const button of options)button.addEventListener('click',()=>{
      counts[key]=Number(button.dataset[key]);
      for(const option of options)option.setAttribute('aria-pressed',String(option===button));
      reroll();
    });
  }
  let candidate;
  let routeStyle='any';
  {
    const row=document.querySelector('#random-map-input-screen .route-style');
    for(const btn of row.querySelectorAll('button'))btn.onclick=()=>{
      routeStyle=btn.dataset.style;
      for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===btn));
      reroll();
    };
  }
  function reroll() {
    const length = lengthInput.valueAsNumber;
    const valid = Number.isInteger(length) && length >= 10 && length <= 114;
    confirm.disabled = !valid;
    document.getElementById('reroll-map').disabled=!valid;
    lengthInput.setAttribute('aria-invalid',String(!valid));
    preview.style.opacity = valid ? '1' : '0.35';
    if (!valid) {
      candidate = null;
      summary.textContent = '请输入 10 到 114 之间的整数';
      return;
    }
    candidate=chooseRouteLayout(length,counts.entries,counts.cores,routeStyle,candidate);
    drawPreview(preview, candidate);
    const occupied = new Set(candidate.routes.flat().map(p => p.x + ',' + p.y));
    summary.textContent = counts.entries + ' 入口 · ' + counts.cores + ' 核心 · 每路 ' + length + ' 格 · 可建造 ' + (216 - occupied.size) + ' 格';
  }
  lengthInput.addEventListener('input', reroll);
  document.getElementById('reroll-map').addEventListener('click', reroll);
  confirm.addEventListener('click', () => {
    if (!candidate) return;
    mapConfigs.random = candidate;
    gameData.selectedMap = 'random';
    changeGameState('difficulty');
    soundManager.playSound('buttonClickSound');
  });

  document.getElementById('back-from-random-map').addEventListener('click', () => {
    changeGameState('map');
    soundManager.playSound('buttonClickSound');
  });

  document.getElementById('back-from-map').addEventListener('click', () => {
    changeGameState(mapParent);
    document.getElementById(mapParent==='menu'?'select-map':'mission-map').focus({preventScroll:true});
    soundManager.playSound('buttonClickSound');
  });

  document.getElementById('check-password').addEventListener('click', () => {
    checkAdminPassword();
    soundManager.playSound('buttonClickSound');
  });

  document.getElementById('admin-filter').oninput=filterAdminRows;
  adminPasswordInput.addEventListener('keydown',e=>{if(e.key==='Enter')checkAdminPassword()});
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.admin-content').forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      document.getElementById(`${tab.dataset.tab}-content`).classList.add('active');
      document.getElementById('admin-filter').value='';
      filterAdminRows();
    });
  });

  document.getElementById('save-admin-settings').addEventListener('click', saveAdminSettings);

  // 成就管理按钮
  const unlockAllAchievementsBtn = document.getElementById('unlock-all-achievements');
  const lockAllAchievementsBtn = document.getElementById('lock-all-achievements');
  if (unlockAllAchievementsBtn) {
    unlockAllAchievementsBtn.addEventListener('click', unlockAllAchievements);
  }
  if (lockAllAchievementsBtn) {
    lockAllAchievementsBtn.addEventListener('click', lockAllAchievements);
  }

  document.querySelectorAll('.encyclopedia-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.encyclopedia-tab').forEach(t=>{
        t.classList.toggle('active',t===tab);
        t.setAttribute('aria-pressed',String(t===tab));
      });
      document.querySelectorAll('.encyclopedia-content').forEach(c => c.classList.remove('active'));

      document.getElementById(`${tab.dataset.tab}-encyclopedia`).classList.add('active');
      encyclopediaScreen.querySelector('.encyclopedia-container').scrollTop=0;
    });
  });

  gameCanvas.addEventListener('click', handleCanvasClick);
  gameCanvas.addEventListener('mousemove', handleCanvasMouseMove);
  gameScreen.addEventListener('contextmenu', handleCanvasRightClick);
  gameCanvas.addEventListener('mouseleave', clearCanvasHover);

  gameCanvas.addEventListener('touchstart', handleCanvasTouchStart, { passive: false });
  gameCanvas.addEventListener('touchmove', handleCanvasTouchMove, { passive: false });
  gameCanvas.addEventListener('touchend', handleCanvasTouchEnd, { passive: false });

  document.getElementById('upgrade-tower').addEventListener('click', () => {
    upgradeTower();
    soundManager.playSound('buttonClickSound');
  });

  console.log('九下升一级按钮已配置完成');
  document.getElementById('aim-panel').addEventListener('click', setAim);
  document.getElementById('sell-tower').addEventListener('click', sellTower);
  document.getElementById('close-tower-info').addEventListener('click', () => {
    document.getElementById('tower-info-screen').classList.add('hidden');
    gameData.selectedTowerForInfo = null;
    gameData.buildHoverStartTime = 0;
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented||e.repeat||document.querySelector('dialog[open]'))return;
    const back={difficulty:'difficulty',map:'map','random-map-input':'random-map',settings:'settings',encyclopedia:'encyclopedia',achievements:'achievements',stats:'stats'}[gameData.gameState];
    if(back){e.preventDefault();document.getElementById('back-from-'+back).click()}
  });


}

// 切换炮塔选择界面的收缩/展开状态
function toggleSidePanel(kind) {
  const el=document.getElementById(kind+'-selection-container');
  const folded=el.classList.toggle(kind+'-selection-collapsed');
  const btn=document.getElementById(kind+'-selection-toggle');
  btn.setAttribute('aria-expanded',String(!folded));
  btn.setAttribute('aria-label',(folded?'展开':'收起')+(kind==='tower'?'建筑商店':'建筑技能'));
  btn.querySelector('i').className='fa fa-chevron-'+((kind==='tower')!==folded?'right':'left');
  clearCanvasHover();gameData.selectedCell=null;resizeCanvas();
  if(gameData.isPaused)renderGame();
}
function toggleTowerSelection(){toggleSidePanel('tower')}
function toggleSkillSelection(){toggleSidePanel('skill')}

// 切换玩家技能栏
function togglePlayerSkills() {
  const playerSkills = document.getElementById('player-skills');

  if (playerSkills.classList.contains('hidden')) {
    playerSkills.classList.remove('hidden');
  } else {
    playerSkills.classList.add('hidden');
  }
}

// 建筑技能快捷键映射
const buildingSkillKeyMap = {
  'w': 'energy',
  'e': 'rapid',
  'r': 'ice',
  't': 'pierce',
  'y': 'laser',
  'u': 'rocket',
  's': 'electro',
  'd': 'titan',
  'f': 'sniper',
  'g': 'anti-air',
  'j': 'howitzer',
  'x': 'repair',
  'c': 'storm',
  'v': 'magnetic',
  'b': 'prism',
  'n': 'poison',
  'm': 'shockwave',
  'k': 'hunter', 'o':'beacon', 'l':'amplifier', 'a':'bastion', 'q':'capacitor', 'z':'glaive'
};

// 键盘事件处理
document.addEventListener('keydown', (event) => {
  if (gameData.gameState !== 'game') return;

  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
      event.target.matches?.('input,textarea,select,[contenteditable=true]') || document.querySelector('dialog[open]')) return;
  const key = event.key.toLowerCase();
  if(key==='escape'){
    event.preventDefault();
    if(!towerInfoScreen.classList.contains('hidden'))document.getElementById('close-tower-info').click();
    else if(isMobileVersion && document.querySelector('.mobile-panel:not(.hidden)'))toggleMobilePanel();
    else if(!isMobileVersion && !document.getElementById('player-skills').classList.contains('hidden'))document.getElementById('player-skills').classList.add('hidden');
    else if(selectingTarget() || gameData.selectedTower){
      handleCanvasRightClick(event);
      if(isMobileVersion)syncMobileChoice();
    } else if(gameData.isPaused)foldPause(true);
    return;
  }
  if(key===' ' || key==='p'){
    if(key===' ' && event.target.matches?.('summary,[role=button],button:focus-visible') && event.target!==pauseBtn)return;
    event.preventDefault();
    pauseBtn.click();
    return;
  }
  if(!towerInfoScreen.classList.contains('hidden'))return;
  if(key==='i'){openBattleIntel();return}
  if(['1','2','4','8'].includes(key)){
    const slider=document.getElementById('speed-slider');
    slider.value=key;
    slider.dispatchEvent(new Event('input'));
    slider.dispatchEvent(new Event('change'));
    return;
  }

  if (buildingSkillKeyMap[key]) {
    activateSkill(buildingSkillKeyMap[key]);
  }
});

// 胜负结算共用一套战报。
function showBattleReport(won) {
  waveNotification.classList.remove('show');
  const g=gameData, stats=g.gameStats, map=mapConfigs[g.selectedMap];
  const screen=won ? victoryScreen : gameOverScreen;
  const seconds=Math.max(0,Math.floor((Date.now()-stats.startTime)/1000));
  const clock=Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒';
  const rows=[['本局击杀',g.currentGameKills],['建造数量',stats.towersBuilt],
    ['玩家施法',stats.skillsUsed],['剩余金币',Math.floor(g.money)]];
  if (g.endlessMode.active&&!trials.active()) rows.push(['无尽收入',g.endlessMode.totalMoneyEarned],['特殊事件',g.endlessMode.specialEvents.length]);
  screen.innerHTML=`
    <section class="report-card">
      <header><span>战斗报告</span><time>${clock}</time></header>
      <div class="report-hero">
        <svg viewBox="0 0 120 112" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M5 56h20m70 0h20M15 48h8m74 0h8M15 64h8m74 0h8"/>
          <circle cx="60" cy="56" r="50" stroke-dasharray="2 7" opacity=".65"/>
          <path d="M60 13 96 28v25Q96 80 60 99 24 80 24 53V28Z" fill="currentColor" fill-opacity=".13" stroke-width="3"/>
          <path d="${won?'M41 55l13 13 25-28':'M65 14 52 42l14 11-13 19 6 25'}" stroke-width="6" stroke-linejoin="round"/>
        </svg>
        <h2>${won?'防守成功':'核心失守'}</h2>
        <div class="report-map"></div>
      </div>
      <div class="report-wave"><div>${won?'完成防守':'战斗止于'}<strong>第 ${g.currentWave} 波</strong></div>
        <canvas width="252" height="140" aria-label="本局地图"></canvas></div>
      <dl>${rows.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value.toLocaleString('zh-CN')+'</dd></div>').join('')}</dl>
      <footer><button class="report-home">返回主菜单</button>
        <button id="${won?'victory-restart':'restart-game'}">再来一局</button></footer>
    </section>`;
  screen.querySelector('.report-map').textContent=[operations.title(),map.name,getDifficultyName(g.difficulty),operations.isolated()?command.name(operations.mode()):'',
    frontier.practice?.gauntlet?'首领远征':g.waveSettings.endlessMode?'无尽模式':operations.isolated()?'':'经典模式',currentChallengeRule().name,g.rogue?'肉鸽':'',g.draft?'征召':''].filter(Boolean).join('  ·  ');
  if(operations.mode()==='gold')screen.querySelector('.report-map').textContent+='  ·  金箱 '+Math.floor((g.operation.goldKills||0)/25)+' 个，额外 '+(g.operation.chestGold||0)+' 金';
  drawPreview(screen.querySelector('canvas'),map);
  const statsButton=document.createElement('button');
  statsButton.className='op-report';statsButton.textContent='战斗分析  ↗';
  statsButton.onclick=()=>fieldOps.open();
  screen.querySelector('header').append(statsButton);
  frontier.archive(won);
  screen.querySelector('.report-home').onclick=()=>changeGameState('menu');
  const action=screen.querySelector('footer button:last-child');
  if(won && !g.waveSettings.endlessMode && g.currentWave>=CAMPAIGN_WAVES) {
    action.textContent='继续无尽 · 第 51 波';
    action.onclick=()=>{
      if(g.gameState!=='victory')return;
      g.isVictory=false;
      g.waveSettings.endlessMode=true;
      const toggle=document.getElementById('endless-mode-toggle');
      toggle.setAttribute('aria-pressed','true');
      toggle.textContent='已启用';
      toggle.classList.remove('inactive');toggle.classList.add('active');
      g.lastTime=0;
      changeGameState('game');
      normalSpeed();
      startWave();
      saveSession();
    };
  } else action.onclick=()=>startGame(g.difficulty);
  if(trials.active())trials.report(screen,won);
  if(race.active())race.report(screen,won);
  if(voyage.active())voyage.report(screen,won);
  campaign.report(screen,won);
  if(frontier.practice?.duel)frontier.comparison(screen,won);
  screen.classList.remove('hidden');
}

// 在绑定选图事件前加入扩展地图，随机地图始终可用。
function setupMapPages() {
  const grid=mapScreen.querySelector('.map-selection-container');
  const bar=document.createElement('nav');
  bar.className='map-pages';
  bar.setAttribute('aria-label','地图分组');
  grid.before(bar);
  const random=document.getElementById('random-map');
  const shortcut=document.createElement('button');
  shortcut.className='random-shortcut';
  shortcut.innerHTML='<i class="fa fa-random"></i> 随机地图';
  shortcut.onclick=()=>random.click();
  bar.append(shortcut);
  for(const id of Object.keys(extraMaps)) {
    const map=mapConfigs[id],card=document.createElement('div');
    card.className='map-card btn-3d';
    card.dataset.map=id;
    card.innerHTML='<i></i><h3>'+map.name+'</h3><p>'+map.description+'</p>';
    grid.append(card);
  }
  const cards=[...grid.querySelectorAll('.map-card')];
  for(const card of cards) {
    const map=mapConfigs[card.dataset.map];
    const badge=document.createElement('span');
    badge.textContent=card===random?'入口与核心可调':map.entries.length+' 入口 · '+map.cores.length+' 核';
    card.querySelector('h3').append(badge);
    card.tabIndex=0;
    card.setAttribute('role','button');
  }
  const buttons=['经典战区','进阶战区','战术战区'].map((title,page)=>{
    const button=document.createElement('button');
    button.textContent=title+'  '+['1–7','8–15','16–19'][page];
    button.onclick=()=>{
      cards.forEach((card,i)=>card.hidden=Math.floor(i/8)!==page);
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      grid.scrollTop=0;
    };
    bar.insertBefore(button,shortcut);
    return button;
  });
  buttons[0].click();
  for(const card of cards)card.addEventListener('keydown',event=>{
    if(!event.repeat&&(event.key==='Enter'||event.key===' ')){event.preventDefault();card.click()}
  });
}

function refreshMissionStats() {
  command.brief();
  const rule=currentChallengeRule();
  const pct=value=>Math.round(value*100)+'%';
  const ratio=value=>Number(value.toFixed(3))+'×';
  for(const btn of difficultyScreen.querySelectorAll('[data-difficulty]')){
    const d=gameData.difficultySettings[btn.dataset.difficulty];
    const stats=[command.initial(Math.floor(d.initialMoney*rule.initial)),ratio(d.monsterHealthMultiplier*rule.health),ratio(d.monsterSpeedMultiplier*rule.speed)];
    btn.querySelectorAll('span').forEach((span,i)=>span.textContent=stats[i]);
    btn.setAttribute('aria-label',getDifficultyName(btn.dataset.difficulty)+'，开局 '+stats[0]+' 金币，怪物血量 '+stats[1]+'，移速 '+stats[2]);
  }
  const info=document.getElementById('challenge-note');
  info.hidden=rule===challengeRules.standard;
  info.setAttribute('aria-live','polite');
  if(rule===challengeRules.climate){
    info.textContent='每 5 波换天气。晴天、降雪、沙暴、雷雨依次循环，暂停可查看双方增减益。';
    return;
  }
  info.textContent=rule===challengeRules.standard?'保留标准收入与伤害，可叠加肉鸽和无尽。':
    '开局 '+pct(rule.initial)+' · 赏金及波间补给 '+pct(rule.reward)+' · 普通敌人对核心伤害 '+pct(rule.coreDamage)+
    (rule.towerDamage===1?'':' · 建筑承伤 '+pct(rule.towerDamage));
}

function changeGameState(state) {
  if(state!=='game'&&campaign.planning)campaign.settle(false);
  if (state!=='game') {
    clearCanvasHover();updateTowerReadout();
    const notice=document.getElementById('session-notice');
    if(notice)notice.hidden=true;
  }
  hideAbilityTip();
  console.log('改变游戏状态到:', state);
  try {
    if (gameData.gameState === 'game' && state !== 'game') {
      if (state === 'victory' || state === 'game-over') clearSession();
      else saveSession();
      document.getElementById('pause-tools').hidden = true;
      document.getElementById('pause-tools').dataset.pauseState='active';
      document.getElementById('battle-intel').open=false;
    }
    if(state==='menu')frontier.leave();
    gameData.gameState = state;
    command.screen(state);
    document.body.classList.toggle('field-playing',state==='game');
    soundManager.playBackgroundMusic();

    menuScreen.classList.add('hidden');
    mapScreen.classList.add('hidden');
    difficultyScreen.classList.add('hidden');
    adminPasswordScreen.classList.add('hidden');
    adminScreen.classList.add('hidden');
    encyclopediaScreen.classList.add('hidden');
    achievementScreen.classList.add('hidden');
    statsScreen.classList.add('hidden');
    const randomMapInputScreen = document.getElementById('random-map-input-screen');
    if (randomMapInputScreen) randomMapInputScreen.classList.add('hidden');
    gameScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    towerInfoScreen.classList.add('hidden');
    settingsScreen.classList.add('hidden');

    const playerSkillsContainer = document.getElementById('player-skills-container');
    if (playerSkillsContainer) {
      playerSkillsContainer.classList.add('hidden');
    }

    if (state !== 'game') {
      if (normalQueues.size || endlessQueues.size) resetWaveQueues();
      bossHealthBar.classList.add('hidden');
    }

    // 显示当前状态的界面
    switch (state) {
      case 'menu':
        menuScreen.classList.remove('hidden');
        break;
      case 'map':
        mapScreen.classList.remove('hidden');
        mapScreen.querySelectorAll('.map-card').forEach(card => {
          const id = card.dataset.map;
          const map = mapConfigs[id];
          if(id===gameData.selectedMap)card.setAttribute('aria-current','true');
          else card.removeAttribute('aria-current');
          card.style.setProperty('--route', map.color);
          const oldPreview=card.querySelector('canvas');
          if (oldPreview) {
            drawPreview(oldPreview,id==='random'?oldPreview.previewMap:map);
            return;
          }
          const canvas = document.createElement('canvas');
          card.querySelector('i').replaceWith(canvas);
          canvas.previewMap=id==='random'?generateRandomMap(50):map;
          drawPreview(canvas,canvas.previewMap);
        });
        break;
      case 'difficulty':
        difficultyScreen.classList.remove('hidden');
        difficultyScreen.scrollTop=0;
        document.getElementById('endless-mode-toggle').setAttribute('aria-pressed',String(gameData.waveSettings.endlessMode));
        const challengeModeSelect=document.getElementById('challenge-mode');
        if(challengeModeSelect)challengeModeSelect.value=gameData.challengeMode||'standard';
        const mission = mapConfigs[gameData.selectedMap];
        drawPreview(document.getElementById('mission-preview'),mission);
        if(mission.rotation)atlas.mark(document.getElementById('mission-preview').getContext('2d'),mission,20,1,true);
        document.getElementById('mission-name').textContent = mission.name;
        document.getElementById('mission-cores').textContent = mission.entries.length+' 入口 · '+mission.cores.length+' 核心'+(mission.rotation?' · 每 '+mission.rotation+' 波换线':'');
        refreshMissionStats();
        break;
      case 'admin-password':
        adminPasswordScreen.classList.remove('hidden');
        adminPasswordInput.value = '';
        break;
      case 'admin':
        adminScreen.classList.remove('hidden');
        updateAdminTables();
        break;
      case 'encyclopedia':
        encyclopediaScreen.classList.remove('hidden');
        break;
      case 'achievements':
        achievementScreen.classList.remove('hidden');
        renderAchievements();
        break;
      case 'stats':
        statsScreen.classList.remove('hidden');
        renderStats();
        break;
      case 'settings':
        settingsScreen.classList.remove('hidden');
        renderSkinSelection();
        break;
      case 'random-map-input':
        const randomMapInputScreen = document.getElementById('random-map-input-screen');
        if (randomMapInputScreen) randomMapInputScreen.classList.remove('hidden');
        break;
      case 'game':
        gameScreen.classList.remove('hidden');
        showNewPlayerGuide();
        if(isMobileVersion){resetMobileView();toggleMobilePanel();syncMobileChoice()}
        resizeCanvas();
        const playerSkillsContainer = document.getElementById('player-skills-container');
        if (playerSkillsContainer) {
          playerSkillsContainer.classList.remove('hidden');
        }
        break;
      case 'game-over':
        checkAchievements();
        saveAchievements();
        showBattleReport(false);

        // 暂停背景音乐
        soundManager.pauseBackgroundMusic();

        // 播放游戏结束音效
        soundManager.playSound('gameOverSound');
        break;
      case 'victory':
        showBattleReport(true);

        // 更新成就
        const noDamage = gameData.currentGameDamageTaken === 0;
        updateAchievementCompletion(noDamage);

        // 暂停背景音乐
        soundManager.pauseBackgroundMusic();

        // 播放胜利音效
        soundManager.playSound('victorySound');

        // 检查是否是无伤通关地狱模式
        if (gameData.difficulty === 'hell' && gameData.coreHealth === gameData.maxCoreHealth) {
          // 管理员模式已禁用
        }
        break;
    }
  } catch (error) {
    console.error('改变游戏状态错误:', error);
  }
}

// 简单的哈希函数
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash;
}

function checkAdminPassword() {
  const valid=isTestVersion&&verifyAdmin(adminPasswordInput.value.trim());
  adminPasswordInput.value='';
  if(!valid)return alert('密码错误！');
  gameData.isAdminMode=true;
  changeGameState('admin');
}

// 更新管理员表格
function filterAdminRows(){
  const query=document.getElementById('admin-filter').value.trim().toLowerCase();
  const rows=adminScreen.querySelectorAll('.admin-content.active tbody tr');
  let count=0;
  for(const row of rows){
    const text=row.textContent+' '+(row.querySelector('input[type=text]')?.value||'');
    row.hidden=!text.toLowerCase().includes(query);
    if(!row.hidden)count++;
  }
  document.getElementById('admin-count').textContent=count?count+' / '+rows.length+' 项':'未找到匹配项';
}

function updateAdminTables() {
  // 清空表格
  towersTableBody.innerHTML = '';
  monstersTableBody.innerHTML = '';
  playerSkillsTableBody.innerHTML = '';
  const skillsTableBody = document.getElementById('skills-table-body');
  if (skillsTableBody) skillsTableBody.innerHTML = '';
  const achievementsTableBody = document.getElementById('achievements-table-body');
  if (achievementsTableBody) achievementsTableBody.innerHTML = '';

  // 更新炮塔表格
  gameData.towerTypes.forEach(tower => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${tower.name}</td>
      <td><input type="number" value="${tower.range}" data-property="range" data-id="${tower.id}"></td>
      <td><input type="number" value="${tower.damage}" data-property="damage" data-id="${tower.id}"></td>
      <td><input type="number" step="0.1" value="${tower.fireRate}" data-property="fireRate" data-id="${tower.id}"></td>
      <td><input type="number" value="${tower.price}" data-property="price" data-id="${tower.id}"></td>
    `;
    towersTableBody.appendChild(row);
  });

  // 更新技能表格
  if (skillsTableBody) {
    gameData.skills.forEach(skill => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${skill.name}</td>
        <td><input type="text" value="${skill.description}" data-property="description" data-id="${skill.id}"></td>
        <td><input type="number" value="${skill.cooldown}" data-property="cooldown" data-id="${skill.id}"></td>
      `;
      skillsTableBody.appendChild(row);
    });
  }

  // 更新玩家技能表格
  if (playerSkillsTableBody) {
    gameData.playerSkills.forEach(skill => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${skill.name}</td>
        <td><input type="text" value="${skill.description}" data-property="description" data-id="${skill.id}"></td>
        <td><input type="number" min="1" max="100" ${skill.id==="ultimate"?"disabled":""} value="${skill.cost}" data-property="cost" data-id="${skill.id}"></td>
        <td><input type="number" value="${skill.upgradeCostBase}" data-property="upgradeCostBase" data-id="${skill.id}"></td>
      `;
      playerSkillsTableBody.appendChild(row);
    });
  }

  // 更新怪物表格
  gameData.monsterTypes.forEach(monster => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${monster.name}</td>
      <td><input type="number" value="${monster.health}" data-property="health" data-id="${monster.id}"></td>
      <td><input type="number" step="0.1" value="${monster.speed}" data-property="speed" data-id="${monster.id}"></td>
      <td><input type="number" value="${monster.coreDamage}" data-property="coreDamage" data-id="${monster.id}"></td>
    `;
    monstersTableBody.appendChild(row);
  });

  // 更新成就表格
  if (achievementsTableBody) {
    for (const achievementId in achievementDefinitions) {
      const achievement = achievementDefinitions[achievementId];
      const isUnlocked = gameData.achievements.unlockedAchievements.includes(achievementId);
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${achievement.icon}</td>
        <td>${achievement.name}</td>
        <td>${achievement.description}</td>
        <td><span class="${isUnlocked ? 'text-green-500' : 'text-red-500'}">${isUnlocked ? '已解锁' : '未解锁'}</span></td>
        <td>
          <button class="achievement-btn ${isUnlocked ? 'lock-btn' : 'unlock-btn'}" data-id="${achievementId}">
            ${isUnlocked ? '锁定' : '解锁'}
          </button>
        </td>
      `;
      achievementsTableBody.appendChild(row);
    }

    // 添加成就按钮事件监听
    document.querySelectorAll('.achievement-btn').forEach(btn => {
      btn.addEventListener('click', toggleAchievement);
    });
  }

  // 添加输入事件监听
  document.querySelectorAll('#towers-table-body input, #monsters-table-body input, #skills-table-body input, #player-skills-table-body input').forEach(input => {
    const cell=input.closest('td');
    const heading=cell.closest('table').tHead.rows[0].cells[cell.cellIndex].textContent;
    input.setAttribute('aria-label',cell.parentNode.cells[0].textContent+' '+heading);
    if(input.type==='number'){
      input.step='any';
      input.min=['fireRate','speed'].includes(input.dataset.property)?'.01':input.dataset.property==='health'||input.dataset.property==='cost'?'1':'0';
    }
    input.addEventListener('change', updateAdminValue);
  });
  filterAdminRows();
}

// 更新管理员设置值
function updateAdminValue(event) {
  const input = event.target;
  const id = input.dataset.id;
  const property = input.dataset.property;
  const value = input.type === 'text' ? input.value : parseFloat(input.value);

  if(input.type==='number' && (!Number.isFinite(value)||!input.validity.valid)){
    input.value=input.defaultValue;
    sessionNotice('请填写有效数值，最小值 '+input.min);
    return;
  }
  input.defaultValue=input.value;
  if (input.closest('#towers-table-body')) {
    const tower = gameData.towerTypes.find(t => t.id === id);
    if (tower) {
      tower[property] = value;
    }
  } else if (input.closest('#monsters-table-body')) {
    const monster = gameData.monsterTypes.find(m => m.id === id);
    if (monster) {
      monster[property] = value;
    }
  } else if (input.closest('#skills-table-body')) {
    const skill = gameData.skills.find(s => s.id === id);
    if (skill) {
      skill[property] = value;
    }
  } else if (input.closest('#player-skills-table-body')) {
    const playerSkill = gameData.playerSkills.find(s => s.id === id);
    if (playerSkill) {
      if (property==='cost') {
        playerSkill.cost = id==='ultimate' ? 100 : Math.max(1,Math.min(100,Math.round(value)||1));
        input.value=playerSkill.cost;
      } else playerSkill[property] = value;
    }
  }
}

// 保存管理员设置
function saveAdminSettings() {
  // 更新图鉴
  updateEncyclopedia();

  sessionNotice('参数已应用 · 刷新页面后恢复默认');
}

// 切换成就状态
function toggleAchievement(event) {
  const achievementId = event.target.dataset.id;
  const index = gameData.achievements.unlockedAchievements.indexOf(achievementId);

  if (index > -1) {
    // 锁定成就
    gameData.achievements.unlockedAchievements.splice(index, 1);
  } else {
    // 解锁成就
    gameData.achievements.unlockedAchievements.push(achievementId);
  }

  saveAchievements();
  updateAdminTables();
}

// 解锁所有成就
function unlockAllAchievements() {
  for (const achievementId in achievementDefinitions) {
    if (!gameData.achievements.unlockedAchievements.includes(achievementId)) {
      gameData.achievements.unlockedAchievements.push(achievementId);
    }
  }
  saveAchievements();
  updateAdminTables();
  alert('所有成就已解锁！');
}

// 锁定所有成就
function lockAllAchievements() {
  gameData.achievements.unlockedAchievements = [];
  saveAchievements();
  updateAdminTables();
  alert('所有成就已锁定！');
}

// 更新图鉴
function updateEncyclopedia() {
  // 清空图鉴
  towersEncyclopedia.innerHTML = '';
  monstersEncyclopedia.innerHTML = '';

  // 每张卡直接打开对应炮塔，关闭后保留列表位置。
  gameData.towerTypes.forEach(tower => {
    const item = document.createElement('button');
    item.className = 'tower-entry';
    item.dataset.tower=tower.id;
    item.setAttribute('aria-haspopup','dialog');
    const branches=frontier.paths({type:tower.id});
    const count=branches.reduce((sum,branch)=>sum+frontier.paths({type:tower.id,branch}).length,0);
    const output=supportTowers.has(tower.id)?supportLabel(tower.id):`伤害 ${tower.damage} · ${tower.fireRate} 秒/发`;
    item.innerHTML = `
      <span class="tower-entry-name"><b>${tower.name}</b><small>${tower.price} 金币</small></span>
      <span>${towerRoles[tower.id]} · ${layerLabel(tower.id)}</span>
      <span class="tower-entry-base">Lv.1　${output} · ${tower.id==='repair'?'全图':tower.range+' 格'}</span>
      <span class="tower-entry-note">${tower.special}</span>
      <span class="tower-entry-open">查看 ${branches.length} 条分支 · ${count} 种专精 <i class="fa fa-chevron-right" aria-hidden="true"></i></span>
    `;
    item.onclick=()=>frontier.show('models',tower.id);
    item.prepend(unitArt.icon('tower',tower.id));
    towersEncyclopedia.appendChild(item);
  });

  // 更新怪物图鉴
  gameData.monsterTypes.forEach(monster => {
    const item = document.createElement('div');
    item.className = 'encyclopedia-item';
    item.innerHTML = `
      <h3>${monster.name}</h3>
      <p><strong>血量:</strong> ${monster.health}</p>
      <p><strong>移动速度:</strong> ${monster.speed} 秒/格</p>
      <p><strong>核心伤害:</strong> ${monster.coreDamage}</p>
      <p><strong>特殊效果:</strong> <span class="special">${monster.special}</span></p>
    `;
    item.prepend(unitArt.icon('enemy',monster.id));
    if(monster.id==='boss'){
      const button=document.createElement('button');button.className='boss-view';button.textContent='查看 '+Object.keys(atlas.forms).length+' 种首领';
      button.onclick=()=>atlas.foePreview('boss','铁壁');item.append(button);
    }else{
      const preview=document.createElement('button');
      preview.className='foe-preview-link';
      preview.setAttribute('aria-label','演示'+monster.name);
      preview.innerHTML='<i class="fa fa-play-circle-o" aria-hidden="true"></i> 查看演示';
      preview.onclick=()=>atlas.foePreview(monster.id);
      item.append(preview);
      item.querySelector('canvas').onclick=()=>preview.click();
    }
    monstersEncyclopedia.appendChild(item);
  });

  // 更新技能图鉴
  const skillsEncyclopedia = document.getElementById('skills-encyclopedia');
  if (skillsEncyclopedia) {
    skillsEncyclopedia.innerHTML = '';
    gameData.skills.forEach(skill => {
      const item = document.createElement('div');
      item.className = 'encyclopedia-item';
      item.innerHTML = `
        <h3>${skill.name}</h3>
        <p><strong>描述:</strong> ${skill.description}</p>
        <p><strong>冷却时间:</strong> ${skill.cooldown} 秒</p>
      `;
      item.prepend(unitArt.icon('tower',skill.id));
      skillsEncyclopedia.appendChild(item);
    });
  }

  // 更新玩家技能图鉴
  const playerSkillsEncyclopedia = document.getElementById('player-skills-encyclopedia');
  if (playerSkillsEncyclopedia) {
    playerSkillsEncyclopedia.innerHTML = '';
    gameData.playerSkills.forEach(skill => {
      const item = document.createElement('div');
      item.className = 'encyclopedia-item';
      item.innerHTML = `
        <h3>${skill.name}</h3>
        <p><strong>描述:</strong> ${playerDescription(skill)}</p>
        <p><strong>花费:</strong> ${skill.cost} 技能点</p>
        <p><strong>释放条件:</strong> 无冷却 · 最高20级</p>
        <p><strong>升级起价:</strong> ${playerUpgradeCost(skill,1)} 金币</p>
      `;
      item.insertAdjacentHTML('afterbegin',playerArt.icon(skill.id));
      playerSkillsEncyclopedia.appendChild(item);
    });
  }
}

// 渲染成就界面
function renderAchievements() {
  const achievementGrid = document.getElementById('achievement-grid');
  const unlockedCount = document.getElementById('unlocked-count');
  const totalKills = document.getElementById('total-kills');
  const completionCount = document.getElementById('completion-count');

  if (!achievementGrid) return;

  achievementGrid.innerHTML = '';

  // 更新统计信息
  const unlockedAchievements = gameData.achievements.unlockedAchievements || [];
  const totalAchievements = Object.keys(achievementDefinitions).length;

  if (unlockedCount) {
    unlockedCount.textContent = `${unlockedAchievements.length}/${totalAchievements}`;
    unlockedCount.closest('.achievement-stats').style.setProperty('--earned',100*unlockedAchievements.length/totalAchievements+'%');
  }

  if (totalKills) {
    totalKills.textContent = gameData.achievements.totalKills || 0;
  }

  if (completionCount) {
    completionCount.textContent = gameData.achievements.completions || 0;
  }

  // 渲染成就列表
  for (const achievementId in achievementDefinitions) {
    const achievement = achievementDefinitions[achievementId];
    const isUnlocked = unlockedAchievements.includes(achievementId);

    const achievementItem = document.createElement('div');
    achievementItem.className = `achievement-item ${isUnlocked ? 'unlocked' : ''}`;
    achievementItem.setAttribute('aria-label',achievement.name+'，'+(isUnlocked?'已解锁':'未解锁')+'，'+achievement.description);
    achievementItem.innerHTML = `
      <div class="achievement-icon">${achievement.icon}</div>
      <div class="achievement-info">
        <div class="achievement-name">${achievement.name}</div>
        <div class="achievement-desc">${achievement.description}</div>
      </div>
    `;

    achievementGrid.appendChild(achievementItem);
  }
}

// 渲染游戏统计
function renderStats() {
  const statsCurrentWave = document.getElementById('stats-current-wave');
  const statsKills = document.getElementById('stats-kills');
  const statsDamage = document.getElementById('stats-damage');
  const statsDPS = document.getElementById('stats-dps');
  const statsMoneySpent = document.getElementById('stats-money-spent');
  const statsTowersBuilt = document.getElementById('stats-towers-built');
  const statsSkillsUsed = document.getElementById('stats-skills-used');
  const statsGameTime = document.getElementById('stats-game-time');
  const statsDamageTaken = document.getElementById('stats-damage-taken');
  const towerStatsGrid = document.getElementById('tower-stats-grid');

  if (!statsCurrentWave) return;

  // 更新当前游戏统计
  statsCurrentWave.textContent = gameData.currentWave;
  statsKills.textContent = gameData.currentGameKills;
  statsDamage.textContent = Math.floor(gameData.gameStats.totalDamage);
  statsMoneySpent.textContent = gameData.gameStats.moneySpent;
  statsTowersBuilt.textContent = gameData.gameStats.towersBuilt;
  statsSkillsUsed.textContent = gameData.gameStats.skillsUsed;
  statsDamageTaken.textContent = Math.floor(gameData.currentGameDamageTaken);

  // 计算游戏时间
  if (gameData.gameStats.startTime > 0) {
    const gameTime = Date.now() - gameData.gameStats.startTime;
    const minutes = Math.floor(gameTime / 60000);
    const seconds = Math.floor((gameTime % 60000) / 1000);
    statsGameTime.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;

    // 计算DPS
    const gameTimeInSeconds = gameTime / 1000;
    const dps = gameTimeInSeconds > 0 ? gameData.gameStats.totalDamage / gameTimeInSeconds : 0;
    statsDPS.textContent = dps.toFixed(1);
  } else {
    statsGameTime.textContent = '0:00';
    statsDPS.textContent = '0.0';
  }

  // 渲染炮塔统计
  if (towerStatsGrid) {
    towerStatsGrid.innerHTML = '';

    for (const towerType in gameData.gameStats.towerDamage) {
      const towerInfo = gameData.towerTypes.find(t => t.id === towerType);
      if (!towerInfo) continue;

      const towerStatItem = document.createElement('div');
      towerStatItem.className = 'tower-stat-item';
      towerStatItem.innerHTML = `
        <div class="tower-stat-name">${towerInfo.name}</div>
        <div class="tower-stat-details">
          <span>伤害: ${Math.floor(gameData.gameStats.towerDamage[towerType])}</span>
        </div>
      `;

      towerStatsGrid.appendChild(towerStatItem);
    }
  }
}

// 渲染玩家技能栏
// 技能伤害按普通兵的血量增量成长，不按 Boss 本身的血量放大。
const playerDamageTable = {
  sky:[1500,.45], earth:[600,.18], wind:[400,.10], life:[1000,.8], ultimate:[4000,1.35]
};
function playerDamage(skill) {
  const [base,ratio]=playerDamageTable[skill.id];
  const n=skill.level-1;
  let extra=0;
  if (gameData.currentWave>20) {
    const soldier=gameData.monsterTypes.find(m=>m.id==='normal');
    const difficulty=gameData.difficultySettings[gameData.difficulty];
    const hp=wave=>monsterStats(soldier,wave,difficulty).health;
    extra=Math.max(0,hp(gameData.currentWave)-hp(20));
  }
  return Math.round((base+ratio*extra)*(1+.22*n+.008*n*n));
}

function playerUpgradeCost(skill, level=skill.level) {
  const n=level-1;
  const factor={wind:.32,water:.4,earth:.48,sky:.56,ice:.64,life:.72,force:.8,ultimate:1};
  return Math.max(1,Math.round(skill.upgradeCostBase*factor[skill.id]*(1+.35*n+.08*n*n)));
}

// 选点预览、技能说明与实际命中判定共用半径，升级时同步变化。
function playerTargetRadius(skill) {
  switch(skill.id){
    case 'sky':return 1.5;
    case 'ice':return 4+skill.level-1;
    case 'wind':
    case 'earth':return 6+skill.level-1;
    default:return 0;
  }
}

function playerDescription(skill) {
  const n=skill.level-1, boost=1+n*.25;
  const hit=playerDamageTable[skill.id] ? playerDamage(skill) : 0;
  switch (skill.id) {
    case 'force': return '所有炮塔伤害提升'+Math.round(100*boost)+'%，持续10秒';
    case 'sky': return '选择3个落点，每次对周围'+playerTargetRadius(skill)+'格造成'+hit+'点伤害';
    case 'earth': return '对周围'+playerTargetRadius(skill)+'格造成'+hit+'点伤害，击退非Boss目标'+(6+n)+'格';
    case 'water': return '恢复核心'+Math.round(40*boost)+'点生命，提供'+Math.round(20*boost)+'点护盾';
    case 'wind': return '牵引'+playerTargetRadius(skill)+'格内的怪物，造成'+hit+'点伤害';
    case 'ice': return '冻结'+playerTargetRadius(skill)+'格内的怪物'+(4+n)+'秒，期间无法移动和攻击';
    case 'life': return '依次对'+(6+n)+'个目标各造成'+hit+'点真实伤害';
    case 'ultimate': return '波浪横扫全场，每个目标只受一次'+hit+'点伤害，核心获得'+(50*boost)+'点护盾';
  }
}

// 说明独立于滚动面板，打开时不挤动按钮，也不截断在侧栏边缘。
let activeAbility=null;
function hideAbilityTip() {
  if (!activeAbility) return;
  activeAbility.removeAttribute('aria-describedby');
  activeAbility=null;
  document.getElementById('ability-tip').hidden=true;
}
function showAbilityTip(card,skill,player) {
  hideAbilityTip();
  let tip=document.getElementById('ability-tip');
  if (!tip) {
    tip=document.createElement('div');
    tip.id='ability-tip';
    tip.role='tooltip';
    document.body.append(tip);
    document.addEventListener('scroll',hideAbilityTip,true);
    window.addEventListener('resize',hideAbilityTip);
    document.addEventListener('pointerdown',e=>{
      if (!activeAbility?.querySelector('header').contains(e.target)) hideAbilityTip();
    },true);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')hideAbilityTip()},true);
  }
  activeAbility=card;
  card.setAttribute('aria-describedby',tip.id);
  tip.hidden=false;
  tip.textContent=player ? playerDescription(skill) :
    (gameData.towerTypes.find(t=>t.id===skill.id)?.name||'建筑')+' · '+skill.description;
  if (player && playerDamageTable[skill.id] && skill.level<playerLevelCap) {
    const line=document.createElement('small');
    line.textContent='下一级伤害 '+playerDamage({...skill,level:skill.level+1}).toLocaleString()+' · 无尽随波次成长';
    tip.append(line);
  }
  const rect=card.getBoundingClientRect();
  const x=rect.right+tip.offsetWidth+10<innerWidth ? rect.right+8 :
    rect.left>tip.offsetWidth+10 ? rect.left-tip.offsetWidth-8 : rect.left;
  const y=x===rect.left ? (rect.top>tip.offsetHeight+8 ? rect.top-tip.offsetHeight-6 : rect.bottom+6) : rect.top;
  tip.style.left=Math.max(6,Math.min(x,innerWidth-tip.offsetWidth-6))+'px';
  tip.style.top=Math.max(6,Math.min(y,innerHeight-tip.offsetHeight-6))+'px';
}

function skillCard(el,skill,cooldown,upgradeCost,key) {
  const player = key===undefined;
  const remaining = Math.ceil((player ? gameData.playerSkillCooldowns : gameData.skillCooldowns)[skill.id] || 0);
  const max = skill.level >= (player ? playerLevelCap : 5);
  el.classList.add('ability');
  el.innerHTML = `
    <header><h3>${skill.name}</h3>${key && !isMobileVersion ? '<kbd>'+key.toUpperCase()+'</kbd>' : ''}
      <span class="skill-level">Lv.${skill.level}</span></header>
    <p class="skill-cooldown-info">${player ? skill.cost+' 技能点' : '冷却 '+(+cooldown.toFixed(1))+' 秒'}</p>
    <footer><p class="skill-upgrade-cost">${max?'已满级':'升级 '+upgradeCost+' 金币'}</p>
    <button class="skill-upgrade-button" data-skill-id="${skill.id}" aria-label="升级${skill.name}" ${max?'disabled':''}>${max?'✓':'+'}</button></footer>
    <button class="${player?'skill-use-button':'skill-activate-button'}" data-skill-id="${skill.id}" ${remaining>0?'disabled':''}>${remaining>0?'冷却中 ('+remaining+'s)':player?'使用技能':'激活技能'}</button>`;
  const header = el.querySelector('header');
  if (player) {
    el.style.setProperty('--skill-tone',playerArt.tones[skill.id]);
    header.insertAdjacentHTML('afterbegin',playerArt.icon(skill.id));
    header.append(el.querySelector('.skill-cooldown-info'));
  } else {
    header.prepend(battleUI.skillIcon(skill.id));
    header.append(el.querySelector('.skill-cooldown-info'));
  }
  const show=()=>showAbilityTip(el,skill,player);
  header.tabIndex=0;
  header.setAttribute('role','button');
  header.setAttribute('aria-label',skill.name+'，查看技能说明');
  header.addEventListener('click',()=>activeAbility===el ? hideAbilityTip() : show());
  header.addEventListener('keydown',e=>{
    if (e.key==='Enter'||e.key===' ') { e.preventDefault(); header.click(); }
  });
  header.addEventListener('blur',hideAbilityTip);
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show()});
  el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse' && activeAbility===el)hideAbilityTip()});
}

// 技能点按游戏时间回复，使用整数显示，保留不足一点的进度。
const regenPrices = [1200,3000,6000,10000,16000,24000];
const skillCapacity = 100;
function recoveryRate(level=gameData.regenLevel) {
  return (10+15*level)/100;
}
function availablePoints() { return Math.floor(gameData.skillPoints+1e-8); }

function recoverPoints(dt) {
  if (gameData.skillPoints >= skillCapacity) return;
  const previous = availablePoints();
  gameData.skillPoints = Math.min(skillCapacity,gameData.skillPoints+dt*recoveryRate());
  if (availablePoints() !== previous) refreshEnergy();
}

function upgradeRecovery() {
  const price = regenPrices[gameData.regenLevel];
  if (!price) return;
  if (gameData.money < price) return showInsufficientFunds(price);
  gameData.money -= price;
  gameData.gameStats.moneySpent += price;
  gameData.regenLevel++;
  updateMoneyDisplay();
  refreshEnergy();
}

function refreshEnergy() {
  const points = availablePoints();
  const button = document.getElementById(isMobileVersion?'mobile-player-skill-btn':'player-skills-toggle');
  button.style.setProperty('--charge',points+'%');
  button.querySelector('.points-counter').textContent = points+'/100';
  const panel = document.getElementById('point-panel');
  panel.querySelector('progress').value = points;
  panel.querySelector('strong').textContent = '技能点 '+points+' / 100';
  panel.querySelector('small').textContent = '每秒 +'+recoveryRate()+' 点';
  const upgrade = panel.querySelector('button');
  const cost = regenPrices[gameData.regenLevel];
  upgrade.disabled = !cost;
  upgrade.textContent = cost ? '回能升至 '+recoveryRate(gameData.regenLevel+1)+'/秒 · '+cost+' 金币' : '回能已满级';
  updateSkillCooldownDisplay();
}

function renderSkillSelection() {
  const playerSkills = document.getElementById('player-skills');
  if (!playerSkills) {
    console.log('玩家技能栏元素未找到');
    return;
  }

  console.log('开始渲染玩家技能栏');
  playerSkills.innerHTML = '<section id="point-panel"><div><strong></strong><small></small></div><progress max="100" aria-label="技能点"></progress><button id="upgrade-regen"></button></section>';
  document.getElementById('upgrade-regen').onclick=upgradeRecovery;
  const toggle=document.getElementById(isMobileVersion?'mobile-player-skill-btn':'player-skills-toggle');
  if (!toggle.querySelector('.points-counter')) {
    toggle.insertAdjacentHTML('beforeend','<span class="points-counter"></span>');
  }

  gameData.playerSkills.forEach(skill => {
    const currentCooldown = gameData.playerSkillCooldowns[skill.id] || 0;
    const isOnCooldown = currentCooldown > 0;
    const cooldownRemaining = Math.max(0, Math.ceil(currentCooldown));
    const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    const upgradeCost = playerUpgradeCost(skill);


    const skillDiv = document.createElement('div');
    skillDiv.className = 'player-skill-option';
    skillDiv.id = `skill-${skill.id}`;
    skillCard(skillDiv,skill,currentCooldownTime,upgradeCost);
    playerSkills.appendChild(skillDiv);
  });

  console.log('技能栏HTML已生成，开始绑定事件');

  const useButtons = playerSkills.querySelectorAll('.skill-use-button');
  console.log('找到使用技能按钮数量:', useButtons.length);
  useButtons.forEach(button => {
    console.log('绑定使用技能按钮事件，技能ID:', button.getAttribute('data-skill-id'));
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const skillId = button.getAttribute('data-skill-id');
      console.log('使用技能按钮被点击，技能ID:', skillId);
      usePlayerSkill(skillId);
    });
  });

  const upgradeButtons = playerSkills.querySelectorAll('.skill-upgrade-button');
  console.log('找到升级技能按钮数量:', upgradeButtons.length);
  upgradeButtons.forEach(button => {
    console.log('绑定升级技能按钮事件，技能ID:', button.getAttribute('data-skill-id'));
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const skillId = button.getAttribute('data-skill-id');
      console.log('升级技能按钮被点击，技能ID:', skillId);
      upgradePlayerSkill(skillId);
    });
  });

  refreshEnergy();
}

// 同一时间只保留一条提示，连续点击时更新差额和消失时间。
let fundsTimer;
function showInsufficientFunds(cost) {
  let notice = document.getElementById('funds-notice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'funds-notice';
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-atomic', 'true');
    notice.innerHTML = `<svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="20" r="14" fill="#a85c13"/>
      <circle cx="18" cy="17" r="14" fill="#ffbf37" stroke="#ffe599" stroke-width="2"/>
      <circle cx="18" cy="17" r="10" fill="#e69216" stroke="#fff1a5"/>
      <path d="M18 9 24 17 18 25 12 17Z" fill="#fff2b2"/>
    </svg><div><strong>金币不足</strong><div class="funds-detail"></div></div>`;
    document.body.appendChild(notice);
  }
  const gap = Math.ceil(cost - gameData.money);
  notice.querySelector('.funds-detail').textContent = '还差 ' + gap.toLocaleString('zh-CN') + ' 金币';
  notice.classList.toggle('over-dialog', !towerInfoScreen.classList.contains('hidden'));
  notice.classList.add('visible');
  clearTimeout(fundsTimer);
  fundsTimer = setTimeout(() => notice.classList.remove('visible'), 2000);
}

// 使用玩家技能
function usePlayerSkill(skillId) {
  const skill = gameData.playerSkills.find(s => s.id === skillId);
  if (!skill) return;

  const currentCooldown = gameData.playerSkillCooldowns[skillId] || 0;
  if (currentCooldown > 0) {
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '技能冷却中！', '#EF4444', 2);
    return;
  }

  if (['sky','earth','ice','wind'].includes(skillId) && selectingTarget()) {
    sessionNotice(isMobileVersion?'请先完成本次选点或点取消':'请先完成本次选点或右键取消');
    return;
  }
  if (availablePoints() < skill.cost) {
    sessionNotice('还差 '+(skill.cost-availablePoints())+' 点技能点');
    return;
  }
  gameData.skillPoints = Math.max(0,gameData.skillPoints-skill.cost);
  voyage.replenish();

  executePlayerSkill(skill);
  refreshEnergy();
  if (['sky','wind','earth','ice'].includes(skillId)) {
    clearBuildChoice();
    if (isMobileVersion) toggleMobilePanel();
    else document.getElementById('player-skills').classList.add('hidden');
  }
}

// 升级玩家技能
function upgradePlayerSkill(skillId) {
  const skill = gameData.playerSkills.find(s => s.id === skillId);
  if (!skill || skill.level>=playerLevelCap) return;

  const upgradeCost = playerUpgradeCost(skill);
  if (gameData.money < upgradeCost) {
    showInsufficientFunds(upgradeCost);
    return;
  }

  gameData.money -= upgradeCost;
  gameData.gameStats.moneySpent += upgradeCost;
  updateMoneyDisplay();

  skill.level++;

  showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${skill.name} 升级到 Lv.${skill.level}！`, '#10B981', 2);

  updateSkillUpgradeCostDisplay();
}

// 更新技能冷却
function updateSkillCooldowns() {
  let hasChanged = false;
  for (const skillId in gameData.playerSkillCooldowns) {
    const oldCooldown = gameData.playerSkillCooldowns[skillId];
    gameData.playerSkillCooldowns[skillId] -= gameData.effectiveDeltaTime;
    if (gameData.playerSkillCooldowns[skillId] <= 0) {
      delete gameData.playerSkillCooldowns[skillId];
      hasChanged = true;
    } else {
      const newCooldown = Math.ceil(gameData.playerSkillCooldowns[skillId]);
      if (Math.ceil(oldCooldown) !== newCooldown) {
        hasChanged = true;
      }
    }
  }
  // 只在冷却状态改变时重新渲染
  if (hasChanged) {
    updateSkillCooldownDisplay();
  }
}

// 更新技能冷却显示（不重新生成整个DOM）
function updateSkillCooldownDisplay() {
  const playerSkills = document.getElementById('player-skills');
  if (!playerSkills) return;

  gameData.playerSkills.forEach(skill => {
    const currentCooldown = gameData.playerSkillCooldowns[skill.id] || 0;
    const isOnCooldown = currentCooldown > 0;
    const cooldownRemaining = Math.max(0, Math.ceil(currentCooldown));

    const skillDiv = document.getElementById(`skill-${skill.id}`);
    if (skillDiv) {
      const useButton = skillDiv.querySelector('.skill-use-button');
      if (useButton) {
        const currentText = useButton.textContent;
        const missing = skill.cost-availablePoints();
        const newText = isOnCooldown ? '冷却中 ('+cooldownRemaining+'s)' :
          missing>0 ? '还差 '+missing+' 点' : '使用技能';
        if (currentText !== newText) useButton.textContent = newText;
        useButton.disabled = isOnCooldown || missing>0;
      }
    }
  });
}

// 更新技能升级成本显示（不重新生成整个DOM）
function updateSkillUpgradeCostDisplay() {
  const playerSkills = document.getElementById('player-skills');
  if (!playerSkills) return;

  gameData.playerSkills.forEach(skill => {
    const upgradeCost = playerUpgradeCost(skill);
    const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);

    const skillDiv = document.getElementById(`skill-${skill.id}`);
    if (skillDiv) {
      const levelSpan = skillDiv.querySelector('.skill-level');
      if (levelSpan) {
        levelSpan.textContent = `Lv.${skill.level}`;
      }

      const paragraphs = skillDiv.querySelectorAll('p');
      if (paragraphs.length >= 2) {
        paragraphs[0].textContent=skill.cost+' 技能点';
        const full=skill.level>=playerLevelCap;
        paragraphs[1].textContent=full?'已满级':'升级 '+upgradeCost+' 金币';
        const button=skillDiv.querySelector('.skill-upgrade-button');
        button.disabled=full;
        button.textContent=full?'✓':'+';
      }
      if (activeAbility===skillDiv) showAbilityTip(skillDiv,skill,true);
    }
  });
}

// 开始游戏
// 肉鸽强化只保留到本局结束。局内持续效果有上限，补给卡始终可用。
const contracts=[
  {id:'power',name:'增压弹仓',icon:'bolt',text:'炮塔攻击伤害 +12%',max:6},
  {id:'scope',name:'前线雷达',icon:'crosshairs',text:'炮塔射程 +0.5 格',max:4},
  {id:'armor',name:'复合装甲',icon:'shield',text:'建筑受到的伤害 −12%',max:4},
  {id:'bounty',name:'悬赏令',icon:'money',text:'击杀赏金 +15%',max:5},
  {id:'overdrive',name:'超载协议',icon:'fire',text:'炮塔攻击伤害 +28%',risk:'新怪物生命 +14%',max:5},
  {id:'rush',name:'极速悬赏',icon:'forward',text:'击杀赏金 +35%',risk:'新怪物移速 +10%',max:4},
  {id:'focus',name:'远距聚焦',icon:'bullseye',text:'炮塔射程 +1 格',risk:'建筑受到的伤害 +20%',max:3},
  {id:'overclock',name:'脉冲超频',icon:'tachometer',text:'炮塔攻速 +6%',max:5},
  {id:'salvage',name:'战场回收',icon:'recycle',text:'立即获得 450 金币，并恢复 8 点核心生命'},
  {id:'supply',name:'战地补给',icon:'medkit',text:'立即恢复 20 点生命和 40 点护盾'},
  {id:'charge',name:'能量补给',icon:'battery-full',text:'立即补满技能点，获得 20 点护盾'},
  {id:'credit',name:'紧急融资',icon:'bank',text:'立即获得金币'},
  {id:'loan',name:'战争债券',icon:'balance-scale',text:'立即获得双倍补给金币',risk:'扣除 20 点生命，最低保留 1 点'}
];
function contractRank(id) { return gameData.rogue?.ranks[id] || 0 }
function setupRogue() {
  const toggle=document.getElementById('rogue-toggle');
  toggle.onclick=()=>{
    const enabled=toggle.getAttribute('aria-pressed')!=='true';
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.textContent=enabled?'已启用':'已禁用';
  };
  document.body.insertAdjacentHTML('beforeend','<dialog id="rogue-draft" aria-labelledby="draft-title"></dialog>');
  const dialog=document.getElementById('rogue-draft');
  dialog.oncancel=e=>e.preventDefault();
  dialog.onkeydown=e=>e.stopPropagation();
}
// 支线占用现有选卡位，任务和待选奖励都随本局存档保存。
const expeditionCards={
  escort:{name:'护送补给队',icon:'truck',goal:20,text:'立即获得 25 护盾。击杀 20 名新入场的主力，期间核心不能失血。',hint:'解锁支援塔或应急补给'},
  trial:{name:'前线试射',icon:'crosshairs',goal:40,text:'任务期间炮塔伤害 +18%。击杀 40 名新入场的主力。',risk:'新波次非首领移速 +12%',hint:'解锁火力塔或武器充能'},
  outpost:{name:'移动哨站',icon:'signal',tower:'beacon',text:'获得一次免费建造速率信标的机会'},
  rescue:{name:'医疗车队',icon:'ambulance',text:'恢复 35 点核心生命、80 点护盾并补满技能点'},
  prototype:{name:'试制炮台',icon:'rocket',tower:'hunter',text:'获得一次免费建造追猎炮的机会'},
  recharge:{name:'战术再装填',icon:'refresh',text:'立即清空所有建筑技能冷却，补满技能点并获得 30 护盾'}
};
function expeditionStatus(){
  const task=gameData.rogue?.task;
  if(!task)return '';
  const card=expeditionCards[task.id];
  return card.name+' · 主力击杀 '+task.count+'/'+card.goal+' · '+(task.failed?'核心失血，任务失败':'第 '+task.due+' 波后结算');
}
function resolveExpedition(id){
  const g=gameData,run=g.rogue,card=expeditionCards[id];
  run.task=null;
  if(!card)return;
  if(card.goal){
    run.task={id,due:g.currentWave+5,count:0,failed:false};
    if(id==='escort')addCoreShield(25);
  }else if(card.tower){
    g.vouchers.push({type:recruitment.allowed(card.tower)?card.tower:g.draft.ids[0],level:giftLevel(g.currentWave)});
    g.vouchers.sort((a,b)=>b.level-a.level);
    updateVoucherLabels();
  }else{
    if(id==='rescue')g.coreHealth=Math.min(100,g.coreHealth+35);
    if(id==='recharge'){g.skillCooldowns={};updateSkillSelection()}
    addCoreShield(id==='rescue'?80:30);
    g.skillPoints=skillCapacity;
  }
}
function offerContracts() {
  const g=gameData,run=g.rogue;
  if(!run || !g.currentWave || g.currentWave%5 || run.last===g.currentWave)return false;
  if(run.offer)return true;
  const pool=contracts.filter(c=>!c.max||contractRank(c.id)<c.max);
  const pick=list=>list[Math.floor(Math.random()*list.length)];
  const upgrades=pool.filter(c=>!c.risk && c.max);
  const safe=pick(upgrades.length?upgrades:pool.filter(c=>!c.risk));
  const risk=pick(pool.filter(c=>c.risk));
  const third=pick(pool.filter(c=>c!==safe&&c!==risk));
  run.offer=[safe.id,risk.id,third.id];
  const task=run.task;
  if(task){
    if(!task.failed && task.count>=expeditionCards[task.id].goal){
      run.offer=task.id==='escort'?[safe.id,'outpost','rescue']:[safe.id,'prototype','recharge'];
    }
  }else if(g.currentWave%15===10)run.offer=[safe.id,'escort','trial'];
  run.wasPaused=g.isPaused;
  if(operations.autoBattle())return autoChooseContract();
  if(!g.isPaused){g.isPaused=true;syncPauseTools()}
  saveSession();
  showContracts();
  return true;
}
function commitContract(id,run,offer){
  const g=gameData,card=expeditionCards[id]||contracts.find(c=>c.id===id);
  if(!run||run.offer!==offer||g.rogue!==run||!card)return false;
  const dialog=document.getElementById('rogue-draft'),cash=Math.min(5000,300+g.currentWave*25);
  run.offer=null;run.last=g.currentWave;resolveExpedition(id);soundManager.playSound('towerUpgradeSound');
  if(card.max)run.ranks[id]=contractRank(id)+1;
  if(id==='credit')earnGold(cash);
  if(id==='loan'){earnGold(2*cash);g.coreHealth=Math.max(1,g.coreHealth-20)}
  if(id==='salvage'){earnGold(450);g.coreHealth=Math.min(100,g.coreHealth+8)}
  if(id==='supply'){g.coreHealth=Math.min(100,g.coreHealth+20);addCoreShield(40)}
  if(id==='charge'){g.skillPoints=skillCapacity;addCoreShield(20)}
  if(dialog?.open)dialog.close();g.isPaused=run.wasPaused;
  if(!g.isPaused)syncPauseTools();pauseBtn.textContent=g.isPaused?'继续':'暂停';g.lastTime=0;startWave();saveSession();
  if(operations.autoBattle())sessionNotice('自动肉鸽选择 · '+card.name);
  return true;
}
function autoChooseContract(){
  const run=gameData.rogue;if(!run?.offer)return false;
  const offer=run.offer,id=offer[Math.floor(Math.random()*offer.length)];
  return commitContract(id,run,offer);
}
function showContracts() {
  const g=gameData,run=g.rogue;
  if(!run?.offer)return;
  const dialog=document.getElementById('rogue-draft');
  const cash=Math.min(5000,300+g.currentWave*25);
  const owned=contracts.filter(c=>c.max && contractRank(c.id)).map(c=>c.name+' ×'+contractRank(c.id));
  dialog.innerHTML='<div class="draft-kicker">肉鸽模式　 /　 第 '+(g.currentWave+1)+' 波前</div>'+
    '<h2 id="draft-title">选择一项强化</h2><p>战斗已暂停，选择后进入下一波。持续强化在本局内叠加。</p>'+
    '<div class="draft-cards"></div><footer>已有强化　'+(owned.join('　·　')||'暂无')+'</footer>';
  const offer=run.offer;
  const task=run.task;
  if(task || offer.includes('escort')){
    const success=task && !task.failed && task.count>=expeditionCards[task.id].goal;
    dialog.querySelector('h2').textContent=task?expeditionCards[task.id].name+(success?' · 完成':' · 未完成'):'前线委托';
    dialog.querySelector('p').textContent=task?
      '主力击杀 '+task.count+' / '+expeditionCards[task.id].goal+(task.failed?' · 核心失血':'')+(success?'。选择一项奖励或常规强化。':'。本轮仍可正常选卡。'):
      '可直接拿强化，或接受一项任务。第 '+(g.currentWave+5)+' 波后结算，仅统计接取后新波次的初始敌人。';
  }
  for(const id of offer) {
    const special=expeditionCards[id];
    const card=special || contracts.find(c=>c.id===id);
    const button=document.createElement('button');
    button.dataset.contract=id;
    button.className=card.risk?'hazard':card.max?'boost':'supply';
    const text=id==='credit' || id==='loan'?'立即获得 '+cash*(id==='loan'?2:1)+' 金币':card.text;
    button.innerHTML='<span><i class="fa fa-'+card.icon+'"></i>'+(card.risk?'风险契约':card.max?'持续强化':'即时补给')+'</span>'+
      '<strong>'+card.name+'</strong><b>'+text+'</b>'+(card.risk?'<em>'+card.risk+'</em>':'')+
      '<small>'+(card.max?'选择后 '+(contractRank(id)+1)+' / '+card.max+' 层':'立即生效')+'　→</small>';
    if(special){
      if(card.tower&&!recruitment.allowed(card.tower))button.querySelector('b').textContent='获得一次免费建造'+g.towerTypes.find(t=>t.id===g.draft.ids[0]).name+'的机会';
      button.querySelector('span').lastChild.textContent=card.goal?'支线任务':'任务奖励';
      button.querySelector('small').textContent=card.hint || (card.tower?'免费建造 · Lv.'+giftLevel(g.currentWave):'立即领取')+' →';
    }
    button.onclick=()=>{
      commitContract(id,run,offer);
    };
    dialog.querySelector('.draft-cards').append(button);
  }
  if(!dialog.open)dialog.showModal();
}

function showNewPlayerGuide(){
  const key='td.guide.'+document.documentElement.dataset.device;
  let guide=document.getElementById('new-player-guide');
  if(!guide){
    guide=document.createElement('details');
    guide.id='new-player-guide';
    guide.setAttribute('name','pause-sections');
    guide.innerHTML='<summary>新手引导</summary><article></article><footer><button>上一步</button><span></span><button>下一步</button></footer>';
    document.getElementById('pause-tools').append(guide);
    const steps=[
      ['放置建筑',isMobileVersion?'点「建筑」选择炮塔，再点道路旁的空地。长按查看范围，双指缩放或拖动，点「全图」复位。快捷栏可收藏常用塔。':'在右栏选择炮塔，再点道路旁的空地。右键取消，悬停两秒查看射程和增益。'],
      ['建筑技能','建塔后在建筑技能栏点按释放，或开启自动。信标加快射速，棱镜提高伤害，穹顶保护邻塔。同种光环只取最强。'],
      ['无人机与幽灵','用防空炮守核心，火箭炮也能对空。幽灵隐身期间无法锁定，在后半段补塔拦截现身的敌人。'],
      ['护盾与援军','用电磁炮破盾拆甲，激光炮阻断治疗，泰坦炮收割残血。把穹顶建在易遭爆破的前排后方。'],
      ['保护建筑','寒冰法师会冻结建筑数秒，高等级建筑更快恢复。优先击杀爆破兵，防空炮能拦截首领火箭。暂停时展开战场情报，查看敌人还要走多少格。']
    ];
    let i=0;
    const [prev,next]=guide.querySelectorAll('button');
    function render(){
      guide.querySelector('article').innerHTML='<b>'+steps[i][0]+'</b><p>'+steps[i][1]+'</p>';
      guide.querySelector('span').textContent=(i+1)+' / '+steps.length;
      prev.disabled=i===0;
      next.textContent=i===steps.length-1?'完成':'下一步';
    }
    prev.onclick=()=>{if(i>0)i--;render()};
    next.onclick=()=>{if(++i===steps.length){guide.open=false;i=0}render()};
    guide.ontoggle=()=>{if(guide.open)guide.scrollIntoView({block:'nearest'})};
    render();
  }
  try{
    if(gameData.currentWave<=1 && !localStorage.getItem(key)){
      sessionNotice(isMobileVersion?'点建筑选塔，再点空地 · 暂停查看引导':'选塔后点击空地 · 暂停查看新手引导','intro');
      localStorage.setItem(key,'done');
    }
  }catch{}
}

function startGame(difficulty) {
  // 重置游戏数据
  hideAbilityTip();
  operations.leave();resetGame();

  gameData.rogue=document.getElementById('rogue-toggle')?.getAttribute('aria-pressed')==='true'
    ? {last:0,ranks:{},offer:null} : null;
  gameData.difficulty = difficulty;
  frontier.start();
  recruitment.reset();campaign.reset();
  atlas.start();
  operations.start();

  // 设置初始金钱
  gameData.money = frontier.practice?.gold ?? command.initial(Math.floor(gameData.difficultySettings[difficulty].initialMoney * currentChallengeRule().initial),operations.mode());

  // 更新显示
  updateGameInfo();

  // 生成炮塔选择界面
  generateTowerSelection();

  // 生成技能选择界面
  generateSkillSelection();

  // 渲染玩家技能栏
  renderSkillSelection();

  // 改变游戏状态
  changeGameState('game');

  operations.openings();
  normalSpeed();
  startWave();
  if(operations.mode()==='rescue'){if(!gameData.isPaused)pauseBtn.click();sessionNotice('残局大师 · 检查受损防线后继续')}
  if(gameData.draft){if(operations.autoBattle())recruitment.autoChoose();else{pauseBtn.click();recruitment.show()}}
  if(frontier.practice){
    if(!gameData.isPaused)pauseBtn.click();
    sessionNotice(frontier.practice.duel?"开战前拆塔全额返还 · 对照不存档":race.active()?"竞速防线 · 解除暂停开始计时，可提前开波":frontier.practice.gauntlet?"首领远征 · 暂停查看首领与护卫，清场后手动开波":trials.active()?"试炼开始 · 暂停时查看目标与敌情":"沙盒演练 · 不保存进度");
  }
  saveSession();
}

// 重置游戏
function resetGame() {
  resetWaveQueues();
  comboDirty=true;
  pauseStarted = 0;
  document.getElementById('pause-tools').dataset.pauseState='active';
  document.getElementById('pause-tools').hidden=true;
  pauseBtn.setAttribute('aria-pressed','false');
  gameData.pendingActions = [];
  gameData.shieldMonsters = [];
  gameData.playerSkillCooldowns = {};
  gameData.desktopRules=1;
  for (const skill of gameData.skills) skill.auto=false;
  for (const skill of [...gameData.skills,...gameData.playerSkills]) skill.level=1;
  gameData.isHowitzerTargeting=gameData.isSkySkillActive=gameData.isIceSkillActive=false;
  gameData.isWindSkillActive=gameData.isEarthSkillActive=false;
  gameData.skySkillSelections=0;
  gameData.selectedHowitzer=gameData.selectedTargetCell=gameData.selectedTowerForInfo=gameData.selectedTower=null;
  if (!isMobileVersion) document.getElementById('player-skills').classList.add('hidden');
  document.querySelectorAll('.mobile-panel').forEach(el=>el.classList.add('hidden'));
  gameData.skillPoints = skillCapacity;
  gameData.regenLevel = 0;
  if (gameData.isPaused) {
    gameData.isPaused = false;
    pauseBtn.textContent = "暂停";
    pauseBtn.classList.replace("bg-green-600", "bg-blue-600");
    pauseBtn.classList.replace("hover:bg-green-500", "hover:bg-blue-500");
  }
  // 重置游戏数据
  gameData.currentWave = 0;
  gameData.repairTime = 0;
  gameData.repairHistory = [];
  gameData.skillClock = 0;
  gameData.forceUntil = 0;
  gameData.forceMultiplier = 1;
  gameData.pendingWaveGold = 0;
  gameData.coreHealth = 100;
  gameData.coreShield = 0;
  gameData.isGameOver = false;
  gameData.isVictory = false;
  gameData.isWaveActive = false;
  gameData.waveStartTime = 0;
  gameData.currentBoss = null;

  // 重置技能冷却时间
  gameData.skillCooldowns = {};

  // 重置连杀系统
  gameData.killStreak = 0;
  gameData.killStreakTimer = 0;
  gameData.killStreakReward = 0;

  // 重置当前游戏成就追踪
  gameData.currentGameKills = 0;
  gameData.currentGameDamageTaken = 0;

  // 重置游戏统计
  gameData.gameStats.startTime = Date.now();
  gameData.gameStats.totalDamage = 0;
  gameData.gameStats.moneySpent = 0;
  gameData.gameStats.towersBuilt = 0;
  gameData.gameStats.skillsUsed = 0;
  gameData.gameStats.towerDamage = {};
  delete gameData.gameStats.lastFall;
  delete gameData.gameStats.armorAlertAt;
  delete gameData.gameStats.field;
  delete gameData.gameStats.progress;

  // 隐藏BOSS血条
  bossHealthBar.classList.add('hidden');

  // 重置无尽模式状态
  gameData.endlessMode.active = false;
  gameData.endlessMode.event = null;
  gameData.endlessMode.waveCount = 0;
  gameData.endlessMode.totalKills = 0;
  gameData.endlessMode.totalMoneyEarned = 0;
  gameData.endlessMode.lastEventWave = 0;
  gameData.endlessMode.specialEvents = [];

  // 隐藏无尽模式统计面板
  document.getElementById('endless-stats').classList.add('hidden');

  // 清空游戏对象
  gameData.towers = [];
  gameData.gifts=[];
  gameData.vouchers=[];
  gameData.monsters = [];
  gameData.spatialGrid = [];
  gameData.particles = [];
  gameData.projectiles = [];
  gameData.explosions = [];
  gameData.effects = [];
  gameData.floatingTexts = [];

  // 重置路径
  gameData.blockedCells.clear();
  generatePath();

  // 如果不是管理员模式，重置参数
  if (!gameData.isAdminMode) {
    gameData.towerTypes = JSON.parse(JSON.stringify(initialTowerTypes));
    gameData.monsterTypes = JSON.parse(JSON.stringify(initialMonsterTypes));
  }

  // 更新图鉴
  updateEncyclopedia();
}

// 连杀奖励系统（已取消）
function handleKillStreak(monster,defer=false) {
  gameData.killStreak++;
  gameData.killStreakTimer = 3; // 3秒内击杀下一个怪物算连杀

  gameData.currentGameKills++;
  const task=gameData.rogue?.task;
  if(task && !task.failed && monster.isInitialMonster && monster.spawnWave>task.due-5 && monster.spawnWave<=task.due){
    const goal=expeditionCards[task.id].goal;
    if(task.count<goal)task.count++;
  }
  updateAchievementKills(monster,defer);

  if (gameData.killStreak>=3 && gameData.displaySettings.showFloatingText)comboDirty=true;
}

function updateKillStreak(deltaTime) {
  if (gameData.killStreakTimer > 0) {
    gameData.killStreakTimer -= deltaTime;
    if (gameData.killStreakTimer <= 0) {
      gameData.killStreak = 0;
    }
  }
}

// 成就系统
const achievementDefinitions = {
  firstKill: { id: 'firstKill', name: '初次击杀', description: '击杀第1个怪物', icon: '⚔️', condition: (data) => data.totalKills >= 1 },
  tenKills: { id: 'tenKills', name: '小试牛刀', description: '累计击杀10个怪物', icon: '🎯', condition: (data) => data.totalKills >= 10 },
  fiftyKills: { id: 'fiftyKills', name: '杀戮机器', description: '累计击杀50个怪物', icon: '💀', condition: (data) => data.totalKills >= 50 },
  hundredKills: { id: 'hundredKills', name: '怪物终结者', description: '累计击杀100个怪物', icon: '☠️', condition: (data) => data.totalKills >= 100 },
  fiveHundredKills: { id: 'fiveHundredKills', name: '屠夫', description: '累计击杀500个怪物', icon: '🗡️', condition: (data) => data.totalKills >= 500 },
  thousandKills: { id: 'thousandKills', name: '传奇猎人', description: '累计击杀1000个怪物', icon: '👑', condition: (data) => data.totalKills >= 1000 },
  tenThousandKills: { id: 'tenThousandKills', name: '神级猎人', description: '累计击杀10000个怪物', icon: '🌟', condition: (data) => data.totalKills >= 10000 },
  hundredThousandKills: { id: 'hundredThousandKills', name: '超越神级', description: '累计击杀100000个怪物', icon: '🌠', condition: (data) => data.totalKills >= 100000 },
  firstCompletion: { id: 'firstCompletion', name: '初次胜利', description: '完成第1次游戏', icon: '🏆', condition: (data) => data.completions >= 1 },
  fiveCompletions: { id: 'fiveCompletions', name: '老手', description: '完成5次游戏', icon: '🥇', condition: (data) => data.completions >= 5 },
  tenCompletions: { id: 'tenCompletions', name: '大师', description: '完成10次游戏', icon: '🎖️', condition: (data) => data.completions >= 10 },
  fiftyCompletions: { id: 'fiftyCompletions', name: '传奇大师', description: '完成50次游戏', icon: '🏅', condition: (data) => data.completions >= 50 },
  hundredCompletions: { id: 'hundredCompletions', name: '永恒大师', description: '完成100次游戏', icon: '👑', condition: (data) => data.completions >= 100 },
  noDamage: { id: 'noDamage', name: '完美防御', description: '无伤完成一次游戏', icon: '🛡️', condition: (data) => data.noDamageCompletions >= 1 },
  noDamage5: { id: 'noDamage5', name: '钢铁之躯', description: '无伤完成5次游戏', icon: '🔰', condition: (data) => data.noDamageCompletions >= 5 },
  noDamage10: { id: 'noDamage10', name: '无敌堡垒', description: '无伤完成10次游戏', icon: '🏰', condition: (data) => data.noDamageCompletions >= 10 },
  wave10: { id: 'wave10', name: '坚持到底', description: '到达第10波', icon: '📈', condition: (data) => data.maxWave >= 10 },
  wave20: { id: 'wave20', name: '无尽挑战', description: '到达第20波', icon: '🚀', condition: (data) => data.maxWave >= 20 },
  wave50: { id: 'wave50', name: '极限生存', description: '到达第50波', icon: '⭐', condition: (data) => data.maxWave >= 50 },
  wave100: { id: 'wave100', name: '超越极限', description: '到达第100波', icon: '💎', condition: (data) => data.maxWave >= 100 },
  wave200: { id: 'wave200', name: '无尽传说', description: '到达第200波', icon: '🌌', condition: (data) => data.maxWave >= 200 },
  rich: { id: 'rich', name: '百万富翁', description: '单局游戏获得10000金币', icon: '💰', condition: (data) => data.bestIncome >= 10000 },
  rich2: { id: 'rich2', name: '亿万富翁', description: '单局游戏获得50000金币', icon: '💎', condition: (data) => data.bestIncome >= 50000 },
  speedRunner: { id: 'speedRunner', name: '速通大师', description: '在5分钟内完成游戏', icon: '⏱️', condition: (data) => data.completions>0 && data.fastestCompletion <= 300 },
  speedRunner2: { id: 'speedRunner2', name: '极速传说', description: '在3分钟内完成游戏', icon: '⚡', condition: (data) => data.completions>0 && data.fastestCompletion <= 180 },
  speedRunner3: { id: 'speedRunner3', name: '超越光速', description: '在2分钟内完成游戏', icon: '🚀', condition: (data) => data.completions>0 && data.fastestCompletion <= 120 },
  combo10: { id: 'combo10', name: '连击新手', description: '达成10连击', icon: '🔥', condition: (data) => data.maxCombo >= 10 },
  combo25: { id: 'combo25', name: '连击专家', description: '达成25连击', icon: '💥', condition: (data) => data.maxCombo >= 25 },
  combo50: { id: 'combo50', name: '连击大师', description: '达成50连击', icon: '⚔️', condition: (data) => data.maxCombo >= 50 },
  combo100: { id: 'combo100', name: '连击之神', description: '达成100连击', icon: '👑', condition: (data) => data.maxCombo >= 100 },
  towerCollector: { id: 'towerCollector', name: '塔的收藏家', description: '建造所有类型的塔', icon: '🏗️', condition: (data) => gameData.towerTypes.every(t=>data.builtTypes?.includes(t.id)) },
  bossSlayer: { id: 'bossSlayer', name: 'BOSS杀手', description: '击败10个BOSS', icon: '👹', condition: (data) => data.bossKills >= 10 },
  bossSlayer50: { id: 'bossSlayer50', name: 'BOSS终结者', description: '击败50个BOSS', icon: '👿', condition: (data) => data.bossKills >= 50 },
  endlessSurvivor: { id: 'endlessSurvivor', name: '无尽生存者', description: '无尽模式到达第100波', icon: '∞', condition: (data) => data.endlessMaxWave >= 100 },
  endlessSurvivor200: { id: 'endlessSurvivor200', name: '无尽传说', description: '无尽模式到达第200波', icon: '🌟', condition: (data) => data.endlessMaxWave >= 200 },
  highDPS: { id: 'highDPS', name: '输出之王', description: '单局DPS达到10000', icon: '⚡', condition: (data) => data.maxDPS >= 10000 },
  highDPS50: { id: 'highDPS50', name: '输出之神', description: '单局DPS达到50000', icon: '💫', condition: (data) => data.maxDPS >= 50000 },
  perfectionist: { id: 'perfectionist', name: '完美主义者', description: '无伤完成10次游戏', icon: '✨', condition: (data) => data.noDamageCompletions >= 10 },
  moneySaver: { id: 'moneySaver', name: '省钱达人', description: '单局游戏花费不超过1000金币', icon: '💵', condition: (data) => data.completions>0 && data.minMoneySpent <= 1000 },
  moneySaver2: { id: 'moneySaver2', name: '极简主义', description: '单局游戏花费不超过500金币', icon: '🪙', condition: (data) => data.completions>0 && data.minMoneySpent <= 500 },
  skillMaster: { id: 'skillMaster', name: '技能大师', description: '使用所有技能各10次', icon: '🎮', condition: (data) => allSkillsUsed(data,10) },
  skillMaster2: { id: 'skillMaster2', name: '技能之神', description: '使用所有技能各50次', icon: '🎯', condition: (data) => allSkillsUsed(data,50) },
  mapExplorer: { id: 'mapExplorer', name: '地图探索者', description: '在所有地图上完成游戏', icon: '🗺️', condition: (data) => Object.keys(mapConfigs).every(id=>data.clearedMaps?.includes(id)) },
  hardMode: { id: 'hardMode', name: '困难模式', description: '在困难难度下完成游戏', icon: '💪', condition: (data) => data.hardCompletions >= 1 },
  hardMode10: { id: 'hardMode10', name: '困难大师', description: '在困难难度下完成10次游戏', icon: '🏋️', condition: (data) => data.hardCompletions >= 10 },
  hellMode: { id: 'hellMode', name: '地狱模式', description: '在地狱难度下完成游戏', icon: '🔥', condition: (data) => data.hellCompletions >= 1 },
  hellMode10: { id: 'hellMode10', name: '地狱王者', description: '在地狱难度下完成10次游戏', icon: '👿', condition: (data) => data.hellCompletions >= 10 },
  waveClear: { id: 'waveClear', name: '完美波次', description: '在一波中无伤通关', icon: '🌟', condition: (data) => data.perfectWaves >= 1 },
  waveClear10: { id: 'waveClear10', name: '完美波次大师', description: '在10波中无伤通关', icon: '✨', condition: (data) => data.perfectWaves >= 10 },
  towerMaxLevel: { id: 'towerMaxLevel', name: '满级大师', description: '将一个塔升级到最高等级', icon: '⬆️', condition: (data) => data.maxTowerLevel >= MAX_TOWER_LEVEL },
  towerMaxLevel5: { id: 'towerMaxLevel5', name: '满级收藏家', description: '将5个塔升级到最高等级', icon: '📈', condition: (data) => data.maxLevelTowers >= 5 },
  singleWaveKills: { id: 'singleWaveKills', name: '波次收割者', description: '在一波中击杀100个怪物', icon: '🔪', condition: (data) => data.maxWaveKills >= 100 },
  singleWaveKills200: { id: 'singleWaveKills200', name: '波次之神', description: '在一波中击杀200个怪物', icon: '💀', condition: (data) => data.maxWaveKills >= 200 },
  maxTowers: { id: 'maxTowers', name: '塔海战术', description: '在一局中建造50个塔', icon: '🏗️', condition: (data) => data.maxTowersBuilt >= 50 },
  maxTowers100: { id: 'maxTowers100', name: '塔海传说', description: '在一局中建造100个塔', icon: '🏰', condition: (data) => data.maxTowersBuilt >= 100 },
  noTowersLost: { id: 'noTowersLost', name: '完美防守', description: '在一局中没有塔被摧毁', icon: '🛡️', condition: (data) => data.noTowersLostGames >= 1 },
  noTowersLost10: { id: 'noTowersLost10', name: '完美防守大师', description: '在10局中没有塔被摧毁', icon: '🏆', condition: (data) => data.noTowersLostGames >= 10 },
  earlyWave: { id: 'earlyWave', name: '早期防御者', description: '在第5波前建造10个塔', icon: '🚀', condition: (data) => data.earlyTowerBuilder >= 1 },
  maxMoney: { id: 'maxMoney', name: '金币大亨', description: '单局金币达到20000', icon: '💰', condition: (data) => data.maxMoney >= 20000 },
  maxMoney50: { id: 'maxMoney50', name: '金币传说', description: '单局金币达到50000', icon: '💎', condition: (data) => data.maxMoney >= 50000 },
  totalDamage: { id: 'totalDamage', name: '伤害输出者', description: '累计造成100万点伤害', icon: '⚔️', condition: (data) => data.totalDamage >= 1000000 },
  totalDamage10: { id: 'totalDamage10', name: '伤害传说', description: '累计造成1000万点伤害', icon: '💥', condition: (data) => data.totalDamage >= 10000000 }
};

function checkAchievements() {
  if(campaign.planning)return;
  if(frontier.practice||operations.isolated())return;
  const data = gameData.achievements;
  const stats=gameData.gameStats; // 本局平均输出与统计页一致
  const seconds=((pauseStarted || Date.now())-stats.startTime)/1000;
  if(seconds>=1) data.maxDPS=Math.max(data.maxDPS,stats.totalDamage/seconds);
  data.maxMoney=Math.max(data.maxMoney,gameData.money);

  for (const achievementId in achievementDefinitions) {
    const achievement = achievementDefinitions[achievementId];

    if (!data.unlockedAchievements.includes(achievementId) && achievement.condition(data)) {
      unlockAchievement(achievementId);
    }
  }
}

function unlockAchievement(achievementId) {
  const achievement = achievementDefinitions[achievementId];
  if (!achievement) return;

  gameData.achievements.unlockedAchievements.push(achievementId);

  const skins = gameData.towerSkins.availableSkins;
  const unlockedSkins = gameData.towerSkins.unlockedSkins;

  for (const skinId in skins) {
    const skin = skins[skinId];
    if (skin.achievement === achievementId && !unlockedSkins.includes(skinId)) {
      unlockedSkins.push(skinId);
    }
  }

  saveAchievements();

  showAchievementNotification(achievement);
}

// 同时解锁多项时合并提示，避免遮挡血条与操作按钮。
let toastTimer;
function showAchievementNotification(achievement) {
  let toast=document.getElementById('award-toast');
  if(!toast){
    toast=document.createElement('div');
    toast.id='award-toast';
    toast.setAttribute('role','status');
    toast.innerHTML='<b></b><span></span>';
    document.body.append(toast);
  }
  const count=1+Number(toast.dataset.count||0);
  toast.dataset.count=count;
  toast.firstChild.textContent=achievement.icon+'  '+achievement.name+(count>1?' · 共 '+count+' 项':'');
  toast.lastChild.textContent=achievement.description;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.remove(),2400);
}

function saveAchievements() {
  if(campaign.planning)return;
  if(frontier.practice||operations.isolated())return;
  const dataToSave = {
    achievements: gameData.achievements,
    towerSkins: {currentSkin:gameData.towerSkins.currentSkin,unlockedSkins:gameData.towerSkins.unlockedSkins}
  };
  try {
    localStorage.setItem('towerDefenseAchievements', JSON.stringify(dataToSave));
  } catch {
    console.warn('浏览器不允许保存成就，本局进度仅保留在内存中。');
  }
}

function loadAchievements() {
  let achievementsString;
  try {
    achievementsString = localStorage.getItem('towerDefenseAchievements');
  } catch {
    console.warn('浏览器不允许读取成就，使用默认进度。');
  }
  if (achievementsString) {
    try {
      const data = JSON.parse(achievementsString);
      restoreAchievements(data.achievements || {});
      if (data.towerSkins) {
        gameData.towerSkins.unlockedSkins = data.towerSkins.unlockedSkins || gameData.towerSkins.unlockedSkins;
        gameData.towerSkins.currentSkin = data.towerSkins.currentSkin || gameData.towerSkins.currentSkin;
      }
    } catch (error) {
      console.error('加载成就失败:', error);
    }
  }
  updateSkinUnlockStatus();
}

function updateSkinUnlockStatus() {
  const unlockedAchievements = gameData.achievements.unlockedAchievements;
  const availableSkins = gameData.towerSkins.availableSkins;

  Object.values(availableSkins).forEach(skin => {
    if (skin.achievement) {
      const hasAchievement = unlockedAchievements.includes(skin.achievement);
      const isUnlocked = gameData.towerSkins.unlockedSkins.includes(skin.id);

      if (hasAchievement && !isUnlocked) {
        gameData.towerSkins.unlockedSkins.push(skin.id);
      } else if (!hasAchievement && isUnlocked && skin.id !== 'default') {
        const index = gameData.towerSkins.unlockedSkins.indexOf(skin.id);
        if (index > -1) {
          gameData.towerSkins.unlockedSkins.splice(index, 1);
        }
      }
    }
  });

  if (!gameData.towerSkins.unlockedSkins.includes('default')) {
    gameData.towerSkins.unlockedSkins.push('default');
  }

  saveAchievements();
}

function skinViewer(grid) {
  let bar=document.getElementById('skin-viewer');
  if(!bar) {
    bar=document.createElement('div');
    bar.id='skin-viewer';
    bar.innerHTML='<label>外观预览 <select aria-label="预览建筑"></select></label><input aria-label="预览等级" type="range" min="1" max="50" value="30"><output></output>';
    grid.before(bar);
    for(const t of gameData.towerTypes)bar.querySelector('select').add(new Option(t.name,t.id));
    bar.oninput=()=>{
      const type=bar.querySelector('select').value;
      const level=Number(bar.querySelector('input').value);
      bar.querySelector('output').textContent='Lv. '+level;
      for(const canvas of grid.querySelectorAll('canvas')) {
        const skin=canvas.parentNode.dataset.skinId,c=canvas.getContext('2d');
        c.clearRect(0,0,canvas.width,canvas.height);
        markerArt(c,skin,false,56,56,94);
        unitArt.drawTower(c,type,168,56,100,-Math.PI/6,0,level,skin);
        markerArt(c,skin,true,280,56,94);
        canvas.title='入口 · '+bar.querySelector('select').selectedOptions[0].text+' · 核心';
        canvas.setAttribute('aria-label',gameData.towerSkins.availableSkins[skin].name+' '+canvas.title+' '+level+'级');
      }
    };
  }
  bar.oninput();
}

function renderSkinSelection() {
  const skinSelection = document.getElementById('skin-selection');
  if (!skinSelection) return;

  updateSkinUnlockStatus();

  skinSelection.innerHTML = '';

  const skins = gameData.towerSkins.availableSkins;
  const unlockedSkins = gameData.towerSkins.unlockedSkins;
  const currentSkin = gameData.towerSkins.currentSkin;

  console.log('=== 皮肤渲染调试信息 ===');
  console.log('可用皮肤总数:', Object.keys(skins).length);
  console.log('可用皮肤列表:', Object.keys(skins));
  console.log('已解锁皮肤:', unlockedSkins);
  console.log('当前皮肤:', currentSkin);

  let renderedCount = 0;
  Object.values(skins).forEach(skin => {
    renderedCount++;
    const isUnlocked = unlockedSkins.includes(skin.id);
    const isSelected = currentSkin === skin.id;
    let canUnlock = false;
    let unlockRequirement = '';

    if (skin.achievement) {
      const achievement = achievementDefinitions[skin.achievement];
      if (achievement) {
        canUnlock = gameData.achievements.unlockedAchievements.includes(skin.achievement);
        unlockRequirement = `需要成就: ${achievement.name}`;
      }
    } else {
      canUnlock = true;
    }

    console.log(`渲染皮肤 ${renderedCount}: ${skin.name} (${skin.id}), 已解锁: ${isUnlocked}, 可解锁: ${canUnlock}, 选中: ${isSelected}`);

    const skinOption = document.createElement('button');
    skinOption.className = `skin-option ${isSelected ? 'selected' : ''} ${!isUnlocked&&!canUnlock ? 'locked' : ''}`;
    skinOption.dataset.skinId = skin.id;
    skinOption.disabled=!isUnlocked&&!canUnlock;
    skinOption.setAttribute('aria-pressed',String(isSelected));

    let statusText = '';
    if (isSelected) {
      statusText = '正在使用';
    } else if (isUnlocked || canUnlock) {
      statusText = '已解锁';
    } else {
      statusText = unlockRequirement;
    }

    skinOption.innerHTML = `
      <span class="skin-name">${skin.name}</span>
      <span class="skin-description">${skin.description}</span>
      <span class="skin-price">${statusText}</span>
    `;

    if (isUnlocked || canUnlock) {
      skinOption.addEventListener('click', () => {
        if (currentSkin !== skin.id) {
          gameData.towerSkins.currentSkin = skin.id;
          updateEncyclopedia();
          if (!unlockedSkins.includes(skin.id)) {
            unlockedSkins.push(skin.id);
          }
          saveAchievements();
          renderSkinSelection();
          skinSelection.querySelector('.selected')?.focus({preventScroll:true});
        }
      });
    }

    const sample=document.createElement('canvas');
    sample.width=336;sample.height=112;
    sample.style.cssText='display:block;width:100%;max-width:168px;margin:0 auto 6px';
    skinOption.prepend(sample);
    skinSelection.appendChild(skinOption);
  });

  skinViewer(skinSelection);
  console.log('实际渲染的皮肤数量:', renderedCount);
  console.log('DOM中皮肤选项数量:', skinSelection.children.length);
  console.log('=== 皮肤渲染调试信息结束 ===');
}

const achievementDefaults={...gameData.achievements,bestIncome:0};
function restoreAchievements(saved={}) {
  const a=gameData.achievements={...achievementDefaults,unlockedAchievements:[],builtTypes:[],clearedMaps:[],casts:{},...saved};
  a.fastestCompletion ??= Infinity;
  a.minMoneySpent ??= Infinity;
}
function progress() {
  return gameData.gameStats.progress ??= {income:0,kills:{},damaged:{},lost:0,cleared:0};
}
function recordCast(kind,id) {
  const a=gameData.achievements,key=kind+id;
  a.casts ??= {};
  a.casts[key]=(a.casts[key]||0)+1;
  a.skillsUsed++;
  checkAchievements();
}
function allSkillsUsed(a,n) {
  return gameData.skills.every(s=>a.casts?.['tower-'+s.id]>=n) &&
    gameData.playerSkills.every(s=>a.casts?.['player-'+s.id]>=n);
}
function recordUpgrade(tower) {
  const a=gameData.achievements;
  a.maxTowerLevel=Math.max(a.maxTowerLevel,tower.level);
  if (tower.level===MAX_TOWER_LEVEL) a.maxLevelTowers++;
  checkAchievements();
}
function recordWaveClear() {
  const p=progress(), a=gameData.achievements;
  for(let w=p.cleared+1;w<=gameData.currentWave;w++) if(!p.damaged[w]) a.perfectWaves++;
  p.cleared=gameData.currentWave;
  p.kills={};
  p.damaged={};
  checkAchievements();
  saveAchievements();
}
function reduceHealth(monster,amount) {
  // 并发伤害统一经过有限数值保护，避免一发异常值把后续伤害变成 NaN。
  const safe=Number.isFinite(amount)?Math.max(0,amount):0;
  const health=Number.isFinite(monster.health)?Math.max(0,monster.health):0;
  const actual=Math.min(health,safe);
  monster.health=health-actual;
  if(actual&&gameData.monsters.length<350)monster.struckAt=gameData.skillClock;
  if(monster.twin&&!monster.separated){monster.twin.health=monster.health;invasion.split(monster)}
  if(monster.separated&&!monster.health)invasion.casualty(monster);
  if(actual>0 && monster.eliteAffix==='regenerator')monster.eliteAffixTimer=0;
  if(actual>0 && monster.health>0)woundedThisStep?.add(monster);
  gameData.gameStats.totalDamage+=actual;
  gameData.achievements.totalDamage+=actual;
  return actual;
}
function updateAchievementKills(monster,defer=false) {
  const a=gameData.achievements, p=progress(), wave=monster.spawnWave??gameData.currentWave;
  atlas.kill(monster);
  a.totalKills++;
  if(monster.type===gameData.waveSettings.bossMonster)a.bossKills++;
  a.maxCombo=Math.max(a.maxCombo,gameData.killStreak);
  p.kills[wave]=(p.kills[wave]||0)+1;
  a.maxWaveKills=Math.max(a.maxWaveKills,p.kills[wave]);
  if(!defer){if(batchingFrame)awardsDirty=true;else checkAchievements()}
}

function updateAchievementCompletion(noDamage) {
  const g=gameData,a=g.achievements,p=progress();
  if(p.completed || g.waveSettings.endlessMode || g.currentWave!==CAMPAIGN_WAVES || !g.isVictory)return;
  p.completed=true;
  a.completions++;
  if(noDamage)a.noDamageCompletions++;
  if(!p.lost)a.noTowersLostGames++;
  if(g.difficulty==='hard')a.hardCompletions++;
  if(g.difficulty==='hell')a.hellCompletions++;
  a.fastestCompletion=Math.min(a.fastestCompletion,(Date.now()-g.gameStats.startTime)/1000);
  a.minMoneySpent=Math.min(a.minMoneySpent,g.gameStats.moneySpent);
  a.clearedMaps ??= [];
  if(!a.clearedMaps.includes(g.selectedMap))a.clearedMaps.push(g.selectedMap);
  a.mapsCompleted=a.clearedMaps.length;
  checkAchievements();
  saveAchievements();
}

function updateAchievementMaxWave(wave) {
  const a=gameData.achievements;
  a.maxWave=Math.max(a.maxWave,wave);
  if(gameData.waveSettings.endlessMode)a.endlessMaxWave=Math.max(a.endlessMaxWave,wave);
  checkAchievements();
}

// 生成路径
function generatePath() {
  // 获取当前选中的地图配置
  const mapConfig = mapConfigs[gameData.selectedMap] || mapConfigs.classic;

  // 使用地图配置的网格大小
  gameData.gridSize = { ...mapConfig.gridSize };

  // 主路线保留给单通道逻辑，各波怪物沿自己的路线前往终点。
  gameData.path = mapConfig.path;

  // 使用地图配置的禁止放置区域
  gameData.blockedCells = new Set(mapConfig.blockedCells);

  // 添加路径上的格子到禁止放置区域
  mapConfig.routes.flat().forEach(point => {
    gameData.blockedCells.add(`${point.x},${point.y}`);
  });

  // 调整画布大小以适应新地图
  resizeCanvas();
}

// 生成炮塔选择界面
function layerLabel(type) {
  return type==='anti-air'?'仅对空':['repair','beacon','amplifier','bastion'].includes(type)?'支援':airTowers.has(type)?'空地':'仅对地';
}
// 面板只切换已有卡片的可见性，保留自动开关、等级、快捷键和礼盒额度。
function buildFilters(panel,skills=false){
  const bar=document.createElement('nav');
  bar.className='combat-filter';
  bar.setAttribute('aria-label',skills?'建筑技能筛选':'建筑筛选');
  panel.dataset.filter='all';
  const choices=skills?[['all','全部'],['built','已建']]:
    [['all','全部'],['ground','对地'],['air','对空'],['control','控制'],['support','支援'],['gift','免费']];
  for(const [key,label] of choices){
    const button=document.createElement('button');
    button.dataset.filter=key;
    button.textContent=label;
    button.onclick=()=>{
      hideAbilityTip();
      panel.dataset.filter=key;
      refreshFilters(panel);
      (panel.closest('.mobile-panel')||panel).scrollTop=0;
    };
    bar.append(button);
  }
  if(skills){
    const button=document.createElement('button');
    button.id='auto-all';
    button.title='切换本局所有建筑技能的自动释放，包括之后建造的建筑';
    button.onclick=()=>{
      const enable=!gameData.skills.every(s=>s.auto);
      for(const s of gameData.skills)s.auto=enable;
      for(const toggle of panel.querySelectorAll('.skill-auto')){
        toggle.setAttribute('aria-pressed',String(enable));
        toggle.textContent=enable?'自动 开':'自动 关';
      }
      refreshFilters(panel);
      sessionNotice('全部建筑技能已'+(enable?'开启':'关闭')+'自动释放');
    };
    bar.append(button);
  }
  panel.prepend(bar);
  const empty=document.createElement('p');
  empty.className='filter-empty';
  empty.textContent=skills?'建造后，对应技能会显示在这里':'当前阵容中没有这类建筑，可切换到“全部”查看。';
  empty.setAttribute('role','status');
  empty.hidden=true;
  panel.append(empty);
  refreshFilters(panel);
}
const controlTowers=new Set(['ice','storm','shockwave','magnetic']);
const supportTowers=new Set(['repair','beacon','amplifier','bastion']);
function refreshFilters(panel,built){
  const skills=panel.id==='skill-selection';
  if(!panel.querySelector('.combat-filter'))return;
  if(skills){
    built??=new Set(gameData.towers.filter(t=>t.health>0).map(t=>t.type));
    const all=panel.querySelector('#auto-all'),enabled=gameData.skills.every(s=>s.auto);
    all.setAttribute('aria-pressed',String(enabled));
    all.textContent=enabled?'关闭自动':'全自动';
  }else{
    const gift=panel.querySelector('[data-filter="gift"]');
    gift.hidden=!gameData.vouchers?.length;
    if(gift.hidden && panel.dataset.filter==='gift')panel.dataset.filter='all';
  }
  const mode=panel.dataset.filter;
  for(const button of panel.querySelectorAll('.combat-filter [data-filter]'))
    button.setAttribute('aria-pressed',String(mode===button.dataset.filter));
  let visible=0;
  for(const card of panel.querySelectorAll(skills?'.skill-option':'.tower-option')){
    const id=card.dataset.id;
    const show=mode==='all' || (mode==='built' && built.has(id)) ||
      (mode==='air' && airTowers.has(id)) || (mode==='ground' && id!=='anti-air' && !supportTowers.has(id)) ||
      (mode==='control' && controlTowers.has(id)) || (mode==='support' && supportTowers.has(id)) || (mode==='gift' && bestVoucher(id));
    card.hidden=!show;
    if(show)visible++;
  }
  panel.querySelector('.filter-empty').hidden=visible!==0;
}

const towerRoles={
  energy:'低价开局',rapid:'速射剥甲',ice:'长效减速',pierce:'直线贯穿',laser:'单体禁疗',
  rocket:'爆炸溅射',electro:'破盾拆甲',titan:'残血收割',sniper:'远程暴击','anti-air':'拦截火箭',
  howitzer:'手动核打击',repair:'维修充盾',storm:'沿路击退',magnetic:'牵引聚怪',
  prism:'连锁折射',poison:'叠毒易伤',shockwave:'范围眩晕',beacon:'攻速光环',amplifier:'伤害光环',
  bastion:'减伤光环',hunter:'连续追猎',capacitor:'蓄力重击',glaive:'往返切割'
};
function supportLabel(type,level=1,active=false,tower=null){
  if(type==='repair')return '治疗 +'+Math.round(repairAmount(level));
  const bonus=Math.min(type==="bastion"?.5:1,auraBonus(type,level,active)*(tower?frontier.power(tower):1));
  return bonus?({beacon:'攻速 +',amplifier:'伤害 +',bastion:'减伤 '})[type]+Number((100*bonus).toFixed(1))+'%':'';
}

function generateTowerSelection() {
  // 清空炮塔选择界面
  towerSelection.innerHTML = '';

  // 添加炮塔选项
  gameData.towerTypes.forEach(tower => {
    if(!recruitment.allowed(tower.id))return;
    const towerOption = document.createElement('div');
    towerOption.className = 'tower-option';
    towerOption.dataset.id = tower.id;
    towerOption.dataset.roleType=supportTowers.has(tower.id)?'support':controlTowers.has(tower.id)?'control':airTowers.has(tower.id)?'air':'ground';
    towerOption.dataset.price=tower.price;
    const chosen=gameData.selectedTower===tower.id;
    towerOption.classList.toggle('selected',chosen);
    towerOption.setAttribute('aria-pressed',String(chosen));
    towerOption.setAttribute('role','button');
    towerOption.tabIndex=0;
    towerOption.innerHTML = `
      <h3>${tower.name}</h3>
      <p>${tower.price} 金币</p>
      <p>伤害: ${tower.damage}</p>
      <p>攻击间隔: ${tower.fireRate} 秒</p>
      <p>射程: ${tower.range} 格</p>
    `;

    towerOption.querySelector('p:last-child').textContent+=' · '+layerLabel(tower.id);
    const role=document.createElement('small');
    role.className='tower-role';
    role.textContent=towerRoles[tower.id];
    towerOption.querySelector('h3').append(role);
    if(supportTowers.has(tower.id)){
      const lines=towerOption.querySelectorAll('p');
      lines[1].textContent=supportLabel(tower.id);
      lines[2].hidden=tower.id!=='repair';
    }
    const rank=gameData.draft?.ranks[tower.id];
    if(rank)role.textContent+=' · 射程 +'+(.4*rank).toFixed(1);
    battleUI.shopModel(towerOption,tower.id,1);
    towerOption.addEventListener('click', () => {
      clearBuildChoice();
      towerOption.classList.add('selected');
      towerOption.setAttribute('aria-pressed','true');
      gameData.selectedTower = tower.id;
      gameData.buildHoverStartTime = 0;
      if(gameData.isPaused && !selectingTarget())foldPause(true);
    });

    towerOption.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();towerOption.click()}});
    towerSelection.appendChild(towerOption);
  });
  buildFilters(towerSelection);
  command.shop(towerSelection);
  if(gameData.vouchers?.length)updateVoucherLabels();
  if(isMobileVersion)refreshQuickBuild(true);
  command.refreshPrices(true);
}

// 生成技能选择界面
function generateSkillSelection() {
  const skillSelection = document.getElementById('skill-selection');
  if (!skillSelection) return;

  // 清空技能选择界面
  skillSelection.innerHTML = '';

  const skillKeyMap=Object.fromEntries(Object.entries(buildingSkillKeyMap).map(([key,id])=>[id,key]));

  // 添加技能选项
  gameData.skills.forEach(skill => {
    if(!recruitment.allowed(skill.id))return;
    const skillOption = document.createElement('div');
    skillOption.className = 'skill-option';
    skillOption.dataset.id = skill.id;
    skillOption.dataset.key = skillKeyMap[skill.id] || '';
    skillOption.dataset.description = skill.description;
    skillOption.setAttribute('role','group');
    skillOption.setAttribute('aria-label',skill.name+'，'+skill.description);

    const currentCooldown = gameData.skillCooldowns[skill.id] || 0;
    const isOnCooldown = currentCooldown > 0;
    const cooldownRemaining = Math.max(0, Math.ceil(currentCooldown));

    const actualCooldown = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));

    skillCard(skillOption,skill,actualCooldown,upgradeCost,skillOption.dataset.key);
    const actions=document.createElement('div'),toggle=document.createElement('button');
    actions.className='skill-actions';
    toggle.className='skill-auto';
    toggle.setAttribute('aria-label',skill.name+'自动释放');
    const sync=()=>{
      toggle.setAttribute('aria-pressed',String(!!skill.auto));
      toggle.textContent=skill.auto?'自动 开':'自动 关';
    };
    toggle.onclick=()=>{skill.auto=!skill.auto;sync();refreshFilters(skillSelection)};
    sync();
    actions.append(skillOption.querySelector('.skill-activate-button'),toggle);
    skillOption.append(actions);
    skillOption.querySelector('.skill-activate-button').addEventListener('click', () => {
      if(skillOption.dataset.state==='unbuilt')battleUI.chooseFromSkill(skill.id);
      else activateSkill(skill.id);
    });

    skillOption.querySelector('.skill-upgrade-button').addEventListener('click', (e) => {
      e.stopPropagation();
      upgradeTowerSkill(skill.id);
    });

    skillSelection.appendChild(skillOption);
  });
  buildFilters(skillSelection,true);
  updateSkillSelection();
}

// 升级建筑技能
function upgradeTowerSkill(skillId) {
  const skill = gameData.skills.find(s => s.id === skillId);
  if (!skill) return;

  if (skill.level >= 5) {
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '已达最大等级！', '#FBBF24', 2);
    return;
  }

  const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));
  if (gameData.money < upgradeCost) {
    showInsufficientFunds(upgradeCost);
    return;
  }

  gameData.money -= upgradeCost;
  gameData.gameStats.moneySpent += upgradeCost;
  updateMoneyDisplay();

  skill.level++;

  showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${skill.name} 升级到 Lv.${skill.level}！`, '#10B981', 2);

  updateSkillSelection();

  // 如果炮塔信息界面打开且显示的是该类型的炮塔，更新建筑技能等级显示
  if (!towerInfoScreen.classList.contains('hidden') && gameData.selectedTowerForInfo && gameData.selectedTowerForInfo.type === skillId) {
    const skillLevelSpan = document.getElementById('tower-skill-level');
    if (skillLevelSpan) {
      skillLevelSpan.textContent = skill.level;
    }
  }
}

// 激活技能
function autoCastSkills(tower) {
  if (!tower || tower.silenceUntil>gameData.skillClock || tower.isFrozen || tower.health<=0 || gameData.skillCooldowns[tower.type]>0) return;
  const s=gameData.skills.find(s=>s.id===tower.type);
  if (!s?.auto || !gameData.towers.includes(tower)) return;
  if (!gameData.towers.some(t=>t.type===s.id && t.skillActive)) activateSkill(s.id);
}
function activateSkill(skillId) {
  // 检查技能是否在冷却中
  if (gameData.skillCooldowns[skillId] && gameData.skillCooldowns[skillId] > 0) {
    sessionNotice('技能冷却中 · 剩余 '+Math.ceil(gameData.skillCooldowns[skillId])+' 秒');
    return;
  }

  // 获取技能信息
  const skill = gameData.skills.find(s => s.id === skillId);
  if (!skill) return;

  if (!gameData.towers.some(t=>t.type===skillId && !(t.silenceUntil>gameData.skillClock) && t.health>0 && !t.isFrozen)) {
    sessionNotice('没有可用的'+(gameData.towerTypes.find(t=>t.id===skillId)?.name||'建筑'));
    return;
  }
  if (skillId==='rocket' && !gameData.monsters.some(m=>m.health>0 && !m.isGhostInvisible)) {
    sessionNotice('没有可锁定的目标，齐射已保留');
    return;
  }
  if (skillId==='howitzer' && !gameData.towers.some(t=>t.type==='howitzer' && t.cooldown>0)) {
    sessionNotice('没有正在冷却的核弹发射井');
    return;
  }
  if(gameData.towers.some(t=>t.type===skillId)) recordCast('tower-',skillId);
  activateSkillEffect(skillId);
  soundManager.playSound('skillSound');

  // 设置冷却时间（根据等级减少冷却）
  const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
  gameData.skillCooldowns[skillId] = currentCooldownTime;

  // 更新技能界面
  updateSkillSelection();

  // 显示技能激活提示
  if(!skill.auto){
    sessionNotice(skill.name+' · 已激活');
  }
}

// 激活技能效果
function activateSkillEffect(skillId) {
  // 获取所有该类型的炮塔
  const towers = gameData.towers.filter(tower => tower.type === skillId && !(tower.silenceUntil>gameData.skillClock));

  switch (skillId) {
    case 'beacon':
    case 'amplifier':
    case 'bastion':
      for(const t of towers){t.skillActive=true;t.skillEndTime=gameData.skillClock+10000}
      updateSupportAuras();
      break;
    case 'capacitor':
    case 'glaive':
    case 'hunter':
      for(const t of towers){t.skillActive=true;t.skillEndTime=gameData.skillClock+8000}
      break;
    case 'energy':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.originalDamage = tower.damage;
        tower.damage *= 2;
        tower.originalFireRate = tower.fireRate;
        tower.fireRate *= 0.25;
      });
      break;
    case 'rapid':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 8000;
        tower.originalFireRate = tower.fireRate;
        tower.fireRate *= 0.5;
      });
      break;
    case 'ice':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.freezeDuration = 2;
      });
      break;
    case 'pierce':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.pierceCount = 10;
      });
      break;
    case 'laser':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 8000;
        tower.originalDamage = tower.damage;
        tower.damage *= 3;
      });
      break;
    case 'rocket':
      towers.forEach(tower => {
        if(tower.isFrozen || tower.health<=0)return;
        const target = findTarget(tower) || findTarget(tower,Infinity);
        if (!target) return;
        for (let lane=-2; lane<=2; lane++) createRocketProjectile(tower,target,lane);
      });
      break;
    case 'electro':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
      });
      break;
    case 'titan':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 15000;
        tower.originalDamage = tower.damage;
        tower.damage *= 1.5;
        tower.multiShot = true;
      });
      break;
    case 'sniper':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.critRate = 0.5;
        tower.originalFireRate = tower.fireRate;
        tower.fireRate *= 0.5;
      });
      break;
    case 'anti-air':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.originalRange = tower.range;
        tower.range *= 1.5;
        tower.originalFireRate = tower.fireRate;
        tower.fireRate *= 0.667;
      });
      break;
    case 'howitzer':
      for (const tower of towers) tower.cooldown=0;
      if (gameData.selectedTowerForInfo?.type==='howitzer') showTowerInfo(gameData.selectedTowerForInfo);
      sessionNotice('核弹已就绪，点击发射井选择目标');
      break;
    case 'repair':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 5000;
        tower.repairMultiplier = 4;
      });
      break;
    case 'storm':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.originalDamage=tower.damage;
        tower.damage*=2;
      });
      break;
    case 'magnetic':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.slowMultiplier = 0.1;
      });
      break;
    case 'prism':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.originalDamage = tower.damage;
        tower.damage *= 1.5;
      });
      break;
    case 'poison':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.poisonMultiplier = 2;
      });
      break;
    case 'shockwave':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.stunRangeMultiplier = 1.7;
      });
      break;
  }
}

// 更新技能选择界面
function updateSkillSelection() {
  if(batchingFrame){skillsDirty=true;return}
  const skillSelection = document.getElementById('skill-selection');
  if (!skillSelection) return;

  const built=new Set(),ready=new Set(),silenced=new Set();
  for(const t of gameData.towers)if(t.health>0){
    built.add(t.type);
    if(!t.isFrozen){
      if(t.silenceUntil>gameData.skillClock)silenced.add(t.type);
      else ready.add(t.type);
    }
  }
  const signature=[...built].join('/');
  if(skillSelection.dataset.roster!==signature){
    skillSelection.dataset.roster=signature;
    refreshFilters(skillSelection,built);
  }
  const skillOptions = skillSelection.querySelectorAll('.skill-option');
  skillOptions.forEach(option => {
    const skillId = option.dataset.id;
    const skill = gameData.skills.find(s => s.id === skillId);
    if (!skill) return;

    const cooldown = gameData.skillCooldowns[skillId] || 0;
    const cooldownRemaining = Math.max(0, Math.ceil(cooldown));
    const status=ready.has(skillId)?'':silenced.has(skillId)?'干扰中':built.has(skillId)?'冻结中':'未建造';
    const displayKey = [skill.level, skill.cooldown, skill.upgradeCostBase, cooldownRemaining,status].join('/');
    if (option.dataset.displayKey === displayKey) return;
    option.dataset.displayKey = displayKey;
    const isOnCooldown = cooldown > 0;
    const actualCooldown = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));
    const isMaxLevel = skill.level >= 5;

    const cooldownInfo = option.querySelector('.skill-cooldown-info');
    if (cooldownInfo) {
      option.querySelector('.skill-level').textContent = 'Lv.' + skill.level;
      cooldownInfo.textContent = `冷却 ${+actualCooldown.toFixed(1)} 秒`;
    }

    const upgradeCostText = option.querySelector('.skill-upgrade-cost');
    if (upgradeCostText) {
      if (isMaxLevel) {
        upgradeCostText.textContent = '已达最大等级';
        upgradeCostText.style.color = '#FBBF24';
      } else {
        upgradeCostText.textContent = `升级: ${upgradeCost} 金币`;
        upgradeCostText.style.color = '#D1D5DB';
      }
    }

    const activateButton = option.querySelector('.skill-activate-button');
    if (activateButton) {
      battleUI.skillState(option,activateButton,skill,status,cooldownRemaining,actualCooldown);
    }

    const upgradeButton = option.querySelector('.skill-upgrade-button');
    if (upgradeButton) {
      upgradeButton.disabled = isMaxLevel;
      upgradeButton.textContent = isMaxLevel ? '✓' : '+';
    }
  });
}

// 路线随怪物保存，分裂、召唤和击退时继续使用同一条通道。
function monsterRoute(monster) {
  return monster.route || gameData.path;
}

// 旧存档仍携带该字段。多路径出怪已改为逐只随机选线，因此不再用于选路。
let nextLane = 0;
function spawnPosition(wave=gameData.currentWave) {
  const map=mapConfigs[gameData.selectedMap];
  const fixed=operations.route();
  const route=fixed||(map.rotation?atlas.route(map,wave):map.routes.length>1?map.routes[Math.floor(Math.random()*map.routes.length)]:map.routes[0]);
  return {route, position: {...route[0]}};
}

// 队列按开波时的规则保留各自的游戏秒间隔。提前开波和切换无尽不会重置旧队列。
const NORMAL_SPAWN_INTERVAL = .34;
const normalQueues = new Set();
const endlessQueues = new Set();
function advanceSpawnQueues(queues,dt,spacing) {
  for (const queue of queues) {
    queue.time += dt;
    while (queue.time + 1e-9 >= spacing) {
      queue.time = Math.max(0,queue.time-spacing);
      if (!spawnBatch(queue)) {
        queues.delete(queue);
        break;
      }
    }
  }
}
let waveNoticeTimer;
function resetWaveQueues() {
  alertMarker=null;
  normalQueues.clear();
  endlessQueues.clear();
  clearTimeout(waveNoticeTimer);
  waveNotification?.classList.remove('show');
  gameData.totalMonstersInWave = 0;
  gameData.monstersSpawned = 0;
}

function startNextWave() {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;
  if (gameData.isWaveActive) startWaveEarly();
  else startWave();
}

function startWaveEarly() {
  startWave();
  soundManager.playSound('alertSound');
}

function startWave() {
  if(operations.before())return;
  if(frontier.practice?.rewind&&gameData.currentWave>=frontier.practice.waves)return;
  if(frontier.practice?.duel&&gameData.currentWave>=frontier.practice.wave)return;
  if(race.final()||voyage.active()&&(gameData.isWaveActive||gameData.currentWave>=frontier.practice.waves))return;
  if(trials.active()&&(gameData.isWaveActive||trials.final()))return;
  if(frontier.practice?.gauntlet&&(gameData.isWaveActive||gameData.currentWave>=frontier.practice.waves))return;
  if (!gameData.waveSettings.endlessMode && gameData.currentWave>=CAMPAIGN_WAVES)return;
  if (campaign.planning||recruitment.beforeWave()||offerContracts()||operations.choose()) return;
  const early = gameData.isWaveActive;
  if (!early) {
    gameData.repairUsed = 0;
    gameData.monstersSpawned = 0;
    gameData.totalMonstersInWave = 0;
  }
  gameData.currentWave++;
  operations.wave();
  fieldOps.wave();
  fieldOps.refreshUndo();
  frontier.weatherNotice();
  const map=mapConfigs[gameData.selectedMap];
  if(map.rotation&&(gameData.currentWave-1)%map.rotation===0)sessionNotice(atlas.forecast(map,gameData.currentWave));
  soundManager.playSound('waveStartSound');
  updateAchievementMaxWave(gameData.currentWave);
  gameData.pendingWaveGold += waveBonus(gameData.currentWave)*(operations.mode()==='gold'?3:1);
  updateGameInfo();
  waveNotification.textContent = trials.active()?'试炼 · 第 '+trials.number()+' 波':'第' + gameData.currentWave + '波' + (early ? ' (提前)' : '');
  waveNotification.classList.add('show');
  clearTimeout(waveNoticeTimer);
  waveNoticeTimer = setTimeout(() => waveNotification.classList.remove('show'), gameData.gameSpeed>=4?600:1100);

  // 设置波次状态
  gameData.isWaveActive = true;
  gameData.waveStartTime = Date.now();

  // 检查是否进入无尽模式
  if (gameData.waveSettings.endlessMode && gameData.currentWave > gameData.waveSettings.maxBaseWave && !gameData.endlessMode.active) {
    gameData.endlessMode.active = true;
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '无尽模式开启！', '#F59E0B', 3);
    // 显示无尽模式统计面板
    document.getElementById('endless-stats').classList.remove('hidden');
  }

  if (activeAbility) updateSkillUpgradeCostDisplay();

  // 炮塔增益只维持到下次开波，Boss 波采用固定奖励。
  gameData.endlessMode.event = null;
  if ((!frontier.practice||frontier.practice.rewind) && gameData.endlessMode.active && gameData.currentWave % 20 !== 0) {
    triggerEndlessEvent();
  }

  // 生成怪物
  frontier.spawn(generateMonsters);
  if(!early)campaign.capture();
  updateWaveStatus();
  if(trials.active()&&gameData.isPaused)trials.pause();
  if((frontier.practice?.gauntlet||race.active())&&gameData.isPaused)document.getElementById('relic-list').open=false;
}

// 赠塔优先补齐缺少的塔型，同等条件下固定按图鉴顺序。每放一座就重新评估空位。
function giftLevel(wave) {
  return Math.min(30, Math.max(1, Math.floor(wave/10)));
}

function bestVoucher(type) {
  return gameData.vouchers?.find(v=>v.type===type);
}
function updateVoucherLabels(){
  refreshFilters(towerSelection);
  if(isMobileVersion)refreshQuickBuild();
  for(const el of towerSelection.querySelectorAll('.tower-option')){
    const list=gameData.vouchers.filter(v=>v.type===el.dataset.id);
    const text=el.querySelector('p');
    if(!text.dataset.price)text.dataset.price=text.textContent;
    text.classList.toggle('voucher-price',!!list.length);
    text.textContent=list.length?'免费 ×'+list.length+' · Lv.'+list[0].level:text.dataset.price;
    const type=gameData.towerTypes.find(t=>t.id===el.dataset.id);
    const stats=list.length?levelStats(type,list[0].level):type;
    battleUI.shopModel(el,type.id,list[0]?.level||1);
    const lines=el.querySelectorAll('p');
    lines[1].textContent=supportLabel(type.id,list[0]?.level)||'伤害: '+stats.damage;
    lines[2].textContent='攻击间隔: '+stats.fireRate+' 秒';
    lines[3].textContent='射程: '+stats.range+' 格 · '+layerLabel(type.id);
    if(list.length)text.title='优先使用最高等级 · '+list.map(v=>'Lv.'+v.level).join('、');
    else text.removeAttribute('title');
  }
  command.refreshPrices(true);
}
function collectGift(box) {
  const g=gameData,index=g.gifts.indexOf(box);
  if(index<0)return;
  g.gifts.splice(index,1);
  g.vouchers.push({type:box.type,level:box.level});
  g.vouchers.sort((a,b)=>b.level-a.level);
  updateVoucherLabels();
  const card=towerSelection.querySelector('[data-id="'+box.type+'"]');
  if(card.hidden){towerSelection.dataset.filter='gift';refreshFilters(towerSelection)}
  card.click();
  if(!isMobileVersion)card.scrollIntoView({block:'nearest'});
  const type=g.towerTypes.find(t=>t.id===box.type);
  sessionNotice('已领取 '+type.name+' Lv.'+box.level+' · 选择空地免费建造，取消可保留额度');
}
function previewRange(type) {
  const voucher=bestVoucher(type.id);
  return attackRange(voucher?{...levelStats(type,voucher.level),type:type.id}:type);
}
function placeFreeTowers(freeTowerCount) {
  let n=0;
  while(n<freeTowerCount){
    const gift=chooseGiftTower();
    if(!gift)break;
    gameData.gifts.push({type:gift.tower.id,level:gift.level,x:gift.x,y:gift.y});
    n++;
  }
  return n;
}

function chooseGiftTower() {
  const level=giftLevel(gameData.currentWave);
  const g=gameData, {width,height}=g.gridSize, routes=mapConfigs[g.selectedMap].routes;
  const lanes=routes.map(route=>{
    const a=route[0],b=route.at(-1);
    const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)));
    return Array.from({length:steps+1},(_,i)=>({x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps}));
  });
  const counts=new Map(), occupied=new Set(g.blockedCells);
  for(const box of g.gifts)occupied.add(box.x+','+box.y);
  for(const v of [...g.gifts,...g.vouchers])counts.set(v.type,(counts.get(v.type)||0)+1);
  for (const t of g.towers) {
    counts.set(t.type,(counts.get(t.type)||0)+1);
    occupied.add(t.position.x+','+t.position.y);
  }
  for (const route of routes) for (const p of route) occupied.add(p.x+','+p.y);
  const cells=[];
  for (let y=0;y<height;y++) for(let x=0;x<width;x++)
    if (!occupied.has(x+','+y)) cells.push({x,y});
  if (!cells.length) return null;
  const types=g.towerTypes.filter(t=>recruitment.allowed(t.id)).sort((a,b)=>(counts.get(a.id)||0)-(counts.get(b.id)||0));
  for (const tower of types) {
    const r=levelStats(tower,level).range, r2=r*r, anti=tower.id==='anti-air', repair=tower.id==='repair';
    const lines=anti?lanes:routes;
    // 用射程圆在每行覆盖的格数计算有效面积，全图塔以整张地图为上限。
    const spans=[];
    let area=0;
    for (let dy=-Math.min(Math.floor(r),height);dy<=Math.min(r,height);dy++) {
      const half=Math.floor(Math.sqrt(r2-dy*dy));
      spans.push({dy,half});
      area+=2*half+1;
    }
    let best=null, high=-Infinity;
    for (const {x,y} of cells) {
      let inside=0;
      for (const {dy,half} of spans) if(y+dy>=0 && y+dy<height)
        inside+=1+Math.min(x,half)+Math.min(width-1-x,half);
      const coverage=inside/Math.min(area,width*height);
      if (coverage<.75) continue;
      let hits=0, lanesHit=0, fraction=0;
      for (const line of lines) {
        let n=0;
        for (const p of line) if ((p.x-x)**2+(p.y-y)**2<=r2) n++;
        if (n) lanesHit++;
        hits+=n;
        fraction+=n/line.length;
      }
      if (!hits) continue;
      const coreDistance=Math.min(...mapCores().map(c=>Math.hypot(c.x-x,c.y-y)));
      const score=repair ? coverage*8-coreDistance :
        2*coverage+(fraction+lanesHit)/lines.length-.001*coreDistance;
      if (score>high) {
        high=score;
        best={x,y,tower,level,coverage,hits};
      }
    }
    if (best) return best;
  }
  return null;
}

// 触发无尽模式特殊事件
function triggerEndlessEvent() {
  const waveSinceEndless = gameData.currentWave - gameData.waveSettings.maxBaseWave;

  // 每5波触发一次特殊事件
  if (waveSinceEndless > 0 && waveSinceEndless % gameData.endlessMode.eventInterval === 0) {
    const events = [
      { type: 'moneyBonus', name: '金钱奖励', color: '#10B981', weight: 15 },
      { type: 'healthBonus', name: '核心修复', color: '#3B82F6', weight: 12 },
      { type: 'towerBonus', name: '炮塔强化', color: '#F59E0B', weight: 10 },
      { type: 'monsterWave', name: '怪物潮', color: '#EF4444', weight: 10 },
      { type: 'goldRain', name: '金币雨', color: '#FFD700', weight: 8 },
      { type: 'monsterFrenzy', name: '怪物狂暴', color: '#DC2626', weight: 8 },
      { type: 'towerCooldown', name: '冷却缩减', color: '#8B5CF6', weight: 10 },
      { type: 'damageBoost', name: '伤害爆发', color: '#EC4899', weight: 10 },
      { type: 'shieldCore', name: '核心护盾', color: '#06B6D4', weight: 8 },
      { type: 'freeTowers', name: '免费炮塔', color: '#84CC16', weight: 6 },
      { type: 'monsterSlow', name: '怪物减速', color: '#14B8A6', weight: 10 },
      { type: 'criticalBoost', name: '暴击强化', color: '#F97316', weight: 8 },
      { type: 'healRain', name: '治疗雨', color: '#22C55E', weight: 8 },
      { type: 'monsterConfusion', name: '怪物混乱', color: '#A855F7', weight: 6 },
      { type: 'towerRange', name: '射程提升', color: '#6366F1', weight: 8 }
    ];

    const totalWeight = events.reduce((sum, e) => sum + e.weight, 0);
    let randomWeight = Math.random() * totalWeight;
    let selectedEvent = events[0];

    for (const event of events) {
      randomWeight -= event.weight;
      if (randomWeight <= 0) {
        selectedEvent = event;
        break;
      }
    }

    const event = selectedEvent;
    gameData.endlessMode.event = event.type;

    switch (event.type) {
      case 'moneyBonus': {
        const bonus = Math.min(600, 200 + waveSinceEndless * 4);
        earnGold(bonus);
        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: +${bonus}金钱`, event.color, 3);
        updateMoneyDisplay();
        break;
      }

      case 'healthBonus': {
        const heal = Math.min(20, 100 - gameData.coreHealth);
        gameData.coreHealth = Math.min(100, gameData.coreHealth + heal);
        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: +${heal}血量`, event.color, 3);
        updateGameInfo();
        break;
      }

      case 'towerBonus': {
        showFloatingText(9, 6, event.name + ' · 本波伤害和攻速 +10%', event.color, 3);
        break;
      }

      case 'monsterWave': {
        showFloatingText(9, 6, event.name + ' · 本波增援 15%，最多 120 只', event.color, 3);
        break;
      }

      case 'goldRain': {
        const goldCount = Math.min(24, 10 + Math.floor(waveSinceEndless / 5));
        const totalGold = Math.min(900, 300 + waveSinceEndless * 6);
        earnGold(totalGold);

        eventRain('gold_rain',goldCount,.1);

        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: +${totalGold}金币！`, event.color, 4);
        updateMoneyDisplay();
        break;
      }

      case 'monsterFrenzy': {
        showFloatingText(9, 6, event.name + ' · 本波移速 +15%，生命 −10%', event.color, 3);
        break;
      }

      case 'towerCooldown': {
        showFloatingText(9, 6, event.name + ' · 本波攻速 +20%', event.color, 3);
        break;
      }

      case 'damageBoost': {
        showFloatingText(9, 6, event.name + ' · 本波伤害 +25%', event.color, 3);
        break;
      }

      case 'shieldCore': {
        const shield = addCoreShield(30);
        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: 核心+${shield}护盾！`, event.color, 3);
        break;
      }

      case 'freeTowers': {
        const freeTowerCount = Math.min(3, Math.floor(2 + waveSinceEndless * 0.3));
        const towersPlaced = placeFreeTowers(freeTowerCount);
        if(towersPlaced)sessionNotice('地图出现 '+towersPlaced+' 个礼盒 · 点击领取 Lv.'+giftLevel(gameData.currentWave)+' 建造额度');
        break;
      }

      case 'monsterSlow': {
        showFloatingText(9, 6, event.name + ' · 本波移速 −10%', event.color, 3);
        break;
      }

      case 'criticalBoost': {
        showFloatingText(9, 6, event.name + ' · 本波普通伤害有 15% 概率翻倍', event.color, 3);
        break;
      }

      case 'healRain': {
        const healAmount = Math.min(30, 100 - gameData.coreHealth);
        gameData.coreHealth = Math.min(100, gameData.coreHealth + healAmount);

        eventRain('heal_rain',20,.15);

        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: +${healAmount}血量！`, event.color, 3);
        updateGameInfo();
        break;
      }

      case 'monsterConfusion': {
        showFloatingText(9, 6, event.name + ' · 本波怪物入场眩晕 1 秒', event.color, 3);
        break;
      }

      case 'towerRange': {
        showFloatingText(9, 6, event.name + ' · 本波射程 +1 格', event.color, 3);
        break;
      }
    }

    gameData.endlessMode.specialEvents.push({
      wave: gameData.currentWave,
      type: event.type,
      name: event.name
    });
  }
}

// 生成怪物
const eliteAffixes = [
  {id:'armored',name:'装甲',health:1.24,speed:1,reward:1.2},
  {id:'swift',name:'迅捷',health:.92,speed:1.28,reward:1.15},
  {id:'regenerator',name:'再生',health:1.08,speed:1,reward:1.25}
];

function makeEnemy(monsterData,wave,stats,eliteAffix,i,random=Math.random){
  const {health,speed,coreDamage}=stats,monsterType=monsterData.id,isElite=!!eliteAffix;
  return {
    id: `monster-${wave}-${Date.now()}-${i}`,
    type: monsterType,
    spawnWave: wave,
    name: isElite ? `${eliteAffix.name}精英${monsterData.name}` : monsterData.name,
    health: health,
    maxHealth: health,
    speed: speed,
    coreDamage: coreDamage,
    baseCoreDamage: coreDamage,
    pathIndex: 0,
    progress: 0,
    isFlying: monsterType === 'drone'||monsterType==='escort'||monsterType==='decoy',
    isStunned: false,
    isSlowed: false,
    isKnockedBack: false,
    knockbackDuration: 0,
    slowDuration: 0,
    isElite: isElite,
    eliteAffix: eliteAffix?.id || null,
    eliteAffixTimer: 0,
    reward: isElite ? Math.floor(monsterData.reward * gameData.waveSettings.eliteMonsterRewardMultiplier * eliteAffix.reward) : monsterData.reward,
    isInvulnerable: false,
    invulnerableDuration: 0,
    isBomberActivated: false,
    bomberTimer: 3 + random() * 4,
    healerTimer: 0,
    reaperTimer: 0,
    iceMageTimer: 0,
    ghostTimer: 0,
    ghostCooldown: 0,
    isGhostInvisible: false,
    poisonTimer: 0,
    summonTimer: 0,
    teleportTimer: 8,
    isSplit: false,
    vampireTimer: 0,
    shieldHealth: monsterType === 'shielder' ? shieldCapacity(health,wave) : 0,
    shieldRegenTimer: 0,
    isInitialMonster: true // 标记为初始生成的怪物
  };
}

function generateMonsters(random=Math.random) {
  const sim=frontier.practice?.rewind?null:frontier.practice;
  const isBossWave = gameData.currentWave === gameData.waveSettings.bossWave ||
    (gameData.currentWave % 20 === 0) ||
    (!gameData.waveSettings.endlessMode && gameData.currentWave===CAMPAIGN_WAVES);

  let scripted=sim?.roster||frontier.escort()||trials.current()||race.current()||voyage.current()||operations.roster();
  if(operations.milestone(gameData.currentWave))generateBoss();
  if((sim?.roster||sim?.voyage?.hard||sim?.trial)&&scripted?.boss&&Object.keys(scripted).length>1){
    generateBoss();
    const {boss,...escorts}=scripted;scripted=escorts;
  }
  if(sim?.gauntlet)generateBoss();
  if (scripted ? scripted.boss : sim?.type ? sim.type==='boss' : isBossWave) {
    generateBoss();
    return;
  }

  // 确定可用怪物类型
  let availableMonsters;
  if (gameData.currentWave <= 10) {
    availableMonsters = gameData.waveSettings.baseMonsters;
  } else if (gameData.currentWave < gameData.waveSettings.bossWave) {
    availableMonsters = gameData.waveSettings.allMonsters;
  } else {
    availableMonsters = gameData.waveSettings.allMonsters;
  }

  // 无尽模式设置

  let monsterCountMultiplier = 1;
  let eliteMonsterChance = 0;

  if (gameData.waveSettings.endlessMode) {
    // 计算波数乘数，基础波数后开始增加难度
    const waveOffset = Math.max(0, gameData.currentWave - gameData.waveSettings.maxBaseWave);

    monsterCountMultiplier = 1 + Math.min(waveOffset * 0.011, 1.4);
    eliteMonsterChance = Math.min(waveOffset * gameData.waveSettings.eliteMonsterChancePerWave, 0.25);
  }

  // 计算怪物数量
  let monsterCount = Math.min(5 + gameData.currentWave * 2, 50);

  // 无尽模式下增加怪物数量
  if (gameData.waveSettings.endlessMode) {
    const surge = gameData.endlessMode.event === 'monsterWave' ? 1.15 : 1;
    monsterCount = Math.min(Math.floor(monsterCount * monsterCountMultiplier * surge), gameData.waveSettings.maxMonsterCount);
  }

  // 设置当前波次的总怪物数
  if(scripted){
    availableMonsters=Object.keys(scripted);
    monsterCount=Object.values(scripted).reduce((sum,n)=>sum+n,0);
    eliteMonsterChance=0;
  }else if(sim){
    monsterCount=sim.count;
    if(sim.type)availableMonsters=[sim.type];
    else availableMonsters=gameData.waveSettings.allMonsters;
  }
  gameData.totalMonstersInWave += monsterCount;

  const extra=reinforcements.filter(m=>gameData.currentWave>=m.from);
  if(extra.length&&!sim?.type&&!scripted)availableMonsters=[...availableMonsters,...extra.map(m=>m.id)];
  // 按类型分组生成怪物，实现交错生成
  const monstersByType = {};
  availableMonsters.forEach(type => {
    monstersByType[type] = [];
  });

  // 第11至15波逐步引入特殊兵种。
  const specialChance = Math.min(1, (gameData.currentWave - 10) / 5);

  const roster=scripted&&availableMonsters.flatMap(id=>Array(scripted[id]).fill(id));
  // 生成怪物并按类型分组
  for (let i = 0; i < monsterCount; i++) {
    let monsterType;

    // 根据波次调整怪物类型概率
    if(roster)monsterType=roster[i];
    else if (gameData.currentWave <= 10 || (specialChance < 1 && random() >= specialChance)) {
      // 早期波次以普通怪物为主
      const rand = random();
      if (rand < 0.6) {
        monsterType = 'normal';
      } else if (rand < 0.85) {
        monsterType = 'fast';
      } else {
        monsterType = 'heavy';
      }
    } else if (gameData.currentWave <= 20) {
      // 中期波次怪物类型更加多样化
      const rand = random();
      if (rand < 0.25) {
        monsterType = 'normal';
      } else if (rand < 0.45) {
        monsterType = 'fast';
      } else if (rand < 0.6) {
        monsterType = 'heavy';
      } else if (rand < 0.7) {
        monsterType = 'shield';
      } else if (rand < 0.78) {
        monsterType = 'healer';
      } else if (rand < 0.85) {
        monsterType = 'drone';
      } else if (rand < 0.9) {
        monsterType = 'bomber';
      } else if (rand < 0.94) {
        monsterType = 'mech';
      } else if (rand < 0.97) {
        monsterType = 'thief';
      } else {
        // 稀有怪物类型（不含新增怪物）
        const rareTypes = ['charger', 'assassin', 'reaper', 'ice-mage'];
        monsterType = rareTypes[Math.floor(random() * rareTypes.length)];
      }
    } else {
      // 后期波次（20波后）：新增怪物出现概率随难度和波数增加
      const difficulty = gameData.difficulty;
      const waveOffset = gameData.currentWave - 20;

      // 根据难度调整新增怪物概率
      let newMonsterChance = 0.4; // 基础概率40%
      if (difficulty === 'normal') {
        newMonsterChance = 0.5;
      } else if (difficulty === 'hard') {
        newMonsterChance = 0.6;
      } else if (difficulty === 'hell') {
        newMonsterChance = 0.7;
      }

      // 根据波数增加概率（每10波增加5%）
      newMonsterChance += Math.min(0.2, waveOffset * 0.005);

      const rand = random();
      if (rand < 0.15) {
        monsterType = 'normal';
      } else if (rand < 0.3) {
        monsterType = 'fast';
      } else if (rand < 0.45) {
        monsterType = 'heavy';
      } else if (rand < 0.55) {
        monsterType = 'shield';
      } else if (rand < 0.65) {
        monsterType = 'healer';
      } else if (rand < 0.72) {
        monsterType = 'drone';
      } else if (rand < 0.78) {
        monsterType = 'bomber';
      } else if (rand < 0.84) {
        monsterType = 'mech';
      } else if (rand < 0.88) {
        monsterType = 'thief';
      } else {
        // 根据概率决定是否生成新增怪物
        if (random() < newMonsterChance) {
          // 生成新增怪物
          const newMonsterTypes = ['ghost', 'poisoner', 'summoner', 'teleporter', 'splitter', 'vampire', 'shielder', 'berserker'];
          monsterType = newMonsterTypes[Math.floor(random() * newMonsterTypes.length)];
        } else {
          // 生成原有稀有怪物
          const rareTypes = ['charger', 'assassin', 'reaper', 'ice-mage'];
          monsterType = rareTypes[Math.floor(random() * rareTypes.length)];
        }
      }
    }

    if (!roster && gameData.currentWave >= 15 && monsterType === 'normal' && random() < 0.35) {
      monsterType = random() < 0.5 ? 'carapace' : 'sprinter';
    }
    if(!roster && extra.length && i%9===4)monsterType=extra[(Math.floor(i/9)+gameData.currentWave)%extra.length].id;
    if(!roster&&!sim)monsterType=operations.formation(i)||monsterType;
    if(sim?.type)monsterType=sim.type;
    const monsterData = gameData.monsterTypes.find(m => m.id === monsterType);

    // 应用难度乘数和波数加成
    const difficulty = gameData.difficultySettings[gameData.difficulty];
    let {health, speed, coreDamage} = monsterStats(monsterData, gameData.currentWave, difficulty);

    if(sim?.voyage){
      const v=sim.voyage;
      health=Math.round(health*v.enemyPower*(v.hard?1.18+.15*v.r.land:1));
    }
    if(sim?.voyage?.r.land===2)speed*=.92;
    if(sim?.voyage?.r.land===1&&monsterType==='drone')speed*=.85;
    // 生成精英怪物
    let eliteAffix = null;
    if (gameData.waveSettings.endlessMode && random() < eliteMonsterChance) {
      eliteAffix = eliteAffixes[Math.floor(random()*eliteAffixes.length)];
      health *= gameData.waveSettings.eliteMonsterHealthMultiplier;
      health *= eliteAffix.health;
      speed *= gameData.waveSettings.eliteMonsterSpeedMultiplier * eliteAffix.speed;
      coreDamage = Math.round(coreDamage * 1.35);
    }

    const monster = makeEnemy(monsterData,gameData.currentWave,{health,speed,coreDamage},eliteAffix,i,random);

    // 对新波次生效，不重写场上旧怪物的状态。
    switch (gameData.endlessMode.event) {
      case 'monsterFrenzy':
        monster.speed *= 1.15;
        monster.health = monster.maxHealth = Math.round(monster.health * 0.9);
        break;
      case 'monsterSlow': monster.speed *= .9; break;
      case 'monsterConfusion':
        applyStun(monster,2);
        break;
    }
    if(gameData.rogue?.task?.id==='trial')monster.speed*=1.12;
    const sky=frontier.weather();
    if(sky===1)monster.speed*=.87;
    if(sky===2)monster.health=monster.maxHealth=Math.round(monster.maxHealth*.90);
    if(sky===3)monster.speed*=1.12;
    operations.tag(monster);
    if(!monstersByType[monsterType]){monstersByType[monsterType]=[];availableMonsters=[...availableMonsters,monsterType]}
    monstersByType[monsterType].push(monster);
  }

  // 交错生成怪物
  const monsterQueues = [];
  availableMonsters.forEach(type => {
    if (monstersByType[type].length > 0) {
      monsterQueues.push({
        type: type,
        queue: [...monstersByType[type]],
        interval: 300 + random() * 200 // 每个类型的生成间隔随机
      });
    }
  });

  if (monsterQueues.length) {
    const batch = {groups:monsterQueues, tick:0, time:0};
    if (spawnBatch(batch)) {
      if (gameData.endlessMode.active||sim?.gauntlet||sim?.race||sim?.voyage||sim?.duel) endlessQueues.add(batch);
      else normalQueues.add(batch);
    }
  }
}

// 普通波按现实时间出怪，无尽波按游戏时间。队列只保留可存档的数据。
function spawnBatch(batch) {
  // 按类型轮转。单条队列每个时隙只生成一只怪，保留多路线和提前开波。
  const groups=batch.groups;
  for (let i=0;i<groups.length;i++) {
    const group=groups[batch.tick++ % groups.length];
    if (!group.queue.length) continue;
    const monster=group.queue.shift();
    Object.assign(monster,spawnPosition(monster.spawnWave));
    operations.enter(monster);
    gameData.monsters.push(monster);
    gameData.monstersSpawned++;
    return groups.some(g=>g.queue.length);
  }
  return false;
}

// 生成BOSS
function generateBoss() {

  // 获取BOSS数据
  const bossData = gameData.monsterTypes.find(m => m.id === gameData.waveSettings.bossMonster);

  if (!bossData) {
    console.error('未找到BOSS数据:', gameData.waveSettings.bossMonster);
    return;
  }

  soundManager.playSound('bossAlertSound');

  // 应用难度乘数和波数加成
  const difficulty = gameData.difficultySettings[gameData.difficulty];
  let {health, speed, coreDamage} = monsterStats(bossData, gameData.currentWave, difficulty);
  const expedition=voyage.active();
  if(expedition?.hard)health=Math.round(health*(2+expedition.r.land*.75));

  // 创建BOSS
  const boss = {
    id: `boss-${Date.now()}`,
    type: gameData.waveSettings.bossMonster,
    spawnWave: gameData.currentWave,
    name: bossData.name,
    health: health,
    maxHealth: health,
    speed: speed,
    coreDamage: coreDamage,
    ...spawnPosition(),
    pathIndex: 0,
    progress: 0,
    isFlying: false,
    isStunned: false,
    isSlowed: false,
    isKnockedBack: false,
    knockbackDuration: 0,
    slowDuration: 0,
    isInvulnerable: false,
    invulnerableDuration: 0,
    summonTimer: 0,
    rocketTimer: 0,
    isInitialMonster: true // 标记为初始生成的怪物
  };

  frontier.boss(boss);operations.enter(boss);
  gameData.monsters.push(boss);
  fieldOps.alert('boss','首领入场');
  gameData.currentBoss = boss;

  // 设置BOSS波的波次追踪
  gameData.totalMonstersInWave++;
  gameData.monstersSpawned++;

  updateBossHealthBar();
}

// 以在场怪物为准，读档及提前开波都可重建血条。
function refreshBossAfterRemoval(monster) {
  if(monster.type===gameData.waveSettings.bossMonster)updateBossHealthBar();
}
// 血条仅在首次入场和全部退场时改变地图留白，血量变化不触发布局测量。
function bossBandHeight(){
  return bossHealthBar&&!bossHealthBar.classList.contains('hidden')?64:0;
}
function updateBossHealthBar() {
  const g=gameData,bosses=g.monsters.filter(m=>m.type===g.waveSettings.bossMonster && m.health>0);
  if(!bosses.includes(g.currentBoss))g.currentBoss=bosses.at(-1)||null;
  const visible=bosses.length>0;
  if(visible===bossHealthBar.classList.contains('hidden')){
    bossHealthBar.classList.toggle('hidden',!visible);
    resizeCanvas();
  }
  if(!visible){bossHealthBar.replaceChildren();return}
  const host=isMobileVersion?gameCanvas.closest('.game-content'):gameCanvas.parentNode;
  if(bossHealthBar.parentNode!==host)host.append(bossHealthBar);
  const columns=Math.min(bosses.length,isMobileVersion?2:3);
  bossHealthBar.style.setProperty('--columns',columns);
  bossHealthBar.classList.toggle('crowded',bosses.length>columns);
  while(bossHealthBar.children.length>bosses.length)bossHealthBar.lastElementChild.remove();
  const waves=new Set(),repeats=new Set();
  for(const boss of bosses){
    if(waves.has(boss.spawnWave))repeats.add(boss.spawnWave);
    waves.add(boss.spawnWave);
  }
  bosses.forEach((boss,i)=>{
    let row=bossHealthBar.children[i];
    if(!row) {
      row=document.createElement('div');
      row.className='boss-row';
      row.innerHTML='<i></i><b></b><span></span><small></small>';
      bossHealthBar.append(row);
    }
    const hp=Math.ceil(boss.health),max=Math.ceil(boss.maxHealth);
    operations.bossRow(row,boss);
    const hint=[invasion.status(boss),operations.partText(boss)].filter(Boolean).join(' · ');
    const route=monsterRoute(boss),end=route.at(-1),cores=mapCores();
    const core=cores.findIndex(p=>p.x===end.x&&p.y===end.y)+1;
    const left=Math.ceil(remainingDistance(boss));
    const key=[boss.spawnWave,hp,max,i,bosses.length,boss.form,hint,left,core,repeats.has(boss.spawnWave)].join('/');
    if(row.dataset.value===key)return;
    row.dataset.value=key;
    row.firstChild.style.transform='scaleX('+Math.min(1,boss.health/boss.maxHealth)+')';
    const repeated=repeats.has(boss.spawnWave);
    const title=boss.form||hint||'BOSS';
    row.dataset.form=boss.form||'';
    row.dataset.mark=(boss.form||'首').slice(0,1);
    row.children[1].textContent=title+' · '+(trials.active()?trials.label(boss.spawnWave):(boss.spawnWave??g.currentWave)+'波')+(repeated?' #'+(i+1):'');
    row.children[2].textContent=hp.toLocaleString('en-US')+' / '+max.toLocaleString('en-US');
    const pathText=Number.isFinite(left)?(cores.length>1&&core?core+' 号核心 · ':'距核心 ')+left+' 格':'';
    row.lastChild.textContent=[pathText,hint!==title?hint:''].filter(Boolean).join(' · ');
    row.title=[row.children[1].textContent,row.children[2].textContent,row.lastChild.textContent,boss.parts?'点击指定部位':''].filter(Boolean).join('\n');
    const warn=left<=5&&!row.classList.contains('imminent');
    row.classList.toggle('imminent',left<=5);
    if(warn&&bosses.length>1)bossHealthBar.scrollLeft=0;
  });
}

// 预览、点击和触摸统一以画布实际显示区域换算到渲染坐标。
function getGridPoint(pointer) {
  const rect = gameCanvas.getBoundingClientRect();
  const ratio = (!isMobileVersion && gameData.pixelRatio) || window.devicePixelRatio || 1;
  const cellSize = gameData.effectiveCellSize || gameData.cellSize;
  const x = (pointer.clientX - rect.left) * gameCanvas.width / rect.width / ratio;
  const y = (pointer.clientY - rect.top) * gameCanvas.height / rect.height / ratio;
  const mouseX = (x - gameData.gridOffset.x) / cellSize;
  const mouseY = (y - gameData.gridOffset.y) / cellSize;
  return { gridX: Math.floor(mouseX), gridY: Math.floor(mouseY), mouseX, mouseY };
}

function handleCanvasClick(event) {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;

  const { gridX, gridY } = getGridPoint(event);
  if (gridX >= 0 && gridX < gameData.gridSize.width && gridY >= 0 && gridY < gameData.gridSize.height) {
    // 检查是否在加农炮目标选择模式
    if (gameData.isHowitzerTargeting && gameData.selectedHowitzer) {
      console.log('  -> 加农炮目标选择模式');
      handleHowitzerTargetSelection(gridX, gridY);
      return;
    }

    // 检查是否在天之降诞目标选择模式
    if (gameData.isSkySkillActive) {
      console.log('  -> 天之降诞目标选择模式');
      executeSkySkill(gridX, gridY);
      return;
    }

    // 检查是否在风之涌动目标选择模式
    if (gameData.isWindSkillActive) {
      console.log('  -> 风之涌动目标选择模式');
      executeWindSkill(gridX, gridY);
      return;
    }

    // 检查是否在地之觉醒目标选择模式
    if (gameData.isEarthSkillActive) {
      console.log('  -> 地之觉醒目标选择模式');
      executeEarthSkill(gridX, gridY);
      return;
    }

    // 检查是否在冰之固结目标选择模式
    if (gameData.isIceSkillActive) {
      console.log('  -> 冰之固结目标选择模式');
      executeIceSkill(gridX, gridY);
      return;
    }

    if(operations.tap(gridX,gridY))return;
    const box=gameData.gifts?.find(b=>b.x===gridX && b.y===gridY);
    if(box){collectGift(box);return}

    // 检查是否点击了已有的炮塔
    const clickedTower = gameData.towers.find(tower => tower.position.x === gridX && tower.position.y === gridY);
    if (clickedTower) {
      console.log('  -> 点击了已有炮塔');
      // 显示炮塔信息
      showTowerInfo(clickedTower);
      return;
    }

    // 如果有选中的炮塔，尝试放置
    if (gameData.selectedTower) {
      console.log(`  -> 尝试放置炮塔，选中的炮塔类型: ${gameData.selectedTower}`);
      placeTower(gridX, gridY);
    } else {
      console.log('  -> 没有选中炮塔');
    }
  }
}

// 技能按原有逆序结算，统一刷新战报和成就，不为玩家击杀发放金币。
function strikeGroup(batch,monster,damage,color,meteor=false){
  if(monster.health<=0)return;
  const hit=damage*vulnerability(monster);
  fieldOps.hit(monster,reduceHealth(monster,hit),hit);
  const {x,y}=monster.position;
  const cell=Math.floor(x)+32*Math.floor(y);
  if(batch.cells.size<32 && !batch.cells.has(cell)){
    batch.cells.add(cell);
    if(gameData.displaySettings.showDamageNumbers)showFloatingText(x,y,'-'+Math.floor(hit),color);
    if(meteor)createHitEffect(x,y,'sky');
  }
  if(monster.health>0)return;
  if(monster.echo){if(!monster.separated)monster.twin.playerKill=true;batch.dead.push(monster);return}
  invasion.fallen(monster);
  if(gameData.endlessMode.active)gameData.endlessMode.totalKills++;
  batch.dead.push(monster);
  if(monster.type===gameData.waveSettings.bossMonster){batch.boss=true;frontier.relic(monster)}
  showMonsterDefeat(monster);
  handleKillStreak(monster,true);
}

function finishStrikes(batch){
  if(!batch.dead.length)return;
  compactDefeated(batch.dead);
  if(batchingFrame)awardsDirty=true;
  else checkAchievements();
  updateGameInfo();
  if(batch.boss)updateBossHealthBar();
  soundManager.playSound('enemyDieSound');
}

// 执行天之降诞技能
function executeSkySkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'sky');
  if (!skill) return;

  const damage = playerDamage(skill),radius=playerTargetRadius(skill);

  // 对3x3区域造成伤害
  const batch={dead:[],cells:new Set()};
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = monster.position.x - gridX;
    const dy = monster.position.y - gridY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < radius) {
      strikeGroup(batch,monster,damage,playerArt.tones.sky,true);
    }
  }
  finishStrikes(batch);

  // 创建陨石效果
  playerCast('sky',gridX,gridY,radius,.72);

  // 增加已选择数量
  gameData.skySkillSelections++;

  // 如果已经选择了3个地方，退出目标选择模式
  if (gameData.skySkillSelections >= 3) {
    gameData.isSkySkillActive = false;
    updatePauseVisibility();
    gameData.skySkillSelections = 0;
    showFloatingText(gridX, gridY, '天之降诞！', playerArt.tones.sky, 2);
  } else {
    showFloatingText(gridX, gridY, `陨石落下！剩余${3 - gameData.skySkillSelections}次`, playerArt.tones.sky, 2);
  }
}

// 执行风之涌动技能
function executeWindSkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'wind');
  if (!skill) return;

  const damage = playerDamage(skill);
  const pullRange = playerTargetRadius(skill);

  // 将一定范围内的怪物聚集到目标点
  const batch={dead:[],cells:new Set()};
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = gridX - monster.position.x;
    const dy = gridY - monster.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 只聚集一定范围内的怪物
    if (distance <= pullRange) {
      // 将怪物向目标点移动，保留一定的随机偏移
      const pullStrength = distance>.5 ? .7 : 0; // 聚集力度
      const offsetX = (frontier.combatRoll() - 0.5) * 0.8;
      const offsetY = (frontier.combatRoll() - 0.5) * 0.8;

      monster.position.x += pullStrength ? (dx / distance) * pullStrength + offsetX * 0.15 : 0;
      monster.position.y += pullStrength ? (dy / distance) * pullStrength + offsetY * 0.15 : 0;

      strikeGroup(batch,monster,damage,playerArt.tones.wind);
    }
  }
  finishStrikes(batch);

  // 创建风效果
  playerCast('wind',gridX,gridY,pullRange,.82);

  // 退出目标选择模式
  gameData.isWindSkillActive = false;
  updatePauseVisibility();

  showFloatingText(gridX, gridY, '风之涌动！', playerArt.tones.wind, 2);
}

// 确保位置在地图边界内
function clampPositionToMapBounds(x, y) {
  const maxX = gameData.gridSize.width - 1;
  const maxY = gameData.gridSize.height - 1;
  return {
    x: Math.max(0, Math.min(maxX, x)),
    y: Math.max(0, Math.min(maxY, y))
  };
}

// 计算沿路径向出生点方向移动后的位置
function moveTowardsSpawn(monster, distance) {
  if (monster.pathIndex <= 0) {
    return { x: monster.position.x, y: monster.position.y };
  }

  const route = monsterRoute(monster);
  let remainingDistance = distance;
  let currentPathIndex = monster.pathIndex;
  let currentProgress = monster.progress;
  let resultX = monster.position.x;
  let resultY = monster.position.y;

  while (remainingDistance > 0 && currentPathIndex > 0) {
    const currentPoint = route[currentPathIndex];
    const prevPoint = route[currentPathIndex - 1];

    const dx = prevPoint.x - currentPoint.x;
    const dy = prevPoint.y - currentPoint.y;
    const segmentLength = Math.sqrt(dx * dx + dy * dy);

    const distanceToPrevPoint = segmentLength * (1 - currentProgress);

    if (remainingDistance >= distanceToPrevPoint) {
      remainingDistance -= distanceToPrevPoint;
      currentPathIndex--;
      currentProgress = 0;
      resultX = prevPoint.x;
      resultY = prevPoint.y;
    } else {
      const moveRatio = remainingDistance / segmentLength;
      resultX = currentPoint.x + dx * moveRatio;
      resultY = currentPoint.y + dy * moveRatio;
      remainingDistance = 0;
    }
  }

  return clampPositionToMapBounds(resultX, resultY);
}

// 执行地之觉醒技能
function executeEarthSkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'earth');
  if (!skill) return;

  const pushRange = playerTargetRadius(skill);
  const pushDistance = 6 + (skill.level - 1) * 1; // 大幅增强击退距离
  const damage = playerDamage(skill);

  // 对一定范围内的怪物进行击退和伤害
  const batch={dead:[],cells:new Set()};
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = monster.position.x - gridX;
    const dy = monster.position.y - gridY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 只击退一定范围内的怪物
    if (distance <= pushRange) {
      if (distance<=.5 || monster.type === gameData.waveSettings.bossMonster) {
        // 中心和 Boss 只承受地震伤害。
      } else if (monster.isFlying) {
        // 空中单位：沿爆炸方向击退，但限制在地图边界内
        const newX = monster.position.x + (dx / distance) * pushDistance;
        const newY = monster.position.y + (dy / distance) * pushDistance;
        const clamped = clampPositionToMapBounds(newX, newY);
        monster.position.x = clamped.x;
        monster.position.y = clamped.y;
      } else {
        // 地面单位：沿路径向出生点方向移动，最多到出生点
        const newPos = moveTowardsSpawn(monster, pushDistance);
        monster.position.x = newPos.x;
        monster.position.y = newPos.y;

        // 更新路径索引
        const oldPathIndex = monster.pathIndex;
        const route = monsterRoute(monster);
        for (let j = 0; j < route.length; j++) {
          const pathPoint = route[j];
          const distToPathPoint = Math.sqrt(
            Math.pow(monster.position.x - pathPoint.x, 2) +
            Math.pow(monster.position.y - pathPoint.y, 2)
          );
          if (distToPathPoint < 0.5) {
            monster.pathIndex = j;
            monster.progress = 0;
            break;
          }
        }
      }

      strikeGroup(batch,monster,damage,playerArt.tones.earth);
    }
  }
  finishStrikes(batch);

  // 创建地震波效果
  playerCast('earth',gridX,gridY,pushRange,.85);

  // 退出目标选择模式
  gameData.isEarthSkillActive = false;
  updatePauseVisibility();

  showFloatingText(gridX, gridY, '地之觉醒！', playerArt.tones.earth, 2);
}

// 执行冰之固结技能
function executeIceSkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'ice');
  if (!skill) return;

  const freezeDuration = 4 + (skill.level - 1) * 1;
  const freezeRange = playerTargetRadius(skill);

  // 对一定范围内的怪物进行冻结
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = monster.position.x - gridX;
    const dy = monster.position.y - gridY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 只冻结一定范围内的怪物
    if (distance <= freezeRange) {
      monster.isFrozen = true;
      monster.frozenDuration = Math.max(monster.frozenDuration || 0,freezeDuration);
    }
  }

  // 创建冰冻范围特效
  playerCast('ice',gridX,gridY,freezeRange,.85);

  // 退出目标选择模式
  gameData.isIceSkillActive = false;
  updatePauseVisibility();

  showFloatingText(gridX, gridY, '冰之固结！', playerArt.tones.ice, 2);
}

// 按真实时间播放，每次施法只记录位置与范围，无需为每个粒子建立对象。
function playerCast(kind,x,y,radius,seconds) {
  gameData.effects.push({type:'player_cast',kind,x,y,radius,lifetime:seconds,maxLifetime:seconds});
}

function createLightBeamEffect(x,y) {
  playerCast('life',x,y,.65,.48);
}

// 创建终极信任特效
function createUltimateEffect(damage) {
  // 三道波纹共享命中记录，同一怪物每次施法只结算一次。
  const damagedMonsters=new Set();
  for (let wave=0; wave<3; wave++) {
    const lifetime=1.5+wave*.3;
    gameData.effects.push({
      type:'ultimate_wave',x:-2-wave*2,y:0,targetX:gameData.gridSize.width+2,
      lifetime,maxLifetime:lifetime,wave,damage,damagedMonsters
    });
  }
}

// 处理加农炮目标选择
function handleHowitzerTargetSelection(gridX, gridY) {
  // 如果已经选择了目标格子，确认发射
  if (gameData.selectedTargetCell &&
      gameData.selectedTargetCell.x === gridX &&
      gameData.selectedTargetCell.y === gridY) {
    // 发射加农炮
    fireHowitzer(gameData.selectedHowitzer, gridX, gridY);

    // 退出目标选择模式
    gameData.isHowitzerTargeting = false;
    updatePauseVisibility();
    gameData.selectedHowitzer = null;
    gameData.selectedTargetCell = null;
  } else {
    // 选择目标格子
    gameData.selectedTargetCell = { x: gridX, y: gridY };

    // 显示确认提示
    showFloatingText(gridX, gridY, '点击确认发射', '#F59E0B', 2);
  }
}

// 发射加农炮
function fireHowitzer(tower, targetX, targetY) {
  recordShot(tower, { x: targetX, y: targetY });
  // 设置冷却时间
  if(tower.supportDamageMultiplier>1)autoAuraFor(tower,'amplifier');
  if(tower.supportHasteMultiplier>1)autoAuraFor(tower,'beacon');
  tower.cooldown = tower.fireRate;
  autoCastSkills(tower);

  // 创建炮弹
  const projectile = {
    type: 'howitzer',
    towerType: 'howitzer',
    damage: shotDamage(tower),
    position: { ...tower.position },
    target: { x: targetX, y: targetY },
    speed: 3, // 格/秒
    tower: tower
  };

  gameData.projectiles.push(projectile);

  // 显示发射提示
  showFloatingText(tower.position.x, tower.position.y, '发射！', '#F59E0B');
}

// 处理画布鼠标移动
function handleCanvasMouseMove(event) {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;

  const { gridX, gridY, mouseX, mouseY } = getGridPoint(event);
  let hoveredMonster = null;
  for (const monster of gameData.monsters) {
    const dx = monster.position.x - mouseX;
    const dy = monster.position.y - mouseY;
    if (dx*dx+dy*dy < .36) {
      hoveredMonster = monster;
      break;
    }
  }

  if (hoveredMonster) {
    if (gameData.hoverMonster !== hoveredMonster) {
      gameData.hoverMonster = hoveredMonster;
      gameData.hoverMonsterStartTime = Date.now();
    }
  } else {
    gameData.hoverMonster = null;
    gameData.hoverMonsterStartTime = 0;
  }

  // 检查是否在网格范围内
  if (gridX >= 0 && gridX < gameData.gridSize.width && gridY >= 0 && gridY < gameData.gridSize.height) {
    gameData.selectedCell = { x: gridX, y: gridY };

    // 检查该位置是否有塔
    const towerAtPosition = gameData.towers.find(t => t.position.x === gridX && t.position.y === gridY);

    if (towerAtPosition) {
      if (gameData.hoverTower !== towerAtPosition) {
        gameData.hoverTower = towerAtPosition;
        gameData.hoverStartTime = Date.now();
      }
      gameData.buildHoverStartTime = 0;
      gameData.lastBuildCell = null;
    } else {
      gameData.hoverTower = null;
      gameData.hoverStartTime = 0;

      // 在建造模式下，记录鼠标停留时间
      if (gameData.selectedTower && typeof gameData.selectedTower === 'string') {
        const currentCellKey = `${gridX},${gridY}`;
        if (gameData.lastBuildCell !== currentCellKey) {
          gameData.buildHoverStartTime = Date.now();
          gameData.lastBuildCell = currentCellKey;
        }
      } else {
        gameData.buildHoverStartTime = 0;
        gameData.lastBuildCell = null;
      }
    }
  } else {
    clearCanvasHover();
  }
}

function clearCanvasHover() {
  gameData.selectedCell = null;
  gameData.hoverTower = null;
  gameData.hoverStartTime = 0;
  updateTowerReadout();
  gameData.hoverMonster = null;
  gameData.hoverMonsterStartTime = 0;
  gameData.buildHoverStartTime = 0;
  gameData.lastBuildCell = null;
}

function handleCanvasRightClick(event) {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;
  if (event.target !== gameCanvas && !gameData.selectedTower && !gameData.isHowitzerTargeting &&
      !gameData.isSkySkillActive && !gameData.isWindSkillActive &&
      !gameData.isEarthSkillActive && !gameData.isIceSkillActive) return;

  event.preventDefault();
  clearCanvasHover();
  clearBuildChoice();

  if (gameData.isHowitzerTargeting) {
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '已取消', '#EF4444', 2);
  }
  gameData.isHowitzerTargeting = false;
  gameData.selectedHowitzer = null;
  gameData.selectedTargetCell = null;
  gameData.skySkillSelections = 0;
  gameData.isSkySkillActive = gameData.isWindSkillActive = false;
  gameData.isEarthSkillActive = gameData.isIceSkillActive = false;
  updatePauseVisibility();
}

// 切换到选点模式只取消建造预览，不消耗免费额度。
function clearBuildChoice(){
  gameData.selectedTower=null;
  const card=towerSelection?.querySelector('.tower-option.selected');
  if(card){card.classList.remove('selected');card.setAttribute('aria-pressed','false')}
}

// 放置炮塔
function placeTower(x, y, batch=false) {
  if(x<0 || x>=gameData.gridSize.width || y<0 || y>=gameData.gridSize.height || gameData.gifts?.some(b=>b.x===x && b.y===y))return;
  console.log(`尝试放置炮塔在 (${x}, ${y})`);

  // 检查是否是禁止放置区域
  if (gameData.blockedCells.has(`${x},${y}`)) {
    console.log(`  -> 禁止放置区域`);
    showFloatingText(x, y, '禁止放置！', '#EF4444');
    return;
  }

  // 检查是否已经有炮塔
  const towerExists = gameData.towers.some(tower => tower.position.x === x && tower.position.y === y);
  if (towerExists) {
    console.log(`  -> 已有炮塔`);
    showFloatingText(x, y, '已有炮塔！', '#EF4444');
    return;
  }

  // 检查路径是否被阻挡
  if (!isPathValid(x, y)) {
    console.log(`  -> 阻挡路径`);
    showFloatingText(x, y, '阻挡路径！', '#EF4444');
    return;
  }

  console.log(`  -> 可以放置`);

  // 获取炮塔数据
  const towerData = gameData.towerTypes.find(t => t.id === gameData.selectedTower);
  if (!towerData||!recruitment.allowed(towerData.id)) return;

  // 检查金钱是否足够
  const voucher=bestVoucher(towerData.id);
  const paid=voucher?0:towerData.price;
  if (gameData.money < paid) {
    showInsufficientFunds(towerData.price);
    return;
  }

  // 创建炮塔
  const tower = {
    id: `tower-${Date.now()}-${x}-${y}`,
    type: towerData.id,
    baseStats: { ...towerData },
    name: towerData.name,
    range: towerData.range,
    damage: towerData.damage,
    fireRate: towerData.fireRate,
    invested: paid,
    price: towerData.price,
    special: towerData.special,
    position: { x, y },
    level: 1,
    fireTimer: 0,
    isFrozen: false,
    health: baseTowerHealth,
    maxHealth: baseTowerHealth
  };

  // 为加农炮添加冷却时间属性
  if (tower.type === 'howitzer') {
    tower.cooldown = 0; // 初始冷却时间为0，可以立即使用
  }

  // 扣除金钱
  if(voucher){
    upgradeBy(tower,voucher.level-1);
    gameData.vouchers.splice(gameData.vouchers.indexOf(voucher),1);
    if(!batch)updateVoucherLabels();
    clearBuildChoice();
  }
  gameData.money -= paid;
  if(!batch)updateGameInfo();

  // 添加炮塔
  gameData.towers.push(tower);
  fieldOps.placed(tower,voucher,batch);
  if(!batch){
    soundManager.playSound('towerPlaceSound');
    updateSupportAuras();
    updateSkillSelection();
    if(gameData.isPaused)showBattleIntel();
    fieldOps.refreshCurrent?.();
  }

  // 更新统计
  gameData.gameStats.towersBuilt++;
  const a=gameData.achievements;
  a.builtTypes ??= [];
  if(!a.builtTypes.includes(tower.type))a.builtTypes.push(tower.type);
  a.towerTypesBuilt=a.builtTypes.length;
  a.maxTowersBuilt=Math.max(a.maxTowersBuilt,gameData.gameStats.towersBuilt);
  if(gameData.currentWave<5 && gameData.gameStats.towersBuilt>=10)a.earlyTowerBuilder=1;
  checkAchievements();
  gameData.gameStats.moneySpent += paid;

  // 添加到阻挡单元格
  gameData.blockedCells.add(`${x},${y}`);
  if(campaign.planning)campaign.refresh();
  if(!batch&&trials.active())trials.brief();
}

// 检查路径是否有效
function isPathValid(x, y) {
  // 检查是否在禁止放置区域
  if (gameData.blockedCells.has(`${x},${y}`)) {
    return false;
  }

  // 检查是否阻挡路径（简单检查）
  return !gameData.path.some(point => point.x === x && point.y === y);
}

function supportsAim(tower) {
  return !supportTowers.has(tower.type)&&!['magnetic','howitzer'].includes(tower.type);
}

// 防空炮只能攻击无人机，双用途炮塔才需要在空中与地面之间取舍。
function supportsMode(tower,mode) {
  if(!supportsAim(tower)||!orders.compatible(tower,mode))return false;
  if(mode==='boss')return tower.type!=='anti-air';
  if(mode==='air')return tower.type!=='anti-air'&&airTowers.has(tower.type);
  return true;
}

function syncAimPanel(tower) {
  const panel = document.getElementById('aim-panel');
  panel.hidden = !supportsAim(tower);
  if (panel.hidden) return;
  const mode = tower.targetMode || 'nearest';
  orders.sync(tower);
  document.getElementById('aim-hint').hidden=mode!=='boss'&&mode!=='air'&&mode!=='medic'&&mode!=='elite'&&!mode.startsWith('unit-');
  for (const button of panel.querySelectorAll('[data-aim]')) {
    const hidden=!supportsMode(tower,button.dataset.aim);
    if(button.hidden!==hidden)button.hidden=hidden;
    const pressed = String(mode === button.dataset.aim);
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed',pressed);
  }
}

function setAim(event) {
  const button=event.target.closest('button');
  const tower=gameData.selectedTowerForInfo;
  if (!button || !tower || !supportsAim(tower)) return;
  const status=document.getElementById('aim-status');
  if (button.dataset.aim) {
    if(!supportsMode(tower,button.dataset.aim))return;
    tower.targetMode=button.dataset.aim;
    syncAimPanel(tower);
    status.textContent='已设置此塔';
    return;
  }
  let count=0;
  for (const other of gameData.towers) {
    if (!supportsMode(other,tower.targetMode) || (button.dataset.apply==='same' && other.type!==tower.type)) continue;
    other.targetMode=tower.targetMode || 'nearest';
    count++;
  }
  status.textContent='已应用到 '+count+' 座塔';
}

// 显示炮塔信息
function showTowerInfo(tower) {
  const header=document.querySelector('.tower-info-header');
  const skin=operations.skin(tower.type);
  const model=[tower.type,tower.level,skin,tower.branch,tower.mastery].join('-');
  if (header.dataset.model!==model) {
    header.dataset.model=model;
    header.querySelector('.unit-icon')?.remove();
    header.prepend(unitArt.icon('tower',tower.type,tower.level,skin,tower));
  }
  // 存储当前选中的炮塔（用于查看信息）
  if (gameData.selectedTowerForInfo !== tower) {
    document.getElementById('aim-status').textContent = '选择后立即生效';

    document.querySelector('.tower-info-body').scrollTop=0;
  }
  gameData.selectedTowerForInfo = tower;
  syncAimPanel(tower);
  frontier.panel(tower);

  // 设置炮塔信息
  towerInfoName.textContent = tower.name;
  towerInfoLevel.textContent = tower.maxHealth
    ? tower.level + '/' + MAX_TOWER_LEVEL + ' · 耐久 ' + Math.ceil(tower.health) + '/' + tower.maxHealth + (tower.guardTime > 0 ? ' · 保护中' : '')
    : tower.level;
  towerInfoRange.textContent = attackRange(tower);
  towerInfoDamage.textContent = tower.type === 'repair' ? '治疗 +' + Math.round(repairAmount(tower.level)) : Number(shotDamage(tower).toFixed(2));
  const passive=supportTowers.has(tower.type)&&tower.type!=='repair';
  towerInfoDamage.parentElement.querySelector('strong').textContent=supportTowers.has(tower.type)?'效果':'伤害';
  if(passive)towerInfoDamage.textContent=supportLabel(tower.type,tower.level,tower.skillActive,tower);
  towerInfoFireRate.parentElement.hidden=passive;
  towerInfoFireRate.textContent=Number((tower.fireRate/((tower.supportHasteMultiplier||1)*frontier.rate(tower))).toFixed(3));
  if (tower.type === 'repair') {
    const rank = repairTeam().indexOf(tower);
    const role = rank<0 ? '冻结中' : rank>2 ? '建筑维修' : '核心治疗效率 ' + [100,50,25][rank] + '%';
    const limit = tower.skillActive ? 45 : 30;
    towerInfoSpecial.textContent = role + ' · 本轮剩余 ' + Math.max(0,limit-gameData.repairUsed).toFixed(1) + ' 点 · 每次维修 ' + Math.round(40*repairAmount(tower.level)*(tower.repairMultiplier||1)*frontier.repair(tower)) + ' 耐久。' + tower.special;
  } else if(tower.type==='capacitor') {
    towerInfoSpecial.textContent='蓄力 '+Math.round(chargeRatio(tower)*100)+'% · '+tower.special;
  } else if(tower.type==='hunter') {
    towerInfoSpecial.textContent='追猎 '+(tower.skillActive?5:tower.focusStacks||0)+'/5 · '+tower.special;
  } else if (tower.type === 'poison') {
    towerInfoSpecial.textContent = tower.special.replace('12点', poisonDose(tower)+'点');
  } else towerInfoSpecial.textContent = gameData.towerTypes.find(t=>t.id===tower.type)?.special||tower.special;
  if(tower.silenceUntil>gameData.skillClock)towerInfoSpecial.textContent+=tower.movingUntil>gameData.skillClock?' · 搬迁中':' · 技能受干扰';
  if(tower.jamUntil>gameData.skillClock)towerInfoSpecial.textContent+=' · 干扰减速 '+Math.ceil((tower.jamUntil-gameData.skillClock)/1000)+' 秒';
  if(tower.supportDamageReduction>0)towerInfoSpecial.textContent+=' · 穹顶减伤 '+Math.round(100*tower.supportDamageReduction)+'%';
  if(tower.squadMask)towerInfoSpecial.textContent+=' · 编队 '+squadLetters(tower.squadMask).join(' / ');

  const synergy=links.hints(tower);
  if(synergy)towerInfoSpecial.textContent+=' · 可协同 '+synergy;
  // 显示建筑技能等级（如果该炮塔类型有对应的建筑技能）
  const skill = gameData.skills.find(s => s.id === tower.type);
  const skillLevelContainer = document.getElementById('tower-skill-level-container');
  const skillLevelSpan = document.getElementById('tower-skill-level');
  const skillDescriptionContainer = document.getElementById('tower-skill-description-container');
  const skillDescriptionSpan = document.getElementById('tower-skill-description');
  const skillUpgradeCostSpan = document.getElementById('tower-skill-upgrade-cost');
  if (skill) {
    skillLevelContainer.style.display = 'block';
    skillLevelSpan.textContent = skill.level;
    skillDescriptionContainer.style.display = 'block';
    skillDescriptionSpan.textContent = skill.description;
    const skillUpgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));
    if (skillUpgradeCostSpan) {
      skillUpgradeCostSpan.textContent = skill.level>=5?'已满级':`升级 ${skillUpgradeCost} 金币`;
    }
  } else {
    skillLevelContainer.style.display = 'none';
    skillDescriptionContainer.style.display = 'none';
    if (skillUpgradeCostSpan) {
      skillUpgradeCostSpan.textContent = '';
    }
  }

  // 计算升级费用
  const upgradeCostValue = towerUpgradeCost(tower);
  upgradeCost.textContent = upgradeCostValue;

  const upgrade10CostValue = towerUpgradeCost(tower, 10);
  const upgrade10Cost = document.getElementById('upgrade10-cost');
  if (upgrade10Cost) {
    upgrade10Cost.textContent = upgrade10CostValue;
  }

  const left = MAX_TOWER_LEVEL - tower.level;
  for (const id of ['upgrade-tower','upgrade10-tower']) {
    const btn = document.getElementById(id);
    btn.classList.toggle('level-limit', left <= 0);
    btn.disabled=left<=0;
    const label=left<=0?'已满级':id==='upgrade-tower'?'升级':'升 '+Math.min(10,left)+' 级';
    btn.querySelector('b').textContent=label;
    btn.setAttribute('aria-label',left<=0?label:label+'，花费 '+btn.querySelector('span').textContent+' 金币');
    btn.querySelector('span').hidden = left <= 0;
  }
  // 计算出售金额
  const sellAmountValue = towerRefund(tower);
  battleUI.upgradePreview(tower,upgradeCostValue,upgrade10CostValue);
  sellAmount.textContent = sellAmountValue;
  document.getElementById('sell-tower').setAttribute('aria-label','出售，获得 '+sellAmountValue+' 金币');

  // 显示炮塔信息界面
  towerInfoScreen.classList.remove('hidden');

  // 如果是加农炮，添加发射按钮
  const towerInfoButtons = document.querySelector('.tower-info-buttons');
  let fireButton = document.getElementById('fire-howitzer');

  if (tower.type === 'howitzer') {
    // 如果按钮不存在，创建新按钮
    if (!fireButton) {
      fireButton = document.createElement('button');
      fireButton.id = 'fire-howitzer';
      fireButton.className = 'tower-info-button fire-button';
      towerInfoButtons.appendChild(fireButton);
    }

    // 更新按钮状态
    if (tower.cooldown <= 0) {
      fireButton.textContent = '发射';
      fireButton.style.cursor = 'pointer';
      fireButton.onclick = (event) => {
        startHowitzerTargeting(tower);
        // 阻止事件冒泡，防止触发出售按钮
        event.stopPropagation();
      };
    } else {
      fireButton.textContent = `冷却中: ${Math.ceil(tower.cooldown)}秒`;
      fireButton.style.cursor = 'not-allowed';
      fireButton.onclick = null;
    }
  } else if (fireButton) {
    // 如果不是加农炮，移除发射按钮
    fireButton.remove();
  }
}

// 关闭炮塔信息界面
function closeTowerInfo() {
  fieldOps.refreshUndo();
  towerInfoScreen.classList.add('hidden');
  gameData.selectedTowerForInfo = null;

  // 移除加农炮发射按钮
  const fireButton = document.getElementById('fire-howitzer');
  if (fireButton) {
    fireButton.remove();
  }

  // 退出加农炮目标选择模式
  gameData.isHowitzerTargeting = false;
  updatePauseVisibility();
  gameData.selectedHowitzer = null;
  gameData.selectedTargetCell = null;
}

// 处理升十级按钮点击
function handleUpgrade10Click() {
  console.log('升十级按钮被点击');

  if (!gameData.selectedTowerForInfo) {
    console.log('没有选中炮塔');
    return;
  }

  const tower = gameData.selectedTowerForInfo;
  console.log('当前选中炮塔:', tower, '当前等级:', tower.level);

  if (tower.level >= MAX_TOWER_LEVEL) return;
  const totalCost = towerUpgradeCost(tower, 10);

  console.log('升级十级总费用:', totalCost, '当前金钱:', gameData.money);

  // 检查金钱是否足够
  if (gameData.money < totalCost) {
    showInsufficientFunds(totalCost);
    return;
  }

  // 扣除金钱
  gameData.money -= totalCost;
  gameData.gameStats.moneySpent += totalCost;
  tower.invested = (tower.invested ?? tower.price) + totalCost;
  console.log('扣除金钱:', totalCost, '剩余金钱:', gameData.money);

  upgradeBy(tower, 10);
  recordUpgrade(tower);
  updateGameInfo();
  showTowerInfo(tower);
  showFloatingText(tower.position.x, tower.position.y, '升至 ' + tower.level + ' 级', '#10B981');
  soundManager.playSound('towerUpgradeSound');
  soundManager.playSound('buttonClickSound');
}

// 开始加农炮目标选择
function startHowitzerTargeting(tower) {
  // 检查是否可以发射
  if (tower.cooldown > 0) {
    showFloatingText(tower.position.x, tower.position.y - 2, '冷却中...', '#EF4444', 2);
    return;
  }

  // 关闭炮塔信息界面
  closeTowerInfo();

  // 进入目标选择模式
  clearBuildChoice();
  gameData.isHowitzerTargeting = true;
  updatePauseVisibility();
  gameData.selectedHowitzer = tower;
  gameData.selectedTargetCell = null;

  // 显示目标选择提示
  showFloatingText(tower.position.x, tower.position.y - 2, isMobileVersion?'连续点两次目标格发射':'点击选择目标，右键取消', '#F59E0B', 3);
}

// 升级炮塔
function upgradeTower() {
  if (!gameData.selectedTowerForInfo) return;

  const tower = gameData.selectedTowerForInfo;
  if (tower.level >= MAX_TOWER_LEVEL) return;
  const upgradeCostValue = towerUpgradeCost(tower);

  // 检查金钱是否足够
  if (gameData.money < upgradeCostValue) {
    showInsufficientFunds(upgradeCostValue);
    return;
  }

  // 扣除金钱
  gameData.money -= upgradeCostValue;
  gameData.gameStats.moneySpent += upgradeCostValue;
  tower.invested = (tower.invested ?? tower.price) + upgradeCostValue;
  updateGameInfo();

  upgradeBy(tower, 1);
  recordUpgrade(tower);

  // 更新炮塔信息
  showTowerInfo(tower);
}

// 出售炮塔
function sellTower() {
  if (!gameData.selectedTowerForInfo) return;

  const tower = gameData.selectedTowerForInfo;
  if(!gameData.towers.includes(tower))return;
  const sellAmountValue = towerRefund(tower);

  // 添加金钱
  gameData.money += sellAmountValue;
  soundManager.playSound('sellSound');
  checkAchievements();
  updateGameInfo();

  // 从阻挡单元格中移除
  gameData.blockedCells.delete(`${tower.position.x},${tower.position.y}`);

  // 移除炮塔
  const index = gameData.towers.indexOf(tower);
  if (index !== -1) {
    fieldOps.retire(tower);
    gameData.towers.splice(index, 1);
    fieldOps.refreshUndo();
    updateSupportAuras();
    updateSkillSelection();
    if(gameData.isPaused)showBattleIntel();
    fieldOps.refreshCurrent?.();
  }

  if(campaign.planning)campaign.refresh();
  // 隐藏炮塔信息界面
  towerInfoScreen.classList.add('hidden');
  gameData.selectedTowerForInfo = null;
  gameData.buildHoverStartTime = 0;
}

// 更新游戏信息
function hudText(node,value){
  if(node.textContent!==value)node.textContent=value;
}
function updateGameInfo() {
  if(campaign.planning)campaign.refresh();
  if(batchingFrame){infoDirty=true;return}
  if(gameData.isPaused&&trials.active())trials.brief();
  hudText(difficultyDisplay,operations.mode()==='classic'?getDifficultyName(gameData.difficulty):command.name(operations.mode()));

  // 无尽模式显示 ∞
  const waveDisplayText = gameData.waveSettings.endlessMode
    ? `${gameData.currentWave} (∞)`
    : gameData.currentWave+'/'+(frontier.practice?.waves??(operations.last()||CAMPAIGN_WAVES));
  hudText(waveDisplay,trials.active()?trials.number()+'/'+trials.active().waves.length:waveDisplayText);

  hudText(moneyDisplay,String(gameData.money));
  command.refreshPrices();
  const gold=operations.mode()==='gold';
  const moneyLabel=moneyDisplay.parentNode;
  moneyLabel.dataset.standardLabel??=moneyLabel.dataset.label||'金币';
  const goldLabel=gold?'金箱 '+((gameData.operation.goldKills||0)%25)+'/25':moneyLabel.dataset.standardLabel;
  if(moneyLabel.dataset.label!==goldLabel)moneyLabel.dataset.label=goldLabel;

  // 显示核心血量和护盾
  const shieldText = gameData.coreShield > 0 ? ` (+${gameData.coreShield.toFixed(1)})` : '';
  const label=mapCores().length>1?'共享生命':'核心生命';
  if(coreHealthDisplay.parentNode.dataset.label!==label)coreHealthDisplay.parentNode.dataset.label=label;
  hudText(coreHealthDisplay,gameData.coreHealth.toFixed(1)+shieldText);

  // 显示/隐藏无尽模式统计
  if (gameData.endlessMode.active&&!trials.active()) {
    endlessStats.classList.remove('hidden');
    hudText(endlessKills,String(gameData.endlessMode.totalKills));
  } else {
    endlessStats.classList.add('hidden');
  }

}

// 帧率独立于金币、护盾等事件，每秒采样更新。
function updateFPSDisplay() {
  if (gameData.fps) {
    fpsDisplay.textContent = `${gameData.fps}`;
    // 根据FPS改变颜色
    if (gameData.fps >= 50) {
      fpsStats.style.color = '#10B981';
    } else if (gameData.fps >= 30) {
      fpsStats.style.color = '#F59E0B';
    } else {
      fpsStats.style.color = '#EF4444';
    }
  }
}

// 更新金钱显示
function updateMoneyDisplay() {
  if(gameData.isPaused&&trials.active())trials.brief();
  hudText(moneyDisplay,String(gameData.money));
  command.refreshPrices();
}

// 执行玩家技能效果
function addCoreShield(amount) {
  const gain = Math.max(0,Math.min(amount, CORE_SHIELD_CAP - gameData.coreShield));
  gameData.coreShield += gain;
  return gain;
}

function executePlayerSkill(skill) {
  const effectMultiplier = 1 + (skill.level - 1) * 0.25;

  // 更新统计
  gameData.gameStats.skillsUsed++;
  if(gameData.isPaused&&trials.active())trials.brief();
  recordCast('player-',skill.id);
  soundManager.playSound('skillSound');

  switch (skill.id) {
    case 'force':
      gameData.forceMultiplier = 1 + effectMultiplier;
      gameData.forceUntil = gameData.skillClock + 10000;
      playerCast('force',0,0,1,.95);
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '力之涌现！伤害提升！', playerArt.tones[skill.id], 2);
      break;

    case 'sky':
      gameData.isSkySkillActive = true;
      updatePauseVisibility();
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择陨石落点！', playerArt.tones[skill.id], 3);
      break;

    case 'earth':
      gameData.isEarthSkillActive = true;
      updatePauseVisibility();
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择地震中心！', playerArt.tones[skill.id], 3);
      break;

    case 'water': {
      const healAmount = 40 * effectMultiplier;
      const shieldAmount = 20 * effectMultiplier;
      gameData.coreHealth = Math.min(100, gameData.coreHealth + healAmount);
      addCoreShield(shieldAmount);
      updateGameInfo();
      for (const core of mapCores()) playerCast('water',core.x,core.y,1.35,1);
      showFloatingText(mapCores()[0].x, mapCores()[0].y, `+${Math.floor(healAmount)}`, '#10B981', 2);
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '水之生灵！', playerArt.tones[skill.id], 2);
      break;
    }

    case 'wind':
      gameData.isWindSkillActive = true;
      updatePauseVisibility();
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择聚怪点！', playerArt.tones[skill.id], 3);
      break;

    case 'ice':
      gameData.isIceSkillActive = true;
      updatePauseVisibility();
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择冻结范围！', playerArt.tones[skill.id], 3);
      break;

    case 'life': {
      const targetCount = 6 + (skill.level - 1) * 1;
      const damage = playerDamage(skill);

      // 依次给敌人造成伤害，每个敌人之间有延迟
      let delay = 0;
      for (let i = 0; i < targetCount && i < gameData.monsters.length; i++) {
        const monster = gameData.monsters[i];

        gameData.pendingActions.push({monster, damage, delay});

        delay += 200; // 每个光柱之间间隔200ms
      }

      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '命之主宰！', playerArt.tones[skill.id], 2);
      break;
    }

    case 'ultimate': {
      const ultimateDamage = playerDamage(skill);
      const ultimateShield = 50 * effectMultiplier;

      const gained = addCoreShield(ultimateShield);
      updateGameInfo();
      createUltimateEffect(ultimateDamage);
      showFloatingText(mapCores()[0].x, mapCores()[0].y, `+${Math.floor(gained)}🛡️`, '#3B82F6', 2);
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '终极信任！', playerArt.tones[skill.id], 2);
      break;
    }
  }
}

// 获取难度名称
function getDifficultyName(difficulty) {
  switch (difficulty) {
    case 'easy': return '简单';
    case 'normal': return '普通';
    case 'hard': return '困难';
    case 'hell': return '地狱';
    default: return '未知';
  }
}

// 显示浮动文本
function showFloatingText(gridX, gridY, text, color, kind) {
  if (gameData.displaySettings && !gameData.displaySettings.showFloatingText) return;
  const list=gameData.floatingTexts;
  const gold=kind==='gold';
  if(gold){
    const amount=Number(text.slice(1));
    for(let i=list.length-1;i>=Math.max(0,list.length-12);i--){
      const old=list[i];
      if(old.time>.28)break;
      if(old.gold && Math.abs(old.gridX-gridX)<1.15 && Math.abs(old.gridY-gridY)<1.15){
        old.gold+=amount;
        old.text='+'+old.gold;
        return;
      }
    }
  }
  if(list.length>=96)list.splice(0,16);

  const floatingText = {
    gridX,gridY,gold:gold?Number(text.slice(1)):0,
    text,
    color,
    time: 0
  };

  gameData.floatingTexts.push(floatingText);
}

// 创建爆炸效果
function createExplosion(gridX, gridY, radius, kind='generic') {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const explosion = {
    gridX,gridY,gridRadius:radius,
    x,
    y,
    kind,
    radius: radius * gameData.cellSize,
    time: 0
  };

  gameData.explosions.push(explosion);
}

// 创建激光效果
function createLaser(startX, startY, endX, endY, towerType,build) {
  const startGridX = Math.floor((startX - gameData.gridOffset.x) / gameData.cellSize);
  const startGridY = Math.floor((startY - gameData.gridOffset.y) / gameData.cellSize);
  const endGridX = Math.floor((endX - gameData.gridOffset.x) / gameData.cellSize);
  const endGridY = Math.floor((endY - gameData.gridOffset.y) / gameData.cellSize);

  const dx = endX - startX;
  const dy = endY - startY;
  const length = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx);

  const laser = {
    type: 'laser',
    branch:build?.branch,mastery:build?.mastery,
    gridX:(startX-gameData.gridOffset.x)/gameData.cellSize,
    gridY:(startY-gameData.gridOffset.y)/gameData.cellSize,
    gridLength:length/gameData.cellSize,
    towerType: towerType || 'laser',
    x: startX,
    y: startY,
    length,
    angle,
    time: 0,
    startGridX,
    startGridY,
    endGridX,
    endGridY
  };

  gameData.effects.push(laser);
}

// 创建冻结效果
function createFreezeEffect(gridX, gridY) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const effect = {
    type: 'freeze',
    x,
    y,
    size: gameData.cellSize,
    time: 0
  };

  gameData.effects.push(effect);
}

// 创建眩晕效果
function createStunEffect(gridX, gridY) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const effect = {
    type: 'stun',
    x,
    y,
    size: gameData.cellSize,
    time: 0
  };

  gameData.effects.push(effect);
}

// 创建灼烧效果
function createBurnEffect(gridX, gridY) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const effect = {
    type: 'burn',
    x,
    y,
    size: gameData.cellSize,
    time: 0
  };

  gameData.effects.push(effect);
}

// 创建传送效果
function createTeleportEffect(gridX, gridY) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const effect = {
    type: 'teleport',
    x,
    y,
    size: gameData.cellSize,
    time: 0
  };

  gameData.effects.push(effect);
}

// 创建幽灵隐身效果
function createGhostEffect(gridX, gridY) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const effect = {
    type: 'ghost',
    x,
    y,
    size: gameData.cellSize,
    time: 0
  };

  gameData.effects.push(effect);
}

// 创建子弹击中效果
function createHitEffect(gridX, gridY, towerType) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const currentSkin = gameData.towerSkins.availableSkins[gameData.towerSkins.currentSkin];
  const skinColors = currentSkin.colors;
  const towerColor = skinColors[towerType] || null;

  let effect = {
    x,
    y,
    size: gameData.cellSize,
    time: 0,
    maxTime: 0.5
  };

  switch (towerType) {
    case 'energy':
      effect.type = 'energy_hit';
      effect.color = hexToRgb(towerColor || '#3B82F6');
      break;
    case 'rapid':
      effect.type = 'rapid_hit';
      effect.color = hexToRgb(towerColor || '#10B981');
      break;
    case 'ice':
      effect.type = 'ice_hit';
      effect.color = hexToRgb(towerColor || '#60A5FA');
      break;
    case 'pierce':
      effect.type = 'pierce_hit';
      effect.color = hexToRgb(towerColor || '#8B5CF6');
      break;
    case 'laser':
      effect.type = 'laser_hit';
      effect.color = hexToRgb(towerColor || '#EC4899');
      break;
    case 'rocket':
      effect.type = 'rocket_hit';
      effect.color = hexToRgb(towerColor || '#EF4444');
      break;
    case 'electro':
      effect.type = 'electro_hit';
      effect.color = hexToRgb(towerColor || '#F59E0B');
      break;
    case 'titan':
      effect.type = 'titan_hit';
      effect.color = hexToRgb(towerColor || '#1F2937');
      break;
    case 'sniper':
      effect.type = 'sniper_hit';
      effect.color = hexToRgb(towerColor || '#4B5563');
      break;
    case 'anti-air':
      effect.type = 'anti_air_hit';
      effect.color = hexToRgb(towerColor || '#374151');
      break;
    case 'storm':
      effect.type = 'storm_hit';
      effect.color = hexToRgb(towerColor || '#06B6D4');
      break;
    case 'prism':
      effect.type = 'prism_hit';
      effect.color = hexToRgb(towerColor || '#A855F7');
      break;
    case 'poison':
      effect.type = 'poison_hit';
      effect.color = hexToRgb(towerColor || '#10B981');
      break;
    case 'shockwave':
      effect.type = 'shockwave_hit';
      effect.color = hexToRgb(towerColor || '#6366F1');
      break;
    case 'repair':
      effect.type = 'repair_hit';
      effect.color = hexToRgb(towerColor || '#22C55E');
      break;
    case 'sky':
      effect.type = 'sky_hit';
      effect.color = hexToRgb(towerColor || '#A855F7');
      break;
    default:
      effect.type = 'default_hit';
      effect.color = '255, 255, 255';
  }

  gameData.effects.push(effect);
}

// 创建暴击效果
function createCritEffect(gridX, gridY) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  if (gameData.particles.length+8 > particleLimit()) return;
  // 创建金色星形粒子
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const speed = 2 + Math.random() * 2;
    gameData.particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 4 + Math.random() * 4,
      color: `255, 215, 0`,
      life: 1.0,
      maxLife: 1.0,
      decay: 0.02,
      type: 'star'
    });
  }

  // 创建金色冲击波
  gameData.effects.push({
    type: 'crit_shockwave',
    x: x,
    y: y,
    size: 0,
    maxSize: gameData.cellSize * 1.5,
    time: 0,
    maxTime: 0.4,
    color: '255, 215, 0'
  });

  // 延迟由特效时钟管理，暂停和重开时不会有旧回调落入新局。
  gameData.effects.push({type:'crit_shockwave',x,y,size:0,maxSize:gameData.cellSize*1.2,
    time:-.1,maxTime:.3,color:'255, 165, 0'});
}

// 兼容旧版战斗测试与外部扩展的轻量击杀粒子入口。
// 怪物死亡主流程使用主题化的 monster_death 绘制对象，这里只保留少量通用火花，
// 并沿用全局粒子上限，避免批量调用造成数组无限增长。
function createKillParticles(x, y, color = '255, 140, 60', count = 6) {
  const limit = particleLimit();
  const room = Math.max(0, limit - gameData.particles.length);
  const amount = Math.min(Math.max(1, count | 0), room, gameData.gameSpeed >= 8 ? 2 : 4);
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 1.8;
    gameData.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 2,
      color,
      life: 0.45,
      maxLife: 0.45,
      decay: 0.045,
      type: 'spark'
    });
  }
}
