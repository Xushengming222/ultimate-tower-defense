// 画面、预览和触摸使用同一套 CSS 像素坐标，旋转屏幕时重新对齐。
function resizeCanvas() {
  const container=gameCanvas.parentElement;
  const w=container.clientWidth, h=container.clientHeight;
  if(!w || !h)return;
  if(w!==mobileView.w||h!==mobileView.h){mobileView.w=w;mobileView.h=h;resetMobileView()}
  const {width,height}=gameData.gridSize;
  const band=Math.min(bossBandHeight(),h*.35);
  const size=Math.min(w/width,(h-band)/height);
  const ratio=window.devicePixelRatio||1;
  // 同尺寸写入也会清空画布。首次布局和方向变化可能连续触发两次观察回调。
  const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
  if(gameCanvas.width!==pw)gameCanvas.width=pw;
  if(gameCanvas.height!==ph)gameCanvas.height=ph;
  gameCanvas.style.width=w+'px';
  gameCanvas.style.height=h+'px';
  gameData.gridOffset={x:(w-size*width)/2,y:Math.max(band,(h-size*height)/2)};
  gameData.cellSize=gameData.effectiveCellSize=size;
}

function toggleMobilePanel(id) {
  hideAbilityTip();
  for(const panel of document.querySelectorAll('.mobile-panel')) {
    const open=panel.id===id && panel.classList.contains('hidden');
    panel.classList.toggle('hidden',!open);
    document.getElementById(panel.id.replace('-panel','-btn')).setAttribute('aria-expanded',String(open));
  }
  syncIntelButton();
}

function syncMobileChoice(){
  const cancel=document.getElementById('mobile-cancel');
  const tower=gameData.towerTypes.find(t=>t.id===gameData.selectedTower);
  cancel.hidden=!tower && !selectingTarget();
  for(const btn of document.querySelectorAll('#quick-build button'))btn.setAttribute('aria-pressed',String(btn.dataset.type===tower?.id));
  cancel.textContent=selectingTarget()?'取消选点':'取消建造'+(tower?' · '+tower.name:'');
  syncIntelButton();
}

// 缩放仅作用于显示层。getGridPoint 通过变换后的边界框反推原画布坐标。
const mobileView={scale:1,x:0,y:0};
function resetMobileView(){
  Object.assign(mobileView,{scale:1,x:0,y:0,gesture:null});
  gameCanvas.style.transform='';const reset=document.getElementById('map-fit');if(reset)reset.hidden=true;
}
function zoomMap(touches,start){
  const v=mobileView,[a,b]=touches,rect=gameCanvas.parentElement.getBoundingClientRect();
  const x=(a.clientX+b.clientX)/2-rect.left,y=(a.clientY+b.clientY)/2-rect.top;
  const distance=Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  if(start||!v.gesture){
    stopInspect();touchId=null;clearCanvasHover();
    v.gesture={x:(x-v.x)/v.scale,y:(y-v.y)/v.scale,scale:v.scale,distance};return;
  }
  const p=v.gesture;
  v.scale=Math.min(3,Math.max(1,p.scale*distance/p.distance));
  v.x=Math.min(0,Math.max(rect.width*(1-v.scale),x-p.x*v.scale));
  v.y=Math.min(0,Math.max(rect.height*(1-v.scale),y-p.y*v.scale));
  gameCanvas.style.transform='translate('+v.x+'px,'+v.y+'px) scale('+v.scale+')';
  document.getElementById('map-fit').hidden=v.scale<=1;
}
const favoriteKey=()=>sessionKey+'.quick.v1';
let favorites=[];
function editFavorites(){
  const d=document.createElement('dialog');d.className='unit-demo quick-editor';
  d.innerHTML='<header><strong>收藏快捷建筑</strong><button>完成</button></header><p>最多选 5 座，空位自动显示最近使用的建筑。征召时只显示已解锁的塔。</p><section></section>';
  document.body.append(d);const list=d.querySelector('section');
  function refresh(){for(const b of list.children){const n=favorites.indexOf(b.dataset.id);b.setAttribute('aria-pressed',String(n>=0));b.disabled=n<0&&favorites.length===5;b.lastChild.textContent=n<0?'':String(n+1)}}
  for(const t of gameData.towerTypes){
    const b=document.createElement('button');b.dataset.id=t.id;b.append(unitArt.icon('tower',t.id),t.name,document.createElement('small'));
    b.onclick=()=>{favorites=favorites.includes(t.id)?favorites.filter(id=>id!==t.id):[...favorites,t.id];refresh()};list.append(b);
  }
  d.onkeydown=e=>e.stopPropagation();d.querySelector('header button').onclick=()=>d.close();d.onclose=()=>{
    try{localStorage.setItem(favoriteKey(),JSON.stringify(favorites))}catch{sessionNotice('收藏仅在本次打开期间生效')}
    refreshQuickBuild();d.remove();
  };refresh();d.showModal();
}
// 收藏优先，其余按最近选择补齐。
let quickTypes=[];
function refreshQuickBuild(reset=false){
  const row=document.getElementById('quick-build');
  if(reset)quickTypes=gameData.draft?gameData.draft.ids.slice(0,5):['energy','rapid','ice','pierce','anti-air'];
  const id=gameData.selectedTower;
  quickTypes=[...new Set([...favorites,id,...quickTypes,...(gameData.draft?.ids||['energy','rapid','ice','pierce','anti-air'])])]
    .filter(key=>key&&recruitment.allowed(key)).slice(0,5);
  row.replaceChildren();
  for(const type of quickTypes){
    const t=gameData.towerTypes.find(v=>v.id===type);
    if(!t||!recruitment.allowed(type))continue;
    const btn=document.createElement('button');
    btn.dataset.type=type;
    btn.dataset.price=t.price;
    btn.setAttribute('aria-pressed',String(type===id));
    const label=document.createElement('span'),cost=document.createElement('small');
    const voucher=bestVoucher(type);
    btn.classList.toggle('over-budget',!voucher&&gameData.money<t.price);
    label.textContent=t.name;
    cost.textContent=voucher?'免费 Lv.'+voucher.level:t.price+' 金币';
    btn.append(unitArt.icon('tower',type,voucher?.level||1,operations.skin(type)),label,cost);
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
  try{const ids=JSON.parse(localStorage.getItem(favoriteKey()));if(Array.isArray(ids))favorites=[...new Set(ids)].filter(id=>gameData.towerTypes.some(t=>t.id===id)).slice(0,5)}catch{}
  gameCanvas.style.transformOrigin='0 0';
  gameScreen.querySelector('.game-content').insertAdjacentHTML('beforeend','<button id="map-fit" hidden>全图</button>');
  document.getElementById('map-fit').onclick=resetMobileView;
  document.querySelector('#quick-dock header').innerHTML='<button id="quick-edit">☆ 收藏</button><small>点按建造 · 长按查看 · 双指缩放</small>';
  document.getElementById('quick-edit').onclick=editFavorites;
  new ResizeObserver(resizeCanvas).observe(gameCanvas.parentElement);
  for(const btn of document.querySelectorAll('.mobile-panel-btn')){
    const id=btn.id.replace('-btn','-panel');
    if(btn.id==='mobile-intel-btn'){
      btn.setAttribute('aria-controls','battle-intel');
      btn.setAttribute('aria-expanded','false');
      btn.onclick=()=>{
        if(btn.getAttribute('aria-expanded')==='true')foldPause(true);
        else openBattleIntel();
        soundManager.playSound('buttonClickSound');
      };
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
  gameCanvas.addEventListener('touchcancel',()=>{mobileView.gesture=null;touchId=null;stopInspect();clearCanvasHover()});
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
  if(event.touches.length===2){zoomMap(event.touches,true);return}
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
  if(event.touches.length===2){zoomMap(event.touches,false);return}
  const touch=event.touches[0];
  if(touchId===null || !touch || touch.identifier!==touchId)return;
  const {gridX:x,gridY:y}=getGridPoint(touch);
  if(x!==gameData.selectedCell?.x || y!==gameData.selectedCell?.y)clearTimeout(inspectTimer);
  gameData.selectedCell=x>=0 && x<gameData.gridSize.width && y>=0 && y<gameData.gridSize.height?{x,y}:null;
}
function handleCanvasTouchEnd(event){
  event.preventDefault();
  if(mobileView.gesture){mobileView.gesture=null;touchId=null;return}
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
