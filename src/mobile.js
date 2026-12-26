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
  wakeBattleView();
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
  stopTouchPreview();enemyReadout.clear();
  Object.assign(mobileView,{scale:1,x:0,y:0,gesture:null});
  gameCanvas.style.transform='';const reset=document.getElementById('map-fit');if(reset)reset.hidden=true;
}
function zoomMap(touches,start){
  const v=mobileView,[a,b]=touches,rect=gameCanvas.parentElement.getBoundingClientRect();
  const x=(a.clientX+b.clientX)/2-rect.left,y=(a.clientY+b.clientY)/2-rect.top;
  const distance=Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  if(start||!v.gesture){
    stopInspect();stopTouchPreview();touchId=null;clearCanvasHover();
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
    const b=document.createElement('button');b.dataset.id=t.id;b.append(unitArt.icon('tower',t.id,1,operations.skin(t.id)),t.name,document.createElement('small'));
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
  enemyReadout.clear();
  if(inspected){clearCanvasHover();inspected=false}
}

// 按住建造或选点时，把手指下方的实战画面移到旁边。只采样可见的小块画布。
let touchPreview=null,previewPress=null;
function stopTouchPreview(){
  previewPress=null;
  if(touchPreview&&!touchPreview.hidden)touchPreview.hidden=true;
}
function trackTouchPreview(touch,cell){
  if(!cell||(!gameData.selectedTower&&!selectingTarget())){stopTouchPreview();return}
  if(!previewPress){
    previewPress={start:performance.now(),bounds:gameCanvas.parentElement.getBoundingClientRect(),first:cell};
  }
  const p=previewPress;
  p.x=touch.clientX;p.y=touch.clientY;
  if(cell.x!==p.first.x||cell.y!==p.first.y)p.moved=true;
}
function touchCaption(cell){
  const g=gameData;
  if(g.isHowitzerTargeting){
    const target=g.selectedTargetCell;
    return [target?.x===cell.x&&target.y===cell.y?'松开发射':'松开选定落点','aim'];
  }
  if(selectingTarget())return ['松开选点','aim'];
  const at=t=>t.x===cell.x&&t.y===cell.y;
  const occupied=g.towers.find(t=>at(t.position));
  if(occupied)return [occupied.name+' Lv.'+occupied.level,'info'];
  if(g.gifts?.some(at))return ['松开领取礼物','info'];
  const site=operations.siteAt(cell);
  if(site&&!operations.terrain(site))return [operations.siteHint(site),'info'];
  if(!isPathValid(cell.x,cell.y))return ['此处无法建造','blocked'];
  const tower=g.towerTypes.find(t=>t.id===g.selectedTower);
  if(!tower)return ['请选择建筑','blocked'];
  const gift=bestVoucher(tower.id);
  if(!gift&&tower.price>g.money)return ['差 '+Math.ceil(tower.price-g.money)+' 金币','blocked'];
  return [operations.siteHint(site,tower.id)||(gift?'免费建造 Lv.'+gift.level:tower.name+' · '+tower.price+' 金'),'valid'];
}
function paintTouchPreview(){
  const p=previewPress,g=gameData,cell=g.selectedCell;
  if(!p)return;
  if(!cell||touchId===null||mobileView.gesture||inspected||(!g.selectedTower&&!selectingTarget())){
    stopTouchPreview();return;
  }
  const now=performance.now();
  if(!p.moved&&now-p.start<160)return;
  if(!touchPreview){
    touchPreview=document.createElement('aside');
    touchPreview.id='touch-preview';touchPreview.setAttribute('aria-hidden','true');
    touchPreview.innerHTML='<canvas width="240" height="180"></canvas><strong></strong>';
    gameScreen.append(touchPreview);
  }
  const box=touchPreview,b=p.bounds,w=122,h=120,gap=42;
  const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
  let left=p.x-w/2,top=p.y-h-gap;
  if(top<b.top+3){
    if(p.y+h+gap<=b.bottom-3)top=p.y+gap;
    else {left=p.x<(b.left+b.right)/2?p.x+gap:p.x-w-gap;top=p.y-h/2}
  }
  left=Math.round(limit(left,b.left+3,b.right-w-3));
  top=Math.round(limit(top,b.top+3,b.bottom-h-3));
  if(box.hidden)box.hidden=false;
  if(p.left!==left||p.top!==top){
    box.style.transform='translate('+left+'px,'+top+'px)';p.left=left;p.top=top;
  }
  if(p.cell===cell&&now<p.next)return;
  p.cell=cell;p.next=now+100;
  const [text,state]=touchCaption(cell);
  if(box.dataset.state!==state)box.dataset.state=state;
  hudText(box.lastElementChild,text);
  const c=box.firstElementChild.getContext('2d'),r=window.devicePixelRatio||1;
  const s=g.cellSize*r,x=r*g.gridOffset.x+(cell.x+.5)*s,y=r*g.gridOffset.y+(cell.y+.5)*s;
  c.fillStyle='#0c1a2a';c.fillRect(0,0,240,180);
  c.drawImage(gameCanvas,x-1.5*s,y-1.125*s,3*s,2.25*s,0,0,240,180);
  // 小屏格子只有十几个像素。保留周围的实景，中心按当前皮肤和赠塔等级重绘。
  if(state==='valid'&&g.selectedTower){
    const id=g.selectedTower;
    c.fillStyle='#142e43';c.fillRect(79,49,82,82);
    unitArt.drawTower(c,id,120,90,74,0,0,bestVoucher(id)?.level||1,operations.skin(id));
  }
  c.lineWidth=4;c.strokeStyle='#05101f';c.strokeRect(80,50,80,80);
  c.lineWidth=2.5;c.strokeStyle=state==='blocked'?'#ff946e':state==='aim'?'#ffd483':'#a3f9ec';
  c.strokeRect(80,50,80,80);
}

function bindMobilePanels() {
  gameScreen.insertAdjacentHTML('beforeend','<section id="quick-dock"><header>快捷建造 <small>点按放置 · 长按建筑查看范围</small></header><div id="quick-build"></div></section>');
  try{const ids=JSON.parse(localStorage.getItem(favoriteKey()));if(Array.isArray(ids))favorites=[...new Set(ids)].filter(id=>gameData.towerTypes.some(t=>t.id===id)).slice(0,5)}catch{}
  gameCanvas.style.transformOrigin='0 0';
  gameScreen.querySelector('.game-content').insertAdjacentHTML('beforeend','<button id="map-fit" hidden>全图</button>');
  document.getElementById('map-fit').onclick=resetMobileView;
  document.querySelector('#quick-dock header').innerHTML='<button id="quick-edit">☆ 收藏</button><small>点按建造 · 按住预览 · 双指缩放</small>';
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
  gameCanvas.addEventListener('touchcancel',()=>{mobileView.gesture=null;touchId=null;stopInspect();stopTouchPreview();clearCanvasHover()});
  window.addEventListener('blur',()=>{touchId=null;stopInspect();stopTouchPreview();clearCanvasHover()});
  document.addEventListener('click',e=>{
    if(!e.target.closest('.mobile-panel,.mobile-panel-btn,.ability header'))hideAbilityTip();
  });
}

let touchId=null;
function handleCanvasTouchStart(event){
  event.preventDefault();
  stopTouchPreview();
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
  if(!tower&&!gameData.selectedTower){
    const {mouseX,mouseY}=getGridPoint(event.touches[0]);
    enemyReadout.point(mouseX,mouseY);
  }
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
  if(x!==gameData.selectedCell?.x || y!==gameData.selectedCell?.y){
    clearTimeout(inspectTimer);enemyReadout.clear();
  }
  gameData.selectedCell=x>=0 && x<gameData.gridSize.width && y>=0 && y<gameData.gridSize.height?{x,y}:null;
  trackTouchPreview(touch,gameData.selectedCell);
}
function handleCanvasTouchEnd(event){
  event.preventDefault();
  stopTouchPreview();
  if(mobileView.gesture){mobileView.gesture=null;touchId=null;return}
  const touch=event.changedTouches[0];
  if(touchId===null || !touch || touch.identifier!==touchId)return;
  touchId=null;
  if(!inspected&&!enemyReadout.visible()){
    // 某些模拟器的 touchend 对象没有继承 canvas target，显式传递坐标和目标。
    handleCanvasClick({clientX:touch.clientX,clientY:touch.clientY,target:gameCanvas,preventDefault(){}});
  }
  stopInspect();
  gameData.selectedCell=null;
  syncMobileChoice();
}
