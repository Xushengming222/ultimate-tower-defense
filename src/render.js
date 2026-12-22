// 渲染游戏
function renderGame() {
  const pixelRatio = (!isMobileVersion && gameData.pixelRatio) || window.devicePixelRatio || 1;
  ctx.save();
  ctx.scale(pixelRatio, pixelRatio);

  const originalCellSize = gameData.cellSize;
  if (isMobileVersion) gameData.cellSize = gameData.effectiveCellSize || originalCellSize;
  frontier.ambient(ctx);
  renderGrid();

  renderPath();
  operations.floor(ctx);

  renderTowers();

  renderTowerRangePreview();

  renderMonsters();
  renderAimPreview();

  renderProjectiles();

  renderExplosions();

  renderEffects();

  renderParticles();

  renderFloatingTexts();

  renderMonsterTooltip();

  renderSelectedCell();
  drawPresents();

  renderCoreHealth();

  if (isMobileVersion) gameData.cellSize = originalCellSize;
  ctx.restore();
}

// 在格子坐标系中缓存地砖、定位点和边线，旋转屏幕或调整侧栏不需要重建。
let boardLines;
function renderGrid() {
  const {gridSize:{width,height},gridOffset:{x,y},cellSize:s}=gameData;
  if(!(s>0))return;
  if(!boardLines||boardLines.width!==width||boardLines.height!==height){
    const lines=new Path2D(),tiles=new Path2D(),marks=new Path2D(),corners=new Path2D();
    for(let i=0;i<=width;i++){lines.moveTo(i,0);lines.lineTo(i,height)}
    for(let j=0;j<=height;j++){lines.moveTo(0,j);lines.lineTo(width,j)}
    for(let i=0;i<width;i++)for(let j=0;j<height;j++){
      if((i+j)%2===0)tiles.rect(i,j,1,1);
      if(!i||!j||i%3||j%3)continue;
      marks.moveTo(i-.09,j);marks.lineTo(i+.09,j);
      marks.moveTo(i,j-.09);marks.lineTo(i,j+.09);
    }
    for(const a of [0,width])for(const b of [0,height]){
      corners.moveTo(a+(a?-.46:.46),b);corners.lineTo(a,b);corners.lineTo(a,b+(b?-.46:.46));
    }
    boardLines={width,height,lines,tiles,marks,corners};
  }
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const detail=frontier.detail();
  if(detail>0&&s>=18){
    ctx.fillStyle='rgba(107,161,218,.041)';ctx.fill(boardLines.tiles);
  }
  ctx.lineWidth=1/s;ctx.strokeStyle='rgba(133,173,213,.18)';ctx.stroke(boardLines.lines);
  if(detail>0&&s>=24){
    ctx.strokeStyle='rgba(146,190,227,.36)';ctx.stroke(boardLines.marks);
  }
  ctx.strokeStyle='rgba(134,195,231,.48)';ctx.lineWidth=1.7/s;ctx.stroke(boardLines.corners);
  ctx.restore();
}

// 只缓存矢量路径。离屏画布被浏览器回收或重置时，地图仍可逐帧重绘。
const routeGeometry = new WeakMap();
function getRouteGeometry(map) {
  if (routeGeometry.has(map)) return routeGeometry.get(map);
  const road = new Path2D(), arrows = new Path2D(), edges = new Path2D(), entries = new Map();
  for (const lane of map.routes) {
    entries.set(lane[0].x + ',' + lane[0].y, lane[0]);
    road.moveTo(lane[0].x + .5, lane[0].y + .5);
    for (let i = 1; i < lane.length; i++) {
      const x = lane[i].x + .5, y = lane[i].y + .5;
      road.lineTo(x,y);
      if (!lane[i+1]) continue;
      const dx = lane[i+1].x - lane[i].x, dy = lane[i+1].y - lane[i].y;
      // 只在直道画短边标，转角处留给方向和怪物。
      if(lane[i].x-lane[i-1].x===dx&&lane[i].y-lane[i-1].y===dy){
        for(const side of [-.385,.385]){
          edges.moveTo(x-.18*dx+side*dy,y-.18*dy-side*dx);
          edges.lineTo(x+.18*dx+side*dy,y+.18*dy-side*dx);
        }
      }
      if (i % 4 !== 2) continue;
      arrows.moveTo(x-.09*dx+.13*dy,y-.09*dy-.13*dx);
      arrows.lineTo(x+.06*dx,y+.06*dy);
      arrows.lineTo(x-.09*dx-.13*dy,y-.09*dy+.13*dx);
    }
  }
  const geometry = {road, arrows, edges, entries};
  routeGeometry.set(map,geometry);
  return geometry;
}

// 按皮肤缓存静态外框、虫洞涡旋和晶体。多条路线共用贴图。
const markerArt = (() => {
  const themes = {
    default:   ['#33ffce','#1681ec','#ff7961','#ffcf80',3],
    gold:      ['#fff579','#f7900e','#ffae19','#fff690',4],
    neon:      ['#1fffff','#f52ada','#ff48dc','#80ffff',3],
    crystal:   ['#b5ffff','#5d93ff','#71baff','#ecffff',3],
    shadow:    ['#bf82ff','#4c22be','#963fff','#ff8bd5',2],
    rainbow:   ['#66ffef','#ff5bc4','#ff5b85','#ffe672',6],
    cyber:     ['#9aff59','#04bfa8','#36ee91','#cdff68',4],
    dragon:    ['#ff5959','#c31452','#ff3241','#ffcb62',3],
    phoenix:   ['#ffbe3b','#ff4614','#ff6d10','#fffa87',5],
    galaxy:    ['#bd83ff','#5064fc','#9857ff','#ffd6ff',2],
    mech:      ['#92c9ff','#4173a4','#ffc345','#fff7c4',4],
    elemental: ['#35ffdf','#ff782e','#ff813b','#4bffec',2]
  };
  const spectrum=['#ff546c','#ffc543','#a6ff6c','#45f5ff','#718aff','#ed75ff'];
  const cache=new Map();
  function get(skin) {
    if(cache.has(skin))return cache.get(skin);
    const [a,b,gem,light,n]=themes[skin] || themes.default;
    function layer(draw) {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=160;
      const c=canvas.getContext('2d');
      c.setTransform(2,0,0,2,80,80);
      c.lineCap=c.lineJoin='round';
      const shape=(d,fill,stroke,w=1.5)=>{
        const path=new Path2D(d);
        if(fill){c.fillStyle=fill;c.fill(path)}
        if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(path)}
      };
      const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
      draw(c,shape,dot);
      canvas.addEventListener('contextlost',()=>cache.delete(skin));
      return canvas;
    }
    const rim=layer((c,path,dot)=>{
      dot(0,0,28,'#050a20');
      const count=skin==='mech'?8:skin==='rainbow'?6:skin==='crystal'?6:4;
      for(let i=0;i<count;i++){
        const col=skin==='rainbow'?spectrum[i]:skin==='elemental'&&i%2?b:a;
        switch(skin) {
          case 'gold':path('M-13 -24L-15 -33L-6 -29L0 -37L6 -29L15 -33L13 -24Z','#f6ad28','#fff7ab');break;
          case 'neon':path('M-20 -23L-14 -30H14L20 -23',null,i%2?a:b,4);break;
          case 'crystal':path('M-9 -26L0 -38L9 -26L0 -23Z','#6b9cfa',a);path('M0 -37L7 -26L0 -25Z','white');break;
          case 'shadow':path('M-24 -13Q-19 -39 18 -32L3 -26L17 -23Q-4 -28 -24 -13Z','#501285',a);break;
          case 'rainbow':path('M-13 -25Q0 -32 13 -25',null,col,5);break;
          case 'cyber':path('M-21 -22L-11 -30H9V-35H18',null,a,3);dot(18,-35,3,'white');break;
          case 'dragon':path('M-21 -15L-25 -32L-14 -26L-8 -37L10 -26L5 -23Z','#e72a3e','#ffb057');break;
          case 'phoenix':path('M-22 -15Q-10 -38 19 -33L5 -29L24 -26L7 -23Q-11 -26 -22 -15Z','#ff7619','#ffe874');break;
          case 'galaxy':dot(-14,-26,4,a);path('M-20 -23L-8 -29M-4 -29Q9 -30 18 -23',null,'#ffe8ff',2);break;
          case 'mech':path('M-8 -25V-32H8V-25Z','#526a87','#b6e1ff');dot(0,-29,2,'#ffcc70');break;
          case 'elemental':path('M-21 -18Q-3 -42 22 -25Q4 -28 -3 -23Z',col);break;
          default:path('M-17 -22L-9 -28H9L17 -22',null,a,3);dot(0,-30,2,'white');
        }
        c.rotate(2*Math.PI/count);
      }
    });
    const vortex=layer((c,path,dot)=>{
      const fog=c.createRadialGradient(0,0,7,0,0,26);
      fog.addColorStop(0,a);fog.addColorStop(.38,b+'ae');fog.addColorStop(1,'#030619');
      dot(0,0,26,fog);
      for(let i=0;i<n;i++){
        const col=skin==='rainbow'?spectrum[i]:i%2&&['elemental','neon'].includes(skin)?b:a;
        path(n>3?'M-25 -3C-18 -30 17 -26 14 -5Q11 11 -5 9C23 3 5 -32 -25 -3Z':
          'M-25 -3C-18 -30 17 -26 14 -5Q11 11 -5 9C25 2 2 -29 -25 -3Z',col);
        path('M-14 -15Q7 -24 12 -8',null,'#ffffffbf',1.5);
        dot(-20,6,1.6,col);
        c.rotate(2*Math.PI/n);
      }
      dot(0,0,10,'#dbffff');dot(0,0,8.4,'#030316');
    });
    const jewel=layer((c,path,dot)=>{
      const glow=c.createRadialGradient(0,0,6,0,0,24);
      glow.addColorStop(0,gem+'d0');glow.addColorStop(1,gem+'00');dot(0,0,24,glow);
      switch(skin) {
        case 'gold':path('M-18 -9L-9 -3L0 -17L9 -3L18 -9L13 10H-13Z',gem,light,2);path('M-11 14H11',null,light,3);break;
        case 'neon':path('M0 -19L17 11H-17ZM0 17L-10 -6H10Z',null,gem,3);path('M0 -12L11 7H-11Z',null,light,2);break;
        case 'crystal':path('M-18 -6L-10 -14H10L18 -6L0 16Z',gem,light);path('M-17 -6H17M-9 -13L0 15L9 -13',null,light,2);break;
        case 'shadow':path('M-19 0Q0 -21 19 0Q0 21 -19 0Z',gem,light);path('M0 -13L5 0L0 13L-5 0Z','#170529',light);return;
        case 'rainbow':for(const col of spectrum){path('M0 0L-9 -15H9Z',col);c.rotate(Math.PI/3)}break;
        case 'cyber':path('M-12 -14H12V14H-12Z','#063431',gem,3);path('M-6 -18V-12M6 -18V-12M-6 18V12M6 18V12M-18 0H18',null,light,3);break;
        case 'dragon':path('M-16 -16L0 -8L16 -16L13 5L0 18L-13 5Z',gem,light);path('M-12 -5L-3 0L-6 4ZM12 -5L3 0L6 4Z','#21061d');return;
        case 'phoenix':path('M2 -20Q-17 -4 -13 8Q0 24 13 8Q18 0 10 -9L5 -3Z',gem,light);path('M0 -7Q-14 15 0 14Q11 11 0 -7',light);return;
        case 'galaxy':dot(0,0,12,gem);path('M-20 8L20 -8',null,light,3);dot(-4,-5,3,'white');dot(12,-13,2,light);return;
        case 'mech':path('M-16 0L-9 -14H9L16 0L9 14H-9Z','#495872','#cfecff',3);dot(0,0,9,gem);break;
        case 'elemental':dot(0,0,16,gem);path('M0 -16A16 16 0 0 1 0 16C-24 16 24 -16 0 -16',light);dot(2,-8,3,light);dot(-2,8,3,gem);return;
        default:path('M0 -19L15 -2L0 19L-15 -2Z',gem,light);path('M0 -19L-15 -2L0 0Z','white');path('M15 -2L0 19V0Z','#bf3247');return;
      }
      dot(0,0,4,'white');
    });
    const art={rim,vortex,jewel,gem};
    cache.set(skin,art);return art;
  }
  function paint(c,skin,core,x,y,size,time=0,life=1,shield=false) {
    const art=get(skin);
    c.save();c.translate(x,y);c.scale(size/72,size/72);
    c.drawImage(art.rim,-40,-40,80,80);
    if(core){
      const ring=(r,w,color,fraction)=>{
        c.beginPath();c.lineWidth=w;c.strokeStyle=color;
        c.arc(0,0,r,-Math.PI/2,Math.PI*(2*fraction-.5));c.stroke();
      };
      ring(24,4,'#482137',1);
      ring(24,4,life<.3?'#ff3254':art.gem,life);
      if(shield){c.setLineDash([10,5]);ring(29,3,'#69edff',1);c.setLineDash([])}
      const scale=1+.055*Math.sin(time*(life < .3 ? .009 : .003));
      c.scale(scale,scale);
      c.drawImage(art.jewel,-40,-40,80,80);
    } else {
      c.rotate(time*.00155);
      c.drawImage(art.vortex,-40,-40,80,80);
    }
    c.restore();
  }
  return paint;
})();

// 选图缩略图与战场共用路线和主题。
function paintRoutes(c, map, cell, preview) {
  const w = 18 * cell, h = 12 * cell;
  c.save();
  if (preview) {
    c.fillStyle = '#0b1426';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#263650';
    for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) {
      c.fillRect((i + 0.5) * cell - 1, (j + 0.5) * cell - 1, 2, 2);
    }
  }
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const {road, arrows, edges, entries} = getRouteGeometry(map);
  c.save();
  c.scale(cell,cell);
  if(preview){
    c.strokeStyle=map.color+'38';c.lineWidth=.94;c.stroke(road);
    c.strokeStyle=map.color;c.lineWidth=.36;c.stroke(road);
  }else{
    // 路沿与中心线共用一条路径。低画质和密集波次省去装饰描边。
    const detail=frontier.detail()>0&&cell>=20;
    if(detail){
      c.strokeStyle=map.color+'6e';c.lineWidth=.96;c.stroke(road);
      c.strokeStyle='#0f2036';c.lineWidth=.91;c.stroke(road);
    }
    c.lineWidth=detail ? .89 : .96;c.strokeStyle=map.color+'33';c.stroke(road);
    if(detail&&cell>=28){
      c.lineWidth=.025;c.strokeStyle=map.color+'88';c.stroke(edges);
    }
    c.lineWidth=Math.max(.042,1.2/cell);c.strokeStyle=map.color+'94';c.stroke(road);
    c.lineWidth=Math.max(.065,1.5/cell);c.strokeStyle=map.color;c.stroke(arrows);
  }
  c.restore();
  const portalTime=preview?0:performance.now();
  for (const point of entries.values()) {
    markerArt(c,gameData.towerSkins.currentSkin,false,(point.x+.5)*cell,(point.y+.5)*cell,cell,portalTime);
  }
  if (preview) for (const core of map.cores) drawCore(c,core,cell,true);
  c.restore();
}

function drawPreview(canvas, map) {
  canvas.width = 360;
  canvas.height = 240;
  paintRoutes(canvas.getContext('2d'), map, 20, true);
}

function renderPath() {
  ctx.save();
  ctx.translate(gameData.gridOffset.x, gameData.gridOffset.y);
  paintRoutes(ctx, mapConfigs[gameData.selectedMap], gameData.cellSize, false);
  atlas.mark(ctx,mapConfigs[gameData.selectedMap],gameData.cellSize,gameData.currentWave);
  ctx.restore();
}

// 以格子为单位绘制能量晶体。外环表示共享生命，蓝色护圈表示护盾。
function drawCore(c, point, size, preview, time = 0) {
  const life = preview ? 1 : Math.max(0, Math.min(1, gameData.coreHealth / 100));
  markerArt(c,gameData.towerSkins.currentSkin,true,(point.x+.5)*size,(point.y+.5)*size,size,
    preview?0:time,life,!preview && gameData.coreShield>0);
  if(!preview)operations.core(c,point,size,life);
}

function renderCoreHealth() {
  const time = performance.now();
  ctx.save();
  ctx.translate(gameData.gridOffset.x, gameData.gridOffset.y);
  for (const core of mapCores()) drawCore(ctx,core,gameData.cellSize,false,time);
  if(alertMarker)drawCoreAlert(ctx,gameData.cellSize,time);
  ctx.restore();
}

// 短暂标记真实预警目标与对应核心，沿用地图坐标，不额外遍历整条路线。
function drawCoreAlert(c,size,time){
  const {monster,end,until}=alertMarker;
  if(time>=until||monster.health<=0||!onField(monster)){alertMarker=null;return}
  c.save();
  c.globalAlpha*=Math.min(1,(until-time)/400);
  c.lineCap='round';c.lineJoin='round';
  const mark=(p,r,color)=>{
    const x=(p.x+.5)*size,y=(p.y+.5)*size,arm=r*.52;
    c.beginPath();
    for(const sx of [-1,1])for(const sy of [-1,1]){
      c.moveTo(x+sx*(r-arm),y+sy*r);c.lineTo(x+sx*r,y+sy*r);c.lineTo(x+sx*r,y+sy*(r-arm));
    }
    c.strokeStyle='#190e1b';c.lineWidth=Math.max(3,size*.15);c.stroke();
    c.strokeStyle=color;c.lineWidth=Math.max(1.5,size*.08);c.stroke();
  };
  mark(end,size*.47,'#ffbe71');
  mark(monster.position,size*.42,'#ff8175');
  c.restore();
}

// 绘制炮塔
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ?
    `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` :
    '59, 130, 246';
}

function adjustColorBrightness(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return '#' + (0x1000000 +
    (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
    (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
    (B < 255 ? B < 1 ? 0 : B : 255)
  ).toString(16).slice(1);
}

// 每座塔只复用一条发射记录，速射不会积累特效对象。
const firing = new WeakMap();
const flashColors = {
  energy: '#56cfff', rapid: '#61ffb3', ice: '#9eeaff', pierce: '#cc9bff',
  laser: '#ff70d2', rocket: '#ff8c42', electro: '#ffdc52', titan: '#ffb866',
  sniper: '#fff0ba', 'anti-air': '#ffcb7a', howitzer: '#ffd33d',
  storm: '#67ecff', magnetic: '#bc8aff', prism: '#fda4ff', poison: '#a3ff59',
  shockwave: '#a4abff', repair: '#58ffbc'
};
const heavyGuns = new Set(['rocket', 'titan', 'howitzer', 'sniper']);
const arcGuns = new Set(['electro', 'laser', 'prism', 'storm']);

function recordShot(tower, target) {
  let shot = firing.get(tower);
  const now = performance.now();
  if (!shot) {
    shot = { angle: 0, time: -Infinity };
    firing.set(tower, shot);
  }
  // 即使闪光还在冷却，也记下最新一发。目标消失或与炮塔重合时保持朝向。
  if (target) {
    const dx = target.x - tower.position.x, dy = target.y - tower.position.y;
    if (dx || dy) shot.angle = Math.atan2(dy,dx);
  }
  if (now - shot.time < 65) return;
  shot.time = now;
  if(target && tower.type!=='repair')soundManager.playSound(gunSounds[tower.type]||'shot');
  shot.duration = heavyGuns.has(tower.type) ? 205 : target ? 125 : 310;
}

function drawDischarge(type, shot, progress, x, y) {
  const unit = gameData.cellSize;
  const fade = 1 - progress;
  const color = flashColors[type] || '#ffe89e';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(unit, unit);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = fade;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 0.055;
  if (type === 'repair' || type === 'shockwave') {
    ctx.beginPath();
    ctx.arc(0, 0, 0.28 + progress * 0.58, 0, Math.PI * 2);
    ctx.stroke();
    if (type === 'repair') {
      ctx.translate(0, -0.4 - progress * 0.55);
      ctx.fillRect(-0.15, -0.045, 0.3, 0.09);
      ctx.fillRect(-0.045, -0.15, 0.09, 0.3);
    }
  } else {
    const heavy = heavyGuns.has(type);
    ctx.rotate(shot.angle);
    ctx.translate(0.44 + progress * 0.19, 0);
    if (heavy) ctx.scale(1.45, 1.45);
    if (arcGuns.has(type)) {
      ctx.beginPath();
      ctx.arc(0, 0, 0.09 + progress * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0.33, -0.12 * fade);
      ctx.lineTo(0.23, 0.1 * fade);
      ctx.lineTo(0.7, 0);
      ctx.stroke();
    } else {
      // 锥形焰芯与两侧迸射的火星
      ctx.beginPath();
      ctx.moveTo(-0.16, 0);
      ctx.lineTo(0.14, -0.15 * fade);
      ctx.lineTo(0.14 + fade * 0.53, 0);
      ctx.lineTo(0.14, 0.15 * fade);
      ctx.fill();
      ctx.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        ctx.moveTo(progress * 0.49, side * progress * 0.32);
        ctx.lineTo(0.19 + progress * 0.45, side * (0.13 + progress * 0.3));
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 0.105 * fade, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 碎片沿不同半径旋转散开；同一批死亡事件复用原来的寿命和绘制预算。
function drawDefeatBurst(effect, p, local=false) {
  const fade = 1 - p;
  const size = local?effect.size*1.12:effect.maxSize;
  const radius = size * (1 - fade * fade * fade);
  const quality=frontier.detail();
  const pieces=quality===0?4:quality===1?6:quality===3?(effect.elite?16:12):(effect.elite?12:8);
  ctx.save();
  if(!local)ctx.translate(effect.x, effect.y);
  ctx.rotate((effect.x + effect.y) * 0.47 + p * 0.46);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = fade * fade;
  ctx.strokeStyle = ctx.fillStyle = 'rgb(' + effect.color + ')';
  ctx.lineWidth = 1 + fade * 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const start = i * Math.PI / 2;
    ctx.moveTo(Math.cos(start) * radius, Math.sin(start) * radius);
    ctx.arc(0, 0, radius, start, start + 1.1);
  }
  ctx.stroke();
  ctx.globalAlpha = fade;
  ctx.beginPath();
  for (let i = 0; i < pieces; i++) {
    const a = i * 2 * Math.PI / pieces;
    const dx = Math.cos(a), dy = Math.sin(a);
    const r = radius * (0.57 + (i % 3) * 0.21);
    const length = size * fade * 0.28;
    const half = length * 0.22;
    ctx.moveTo(dx * (r + length), dy * (r + length));
    ctx.lineTo(dx * r - dy * half, dy * r + dx * half);
    ctx.lineTo(dx * (r - half) + dy * half, dy * (r - half) - dx * half);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function renderTowers() {
  const now = performance.now();
  const size = gameData.cellSize;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const font = Math.max(8,Math.round(size*.27));
  ctx.font = 'bold '+font+'px Arial';
  for (const tower of gameData.towers) {
    const x = gameData.gridOffset.x + (tower.position.x + .5)*size;
    const y = gameData.gridOffset.y + (tower.position.y + .5)*size;
    const shot = firing.get(tower);
    const angle = shot?.angle ?? 0;
    const progress = shot ? (now - shot.time) / shot.duration : 1;
    const active = progress >= 0 && progress < 1;
    const recoil = active && heavyGuns.has(tower.type) ? .09*size*Math.sin(Math.PI*Math.sqrt(progress)) : 0;
    unitArt.drawTower(ctx,tower.type,x,y,size,angle,recoil,tower.level,operations.skin(tower.type),tower);
    operations.action(ctx,tower,x,y,size,angle,progress);
    if(tower.type==='capacitor'){
      const charge=chargeRatio(tower);
      ctx.save();ctx.lineWidth=Math.max(1.5,size*.053);ctx.strokeStyle=charge===1?'#ffe8a7':'#d5a55b';
      ctx.beginPath();ctx.arc(x,y,size*.41,Math.PI*.65,Math.PI*(.65+.7*charge));ctx.stroke();ctx.restore();
    }
    drawSquadBadge(tower,x,y,size);
    if(tower.jamUntil>gameData.skillClock||tower.silenceUntil>gameData.skillClock){
      ctx.save();ctx.translate(x,y);ctx.strokeStyle='#dfa1ff';ctx.lineWidth=2;ctx.setLineDash([3,3]);
      ctx.beginPath();ctx.arc(0,0,size*.45,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    if(gameData.selectedTowerForInfo===tower&&['beacon','amplifier','bastion'].includes(tower.type) && tower.health>0 && !tower.isFrozen && !(tower.movingUntil>gameData.skillClock)){
      const aura={beacon:'#f5c451',amplifier:'#bf7cff',bastion:'#5aa9d6'}[tower.type];
      ctx.save();ctx.beginPath();ctx.arc(x,y,attackRange(tower)*size,0,Math.PI*2);
      ctx.strokeStyle=aura+(tower.skillActive?'88':'32');ctx.lineWidth=tower.skillActive?2:1;ctx.setLineDash([4,6]);ctx.stroke();ctx.restore();
    }
    if (tower.guardTime > 0 || tower.isFrozen || tower.isPoisoned || tower.skillActive) {
      const color = tower.guardTime > 0 ? '#60eaff' : tower.isFrozen ? '#83eaff' : tower.isPoisoned ? '#a8ee45' : '#ffda58';
      ctx.beginPath();
      ctx.arc(x,y,size*.4,0,Math.PI*2);
      ctx.fillStyle = color + (tower.isFrozen ? '80' : tower.skillActive ? '08' : '25');
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = tower.skillActive && !tower.isFrozen && !tower.isPoisoned && !(tower.guardTime>0) ? '#cfad6988' : color;
      ctx.stroke();
    }
    if (active&&!gameData.displaySettings.reduceFlash) drawDischarge(tower.type,shot,progress,x,y);
    if (tower.health < tower.maxHealth) {
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(x-size*.35,y-size*.46,size*.7,3);
      ctx.fillStyle = tower.guardTime > 0 ? '#60eaff' : tower.health < tower.maxHealth*.3 ? '#ff6b61' : '#ffad53';
      ctx.fillRect(x-size*.35,y-size*.46,size*.7*tower.health/tower.maxHealth,2);
    }
    // 把等级放在底座一角，避开向左下方开火的炮管。
    const label = String(tower.level);
    const width = font*(.62*label.length+.62);
    const side = Math.cos(angle)<-.2 && Math.sin(angle)>.3 ? 1 : -1;
    const bx=x+side*(size*.47-width/2), by=y+size*.47-font*.54;
    ctx.fillStyle='#08111fee';
    ctx.fillRect(bx-width/2,by-font*.57,width,font*1.14);
    ctx.fillStyle=tower.level>=10?'#ffdf88':'#f0f6ff';
    ctx.fillText(label,bx,by+.6);
    if (gameData.selectedTowerForInfo === tower) {
      ctx.strokeStyle = 'rgba(59,130,246,.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5,5]);
      ctx.beginPath();
      ctx.arc(x,y,attackRange(tower)*size,0,Math.PI*2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

// 编队标记固定在炮塔左上角，避免遮住等级、炮口和生命条。多编队建筑显示多个小标记。
const squadLabels=Array.from({length:8},(_,mask)=>[0,1,2].filter(i=>mask&(1<<i)).map(i=>String.fromCharCode(65+i)));
function squadLetters(mask){return squadLabels[mask&7]}
function drawSquadBadge(tower,x,y,size){
  const letters=squadLetters(tower.squadMask||0);
  if(!letters.length)return;
  const colors=['#69e7d4','#ffd276','#ef8fc1'];
  const radius=Math.max(5,size*.105),gap=Math.max(1,size*.025);
  const total=letters.length*radius*2+(letters.length-1)*gap;
  ctx.save();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+Math.max(7,radius*1.18)+'px system-ui';
  letters.forEach((letter,i)=>{
    const cx=x-size*.43+radius+i*(radius*2+gap),cy=y-size*.43+radius;
    ctx.fillStyle='#071522e8';ctx.beginPath();ctx.arc(cx,cy,radius+1.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=colors[letter.charCodeAt(0)-65];ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#082032';ctx.fillText(letter,cx,cy+.4);
  });
  ctx.restore();
}

// 绘制塔的攻击范围预览
let readout, readoutTower, readoutTarget, nextReadout=0;
let aimLabels;
function aimPreview(t){
  readoutTarget=null;
  if(!supportsAim(t))return '';
  aimLabels??=new Map([...document.querySelectorAll('[data-aim]')].map(b=>[b.dataset.aim,b.textContent]));
  const mode=t.targetMode||'nearest',label=aimLabels.get(mode)||orders.label(mode)||'最近';
  if(t.isFrozen)return '索敌  '+label+' · 冻结中';
  const m=readoutTarget=findTarget(t);
  if(!m)return '索敌  '+label+' · 射程内无目标';
  const urgent=t.guardRange>0&&remainingDistance(m)<=t.guardRange;
  const fallback=(mode==='air'&&!m.isFlying&&m.type!=='drone')||(mode==='boss'&&m.type!=='boss');
  const name=m.name||gameData.monsterTypes.find(u=>u.id===m.type)?.name||'敌人';
  return '索敌  '+(urgent?'紧急回防':label)+(fallback&&!urgent?'（转最近）':'')+' → '+name;
}
function renderAimPreview(){
  const g=gameData,m=readoutTarget,t=readoutTower;
  if(!m||!t||readout.hidden||g.hoverTower!==t||!canAimAt(t,m)||!onField(m))return;
  const size=g.cellSize,x=g.gridOffset.x+(m.position.x+.5)*size,y=g.gridOffset.y+(m.position.y+.5)*size;
  ctx.save();
  ctx.beginPath();
  const radius=Math.max(7,size*(m.type==='boss'?.62:.45));
  for(let i=0;i<4;i++){
    const theta=i*Math.PI/2;
    ctx.moveTo(x+Math.cos(theta-.46)*radius,y+Math.sin(theta-.46)*radius);
    ctx.arc(x,y,radius,theta-.46,theta+.46);
  }
  ctx.lineWidth=4;ctx.strokeStyle='#0b1a28';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle='#94f8ee';ctx.stroke();
  ctx.restore();
}
function updateTowerReadout() {
  const g=gameData,t=g.hoverTower;
  if (!t || g.gameState!=='game' || g.selectedTowerForInfo || Date.now()-g.hoverStartTime<2000 || !g.towers.includes(t)) {
    readoutTarget=null;
    if (readout && !readout.hidden) readout.hidden=true;
    return;
  }
  if (readoutTower===t && !readout.hidden && performance.now()<nextReadout) return;
  readoutTower=t;
  nextReadout=performance.now()+120;
  if (!readout) {
    readout=document.createElement('aside');
    readout.id='tower-readout';
    document.body.append(readout);
  }
  const buffs=[],event=g.endlessMode.event;
  if (t.skillActive) buffs.push(g.skills.find(s=>s.id===t.type).name+' '+Math.ceil((t.skillEndTime-g.skillClock)/1000)+'秒');
  if (g.forceUntil>g.skillClock) buffs.push('力之涌现 ×'+g.forceMultiplier);
  if(t.supportHasteMultiplier>1)buffs.push('攻速 +'+Math.round((t.supportHasteMultiplier-1)*100)+'%');
  if(t.supportDamageMultiplier>1)buffs.push('伤害 +'+Math.round((t.supportDamageMultiplier-1)*100)+'%');
  if(t.supportDamageReduction>0)buffs.push('穹顶减伤 '+Math.round(t.supportDamageReduction*100)+'%');
  if (t.guardTime>0) buffs.push('濒危保护');
  if (t.isPoisoned) buffs.push('中毒 · 伤害减半');
  if(t.silenceUntil>g.skillClock)buffs.push(t.movingUntil>g.skillClock?'搬迁中':'技能干扰');
  if(t.autoLevel>t.level)buffs.push('自动升级至 '+t.autoLevel);
  if (t.isFrozen) buffs.push('冻结');
  if (t.jamUntil>g.skillClock)buffs.push('干扰 · 攻速 −45%');
  if (t.branch)buffs.push(frontier.branchInfo(t.type,t.branch)[0]);
  if (t.mastery)buffs.push(frontier.branchInfo(t.type,t.mastery)[0]);
  if (t.type==='hunter')buffs.push('追猎 '+(t.skillActive?5:t.focusStacks||0)+'/5');
  const eventName={towerCooldown:'射速提升',towerBonus:'炮塔强化',towerRange:'射程提升',damageBoost:'伤害提升',criticalBoost:'暴击提升'}[event];
  if (eventName) buffs.push(eventName);
  const haste=event==='towerCooldown'?1.2:event==='towerBonus'?1.1:1;
  const hit=t.type==='repair'?'维修 '+Math.round(repairAmount(t.level)*(t.repairMultiplier||1)):'伤害 '+(+shotDamage(t).toFixed(1));
  const lines=[t.name+'  Lv.'+t.level+'  ·  '+layerLabel(t.type),
    '耐久 '+Math.ceil(t.health)+' / '+t.maxHealth,
    (supportLabel(t.type,t.level,t.skillActive,t)||hit)+'    射程 '+attackRange(t)+' 格',
    supportTowers.has(t.type)&&t.type!=='repair'?'持续生效':'攻速 '+(haste*frontier.rate(t)*(t.supportHasteMultiplier||1)/t.fireRate).toFixed(2)+' 次/秒',
    '状态  '+(buffs.join(' · ')||'正常')];
  const aim=aimPreview(t);
  if(aim)lines.splice(1,0,aim);
  const text=lines.join('\n');
  if(readout.textContent!==text)readout.textContent=text;
  readout.hidden=false;
  const rect=gameCanvas.getBoundingClientRect(),size=g.cellSize;
  const x=rect.left+(g.gridOffset.x+(t.position.x+.5)*size)*rect.width*(g.pixelRatio||window.devicePixelRatio||1)/gameCanvas.width;
  const y=rect.top+(g.gridOffset.y+(t.position.y+.5)*size)*rect.height*(g.pixelRatio||window.devicePixelRatio||1)/gameCanvas.height;
  const gap=size*.8+6;
  // 优先把提示放在目标另一侧，窄屏下再尝试上下避让。
  const w=readout.offsetWidth,h=readout.offsetHeight;
  const left=x-gap-w,right=x+gap;
  const preferLeft=readoutTarget&&readoutTarget.position.x>=t.position.x;
  const side=left>=6&&(preferLeft||right+w>innerWidth-6)?left:right;
  const top=left<6&&right+w>innerWidth-6?(y-gap-h>=6?y-gap-h:y+gap):y-h/2;
  readout.style.left=Math.max(6,Math.min(innerWidth-w-6,side))+'px';
  readout.style.top=Math.max(6,Math.min(innerHeight-h-6,top))+'px';
}

function renderTowerRangePreview() {
  updateTowerReadout();
  let tower, x, y;

  if (gameData.hoverTower && gameData.hoverStartTime !== 0) {
    const hoverDuration = Date.now() - gameData.hoverStartTime;
    if (hoverDuration < 2000) return;

    tower = gameData.hoverTower;
    if(!gameData.towers.includes(tower))return;
    x = gameData.gridOffset.x + tower.position.x * gameData.cellSize;
    y = gameData.gridOffset.y + tower.position.y * gameData.cellSize;
  } else if (gameData.selectedTower && typeof gameData.selectedTower === 'string' && gameData.selectedCell && gameData.buildHoverStartTime !== 0) {
    const hoverDuration = Date.now() - gameData.buildHoverStartTime;
    if (hoverDuration < 2000) return;

    const towerData = gameData.towerTypes.find(t => t.id === gameData.selectedTower);
    if (!towerData) return;

    x = gameData.gridOffset.x + gameData.selectedCell.x * gameData.cellSize;
    y = gameData.gridOffset.y + gameData.selectedCell.y * gameData.cellSize;

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(
      x + gameData.cellSize / 2,
      y + gameData.cellSize / 2,
      previewRange(towerData) * gameData.cellSize,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
    ctx.fill();
    return;
  } else {
    return;
  }

  ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(
    x + gameData.cellSize / 2,
    y + gameData.cellSize / 2,
    attackRange(tower) * gameData.cellSize,
    0,
    Math.PI * 2
  );
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
  ctx.fill();
}

function getMonsterColorRGB(type) {
  return hexToRgb(unitArt.enemyPaint[type] || '#9CA3AF');
}

// 只合并画面，不改战斗列表。高密度时隔离空军、支援单位、精英、隐身和首领。
const crowdLife=[],crowdMax=[];
const crowdSupport=new Set(['shield','shielder','healer','mender','priest','jammer','summoner','ice-mage','reaper','parasite','phalanx','besieger']);
const crowdSlots=new Map(),crowdUnits=[],crowdCounts=[],crowdBosses=[];
const crowdTypeIds=new Map(gameData.monsterTypes.map((t,i)=>[t.id,i+1]));
function visibleCrowd(monsters,compact=false) {
  crowdSlots.clear();crowdUnits.length=crowdCounts.length=crowdBosses.length=0;
  const resolution=monsters.length>=8000?1:monsters.length>=1000?2:4;
  for(const m of monsters){
    if(m.type==='boss'){crowdBosses.push(m);continue}
    const x=Math.round(m.position.x*resolution),y=Math.round(m.position.y*resolution);
    const kind=compact?(m.isFlying?3:crowdSupport.has(m.type)?2:1):(crowdTypeIds.get(m.type)||0);
    const key=kind*32768+(y*80+x)*4+(m.isElite?2:0)+(m.isGhostInvisible?1:0);
    const index=crowdSlots.get(key);
    if(index===undefined){
      if(compact){crowdLife[crowdUnits.length]=m.health;crowdMax[crowdUnits.length]=m.maxHealth}
      crowdSlots.set(key,crowdUnits.length);crowdUnits.push(m);crowdCounts.push(1);
    } else {
      crowdCounts[index]++;
      if(compact){
        crowdLife[index]+=m.health;crowdMax[index]+=m.maxHealth;
        // 同组以最大生命值最高者为代表，避免因受伤切换模型。
        if(m.maxHealth>crowdUnits[index].maxHealth)crowdUnits[index]=m;
      }else if(m.health<crowdUnits[index].health)crowdUnits[index]=m;
    }
  }
  for(const m of crowdBosses)crowdUnits.push(m);
  return crowdUnits;
}
function renderMonsters() {
  const size = gameData.cellSize;
  const skipNames = gameData.monsters.length > gameData.renderOptimization.monsterCountThreshold;
  gameData.renderOptimization.skipMonsterNames = skipNames;
  const labels = [];
  const font = Math.max(8,Math.round(size*.25));
  ctx.save();
  ctx.font = 'bold '+font+'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const crowded=gameData.monsters.length>350,motion=frontier.detail()>0&&gameData.gameSpeed<8;
  const compact=gameData.monsters.length>=1000&&gameData.displaySettings.compactCrowd;
  const units=crowded?visibleCrowd(gameData.monsters,compact):gameData.monsters;
  let unitIndex=-1;
  for (const m of units) {
    unitIndex++;
    const x = gameData.gridOffset.x + (m.position.x+.5)*size;
    const y = gameData.gridOffset.y + (m.position.y+.5)*size;
    const boss = m.type === 'boss';
    const s = size*(boss ? 1.55 : m.isElite ? 1.04 : m.isSplit ? .65 : .9);
    ctx.globalAlpha = m.isGhostInvisible ? .34 : 1;
    if(!crowded||boss||m.isElite){
      ctx.fillStyle = '#050a1688';
      ctx.beginPath();ctx.ellipse(x,y+s*.29,s*.38,s*.14,0,0,Math.PI*2);ctx.fill();
    }
    if(m.egg&&m.waitUntil>gameData.skillClock){
      ctx.fillStyle='#8bc780';ctx.strokeStyle='#182e2c';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,s*.25,s*.36,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#354f41';ctx.beginPath();ctx.arc(x,y,s*.11,0,Math.PI*2);ctx.fill();
    }else if((!crowded||boss)&&motion)operations.enemy(ctx,m,x,y,s);
    else unitArt.stamp(ctx,'enemy',m.type,x,y,s,0,'default',m.form?m:null);
    if(m.linkEnd)links.paint(ctx,m,x,y,s);
    invasion.paint(ctx,m,x,y,s);
    if(m.form)atlas.telegraph(ctx,m,x,y,s);
    if(m.type==='phase' && m.cycle>=3){
      ctx.strokeStyle='#cd9aff';ctx.lineWidth=2.5;
      ctx.beginPath();ctx.arc(x,y,s*.49,0,2*Math.PI);ctx.stroke();
    }
    if (m.isElite || boss || m.isFrozen || m.isSlowed || m.isStunned || m.isInvulnerable) {
      ctx.lineWidth = Math.max(1.4,s*.05);
      ctx.strokeStyle = m.isInvulnerable ? '#fff' : m.isStunned ? '#ffad32' :
        m.isSlowed || m.isFrozen ? '#67eaff' : '#ffdb68';
      ctx.beginPath();
      ctx.arc(x,y,s*.46,0,Math.PI*2);
      ctx.stroke();
      if (m.isFrozen || m.isInvulnerable) {
        ctx.fillStyle = m.isFrozen ? '#a7edff77' : '#ffffff55';
        ctx.fill();
      }
    }
    if (m.type==='carapace') {
      ctx.strokeStyle='#d9fff8';
      ctx.lineWidth=s*.064;
      for (let i=0;i<(m.plates??3);i++) {
        ctx.beginPath();
        ctx.arc(x,y,s*.425,i*2.094,i*2.094+1.72);
        ctx.stroke();
      }
    }
    if (m.type==='bomber' && !skipNames) {
      ctx.fillStyle='#2a0b15';ctx.fillRect(x-font*.5,y-font*.4,font,font*1.15);
      ctx.fillStyle='#fff';
      ctx.fillText(Math.ceil(m.bomberTimer),x,y+font*.21);
    }
    const merged=compact&&!boss&&crowdCounts[unitIndex]>1;
    const hp = Math.max(0,Math.min(1,merged?crowdLife[unitIndex]/crowdMax[unitIndex]:m.health/m.maxHealth));
    const bar = s*.83, top = y-s*.52-2;
    ctx.fillStyle = '#081224';
    ctx.fillRect(x-bar/2-1,top-1,bar+2,4);
    const contrast=gameData.displaySettings.contrastHp;
    ctx.fillStyle = contrast?(hp>.5?'#74dfff':'#ffce4f'):hp>.5 ? '#4ce0aa' : hp>.25 ? '#ffc658' : '#ff5d6a';
    ctx.fillRect(x-bar/2,top,bar*hp,contrast?3:2.2);
    if(contrast&&!crowded){ctx.fillStyle='#081224';for(let n=1;n<=3;n++)ctx.fillRect(x+bar*(n/4-.5),top,1,3)}
    if (m.shieldHealth>0) {
      ctx.fillStyle='#5bbcff';
      ctx.fillRect(x-bar/2,top-2,bar*Math.min(1,m.shieldHealth/shieldCapacity(m.maxHealth,m.spawnWave)),1.6);
    }
    if (boss || m.isElite) {
      ctx.fillStyle='#ffdf78';
      ctx.fillRect(x-bar/2-4,top-1,3,4);
    }
    if(crowded && crowdCounts[unitIndex]>=(compact?2:10) && !m.isGhostInvisible && labels.length<24) {
      const ly=top-font*.65, name='×'+crowdCounts[unitIndex],half=name.length*font*.29+2;
      if(!labels.some(l=>Math.abs(l.y-ly)<font+3 && Math.abs(l.x-x)<l.half+half))
        labels.push({x,y:ly,half,name,elite:false});
    }
    if ((!skipNames || boss) && !m.isGhostInvisible) {
      const name=boss?(m.form||'BOSS')+' · '+(trials.active()?trials.label(m.spawnWave):(m.spawnWave??gameData.currentWave)+'波'):m.name || gameData.monsterTypes.find(t=>t.id===m.type)?.name || m.type;
      const ly=y+s*.49+font*.42, half=name.length*font*.5+2;
      if (!labels.some(l=>Math.abs(l.y-ly)<font+3 && Math.abs(l.x-x)<l.half+half)) {
        labels.push({x,y:ly,half,name,elite:m.isElite||boss});
      }
    }
  }
  ctx.globalAlpha=1;
  for (const label of labels) {
    ctx.fillStyle='#081225d9';
    ctx.fillRect(label.x-label.half,label.y-font*.62,label.half*2,font*1.24);
    ctx.fillStyle=label.elite?'#ffe489':'#e3eeff';
    ctx.fillText(label.name,label.x,label.y+.45);
  }
  ctx.restore();
}

// 弹体和尾焰分开缓存，飞行中只改变方向和尾焰长度。
const ammoSprites = new Map();
// 每套弹药的上翼、尾迹和高光。镜像下翼，保留炮种原有的弹芯。
const ammoStyles = {
  gold:['#ffbd28','#fff5ac','M-25 -7L-36 -25L-17 -18L-11 -28L-4 -16L15 -19L6 -9Z','M48 -8L10 -12L-10 -6L13 -6ZM-12 -7l-7 -6l-7 6l7 5Z'],
  neon:['#14f1ff','#ff61da','M-32 -9H8L23 -21H-16L-24 -16H8L3 -13H-32Z','M48 -6H10L-1 -14H-40V-10H-3L8 -2H48Z'],
  crystal:['#8cdaff','#efffff','M-30 -9L-37 -24L-17 -21L-8 -10ZM-11 -12L0 -27L26 -8Z','M48 -4L14 -18L3 -7L19 -3ZM-4 -8L-19 -14L-38 -5Z'],
  shadow:['#9954eb','#301754','M14 -9Q-15 -41 -43 -17Q-21 -19 -25 -5L-9 -12Z','M48 -4Q20 -24 -8 -12T-48 -12Q-32 0 -8 -6T48 -4Z'],
  rainbow:['#ff6f96','#ffdc56','M-23 -8Q-18 -35 14 -17Q-7 -18 -5 -8Z','M48 -6H-44V-1H48Z'],
  cyber:['#45ef65','#caffb6','M-31 -9V-19H-14V-26H0V-18H17V-9Z','M48 -14h-20v10h20ZM21 -14H9V-4H21ZM0 -14h-9v10H0ZM-19 -14h-6v10h6Z'],
  dragon:['#f73e59','#ffb27f','M21 -8L-23 -32L-17 -21L-41 -26L-21 -7L-11 -15L-6 -9Z','M48 -4L23 -19L27 -10L0 -16L9 -7L-38 -11L8 -1Z'],
  phoenix:['#ff7619','#ffe781','M15 -7Q-10 -9 -36 -34Q-34 -21 -23 -17L-42 -19Q-24 -2 15 -7Z','M48 -2Q23 -24 -6 -18Q18 -16 22 -8Q-8 -14 -45 -3Q-10 -9 48 -2Z'],
  galaxy:['#b18aff','#ffedff','M-29 -18L-21 -22L-18 -31L-15 -22L-6 -18L-15 -15L-18 -8L-21 -15Z','M48 -6Q18 -27 -16 -9T-46 -8Q-36 4 -14 -5T48 -6Z'],
  mech:['#91a8c2','#fff0bd','M-30 -10V-22H8L17 -13L8 -9Z','M48 -13H30L23 -4H41ZM20 -13H2L-5 -4H13ZM-8 -13H-26L-33 -4H-15Z'],
  elemental:['#ff8840','#41f4db','M14 -8Q-8 -39 -32 -14Q-17 -17 -12 -6Z','M48 -6Q18 -25 -11 -9Q19 -14 48 -2ZM-20 -8Q-27 -18 -42 -8Q-28 0 -20 -8Z']
};

function decorateAmmo(c,f,style,skin,paint) {
  const [accent,light,wing,jet]=style;
  const main=paint && (skin==='dragon'||skin==='cyber') ? paint : accent;
  const fin=new Path2D(wing), wake=new Path2D(jet);
  f.clearRect(-48,-24,96,48);
  for(const side of [1,-1]) {
    c.save(); f.save();
    c.scale(1,side); f.scale(1,side);
    const ink=skin==='elemental' && side<0 ? light : main;
    c.strokeStyle='#09152b'; c.lineWidth=4; c.stroke(fin);
    c.fillStyle=ink; c.fill(fin);
    c.strokeStyle=light; c.lineWidth=1.8; c.stroke(fin);
    if(skin==='mech'||skin==='cyber') {
      c.fillStyle='#172b3d';
      for(let x=-26;x<0;x+=9)c.fillRect(x,-18,5,7);
    }
    if(skin==='galaxy') {
      c.beginPath();c.ellipse(0,0,33,11,-.44,Math.PI,2*Math.PI);
      c.strokeStyle=main;c.lineWidth=3;c.stroke();
    }
    f.fillStyle=ink;f.fill(wake);
    if(skin==='rainbow') {
      for(const [i,col] of ['#5eead4','#facc15','#fb7185','#a78bfa'].entries()){
        f.fillStyle=col; f.fillRect(-45+i*6,-5*i-5,93-i*6,5);
        c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.arc(-5,0,20,i*.64+Math.PI,(i+1)*.64+Math.PI);c.stroke();
      }
    }
    c.restore();f.restore();
  }
  const fade=f.createLinearGradient(-48,0,48,0);
  fade.addColorStop(0,'transparent');fade.addColorStop(.7,'white');
  f.globalCompositeOperation='destination-in'; f.fillStyle=fade; f.fillRect(-48,-24,96,48);
  f.globalCompositeOperation='source-over';f.fillStyle='#ffffffdf';
  f.fill(new Path2D('M48 -4L-20 0L48 4Z'));
}

// 弹体和尾迹与进化炮头一起换装。额外几何只在生成贴图时绘制。
function evolveAmmo(c,f,branch,mastery,shell){
  const ink='#0b192f';
  const fins={
    cadence:['M-26 -5L-36 -15H-18L-8 -6Z','#87dce3'],
    siege:['M-6 -8L0 -17H15L28 -8L12 -5Z','#e5b179'],
    stalk:['M-3 -5Q-20 -21 -40 -23L-25 -12L-33 -8Z','#f4917d'],
    reach:['M-24 -6L-20 -18L14 -8L-2 -5Z','#a3ddf6'],
    swarm:['M-9 -6L-32 -14L-15 -4Z',shell],
    ember:['M-11 -3L-39 -18L-30 -7L-42 -2Z','#ff8b49']
  };
  const fin=fins[branch];
  if(!fin)return;
  const wing=new Path2D(fin[0]);
  for(const side of [-1,1]){
    c.save();f.save();c.scale(1,side);f.scale(1,side);
    c.lineWidth=2.5;c.strokeStyle=ink;c.stroke(wing);c.fillStyle=fin[1];c.fill(wing);
    f.fillStyle=fin[1];f.globalAlpha=.58;
    if(branch==='cadence')for(let x=-18;x<=30;x+=16)f.fillRect(x,-9,9,4);
    else if(branch==='siege')f.fill(new Path2D('M48 -1L48 -12L-16 -3Z'));
    else if(branch==='stalk')f.fill(new Path2D('M45 -2Q-10 -25 -37 -9Q-8 -14 45 -2Z'));
    else if(branch==='reach')f.fillRect(-20,-8,65,2);
    f.globalAlpha=1;
    if(mastery==='link'){
      c.fillStyle='#82ebd3';c.fill(new Path2D('M-23 -9H-16L-10 -4H0V-1H-12Z'));
      f.strokeStyle='#9de9d6b3';f.lineWidth=2.5;
      f.stroke(new Path2D('M46 -6Q26 -20 8 -7T-31 -8'));
    }else if(mastery==='opening'){
      c.fillStyle='#ffe3a1';c.fill(new Path2D('M-11 -5L12 -10L29 -3L10 -5Z'));
      f.fillStyle='#ffcf7caa';f.fill(new Path2D('M47 -3L34 -13L-22 -4L29 -7Z'));
    }
    c.restore();f.restore();
  }
}
function ammoSprite(kind, paint, skin=gameData.towerSkins.currentSkin,build=null) {
  if (kind==='hostile') skin='default';
  const evolved=kind!=='hostile'&&build?.branch;
  const tier=kind==='capacitor'||kind==='glaive'?Math.floor((build?.level||1)/10):0;
  const key = skin+'/'+kind+'/'+tier+'/'+paint+(evolved?'/'+evolved+'/'+(build.mastery||''):'');
  if (ammoSprites.has(key)) return ammoSprites.get(key);
  const hostile = kind === 'hostile';
  const nuke = kind === 'howitzer';
  const missile = nuke || hostile || kind === 'rocket' || kind === 'anti-air';
  const color = hostile ? '#ff3157' : kind==='anti-air' ? '#5ed7ff' : flashColors[kind] || '#9ffaff';
  const shell = hostile ? '#ff3658' : paint || color;
  function surface(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w*2;canvas.height=h*2;
    const c=canvas.getContext('2d');
    c.scale(2,2);
    c.translate(w/2,h/2);
    c.lineJoin='round';
    c.lineCap='round';
    return c;
  }
  const c=surface(96,80);
  const tau=2*Math.PI;
  function poly(fill,points,border) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=fill;c.fill();
    if(border){c.lineWidth=2;c.strokeStyle=border;c.stroke()}
  }
  function disc(x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=fill;c.fill();
  }
  function ring(r,stroke,w,start=0,end=tau) {
    c.beginPath();c.arc(0,0,r,start,end);c.lineWidth=w;c.strokeStyle=stroke;c.stroke();
  }
  const metal=c.createLinearGradient(0,-12,0,12);
  for(const [p,col] of [[0,'#536685'],[.24,'#f8ffff'],[.48,'#bdd5eb'],[.62,'#62789a'],[1,'#212e46']])metal.addColorStop(p,col);
  const glow=c.createRadialGradient(0,0,4,0,0,39);
  glow.addColorStop(0,color+'cb');glow.addColorStop(1,color+'00');
  disc(0,0,39,glow);
  const dark='#0b142b';
  if(missile) {
    // 导弹的整流罩、翼面、分节弹舱和喷管。核弹增加辐射标志和双束带。
    const h=nuke?14:hostile?12:9;
    for(const side of [-1,1]) {
      c.save();c.scale(1,side);
      poly(shell,[-5,h-2,-23,h+10,-34,h+10,-28,h-1],dark);
      poly('#ffffffb0',[-10,h,-26,h+7,-31,h+7,-28,h+5]);
      c.restore();
    }
    poly(metal,[-34,-8,-22,-6,-22,6,-34,8],dark);
    poly(hostile?'#49152c':metal,[-27,-h,14,-h,29,-h*.56,38,0,29,h*.56,14,h,-27,h],dark);
    poly(shell,[13,-h,27,-h*.73,38,0,27,h*.73,13,h],dark);
    poly('#ffffffc0',[15,-h+1,27,-h*.57,33,-1,15,-h*.35]);
    c.fillStyle=dark;c.fillRect(-24,-h,6,2*h);c.fillRect(8,-h,4,h*2);
    c.fillStyle=color;c.fillRect(-22,-h,2,2*h);
    c.fillStyle='#fff';c.fillRect(-33,-6,3,12);
    if(nuke) {
      c.save();c.translate(-5,0);disc(0,0,11,'#ffdb3b');disc(0,0,3,dark);
      for(let i=0;i<3;i++){ring(7,dark,4,0,.82);c.rotate(tau/3)}
      c.restore();
    } else if(hostile) {
      poly('#fff3cd',[-13,-8,3,0,-13,8,-7,0]);
      c.fillStyle='#ff577b';c.fillRect(-16,-h,22,3);
    } else {
      c.fillStyle=shell;c.fillRect(-14,-3,17,6);
      c.fillStyle='#faffff';c.fillRect(-11,-2,10,2);
    }
  } else if (kind==='sniper') {
    poly(metal,[-36,-5,17,-5,39,0,17,5,-36,5],dark);
    poly(shell,[13,-5,17,-5,39,0,17,5,13,5]);
    c.fillStyle='#fff';c.fillRect(-32,-3,44,2);
    for(const x of [-35,-30,1]){c.fillStyle=color;c.fillRect(x,-7,3,14)}
  } else if(kind==='capacitor') {
    poly(metal,[-33,0,-15,-11,11,-10,33,0,11,10,-15,11],dark);
    disc(6,0,13,dark);disc(6,0,10,shell);disc(7,0,5,'#fff5ce');
    for(let i=0;i<=tier;i++){c.save();c.translate(-i*4,0);ring(17,shell,2,2.32,3.96);c.restore()}
  } else if(kind==='glaive') {
    c.save();const blades=2+Math.min(3,Math.ceil(tier/2));
    for(let i=0;i<blades;i++){
      poly(metal,[-7,-3,-10,-22,5,-32,24,-29,2,-20,6,-4],dark);
      poly(shell,[-5,-5,-6,-21,12,-29,-1,-18,3,-5]);c.rotate(tau/blades);
    }
    c.restore();disc(0,0,10+tier,dark);ring(7+tier,shell,3);disc(0,0,4,'#dffaf5');
  } else if(kind==='hunter') {
    poly(metal,[-30,-5,4,-5,12,-12,38,0,12,12,4,5,-30,5],dark);
    poly(shell,[-34,-13,-9,0,-34,13,-27,0],dark);
    poly(shell,[3,0,14,-8,30,0,14,8],dark);
    poly('#ffe1ab',[9,0,15,-3,23,0,15,3]);
  } else if (kind==='pierce' || kind==='rapid') {
    const w=kind==='pierce'?14:8;
    poly(metal,[-29,-6,13,-6,36,0,13,6,-29,6],dark);
    poly(shell,[-11,-w,37,0,-11,w,1,0],dark);
    poly(color,[-10,-w,37,0,1,0]);
    poly('#ffffff',[-23,-2,31,0,-23,2]);
    for(const x of [-26,-18]){c.fillStyle=color;c.fillRect(x,-9,4,18)}
  } else if(kind==='ice') {
    for(const s of [-1,1]){
      c.save();c.scale(1,s);
      poly('#71dfff',[-31,13,-18,1,13,7,-23,19],'#dbffff');
      c.restore();
    }
    poly(shell,[-24,0,-6,-17,34,0,-6,17],'#ceffff');
    poly('#93eeff',[-6,-16,34,0,-13,0]);poly('#fff',[-16,0,-6,-8,29,0]);
  } else if(kind==='titan') {
    poly(metal,[-25,-16,9,-16,24,-7,24,7,9,16,-25,16],dark);
    poly(shell,[8,-16,23,-9,29,0,23,9,8,16],dark);
    for(const x of [-20,-8]){c.fillStyle=dark;c.fillRect(x,-17,8,34);c.fillStyle=color;c.fillRect(x+2,-15,4,30)}
    poly('#fff3ba',[10,-12,21,-7,26,-1,10,-4]);
  } else if(kind==='poison') {
    disc(0,0,20,dark);disc(0,0,17,shell);disc(2,1,13,'#adff48');
    for(const [x,y,r] of [[-4,-7,4],[7,2,3],[-23,12,5],[-30,-5,3],[16,-14,5]]) {
      disc(x,y,r,'#b0ff6d');disc(x-1,y-1,r*.55,'#fff');
    }
  } else {
    disc(0,0,17,shell);disc(0,0,11,color);disc(1,-2,7,'#fff');
    if(kind==='electro'){
      ring(19,dark,5);
      for(let i=0;i<4;i++){
        ring(21,color,4,0,.8);
        poly('#fff7b5',[16,1,26,0,22,6,34,3,19,11,21,5]);c.rotate(tau/4);
      }
    } else if(kind==='shockwave'){
      for(const r of [22,30,38])ring(r,r===30?'#fff':color,3,-.93,.93);
    } else if(kind==='storm'){
      for(let i=0;i<3;i++){c.rotate(tau/3);ring(22,color,5,.18,1.75);ring(30,'#b6ffff',2,-.12,1.05)}
    } else ring(20,'#e2fcff',2);
  }
  const f=surface(96,48);
  const trail=f.createLinearGradient(-48,0,48,0);
  trail.addColorStop(0,color+'00');trail.addColorStop(.72,color+'b0');trail.addColorStop(1,'#fffce5');
  f.fillStyle=trail;f.beginPath();f.moveTo(48,-10);
  f.bezierCurveTo(25,-18,4,-3,-48,0);f.bezierCurveTo(-6,4,27,17,48,10);f.fill();
  f.fillStyle='#fffde4';f.beginPath();f.moveTo(48,-5);f.lineTo(3,0);f.lineTo(48,5);f.fill();
  if (ammoStyles[skin]) {
    // 回旋刃的主题装饰位于轮心，蓄能弹的翼饰收向尾部，露出电芯和级别标志。
    c.save();
    if(kind==='glaive')c.scale(.6,.6);
    if(kind==='capacitor'){c.translate(-9,0);c.scale(.85,.8)}
    decorateAmmo(c,f,ammoStyles[skin],skin,paint);
    c.restore();
  }
  if(kind==='capacitor'){
    c.save();c.translate(6,0);disc(0,0,12,dark);disc(0,0,8,shell);
    for(let i=0;i<=tier;i++)ring(11,'#ffecbf',3,-1.45+i*tau/6,-.75+i*tau/6);
    poly('#fff7dc',[1,-7,-5,1,0,1,-1,7,5,-1,1,-1]);c.restore();
  }
  if(kind==='glaive'){
    c.save();const n=2+Math.min(3,Math.ceil(tier/2));
    for(let i=0;i<n;i++){
      if(tier>=2)poly(tier===5?'#ffdb8d':shell,[3,-31,23,-29,10,-25],dark);
      if(tier>=4)poly('#b8e9ee',[-9,-21,-13,-29,-4,-24]);
      c.rotate(tau/n);
    }
    disc(0,0,11,dark);ring(8,shell,3);disc(0,0,4,'#dffaf5');c.restore();
  }
  if(evolved)evolveAmmo(c,f,evolved,build.mastery,shell);
  const sprite={body:c.canvas,trail:f.canvas,missile};
  // 保留原有的 256 项上限，避免高波战斗不断生成贴图，同时让首领弹在换皮肤检查时保持稳定引用。
  if(ammoSprites.size>=256)ammoSprites.delete(ammoSprites.keys().next().value);
  ammoSprites.set(key,sprite);
  return sprite;
}

const ammoSizes = {howitzer:1.13,hostile:1,rocket:.91,'anti-air':.7,titan:.78,
  capacitor:.78,glaive:.88,hunter:.65,pierce:.67,sniper:.66,rapid:.44,shockwave:.76,electro:.76,storm:.68,energy:.52,ice:.66,poison:.64};

// 同一落点的敌方齐射只合并重叠的绘制，拦截、命中与伤害仍逐发处理。
const salvoPixels=new Set();
function renderProjectiles() {
  const dense=gameData.projectiles.length>80;
  salvoPixels.clear();
  const {cellSize,gridOffset,towerSkins,gameSpeed,displaySettings}=gameData;
  const colors=towerSkins.availableSkins[towerSkins.currentSkin].colors;
  for (const p of gameData.projectiles) {
    if(dense&&p.isBossRocket){
      const key=(p.target.y*18+p.target.x)*8192+Math.round(p.position.y*4)*96+Math.round(p.position.x*4);
      if(salvoPixels.has(key))continue;
      salvoPixels.add(key);
    }
    const kind=p.isBossRocket?'hostile':p.towerType || p.type;
    const theme=operations.skin(kind),sprite=ammoSprite(kind,towerSkins.availableSkins[theme].colors[kind],theme,p.tower);
    const dest=p.target?.position || p.target;
    const dx=p.direction?.x ?? (dest ? dest.x-p.position.x : 1);
    const dy=p.direction?.y ?? (dest ? dest.y-p.position.y : 0);
    const scale=Math.max(25,cellSize)*(ammoSizes[kind] || .58)/80*(kind==='rocket'&&p.tower?.branch==='swarm'?.76:1);
    const origin=p.tower?.position;
    const flown=origin?Math.hypot(p.position.x-origin.x,p.position.y-origin.y):1.5;
    const phase=flown*12+gameData.skillClock*.026;
    ctx.save();
    ctx.translate(gridOffset.x+(p.position.x+.5)*cellSize,gridOffset.y+(p.position.y+.5)*cellSize);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.scale(scale,scale);
    const nozzle=sprite.missile?32:14;
    const length=Math.min(flown*cellSize/scale-nozzle,sprite.missile?73+12*Math.sin(phase):55);
    if(length>0 && (sprite.missile || (displaySettings.particleQuality!=='low' && gameSpeed<8))) {
      ctx.drawImage(sprite.trail,-nozzle-length,-24,length,48);
    }
    if(kind==='glaive')ctx.rotate(gameData.skillClock*.013);
    else if(kind==='storm' || kind==='electro') ctx.rotate(phase*.36);
    ctx.drawImage(sprite.body,-48,-40,96,80);
    // 轻量的弹体专属尾迹。只在常规密度下绘制，避免高波特效反过来拖慢战斗。
    if(!dense&&displaySettings.particleQuality!=='low'&&gameSpeed<8){
      const accent=flashColors[kind]||'#ffe89e';
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.58;ctx.strokeStyle=accent;ctx.fillStyle=accent;ctx.lineWidth=1.35;
      if(kind==='electro'||kind==='storm'){
        ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-29,-5+Math.sin(phase)*3);ctx.lineTo(-38,3-Math.cos(phase)*3);ctx.stroke();
        ctx.globalAlpha=.4;ctx.beginPath();ctx.arc(-23,0,4+Math.sin(phase)*1.5,0,Math.PI*2);ctx.stroke();
      }else if(kind==='poison'){
        for(let i=0;i<3;i++){const x=-18-i*8,y=Math.sin(phase+i*1.7)*5;ctx.globalAlpha=.46-i*.1;ctx.beginPath();ctx.arc(x,y,2.2-i*.35,0,Math.PI*2);ctx.fill();}
      }else if(kind==='ice'||kind==='prism'||kind==='laser'){
        ctx.globalAlpha=.4;ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-48,Math.sin(phase)*4);ctx.stroke();
        ctx.globalAlpha=.75;ctx.beginPath();ctx.moveTo(-28,-3);ctx.lineTo(-35,3);ctx.moveTo(-36,3);ctx.lineTo(-42,-2);ctx.stroke();
      }else if(kind==='rocket'||kind==='titan'||kind==='howitzer'){
        for(let i=0;i<3;i++){const x=-19-i*10,y=(i-1)*4+Math.sin(phase+i)*2;ctx.globalAlpha=.5-i*.12;ctx.beginPath();ctx.arc(x,y,1.7,0,Math.PI*2);ctx.fill();}
      }else if(kind!=='repair'){
        ctx.globalAlpha=.32;ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-37,Math.sin(phase)*2.5);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

// 绘制爆炸效果
const blastPixels=new Set();
function renderExplosions() {
  blastPixels.clear();
  gameData.explosions.forEach(explosion => {
    const t=Math.min(1,explosion.time*4);
    if (t===1) return;
    if(gameData.explosions.length>32&&explosion.gridRadius===.75){
      const key=Math.round(t*8)*8192+Math.round(explosion.gridY*4)*96+Math.round(explosion.gridX*4);
      if(blastPixels.has(key))return;
      blastPixels.add(key);
    }
    ctx.save();
    const {cellSize:s,gridOffset:o}=gameData;
    const radius=explosion.gridRadius==null?explosion.radius:explosion.gridRadius*s;
    if(explosion.gridX==null)ctx.translate(explosion.x,explosion.y);
    else ctx.translate(o.x+(explosion.gridX+.5)*s,o.y+(explosion.gridY+.5)*s);
    ctx.strokeStyle='#ffb352';
    ctx.lineWidth=1.8;
    ctx.globalAlpha=(gameData.displaySettings.reduceFlash?.32:.8)*(1-t);
    ctx.beginPath();
    ctx.arc(0,0,radius*(.3+.7*t),0,Math.PI*2);
    ctx.stroke();
    const kind=explosion.kind||'generic';
    if(kind==='rocket'||kind==='howitzer'){
      ctx.strokeStyle=kind==='howitzer'?'#fff0a6':'#ff8b45';ctx.lineWidth=2.2;
      ctx.beginPath();ctx.moveTo(0,-radius*.2);ctx.lineTo(radius*(.35+.5*t),0);ctx.lineTo(0,radius*(.2+.5*t));ctx.lineTo(-radius*(.35+.5*t),0);ctx.closePath();ctx.stroke();
      ctx.fillStyle='#ffe6a1';for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.fillRect(radius*(.25+t*.55),-1.2,radius*.18,2.4);}
    }else if(kind==='anti-air'){
      ctx.fillStyle='#b8f8ff';for(let i=0;i<8;i++){ctx.rotate(Math.PI/4);ctx.beginPath();ctx.arc(radius*(.45+.3*t),0,Math.max(1.2,2.4*(1-t)),0,Math.PI*2);ctx.fill();}
    }else if(kind==='boss'){
      ctx.strokeStyle='#ff536b';ctx.lineWidth=2.8;ctx.setLineDash([radius*.16,radius*.12]);ctx.beginPath();ctx.arc(0,0,radius*(.45+.6*t),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#ffd0d7';ctx.beginPath();ctx.arc(0,0,Math.max(1,radius*.12*(1-t)),0,Math.PI*2);ctx.fill();
    }else{
      ctx.fillStyle='#ffdb89';
      for (let i=0;i<6;i++) {ctx.rotate(Math.PI/3);ctx.fillRect(radius*(.2+t*.5),-1,radius*.24,2);}
    }
    ctx.restore();
  });
}

// 技能特效在棋盘坐标中绘制，低画质和高倍速下减少装饰线条。
function renderPlayerCast(e) {
  const t = Math.max(0, Math.min(1, 1-e.lifetime/e.maxLifetime));
  const u = 1-(1-t)**3;
  const simple = gameData.gameSpeed >= 8 || gameData.displaySettings.particleQuality === 'low';
  const tau = Math.PI*2;
  const r = e.radius;
  const size = gameData.cellSize;
  const fade = Math.min(1,(1-t)*2.4);
  const ring = (radius,color,width=.05,alpha=1,start=0,end=tau)=>{
    ctx.beginPath();
    ctx.arc(0,0,radius,start,end);
    ctx.globalAlpha=fade*alpha;
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke();
  };
  const stroke = (color,width,alpha=1)=>{
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.globalAlpha=fade*alpha;
    ctx.stroke();
  };
  const beam = (color,height,width)=>{
    const gradient = ctx.createLinearGradient(0,0,0,-height);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,color+'00');
    ctx.globalAlpha = fade;
    ctx.fillStyle=gradient;
    ctx.fillRect(-width/2,-height,width,height);
    ctx.fillStyle='#ffffff';
    ctx.fillRect(-width/10,-height*.55,width/5,height*.55);
  };
  ctx.save();
  ctx.translate(gameData.gridOffset.x,gameData.gridOffset.y);
  ctx.scale(size,size);
  ctx.translate(e.x+.5,e.y+.5);
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  switch (e.kind) {
    case 'sky': {
      ring(r,'#ff903a',.04,.65);
      ctx.save();
      ctx.rotate(.48);
      const fall = Math.max(0,1-5*t);
      ctx.translate(0,-fall*4);
      beam('#ff7636',3.3*(1-t),.42*(1-t));
      ring(.17,'#ffd26b',.28);
      ctx.restore();
      const splash = Math.max(0,(t-.18)/.82);
      if (splash>0) {
        ring(r*Math.sqrt(splash),'#ffb141',.16*(1-splash));
        ctx.beginPath();
        const count=simple?8:18;
        for (let i=0;i<count;i++) {
          ctx.rotate(tau/count);
          const d=Math.sqrt(splash)*(r+.24*Math.sin(i*17));
          ctx.moveTo(d*.58,0);ctx.lineTo(d,0);
        }
        stroke('#ffcf72',.06);
      }
      break;
    }
    case 'wind': {
      const count=simple?3:6;
      ctx.rotate(t*4);
      for(let i=0;i<count;i++) {
        ctx.rotate(tau/count);
        ctx.beginPath();
        ctx.moveTo(r*(1-.6*t),0);
        ctx.quadraticCurveTo(.25*r,-r*.32,.1,0);
        stroke('#47e6e4',.055,.65);
        const d=r*(1-t)**2;
        ctx.beginPath();ctx.moveTo(d+.25,-.12);ctx.lineTo(d,0);ctx.lineTo(d+.22,.16);
        stroke('#affff5',.065);
      }
      ring(.25+.55*(1-t),'#78ffef',.075);
      break;
    }
    case 'earth': {
      ring(r*u,'#ffc073',.08,.8);
      ring(r*u*.77,'#ff8053',.04,.65);
      const count=simple?7:13;
      ctx.beginPath();
      for(let i=0;i<count;i++) {
        ctx.rotate(tau/count);
        const d=r*u*(.82+.16*Math.cos(4*i));
        ctx.moveTo(.2,0);ctx.lineTo(d*.42,.17);ctx.lineTo(d*.59,-.1);
        ctx.lineTo(d*.72,.14);ctx.lineTo(d,0);
      }
      stroke('#ff8349',.13,.28);
      stroke('#ffe1a0',.038,.9);
      break;
    }
    case 'ice': {
      ring(r,'#95eaff',.035,.52);
      ring(r*u,'#5cd3ff',.08);
      ctx.rotate(.4*t);
      ctx.beginPath();
      for(let i=0;i<6;i++) {
        ctx.rotate(tau/6);
        const d=r*u;
        ctx.moveTo(0,0);ctx.lineTo(d,0);
        for(const branch of (simple?[.68]:[.42,.68])) {
          ctx.moveTo(d*(branch+.16),d*.12);ctx.lineTo(d*branch,0);ctx.lineTo(d*(branch+.16),-d*.12);
        }
      }
      stroke('#79ceff',.14,.25);
      stroke('#dcffff',.045,.85);
      break;
    }
    case 'force': {
      ctx.beginPath();
      for (const tower of gameData.towers) {
        const {x,y}=tower.position;
        const h=y-.15-u*.78;
        ctx.moveTo(x-.22,h);ctx.lineTo(x,h-.18);ctx.lineTo(x+.22,h);
        if (!simple) {ctx.moveTo(x-.22,h+.25);ctx.lineTo(x,h+.07);ctx.lineTo(x+.22,h+.25);}
      }
      stroke('#ff702e',.16,.45);
      stroke('#ffe17e',.065);
      break;
    }
    case 'water': {
      ring(r*u,'#36f6dc',.06,.8);
      ring(1.1-.56*u,'#82bbff',.09);
      ctx.beginPath();
      for(let i=0;i<6;i++) {
        ctx.rotate(tau/6);
        const d=.62+.43*u;
        ctx.moveTo(d,0);ctx.lineTo(d*.5,d*.866);
      }
      stroke('#8ae7ff',.046);
      ctx.beginPath();
      ctx.moveTo(-.22,-u);ctx.lineTo(.22,-u);ctx.moveTo(0,-u-.22);ctx.lineTo(0,-u+.22);
      stroke('#60ffae',.13);
      break;
    }
    case 'life':
      beam('#ba75ff',4.6,.58*(1-t));
      ring(.23+r*u,'#c899ff',.06);
      ctx.rotate(t*2);
      ctx.beginPath();ctx.rect(-r*.6,-r*.6,r*1.2,r*1.2);
      stroke('#fbe3ff',.045);
      break;
    case 'ultimate': {
      const x=(e.targetX-e.x)*t;
      const height=gameData.gridSize.height;
      ctx.translate(x,-.5);
      ctx.beginPath();ctx.moveTo(0,0);
      for (let i=1;i<=height*2;i++) ctx.lineTo(.14*Math.sin(i*4+t*30),i/2);
      stroke('#f23462',.94,.2);stroke('#ff334d',.32,.75);stroke('#fff1c4',.075);
      for (let i=0;i<height;i+=simple?2:1) {
        ctx.beginPath();
        ctx.moveTo(-.12,i+.5);ctx.lineTo(-1.25-.6*Math.sin(i+t*18),i+.5);
        stroke('#ff603a',.06,.72);
      }
      break;
    }
  }
  ctx.restore();
}

// 绘制特效
function renderEffects() {
  // 高倍速优先画最新的命中反馈，所有效果仍由战斗循环正常更新。
  let hitBudget = [40,92,192,240][frontier.detail()];
  for (let i = gameData.effects.length - 1; i >= 0; i--) {
    const effect = gameData.effects[i];
    if(gameData.displaySettings.reduceFlash && (effect.type==='death_flash'||effect.type==='crit_shockwave'||effect.type==='hit'||effect.type.endsWith('_hit')))continue;
    if ((effect.type === 'hit' || effect.type.endsWith('_hit') ||
         effect.type === 'crit_shockwave' || effect.type === 'death_flash' ||
         effect.type === 'death_explosion' || effect.type === 'monster_death' || effect.type === 'burn') && --hitBudget < 0) continue;
    const alpha = 1 - effect.time; // 1秒内从1到0

    switch (effect.type) {
      case 'laser': {
        let laserColor, glowColor;
        const theme=operations.skin(effect.towerType);
        const skinColors=gameData.towerSkins.availableSkins[theme].colors;
        const towerColor = effect.towerType ? (skinColors[effect.towerType] || null) : null;

        if (effect.towerType === 'prism') {
          laserColor = hexToRgb(towerColor || '#EC4899');
          glowColor = hexToRgb(adjustColorBrightness(towerColor || '#EC4899', 30));
        } else {
          laserColor = hexToRgb(towerColor || '#3B82F6');
          glowColor = hexToRgb(adjustColorBrightness(towerColor || '#3B82F6', 30));
        }

        const laserAlpha = 0.8 - effect.time * 2;
        if (laserAlpha < 0) {
          gameData.effects.splice(i, 1);
          continue;
        }

        const {cellSize:s,gridOffset:o}=gameData;
        const x=effect.gridX==null?effect.x:o.x+effect.gridX*s;
        const y=effect.gridY==null?effect.y:o.y+effect.gridY*s;
        const length=effect.gridLength==null?effect.length:effect.gridLength*s;
        const endX = x + Math.cos(effect.angle) * length;
        const endY = y + Math.sin(effect.angle) * length;

        ctx.save();

        ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(endX,endY);
        ctx.strokeStyle='rgba('+glowColor+','+laserAlpha*.32+')';ctx.lineWidth=4;ctx.stroke();
        ctx.strokeStyle='rgba('+laserColor+','+laserAlpha+')';ctx.lineWidth=1.4;ctx.stroke();
        if ((ammoStyles[theme]||effect.branch) && length>0) {
          const beam=ammoSprite(effect.towerType,towerColor,theme,effect);
          ctx.translate(x,y);
          ctx.rotate(effect.angle);
          ctx.globalAlpha=laserAlpha*.85;
          ctx.drawImage(beam.trail,0,-6,length,12);
        }

        ctx.restore();
        break;
      }

      case 'freeze':
        ctx.fillStyle = `rgba(96, 165, 250, ${alpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.5 + effect.time * 0.5), 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'stun':
        ctx.fillStyle = `rgba(245, 158, 11, ${alpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.5 + effect.time * 0.5), 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'burn':
        ctx.fillStyle = `rgba(245, 69, 58, ${alpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.5 + effect.time * 0.5), 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'teleport':
        ctx.fillStyle = `rgba(168, 85, 247, ${alpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.5 + effect.time * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(168, 85, 247, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.3 + effect.time * 0.3), 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'ghost':
        ctx.fillStyle = `rgba(156, 163, 175, ${alpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.5 + effect.time * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(156, 163, 175, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * (0.3 + effect.time * 0.3), 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'player_cast':
        renderPlayerCast(effect);
        break;
      case 'ultimate_wave':
        // 每道波纹独立绘制，命中由战斗逻辑统一结算。
        if (effect.y === 0) renderPlayerCast({...effect,kind:'ultimate'});
        break;

      case 'energy_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.3 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.2 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'rapid_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.25 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'ice_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.4})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.35 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const x = effect.x + Math.cos(angle) * effect.size * 0.4 * (1 + effect.time);
          const y = effect.y + Math.sin(angle) * effect.size * 0.4 * (1 + effect.time);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;

      case 'pierce_hit':
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(effect.x - effect.size * 0.4, effect.y);
        ctx.lineTo(effect.x + effect.size * 0.4, effect.y);
        ctx.moveTo(effect.x, effect.y - effect.size * 0.4);
        ctx.lineTo(effect.x, effect.y + effect.size * 0.4);
        ctx.stroke();
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'laser_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.15 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.08, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'rocket_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.5 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 165, 0, ${alpha * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.4 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'electro_hit':
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.8})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const angle = (i / 4) * Math.PI * 2 + effect.time * Math.PI;
          ctx.beginPath();
          ctx.moveTo(effect.x, effect.y);
          ctx.lineTo(
            effect.x + Math.cos(angle) * effect.size * 0.5 * (1 + effect.time),
            effect.y + Math.sin(angle) * effect.size * 0.5 * (1 + effect.time)
          );
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.15, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'titan_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.6 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.5 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'sniper_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.4 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 0, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'anti_air_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.3 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const x = effect.x + Math.cos(angle) * effect.size * 0.4;
          const y = effect.y + Math.sin(angle) * effect.size * 0.4;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;

      case 'storm_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.4})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.5 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.7})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const angle = (i / 3) * Math.PI * 2 + effect.time * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(effect.x, effect.y);
          ctx.lineTo(
            effect.x + Math.cos(angle) * effect.size * 0.6 * (1 + effect.time),
            effect.y + Math.sin(angle) * effect.size * 0.6 * (1 + effect.time)
          );
          ctx.stroke();
        }
        break;

      case 'prism_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.35 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2 + effect.time * Math.PI;
          const x = effect.x + Math.cos(angle) * effect.size * 0.45;
          const y = effect.y + Math.sin(angle) * effect.size * 0.45;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;

      case 'poison_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.35 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(100, 255, 100, ${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'shockwave_hit':
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.4 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.6 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'sky_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.5 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2 + effect.time * Math.PI;
          const x = effect.x + Math.cos(angle) * effect.size * 0.6 * (1 + effect.time);
          const y = effect.y + Math.sin(angle) * effect.size * 0.6 * (1 + effect.time);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;

      case 'hit':
        const hitProgress = effect.time;
        const hitAlpha = 1 - hitProgress;
        const hitSize = effect.size * 0.15 * (1 + hitProgress * 0.5);

        ctx.strokeStyle = `rgba(255, 200, 100, ${hitAlpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, hitSize, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 150, 50, ${hitAlpha * 0.4})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, hitSize * 1.3, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'magnetic-field': {
        // 双弧向塔身收拢，半径不随射程增大，也不在怪物上叠加填充色。
        const t=1-effect.lifetime/effect.maxLifetime, cell=gameData.cellSize;
        ctx.save();
        ctx.translate(gameData.gridOffset.x+(effect.x+.5)*cell,gameData.gridOffset.y+(effect.y+.5)*cell);
        ctx.rotate(effect.angle || 0);
        ctx.strokeStyle=effect.boost?'#ff99e1':'#ccb1ff';
        ctx.globalAlpha=.76*(1-t);
        ctx.lineCap='round';
        ctx.lineWidth=Math.max(1,cell*.045);
        ctx.beginPath();
        for (const r of [.61,.76]) {
          const radius=(r-.23*t)*cell;
          ctx.moveTo(radius*Math.cos(.46),-radius*Math.sin(.46));
          ctx.arc(0,0,radius,-.46,.46);
        }
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'death_explosion': {
        const explosionProgress = effect.time / effect.maxTime;
        const currentSize = effect.size + (effect.maxSize - effect.size) * explosionProgress;
        const explosionAlpha = 1 - explosionProgress;

        drawDefeatBurst(effect, explosionProgress);
        ctx.fillStyle = 'rgba(' + effect.color + ', ' + explosionAlpha * 0.25 + ')';
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize * 0.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'death_flash': {
        const flashProgress = effect.time / effect.maxTime;
        const flashAlpha = 1 - flashProgress;
        const currentSize = effect.size * (1 + flashProgress * 2);

        const gradient = ctx.createRadialGradient(effect.x, effect.y, 0, effect.x, effect.y, currentSize);
        gradient.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
        gradient.addColorStop(0.3, `rgba(255, 255, 255, ${flashAlpha * 0.5})`);
        gradient.addColorStop(0.7, `rgba(255, 255, 255, ${flashAlpha * 0.2})`);
        gradient.addColorStop(1, `rgba(255, 255, 255, 0)`);

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'monster_death': {
        const p=Math.min(1,effect.time/effect.maxTime), fade=1-p;
        const size=effect.size, spin=effect.seed+p*(effect.boss?1.4:.8);
        const theme=effect.theme||'shards';
        const rgb=effect.color, accent=effect.accent||rgb;
        ctx.save();
        ctx.translate(effect.x,effect.y);
        ctx.globalAlpha=fade;
        ctx.lineCap='round';ctx.lineJoin='round';
        if(theme==='classic'){
          drawDefeatBurst(effect,p,true);
          ctx.strokeStyle=`rgba(${rgb},${fade*.8})`;ctx.lineWidth=Math.max(1,size*.045);
          ctx.beginPath();ctx.arc(0,0,size*(.2+p*.9),0,Math.PI*2);ctx.stroke();
        } else if(theme==='soul'){
          ctx.strokeStyle=`rgba(${accent},${fade*.82})`;ctx.lineWidth=Math.max(1,size*.055);
          for(let i=0;i<(effect.boss?5:3);i++){
            const x=(i-(effect.boss?2:1))*size*.16;
            ctx.beginPath();ctx.moveTo(x,size*.2);
            ctx.bezierCurveTo(x-size*.18,-size*(.1+p*.25),x+size*.22,-size*(.35+p*.38),x+Math.sin(spin+i)*size*.12,-size*(.45+p*.7));
            ctx.stroke();
          }
          ctx.fillStyle=`rgba(${rgb},${fade*.28})`;ctx.beginPath();ctx.arc(0,-size*(.2+p*.45),size*(.18+.08*fade),0,Math.PI*2);ctx.fill();
          ctx.strokeStyle=`rgba(255,255,255,${fade*.55})`;ctx.lineWidth=Math.max(1,size*.025);ctx.beginPath();ctx.arc(0,0,size*(.26+p*.45),0,Math.PI*2);ctx.stroke();
        } else if(theme==='tech'){
          ctx.rotate(spin);
          const box=size*(.22+p*.72), arm=size*(.16+.1*fade);
          ctx.strokeStyle=`rgba(${accent},${fade*.9})`;ctx.lineWidth=Math.max(1,size*.04);
          for(const sign of [-1,1]){
            ctx.beginPath();ctx.moveTo(sign*box,-box);ctx.lineTo(sign*(box-arm),-box);ctx.lineTo(sign*(box-arm),-box+arm);
            ctx.moveTo(sign*box,box);ctx.lineTo(sign*(box-arm),box);ctx.lineTo(sign*(box-arm),box-arm);
            ctx.stroke();
          }
          ctx.fillStyle=`rgba(${rgb},${fade*.5})`;ctx.fillRect(-size*.11,-size*.11,size*.22,size*.22);
          ctx.strokeStyle=`rgba(255,255,255,${fade*.5})`;ctx.beginPath();ctx.moveTo(-box,0);ctx.lineTo(box,0);ctx.stroke();
        } else if(theme==='shards'){
          // 两层晶面共用路径批次，不为每枚碎片分配粒子。
          const count=effect.maxTime<=.28?4:effect.boss?10:effect.elite?8:6;
          const reach=size*(.12+.74*(1-fade*fade));
          ctx.rotate(spin);
          for(let side=0;side<2;side++){
            ctx.beginPath();
            for(let i=0;i<count;i++){
              const a=i*Math.PI*2/count,dx=Math.cos(a),dy=Math.sin(a);
              const r=reach*(i%2?.74:1),len=size*(i%2?.23:.33)*fade,w=len*(side?-.28:.42);
              ctx.moveTo(dx*(r+len),dy*(r+len));
              ctx.lineTo(dx*r-dy*w,dy*r+dx*w);
              ctx.lineTo(dx*(r-len*.55),dy*(r-len*.55));
              ctx.closePath();
            }
            ctx.fillStyle=side?'#c1f5ff':'rgb('+accent+')';ctx.fill();
          }
          ctx.strokeStyle='rgba(147,226,255,.55)';ctx.lineWidth=1;
          ctx.beginPath();ctx.arc(0,0,reach*.7,0,Math.PI*2);ctx.stroke();
        } else {
          const petals=effect.boss?8:effect.elite?6:4;
          ctx.globalCompositeOperation='lighter';
          ctx.strokeStyle=`rgba(${accent},${fade*.9})`;ctx.lineWidth=Math.max(1,size*.04);
          ctx.beginPath();ctx.arc(0,0,size*(.24+p*.8),0,Math.PI*2);ctx.stroke();
          for(let i=0;i<petals;i++){
            const a=spin+i*Math.PI*2/petals, r=size*(.15+p*.62), px=Math.cos(a)*r,py=Math.sin(a)*r;
            ctx.fillStyle=`rgba(${accent},${fade*.7})`;ctx.beginPath();ctx.ellipse(px,py-p*p*size*.38,size*(.1+.05*fade),size*(.16+.08*fade),a,0,Math.PI*2);ctx.fill();
          }
          ctx.fillStyle=`rgba(255,255,255,${fade*.7})`;ctx.beginPath();ctx.arc(0,0,size*.08,0,Math.PI*2);ctx.fill();
        }
        if(effect.boss && theme!=='classic'){
          ctx.strokeStyle=`rgba(255,215,120,${fade*.62})`;ctx.lineWidth=Math.max(1,size*.028);
          ctx.beginPath();ctx.arc(0,0,size*(.65+p*.7),0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'boss_shockwave': {
        const shockwaveProgress = effect.time / effect.maxTime;
        const shockwaveAlpha = 1 - shockwaveProgress;
        const currentSize = effect.size + (effect.maxSize - effect.size) * shockwaveProgress;

        // 绘制多层环形冲击波
        for (let ring = 0; ring < 3; ring++) {
          const ringAlpha = shockwaveAlpha * (1 - ring * 0.3);
          const ringSize = currentSize * (1 - ring * 0.25);
          const ringWidth = 4 - ring;

          ctx.strokeStyle = `rgba(${effect.color}, ${ringAlpha * 0.6})`;
          ctx.lineWidth = ringWidth;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, ringSize, 0, Math.PI * 2);
          ctx.stroke();

          // 添加发光效果
          ctx.strokeStyle = `rgba(${effect.color}, ${ringAlpha * 0.3})`;
          ctx.lineWidth = ringWidth + 4;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, ringSize, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 中心闪光
        ctx.fillStyle = `rgba(${effect.color}, ${shockwaveAlpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize * 0.15, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'crit_shockwave': {
        if(effect.time<0)break;
        const critProgress = effect.time / effect.maxTime;
        const critAlpha = 1 - critProgress;
        const currentSize = effect.size + (effect.maxSize - effect.size) * critProgress;

        // 绘制金色冲击波
        ctx.strokeStyle = `rgba(${effect.color}, ${critAlpha * 0.8})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize, 0, Math.PI * 2);
        ctx.stroke();

        // 添加发光效果
        ctx.strokeStyle = `rgba(${effect.color}, ${critAlpha * 0.4})`;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize, 0, Math.PI * 2);
        ctx.stroke();

        // 内层冲击波
        ctx.strokeStyle = `rgba(255, 255, 255, ${critAlpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize * 0.7, 0, Math.PI * 2);
        ctx.stroke();

        // 中心闪光
        ctx.fillStyle = `rgba(${effect.color}, ${critAlpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, currentSize * 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
  }
}

// 绘制浮动文本
let comboDirty=false,comboBadge=null;
function renderFloatingTexts() {
  const g=gameData,cell=g.cellSize,ox=g.gridOffset.x,oy=g.gridOffset.y;
  if(comboBadge && (g.killStreak<3 || !g.displaySettings.showFloatingText)){
    comboBadge.remove();
    comboBadge=null;
  }
  if(comboDirty){
    if(!comboBadge && g.killStreak>=3 && g.displaySettings.showFloatingText){
      comboBadge=document.createElement('span');
      comboBadge.id='combo-badge';
      gameCanvas.closest('.game-content').append(comboBadge);
    }
    if(comboBadge)comboBadge.textContent=g.killStreak+' 连杀';
    comboDirty=false;
  }
  if(!g.floatingTexts.length)return;
  const small=isMobileVersion && cell<30;
  ctx.save();
  ctx.font='bold '+(small?12:14)+'px system-ui';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='#081526d9';
  for(const t of g.floatingTexts){
    const margin=Math.min(cell*9,Math.max(18,String(t.text).length*(small?5:6)));
    const x=Math.max(ox+margin,Math.min(ox+18*cell-margin,ox+(t.gridX+.5)*cell));
    const y=Math.max(oy+9,Math.min(oy+12*cell-9,oy+(t.gridY+.5)*cell-30*t.time));
    ctx.globalAlpha=Math.min(1,Math.max(0,(1-t.time)*1.65));
    ctx.fillStyle=t.color;
    ctx.strokeText(t.text,x,y);
    ctx.fillText(t.text,x,y);
  }
  ctx.restore();
}

// 绘制怪物信息提示
function renderMonsterTooltip() {
  if (!gameData.hoverMonster || !gameData.hoverMonsterStartTime) return;

  const hoverTime = Date.now() - gameData.hoverMonsterStartTime;
  if (hoverTime < 1000) return;

  const monster = gameData.hoverMonster;
  const x = gameData.gridOffset.x + monster.position.x * gameData.cellSize;
  const y = gameData.gridOffset.y + monster.position.y * gameData.cellSize;

  const monsterInfo = gameData.monsterTypes.find(m => m.id === monster.type);
  if (!monsterInfo) return;

  const healthPercent = Math.floor((monster.health / monster.maxHealth) * 100);
  const padding = 10;
  const lineHeight = 20;

  const lines = [
    monster.name || monsterInfo.name,
    `生命: ${Math.floor(monster.health)}/${monster.maxHealth} (${healthPercent}%)`,
    `速度: ${Number((monster.speed??monsterInfo.speed).toFixed(2))}`,
    `核心伤害: ${monster.coreDamage??monsterInfo.coreDamage}`,
    `基础赏金: ${monster.reward??monsterInfo.reward} 金币`
  ];

  if(monster.eliteAffix==='regenerator')lines.push('再生 · 每 2 秒恢复 1.8%，受伤中断');
  if(monster.eliteAffix==='armored')lines.push('装甲 · 非真实伤害降低 22%');
  if(monster.eliteAffix==='swift')lines.push('迅捷 · 精英移速额外提高 28%');
  if (monsterInfo.special && monsterInfo.special !== '') {
    lines.push(`能力: ${monsterInfo.special}`);
  }

  const statusEffects = [];
  if (monster.isSlowed) {
    statusEffects.push(`减速`);
  }
  if (monster.isStunned) {
    statusEffects.push(`眩晕`);
  }
  if (monster.isFrozen) {
    statusEffects.push(`冻结`);
  }
  if (monster.isPoisoned) {
    statusEffects.push(`中毒×${monster.poisonLayers.length} ${monster.poisonDamage}/s${monster.vulnerableTime > 0 ? " · 易伤×2" : ""}`);
  }
  if (monster.isBurning) {
    statusEffects.push(`灼烧 ${monster.burnDamage.toFixed(1)}/s`);
  }

  if (statusEffects.length > 0) {
    lines.push(`状态: ${statusEffects.join(', ')}`);
  }

  ctx.font = '14px Arial';
  const maxWidth = Math.max(...lines.map(line => ctx.measureText(line).width));
  const tooltipWidth = maxWidth + padding * 2;
  const tooltipHeight = lines.length * lineHeight + padding * 2;

  let tooltipX = x + 30;
  let tooltipY = y - tooltipHeight / 2;

  if (tooltipX + tooltipWidth > gameCanvas.width) {
    tooltipX = x - tooltipWidth - 30;
  }
  if (tooltipY < 0) {
    tooltipY = 10;
  }
  if (tooltipY + tooltipHeight > gameCanvas.height) {
    tooltipY = gameCanvas.height - tooltipHeight - 10;
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.strokeStyle = monster.isElite ? '#FBBF24' : '#3B82F6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '14px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  lines.forEach((line, index) => {
    ctx.fillText(line, tooltipX + padding, tooltipY + padding + index * lineHeight);
  });
}

// 绘制粒子效果
// 雨滴与当前战局共用粒子预算，按帧激活，不创建一串独立定时器。
function eventRain(type,count,interval){
  const g=gameData,gold=type==='gold_rain';
  const n=Math.min(count,particleLimit()-g.particles.length);
  const s=g.effectiveCellSize||g.cellSize;
  for(let i=0;i<n;i++){
    const phase=(i*.618034+g.currentWave*.31)%1;
    g.particles.push({type,delay:i*interval,life:2,
      x:g.gridOffset.x+phase*g.gridSize.width*s,y:g.gridOffset.y-20,
      targetY:g.gridOffset.y+(.2+.8*((i*.37)%1))*g.gridSize.height*s,
      rotation:phase*6.28,rotationSpeed:phase*.2-.1,
      speed:s*(.10+.07*phase),size:gold?15+phase*10:8+phase*6});
  }
}

function renderParticles() {
  for (let i = gameData.particles.length - 1; i >= 0; i--) {
    const particle = gameData.particles[i];
    if(particle.delay>0){
      if(!gameData.isPaused)particle.delay-=gameData.deltaTime;
      continue;
    }

    if (particle.type === 'gold_rain') {
      particle.y += particle.speed * gameData.gameSpeed;
      particle.rotation += particle.rotationSpeed * gameData.gameSpeed;
      particle.life -= 0.016 * gameData.gameSpeed;

      if (particle.y >= particle.targetY) {
        particle.y = particle.targetY;
        particle.life -= 0.05 * gameData.gameSpeed;
      }

      if (particle.life <= 0) {
        gameData.particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);

      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, particle.size);
      gradient.addColorStop(0, `rgba(255, 215, 0, ${particle.life})`);
      gradient.addColorStop(0.5, `rgba(255, 165, 0, ${particle.life * 0.8})`);
      gradient.addColorStop(1, `rgba(255, 140, 0, 0)`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, particle.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${particle.life * 0.5})`;
      ctx.beginPath();
      ctx.arc(-particle.size * 0.3, -particle.size * 0.3, particle.size * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (particle.type === 'heal_rain') {
      particle.y += particle.speed * gameData.gameSpeed;
      particle.life -= 0.016 * gameData.gameSpeed;

      if (particle.y >= particle.targetY) {
        particle.y = particle.targetY;
        particle.life -= 0.05 * gameData.gameSpeed;
      }

      if (particle.life <= 0) {
        gameData.particles.splice(i, 1);
        continue;
      }

      const gradient = ctx.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, particle.size);
      gradient.addColorStop(0, `rgba(34, 197, 94, ${particle.life})`);
      gradient.addColorStop(0.5, `rgba(16, 185, 129, ${particle.life * 0.6})`);
      gradient.addColorStop(1, `rgba(5, 150, 105, 0)`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${particle.life * 0.4})`;
      ctx.beginPath();
      ctx.arc(particle.x - particle.size * 0.3, particle.y - particle.size * 0.3, particle.size * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      particle.x += particle.vx * gameData.gameSpeed;
      particle.y += particle.vy * gameData.gameSpeed;
      particle.life -= particle.decay * gameData.gameSpeed;

      if (particle.life <= 0) {
        gameData.particles.splice(i, 1);
        continue;
      }

      const alpha = particle.life / particle.maxLife;

      if (particle.type === 'star') {
        ctx.fillStyle = `rgba(${particle.color}, ${alpha})`;
        ctx.beginPath();
        const spikes = 5;
        const outerRadius = particle.size * alpha;
        const innerRadius = particle.size * 0.5 * alpha;
        for (let j = 0; j < spikes * 2; j++) {
          const radius = j % 2 === 0 ? outerRadius : innerRadius;
          const angle = (j / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
          const x = particle.x + Math.cos(angle) * radius;
          const y = particle.y + Math.sin(angle) * radius;
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${particle.color}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// 仅限制装饰粒子数量，不影响技能判定和伤害。
function particleLimit() {
  return gameData.gameSpeed >= 8 ? 240 : gameData.gameSpeed >= 4 ? 480 : 960;
}

function showMonsterDefeat(monster) {
  // 死亡特效是装饰反馈，始终受独立上限约束，避免万怪同帧击杀时堆满效果队列。
  // Boss 保留反馈，普通怪在拥挤或高倍速时使用更小的预算。
  const effectLimit = gameData.gameSpeed >= 8 || gameData.monsters.length >= 400 ? 120 : 240;
  if(monster.type!==gameData.waveSettings.bossMonster && gameData.effects.length>=effectLimit)return;
  const cell = gameData.effectiveCellSize || gameData.cellSize;
  const x = gameData.gridOffset.x + (monster.position.x + 0.5) * cell;
  const y = gameData.gridOffset.y + (monster.position.y + 0.5) * cell;
  const boss = monster.type === gameData.waveSettings.bossMonster;
  const color = boss || monster.isElite ? '255, 215, 0' : getMonsterColorRGB(monster.type);
  createMonsterDeathEffect(x,y,color,monster,boss);
}

// 每个死亡事件只保存一个绘制对象。主题内部绘制几何图形，避免万怪场景生成成百上千个粒子。
function createMonsterDeathEffect(x,y,color,monster,isBoss=false) {
  const quality=gameData.displaySettings.particleQuality;
  const crowded=gameData.gameSpeed>=8 || gameData.monsters.length>=400;
  const scale=(isBoss?1.45:monster.isElite?1.08:.82)*(gameData.cellSize||40);
  gameData.effects.push({
    type:'monster_death',x,y,color,
    accent:isBoss||monster.isElite?'255,215,120':(
      gameData.displaySettings.monsterEffectTheme==='soul'?'180,140,255':
      gameData.displaySettings.monsterEffectTheme==='tech'?'90,220,255':
      gameData.displaySettings.monsterEffectTheme==='spores'?'120,255,180':color),
    theme:gameData.displaySettings.monsterEffectTheme||'shards',
    variant:monster.type,boss:isBoss,elite:!!monster.isElite,
    size:scale,seed:Math.random()*Math.PI*2,time:0,
    maxTime:(quality==='low'||crowded) ? .28 : (isBoss ? .9 : .58)
  });
}

// 绘制选中的格子
function drawPresents() {
  const g=gameData;
  if(!g.gifts?.length)return;
  const s=g.cellSize;
  for(const box of g.gifts){
    const x=g.gridOffset.x+(box.x+.5)*s, y=g.gridOffset.y+(box.y+.5)*s;
    ctx.save();ctx.translate(x,y);ctx.scale(s/40,s/40);
    ctx.lineWidth=2;ctx.strokeStyle='#101c35';
    ctx.fillStyle='#142540';ctx.beginPath();ctx.roundRect(-18,-17,36,36,8);ctx.fill();
    ctx.strokeStyle='#e4bc70';ctx.lineWidth=1;ctx.stroke();
    ctx.strokeStyle='#ffc96c';ctx.lineWidth=2.3;
    ctx.beginPath();ctx.moveTo(0,-7);ctx.bezierCurveTo(-17,-8,-7,-21,0,-7);
    ctx.bezierCurveTo(17,-8,7,-21,0,-7);ctx.stroke();
    ctx.fillStyle='#c45342';ctx.fillRect(-11,-5,22,13);
    ctx.fillStyle='#f77759';ctx.fillRect(-13,-7,26,5);
    ctx.fillStyle='#ffda89';ctx.fillRect(-2,-7,4,15);
    ctx.fillStyle='#fff2be';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('Lv.'+box.level,0,13);
    ctx.restore();
  }
  const box=g.gifts.find(b=>b.x===g.selectedCell?.x && b.y===g.selectedCell?.y);
  if(!box || selectingTarget())return;
  const type=g.towerTypes.find(t=>t.id===box.type);
  const text=type.name+' Lv.'+box.level+'  ·  点击领取';
  ctx.save();
  ctx.font='bold 13px "Microsoft YaHei", sans-serif';
  const w=ctx.measureText(text).width+24;
  const x=Math.max(g.gridOffset.x+w/2,Math.min(g.gridOffset.x+18*s-w/2,g.gridOffset.x+(box.x+.5)*s));
  const y=g.gridOffset.y+(box.y?s*box.y-19:s+19);
  ctx.fillStyle='#101e32f5';ctx.strokeStyle='#b98c4a';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(x-w/2,y-14,w,28,7);ctx.fill();ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe1a2';ctx.fillText(text,x,y);
  ctx.restore();
}

function renderSelectedCell() {
  // 绘制加农炮目标选择范围
  if (gameData.isHowitzerTargeting && gameData.selectedTargetCell) {
    const centerX = gameData.gridOffset.x + gameData.selectedTargetCell.x * gameData.cellSize;
    const centerY = gameData.gridOffset.y + gameData.selectedTargetCell.y * gameData.cellSize;

    // 绘制7x7范围（半径3）
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
    ctx.lineWidth = 3;
    ctx.strokeRect(
      centerX - gameData.cellSize * 3,
      centerY - gameData.cellSize * 3,
      gameData.cellSize * 7,
      gameData.cellSize * 7
    );

    // 绘制中心格子
    ctx.fillStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.fillRect(
      centerX,
      centerY,
      gameData.cellSize,
      gameData.cellSize
    );

    // 绘制中间3x3范围的辅助线
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      centerX - gameData.cellSize,
      centerY - gameData.cellSize,
      gameData.cellSize * 3,
      gameData.cellSize * 3
    );

    return;
  }

  if (!gameData.selectedCell) return;

  const x = gameData.gridOffset.x + gameData.selectedCell.x * gameData.cellSize;
  const y = gameData.gridOffset.y + gameData.selectedCell.y * gameData.cellSize;

  // 检查是否是禁止放置区域
  if(gameData.gifts?.some(b=>b.x===gameData.selectedCell.x && b.y===gameData.selectedCell.y))return;
  const isBlocked = gameData.blockedCells.has(`${gameData.selectedCell.x},${gameData.selectedCell.y}`);
  const isOnPath = gameData.path.some(point => point.x === gameData.selectedCell.x && point.y === gameData.selectedCell.y);

  if (isBlocked || isOnPath) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
  } else if (gameData.selectedTower && typeof gameData.selectedTower === 'string') {
    // 检查金钱是否足够
    const towerData = gameData.towerTypes.find(t => t.id === gameData.selectedTower);
    if (towerData && (bestVoucher(towerData.id) || gameData.money >= towerData.price)) {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';

      frontier.previewLinks(ctx,towerData,gameData.selectedCell);
      ctx.save();
      ctx.globalAlpha = .7;
      const size = gameData.cellSize;
      unitArt.drawTower(ctx,towerData.id,x+size/2,y+size/2,size,0,0,bestVoucher(towerData.id)?.level||1);
      ctx.restore();

      // 绘制射程范围
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(x + gameData.cellSize / 2, y + gameData.cellSize / 2, previewRange(towerData) * gameData.cellSize, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
    }
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  }

  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, gameData.cellSize, gameData.cellSize);
}
