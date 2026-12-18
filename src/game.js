// 获取DOM元素
let menuScreen, mapScreen, difficultyScreen, encyclopediaScreen, achievementScreen, gameScreen, gameOverScreen, victoryScreen, towerInfoScreen, settingsScreen;
let towersEncyclopedia, monstersEncyclopedia, towerSelection;
let difficultyDisplay, waveDisplay, moneyDisplay, coreHealthDisplay, waveNotification, bossHealthBar, bossHealthFill, bossHealthText, fpsDisplay;
let wavesSurvived, endlessKills, endlessMoney;
let gameCanvas, ctx;
let nextWaveBtn, backToMenuBtn, waveStatus, endlessStats, fpsStats, pauseBtn, speedBtn, settingsBtn;
let towerInfoName, towerInfoLevel, towerInfoRange, towerInfoDamage, towerInfoFireRate, towerInfoSpecial, upgradeCost, sellAmount;

function initDOMElements() {
  menuScreen = document.getElementById('menu-screen');
  mapScreen = document.getElementById('map-screen');
  difficultyScreen = document.getElementById('difficulty-screen');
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

  towersEncyclopedia = document.getElementById('towers-encyclopedia');
  monstersEncyclopedia = document.getElementById('monsters-encyclopedia');
  towerSelection = document.getElementById('tower-selection');

  difficultyDisplay = document.getElementById('difficulty-display');
  waveDisplay = document.getElementById('wave-display');
  moneyDisplay = document.getElementById('money-display');
  coreHealthDisplay = document.getElementById('core-health-display');
  waveNotification = document.getElementById('wave-notification');
  bossHealthBar = document.getElementById('boss-health-bar');
  bossHealthFill = document.getElementById('boss-health-fill');
  bossHealthText = document.getElementById('boss-health-text');
  fpsDisplay = document.getElementById('fps-display');
  nextWaveBtn = document.getElementById('next-wave-btn');
  backToMenuBtn = document.getElementById('back-to-menu-btn');
  pauseBtn = document.getElementById('pause-btn');
  speedBtn = document.getElementById('speed-btn');
  waveStatus = document.getElementById('wave-status');
  wavesSurvived = document.getElementById('waves-survived');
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

  // 初始化图鉴
  updateEncyclopedia();

  // 开始游戏循环
  requestAnimationFrame(gameLoop);
}

// 初始化事件监听
function initEventListeners() {
  console.log('初始化事件监听器');

  if (isMobileVersion) bindMobilePanels();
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
  if (selectMapButton) {
    selectMapButton.addEventListener('click', () => {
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

  // 难度选择按钮
  document.querySelectorAll('.difficulty-button').forEach(button => {
    button.addEventListener('click', () => {
      const difficulty = button.dataset.difficulty;
      startGame(difficulty);
      soundManager.playSound('buttonClickSound');
    });
  });

  // 无尽模式切换按钮
  const endlessModeToggle = document.getElementById('endless-mode-toggle');
  if (endlessModeToggle) {
    endlessModeToggle.addEventListener('click', () => {
      gameData.waveSettings.endlessMode = !gameData.waveSettings.endlessMode;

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

  // 返回按钮
  document.getElementById('back-from-difficulty').addEventListener('click', () => {
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });
  // 下一波按钮
  if (nextWaveBtn) {
    nextWaveBtn.addEventListener('click', () => {
      if (!gameData.isGameOver) {
        startNextWave();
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
      gameData.isPaused = !gameData.isPaused;
      pauseBtn.textContent = gameData.isPaused ? '继续' : '暂停';
      pauseBtn.className = gameData.isPaused ?
        'bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg btn-3d transition-all' :
        'bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg btn-3d transition-all';
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, gameData.isPaused ? '游戏暂停' : '游戏继续', '#F59E0B', 2);
      soundManager.playSound('buttonClickSound');
    });
  }

  // 速度按钮 - 单击回到默认1倍速
  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      gameData.gameSpeed = 1.0;
      speedBtn.textContent = `速度: ${gameData.gameSpeed}x`;
      const speedSlider = document.getElementById('speed-slider');
      if (speedSlider) {
        speedSlider.value = 1.0;
      }
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `游戏速度: ${gameData.gameSpeed}x`, '#10B981', 2);
      soundManager.playSound('buttonClickSound');
    });
  }

  // 速度滑块 - 拖动调整游戏速度
  const speedSlider = document.getElementById('speed-slider');
  if (speedSlider) {
    speedSlider.addEventListener('input', (e) => {
      const newSpeed = parseFloat(e.target.value);
      gameData.gameSpeed = newSpeed;
      speedBtn.textContent = `速度: ${gameData.gameSpeed.toFixed(1)}x`;
    });
  }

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

  if (settingDamageNumbers) {
    settingDamageNumbers.checked = gameData.displaySettings.showDamageNumbers;
  }
  if (settingFloatingText) {
    settingFloatingText.checked = gameData.displaySettings.showFloatingText;
  }
  particleQualityRadios.forEach(radio => {
    radio.checked = (radio.value === gameData.displaySettings.particleQuality);
  });

  document.getElementById('setting-damage-numbers').addEventListener('change', (e) => {
    gameData.displaySettings.showDamageNumbers = e.target.checked;
  });

  document.getElementById('setting-floating-text').addEventListener('change', (e) => {
    gameData.displaySettings.showFloatingText = e.target.checked;
  });

  document.querySelectorAll('input[name="particle-quality"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      gameData.displaySettings.particleQuality = e.target.value;
    });
  });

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
    resetAchievements.addEventListener('click', () => {
      if (confirm('确定要重置所有成就吗？此操作不可撤销。')) {
        gameData.achievements.unlockedAchievements = [];
        gameData.achievements.totalKills = 0;
        gameData.achievements.completions = 0;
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
  const coreOptions = document.querySelectorAll('[data-cores]');
  let coreCount = 1;
  coreOptions.forEach(button => button.addEventListener('click', () => {
    coreCount = Number(button.dataset.cores);
    coreOptions.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    reroll();
  }));
  let candidate;
  function reroll() {
    const length = lengthInput.valueAsNumber;
    const valid = Number.isInteger(length) && length >= 10 && length <= 114;
    confirm.disabled = !valid;
    preview.style.opacity = valid ? '1' : '0.35';
    if (!valid) {
      candidate = null;
      summary.textContent = '请输入 10 到 114 之间的整数';
      return;
    }
    const previous = candidate;
    for (let attempt = 0; attempt < 5; attempt++) {
      candidate = generateRandomMap(length, coreCount);
      if (!previous || JSON.stringify(previous.routes) !== JSON.stringify(candidate.routes)) break;
    }
    drawPreview(preview, candidate);
    const occupied = new Set(candidate.routes.flat().map(p => p.x + ',' + p.y));
    summary.textContent = coreCount + ' 核心 · 每路 ' + length + ' 格 · 可建造 ' + (216 - occupied.size) + ' 格';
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
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });

  document.querySelectorAll('.encyclopedia-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.encyclopedia-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.encyclopedia-content').forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      document.getElementById(`${tab.dataset.tab}-encyclopedia`).classList.add('active');
    });
  });

  if (isMobileVersion) {
    console.log('设置画布事件监听器');
    console.log('  gameCanvas元素:', gameCanvas);
    console.log('  gameCanvas宽高:', gameCanvas.width, gameCanvas.height);
  }
  gameCanvas.addEventListener('click', handleCanvasClick);
  gameCanvas.addEventListener('mousemove', handleCanvasMouseMove);
  gameScreen.addEventListener('contextmenu', handleCanvasRightClick);
  gameCanvas.addEventListener('mouseleave', clearCanvasHover);

  gameCanvas.addEventListener('touchstart', handleCanvasTouchStart, { passive: false });
  gameCanvas.addEventListener('touchmove', handleCanvasTouchMove, { passive: false });
  gameCanvas.addEventListener('touchend', handleCanvasTouchEnd, { passive: false });

  if (isMobileVersion) {
    console.log('画布事件监听器已设置');

    // 测试map-container的点击事件
    const mapContainer = document.querySelector('.map-container');
    if (mapContainer) {
      mapContainer.addEventListener('click', (event) => {
        console.log('map-container被点击', event.clientX, event.clientY);
        console.log('  event.target:', event.target);
      });
      console.log('map-container点击监听器已设置');
    }
  }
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

  document.getElementById('restart-game').addEventListener('click', () => {
    cancelRedirect();
    resetGame();
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });

  document.getElementById('cancel-redirect').addEventListener('click', () => {
    cancelRedirect();
    soundManager.playSound('buttonClickSound');
  });

  document.getElementById('victory-restart').addEventListener('click', () => {
    resetGame();
    changeGameState('menu');
    soundManager.playSound('buttonClickSound');
  });
}

// 切换炮塔选择界面的收缩/展开状态
function toggleTowerSelection() {
  const container = document.getElementById('tower-selection-container');
  const toggleIcon = document.getElementById('toggle-icon');
  const towerSelection = document.getElementById('tower-selection');

  // 切换收缩/展开状态
  if (container.classList.contains('tower-selection-collapsed')) {
    // 展开
    container.classList.remove('tower-selection-collapsed');
    container.style.width = '220px';
    toggleIcon.className = 'fa fa-chevron-left';
  } else {
    // 收缩
    container.classList.add('tower-selection-collapsed');
    container.style.width = '30px';
    toggleIcon.className = 'fa fa-chevron-right';
  }
}

// 切换技能选择界面的收缩/展开状态
function toggleSkillSelection() {
  const container = document.getElementById('skill-selection-container');
  const toggleIcon = document.getElementById('skill-toggle-icon');
  const skillSelection = document.getElementById('skill-selection');

  // 切换收缩/展开状态
  if (container.classList.contains('skill-selection-collapsed')) {
    // 展开
    container.classList.remove('skill-selection-collapsed');
    container.style.width = '220px';
    toggleIcon.className = 'fa fa-chevron-right';
  } else {
    // 收缩
    container.classList.add('skill-selection-collapsed');
    container.style.width = '30px';
    toggleIcon.className = 'fa fa-chevron-left';
  }
}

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
  'h': 'flame',
  'j': 'howitzer',
  'x': 'repair',
  'c': 'storm',
  'v': 'magnetic',
  'b': 'prism',
  'n': 'poison',
  'm': 'shockwave'
};

// 键盘事件处理
document.addEventListener('keydown', (event) => {
  if (gameData.gameState !== 'game') return;

  const key = event.key.toLowerCase();

  if (buildingSkillKeyMap[key]) {
    activateSkill(buildingSkillKeyMap[key]);
  }
});

// 改变游戏状态
function changeGameState(state) {
  console.log('改变游戏状态到:', state);
  try {
    gameData.gameState = state;

    menuScreen.classList.add('hidden');
    mapScreen.classList.add('hidden');
    difficultyScreen.classList.add('hidden');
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
      if (spawnTimers.size || endlessQueues.size) resetWaveQueues();
      bossHealthBar.classList.add('hidden');
      bossHealthText.classList.add('hidden');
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
          card.style.setProperty('--route', map.color);
          if (card.querySelector('canvas')) return;
          const canvas = document.createElement('canvas');
          card.querySelector('i').replaceWith(canvas);
          drawPreview(canvas, id === 'random' ? generateRandomMap(50) : map);
        });
        break;
      case 'difficulty':
        difficultyScreen.classList.remove('hidden');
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
        const playerSkillsContainer = document.getElementById('player-skills-container');
        if (playerSkillsContainer) {
          playerSkillsContainer.classList.remove('hidden');
        }
        break;
      case 'game-over':
        gameOverScreen.classList.remove('hidden');
        wavesSurvived.textContent = gameData.currentWave - 1;

        // 暂停背景音乐
        soundManager.pauseBackgroundMusic();

        // 播放游戏结束音效
        soundManager.playSound('gameOverSound');
        break;
      case 'victory':
        victoryScreen.classList.remove('hidden');

        // 更新成就
        const noDamage = gameData.currentGameDamageTaken === 0;
        updateAchievementCompletion(noDamage);

        // 暂停背景音乐
        soundManager.pauseBackgroundMusic();

        // 播放胜利音效
        soundManager.playSound('victorySound');


        break;
    }
  } catch (error) {
    console.error('改变游戏状态错误:', error);
  }
}

// 更新图鉴
function updateEncyclopedia() {
  // 清空图鉴
  towersEncyclopedia.innerHTML = '';
  monstersEncyclopedia.innerHTML = '';

  // 更新炮塔图鉴
  gameData.towerTypes.forEach(tower => {
    const item = document.createElement('div');
    item.className = 'encyclopedia-item';
    item.innerHTML = `
      <h3>${tower.name}</h3>
      <p><strong>射程:</strong> ${tower.range} 格</p>
      <p><strong>伤害:</strong> ${tower.damage}</p>
      <p><strong>攻击间隔:</strong> ${tower.fireRate} 秒</p>
      <p><strong>价格:</strong> ${tower.price} 金钱</p>
      <p><strong>特殊效果:</strong> <span class="special">${tower.special}</span></p>
    `;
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
        <p><strong>描述:</strong> ${skill.description}</p>
        <p><strong>花费:</strong> ${skill.cost} 金币</p>
        <p><strong>冷却时间:</strong> ${skill.cooldown} 秒</p>
        <p><strong>最大等级:</strong> ${skill.maxLevel}</p>
      `;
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
function renderSkillSelection() {
  const playerSkills = document.getElementById('player-skills');
  if (!playerSkills) {
    console.log('玩家技能栏元素未找到');
    return;
  }

  console.log('开始渲染玩家技能栏');
  playerSkills.innerHTML = '';

  gameData.playerSkills.forEach(skill => {
    const currentCooldown = gameData.playerSkillCooldowns[skill.id] || 0;
    const isOnCooldown = currentCooldown > 0;
    const cooldownRemaining = Math.max(0, Math.ceil(currentCooldown));
    const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));

    let dynamicDescription = skill.description;
    const effectMultiplier = 1 + (skill.level - 1) * 0.25;

    switch (skill.id) {
      case 'force':
        dynamicDescription = `所有炮塔伤害提升${Math.round(100 + (effectMultiplier - 1) * 100)}%，持续10秒`;
        break;
      case 'sky':
        dynamicDescription = `从天而降的陨石，对指定3x3区域造成${Math.round(1500 * effectMultiplier)}点伤害`;
        break;
      case 'earth':
        dynamicDescription = `地震波，击退所有怪物${Math.round(6 * effectMultiplier)}格距离并造成${Math.round(600 * effectMultiplier)}点伤害`;
        break;
      case 'water':
        dynamicDescription = `治疗核心${Math.round(40 * effectMultiplier)}点生命值，并为核心提供${Math.round(20 * effectMultiplier)}点临时护盾`;
        break;
      case 'wind':
        dynamicDescription = `将所有怪物聚集到技能释放点，并造成${Math.round(400 * effectMultiplier)}点伤害`;
        break;
      case 'ice':
        dynamicDescription = `冻结所有怪物${Math.round(4 + (skill.level - 1) * 1)}秒，冻结期间怪物无法移动和攻击`;
        break;
      case 'life':
        dynamicDescription = `依次对${6 + (skill.level - 1) * 1}个怪物造成${Math.round(1000 * effectMultiplier)}点真实伤害（无视护甲）`;
        break;
      case 'ultimate':
        dynamicDescription = `红色波浪横扫全图，对接触到的怪物造成${Math.round(4000 * effectMultiplier)}点伤害，并治疗核心${Math.round(50 * effectMultiplier)}点（终极技能）`;
        break;
    }

    const skillDiv = document.createElement('div');
    skillDiv.className = 'player-skill-option';
    skillDiv.id = `skill-${skill.id}`;
    skillDiv.style.cssText = 'width: 180px; padding: 10px; background-color: rgba(30, 41, 59, 0.95) !important; border: 2px solid rgba(239, 68, 68, 0.5) !important; border-radius: 8px; display: flex; flex-direction: column; position: relative; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);';

    skillDiv.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; position: relative; padding-right: 35px;">
        <h3 style="margin: 0; color: #EF4444 !important; font-size: 14px; font-weight: bold; text-shadow: 0 0 3px rgba(0, 0, 0, 0.5);">${skill.name}</h3>
        <span style="font-size: 0.85rem; color: #FBBF24 !important; font-weight: bold; text-shadow: 0 0 3px rgba(0, 0, 0, 0.5); background: rgba(251, 191, 36, 0.2); padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(251, 191, 36, 0.5);">Lv.${skill.level}</span>
        <button class="skill-upgrade-button" data-skill-id="${skill.id}" style="width: 26px !important; height: 26px !important; background-color: #FBBF24 !important; color: #FFFFFF !important; border: 2px solid #F59E0B !important; border-radius: 50% !important; cursor: pointer !important; font-size: 0.9rem !important; font-weight: bold !important; text-shadow: 0 0 3px rgba(0, 0, 0, 0.5) !important; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important; transition: all 0.3s ease !important; position: absolute !important; top: -3px !important; right: -3px !important;">
          +
        </button>
      </div>
      <p style="margin: 5px 0; font-size: 12px; color: #E5E7EB !important; text-shadow: 0 0 2px rgba(0, 0, 0, 0.5);">花费: ${skill.cost} 金币 | 冷却: ${currentCooldownTime.toFixed(1)} 秒</p>
      <p style="margin: 2px 0; font-size: 11px; color: #D1D5DB !important; text-shadow: 0 0 2px rgba(0, 0, 0, 0.5);">升级: ${upgradeCost} 金币</p>
      <div class="player-skill-tooltip" style="display: block; margin-top: 8px; padding: 8px; background-color: rgba(59, 130, 246, 0.1); border-radius: 5px; font-size: 11px; color: #93C5FD; text-shadow: 0 0 2px rgba(0, 0, 0, 0.5); border: 1px solid rgba(59, 130, 246, 0.3);">${dynamicDescription}</div>
      <button class="skill-use-button" data-skill-id="${skill.id}" style="width: 100% !important; padding: 10px !important; margin-top: 8px !important; background-color: ${isOnCooldown ? '#6B7280' : '#EF4444'} !important; color: #FFFFFF !important; border: 2px solid ${isOnCooldown ? '#4B5563' : '#DC2626'} !important; border-radius: 6px !important; cursor: ${isOnCooldown ? 'not-allowed' : 'pointer'} !important; font-size: 14px !important; font-weight: bold !important; text-shadow: 0 0 3px rgba(0, 0, 0, 0.5) !important; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important; transition: all 0.3s ease !important;">
        ${isOnCooldown ? `冷却中 (${cooldownRemaining}s)` : '使用技能'}
      </button>
    `;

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

  console.log('玩家技能栏渲染完成');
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

  if (gameData.money < skill.cost) {
    showInsufficientFunds(skill.cost);
    return;
  }

  gameData.money -= skill.cost;
  gameData.gameStats.moneySpent += skill.cost;
  updateMoneyDisplay();

  const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
  gameData.playerSkillCooldowns[skillId] = currentCooldownTime;

  executePlayerSkill(skill);

  renderSkillSelection();
}

// 升级玩家技能
function upgradePlayerSkill(skillId) {
  const skill = gameData.playerSkills.find(s => s.id === skillId);
  if (!skill) return;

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
        const newText = isOnCooldown ? `冷却中 (${cooldownRemaining}s)` : '使用技能';

        // 只在文本或状态改变时才更新
        if (currentText !== newText || useButton.disabled !== isOnCooldown) {
          useButton.textContent = newText;
          useButton.style.backgroundColor = isOnCooldown ? '#6B7280' : '#EF4444';
          useButton.style.borderColor = isOnCooldown ? '#4B5563' : '#DC2626';
          useButton.style.cursor = isOnCooldown ? 'not-allowed' : 'pointer';
          useButton.disabled = isOnCooldown;
        }
      }
    }
  });
}

// 更新技能升级成本显示（不重新生成整个DOM）
function updateSkillUpgradeCostDisplay() {
  const playerSkills = document.getElementById('player-skills');
  if (!playerSkills) return;

  gameData.playerSkills.forEach(skill => {
    const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));
    const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    let dynamicDescription = skill.description;
    const effectMultiplier = 1 + (skill.level - 1) * 0.25;

    switch (skill.id) {
      case 'force':
        dynamicDescription = `所有炮塔伤害提升${Math.round(100 + (effectMultiplier - 1) * 100)}%，持续10秒`;
        break;
      case 'sky':
        dynamicDescription = `从天而降的陨石，对指定3x3区域造成${Math.round(1500 * effectMultiplier)}点伤害`;
        break;
      case 'earth':
        dynamicDescription = `地震波，击退所有怪物${Math.round(6 * effectMultiplier)}格距离并造成${Math.round(600 * effectMultiplier)}点伤害`;
        break;
      case 'water':
        dynamicDescription = `治疗核心${Math.round(40 * effectMultiplier)}点生命值，并为核心提供${Math.round(20 * effectMultiplier)}点临时护盾`;
        break;
      case 'wind':
        dynamicDescription = `将所有怪物聚集到技能释放点，并造成${Math.round(400 * effectMultiplier)}点伤害`;
        break;
      case 'ice':
        dynamicDescription = `冻结所有怪物${Math.round(4 + (skill.level - 1) * 1)}秒，冻结期间怪物无法移动和攻击`;
        break;
      case 'life':
        dynamicDescription = `依次对${6 + (skill.level - 1) * 1}个怪物造成${Math.round(1000 * effectMultiplier)}点真实伤害（无视护甲）`;
        break;
      case 'ultimate':
        dynamicDescription = `红色波浪横扫全图，对接触到的怪物造成${Math.round(4000 * effectMultiplier)}点伤害，并治疗核心${Math.round(50 * effectMultiplier)}点（终极技能）`;
        break;
    }

    const skillDiv = document.getElementById(`skill-${skill.id}`);
    if (skillDiv) {
      const levelSpan = skillDiv.querySelector('span');
      if (levelSpan) {
        levelSpan.textContent = `Lv.${skill.level}`;
      }

      const paragraphs = skillDiv.querySelectorAll('p');
      if (paragraphs.length >= 2) {
        paragraphs[0].textContent = `花费: ${skill.cost} 金币 | 冷却: ${currentCooldownTime.toFixed(1)} 秒`;
        paragraphs[1].textContent = `升级: ${upgradeCost} 金币`;
      }

      const tooltipDiv = skillDiv.querySelector('.player-skill-tooltip');
      if (tooltipDiv) {
        tooltipDiv.textContent = dynamicDescription;
      }
    }
  });
}

// 开始游戏
function startGame(difficulty) {
  // 重置游戏数据
  resetGame();

  // 设置难度
  gameData.difficulty = difficulty;

  // 设置初始金钱
  gameData.money = gameData.difficultySettings[difficulty].initialMoney;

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
  if (isMobileVersion) resizeCanvas();

  // 开始第一波
  startWave();
}

// 重置游戏
function resetGame() {
  resetWaveQueues();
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

  // 隐藏BOSS血条
  bossHealthBar.classList.add('hidden');
  bossHealthText.classList.add('hidden');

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

  gameData.towerTypes = JSON.parse(JSON.stringify(initialTowerTypes));
  gameData.monsterTypes = JSON.parse(JSON.stringify(initialMonsterTypes));

  // 更新图鉴
  updateEncyclopedia();
}

// 连杀奖励系统（已取消）
function handleKillStreak() {
  gameData.killStreak++;
  gameData.killStreakTimer = 3; // 3秒内击杀下一个怪物算连杀

  gameData.currentGameKills++;
  updateAchievementKills();

  if (gameData.killStreak >= 3) {
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${gameData.killStreak}连杀!`, '#F59E0B', 2);
  }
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
  rich: { id: 'rich', name: '百万富翁', description: '单局游戏获得10000金币', icon: '💰', condition: (data) => data.maxMoney >= 10000 },
  rich2: { id: 'rich2', name: '亿万富翁', description: '单局游戏获得50000金币', icon: '💎', condition: (data) => data.maxMoney >= 50000 },
  speedRunner: { id: 'speedRunner', name: '速通大师', description: '在5分钟内完成游戏', icon: '⏱️', condition: (data) => data.fastestCompletion <= 300 },
  speedRunner2: { id: 'speedRunner2', name: '极速传说', description: '在3分钟内完成游戏', icon: '⚡', condition: (data) => data.fastestCompletion <= 180 },
  speedRunner3: { id: 'speedRunner3', name: '超越光速', description: '在2分钟内完成游戏', icon: '🚀', condition: (data) => data.fastestCompletion <= 120 },
  combo10: { id: 'combo10', name: '连击新手', description: '达成10连击', icon: '🔥', condition: (data) => data.maxCombo >= 10 },
  combo25: { id: 'combo25', name: '连击专家', description: '达成25连击', icon: '💥', condition: (data) => data.maxCombo >= 25 },
  combo50: { id: 'combo50', name: '连击大师', description: '达成50连击', icon: '⚔️', condition: (data) => data.maxCombo >= 50 },
  combo100: { id: 'combo100', name: '连击之神', description: '达成100连击', icon: '👑', condition: (data) => data.maxCombo >= 100 },
  towerCollector: { id: 'towerCollector', name: '塔的收藏家', description: '建造所有类型的塔', icon: '🏗️', condition: (data) => data.towerTypesBuilt >= 18 },
  bossSlayer: { id: 'bossSlayer', name: 'BOSS杀手', description: '击败10个BOSS', icon: '👹', condition: (data) => data.bossKills >= 10 },
  bossSlayer50: { id: 'bossSlayer50', name: 'BOSS终结者', description: '击败50个BOSS', icon: '👿', condition: (data) => data.bossKills >= 50 },
  endlessSurvivor: { id: 'endlessSurvivor', name: '无尽生存者', description: '无尽模式到达第100波', icon: '∞', condition: (data) => data.endlessMaxWave >= 100 },
  endlessSurvivor200: { id: 'endlessSurvivor200', name: '无尽传说', description: '无尽模式到达第200波', icon: '🌟', condition: (data) => data.endlessMaxWave >= 200 },
  highDPS: { id: 'highDPS', name: '输出之王', description: '单局DPS达到10000', icon: '⚡', condition: (data) => data.maxDPS >= 10000 },
  highDPS50: { id: 'highDPS50', name: '输出之神', description: '单局DPS达到50000', icon: '💫', condition: (data) => data.maxDPS >= 50000 },
  perfectionist: { id: 'perfectionist', name: '完美主义者', description: '无伤完成10次游戏', icon: '✨', condition: (data) => data.noDamageCompletions >= 10 },
  moneySaver: { id: 'moneySaver', name: '省钱达人', description: '单局游戏花费不超过1000金币', icon: '💵', condition: (data) => data.minMoneySpent <= 1000 },
  moneySaver2: { id: 'moneySaver2', name: '极简主义', description: '单局游戏花费不超过500金币', icon: '🪙', condition: (data) => data.minMoneySpent <= 500 },
  skillMaster: { id: 'skillMaster', name: '技能大师', description: '使用所有技能各10次', icon: '🎮', condition: (data) => data.skillsUsed >= 180 },
  skillMaster2: { id: 'skillMaster2', name: '技能之神', description: '使用所有技能各50次', icon: '🎯', condition: (data) => data.skillsUsed >= 900 },
  mapExplorer: { id: 'mapExplorer', name: '地图探索者', description: '在所有地图上完成游戏', icon: '🗺️', condition: (data) => data.mapsCompleted >= 6 },
  hardMode: { id: 'hardMode', name: '困难模式', description: '在困难难度下完成游戏', icon: '💪', condition: (data) => data.hardCompletions >= 1 },
  hardMode10: { id: 'hardMode10', name: '困难大师', description: '在困难难度下完成10次游戏', icon: '🏋️', condition: (data) => data.hardCompletions >= 10 },
  hellMode: { id: 'hellMode', name: '地狱模式', description: '在地狱难度下完成游戏', icon: '🔥', condition: (data) => data.hellCompletions >= 1 },
  hellMode10: { id: 'hellMode10', name: '地狱王者', description: '在地狱难度下完成10次游戏', icon: '👿', condition: (data) => data.hellCompletions >= 10 },
  waveClear: { id: 'waveClear', name: '完美波次', description: '在一波中无伤通关', icon: '🌟', condition: (data) => data.perfectWaves >= 1 },
  waveClear10: { id: 'waveClear10', name: '完美波次大师', description: '在10波中无伤通关', icon: '✨', condition: (data) => data.perfectWaves >= 10 },
  towerMaxLevel: { id: 'towerMaxLevel', name: '满级大师', description: '将一个塔升级到最高等级', icon: '⬆️', condition: (data) => data.maxTowerLevel >= 10 },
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
  const data = gameData.achievements;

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

function showAchievementNotification(achievement) {
  const notification = document.createElement('div');
  notification.className = 'achievement-notification';
  notification.innerHTML = `
    <div class="achievement-icon">${achievement.icon}</div>
    <div class="achievement-info">
      <div class="achievement-name">${achievement.name}</div>
      <div class="achievement-desc">${achievement.description}</div>
    </div>
    <div class="sparkle-container"></div>
  `;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    background-size: 200% 200%;
    color: white;
    padding: 15px 20px;
    border-radius: 10px;
    box-shadow: 0 0 10px rgba(251, 191, 36, 0.5), 0 4px 15px rgba(0, 0, 0, 0.3);
    z-index: 10000;
    display: flex;
    align-items: center;
    gap: 15px;
    animation: slideIn 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55), glow 1s ease-in-out infinite, shine 2s linear infinite;
    min-width: 300px;
    border: 2px solid rgba(251, 191, 36, 0.5);
  `;

  const icon = notification.querySelector('.achievement-icon');
  icon.style.cssText = `
    font-size: 2.5rem;
    animation: iconPulse 1s ease-in-out infinite;
  `;

  const sparkleContainer = notification.querySelector('.sparkle-container');
  sparkleContainer.style.cssText = `
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    overflow: hidden;
    border-radius: 10px;
  `;

  for (let i = 0; i < 6; i++) {
    const sparkle = document.createElement('div');
    sparkle.style.cssText = `
      position: absolute;
      width: 10px;
      height: 10px;
      background: radial-gradient(circle, #fff 0%, transparent 70%);
      border-radius: 50%;
      top: ${Math.random() * 100}%;
      left: ${Math.random() * 100}%;
      animation: sparkle ${1 + Math.random()}s ease-in-out ${Math.random() * 0.5}s infinite;
    `;
    sparkleContainer.appendChild(sparkle);
  }

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'fadeOut 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55) forwards';
    setTimeout(() => {
      notification.remove();
    }, 600);
  }, 4000);
}

function saveAchievements() {
  const dataToSave = {
    achievements: gameData.achievements,
    towerSkins: gameData.towerSkins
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
      gameData.achievements = data.achievements || gameData.achievements;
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

    const skinOption = document.createElement('div');
    skinOption.className = `skin-option ${isSelected ? 'selected' : ''} ${!canUnlock ? 'locked' : ''}`;
    skinOption.dataset.skinId = skin.id;

    let statusText = '';
    if (isSelected) {
      statusText = '正在使用';
    } else if (isUnlocked || canUnlock) {
      statusText = '已解锁';
    } else {
      statusText = unlockRequirement;
    }

    skinOption.innerHTML = `
      <div class="skin-name">${skin.name}</div>
      <div class="skin-description">${skin.description}</div>
      <div class="skin-price">${statusText}</div>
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
        }
      });
    }

    skinSelection.appendChild(skinOption);
  });

  console.log('实际渲染的皮肤数量:', renderedCount);
  console.log('DOM中皮肤选项数量:', skinSelection.children.length);
  console.log('=== 皮肤渲染调试信息结束 ===');
}

function updateAchievementKills() {
  gameData.achievements.totalKills++;
  checkAchievements();
}

function updateAchievementCompletion(noDamage = false) {
  gameData.achievements.completions++;
  if (noDamage) {
    gameData.achievements.noDamageCompletions++;
  }
  checkAchievements();
}

function updateAchievementMaxWave(wave) {
  if (wave > gameData.achievements.maxWave) {
    gameData.achievements.maxWave = wave;
    checkAchievements();
  }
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
function generateTowerSelection() {
  // 清空炮塔选择界面
  towerSelection.innerHTML = '';

  // 添加炮塔选项
  gameData.towerTypes.forEach(tower => {
    const towerOption = document.createElement('div');
    towerOption.className = 'tower-option';
    towerOption.dataset.id = tower.id;
    towerOption.innerHTML = `
      <h3>${tower.name}</h3>
      <p>价格: ${tower.price} 金钱</p>
      <p>伤害: ${tower.damage}</p>
      <p>攻击间隔: ${tower.fireRate} 秒</p>
      <p>射程: ${tower.range} 格</p>
    `;

    towerOption.prepend(unitArt.icon('tower',tower.id));
    towerOption.addEventListener('click', () => {
      // 取消之前的选择
      document.querySelectorAll('.tower-option').forEach(option => {
        option.classList.remove('selected');
      });

      // 选择当前炮塔
      towerOption.classList.add('selected');
      gameData.selectedTower = tower.id;
      gameData.buildHoverStartTime = 0;
    });

    towerSelection.appendChild(towerOption);
  });
}

// 生成技能选择界面
function generateSkillSelection() {
  const skillSelection = document.getElementById('skill-selection');
  if (!skillSelection) return;

  // 清空技能选择界面
  skillSelection.innerHTML = '';

  // 技能快捷键映射
  const skillKeyMap = {
    'energy': 'w',
    'rapid': 'e',
    'ice': 'r',
    'pierce': 't',
    'laser': 'y',
    'rocket': 'u',
    'electro': 's',
    'titan': 'd',
    'sniper': 'f',
    'anti-air': 'g',
    'flame': 'h',
    'howitzer': 'j',
    'repair': 'x',
    'storm': 'c',
    'magnetic': 'v',
    'prism': 'b',
    'poison': 'n',
    'shockwave': 'm'
  };

  // 添加技能选项
  gameData.skills.forEach(skill => {
    const skillOption = document.createElement('div');
    skillOption.className = 'skill-option';
    skillOption.dataset.id = skill.id;
    skillOption.dataset.key = skillKeyMap[skill.id] || '';
    skillOption.dataset.description = skill.description;

    const currentCooldown = gameData.skillCooldowns[skill.id] || 0;
    const isOnCooldown = currentCooldown > 0;
    const cooldownRemaining = Math.max(0, Math.ceil(currentCooldown));

    const actualCooldown = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));

    skillOption.innerHTML = `
      <div style="position: relative;">
        <h3>${skill.name} <span style="color: #FBBF24; font-size: 0.8em;">[${skillKeyMap[skill.id] || ''}]</span></h3>
        <p class="skill-cooldown-info">冷却: ${actualCooldown.toFixed(1)} 秒 | Lv.${skill.level}</p>
        <div class="skill-tooltip" style="display: block; margin-top: 8px; padding: 8px; background-color: rgba(59, 130, 246, 0.1); border-radius: 5px; font-size: 11px; color: #93C5FD; text-shadow: 0 0 2px rgba(0, 0, 0, 0.5); border: 1px solid rgba(59, 130, 246, 0.3);">${skill.description}</div>
        <button class="skill-upgrade-button" data-skill-id="${skill.id}" style="width: 26px !important; height: 26px !important; background-color: #FBBF24 !important; color: #FFFFFF !important; border: 2px solid #F59E0B !important; border-radius: 50% !important; cursor: pointer !important; font-size: 0.9rem !important; font-weight: bold !important; text-shadow: 0 0 3px rgba(0, 0, 0, 0.5) !important; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important; transition: all 0.3s ease !important; position: absolute !important; top: -3px !important; right: -3px !important;">
          +
        </button>
      </div>
      <p class="skill-upgrade-cost" style="margin: 2px 0; font-size: 11px; color: #D1D5DB !important; text-shadow: 0 0 2px rgba(0, 0, 0, 0.5);">升级: ${upgradeCost} 金币</p>
      <button class="skill-activate-button" data-skill-id="${skill.id}" style="width: 100% !important; padding: 10px !important; margin-top: 8px !important; background-color: ${isOnCooldown ? '#6B7280' : '#EF4444'} !important; color: #FFFFFF !important; border: 2px solid ${isOnCooldown ? '#4B5563' : '#DC2626'} !important; border-radius: 6px !important; cursor: ${isOnCooldown ? 'not-allowed' : 'pointer'} !important; font-size: 14px !important; font-weight: bold !important; text-shadow: 0 0 3px rgba(0, 0, 0, 0.5) !important; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important; transition: all 0.3s ease !important;">
        ${isOnCooldown ? `冷却中 (${cooldownRemaining}s)` : '激活技能'}
      </button>
    `;

    skillOption.querySelector('.skill-activate-button').addEventListener('click', () => {
      activateSkill(skill.id);
    });

    skillOption.querySelector('.skill-upgrade-button').addEventListener('click', (e) => {
      e.stopPropagation();
      upgradeTowerSkill(skill.id);
    });

    skillSelection.appendChild(skillOption);
  });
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
function activateSkill(skillId) {
  // 检查技能是否在冷却中
  if (gameData.skillCooldowns[skillId] && gameData.skillCooldowns[skillId] > 0) {
    showFloatingText(gameData.gridSize.width / 2, 50, '技能冷却中！', '#EF4444', 2);
    return;
  }

  // 获取技能信息
  const skill = gameData.skills.find(s => s.id === skillId);
  if (!skill) return;

  // 激活技能效果
  activateSkillEffect(skillId);

  // 设置冷却时间（根据等级减少冷却）
  const currentCooldownTime = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
  gameData.skillCooldowns[skillId] = currentCooldownTime;

  // 更新技能界面
  updateSkillSelection();

  // 显示技能激活提示
  showFloatingText(gameData.gridSize.width / 2, 50, `${skill.name}已激活！`, '#EF4444', 2);
  soundManager.playSound('alertSound');
}

// 激活技能效果
function activateSkillEffect(skillId) {
  // 获取所有该类型的炮塔
  const towers = gameData.towers.filter(tower => tower.type === skillId);

  switch (skillId) {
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
        tower.rangeMultiplier = 2;
      });
      break;
    case 'laser':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 8000;
        tower.originalDamage = tower.damage;
        tower.damage *= 3;
        tower.reflectionCount = 2;
      });
      break;
    case 'rocket':
      towers.forEach(tower => {
        for (let i = 0; i < 9; i++) {
          setTimeout(() => {
            const target = findTarget(tower) || findTarget(tower, Infinity);
            if (target) createRocketProjectile(tower, target);
          }, i * 150);
        }
      });
      break;
    case 'electro':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.stunDuration = 3;
        tower.stunRangeMultiplier = 1.5;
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
    case 'flame':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.burnDamage = 15;
        tower.burnRange = 1.5;
        tower.burnDuration = 3;
      });
      break;
    case 'howitzer':
      towers.forEach(tower => {
        for (let i = 0; i < 3; i++) {
          setTimeout(() => {
            const target = findTarget(tower) || findTarget(tower, Infinity);
            if (target) createHowitzerProjectile(tower, target);
          }, i * 300);
        }
      });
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
        tower.knockbackDistance = 3;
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
        tower.reflectionCount = 7;
        tower.originalDamage = tower.damage;
        tower.damage *= 1.5;
      });
      break;
    case 'poison':
      towers.forEach(tower => {
        tower.skillActive = true;
        tower.skillEndTime = gameData.skillClock + 10000;
        tower.poisonDamage = 20;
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
  const skillSelection = document.getElementById('skill-selection');
  if (!skillSelection) return;

  let hasChanged = false;
  const skillOptions = skillSelection.querySelectorAll('.skill-option');
  skillOptions.forEach(option => {
    const skillId = option.dataset.id;
    const skill = gameData.skills.find(s => s.id === skillId);
    if (!skill) return;

    const cooldown = gameData.skillCooldowns[skillId] || 0;
    const cooldownRemaining = Math.max(0, Math.ceil(cooldown));
    const displayKey = [skill.level, skill.cooldown, skill.upgradeCostBase, cooldownRemaining].join('/');
    if (option.dataset.displayKey === displayKey) return;
    option.dataset.displayKey = displayKey;
    const isOnCooldown = cooldown > 0;
    const actualCooldown = skill.cooldown * Math.max(0.5, 1 - (skill.level - 1) * 0.125);
    const upgradeCost = Math.floor(skill.upgradeCostBase * Math.pow(1.5, skill.level - 1));
    const isMaxLevel = skill.level >= 5;

    const cooldownInfo = option.querySelector('.skill-cooldown-info');
    if (cooldownInfo) {
      cooldownInfo.textContent = `冷却: ${actualCooldown.toFixed(1)} 秒 | Lv.${skill.level}`;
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
      activateButton.style.backgroundColor = isOnCooldown ? '#6B7280' : '#EF4444';
      activateButton.style.borderColor = isOnCooldown ? '#4B5563' : '#DC2626';
      activateButton.style.cursor = isOnCooldown ? 'not-allowed' : 'pointer';
      activateButton.textContent = isOnCooldown ? `冷却中 (${cooldownRemaining}s)` : '激活技能';
    }

    const upgradeButton = option.querySelector('.skill-upgrade-button');
    if (upgradeButton) {
      if (isMaxLevel) {
        upgradeButton.style.backgroundColor = '#6B7280';
        upgradeButton.style.borderColor = '#4B5563';
        upgradeButton.style.cursor = 'not-allowed';
        upgradeButton.textContent = '✓';
      } else {
        upgradeButton.style.backgroundColor = '#FBBF24';
        upgradeButton.style.borderColor = '#F59E0B';
        upgradeButton.style.cursor = 'pointer';
        upgradeButton.textContent = '+';
      }
    }
  });
}

// 路线随怪物保存，分裂、召唤和击退时继续使用同一条通道。
function monsterRoute(monster) {
  return monster.route || gameData.path;
}

let nextLane = 0;
function spawnPosition() {
  const routes = mapConfigs[gameData.selectedMap].routes;
  const route = routes[nextLane++ % routes.length];
  return {route, position: {...route[0]}};
}

// 同一场战斗可以同时存在多条出怪队列。重开时取消旧局尚未执行的回调。
const spawnTimers = new Set();
// 无尽波次的交错队列按游戏时间推进。每条队列独立计时，允许连续提前开波。
const endlessQueues = new Set();
function advanceEndlessSpawns(dt) {
  for (const queue of endlessQueues) {
    queue.time += dt;
    while (queue.time >= 0.1) {
      queue.time -= 0.1;
      if (!queue.spawn()) {
        endlessQueues.delete(queue);
        break;
      }
    }
  }
}
let waveNoticeTimer;
function resetWaveQueues() {
  for (const timer of spawnTimers) clearTimeout(timer);
  spawnTimers.clear();
  endlessQueues.clear();
  clearTimeout(waveNoticeTimer);
  nextLane = 0;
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
  const early = gameData.isWaveActive;
  if (!early) {
    gameData.repairUsed = 0;
    gameData.monstersSpawned = 0;
    gameData.totalMonstersInWave = 0;
  }
  gameData.currentWave++;
  gameData.pendingWaveGold += waveBonus(gameData.currentWave);
  updateGameInfo();
  waveNotification.textContent = '第' + gameData.currentWave + '波' + (early ? ' (提前)' : '');
  waveNotification.classList.add('show');
  clearTimeout(waveNoticeTimer);
  waveNoticeTimer = setTimeout(() => waveNotification.classList.remove('show'), 2000);

  // 设置波次状态
  gameData.isWaveActive = true;
  gameData.waveStartTime = Date.now();

  // 检查是否进入无尽模式
  if (gameData.waveSettings.endlessMode && gameData.currentWave > gameData.waveSettings.maxBaseWave && !gameData.endlessMode.active) {
    gameData.endlessMode.active = true;
    gameData.coreShield = Math.min(100, gameData.coreShield);
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '无尽模式开启！', '#F59E0B', 3);
    // 显示无尽模式统计面板
    document.getElementById('endless-stats').classList.remove('hidden');
  }

  // 炮塔增益只维持到下次开波，Boss 波采用固定奖励。
  gameData.endlessMode.event = null;
  if (gameData.endlessMode.active && gameData.currentWave % 20 !== 0) {
    triggerEndlessEvent();
  }

  // 生成怪物
  generateMonsters();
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

        for (let i = 0; i < goldCount; i++) {
          setTimeout(() => {
            const x = Math.random() * gameData.gridSize.width;
            const y = -20;
            const targetY = Math.random() * gameData.gridSize.height;

            const goldParticle = {
              x: x,
              y: y,
              targetY: targetY,
              speed: 2 + Math.random() * 2,
              rotation: Math.random() * Math.PI * 2,
              rotationSpeed: (Math.random() - 0.5) * 0.2,
              size: 15 + Math.random() * 10,
              type: 'gold_rain',
              life: 2
            };
            gameData.particles.push(goldParticle);
          }, i * 100);
        }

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
        const shield = Math.min(30, Math.max(0, 60 - gameData.coreShield));
        gameData.coreShield += shield;
        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: 核心+${shield}护盾！`, event.color, 3);
        break;
      }

      case 'freeTowers': {
        const freeTowerCount = Math.min(3, Math.floor(2 + waveSinceEndless * 0.3));
        let towersPlaced = 0;

        for (let i = 0; i < 100 && towersPlaced < freeTowerCount; i++) {
          const x = Math.floor(Math.random() * gameData.gridSize.width);
          const y = Math.floor(Math.random() * gameData.gridSize.height);

          if (!gameData.blockedCells.has(`${x},${y}`) && !gameData.path.some(p => p.x === x && p.y === y)) {
            const randomTowerType = gameData.towerTypes[Math.floor(Math.random() * gameData.towerTypes.length)];
            const tower = {
              ...randomTowerType,
              baseStats: {...randomTowerType},
              cooldown: 0,
              id: 'bonus-' + gameData.currentWave + '-' + towersPlaced,
              position: { x, y },
              fireTimer: 0,
              invested: 0,
              health: baseTowerHealth, maxHealth: baseTowerHealth,
              type: randomTowerType.id,
              level: 1,
              damage: randomTowerType.damage,
              range: randomTowerType.range,
              fireRate: randomTowerType.fireRate,
              lastFire: 0,
              angle: 0,
              skillActive: false,
              skillDuration: 0
            };
            gameData.towers.push(tower);
            gameData.blockedCells.add(`${x},${y}`);
            towersPlaced++;
          }
        }

        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: 获得${towersPlaced}个免费炮塔！`, event.color, 3);
        break;
      }

      case 'monsterSlow': {
        showFloatingText(9, 6, event.name + ' · 本波移速 −20%', event.color, 3);
        break;
      }

      case 'criticalBoost': {
        showFloatingText(9, 6, event.name + ' · 本波普通伤害有 15% 概率翻倍', event.color, 3);
        break;
      }

      case 'healRain': {
        const healAmount = Math.min(30, 100 - gameData.coreHealth);
        gameData.coreHealth = Math.min(100, gameData.coreHealth + healAmount);

        for (let i = 0; i < 20; i++) {
          setTimeout(() => {
            const x = Math.random() * gameData.gridSize.width;
            const y = -20;
            const targetY = Math.random() * gameData.gridSize.height;

            const healParticle = {
              x: x,
              y: y,
              targetY: targetY,
              speed: 1.5 + Math.random() * 1.5,
              size: 8 + Math.random() * 6,
              type: 'heal_rain',
              life: 2,
              color: '#22C55E'
            };
            gameData.particles.push(healParticle);
          }, i * 150);
        }

        showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `${event.name}: +${healAmount}血量！`, event.color, 3);
        updateGameInfo();
        break;
      }

      case 'monsterConfusion': {
        showFloatingText(9, 6, event.name + ' · 本波怪物入场眩晕 2 秒', event.color, 3);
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
function generateMonsters() {
  const isBossWave = gameData.currentWave === gameData.waveSettings.bossWave ||
    (gameData.endlessMode.active && gameData.currentWave % 20 === 0);

  if (isBossWave) {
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
  gameData.totalMonstersInWave += monsterCount;

  // 按类型分组生成怪物，实现交错生成
  const monstersByType = {};
  availableMonsters.forEach(type => {
    monstersByType[type] = [];
  });

  // 第11至15波逐步引入特殊兵种。
  const specialChance = Math.min(1, (gameData.currentWave - 10) / 5);

  // 生成怪物并按类型分组
  for (let i = 0; i < monsterCount; i++) {
    let monsterType;

    // 根据波次调整怪物类型概率
    if (gameData.currentWave <= 10 || (specialChance < 1 && Math.random() >= specialChance)) {
      // 早期波次以普通怪物为主
      const rand = Math.random();
      if (rand < 0.6) {
        monsterType = 'normal';
      } else if (rand < 0.85) {
        monsterType = 'fast';
      } else {
        monsterType = 'heavy';
      }
    } else if (gameData.currentWave <= 20) {
      // 中期波次怪物类型更加多样化
      const rand = Math.random();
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
        monsterType = rareTypes[Math.floor(Math.random() * rareTypes.length)];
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

      const rand = Math.random();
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
        if (Math.random() < newMonsterChance) {
          // 生成新增怪物
          const newMonsterTypes = ['ghost', 'poisoner', 'summoner', 'teleporter', 'splitter', 'vampire', 'shielder', 'berserker'];
          monsterType = newMonsterTypes[Math.floor(Math.random() * newMonsterTypes.length)];
        } else {
          // 生成原有稀有怪物
          const rareTypes = ['charger', 'assassin', 'reaper', 'ice-mage'];
          monsterType = rareTypes[Math.floor(Math.random() * rareTypes.length)];
        }
      }
    }

    if (gameData.currentWave >= 15 && monsterType === 'normal' && Math.random() < 0.35) {
      monsterType = Math.random() < 0.5 ? 'carapace' : 'sprinter';
    }
    const monsterData = gameData.monsterTypes.find(m => m.id === monsterType);

    // 应用难度乘数和波数加成
    const difficulty = gameData.difficultySettings[gameData.difficulty];
    let {health, speed, coreDamage} = monsterStats(monsterData, gameData.currentWave, difficulty);

    // 生成精英怪物
    let isElite = false;
    if (gameData.waveSettings.endlessMode && Math.random() < eliteMonsterChance) {
      isElite = true;
      health *= gameData.waveSettings.eliteMonsterHealthMultiplier;
      speed *= gameData.waveSettings.eliteMonsterSpeedMultiplier;
      coreDamage = Math.round(coreDamage * 1.35);
    }

    // 创建怪物
    const monster = {
      id: `monster-${gameData.currentWave}-${Date.now()}-${i}`,
      type: monsterType,
      spawnWave: gameData.currentWave,
      name: isElite ? `精英${monsterData.name}` : monsterData.name,
      health: health,
      maxHealth: health,
      speed: speed,
      coreDamage: coreDamage,
      baseCoreDamage: coreDamage,
      pathIndex: 0,
      progress: 0,
      isFlying: monsterType === 'drone',
      isStunned: false,
      isSlowed: false,
      isKnockedBack: false,
      knockbackDuration: 0,
      slowDuration: 0,
      isElite: isElite,
      reward: isElite ? Math.floor(monsterData.reward * gameData.waveSettings.eliteMonsterRewardMultiplier) : monsterData.reward,
      isInvulnerable: false,
      invulnerableDuration: 0,
      isBomberActivated: false,
      bomberTimer: 3 + Math.random() * 4,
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
      shieldHealth: monsterType === 'shielder' ? shieldCapacity(health,gameData.currentWave) : 0,
      shieldRegenTimer: 0,
      isInitialMonster: true // 标记为初始生成的怪物
    };

    // 对新波次生效，不重写场上旧怪物的状态。
    switch (gameData.endlessMode.event) {
      case 'monsterFrenzy':
        monster.speed *= 1.15;
        monster.health = monster.maxHealth = Math.round(monster.health * 0.9);
        break;
      case 'monsterSlow': monster.speed *= 0.8; break;
      case 'monsterConfusion':
        monster.isStunned = true;
        monster.stunDuration = 2;
        break;
    }
    monstersByType[monsterType].push(monster);
  }

  // 交错生成怪物
  const monsterQueues = [];
  availableMonsters.forEach(type => {
    if (monstersByType[type].length > 0) {
      monsterQueues.push({
        type: type,
        queue: [...monstersByType[type]],
        interval: 300 + Math.random() * 200 // 每个类型的生成间隔随机
      });
    }
  });

  // 交错生成计时器
  let globalTimer = 0;
  const interval = 100; // 检查间隔

  const timedByGame = gameData.endlessMode.active;
  function spawnNextMonster() {
    if (gameData.gameState !== 'game') return;

    // 检查每个类型队列是否可以生成下一个怪物
    monsterQueues.forEach(queue => {
      if (queue.queue.length > 0 && globalTimer % Math.round(queue.interval / interval) === 0) {
        const monster = queue.queue.shift();
        Object.assign(monster, spawnPosition());
        gameData.monsters.push(monster);
        gameData.monstersSpawned++; // 增加已生成怪物计数
      }
    });

    globalTimer++;

    // 如果还有怪物需要生成，继续下一轮
    const remainingMonsters = monsterQueues.reduce((total, queue) => total + queue.queue.length, 0);
    if (timedByGame) return remainingMonsters > 0;
    if (remainingMonsters > 0) {
      const timer = setTimeout(() => {
        spawnTimers.delete(timer);
        spawnNextMonster();
      }, interval);
      spawnTimers.add(timer);
    }
  }

  // 开始交错生成
  if (monsterQueues.length > 0 && spawnNextMonster()) {
    endlessQueues.add({time:0, spawn:spawnNextMonster});
  }
}

// 生成BOSS
function generateBoss() {

  // 获取BOSS数据
  const bossData = gameData.monsterTypes.find(m => m.id === gameData.waveSettings.bossMonster);

  if (!bossData) {
    console.error('未找到BOSS数据:', gameData.waveSettings.bossMonster);
    return;
  }

  // 应用难度乘数和波数加成
  const difficulty = gameData.difficultySettings[gameData.difficulty];
  const {health, speed, coreDamage} = monsterStats(bossData, gameData.currentWave, difficulty);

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

  gameData.monsters.push(boss);
  gameData.currentBoss = boss;

  // 设置BOSS波的波次追踪
  gameData.totalMonstersInWave++;
  gameData.monstersSpawned++;

  // 显示BOSS血条
  bossHealthBar.classList.remove('hidden');
  bossHealthText.classList.remove('hidden');
  updateBossHealthBar();
}

// 多个 Boss 同场时，当前 Boss 离场后切换到仍存活的 Boss。
function refreshBossAfterRemoval(monster) {
  if (monster !== gameData.currentBoss) return;
  gameData.currentBoss = gameData.monsters.find(m => m.type === gameData.waveSettings.bossMonster && m.health > 0) || null;
  updateBossHealthBar();
}

// 更新BOSS血条
function updateBossHealthBar() {
  if (!gameData.currentBoss) {
    // BOSS不存在，隐藏血条
    bossHealthBar.classList.add('hidden');
    bossHealthText.classList.add('hidden');
    return;
  }

  // 显示BOSS血条
  bossHealthBar.classList.remove('hidden');
  bossHealthText.classList.remove('hidden');

  const healthPercentage = (gameData.currentBoss.health / gameData.currentBoss.maxHealth) * 100;
  bossHealthFill.style.width = `${healthPercentage}%`;
  bossHealthText.textContent = `BOSS: ${Math.floor(gameData.currentBoss.health)}/${gameData.currentBoss.maxHealth}`;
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
      if (isMobileVersion) console.log(`  -> gameData.selectedTower类型: ${typeof gameData.selectedTower}`);
      placeTower(gridX, gridY);
    } else {
      console.log('  -> 没有选中炮塔');
      if (isMobileVersion) console.log('  -> gameData.selectedTower:', gameData.selectedTower);
    }
  } else if (isMobileVersion) {
    console.log('  -> 点击位置不在网格范围内');
  }
}

// 执行天之降诞技能
function executeSkySkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'sky');
  if (!skill) return;

  const effectMultiplier = 1 + (skill.level - 1) * 0.25;
  const damage = 1500 * effectMultiplier;

  // 对3x3区域造成伤害
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = monster.position.x - gridX;
    const dy = monster.position.y - gridY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 1.5) {
      monster.health -= damage;
      if (gameData.displaySettings.showDamageNumbers) {
        showFloatingText(monster.position.x, monster.position.y, `-${Math.floor(damage)}`, '#F59E0B', 1);
      }
      createHitEffect(monster.position.x, monster.position.y, 'sky');

      if (monster.health <= 0) {
        if (gameData.endlessMode.active) {
          gameData.endlessMode.totalKills++;
        }

        // 创建击杀粒子效果
        showMonsterDefeat(monster);

        gameData.monsters.splice(i, 1);

        const money = awardKill(monster);
        updateGameInfo();

        handleKillStreak();

        showFloatingText(monster.position.x, monster.position.y, `+${money}`, '#10B981');
        soundManager.playSound('enemyDieSound');

        refreshBossAfterRemoval(monster);
      }
    }
  }

  // 创建陨石效果
  createMeteorEffect(gridX, gridY);

  // 增加已选择数量
  gameData.skySkillSelections++;

  // 如果已经选择了3个地方，退出目标选择模式
  if (gameData.skySkillSelections >= 3) {
    gameData.isSkySkillActive = false;
    gameData.skySkillSelections = 0;
    showFloatingText(gridX, gridY, '天之降诞！', '#F59E0B', 2);
  } else {
    showFloatingText(gridX, gridY, `陨石落下！剩余${3 - gameData.skySkillSelections}次`, '#F59E0B', 2);
  }
}

// 执行风之涌动技能
function executeWindSkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'wind');
  if (!skill) return;

  const effectMultiplier = 1 + (skill.level - 1) * 0.25;
  const damage = 400 * effectMultiplier;
  const pullRange = 6 + (skill.level - 1) * 1; // 增加聚集范围

  // 将一定范围内的怪物聚集到目标点
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = gridX - monster.position.x;
    const dy = gridY - monster.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 只聚集一定范围内的怪物
    if (distance <= pullRange && distance > 0.5) {
      // 将怪物向目标点移动，保留一定的随机偏移
      const pullStrength = 0.7; // 聚集力度
      const offsetX = (Math.random() - 0.5) * 0.8;
      const offsetY = (Math.random() - 0.5) * 0.8;

      monster.position.x += (dx / distance) * pullStrength + offsetX * 0.15;
      monster.position.y += (dy / distance) * pullStrength + offsetY * 0.15;

      monster.health -= damage;
      if (gameData.displaySettings.showDamageNumbers) {
        showFloatingText(monster.position.x, monster.position.y, `-${Math.floor(damage)}`, '#06B6D4', 1);
      }

      if (monster.health <= 0) {
        if (gameData.endlessMode.active) {
          gameData.endlessMode.totalKills++;
        }

        showMonsterDefeat(monster);

        gameData.monsters.splice(i, 1);

        const money = awardKill(monster);
        updateGameInfo();

        handleKillStreak();

        showFloatingText(monster.position.x, monster.position.y, `+${money}`, '#10B981');
        soundManager.playSound('enemyDieSound');

        refreshBossAfterRemoval(monster);
      }
    }
  }

  // 创建风效果
  createWindEffect(gridX, gridY);

  // 退出目标选择模式
  gameData.isWindSkillActive = false;

  showFloatingText(gridX, gridY, '风之涌动！', '#06B6D4', 2);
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

  const effectMultiplier = 1 + (skill.level - 1) * 0.25;
  const pushRange = 6 + (skill.level - 1) * 1; // 增加击退范围
  const pushDistance = 6 + (skill.level - 1) * 1; // 大幅增强击退距离
  const damage = 600 * effectMultiplier;

  // 对一定范围内的怪物进行击退和伤害
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = monster.position.x - gridX;
    const dy = monster.position.y - gridY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 只击退一定范围内的怪物
    if (distance <= pushRange && distance > 0.5) {
      if (monster.isFlying) {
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

      monster.health -= damage;
      if (gameData.displaySettings.showDamageNumbers) {
        showFloatingText(monster.position.x, monster.position.y, `-${Math.floor(damage)}`, '#8B5CF6', 1);
      }

      if (monster.health <= 0) {
        if (gameData.endlessMode.active) {
          gameData.endlessMode.totalKills++;
        }

        showMonsterDefeat(monster);

        gameData.monsters.splice(i, 1);

        const money = awardKill(monster);
        updateGameInfo();

        showFloatingText(monster.position.x, monster.position.y, `+${money}`, '#10B981');
        soundManager.playSound('enemyDieSound');

        refreshBossAfterRemoval(monster);
      }
    }
  }

  // 创建地震波效果
  createEarthquakeWaveEffect(gridX, gridY, pushRange);

  // 退出目标选择模式
  gameData.isEarthSkillActive = false;

  showFloatingText(gridX, gridY, '地之觉醒！', '#8B5CF6', 2);
}

// 执行冰之固结技能
function executeIceSkill(gridX, gridY) {
  const skill = gameData.playerSkills.find(s => s.id === 'ice');
  if (!skill) return;

  const effectMultiplier = 1 + (skill.level - 1) * 0.25;
  const freezeDuration = 4 + (skill.level - 1) * 1;
  const freezeRange = 4 + (skill.level - 1) * 1; // 冻结范围

  // 对一定范围内的怪物进行冻结
  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    const dx = monster.position.x - gridX;
    const dy = monster.position.y - gridY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 只冻结一定范围内的怪物
    if (distance <= freezeRange) {
      monster.isFrozen = true;
      monster.frozenTimer = freezeDuration;

      // 给被冻住的怪物添加冻结特效
      gameData.effects.push({
        type: 'frozen_monster',
        monsterIndex: i,
        lifetime: freezeDuration,
        maxLifetime: freezeDuration
      });
    }
  }

  // 创建冰冻范围特效
  createIceAreaEffect(gridX, gridY, freezeRange);

  // 退出目标选择模式
  gameData.isIceSkillActive = false;

  showFloatingText(gridX, gridY, '冰之固结！', '#60A5FA', 2);
}

// 创建陨石效果
function createMeteorEffect(x, y) {
  for (let i = 0; i < 15; i++) {
    const offsetX = (Math.random() - 0.5) * 3;
    const offsetY = (Math.random() - 0.5) * 3;

    gameData.effects.push({
      type: 'meteor',
      x: x + offsetX,
      y: y + offsetY,
      lifetime: 0.8,
      maxLifetime: 0.8,
      size: Math.random() * 0.4 + 0.2
    });
  }
}

// 创建风效果
function createWindEffect(x, y) {
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const distance = Math.random() * 1.5 + 0.5;

    gameData.effects.push({
      type: 'wind',
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      lifetime: 0.6,
      maxLifetime: 0.6,
      angle: angle,
      distance: distance
    });
  }
}

// 创建力之涌动特效
function createForceEffect() {
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * gameData.gridSize.width;
    const y = Math.random() * gameData.gridSize.height;

    gameData.effects.push({
      type: 'force',
      x: x,
      y: y,
      lifetime: 0.8,
      maxLifetime: 0.8,
      size: Math.random() * 0.3 + 0.2
    });
  }
}

// 创建水之生灵特效
function createWaterEffect() {
  const cores = mapCores();
  for (let i = 0; i < 15; i++) {
    const {x: centerX, y: centerY} = cores[i % cores.length];
    const angle = (i / 15) * Math.PI * 2;
    const distance = Math.random() * 1.5 + 0.5;

    gameData.effects.push({
      type: 'water',
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
      lifetime: 0.7,
      maxLifetime: 0.7,
      angle: angle,
      distance: distance
    });
  }
}

// 创建冰冻范围特效
function createIceAreaEffect(centerX, centerY, range) {
  // 创建冰冻范围的圆形特效
  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2;
    const distance = range * (0.8 + Math.random() * 0.4);

    gameData.effects.push({
      type: 'ice_area',
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
      lifetime: 0.8,
      maxLifetime: 0.8,
      size: Math.random() * 0.3 + 0.2
    });
  }

  // 创建中心冰晶
  for (let i = 0; i < 15; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 2;

    gameData.effects.push({
      type: 'ice',
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
      lifetime: 0.6,
      maxLifetime: 0.6,
      size: Math.random() * 0.4 + 0.3
    });
  }
}

// 创建冰之固结特效
function createIceEffect() {
  for (let i = 0; i < 25; i++) {
    const x = Math.random() * gameData.gridSize.width;
    const y = Math.random() * gameData.gridSize.height;

    gameData.effects.push({
      type: 'ice',
      x: x,
      y: y,
      lifetime: 0.6,
      maxLifetime: 0.6,
      size: Math.random() * 0.4 + 0.3
    });
  }
}

// 创建从天而降的光柱特效
function createLightBeamEffect(x, y) {
  gameData.effects.push({
    type: 'light_beam',
    x: x,
    y: y,
    lifetime: 0.5,
    maxLifetime: 0.5
  });
}

// 创建命之主宰特效
function createLifeEffect() {
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * gameData.gridSize.width;
    const y = Math.random() * gameData.gridSize.height;

    gameData.effects.push({
      type: 'life',
      x: x,
      y: y,
      lifetime: 0.9,
      maxLifetime: 0.9,
      size: Math.random() * 0.5 + 0.3
    });
  }
}

// 创建终极信任特效
function createUltimateEffect() {
  const waveCount = 3;
  for (let wave = 0; wave < waveCount; wave++) {
    for (let i = 0; i < 20; i++) {
      const y = (i / 20) * gameData.gridSize.height;

      gameData.effects.push({
        type: 'ultimate_wave',
        x: -2 - wave * 2,
        y: y,
        targetX: gameData.gridSize.width + 2,
        targetY: y,
        lifetime: 1.5 + wave * 0.3,
        maxLifetime: 1.5 + wave * 0.3,
        wave: wave,
        damageDealt: false
      });
    }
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
  tower.cooldown = tower.fireRate;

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
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 0.6) {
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
  gameData.selectedTower = null;
  document.querySelectorAll('.tower-option.selected').forEach(option => option.classList.remove('selected'));

  if (gameData.isHowitzerTargeting) {
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '已取消', '#EF4444', 2);
  }
  gameData.isHowitzerTargeting = false;
  gameData.selectedHowitzer = null;
  gameData.selectedTargetCell = null;
  gameData.isSkySkillActive = false;
  gameData.skySkillSelections = 0;
  gameData.isWindSkillActive = false;
  gameData.isEarthSkillActive = false;
  gameData.isIceSkillActive = false;
}

// 放置炮塔
function placeTower(x, y) {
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
  if (!towerData) return;

  // 检查金钱是否足够
  if (gameData.money < towerData.price) {
    showInsufficientFunds(towerData.price);
    return;
  }

  // 创建炮塔
  const tower = {
    id: `tower-${Date.now()}`,
    type: towerData.id,
    baseStats: { ...towerData },
    name: towerData.name,
    range: towerData.range,
    damage: towerData.damage,
    fireRate: towerData.fireRate,
    invested: towerData.price,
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
  gameData.money -= towerData.price;
  updateGameInfo();

  // 添加炮塔
  gameData.towers.push(tower);

  // 更新统计
  gameData.gameStats.towersBuilt++;
  gameData.gameStats.moneySpent += towerData.price;

  // 添加到阻挡单元格
  gameData.blockedCells.add(`${x},${y}`);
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
  return tower.type !== 'repair' && tower.type !== 'magnetic';
}

function syncAimPanel(tower) {
  const panel = document.getElementById('aim-panel');
  panel.hidden = !supportsAim(tower);
  if (panel.hidden) return;
  const mode = tower.targetMode || 'nearest';
  for (const button of panel.querySelectorAll('[data-aim]')) {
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
    tower.targetMode=button.dataset.aim;
    syncAimPanel(tower);
    status.textContent=tower.type==='howitzer'?'已设置技能齐射':'已设置此塔';
    return;
  }
  let count=0;
  for (const other of gameData.towers) {
    if (!supportsAim(other) || (button.dataset.apply==='same' && other.type!==tower.type)) continue;
    other.targetMode=tower.targetMode || 'nearest';
    count++;
  }
  status.textContent='已应用到 '+count+' 座塔';
}

// 显示炮塔信息
function showTowerInfo(tower) {
  // 存储当前选中的炮塔（用于查看信息）
  if (gameData.selectedTowerForInfo !== tower) {
    document.getElementById('aim-status').textContent = tower.type === 'howitzer' ? '仅技能齐射' : '选择后立即生效';
    document.querySelector('.tower-info-header .unit-icon')?.remove();
    document.querySelector('.tower-info-header').prepend(unitArt.icon('tower',tower.type));
    document.querySelector('.tower-info').scrollTop=0;
  }
  gameData.selectedTowerForInfo = tower;
  syncAimPanel(tower);

  // 设置炮塔信息
  towerInfoName.textContent = tower.name;
  towerInfoLevel.textContent = tower.maxHealth
    ? tower.level + ' · 耐久 ' + Math.ceil(tower.health) + '/' + tower.maxHealth + (tower.guardTime > 0 ? ' · 保护中' : '')
    : tower.level;
  towerInfoRange.textContent = attackRange(tower);
  towerInfoDamage.textContent = tower.type === 'repair' ? '治疗 +' + repairAmount(tower.level) : Number(shotDamage(tower).toFixed(2));
  towerInfoFireRate.textContent = Number(tower.fireRate.toFixed(3));
  if (tower.type === 'repair') {
    const rank = repairTeam().indexOf(tower);
    const role = rank<0 ? '冻结中' : rank>2 ? '待命' : '治疗效率 ' + [100,50,25][rank] + '%';
    const limit = tower.skillActive ? 45 : 30;
    towerInfoSpecial.textContent = role + ' · 本轮剩余 ' + Math.max(0,limit-gameData.repairUsed).toFixed(1) + ' 点。' + tower.special;
  } else towerInfoSpecial.textContent = tower.special;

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
      skillUpgradeCostSpan.textContent = `(升级: ${skillUpgradeCost} 金币)`;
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

  // 计算出售金额
  const sellAmountValue = towerRefund(tower);
  sellAmount.textContent = sellAmountValue;

  // 显示炮塔信息界面
  towerInfoScreen.classList.remove('hidden');

  // 如果是加农炮，添加发射按钮
  const towerInfoButtons = document.querySelector('.tower-info-buttons');
  let fireButton = document.getElementById('fire-howitzer');

  if (tower.type === 'howitzer') {
    // 如果按钮不存在，创建新按钮
    if (!fireButton) {
      fireButton = document.createElement('div');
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
  towerInfoScreen.classList.add('hidden');
  gameData.selectedTowerForInfo = null;

  // 移除加农炮发射按钮
  const fireButton = document.getElementById('fire-howitzer');
  if (fireButton) {
    fireButton.remove();
  }

  // 退出加农炮目标选择模式
  gameData.isHowitzerTargeting = false;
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
  gameData.isHowitzerTargeting = true;
  gameData.selectedHowitzer = tower;
  gameData.selectedTargetCell = null;

  // 显示目标选择提示
  showFloatingText(tower.position.x, tower.position.y - 2, '点击选择目标，右键取消', '#F59E0B', 3);
}

// 升级炮塔
function upgradeTower() {
  if (!gameData.selectedTowerForInfo) return;

  const tower = gameData.selectedTowerForInfo;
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

  // 更新炮塔信息
  showTowerInfo(tower);
}

// 出售炮塔
function sellTower() {
  if (!gameData.selectedTowerForInfo) return;

  const tower = gameData.selectedTowerForInfo;
  const sellAmountValue = towerRefund(tower);

  // 添加金钱
  gameData.money += sellAmountValue;
  updateGameInfo();

  // 从阻挡单元格中移除
  gameData.blockedCells.delete(`${tower.position.x},${tower.position.y}`);

  // 移除炮塔
  const index = gameData.towers.indexOf(tower);
  if (index !== -1) {
    gameData.towers.splice(index, 1);
  }

  // 隐藏炮塔信息界面
  towerInfoScreen.classList.add('hidden');
  gameData.selectedTowerForInfo = null;
  gameData.buildHoverStartTime = 0;
}

// 更新游戏信息
function updateGameInfo() {
  difficultyDisplay.textContent = `难度: ${getDifficultyName(gameData.difficulty)}`;

  // 无尽模式显示 ∞
  const waveDisplayText = gameData.waveSettings.endlessMode && gameData.currentWave > gameData.waveSettings.maxBaseWave
    ? `波数: ${gameData.currentWave} (∞)`
    : `波数: ${gameData.currentWave}/${gameData.waveSettings.maxBaseWave}`;
  waveDisplay.textContent = waveDisplayText;

  moneyDisplay.textContent = `金钱: ${gameData.money}`;

  // 显示核心血量和护盾
  const shieldText = gameData.coreShield > 0 ? ` (+${gameData.coreShield.toFixed(1)})` : '';
  coreHealthDisplay.textContent = `${mapCores().length > 1 ? "共享生命" : "核心血量"}: ${gameData.coreHealth.toFixed(1)}${shieldText}`;

  // 显示/隐藏无尽模式统计
  if (gameData.endlessMode.active) {
    endlessStats.classList.remove('hidden');
    endlessKills.textContent = `击杀: ${gameData.endlessMode.totalKills}`;
  } else {
    endlessStats.classList.add('hidden');
  }

  // 更新FPS显示
  if (gameData.fps) {
    fpsDisplay.textContent = `FPS: ${gameData.fps}`;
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
  moneyDisplay.textContent = `金钱: ${gameData.money}`;
}

// 执行玩家技能效果
function addSkillShield(amount) {
  const gain = gameData.endlessMode.active ? Math.min(amount, Math.max(0, 100 - gameData.coreShield)) : amount;
  gameData.coreShield += gain;
  return gain;
}

function executePlayerSkill(skill) {
  const effectMultiplier = 1 + (skill.level - 1) * 0.25;

  // 更新统计
  gameData.gameStats.skillsUsed++;

  switch (skill.id) {
    case 'force':
      gameData.forceMultiplier = 1 + effectMultiplier;
      gameData.forceUntil = gameData.skillClock + 10000;
      createForceEffect();
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '力之涌现！伤害提升！', '#EF4444', 2);
      break;

    case 'sky':
      gameData.isSkySkillActive = true;
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择陨石落点！', '#F59E0B', 3);
      break;

    case 'earth':
      gameData.isEarthSkillActive = true;
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择地震中心！', '#8B5CF6', 3);
      break;

    case 'water': {
      const healAmount = 40 * effectMultiplier;
      const shieldAmount = 20 * effectMultiplier;
      gameData.coreHealth = Math.min(100, gameData.coreHealth + healAmount);
      addSkillShield(shieldAmount);
      updateGameInfo();
      createWaterEffect();
      showFloatingText(mapCores()[0].x, mapCores()[0].y, `+${Math.floor(healAmount)}`, '#10B981', 2);
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '水之生灵！', '#3B82F6', 2);
      break;
    }

    case 'wind':
      gameData.isWindSkillActive = true;
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择聚怪点！', '#06B6D4', 3);
      break;

    case 'ice':
      gameData.isIceSkillActive = true;
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '点击地图选择冻结范围！', '#60A5FA', 3);
      break;

    case 'life': {
      const targetCount = 6 + (skill.level - 1) * 1;
      const damage = 1000 * effectMultiplier;

      // 依次给敌人造成伤害，每个敌人之间有延迟
      let delay = 0;
      for (let i = 0; i < targetCount && i < gameData.monsters.length; i++) {
        const monster = gameData.monsters[i];

        setTimeout(() => {
          if (gameData.monsters.includes(monster)) {
            monster.health -= damage;
            if (gameData.displaySettings.showDamageNumbers) {
              showFloatingText(monster.position.x, monster.position.y, `-${Math.floor(damage)}`, '#A855F7', 1);
            }

            // 创建从天而降的光柱特效
            createLightBeamEffect(monster.position.x, monster.position.y);

            if (monster.health <= 0) {
              if (gameData.endlessMode.active) {
                gameData.endlessMode.totalKills++;
              }

              showMonsterDefeat(monster);

              const index = gameData.monsters.indexOf(monster);
              if (index !== -1) {
                gameData.monsters.splice(index, 1);
              }

              const money = awardKill(monster);
              updateGameInfo();

              handleKillStreak();

              showFloatingText(monster.position.x, monster.position.y, `+${money}`, '#10B981');
              soundManager.playSound('enemyDieSound');

              refreshBossAfterRemoval(monster);
            }
          }
        }, delay);

        delay += 200; // 每个光柱之间间隔200ms
      }

      createLifeEffect();
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '命之主宰！', '#A855F7', 2);
      break;
    }

    case 'ultimate': {
      const ultimateDamage = 4000 * effectMultiplier;
      const ultimateShield = 50 * effectMultiplier;

      const gained = addSkillShield(ultimateShield);
      updateGameInfo();
      createUltimateEffect();
      showFloatingText(mapCores()[0].x, mapCores()[0].y, `+${Math.floor(gained)}🛡️`, '#3B82F6', 2);
      showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, '终极信任！', '#DC2626', 2);
      break;
    }
  }
}

// 创建地震波效果
function createEarthquakeWaveEffect(centerX, centerY, range) {
  // 创建多个向外扩散的波纹
  for (let wave = 0; wave < 3; wave++) {
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const distance = (wave + 1) * (range / 3);

      gameData.effects.push({
        type: 'earthquake_wave',
        x: centerX,
        y: centerY,
        targetX: centerX + Math.cos(angle) * distance,
        targetY: centerY + Math.sin(angle) * distance,
        lifetime: 0.3 + wave * 0.2,
        maxLifetime: 0.3 + wave * 0.2,
        wave: wave,
        angle: angle
      });
    }
  }

  // 创建中心震动效果
  for (let i = 0; i < 15; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 1.5;

    gameData.effects.push({
      type: 'earthquake',
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
      lifetime: 0.6,
      maxLifetime: 0.6,
      size: Math.random() * 0.5 + 0.3
    });
  }
}

// 创建地震效果
function createEarthquakeEffect() {
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * gameData.gridSize.width;
    const y = Math.random() * gameData.gridSize.height;

    gameData.effects.push({
      type: 'earthquake',
      x: x,
      y: y,
      lifetime: 0.5,
      maxLifetime: 0.5,
      size: Math.random() * 0.5 + 0.3
    });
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
function showFloatingText(gridX, gridY, text, color) {
  if (gameData.displaySettings && !gameData.displaySettings.showFloatingText) return;

  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const floatingText = {
    x,
    y,
    text,
    color,
    time: 0
  };

  gameData.floatingTexts.push(floatingText);
}

// 创建爆炸效果
function createExplosion(gridX, gridY, radius) {
  const x = gameData.gridOffset.x + gridX * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + gridY * gameData.cellSize + gameData.cellSize / 2;

  const explosion = {
    x,
    y,
    radius: radius * gameData.cellSize,
    time: 0
  };

  gameData.explosions.push(explosion);
}

// 创建激光效果
function createLaser(startX, startY, endX, endY, towerType) {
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
    case 'flame':
      effect.type = 'flame_hit';
      effect.color = hexToRgb(towerColor || '#F59E0B');
      break;
    case 'storm':
      effect.type = 'storm_hit';
      effect.color = hexToRgb(towerColor || '#06B6D4');
      break;
    case 'magnetic':
      effect.type = 'magnetic_hit';
      effect.color = hexToRgb(towerColor || '#8B5CF6');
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

  if (gameData.particles.length >= particleLimit()) return;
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

  // 创建第二个冲击波
  setTimeout(() => {
    gameData.effects.push({
      type: 'crit_shockwave',
      x: x,
      y: y,
      size: 0,
      maxSize: gameData.cellSize * 1.2,
      time: 0,
      maxTime: 0.3,
      color: '255, 165, 0'
    });
  }, 100);
}
