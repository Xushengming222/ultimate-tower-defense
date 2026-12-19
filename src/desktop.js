// 两侧面板已占用布局宽度，按实际可用空间缩放地图，给收起按钮、技能栏留出位置。
function resizeCanvas() {
  const host=gameCanvas.parentElement,w=host.clientWidth,h=host.clientHeight;
  if(!w || !h)return;
  const ratio=window.devicePixelRatio||1;
  const {width,height}=gameData.gridSize;
  const inset=Math.min(30,w*.1),top=Math.min(38,h*.08),bottom=Math.min(76,h*.18);
  const size=Math.min((w-2*inset)/width,(h-top-bottom)/height);
  const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
  if(gameCanvas.width!==pw)gameCanvas.width=pw;
  if(gameCanvas.height!==ph)gameCanvas.height=ph;
  gameCanvas.style.width=w+"px";gameCanvas.style.height=h+"px";
  gameData.gridOffset={x:(w-size*width)/2,y:top+(h-top-bottom-size*height)/2};
  gameData.cellSize=size;
  gameData.pixelRatio=ratio;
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
