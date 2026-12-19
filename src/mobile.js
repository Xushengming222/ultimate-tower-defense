// 调整画布大小
function resizeCanvas() {
  const container = gameCanvas.parentElement;
  const containerWidth = container.clientWidth;
  const containerHeight = container.clientHeight;

  console.log('resizeCanvas被调用');
  console.log(`  容器大小 - width: ${containerWidth}, height: ${containerHeight}`);
  console.log(`  网格大小 - width: ${gameData.gridSize.width}, height: ${gameData.gridSize.height}`);

  // 按可见区域缩放，战斗特效、绘制和触摸共用同一格宽。
  const effectiveCellSize = Math.min(40,
    (containerWidth || window.innerWidth) / gameData.gridSize.width,
    (containerHeight || window.innerHeight) / gameData.gridSize.height);
  gameData.cellSize = effectiveCellSize;

  // 计算网格的实际大小
  const gridWidth = gameData.gridSize.width * effectiveCellSize;
  const gridHeight = gameData.gridSize.height * effectiveCellSize;

  console.log(`  网格实际大小 - width: ${gridWidth}, height: ${gridHeight}`);

  // 画布大小等于网格大小，但至少等于容器大小
  const gameWidth = Math.max(gridWidth, containerWidth);
  const gameHeight = Math.max(gridHeight, containerHeight);

  console.log(`  游戏大小 - width: ${gameWidth}, height: ${gameHeight}`);

  // 设置画布大小，使用更高的分辨率以提高清晰度
  const pixelRatio = window.devicePixelRatio || 1;
  gameCanvas.width = gameWidth * pixelRatio;
  gameCanvas.height = gameHeight * pixelRatio;

  console.log(`  画布实际大小 - width: ${gameCanvas.width}, height: ${gameCanvas.height}`);

  // 设置CSS显示大小
  gameCanvas.style.width = gameWidth + 'px';
  gameCanvas.style.height = gameHeight + 'px';

  console.log(`  画布CSS大小 - width: ${gameCanvas.style.width}, height: ${gameCanvas.style.height}`);

  gameData.gridOffset = {
    x: (gameWidth - gridWidth) / 2,
    y: (gameHeight - gridHeight) / 2
  };

  // 保存有效的格子大小供渲染使用
  gameData.effectiveCellSize = effectiveCellSize;
}

function bindMobilePanels() {
  // 移动端底部按钮
  const mobileTowerBtn = document.getElementById('mobile-tower-btn');
  console.log('建筑按钮元素:', mobileTowerBtn);
  if (mobileTowerBtn) {
    console.log('添加建筑按钮事件监听器');
    mobileTowerBtn.addEventListener('click', (e) => {
      console.log('建筑按钮被点击', e);
      e.preventDefault();
      e.stopPropagation();
      toggleMobilePanel('mobile-tower-panel');
      soundManager.playSound('buttonClickSound');
    });
    mobileTowerBtn.addEventListener('touchstart', (e) => {
      console.log('建筑按钮被触摸', e);
      e.preventDefault();
      e.stopPropagation();
      toggleMobilePanel('mobile-tower-panel');
      soundManager.playSound('buttonClickSound');
    });
  }

  const mobileSkillBtn = document.getElementById('mobile-skill-btn');
  console.log('技能按钮元素:', mobileSkillBtn);
  if (mobileSkillBtn) {
    console.log('添加技能按钮事件监听器');
    mobileSkillBtn.addEventListener('click', (e) => {
      console.log('技能按钮被点击', e);
      e.preventDefault();
      e.stopPropagation();
      toggleMobilePanel('mobile-skill-panel');
      soundManager.playSound('buttonClickSound');
    });
    mobileSkillBtn.addEventListener('touchstart', (e) => {
      console.log('技能按钮被触摸', e);
      e.preventDefault();
      e.stopPropagation();
      toggleMobilePanel('mobile-skill-panel');
      soundManager.playSound('buttonClickSound');
    });
  }

  const mobilePlayerSkillBtn = document.getElementById('mobile-player-skill-btn');
  console.log('玩家技能按钮元素:', mobilePlayerSkillBtn);
  if (mobilePlayerSkillBtn) {
    console.log('添加玩家技能按钮事件监听器');
    mobilePlayerSkillBtn.addEventListener('click', (e) => {
      console.log('玩家技能按钮被点击', e);
      e.preventDefault();
      e.stopPropagation();
      toggleMobilePanel('mobile-player-skill-panel');
      soundManager.playSound('buttonClickSound');
    });
    mobilePlayerSkillBtn.addEventListener('touchstart', (e) => {
      console.log('玩家技能按钮被触摸', e);
      e.preventDefault();
      e.stopPropagation();
      toggleMobilePanel('mobile-player-skill-panel');
      soundManager.playSound('buttonClickSound');
    });
  }

  // 移动端弹窗关闭按钮
  document.querySelectorAll('.mobile-panel-close').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const panel = e.target.closest('.mobile-panel');
      if (panel) {
        panel.classList.add('hidden');
      }
      soundManager.playSound('buttonClickSound');
    });
  });
}

// 切换移动端弹窗
function toggleMobilePanel(panelId) {
  console.log('toggleMobilePanel被调用，panelId:', panelId);
  const panel = document.getElementById(panelId);
  console.log('找到的panel元素:', panel);
  if (!panel) {
    console.error('未找到panel:', panelId);
    return;
  }

  // 关闭所有弹窗
  document.querySelectorAll('.mobile-panel').forEach(p => {
    console.log('关闭弹窗:', p.id);
    p.classList.add('hidden');
  });

  // 打开目标弹窗
  console.log('打开弹窗:', panelId);
  panel.classList.remove('hidden');
  console.log('弹窗类名:', panel.className);
}
// 移动端触摸支持
function handleCanvasTouchStart(event) {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;

  event.preventDefault();
  const { gridX, gridY } = getGridPoint(event.touches[0]);

  console.log(`  计算的格子坐标 - gridX: ${gridX}, gridY: ${gridY}`);

  // 检查是否在网格范围内
  if (gridX >= 0 && gridX < gameData.gridSize.width && gridY >= 0 && gridY < gameData.gridSize.height) {
    gameData.selectedCell = { x: gridX, y: gridY };
    if (selectingTarget()) return;

    // 检查是否点击了已有的炮塔
    const clickedTower = gameData.towers.find(tower => tower.position.x === gridX && tower.position.y === gridY);
    if (clickedTower) {
      console.log('  -> 点击了已有炮塔');
      showTowerInfo(clickedTower);
      return;
    }

    // 如果有选中的炮塔，只显示预览，不立即放置
    if (gameData.selectedTower) {
      console.log(`  -> 选中的炮塔类型: ${gameData.selectedTower}，等待松手放置`);
    } else {
      console.log('  -> 没有选中炮塔');
    }
  } else {
    gameData.selectedCell = null;
    console.log('  -> 触摸位置不在网格范围内');
  }
}

function handleCanvasTouchMove(event) {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;

  event.preventDefault();
  const { gridX, gridY } = getGridPoint(event.touches[0]);

  // 检查是否在网格范围内
  if (gridX >= 0 && gridX < gameData.gridSize.width && gridY >= 0 && gridY < gameData.gridSize.height) {
    gameData.selectedCell = { x: gridX, y: gridY };
  } else {
    gameData.selectedCell = null;
  }
}

function handleCanvasTouchEnd(event) {
  if (gameData.gameState !== 'game' || gameData.isGameOver || gameData.isVictory) return;

  event.preventDefault();

  // preventDefault 会阻止合成的 click，选点技能与核弹在松手时复用鼠标逻辑。
  if (selectingTarget()) {
    if (event.changedTouches[0]) handleCanvasClick(event.changedTouches[0]);
    gameData.selectedCell=null;
    return;
  }

  // 如果有选中的炮塔且选中的格子有效，尝试放置炮塔
  if (gameData.selectedTower && gameData.selectedCell) {
    const gridX = gameData.selectedCell.x;
    const gridY = gameData.selectedCell.y;

    console.log(`触摸结束 - 尝试放置炮塔在 (${gridX}, ${gridY})`);

    // 检查是否点击了已有的炮塔
    const clickedTower = gameData.towers.find(tower => tower.position.x === gridX && tower.position.y === gridY);
    if (!clickedTower) {
      placeTower(gridX, gridY);
    }
  }

  // 清除selectedCell
  gameData.selectedCell = null;
}
