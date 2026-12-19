// 每个设备、版本各自保留一个未结束的战局。
const sessionKey = 'td.session.v1.' + document.documentElement.dataset.device + '.' + document.documentElement.dataset.edition;
const alertRanges = {ground: 6, air: 5, airEnabled:true};
const routeLengths = new WeakMap();
let lastSaved = 0, pauseStarted = 0, noticeTimeout;

function remainingDistance(m) {
  const route = monsterRoute(m);
  if (m.isFlying) {
    const goal = route.at(-1);
    return Math.hypot(goal.x-m.position.x,goal.y-m.position.y);
  }
  let rest = routeLengths.get(route);
  if (!rest) {
    rest = new Float64Array(route.length);
    for (let i=route.length-2; i>=0; i--) {
      rest[i] = rest[i+1] + Math.hypot(route[i+1].x-route[i].x,route[i+1].y-route[i].y);
    }
    routeLengths.set(route,rest);
  }
  return Math.max(0,rest[m.pathIndex] - (m.progress || 0));
}

function normalSpeed() {
  forcedSpeedUntil=0;
  gameData.gameSpeed = 1;
  speedBtn.textContent = '1×';
  document.getElementById('speed-slider').value = 1;
}

let forcedSpeedUntil=0;
function coreThreat() {
  if (!alertRanges.ground && !alertRanges.airEnabled) return;
  return gameData.monsters.find(m=>{
    const range=m.isFlying ? (alertRanges.airEnabled ? alertRanges.air : 0) : alertRanges.ground;
    return range && m.health>0 && remainingDistance(m)<=range;
  });
}
function checkCoreAlert() {
  if (gameData.gameSpeed<=1 || performance.now()<forcedSpeedUntil) return;
  const m=coreThreat();
  if (!m) return;
  normalSpeed();
  sessionNotice((m.isFlying ? '无人机' : '地面怪')+'接近核心 · 已降至 1 倍速');
}

function bindSpeedSlider(slider) {
  const setSpeed=value=>{
    gameData.gameSpeed=value;
    slider.value=value;
    speedBtn.textContent=value+'×';
  };
  let pending=0;
  slider.addEventListener('input',()=>{
    const speed=Math.min(maxGameSpeed,slider.valueAsNumber);
    pending=0;
    if (!isMobileVersion && speed>1 && performance.now()>=forcedSpeedUntil && coreThreat()) {
      pending=speed;
      gameData.gameSpeed=1;
      speedBtn.textContent='1×';
    } else setSpeed(speed);
  });
  // 松手再询问，拖动经过多个刻度只弹一次。
  slider.addEventListener('change',()=>{
    if (!pending) return;
    const requested=pending;
    pending=0;
    normalSpeed();
    if (!coreThreat()) return setSpeed(requested);
    const confirmed=window.confirm('核心预警中，是否强制加速至 '+requested+' 倍？\n确认后 3 秒内可自由调速，危险未解除将恢复 1 倍。');
    gameData.lastTime=0;
    if (confirmed) {
      forcedSpeedUntil=performance.now()+3000;
      setSpeed(requested);
      sessionNotice('强制加速 · 3 秒后重新检查预警');
    }
  });
}

function advanceActions(ms) {
  const actions = gameData.pendingActions;
  if (!actions?.length) return;
  gameData.pendingActions = actions.filter(action => {
    action.delay -= ms;
    if (action.delay > 0) return true;
    const {tower,monster,damage} = action;
    if (tower?.type==='rocket' && gameData.towers.includes(tower)) {
      const target = findTarget(tower) || findTarget(tower,Infinity);
      if (target) createRocketProjectile(tower,target);
    } else if (monster && monster.health > 0 && gameData.monsters.includes(monster)) {
      damageMonster(monster,damage,true);
      if (!isMobileVersion && monster.health<=0) monster.playerKill=true;
      createLightBeamEffect(monster.position.x,monster.position.y);
    }
    return false;
  });
}

function sessionNotice(message) {
  const el = document.getElementById('session-notice');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(()=>el.hidden=true,2400);
}

// 保留共享引用，例如子弹目标、穿刺命中集合、当前 Boss 与多条路线。
function encodeSession(root) {
  const ids = new Map(), nodes = [];
  // 大批怪物共享字段名和大量相同初始值，按字段顺序只保存与模板不同的项。
  const compact=root.state?.monsters?.length>=400 || root.state?.totalMonstersInWave>=1000;
  const layouts=[],shapes=new Map();
  function pack(obj) {
    const keys=Object.keys(obj).filter(k=>obj[k]!==undefined);
    const signature=keys.join('\u0000');
    let layout=shapes.get(signature);
    if(layout===undefined){
      layout=layouts.length;
      shapes.set(signature,layout);
      const sample=keys.map(k=>typeof obj[k]==='object'?null:obj[k]);
      layouts.push([keys,sample]);
    }
    const sample=layouts[layout][1],row=[layout];
    for(let i=0;i<keys.length;i++) {
      const value=obj[keys[i]];
      if(value!==sample[i])row.push(i,ref(value));
    }
    return ['row',row];
  }
  function ref(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (ids.has(obj)) return [ids.get(obj)];
    const index = nodes.length;
    ids.set(obj,index);
    nodes.push(null);
    nodes[index] = obj instanceof Set ? ['set',Array.from(obj,ref)] :
      Array.isArray(obj) ? ['list',obj.map(ref)] :
      compact && Object.hasOwn(obj,'spawnWave') && Object.hasOwn(obj,'health') ? pack(obj) :
      ['object',Object.entries(obj).filter(([,v])=>v !== undefined).map(([k,v])=>[k,ref(v)])];
    return [index];
  }
  ref(root);
  return JSON.stringify(compact?{layouts,nodes}:nodes);
}

function decodeSession(text) {
  const data=JSON.parse(text);
  const nodes=Array.isArray(data)?data:data.nodes;
  const layouts=data.layouts;
  const values = nodes.map(([kind])=>kind==='list'?[]:kind==='set'?new Set():{});
  const read = v=>Array.isArray(v)?values[v[0]]:v;
  nodes.forEach(([kind,data],i)=>{
    const value = values[i];
    if (kind==='set') for (const v of data) value.add(read(v));
    else if (kind==='list') for (const v of data) value.push(read(v));
    else if(kind==='row'){
      const [keys,sample]=layouts[data[0]];
      let cursor=1;
      for(let n=0;n<keys.length;n++){
        let entry=sample[n];
        if(data[cursor]===n){entry=data[cursor+1];cursor+=2}
        if(keys[n]!=='__proto__')value[keys[n]]=read(entry);
      }
    } else for (const [k,v] of data) if (k !== '__proto__') value[k] = read(v);
  });
  return values[0];
}

const savedFields = ('selectedMap difficulty currentWave waveStartTime money coreHealth coreShield isWaveActive currentBoss '+
  'currentGameKills currentGameDamageTaken gameStats endlessMode waveSettings monstersSpawned totalMonstersInWave '+
  'killStreak killStreakReward killStreakTimer pendingWaveGold repairHistory repairUsed repairTime '+
  'towers monsters projectiles effects explosions pendingActions skillClock forceMultiplier forceUntil '+
  'skillPoints regenLevel skills skillCooldowns playerSkills playerSkillCooldowns towerTypes monsterTypes '+
  'isHowitzerTargeting selectedHowitzer isSkySkillActive skySkillSelections isWindSkillActive isEarthSkillActive isIceSkillActive').split(' ');

if (!isMobileVersion) savedFields.push('desktopRules','rogue','gifts','vouchers');
function showResume(wave) {
  const button = document.getElementById('resume-game');
  button.classList.toggle('hidden', !wave);
  document.getElementById('save-warning').hidden = !wave;
  button.textContent = '继续游戏 · 第 '+wave+' 波';
}

function saveSession(manual=false) {
  const g = gameData;
  if (g.gameState !== 'game' || g.isGameOver || g.isVictory || g.coreHealth <= 0) return;
  saveAchievements();
  lastSaved = performance.now();
  try {
    const state = Object.fromEntries(savedFields.map(k=>[k,g[k]]));
    const now = pauseStarted || Date.now();
    const data = encodeSession({state,map:mapConfigs[g.selectedMap],nextLane,now,
      normal:[...spawnTimers.values()],endless:[...endlessQueues]});
    localStorage.setItem(sessionKey,data);
    showResume(g.currentWave);
    if (manual) sessionNotice('已保存 · 第 '+g.currentWave+' 波');
  } catch {
    sessionNotice('存档失败，请检查浏览器存储权限和剩余空间');
  }
}

function autoSaveSession() {
  if (!gameData.isPaused && performance.now()-lastSaved >= 10000) saveSession();
}

function clearSession() {
  try { localStorage.removeItem(sessionKey); } catch {}
  showResume(0);
  pauseStarted = 0;
}

function resumeSession() {
  try {
    const save = decodeSession(localStorage.getItem(sessionKey));
    const {state,map,normal,endless,now} = save;
    if (!state.currentWave || !map.routes?.length || !Object.hasOwn(mapConfigs,state.selectedMap) && state.selectedMap !== 'random') throw Error();
    // 旧存档保留等级和冷却，但图鉴和建筑说明使用当前版本。
    for (const key of ['skills','playerSkills','towerTypes','monsterTypes']) {
      for(const fresh of gameData[key]) {
        if(!state[key].some(item=>item.id===fresh.id))state[key].push({...fresh,level:fresh.level?1:undefined,auto:false});
      }
      for (const saved of state[key]) {
        const fresh = gameData[key].find(item=>item.id===saved.id);
        if (!fresh) continue;
        if (key==='playerSkills' && (state.skillPoints==null || saved.id==='ultimate')) saved.cost=fresh.cost;
        if (fresh.description) saved.description=fresh.description;
        if (fresh.special) saved.special=fresh.special;
        if (saved.id==='electro') saved.name=fresh.name;
      }
    }
    for (const tower of state.towers) {
      tower.special = state.towerTypes.find(item=>item.id===tower.type)?.special || tower.special;
    }
    if (!isMobileVersion) {
      state.gifts??=[];state.vouchers??=[];
      state.playerSkillCooldowns={};
      for (const skill of state.playerSkills) skill.level=Math.min(playerLevelCap,skill.level);
      if (!state.desktopRules) {
        // 把旧等级按升级进度折算，保留损伤比例和正在生效的技能。
        for (const t of state.towers) {
          const base=t.baseStats || state.towerTypes.find(b=>b.id===t.type);
          const ratio=t.health/t.maxHealth;
          t.level=Math.min(50,1+Math.round((t.level-1)*49/59));
          const stats=levelStats(base,t.level);
          for (const key of ['damage','range','fireRate']) {
            const original='original'+key[0].toUpperCase()+key.slice(1);
            const buff=t[original] ? t[key]/t[original] : 1;
            if (t[original]!==undefined) t[original]=stats[key];
            t[key]=stats[key]*buff;
          }
          t.maxHealth=stats.maxHealth;
          t.health=Math.ceil(stats.maxHealth*ratio);
        }
        state.desktopRules=1;
      }
    }
    state.skillPoints ??= skillCapacity;
    state.regenLevel ??= 0;
    for (const monster of state.monsters) {
      if (monster.type==='boss') monster.coreDamage=BOSS_CORE_DAMAGE;
    }
    state.monsterTypes.find(m=>m.id==='boss').coreDamage=BOSS_CORE_DAMAGE;
    state.coreShield = Math.min(CORE_SHIELD_CAP,state.coreShield || 0);
    // 老存档不补记此前的完美波次。
    if(!state.gameStats.progress)state.gameStats.progress={income:0,kills:{},damaged:{},lost:0,cleared:state.currentWave};
    resetWaveQueues();
    for (const key of savedFields) gameData[key] = state[key];
    mapConfigs[state.selectedMap] = map;
    nextLane = save.nextLane;
    for (const batch of endless) endlessQueues.add(batch);
    Object.assign(gameData,{isGameOver:false,isVictory:false,isPaused:true,lastTime:0,
      selectedTower:null,selectedTowerForInfo:null,selectedCell:null,hoverTower:null,hoverMonster:null,
      particles:[],floatingTexts:[],shieldMonsters:state.monsters.filter(m=>m.type==='shield'),
      waveStartTime:Date.now()-(now-state.waveStartTime)});
    gameData.gameStats.startTime += Date.now()-now;
    changeGameState('game');
    generatePath();
    updateSpatialGrid();
    generateTowerSelection();
    generateSkillSelection();
    renderSkillSelection();
    updateGameInfo();
    updateBossHealthBar();
    updateWaveStatus();
    normalSpeed();
    const mode = document.getElementById('endless-mode-toggle');
    mode.classList.toggle('active',gameData.waveSettings.endlessMode);
    mode.classList.toggle('inactive',!gameData.waveSettings.endlessMode);
    mode.textContent = gameData.waveSettings.endlessMode ? '已启用':'已禁用';
    pauseBtn.textContent = '继续';
    syncPauseTools();
    if(!isMobileVersion){
      const toggle=document.getElementById('rogue-toggle');
      toggle.setAttribute('aria-pressed',String(!!gameData.rogue));
      toggle.textContent=gameData.rogue?'已启用':'已禁用';
      showContracts();
    }
    for (const batch of normal) scheduleBatch(batch);
    lastSaved = performance.now();
  } catch (err) {
    console.warn('存档读取失败',err);
    sessionNotice('存档无法读取，请开始新游戏');
  }
}

function selectingTarget() {
  const g=gameData;
  return g.isHowitzerTargeting || g.isSkySkillActive || g.isWindSkillActive || g.isEarthSkillActive || g.isIceSkillActive;
}
function updatePauseVisibility() {
  document.getElementById('pause-tools').hidden = !gameData.isPaused || selectingTarget();
}
function syncPauseTools() {
  updatePauseVisibility();
  if (gameData.isPaused) pauseStarted = Date.now();
  else if (pauseStarted) {
    gameData.waveStartTime += Date.now()-pauseStarted;
    gameData.gameStats.startTime += Date.now()-pauseStarted;
    pauseStarted = 0;
  }
}

function initSession() {
  const labels = ['难度','波数','金币','场上怪物','核心生命','击杀','FPS'];
  document.querySelectorAll('.game-info .info-item').forEach((el,i)=>el.dataset.label=labels[i]);
  fpsDisplay.textContent = '—';
  speedBtn.title = '点击恢复 1 倍速';
  document.body.insertAdjacentHTML('beforeend',
    '<div id="session-notice" role="status" hidden></div>'+
    '<div id="pause-tools" hidden><strong>战斗暂停</strong><button id="save-game">保存进度</button>'+
    '<details><summary>核心预警</summary><div id="pause-alert"></div></details></div>');
  try {
    const saved = localStorage.getItem(sessionKey);
    if (saved) showResume(decodeSession(saved).state.currentWave);
    const prefs = JSON.parse(localStorage.getItem(sessionKey+'.alert'));
    alertRanges.airEnabled = prefs?.airEnabled !== false;
    for (const k of ['ground','air']) if (Number.isInteger(prefs?.[k]) && prefs[k]>=0 && prefs[k]<=999) alertRanges[k]=prefs[k];
  } catch {}
  for (const id of ['alert-settings','pause-alert']) {
    const panel = document.getElementById(id);
    for (const k of ['ground','air']) {
      if (k === 'air') {
        const toggle = document.createElement('label');
        toggle.className = 'alert-row';
        toggle.innerHTML = '无人机预警<input type="checkbox" data-air-toggle>';
        const input = toggle.querySelector('input');
        input.checked = alertRanges.airEnabled;
        input.onchange = ()=>{
          alertRanges.airEnabled = input.checked;
          document.querySelectorAll('[data-air-toggle]').forEach(el=>el.checked=input.checked);
          document.querySelectorAll('[data-alert="air"]').forEach(el=>el.parentElement.hidden=!input.checked);
          try { localStorage.setItem(sessionKey+'.alert',JSON.stringify(alertRanges)); } catch {}
        };
        panel.append(toggle);
      }
      const row = document.createElement('label');
      row.hidden = k === 'air' && !alertRanges.airEnabled;
      row.className = 'alert-row';
      row.innerHTML = (k==='ground'?'地面怪 · 剩余路径':'无人机 · 直飞距离')+
        '<input type="number" min="0" max="999" step="1" data-alert="'+k+'" value="'+alertRanges[k]+'"> 格';
      row.querySelector('input').onchange = e=>{
        const n = e.target.valueAsNumber;
        if (Number.isFinite(n)) alertRanges[k] = Math.max(0,Math.min(999,Math.round(n)));
        document.querySelectorAll('[data-alert="'+k+'"]').forEach(el=>el.value=alertRanges[k]);
        try { localStorage.setItem(sessionKey+'.alert',JSON.stringify(alertRanges)); } catch {}
      };
      panel.append(row);
    }
    panel.insertAdjacentHTML('beforeend','<small>进入范围自动降至 1 倍速，填 0 关闭该项。</small>');
  }
  document.getElementById('save-game').onclick = ()=>saveSession(true);
  document.getElementById('resume-game').onclick = resumeSession;
  window.addEventListener('pagehide',()=>saveSession());
  document.addEventListener('visibilitychange',()=>{if (document.hidden) saveSession();});
}
