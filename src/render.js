// 渲染游戏
function renderGame() {
  const pixelRatio = (!isMobileVersion && gameData.pixelRatio) || window.devicePixelRatio || 1;
  ctx.save();
  ctx.scale(pixelRatio, pixelRatio);

  const originalCellSize = gameData.cellSize;
  if (isMobileVersion) gameData.cellSize = gameData.effectiveCellSize || originalCellSize;
  renderGrid();

  renderPath();

  renderTowers();

  renderTowerRangePreview();

  renderMonsters();

  renderProjectiles();

  renderExplosions();

  renderEffects();

  renderParticles();

  renderFloatingTexts();

  renderMonsterTooltip();

  renderSelectedCell();

  renderCoreHealth();

  if (isMobileVersion) gameData.cellSize = originalCellSize;
  ctx.restore();
}

// 绘制网格
function renderGrid() {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;

  // 绘制垂直线
  for (let x = 0; x <= gameData.gridSize.width; x++) {
    ctx.beginPath();
    ctx.moveTo(gameData.gridOffset.x + x * gameData.cellSize, gameData.gridOffset.y);
    ctx.lineTo(gameData.gridOffset.x + x * gameData.cellSize, gameData.gridOffset.y + gameData.gridSize.height * gameData.cellSize);
    ctx.stroke();
  }

  // 绘制水平线
  for (let y = 0; y <= gameData.gridSize.height; y++) {
    ctx.beginPath();
    ctx.moveTo(gameData.gridOffset.x, gameData.gridOffset.y + y * gameData.cellSize);
    ctx.lineTo(gameData.gridOffset.x + gameData.gridSize.width * gameData.cellSize, gameData.gridOffset.y + y * gameData.cellSize);
    ctx.stroke();
  }
}

// 只缓存矢量路径。离屏画布被浏览器回收或重置时，地图仍可逐帧重绘。
const routeGeometry = new WeakMap();
function getRouteGeometry(map) {
  if (routeGeometry.has(map)) return routeGeometry.get(map);
  const road = new Path2D(), arrows = new Path2D(), entries = new Map();
  for (const lane of map.routes) {
    entries.set(lane[0].x + ',' + lane[0].y, lane[0]);
    road.moveTo(lane[0].x + .5, lane[0].y + .5);
    for (let i = 1; i < lane.length; i++) {
      const x = lane[i].x + .5, y = lane[i].y + .5;
      road.lineTo(x,y);
      if (i % 4 !== 2 || !lane[i+1]) continue;
      const dx = lane[i+1].x - lane[i].x, dy = lane[i+1].y - lane[i].y;
      arrows.moveTo(x-.09*dx+.13*dy,y-.09*dy-.13*dx);
      arrows.lineTo(x+.06*dx,y+.06*dy);
      arrows.lineTo(x-.09*dx-.13*dy,y-.09*dy+.13*dx);
    }
  }
  const geometry = {road, arrows, entries};
  routeGeometry.set(map,geometry);
  return geometry;
}

// 选图缩略图与战场使用同一条线路，青色为入口，红色为核心。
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
  const {road, arrows, entries} = getRouteGeometry(map);
  c.save();
  c.scale(cell,cell);
  c.strokeStyle = map.color + (preview ? '26' : '34');
  c.lineWidth = preview ? 0.94 : 0.98;
  c.stroke(road);
  c.lineWidth = preview ? 0.4 : 0.07;
  c.strokeStyle = map.color + (preview ? 'ff' : '92');
  c.stroke(road);
  if (!preview) {
    c.strokeStyle = map.color;
    c.stroke(arrows);
  }
  c.restore();
  function marker(point) {
    const {x, y} = point;
    c.fillStyle = preview ? '#37f5ba' : '#128263';
    c.fillRect(x * cell, y * cell, cell, cell);
    if (!preview) {
      c.fillStyle = 'white';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold ' + Math.floor(cell * 0.56) + 'px sans-serif';
      c.fillText('入', (x + 0.5) * cell, (y + 0.55) * cell);
    }
  }
  for (const entry of entries.values()) marker(entry);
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
  ctx.restore();
}

// 以格子为单位绘制能量晶体。外环表示共享生命，蓝色护圈表示护盾。
function drawCore(c, point, size, preview, time = 0) {
  const life = preview ? 1 : Math.max(0, Math.min(1, gameData.coreHealth / 100));
  const pulse = preview ? 0 : Math.sin(time * (life < 0.3 ? 0.009 : 0.003));
  const color = life < 0.3 ? '#ff405c' : '#ff9475';
  c.save();
  c.translate((point.x + 0.5) * size, (point.y + 0.5) * size);
  c.scale(size, size);
  const tau = 2 * Math.PI;
  function ring(radius, width, stroke, fraction = 1) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.beginPath();
    c.arc(0, 0, radius, -Math.PI / 2, tau * fraction - Math.PI / 2);
    c.stroke();
  }
  c.beginPath();
  for (let i=0; i<8; i++) {
    const a = (i+0.5) * tau / 8;
    c.lineTo(Math.cos(a)*0.515, Math.sin(a)*0.515);
  }
  c.closePath();
  c.fillStyle = '#1c1524';
  c.fill();
  c.strokeStyle = '#e96554';
  c.lineWidth = 0.032;
  c.stroke();
  ring(0.407,0.065,'#5e3040');
  ring(0.407,0.065,color,life);
  if (!preview && gameData.coreShield > 0) {
    c.setLineDash([0.18,0.07]);
    ring(0.472,0.048,'#68eaff');
    c.setLineDash([]);
  }
  const glow = c.createRadialGradient(0,0,0.04,0,0,0.48);
  glow.addColorStop(0,'#fff7be');
  glow.addColorStop(0.5,'#ff563baa');
  glow.addColorStop(1,'#ef314300');
  c.fillStyle = glow;
  c.fillRect(-0.48,-0.48,0.96,0.96);
  c.scale(1+pulse*0.07,1+pulse*0.07);
  const vertices = [[0,-0.34],[0.25,-0.04],[0,0.34],[-0.25,-0.04]];
  const facets = ['#ffcf82','#f24a43','#ff8663','#fff6ce'];
  vertices.forEach(([x,y],i) => {
    c.fillStyle = facets[i];
    c.beginPath();
    c.moveTo(-0.04,0);
    c.lineTo(x,y);
    c.lineTo(...vertices[(i+1)%4]);
    c.fill();
  });
  c.restore();
}

function renderCoreHealth() {
  const time = performance.now();
  ctx.save();
  ctx.translate(gameData.gridOffset.x, gameData.gridOffset.y);
  for (const core of mapCores()) drawCore(ctx,core,gameData.cellSize,false,time);
  ctx.restore();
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
  sniper: '#fff0ba', 'anti-air': '#ffcb7a', flame: '#ff642e', howitzer: '#ffd33d',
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
  if (type === 'magnetic' || type === 'repair' || type === 'shockwave') {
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
function drawDefeatBurst(effect, p) {
  const fade = 1 - p;
  const size = effect.maxSize;
  const radius = size * (1 - fade * fade * fade);
  const detail = gameData.displaySettings.particleQuality !== 'low' && gameData.gameSpeed < 8;
  const pieces = detail ? (effect.elite ? 12 : 8) : 4;
  ctx.save();
  ctx.translate(effect.x, effect.y);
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
    unitArt.drawTower(ctx,tower.type,x,y,size,angle,recoil);
    if (tower.guardTime > 0 || tower.isFrozen || tower.isPoisoned || tower.skillActive) {
      const color = tower.guardTime > 0 ? '#60eaff' : tower.isFrozen ? '#83eaff' : tower.isPoisoned ? '#a8ee45' : '#ffda58';
      ctx.beginPath();
      ctx.arc(x,y,size*.4,0,Math.PI*2);
      ctx.fillStyle = color + (tower.isFrozen ? '80' : '25');
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    if (active) drawDischarge(tower.type,shot,progress,x,y);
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

// 绘制塔的攻击范围预览
function renderTowerRangePreview() {
  let tower, x, y;

  if (gameData.hoverTower && gameData.hoverStartTime !== 0) {
    const hoverDuration = Date.now() - gameData.hoverStartTime;
    if (hoverDuration < 2000) return;

    tower = gameData.hoverTower;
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
      towerData.range * gameData.cellSize,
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
  for (const m of gameData.monsters) {
    const x = gameData.gridOffset.x + (m.position.x+.5)*size;
    const y = gameData.gridOffset.y + (m.position.y+.5)*size;
    const boss = m.type === 'boss';
    const s = size*(boss ? 1.55 : m.isElite ? 1.04 : m.isSplit ? .65 : .9);
    ctx.globalAlpha = m.isGhostInvisible ? .34 : 1;
    ctx.fillStyle = '#050a1688';
    ctx.beginPath();
    ctx.ellipse(x,y+s*.29,s*.38,s*.14,0,0,Math.PI*2);
    ctx.fill();
    unitArt.stamp(ctx,'enemy',m.type,x,y,s);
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
    const hp = Math.max(0,Math.min(1,m.health/m.maxHealth));
    const bar = s*.83, top = y-s*.52-2;
    ctx.fillStyle = '#081224';
    ctx.fillRect(x-bar/2-1,top-1,bar+2,4);
    ctx.fillStyle = hp>.5 ? '#4ce0aa' : hp>.25 ? '#ffc658' : '#ff5d6a';
    ctx.fillRect(x-bar/2,top,bar*hp,2.2);
    if (m.shieldHealth>0) {
      ctx.fillStyle='#5bbcff';
      ctx.fillRect(x-bar/2,top-2,bar*Math.min(1,m.shieldHealth/shieldCapacity(m.maxHealth,m.spawnWave)),1.6);
    }
    if (boss || m.isElite) {
      ctx.fillStyle='#ffdf78';
      ctx.fillRect(x-bar/2-4,top-1,3,4);
    }
    if (!skipNames && !m.isGhostInvisible) {
      const name=m.name || gameData.monsterTypes.find(t=>t.id===m.type)?.name || m.type;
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

// 绘制 projectile
function renderProjectiles() {
  const currentSkin = gameData.towerSkins.availableSkins[gameData.towerSkins.currentSkin];
  const skinColors = currentSkin.colors;

  gameData.projectiles.forEach(projectile => {
    const x = gameData.gridOffset.x + projectile.position.x * gameData.cellSize + gameData.cellSize / 2;
    const y = gameData.gridOffset.y + projectile.position.y * gameData.cellSize + gameData.cellSize / 2;

    const towerColor = skinColors[projectile.towerType] || null;

    // 尾迹长度不超过飞行距离，避免在刚出膛时穿过塔身。
    if (projectile.tower && gameData.displaySettings.particleQuality !== 'low') {
      const dx = projectile.position.x - projectile.tower.position.x;
      const dy = projectile.position.y - projectile.tower.position.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0.12) {
        const tail = Math.min(heavyGuns.has(projectile.towerType) ? 0.85 : 0.48, distance);
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = projectile.type === 'rocket' ? 4 : 2;
        ctx.strokeStyle = flashColors[projectile.towerType] || '#fff';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dx / distance * tail * gameData.cellSize, y - dy / distance * tail * gameData.cellSize);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 绘制 projectile
    switch (projectile.type) {
      case 'normal':
        switch (projectile.towerType) {
          case 'energy':
            ctx.fillStyle = towerColor || '#3B82F6';
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#3B82F6', 30);
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'rapid':
            ctx.fillStyle = towerColor || '#10B981';
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'ice':
            ctx.fillStyle = towerColor || '#60A5FA';
            ctx.beginPath();
            ctx.moveTo(x, y - 6);
            ctx.lineTo(x + 4, y);
            ctx.lineTo(x, y + 6);
            ctx.lineTo(x - 4, y);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#60A5FA', 30);
            ctx.beginPath();
            ctx.moveTo(x, y - 3);
            ctx.lineTo(x + 2, y);
            ctx.lineTo(x, y + 3);
            ctx.lineTo(x - 2, y);
            ctx.closePath();
            ctx.fill();
            break;

          case 'titan':
            ctx.fillStyle = towerColor || '#1F2937';
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#1F2937', 30);
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#1F2937', 60);
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'storm':
            ctx.fillStyle = towerColor || '#06B6D4';
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = adjustColorBrightness(towerColor || '#06B6D4', 30);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, y, 7, 0, Math.PI * 2);
            ctx.stroke();
            break;

          case 'flame':
            ctx.fillStyle = towerColor || '#F59E0B';
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#F59E0B', 30);
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#F59E0B', 60);
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'poison':
            ctx.fillStyle = towerColor || '#10B981';
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = adjustColorBrightness(towerColor || '#10B981', 60);
            ctx.beginPath();
            ctx.arc(x - 2, y - 2, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x + 2, y + 1, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x + 1, y - 3, 1, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'shockwave':
            ctx.fillStyle = towerColor || '#6366F1';
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = adjustColorBrightness(towerColor || '#6366F1', 30);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(x, y, 9, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = adjustColorBrightness(towerColor || '#6366F1', 60);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, y, 12, 0, Math.PI * 2);
            ctx.stroke();
            break;
        }
        break;

      case 'anti-air':
        ctx.fillStyle = towerColor || '#3B82F6';
        ctx.save();
        ctx.translate(x, y);
        let aaAngle = 0;
        if (projectile.target) {
          const dx = projectile.target.x - projectile.position.x;
          const dy = projectile.target.y - projectile.position.y;
          aaAngle = Math.atan2(dy, dx);
        }
        ctx.rotate(aaAngle);
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = adjustColorBrightness(towerColor || '#3B82F6', 30);
        ctx.beginPath();
        ctx.moveTo(0, -1.5);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;

      case 'sniper':
        ctx.fillStyle = towerColor || '#DC2626';

        ctx.save();
        ctx.translate(x, y);

        // 计算方向
        let sniperAngle = 0;
        if (projectile.target) {
          let targetX, targetY;
          if (projectile.target.position) {
            // 目标是怪物对象，使用实时位置
            targetX = projectile.target.position.x;
            targetY = projectile.target.position.y;
          } else {
            // 目标是固定位置
            targetX = projectile.target.x;
            targetY = projectile.target.y;
          }
          const dx = targetX - projectile.position.x;
          const dy = targetY - projectile.position.y;
          sniperAngle = Math.atan2(dy, dx);
        }

        ctx.rotate(sniperAngle);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(20, 0);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();

        // 尾焰
        ctx.fillStyle = adjustColorBrightness(towerColor || '#DC2626', 60);
        ctx.beginPath();
        ctx.moveTo(-10, -3);
        ctx.lineTo(0, 0);
        ctx.lineTo(-10, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;

      case 'pierce':
        ctx.fillStyle = towerColor || '#8B5CF6';

        ctx.save();
        ctx.translate(x, y);

        let angle = 0;
        if (projectile.direction) {
          angle = Math.atan2(projectile.direction.y, projectile.direction.x);
        }

        ctx.rotate(angle);

        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#8B5CF6', 30);
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        break;

      case 'rocket':
        ctx.fillStyle = towerColor || '#EF4444';

        ctx.save();
        ctx.translate(x, y);

        let rocketAngle = 0;
        if (projectile.target) {
          const dx = projectile.target.x - projectile.position.x;
          const dy = projectile.target.y - projectile.position.y;
          rocketAngle = Math.atan2(dy, dx);
        }

        ctx.rotate(rocketAngle);

        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#EF4444', 30);
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#EF4444', 60);
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.lineTo(0, 0);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#EF4444', 90);
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(0, 0);
        ctx.lineTo(-4, 2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        break;

      case 'electro':
        ctx.fillStyle = towerColor || '#F59E0B';

        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#F59E0B', 30);
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = towerColor || '#F59E0B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = adjustColorBrightness(towerColor || '#F59E0B', 30);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'howitzer':
        ctx.fillStyle = towerColor || '#FFD700';

        ctx.save();
        ctx.translate(x, y);

        let howitzerAngle = 0;
        if (projectile.target) {
          const dx = projectile.target.x - projectile.position.x;
          const dy = projectile.target.y - projectile.position.y;
          howitzerAngle = Math.atan2(dy, dx);
        }

        ctx.rotate(howitzerAngle);

        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(16, 0);
        ctx.lineTo(0, 8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#FFD700', 30);
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#FFD700', 60);
        ctx.beginPath();
        ctx.moveTo(-10, -6);
        ctx.lineTo(0, 0);
        ctx.lineTo(-10, 6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = adjustColorBrightness(towerColor || '#FFD700', 90);
        ctx.beginPath();
        ctx.moveTo(-6, -3);
        ctx.lineTo(0, 0);
        ctx.lineTo(-6, 3);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        break;
    }
  });
}

// 绘制爆炸效果
function renderExplosions() {
  gameData.explosions.forEach(explosion => {
    const alpha = 1 - explosion.time * 2; // 0.5秒内从1到0

    ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
    ctx.beginPath();
    ctx.arc(explosion.x, explosion.y, explosion.radius * explosion.time * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(239, 68, 68, ${alpha * 0.7})`;
    ctx.beginPath();
    ctx.arc(explosion.x, explosion.y, explosion.radius * explosion.time * 1.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

// 绘制特效
function renderEffects() {
  const currentSkin = gameData.towerSkins.availableSkins[gameData.towerSkins.currentSkin];
  const skinColors = currentSkin.colors;

  // 高倍速优先画最新的命中反馈，所有效果仍由战斗循环正常更新。
  let hitBudget = gameData.gameSpeed >= 8 ? 64 : 192;
  for (let i = gameData.effects.length - 1; i >= 0; i--) {
    const effect = gameData.effects[i];
    if ((effect.type === 'hit' || effect.type.endsWith('_hit') ||
         effect.type === 'crit_shockwave' || effect.type === 'death_flash' ||
         effect.type === 'death_explosion' || effect.type === 'burn') && --hitBudget < 0) continue;
    const alpha = 1 - effect.time; // 1秒内从1到0

    switch (effect.type) {
      case 'laser': {
        let laserColor, glowColor;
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

        const endX = effect.x + Math.cos(effect.angle) * effect.length;
        const endY = effect.y + Math.sin(effect.angle) * effect.length;

        ctx.save();

        // 外层光晕（最宽，最透明）
        ctx.strokeStyle = `rgba(${glowColor}, ${laserAlpha * 0.2})`;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // 中层光晕
        ctx.strokeStyle = `rgba(${glowColor}, ${laserAlpha * 0.4})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // 内层光晕
        ctx.strokeStyle = `rgba(${glowColor}, ${laserAlpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // 核心激光（最亮，最细）
        ctx.strokeStyle = `rgba(${laserColor}, ${laserAlpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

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

      case 'earthquake': {
        const quakeAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const quakeX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const quakeY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const quakeRadius = effect.size * gameData.cellSize;

        ctx.strokeStyle = `rgba(194, 178, 128, ${quakeAlpha * 0.6})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(quakeX, quakeY, quakeRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(194, 178, 128, ${quakeAlpha * 0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(quakeX, quakeY, quakeRadius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'earthquake_wave': {
        const waveAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const progress = 1 - (effect.lifetime / effect.maxLifetime);
        const currentX = gameData.gridOffset.x + (effect.x + (effect.targetX - effect.x) * progress) * gameData.cellSize + gameData.cellSize / 2;
        const currentY = gameData.gridOffset.y + (effect.y + (effect.targetY - effect.y) * progress) * gameData.cellSize + gameData.cellSize / 2;
        const waveRadius = (1 + effect.wave) * 15 * progress;

        ctx.strokeStyle = `rgba(194, 178, 128, ${waveAlpha * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(currentX, currentY, waveRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(139, 92, 246, ${waveAlpha * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(currentX, currentY, waveRadius * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'meteor': {
        const meteorAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const meteorX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const meteorY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const meteorRadius = effect.size * gameData.cellSize;

        ctx.fillStyle = `rgba(245, 158, 11, ${meteorAlpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(meteorX, meteorY, meteorRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(239, 68, 68, ${meteorAlpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(meteorX, meteorY, meteorRadius * 0.7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'wind': {
        const windAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const windX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const windY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const windRadius = effect.distance * gameData.cellSize;

        ctx.strokeStyle = `rgba(6, 182, 212, ${windAlpha * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(windX, windY, windRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(6, 182, 212, ${windAlpha * 0.3})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(windX, windY, windRadius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'force': {
        const forceAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const forceX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const forceY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const forceRadius = effect.size * gameData.cellSize;

        ctx.fillStyle = `rgba(239, 68, 68, ${forceAlpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(forceX, forceY, forceRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(239, 68, 68, ${forceAlpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(forceX, forceY, forceRadius * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'water': {
        const waterAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const waterX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const waterY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const waterRadius = effect.distance * gameData.cellSize;

        ctx.fillStyle = `rgba(59, 130, 246, ${waterAlpha * 0.4})`;
        ctx.beginPath();
        ctx.arc(waterX, waterY, waterRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(59, 130, 246, ${waterAlpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(waterX, waterY, waterRadius * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ice': {
        const iceAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const iceX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const iceY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const iceRadius = effect.size * gameData.cellSize;

        ctx.fillStyle = `rgba(96, 165, 250, ${iceAlpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(iceX, iceY, iceRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(96, 165, 250, ${iceAlpha * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(iceX, iceY, iceRadius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ice_area': {
        const iceAreaAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const iceAreaX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const iceAreaY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const iceAreaRadius = effect.size * gameData.cellSize;

        ctx.fillStyle = `rgba(96, 165, 250, ${iceAreaAlpha * 0.3})`;
        ctx.beginPath();
        ctx.arc(iceAreaX, iceAreaY, iceAreaRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(96, 165, 250, ${iceAreaAlpha * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(iceAreaX, iceAreaY, iceAreaRadius * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'frozen_monster': {
        const frozenAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        if (gameData.monsters[effect.monsterIndex]) {
          const monster = gameData.monsters[effect.monsterIndex];
          const frozenX = gameData.gridOffset.x + monster.position.x * gameData.cellSize + gameData.cellSize / 2;
          const frozenY = gameData.gridOffset.y + monster.position.y * gameData.cellSize + gameData.cellSize / 2;

          ctx.fillStyle = `rgba(96, 165, 250, ${frozenAlpha * 0.4})`;
          ctx.beginPath();
          ctx.arc(frozenX, frozenY, gameData.cellSize * 0.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(96, 165, 250, ${frozenAlpha * 0.6})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(frozenX, frozenY, gameData.cellSize * 0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }

      case 'light_beam': {
        const beamAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const beamX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const beamY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const beamHeight = (1 - effect.lifetime / effect.maxLifetime) * gameData.cellSize * 3;

        ctx.fillStyle = `rgba(168, 85, 247, ${beamAlpha * 0.6})`;
        ctx.fillRect(beamX - 10, beamY - beamHeight, 20, beamHeight);

        ctx.strokeStyle = `rgba(168, 85, 247, ${beamAlpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(beamX, beamY - beamHeight);
        ctx.lineTo(beamX, beamY);
        ctx.stroke();

        ctx.fillStyle = `rgba(168, 85, 247, ${beamAlpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(beamX, beamY, 15, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'life': {
        const lifeAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const lifeX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const lifeY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const lifeRadius = effect.size * gameData.cellSize;

        ctx.fillStyle = `rgba(168, 85, 247, ${lifeAlpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(lifeX, lifeY, lifeRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(168, 85, 247, ${lifeAlpha * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lifeX, lifeY, lifeRadius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ultimate': {
        const ultimateAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const ultimateX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const ultimateY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const ultimateRadius = effect.size * gameData.cellSize;

        ctx.fillStyle = `rgba(220, 38, 38, ${ultimateAlpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(ultimateX, ultimateY, ultimateRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(220, 38, 38, ${ultimateAlpha * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ultimateX, ultimateY, ultimateRadius * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ultimate_wave': {
        const waveAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const waveX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const waveY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const waveTargetX = gameData.gridOffset.x + effect.targetX * gameData.cellSize + gameData.cellSize / 2;
        const waveTargetY = gameData.gridOffset.y + effect.targetY * gameData.cellSize + gameData.cellSize / 2;

        const gradient = ctx.createLinearGradient(waveX, waveY, waveTargetX, waveTargetY);
        gradient.addColorStop(0, `rgba(220, 38, 38, 0)`);
        gradient.addColorStop(0.3, `rgba(220, 38, 38, ${waveAlpha * 0.4})`);
        gradient.addColorStop(0.7, `rgba(220, 38, 38, ${waveAlpha * 0.6})`);
        gradient.addColorStop(1, `rgba(220, 38, 38, 0)`);

        ctx.fillStyle = gradient;
        ctx.fillRect(waveX, waveY - gameData.cellSize * 0.5, waveTargetX - waveX, gameData.cellSize);

        ctx.strokeStyle = `rgba(220, 38, 38, ${waveAlpha * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(waveX, waveY);
        ctx.lineTo(waveTargetX, waveTargetY);
        ctx.stroke();
        break;
      }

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

      case 'flame_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.4 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 200, 0, ${alpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.25 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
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

      case 'magnetic_hit':
        ctx.fillStyle = `rgba(${effect.color}, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.4 * (1 + effect.time * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${effect.color}, ${alpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.size * 0.5 * (1 + effect.time), 0, Math.PI * 2);
        ctx.stroke();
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
        const fieldAlpha = 1 - (effect.lifetime / effect.maxLifetime);
        const centerX = gameData.gridOffset.x + effect.x * gameData.cellSize + gameData.cellSize / 2;
        const centerY = gameData.gridOffset.y + effect.y * gameData.cellSize + gameData.cellSize / 2;
        const radius = effect.range * gameData.cellSize;

        // 最靠内的磁力线也在画布外时，跳过超大射程的整组圆弧。
        if (radius * 0.3 > Math.hypot(gameCanvas.width, gameCanvas.height) + 2) break;

        // 绘制磁力场圆圈
        ctx.strokeStyle = `rgba(139, 92, 246, ${fieldAlpha * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.stroke();

        // 绘制内部圆圈
        ctx.strokeStyle = `rgba(139, 92, 246, ${fieldAlpha * 0.3})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius * 0.6, 0, Math.PI * 2);
        ctx.stroke();

        // 绘制磁力线
        ctx.strokeStyle = `rgba(139, 92, 246, ${fieldAlpha * 0.2})`;
        ctx.lineWidth = 1;
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
          ctx.beginPath();
          ctx.moveTo(centerX + Math.cos(angle) * radius * 0.3, centerY + Math.sin(angle) * radius * 0.3);
          ctx.lineTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
          ctx.stroke();
        }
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
function renderFloatingTexts() {
  gameData.floatingTexts.forEach(text => {
    const alpha = 1 - text.time; // 1秒内从1到0

    ctx.fillStyle = `${text.color}${Math.floor(alpha * 255).toString(16).padStart(2, '0')}`;
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.text, text.x, text.y);
  });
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
    `${monsterInfo.name} ${monster.isElite ? '(精英)' : ''}`,
    `生命: ${Math.floor(monster.health)}/${monster.maxHealth} (${healthPercent}%)`,
    `速度: ${monsterInfo.speed}`,
    `核心伤害: ${monsterInfo.coreDamage}`,
    `奖励: ${monsterInfo.reward} 金币`
  ];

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
function renderParticles() {
  for (let i = gameData.particles.length - 1; i >= 0; i--) {
    const particle = gameData.particles[i];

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
  const cell = gameData.effectiveCellSize || gameData.cellSize;
  const x = gameData.gridOffset.x + (monster.position.x + 0.5) * cell;
  const y = gameData.gridOffset.y + (monster.position.y + 0.5) * cell;
  const boss = monster.type === gameData.waveSettings.bossMonster;
  const color = boss || monster.isElite ? '255, 215, 0' : getMonsterColorRGB(monster.type);
  createKillParticles(x, y, color, monster.isElite ? 20 : 10, boss);
}

// 创建击杀粒子效果
function createKillParticles(x, y, color, count = 10, isBoss = false) {
  let particleCount;
  switch (gameData.displaySettings.particleQuality) {
    case 'high':
      particleCount = count * 3;
      break;
    case 'medium':
      particleCount = count * 2;
      break;
    case 'low':
      particleCount = Math.ceil(count * 1);
      break;
    default:
      particleCount = count * 3;
  }

  const remaining = Math.max(0, particleLimit() - gameData.particles.length);
  if (isBoss) {
    // BOSS死亡效果 - 更华丽
    const bossExplosionCount = 5;
    for (let e = 0; e < bossExplosionCount; e++) {
      const delay = e * 0.1;
      setTimeout(() => {
        gameData.effects.push({
          type: 'death_explosion',
          x: x + (Math.random() - 0.5) * 60,
          y: y + (Math.random() - 0.5) * 60,
          size: 0,
          elite: true,
          maxSize: 120 + Math.random() * 40,
          color: color,
          time: 0,
          maxTime: 0.8
        });
      }, delay * 1000);
    }

    // 添加多次闪光效果
    for (let f = 0; f < 3; f++) {
      setTimeout(() => {
        gameData.effects.push({
          type: 'death_flash',
          x: x,
          y: y,
          size: 70 + f * 18,
          time: 0,
          maxTime: 0.3
        });
      }, f * 150);
    }

    // 添加环形冲击波
    for (let r = 0; r < 4; r++) {
      setTimeout(() => {
        gameData.effects.push({
          type: 'boss_shockwave',
          x: x,
          y: y,
          size: 0,
          maxSize: 200 + r * 50,
          color: r % 2 === 0 ? '255, 215, 0' : '255, 100, 0',
          time: 0,
          maxTime: 1.0
        });
      }, r * 200);
    }

    // 更多粒子
    const bossParticleCount = Math.min(particleCount * 4, remaining);
    for (let i = 0; i < bossParticleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5;
      const size = 5 + Math.random() * 8;
      gameData.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: size,
        color: Math.random() > 0.5 ? '255, 215, 0' : '255, 100, 0',
        life: 1.5,
        maxLife: 1.5,
        decay: 0.01 + Math.random() * 0.01
      });
    }

    // 添加金色星星粒子
    const starCount = Math.min(30, remaining - bossParticleCount);
    for (let i = 0; i < starCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 4;
      gameData.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4,
        color: '255, 215, 0',
        life: 2,
        maxLife: 2,
        decay: 0.008 + Math.random() * 0.005
      });
    }
  } else {
    // 普通怪物死亡效果
    gameData.effects.push({
      type: 'death_explosion',
      x: x,
      y: y,
      size: 0,
      maxSize: count >= 20 ? 64 : 42,
      elite: count >= 20,
      color: color,
      time: 0,
      maxTime: 0.5
    });

    gameData.effects.push({
      type: 'death_flash',
      x: x,
      y: y,
      size: count >= 20 ? 32 : 20,
      time: 0,
      maxTime: 0.2
    });

    particleCount = Math.min(particleCount, remaining);
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3;
      gameData.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1 + Math.random() * 2,
        color: color,
        life: 1,
        maxLife: 1,
        decay: 0.015 + Math.random() * 0.015
      });
    }
  }
}

// 绘制选中的格子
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
  const isBlocked = gameData.blockedCells.has(`${gameData.selectedCell.x},${gameData.selectedCell.y}`);
  const isOnPath = gameData.path.some(point => point.x === gameData.selectedCell.x && point.y === gameData.selectedCell.y);

  if (isBlocked || isOnPath) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
  } else if (gameData.selectedTower && typeof gameData.selectedTower === 'string') {
    // 检查金钱是否足够
    const towerData = gameData.towerTypes.find(t => t.id === gameData.selectedTower);
    if (towerData && gameData.money >= towerData.price) {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';

      ctx.save();
      ctx.globalAlpha = .7;
      const size = gameData.cellSize;
      unitArt.drawTower(ctx,towerData.id,x+size/2,y+size/2,size,0);
      ctx.restore();

      // 绘制射程范围
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(x + gameData.cellSize / 2, y + gameData.cellSize / 2, towerData.range * gameData.cellSize, 0, Math.PI * 2);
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
