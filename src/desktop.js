// 调整画布大小
function resizeCanvas() {
  const container = gameCanvas.parentElement;
  const containerWidth = container.clientWidth;
  const containerHeight = container.clientHeight;

  // 计算合适的画布大小，确保游戏内容完全可见
  const gameWidth = gameData.gridSize.width * gameData.cellSize + 200; // 200像素用于右侧炮塔选择面板
  const gameHeight = gameData.gridSize.height * gameData.cellSize + 100; // 100像素用于顶部信息栏

  // 获取设备像素比，用于高分辨率屏幕
  const pixelRatio = window.devicePixelRatio || 1;

  // 设置画布大小，使用更高的分辨率以提高清晰度
  gameCanvas.width = Math.max(gameWidth, containerWidth) * pixelRatio;
  gameCanvas.height = Math.max(gameHeight, containerHeight) * pixelRatio;

  // 设置CSS显示大小
  gameCanvas.style.width = Math.max(gameWidth, containerWidth) + 'px';
  gameCanvas.style.height = Math.max(gameHeight, containerHeight) + 'px';

  // 重新计算网格偏移，确保居中显示
  gameData.gridOffset = {
    x: (gameCanvas.width / pixelRatio - gameData.gridSize.width * gameData.cellSize) / 2,
    y: (gameCanvas.height / pixelRatio - gameData.gridSize.height * gameData.cellSize) / 2
  };

  // 保存像素比供渲染使用
  gameData.pixelRatio = pixelRatio;
}

// 移动端触摸支持
function handleCanvasTouchStart(event) {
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

  // 模拟点击事件
  if (gameData.selectedCell) {
    handleCanvasClick({ clientX: event.changedTouches[0].clientX, clientY: event.changedTouches[0].clientY });
  }
}
