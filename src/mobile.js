// 画面、预览和触摸使用同一套 CSS 像素坐标，旋转屏幕时重新对齐。
function resizeCanvas() {
  const container=gameCanvas.parentElement;
  const w=container.clientWidth, h=container.clientHeight;
  if(!w || !h)return;
  const {width,height}=gameData.gridSize;
  const size=Math.min(w/width,h/height);
  const ratio=window.devicePixelRatio||1;
  // 同尺寸写入也会清空画布。首次布局和方向变化可能连续触发两次观察回调。
  const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
  if(gameCanvas.width!==pw)gameCanvas.width=pw;
  if(gameCanvas.height!==ph)gameCanvas.height=ph;
  gameCanvas.style.width=w+'px';
  gameCanvas.style.height=h+'px';
  gameData.gridOffset={x:(w-size*width)/2,y:(h-size*height)/2};
  gameData.cellSize=gameData.effectiveCellSize=size;
}

function toggleMobilePanel(id) {
  hideAbilityTip();
  for(const panel of document.querySelectorAll('.mobile-panel')) {
    const open=panel.id===id && panel.classList.contains('hidden');
    panel.classList.toggle('hidden',!open);
    document.getElementById(panel.id.replace('-panel','-btn')).setAttribute('aria-expanded',String(open));
  }
}

function syncMobileChoice(){
  const cancel=document.getElementById('mobile-cancel');
  const tower=gameData.towerTypes.find(t=>t.id===gameData.selectedTower);
  cancel.hidden=!tower && !selectingTarget();
  for(const btn of document.querySelectorAll('#quick-build button'))btn.setAttribute('aria-pressed',String(btn.dataset.type===tower?.id));
  cancel.textContent=selectingTarget()?'取消选点':'取消建造'+(tower?' · '+tower.name:'');
}

// 常用栏优先显示本局最近选择的建筑，所有操作复用完整建造列表。
let quickTypes=[];
function refreshQuickBuild(reset=false){
  const row=document.getElementById('quick-build');
  if(reset)quickTypes=['energy','rapid','ice','pierce','anti-air'];
  const id=gameData.selectedTower;
  if(id && !quickTypes.includes(id))quickTypes=[id,...quickTypes.slice(0,4)];
  row.replaceChildren();
  for(const type of quickTypes){
    const t=gameData.towerTypes.find(v=>v.id===type);
    if(!t)continue;
    const btn=document.createElement('button');
    btn.dataset.type=type;
    btn.setAttribute('aria-pressed',String(type===id));
    const label=document.createElement('span'),cost=document.createElement('small');
    const voucher=bestVoucher(type);
    label.textContent=t.name;
    cost.textContent=voucher?'免费 Lv.'+voucher.level:t.price+' 金币';
    btn.append(unitArt.icon('tower',type,voucher?.level||1),label,cost);
    btn.onclick=()=>towerSelection.querySelector('[data-id="'+type+'"]').click();
    row.append(btn);
  }
}
let inspectTimer,inspected=false;
function stopInspect(){
  clearTimeout(inspectTimer);
  if(inspected){clearCanvasHover();inspected=false}
}

function bindMobilePanels() {
  gameScreen.insertAdjacentHTML('beforeend','<section id="quick-dock"><header>快捷建造 <small>点按放置 · 长按建筑查看范围</small></header><div id="quick-build"></div></section>');
  new ResizeObserver(resizeCanvas).observe(gameCanvas.parentElement);
  for(const btn of document.querySelectorAll('.mobile-panel-btn')){
    const id=btn.id.replace('-btn','-panel');
    if(btn.id==='mobile-intel-btn'){
      btn.setAttribute('aria-controls','battle-intel');
      btn.setAttribute('aria-expanded','false');
      btn.onclick=()=>{openBattleIntel();btn.setAttribute('aria-expanded',String(document.getElementById('battle-intel').open));soundManager.playSound('buttonClickSound')};
      continue;
    }
    btn.setAttribute('aria-controls',id);
    btn.setAttribute('aria-expanded','false');
    btn.onclick=()=>{toggleMobilePanel(id);soundManager.playSound('buttonClickSound')};
  }
  for(const btn of document.querySelectorAll('.mobile-panel-close')){
    btn.setAttribute('aria-label','收起面板');
    btn.onclick=()=>toggleMobilePanel();
  }
  const cancel=document.createElement('button');
  cancel.id='mobile-cancel';
  cancel.hidden=true;
  gameScreen.append(cancel);
  cancel.onclick=e=>{handleCanvasRightClick(e);syncMobileChoice()};
  towerSelection.addEventListener('click',e=>{
    if(!e.target.closest('.tower-option'))return;
    refreshQuickBuild();
    toggleMobilePanel();
    syncMobileChoice();
  });
  document.addEventListener('click',()=>{if(gameData.gameState==='game')syncMobileChoice()});
  gameCanvas.addEventListener('touchcancel',()=>{touchId=null;stopInspect();clearCanvasHover()});
  document.addEventListener('click',e=>{
    if(!e.target.closest('.mobile-panel,.mobile-panel-btn,.ability header'))hideAbilityTip();
  });
}

let touchId=null;
function handleCanvasTouchStart(event){
  event.preventDefault();
  stopInspect();
  if(document.querySelector('.mobile-panel:not(.hidden)')){
    toggleMobilePanel();
    touchId=null;
    return;
  }
  if(event.touches.length!==1){touchId=null;clearCanvasHover();return}
  touchId=event.touches[0].identifier;
  handleCanvasTouchMove(event);
  const cell=gameData.selectedCell;
  if(!cell || selectingTarget())return;
  const tower=gameData.towers.find(t=>t.position.x===cell.x && t.position.y===cell.y);
  if(tower)inspectTimer=setTimeout(()=>{
    if(!gameData.towers.includes(tower))return;
    inspected=true;
    gameData.hoverTower=tower;
    gameData.hoverStartTime=Date.now()-2100;
    updateTowerReadout();
  },450);
}
function handleCanvasTouchMove(event){
  event.preventDefault();
  const touch=event.touches[0];
  if(touchId===null || !touch || touch.identifier!==touchId)return;
  const {gridX:x,gridY:y}=getGridPoint(touch);
  if(x!==gameData.selectedCell?.x || y!==gameData.selectedCell?.y)clearTimeout(inspectTimer);
  gameData.selectedCell=x>=0 && x<gameData.gridSize.width && y>=0 && y<gameData.gridSize.height?{x,y}:null;
}
function handleCanvasTouchEnd(event){
  event.preventDefault();
  const touch=event.changedTouches[0];
  if(touchId===null || !touch || touch.identifier!==touchId)return;
  touchId=null;
  if(!inspected){
    // 某些模拟器的 touchend 对象没有继承 canvas target，显式传递坐标和目标。
    handleCanvasClick({clientX:touch.clientX,clientY:touch.clientY,target:gameCanvas,preventDefault(){}});
  }
  stopInspect();
  gameData.selectedCell=null;
  syncMobileChoice();
}
