// 每个设备、版本各自保留三个独立战局。
const sessionKey = 'td.session.v1.' + document.documentElement.dataset.device + '.' + document.documentElement.dataset.edition;
const alertRanges = {ground: 6, air: 5, airEnabled:true};
let intelFilter='all';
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
function arrivalSeconds(m,distance=remainingDistance(m)) {
  const speed=Math.max(.1,m.speed||0)*invasion.pace(m);
  const wait=Math.max(0,(m.waitUntil||0)-gameData.skillClock)/1000;
  return distance/(speed*.15)+wait+(m.isFrozen?m.frozenDuration||0:0)+(m.isStunned?m.stunDuration||0:0);
}

function displaySpeed(value,requested=value) {
  gameData.gameSpeed=value;
  speedBtn.textContent=value+'×';
  const slider=document.getElementById('speed-slider');
  slider.value=requested;
  slider.style.setProperty('--fill',((requested-Number(slider.min))/(Number(slider.max)-Number(slider.min))*100)+'%');
  slider.setAttribute('aria-valuetext',requested===value?value+' 倍速':'核心预警中，当前 1 倍速，松开确认 '+requested+' 倍速');
}
function normalSpeed() {
  forcedSpeedUntil=0;
  displaySpeed(1);
}

let forcedSpeedUntil=0;
let alertMarker=null;
function coreThreat(urgent=false) {
  const air=alertRanges.airEnabled?alertRanges.air:0,ground=alertRanges.ground;
  if(!ground&&!air)return;
  let first,soonest=Infinity;
  for(const m of gameData.monsters){
    const range=m.isFlying?air:ground;
    if(!range||m.health<=0)continue;
    const distance=remainingDistance(m);
    if(!(distance<=range))continue;
    if(!urgent)return m;
    // 只在降速时选择预计最先抵达的敌人。拖动倍速条只需判断有无威胁。
    const eta=arrivalSeconds(m,distance);
    if(eta<soonest){first=m;soonest=eta}
  }
  return first;
}
function threatLabel(m){
  const end=monsterRoute(m).at(-1),cores=mapCores();
  const index=cores.findIndex(c=>c.x===end.x&&c.y===end.y);
  const target=cores.length>1&&index>=0?(index+1)+' 号核心':'核心';
  const name=m.type==='boss'?'首领':m.type==='escort'?'护航舰':m.isFlying?'无人机':gameData.monsterTypes.find(t=>t.id===m.type)?.name||'地面怪';
  return name+'距'+target+' '+Number(remainingDistance(m).toFixed(1))+' 格';
}
function checkCoreAlert() {
  if (gameData.gameSpeed<=1 || performance.now()<forcedSpeedUntil) return;
  const m=coreThreat(true);
  if (!m) return;
  normalSpeed();
  soundManager.playSound('alertSound');
  alertMarker={monster:m,end:monsterRoute(m).at(-1),until:performance.now()+2400};
  sessionNotice(threatLabel(m)+' · 已降至 1 倍');
}

function bindSpeedSlider(slider) {
  let pending=0;
  slider.addEventListener('input',()=>{
    const speed=Math.min(maxGameSpeed,slider.valueAsNumber);
    pending=0;
    if (speed>1 && performance.now()>=forcedSpeedUntil && coreThreat()) {
      pending=speed;
      displaySpeed(1,speed);
    } else displaySpeed(speed);
  });
  // 松手再询问，拖动经过多个刻度只弹一次。
  slider.addEventListener('change',()=>{
    if (!pending) return;
    const requested=pending;
    pending=0;
    normalSpeed();
    const threat=coreThreat(true);
    if(!threat)return displaySpeed(requested);
    showGameConfirm({title:'核心预警加速',message:threatLabel(threat)+'。',detail:'是否强制加速至 '+requested+' 倍？确认后 3 秒内可自由调速。危险未解除时，游戏会恢复 1 倍速。',accept:'强制加速',cancel:'保持 1 倍速',accent:'danger'}).then(confirmed=>{
      gameData.lastTime=0;
      if (!confirmed) return;
      forcedSpeedUntil=performance.now()+3000;
      displaySpeed(requested);
      sessionNotice('强制加速 · 3 秒后重新检查预警');
    });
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
      if (monster.health<=0) monster.playerKill=true;
      createLightBeamEffect(monster.position.x,monster.position.y);
    }
    return false;
  });
}

function sessionNotice(message,kind='') {
  const el = document.getElementById('session-notice');
  if(!el)return;
  el.dataset.kind=kind;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(()=>el.hidden=true,2400);
}

// 保留共享引用，例如子弹目标、穿刺命中集合、当前 Boss 与多条路线。
function encodeSession(root,preview) {
  const ids = new Map(), nodes = [];
  // 大批怪物共享字段名和大量相同初始值，按字段顺序只保存与模板不同的项。
  const compact=root.state?.monsters?.length>=96 || root.state?.totalMonstersInWave>=192;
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
    // 坐标仍占用独立编号，子弹和怪物共享的位置引用不会断开。
    nodes[index] = compact && typeof obj.x==='number' && typeof obj.y==='number' &&
      Object.keys(obj).length===2 ? ['xy',[obj.x,obj.y]] :
      obj instanceof Set ? ['set',Array.from(obj,ref)] :
      Array.isArray(obj) ? ['list',obj.map(ref)] :
      compact && Object.hasOwn(obj,'spawnWave') && Object.hasOwn(obj,'health') ? pack(obj) :
      ['object',Object.entries(obj).filter(([,v])=>v !== undefined).map(([k,v])=>[k,ref(v)])];
    return [index];
  }
  ref(root);
  // 摘要和战局写入同一个键，旧版仍可直接读取 layouts 与 nodes。
  return JSON.stringify(compact?{preview,layouts,nodes}:nodes);
}

// 大型战局中数字、逗号和方括号占据绝大多数空间。每三个常用字符
// 合为一个私用区码元，保留浏览器同步写入能力，普通存档仍使用原 JSON。
const packedAlphabet='0123456789.,[]-:';
function packLargeSave(text){
  if(text.length<500000)return text;
  const digits=new Int8Array(128).fill(-1);
  for(let i=0;i<16;i++)digits[packedAlphabet.charCodeAt(i)]=i;
  const chunks=['~1'],buffer=new Uint16Array(8192);
  let count=0;
  function append(code){
    buffer[count++]=code;
    if(count===buffer.length){chunks.push(String.fromCharCode(...buffer));count=0}
  }
  for(let i=0;i<text.length;i++){
    const code=text.charCodeAt(i),a=digits[code];
    if(a>=0 && digits[text.charCodeAt(i+1)]>=0 && digits[text.charCodeAt(i+2)]>=0){
      append(0xe000+(a<<8)+(digits[text.charCodeAt(i+1)]<<4)+digits[text.charCodeAt(i+2)]);
      i+=2;
    }else{
      if(code>=0xe000 && code<=0xf000)append(0xf000);
      append(code);
    }
  }
  chunks.push(String.fromCharCode(...buffer.subarray(0,count)));
  return chunks.join('');
}
function unpackLargeSave(text){
  if(!text.startsWith('~1'))return text;
  const buffer=new Uint16Array(8192),chunks=[];
  let count=0;
  for(let i=2;i<text.length;i++){
    const code=text.charCodeAt(i);
    if(code>=0xe000 && code<0xf000){
      for(let shift=8;shift>=0;shift-=4)buffer[count++]=packedAlphabet.charCodeAt((code>>shift)&15);
    }else buffer[count++]=code===0xf000?text.charCodeAt(++i):code;
    if(count>=8190){chunks.push(String.fromCharCode(...buffer.subarray(0,count)));count=0}
  }
  chunks.push(String.fromCharCode(...buffer.subarray(0,count)));
  return chunks.join('');
}

function decodeSession(text) {
  const data=JSON.parse(unpackLargeSave(text));
  const nodes=Array.isArray(data)?data:data.nodes;
  const layouts=data.layouts;
  const values = nodes.map(([kind])=>kind==='list'?[]:kind==='set'?new Set():{});
  const read = v=>Array.isArray(v)?values[v[0]]:v;
  nodes.forEach(([kind,data],i)=>{
    const value = values[i];
    if (kind==='xy'){value.x=data[0];value.y=data[1]}
    else if (kind==='set') for (const v of data) value.add(read(v));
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

const savedFields = ('selectedMap difficulty challengeMode currentWave waveStartTime money coreHealth coreShield isWaveActive currentBoss '+
  'currentGameKills currentGameDamageTaken gameStats endlessMode waveSettings monstersSpawned totalMonstersInWave '+
  'killStreak killStreakReward killStreakTimer pendingWaveGold repairHistory repairUsed repairTime '+
  'towers monsters projectiles effects explosions pendingActions skillClock forceMultiplier forceUntil '+
  'skillPoints regenLevel skills skillCooldowns playerSkills playerSkillCooldowns towerTypes monsterTypes '+
  'isHowitzerTargeting selectedHowitzer selectedTargetCell isSkySkillActive skySkillSelections isWindSkillActive isEarthSkillActive isIceSkillActive').split(' ');

savedFields.push('operation','draft','desktopRules','rogue','gifts','vouchers');
// 1 号位沿用原键，升级前的存档无需迁移或复制。
const slotNumbers=[1,2,3];
const slotKey=n=>n===1?sessionKey:sessionKey+'.slot'+n;
const slots=new Map();
let activeSlot=1,storageAvailable=true;
function slotSummary({state,map,savedAt,now}) {
  if(!state.currentWave || !map.routes?.length || !state.waveSettings ||
    !Number.isFinite(state.coreHealth) || !Number.isFinite(state.money)) throw Error('存档不完整');
  const mode=[{easy:'简单',normal:'普通',hard:'困难',hell:'地狱'}[state.difficulty],
    state.operation?.testing?'调试局':'',state.operation?.mode&&state.operation.mode!=='classic'?command.name(state.operation.mode):'',state.operation?.sites?'设施':'',challengeRules[state.challengeMode]?.name,
    state.waveSettings.endlessMode?'无尽':'闯关',state.rogue?'肉鸽':'',state.draft?'征召':'',state.operation?.autoBattle?'自动战斗':''].filter(Boolean).join(' · ');
  return {wave:state.currentWave,map,mode,hp:state.coreHealth,gold:Math.floor(state.money),time:savedAt||now};
}
function slotPreview(s) {
  return [s.wave,s.map.name,s.mode,s.hp,s.gold,s.time];
}
function readSlotSummary(data) {
  // 仅展开大存档开头的几百字。继续游戏、导入时仍完整解码并校验战局。
  if(data.startsWith('{"preview"',data.startsWith('~1')?2:0)&&data.endsWith('}')){
    const head=unpackLargeSave(data.slice(0,2048));
    const end=head.indexOf(',"layouts":');
    if(end>0)try{
      const [wave,name,mode,hp,gold,time]=JSON.parse(head.slice('{"preview":'.length,end));
      if(Number.isSafeInteger(wave)&&wave>0&&typeof name==='string'&&typeof mode==='string'&&
        Number.isFinite(hp)&&Number.isFinite(gold)&&Number.isFinite(time))
        return {wave,map:{name},mode,hp,gold,time};
    }catch{} // 摘要异常时回退到完整战局，避免误判存档损坏。
  }
  return slotSummary(decodeSession(data));
}
function scanSlots() {
  for(const n of slotNumbers) {
    try {
      let data;
      try {data=localStorage.getItem(slotKey(n));storageAvailable=true}
      catch {storageAvailable=false;slots.clear();break}
      if(data===null)slots.delete(n);
      else slots.set(n,readSlotSummary(data));
    } catch {slots.set(n,{broken:true})}
  }
  refreshSlots();
}
function refreshSlots() {
  const button=document.getElementById('resume-game');
  button.classList.remove('hidden');
  button.toggleAttribute('data-empty',!slots.size);
  button.disabled=!storageAvailable;
  button.textContent=!storageAvailable?'存储不可用':(slots.size?'继续游戏':'存档管理')+' · '+slots.size+'/3';
  document.getElementById('save-game').textContent='保存到 '+activeSlot+' 号位';
  const warning=document.getElementById('save-warning');
  warning.hidden=false;
  warning.toggleAttribute('data-unavailable',!storageAvailable);
  warning.textContent=!storageAvailable?'浏览器不允许本地存储，本局无法保存。':slots.size?'选择难度后指定存档位，覆盖前会询问。':'首次开局自动保存到 1 号位，暂停时可另存。';
}
function startInSlot(difficulty) {
  if(storageAvailable && slots.size)openSlots('new',difficulty);
  else {activeSlot=1;startGame(difficulty)}
}
function openSlots(mode,difficulty) {
  const dialog=document.getElementById('slot-dialog');
  const list=dialog.querySelector('.slot-list');
  const note=dialog.querySelector('p');
  dialog.querySelector('h2').textContent={load:slots.size?'继续游戏':'存档管理',new:'选择新游戏存档位',save:'另存战局'}[mode];
  dialog.scrollTop=0;
  note.textContent={load:slots.size?'读取后将暂停在 1 倍速。进度保存在当前浏览器。':'暂无存档。第一次开局会自动保存到 1 号位。',new:'每个位置保留一场战局，优先选择空位。',save:'另存后自动保存到新位置，原位置保留当前进度。'}[mode];
  list.replaceChildren();
  for(const n of slotNumbers) {
    const s=slots.get(n);
    const current=mode==='save' && activeSlot===n;
    const item=document.createElement('section');
    item.dataset.slot=n;
    item.innerHTML='<b></b><div><strong></strong><small></small><small></small></div><aside></aside>';
    item.querySelector('b').textContent='0'+n;
    item.querySelector('strong').textContent=!s?'空存档位':s.broken?'无法读取的存档':s.map.name+' · 第 '+s.wave+' 波';
    const [info,time]=item.querySelectorAll('small');
    info.textContent=!s?(mode==='load'?'从主菜单开始新游戏':'可保存新战局'):s.broken?'可删除或选择覆盖':s.mode+' · 生命 '+Number(s.hp.toFixed(1))+' · '+s.gold+' 金币';
    if(s?.time)time.textContent=new Date(s.time).toLocaleString('zh-CN',{hour12:false});
    const confirmSlot=verb=>showGameConfirm({
      title:verb+' '+n+' 号位的存档？',message:item.querySelector('strong').textContent,
      detail:info.textContent+'。'+verb+'后无法恢复原进度。',accept:'确认'+verb,cancel:'保留存档',accent:'danger'
    });
    function action(type,label,click) {
      const btn=document.createElement('button');
      btn.dataset.action=type;
      btn.textContent=label;
      btn.onclick=click;
      item.querySelector('aside').append(btn);
    }
    if(mode==='load') {
      if(s && !s.broken) action('load','继续',()=>{dialog.close();resumeSession(n)});
      if(isTestVersion&&s && !s.broken)action('export','导出',()=>fieldExport(n));
      if(isTestVersion)action('import','导入',()=>fieldImport(n,dialog,note));
      if(s)action('delete','删除',async()=>{
        if(!await confirmSlot('删除')||!dialog.open||slots.get(n)!==s)return;
        try {localStorage.removeItem(slotKey(n));slots.delete(n);refreshSlots();openSlots(mode)}
        catch {note.textContent='删除失败，请检查浏览器存储权限。'}
      });
    } else if(current) {
      item.querySelector('aside').textContent='当前';
    } else action('write',s?'覆盖':mode==='save'?'另存':'开局',async()=>{
      if(s && (!await confirmSlot('覆盖')||!dialog.open||slots.get(n)!==s))return;
      if(mode==='save' && !saveSession(true,n)) {
        note.textContent='保存失败，请检查浏览器剩余空间。当前存档位未切换。';
        return;
      }
      dialog.close();
      if(mode==='new'){activeSlot=n;startGame(difficulty)}
    });
    list.append(item);
  }
  if(!dialog.open)dialog.showModal();
}

function sessionSnapshot() {
  const state=Object.fromEntries(savedFields.map(k=>[k,gameData[k]]));
  const savedAt=Date.now();
  return {state,savedAt,map:mapConfigs[state.selectedMap],nextLane,now:pauseStarted||savedAt,
    normal:[...normalQueues],endless:[...endlessQueues]};
}

function writeSession(slot,summary,data) {
  localStorage.setItem(slotKey(slot),data);
  slots.set(slot,summary);
}

// 手动保存、暂停、切换战局和结算优先，过期的异步结果不得覆盖新进度。
let pendingAutoSave=null,saveWorker=null,workerUnavailable=false;
function cancelAutoSave(){
  if(!pendingAutoSave)return;
  clearTimeout(pendingAutoSave.timer);
  pendingAutoSave=null;
  saveWorker?.terminate();
  saveWorker=null;
}

function workerFailed(){
  cancelAutoSave();
  workerUnavailable=true;
  // 下次检查用当前状态同步保存，避免在回调里写入旧快照。
  lastSaved=-Infinity;
}

function backgroundSave(){
  if(!saveWorker){
    // 单文件离线版共用同一份编码器。Worker 只处理浏览器复制出的快照。
    const source=[encodeSession.toString(),packLargeSave.toString(),
      'const packedAlphabet='+JSON.stringify(packedAlphabet)+';',
      'self.onmessage=e=>self.postMessage(packLargeSave(encodeSession(e.data.snapshot,e.data.preview)))'].join('\n');
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    try{saveWorker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  }
  const snapshot=sessionSnapshot(),slot=activeSlot,summary=slotSummary(snapshot);
  const job=pendingAutoSave={timer:setTimeout(workerFailed,8000)};
  saveWorker.onmessage=({data})=>{
    if(job!==pendingAutoSave)return;
    clearTimeout(job.timer);
    pendingAutoSave=null;
    if(activeSlot!==slot||frontier.practice||gameData.gameState!=='game'||
       gameData.isGameOver||gameData.isVictory||gameData.coreHealth<=0)return;
    try{writeSession(slot,summary,data)}
    catch{sessionNotice('存档失败，请检查浏览器存储权限和剩余空间')}
  };
  saveWorker.onerror=saveWorker.onmessageerror=e=>{
    e.preventDefault();
    if(job===pendingAutoSave)workerFailed();
  };
  saveWorker.postMessage({snapshot,preview:slotPreview(summary)});
  saveAchievements();
  lastSaved=performance.now();
}

function saveSession(manual=false,slot=activeSlot) {
  if(frontier.practice||campaign.planning)return false;
  const g = gameData;
  if (g.gameState !== 'game' || g.isGameOver || g.isVictory || g.coreHealth <= 0) return;
  cancelAutoSave();
  saveAchievements();
  lastSaved = performance.now();
  try {
    if(!storageAvailable){if(manual)sessionNotice('浏览器未允许本地存储');return false}
    const snapshot=sessionSnapshot(),summary=slotSummary(snapshot);
    writeSession(slot,summary,packLargeSave(encodeSession(snapshot,slotPreview(summary))));
    activeSlot=slot;
    refreshSlots();
    if (manual) sessionNotice('已保存至 '+slot+' 号位 · 第 '+g.currentWave+' 波');
    return true;
  } catch {
    sessionNotice('存档失败，请检查浏览器存储权限和剩余空间');
  }
}

function autoSaveSession(frameStart) {
  const g=gameData;
  if(g.isPaused||pendingAutoSave||frontier.practice||g.gameState!=='game'||g.isGameOver||
     g.isVictory||g.coreHealth<=0)return;
  const now=performance.now(),age=now-lastSaved;
  // 碰到集中结算时让出当前帧，持续繁忙时最多多等一秒。
  if(age<10000||(age<11000&&frameStart!=null&&now-frameStart>8))return;
  if(!workerUnavailable&&storageAvailable&&(g.monsters.length+g.towers.length+g.projectiles.length+
      Math.max(0,g.totalMonstersInWave-g.monstersSpawned)>=96)){
    try{return backgroundSave()}catch{workerFailed()}
  }
  saveSession();
}

function clearSession() {
  cancelAutoSave();
  if(frontier.practice){pauseStarted=0;return}
  try { localStorage.removeItem(slotKey(activeSlot)); slots.delete(activeSlot); } catch {}
  refreshSlots();
  pauseStarted = 0;
}

function resumeSession(slot=activeSlot,snapshot=null) {
  cancelAutoSave();
  try {
    const save = snapshot||decodeSession(localStorage.getItem(slotKey(slot)));
    const {state,map,normal,endless,now} = save;
    if (!state.currentWave || !map.routes?.length || !Object.hasOwn(mapConfigs,state.selectedMap) && state.selectedMap !== 'random') throw Error();
    // 烈焰解冻塔已移除，旧存档中的建筑转换为同等级修理塔，保留当前位置和耐久比例。
    const repairType=gameData.towerTypes.find(t=>t.id==='repair');
    state.towerTypes=state.towerTypes.filter(t=>t.id!=='flame');
    state.skills=state.skills.filter(s=>s.id!=='flame');
    for(const tower of state.towers||[])if(tower.type==='flame'&&repairType){
      const ratio=tower.maxHealth>0?Math.max(0,Math.min(1,tower.health/tower.maxHealth)):1;
      tower.type='repair';tower.name=repairType.name;tower.baseStats={...repairType};tower.special=repairType.special;tower.price=repairType.price;
      const stats=levelStats(repairType,tower.level||1);tower.damage=stats.damage;tower.range=stats.range;tower.fireRate=stats.fireRate;tower.maxHealth=stats.maxHealth;tower.health=stats.maxHealth*ratio;
      delete tower.branch;delete tower.mastery;delete tower.isProtectedByFlame;
    }
    if(!operations.valid(state,map))throw Error('战场或出怪队列无效');
    if(!snapshot)campaign.reset();
    // 旧存档保留等级和冷却，但图鉴和建筑说明使用当前版本。
    for (const key of ['skills','playerSkills','towerTypes','monsterTypes']) {
      for(const fresh of gameData[key]) {
        if(!state[key].some(item=>item.id===fresh.id))state[key].push({...fresh,level:fresh.level?1:undefined,auto:false});
      }
      for (const saved of state[key]) {
        const fresh = gameData[key].find(item=>item.id===saved.id);
        if (!fresh) continue;
        if (key==='playerSkills') {
          if(state.skillPoints==null || saved.id==='ultimate')saved.cost=fresh.cost;
          if(!state.desktopRules)saved.upgradeCostBase=playerUpgradeBase;
        }
        if (fresh.description) saved.description=fresh.description;
        if (fresh.special) saved.special=fresh.special;
        if (saved.id==='electro') saved.name=fresh.name;
        if(key==='towerTypes' && saved.id==='titan' && saved.damage===255)saved.damage=fresh.damage;
      }
    }
    for (const tower of state.towers) {
      if(tower.type==='titan' && tower.baseStats?.damage===255){
        tower.baseStats.damage=state.towerTypes.find(t=>t.id==='titan').damage;
        const damage=levelStats(tower.baseStats,tower.level).damage;
        if(tower.originalDamage!==undefined)tower.originalDamage=damage;
        tower.damage=damage*(tower.multiShot?1.5:1);
      }
      tower.special = state.towerTypes.find(item=>item.id===tower.type)?.special || tower.special;
    }
    if(!state.gameStats.field){
      for(const t of state.towers)t.placedAt=state.skillClock||0;
      state.gameStats.towerDamage={};
    }
    state.draft??=null;state.operation??={mode:'classic'};state.rogue??=null;state.gifts??=[];state.vouchers??=[];
    // 旧存档中的赠塔可能按领取顺序排列。读档时统一为商店提示的高等级优先。
    state.vouchers.sort((a,b)=>b.level-a.level);
    state.challengeMode=challengeRules[state.challengeMode]?state.challengeMode:'standard';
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
    // 老存档的三道冲击波共用同一个数组，转换后仍共享一次命中记录。
    const oldHits=new Map();
    for(const e of state.effects)if(e.type==='ultimate_wave' && Array.isArray(e.damagedMonsters)){
      const list=e.damagedMonsters;
      if(!oldHits.has(list))oldHits.set(list,new Set(list));
      e.damagedMonsters=oldHits.get(list);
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
    activeSlot=slot;
    refreshSlots();
    resetWaveQueues();
    if(!snapshot)operations.leave();
    for (const key of savedFields) gameData[key] = state[key];
    comboDirty=true;
    document.getElementById('battle-intel').open=false;
    // 旧存档仅保存各条路线，恢复时按坐标合并共用的入口。
    map.entries=routeEndpoints(map.routes,0);
    mapConfigs[state.selectedMap] = map;
    nextLane = save.nextLane;
    for (const batch of endless) endlessQueues.add(batch);
    for (const batch of normal) {
      if (!Number.isFinite(batch.time)||batch.time<0||batch.time>=NORMAL_SPAWN_INTERVAL) batch.time=0;
      normalQueues.add(batch);
    }
    Object.assign(gameData,{isGameOver:false,isVictory:false,isPaused:true,lastTime:0,
      selectedTower:null,selectedTowerForInfo:null,selectedCell:null,hoverTower:null,hoverMonster:null,
      isHowitzerTargeting:false,selectedHowitzer:null,selectedTargetCell:null,skySkillSelections:[],
      isSkySkillActive:false,isIceSkillActive:false,isWindSkillActive:false,isEarthSkillActive:false,
      particles:[],floatingTexts:[],shieldMonsters:state.monsters.filter(m=>m.type==='shield'),
      waveStartTime:Date.now()-(now-state.waveStartTime)});
    fieldOps.log().runId??='legacy-'+state.gameStats.startTime+'-'+now;
    gameData.gameStats.startTime += Date.now()-now;
    changeGameState('game');
    resizeCanvas();
    generatePath();
    operations.bind();
    for(const t of gameData.towers)gameData.blockedCells.add(t.position.x+','+t.position.y);
    updateSpatialGrid();
    // 读档后仍处于暂停状态，立即按当前数值重新计算邻塔光环。
    updateSupportAuras();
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
    const challenge=document.getElementById('challenge-mode');
    if(challenge)challenge.value=gameData.challengeMode||'standard';
    pauseBtn.textContent = '继续';
    pauseStarted=0;
    syncPauseTools();
    const toggle=document.getElementById('rogue-toggle');
    toggle.setAttribute('aria-pressed',String(!!gameData.rogue));
    toggle.textContent=gameData.rogue?'已启用':'已禁用';
    if(!snapshot)campaign.capture(true);
    recruitment.toggle(!!gameData.draft);
    if(gameData.operation?.autoBattle){if(gameData.draft?.offer)recruitment.autoChoose();if(gameData.rogue?.offer)autoChooseContract()}
    else {recruitment.show();showContracts();operations.showOffer()}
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
  syncIntelButton();
}
function syncIntelButton(){
  if(!isMobileVersion)return;
  const panel=document.getElementById('pause-tools'),button=document.getElementById('mobile-intel-btn');
  const expanded=!panel.hidden&&!panel.classList.contains('folded')&&document.getElementById('battle-intel').open
    && !document.querySelector('.mobile-panel:not(.hidden),#mobile-cancel:not([hidden]),#tower-info-screen:not(.hidden)');
  button.setAttribute('aria-expanded',String(expanded));
}
function foldPause(folded){
  const panel=document.getElementById('pause-tools'),btn=document.getElementById('pause-fold');
  panel.classList.toggle('folded',folded);
  // 暂停时借用帧率显示的位置，避免浮动按钮遮挡地图边角或建筑列表。
  if(folded)fpsStats.append(btn);
  else document.getElementById('pause-heading').append(btn);
  btn.textContent=folded?'展开':'收起';
  btn.title=folded?'展开暂停菜单':'收起暂停菜单';
  btn.setAttribute('aria-label',btn.title);
  btn.setAttribute('aria-controls','pause-tools');
  btn.setAttribute('aria-expanded',String(!folded));
  panel.scrollTop=0;
  syncIntelButton();
}
function syncPauseTools() {
  const panel=document.getElementById('pause-tools');
  const wasPaused=panel.dataset.pauseState==='paused';
  if(wasPaused!==gameData.isPaused){
    gameData.frameCount=0;gameData.fpsLastTime=0;
    wakeBattleView();
  }
  operations.tools();
  if(gameData.isPaused&&!wasPaused)foldPause(!command.pauseDefaultExpanded()||!!gameData.selectedTower);
  panel.dataset.pauseState=gameData.isPaused?'paused':'active';
  pauseBtn.setAttribute('aria-pressed',String(gameData.isPaused));
  for(const id of ['save-game','save-as'])document.getElementById(id).hidden=!!frontier.practice;
  campaign.refresh();
  const gauntlet=frontier.practice?.gauntlet;
  document.querySelector('#pause-tools strong').textContent=frontier.practice?.rewind?'回溯练习 · 不存档':frontier.practice?.duel?'对照演练 · 方案 '+(frontier.practice.duel.baseline?'B':'A'):voyage.active()?'远征战役 · 节点间保存':race.active()?race.active().name+' · 暂停计时':gauntlet?'首领远征 · 不存档':frontier.practice?'沙盒演练 · 不存档':operations.autoBattle()?'战斗暂停 · 淘金自动战斗':'战斗暂停';
  const relics=document.getElementById('relic-list');
  relics.querySelector('summary').textContent=voyage.active()?'远征敌情与备用能量':race.active()?'竞速成绩与敌情':gauntlet?'首领与护卫':'首领与遗物';
  if(!gameData.isPaused)relics.open=false;
  trials.pause();
  updatePauseVisibility();
  frontier.weatherNote();
  fieldOps.refreshUndo();
  if(!gameData.isPaused)document.getElementById('battle-intel').open=false;
  if (gameData.isPaused) pauseStarted ||= Date.now();
  else if (pauseStarted) {
    gameData.waveStartTime += Date.now()-pauseStarted;
    gameData.gameStats.startTime += Date.now()-pauseStarted;
    pauseStarted = 0;
  }
}

// 预览与暂停情报共用，玩家点开后才生成建议和建筑图标。
const enemyBrief=(()=>{
  const tips={
    normal:['energy','沿折返路段布置低价炮塔，让同一座塔能打到多段道路。'],
    fast:['ice','移速高。先在弯道前减速，让后排获得更多开火时间。'],
    heavy:['electro','血厚、移动慢。电磁炮对重甲士兵造成双倍伤害。'],
    shield:['sniper','附近一格内的友军减伤 45%，盾牌兵自己不享受保护。优先击杀护卫。'],
    healer:['laser','持续治疗身边的敌人。激光炮命中后能暂时阻止目标回血。'],
    drone:['anti-air','从入口直飞对应的核心。在航线交汇处布防，多核心地图要检查每条航线。'],
    bomber:['sniper','倒计时结束后自爆，伤害附近建筑。把远程火力放在爆炸范围外，提前击杀。'],
    mech:['electro','免疫眩晕和减速。电磁炮对机械士兵造成双倍伤害。'],
    thief:['rapid','跑得快，击杀有额外赏金。在出口补一座速射炮拦截漏网之敌。'],
    charger:['titan','受击后冲锋。将重炮设为低血量优先，尽快收掉受伤的冲锋兵。'],
    assassin:['sniper','受击后会短暂无敌并加速。争取首击击杀，并在后段留一道防线。'],
    reaper:['sniper','会用短程激光伤害建筑。将远程炮塔与道路拉开距离。'],
    'ice-mage':['repair','周期性冻结随机建筑数秒。高等级建筑恢复更快，优先保持维修塔和核心防线运转。'],
    ghost:['rapid','隐身时无法锁定。把火力分布在前后两段，现身后迅速补伤害。'],
    poisoner:['sniper','附近建筑中毒后伤害减半。让主力与道路保持两格以上的距离。'],
    summoner:['hunter','定期召唤援军。集中持续火力击杀召唤师，减少后续增援。'],
    teleporter:['ice','会沿路向前传送，最后五格必须步行。在核心前留出减速和拦截区。'],
    splitter:['rocket','死亡后分裂出小怪。用溅射火力覆盖分裂点，给后排留出清理时间。'],
    vampire:['sniper','持续吸取附近建筑耐久。远离道路布防，前排受损时补修理塔。'],
    shielder:['electro','护盾破裂后可以再生。电磁炮会先击破护盾，再结算本次伤害。'],
    berserker:['titan','血量越低，撞击核心越危险。设为低血量优先，及时收割残血。'],
    carapace:['rapid','三层甲壳会抵消大部分伤害。速射炮每击拆两层，电磁炮可一次拆完。'],
    sprinter:['ice','低血量时冲刺。用减速拦住冲刺，再让后排集中收割。'],
    boss:['electro','抵达核心即失守，免疫击退。电磁炮对首领伤害翻倍，防空炮可拦截首领火箭。'],
    bulwark:['rapid','前两次普通命中伤害大幅降低。让快炮在前方先消耗防护。'],
    mender:['poison','两秒未受伤便开始再生。叠毒持续扣血，阻止它在火力空隙回血。'],
    phase:['rapid','紫环亮起时普通伤害降低 65%。用持续火力覆盖相位结束后的窗口。'],
    absorber:['rapid','单次非真实伤害最多扣除 30% 最大生命。多次快速命中更有效。'],
    ...Object.fromEntries(specialistEnemies.map(m=>[m.id,[({besieger:'anti-air',decoy:'anti-air',scavenger:'laser',adaptive:'glaive',phalanx:'capacitor'})[m.id],m.special]])),
    ...Object.fromEntries(invasionTypes.map(m=>[m.id,[m.id==='escort'?'anti-air':'sniper',m.special]])),
    breaker:['titan','抵达核心会先摧毁最多 25 点护盾。在末段设置离核心最近优先。']
  };
  function bind(item,id,form){
    if(!tips[id])return;
    const [type,advice]=tips[id];
    const row=item.parentElement;
    item.tabIndex=0;item.setAttribute('role','button');item.setAttribute('aria-expanded','false');
    item.onclick=()=>{
      const expanded=item.getAttribute('aria-expanded')==='true';
      row.querySelector('.enemy-advice')?.remove();
      for(const other of row.querySelectorAll('[aria-expanded=true]'))other.setAttribute('aria-expanded','false');
      if(expanded)return;
      item.setAttribute('aria-expanded','true');
      const box=document.createElement('aside'),title=document.createElement('b');
      box.className='enemy-advice';
      const tower=gameData.towerTypes.find(t=>t.id===type);
      title.textContent=tower.name+' · '+towerRoles[type];
      title.prepend(unitArt.icon('tower',type));
      box.append(title,advice);
      for(const name of Array.isArray(form)?form:[form]){
        if(name&&Object.hasOwn(atlas.forms,name))box.append(document.createElement('br'),name+' · '+atlas.forms[name][1]);
      }
      if(gameData.gameState==='game'&&gameData.isPaused){
        const open=document.createElement('button');
        open.textContent=(id==='drone'||id==='escort')?'检查对空覆盖 ↗':'检查地面覆盖 ↗';
        open.onclick=()=>fieldOps.openCoverage(id==='drone'||id==='escort',type,id);
        box.append(open);
      }
      if(row.classList.contains('trial-units'))row.append(box);
      else item.after(box);
      box.scrollIntoView({block:'nearest'});
    };
    item.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();item.click()}
    };
  }
  return {bind,counter:id=>Object.hasOwn(tips,id)?tips[id]:null};
})();

// 只在打开情报时统计。待入场数量取自生成队列，避免重复计算提前开的波次。
function showBattleIntel(){
  const g=gameData;
  const details=document.getElementById('battle-intel');
  if(!details.open){details.querySelector('section').replaceChildren();return}
  if(!details.open || !g.isPaused || g.gameState!=='game')return;
  const counts=new Map(),cores=mapCores();
  const lanes=cores.map(()=>({ground:Infinity,air:Infinity,groundEta:Infinity,airEta:Infinity,count:0,points:new Map()}));
  let alive=0,waiting=0,air=0,bosses=0;
  const rowFor=type=>{
    if(!counts.has(type))counts.set(type,{type,alive:0,waiting:0,near:0});
    return counts.get(type);
  };
  for(const m of g.monsters){
    if(m.health<=0)continue;
    rowFor(m.type).alive++;
    alive++;
    if(m.isFlying)air++;
    if(m.type===g.waveSettings.bossMonster)bosses++;
    const goal=monsterRoute(m)?.at(-1);
    if(!goal)continue;
    const lane=lanes[cores.findIndex(c=>c.x===goal.x && c.y===goal.y)];
    if(!lane)continue;
    const key=m.isFlying?'air':'ground';
    const distance=remainingDistance(m),etaKey=m.isFlying?'airEta':'groundEta';
    lane[key]=Math.min(lane[key],distance);
    lane[etaKey]=Math.min(lane[etaKey],arrivalSeconds(m,distance));
    if(m.isFlying ? alertRanges.airEnabled&&alertRanges.air&&distance<=alertRanges.air : alertRanges.ground&&distance<=alertRanges.ground)
      rowFor(m.type).near++;
    if(cores.length>1||mapConfigs[g.selectedMap].rotation){
      const x=Math.round(m.position.x*2),y=Math.round(m.position.y*2);
      const kind=m.type===g.waveSettings.bossMonster?2:m.isFlying?1:0;
      lane.points.set(x+64*y+2048*kind,[x*10+10,y*10+10,kind]);
    }
    lane.count++;
  }
  for(const queue of [...normalQueues,...endlessQueues]){
    for(const group of queue.groups)if(group.queue.length){
      rowFor(group.type).waiting+=group.queue.length;
      waiting+=group.queue.length;
    }
  }
  const section=details.querySelector('section');
  section.replaceChildren();
  const filter=document.createElement('select');
  filter.className='intel-filter';
  filter.setAttribute('aria-label','筛选敌人类型');
  filter.add(new Option('全部敌人','all'));
  filter.add(new Option('预警范围内 · '+[...counts.values()].reduce((sum,row)=>sum+row.near,0),'urgent'));
  [...counts.values()].sort((a,b)=>b.alive+b.waiting-a.alive-a.waiting).forEach(row=>{
    const type=g.monsterTypes.find(m=>m.id===row.type);
    filter.add(new Option((type?.name||row.type)+' · '+(row.alive+row.waiting),row.type));
  });
  if(![...filter.options].some(o=>o.value===intelFilter))intelFilter='all';
  filter.value=intelFilter;
  filter.onchange=()=>{intelFilter=filter.value;showBattleIntel()};
  section.append(filter);
  const line=(kind,...texts)=>{
    const row=document.createElement('div');
    row.className=kind;
    for(const text of texts){
      const el=document.createElement('span');
      el.textContent=text;
      row.append(el);
    }
    section.append(row);
    return row;
  };
  line('intel-total','在场 '+alive,'待入场 '+waiting,'首领 '+bosses);
  if(g.challengeMode!=='standard')line('intel-legend','挑战 · '+currentChallengeRule().name);
  if(mapConfigs[g.selectedMap].rotation)line('intel-warning',atlas.forecast(mapConfigs[g.selectedMap],g.currentWave));
  if(g.rogue?.task)line('intel-warning',expeditionStatus());
  const airTowersReady=g.towers.some(t=>t.health>0 && !t.isFrozen && airTowers.has(t.type) && t.type!=='howitzer');
  if((air || counts.get('drone')?.waiting) && !airTowersReady)
    line('intel-warning','有无人机来袭，当前没有可自动对空的建筑');
  let focus=-1,miniMap;
  const routeRows=[];
  if(cores.length>1||mapConfigs[g.selectedMap].rotation){
    miniMap=document.createElement('canvas');
    miniMap.className='intel-map';
    miniMap.setAttribute('role','img');
    section.append(miniMap);
    line('intel-legend','● 地面　◆ 无人机　★ 首领　·　点选下方核心查看路线');
  }
  line('intel-head','核心方向','地面剩余','空中直距');
  const distance=d=>Number.isFinite(d)?Number(d.toFixed(1))+' 格':'—';
  const eta=d=>Number.isFinite(d)?'约 '+Math.max(1,Math.ceil(d))+' 秒':'—';
  const laneEtas=lanes.map(l=>Math.min(l.groundEta,l.airEta));
  const firstEta=Math.min(...laneEtas);
  // 暂停期间总览内容不变。分支地图在另一张画布上绘制，切回时直接复用总览。
  const overview=miniMap;
  let detailMap;
  lanes.forEach((lane,i)=>{
    const urgent=Number.isFinite(firstEta)&&Math.abs(laneEtas[i]-firstEta)<.001;
    const row=line('intel-route','核心 '+(i+1)+' · '+lane.count+' 只'+(urgent?' · 最先到达':''),
      lane.ground<Infinity?'地面 '+distance(lane.ground)+' · '+eta(lane.groundEta):'地面 —',
      lane.air<Infinity?'空中 '+distance(lane.air)+' · '+eta(lane.airEta):'空中 —');
    if(urgent)row.classList.add('intel-danger');
    if(alertRanges.ground && lane.ground<=alertRanges.ground)row.children[1].className='intel-danger';
    if(alertRanges.airEnabled && alertRanges.air && lane.air<=alertRanges.air)row.children[2].className='intel-danger';
    if(miniMap){
      routeRows.push(row);
      row.tabIndex=0;
      row.setAttribute('role','button');
      row.onclick=()=>{
        focus=focus===i?-1:i;
        if(focus>=0){
          detailMap??=overview.cloneNode(false);
          drawIntelMap(detailMap,lanes,focus);
        }
        const next=focus<0?overview:detailMap;
        if(next!==miniMap){miniMap.replaceWith(next);miniMap=next}
        routeRows.forEach((item,index)=>item.setAttribute('aria-pressed',String(index===focus)));
        const panel=details.parentElement;
        if(miniMap.getBoundingClientRect().top<panel.getBoundingClientRect().top)
          miniMap.scrollIntoView({block:'nearest'});
      };
      row.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();row.click()}
      };
    }
  });
  if(miniMap){
    routeRows.forEach(row=>row.setAttribute('aria-pressed','false'));
    drawIntelMap(miniMap,lanes,focus);
  }
  if(counts.size){
    line('intel-head','点按看对策','在场','待入场');
    const sorted=[...counts.values()].sort((a,b)=>b.alive+b.waiting-a.alive-a.waiting);
    for(const row of sorted){
      if(intelFilter==='urgent'&&row.near===0)continue;
      if(intelFilter!=='all'&&intelFilter!=='urgent'&&row.type!==intelFilter)continue;
      const type=g.monsterTypes.find(m=>m.id===row.type);
      const item=line('intel-enemy',type?.name||row.type,row.alive||'—',row.waiting||'—');
      const forms=row.type==='boss'?[...new Set(g.monsters.filter(m=>m.type==='boss'&&m.health>0).map(m=>m.form))]:null;
      enemyBrief.bind(item,row.type,forms);
    }
  }else line('intel-empty','本波已清场');
  const buffs=contracts.filter(c=>c.max && contractRank(c.id)).map(c=>c.name+' ×'+contractRank(c.id));
  if(buffs.length)line('intel-buffs','肉鸽强化　'+buffs.join(' · '));
}

// 只在暂停查看时绘制。按实际终点匹配全部支路，保留共享道路。
function drawIntelMap(canvas,lanes,focus){
  const map=mapConfigs[gameData.selectedMap],cores=map.cores;
  drawPreview(canvas,map);
  const c=canvas.getContext('2d');
  canvas.setAttribute('aria-label',focus<0?'全部核心路线':'通向核心 '+(focus+1)+' 的路线');
  if(focus<0)atlas.mark(c,map,20,gameData.currentWave,true);
  if(focus>=0){
    c.fillStyle='#081425b0';c.fillRect(0,0,360,240);
    const core=cores[focus];
    c.strokeStyle='#6ed9c6';c.lineWidth=4;c.lineJoin='round';
    for(const route of map.routes){
      const end=route.at(-1);
      if(end.x!==core.x || end.y!==core.y)continue;
      c.beginPath();
      for(const p of route)c.lineTo(p.x*20+10,p.y*20+10);
      c.stroke();
    }
  }
  c.font='bold 16px system-ui';c.textAlign='center';c.textBaseline='middle';
  for(let layer=0;layer<3;layer++)lanes.forEach((lane,i)=>{
    if(focus>=0 && i!==focus)return;
    c.fillStyle=['#ffac76','#91dfff','#ff6580'][layer];
    c.lineWidth=2;c.strokeStyle='#081526';
    for(const [x,y,kind] of lane.points.values()){
      if(kind!==layer)continue;
      if(kind===2){c.strokeText('★',x,y);c.fillText('★',x,y);continue}
      c.beginPath();
      if(kind===0)c.arc(x,y,4,0,Math.PI*2);
      else{c.moveTo(x,y-6);c.lineTo(x+5,y);c.lineTo(x,y+6);c.lineTo(x-5,y);c.closePath()}
      c.stroke();c.fill();
    }
  });
  cores.forEach(({x,y},i)=>{
    const cx=x*20+10,cy=y*20+10;
    c.fillStyle=focus<0 || i===focus?'#aaf8e7':'#778da5';
    c.beginPath();c.arc(cx,cy,10,0,Math.PI*2);c.fill();
    c.fillStyle='#0b192b';c.fillText(String(i+1),cx,cy);
  });
}

function openBattleIntel(showRace=false){
  if(gameData.gameState!=='game' || selectingTarget() || document.querySelector('dialog[open]'))return;
  if(isMobileVersion && gameData.selectedTower)document.getElementById('mobile-cancel').click();
  if(!gameData.isPaused)pauseBtn.click();
  if(isMobileVersion)toggleMobilePanel();
  else document.getElementById('player-skills').classList.add('hidden');
  const timing=showRace===true&&race.active();
  const intel=document.getElementById(timing?'relic-list':'battle-intel');
  foldPause(false);
  intel.open=true;
  if(!timing)showBattleIntel();
  intel.scrollIntoView({block:'start'});
  syncIntelButton();
}

function pauseInBackground(){
  if(gameData.gameState!=='game' || gameData.isGameOver || gameData.isVictory)return;
  gameData.lastTime=0;
  // 选卡界面本身已暂停，保留进入选卡前的暂停状态。选卡是主动操作。
  if(!gameData.isPaused){
    gameData.isPaused=true;
    pauseBtn.textContent='继续';
    syncPauseTools();
  }
  saveSession();
}

function initSession() {
  const labels = ['难度','波数','金币','场上怪物','核心生命','击杀','FPS'];
  document.querySelectorAll('.game-info .info-item').forEach((el,i)=>el.dataset.label=labels[i]);
  fpsDisplay.textContent = '—';
  bossHealthBar.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.shiftKey||e.deltaX||bossHealthBar.scrollWidth<=bossHealthBar.clientWidth)return;
    e.preventDefault();
    bossHealthBar.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1);
  },{passive:false});
  document.body.insertAdjacentHTML('beforeend',
    '<div id="session-notice" role="status" hidden></div>'+
    '<section id="pause-tools" aria-labelledby="pause-title" hidden><header id="pause-heading"><strong id="pause-title">战斗暂停</strong><button id="pause-fold" aria-expanded="true">收起</button></header>'+
    '<div class="pause-actions"><button id="save-game">保存进度</button><button id="save-as">另存为</button></div>'+
    '<details id="battle-intel" name="pause-sections"><summary>战场情报</summary><section></section></details>'+
    '<details id="pause-warning" name="pause-sections"><summary>核心预警</summary><div id="pause-alert"></div></details></section>');
  document.getElementById('battle-intel').ontoggle=()=>{showBattleIntel();syncIntelButton()};
  document.getElementById('pause-tools').addEventListener('toggle',e=>{
    if(e.target.matches('details[open]')&&gameData.isPaused)e.target.scrollIntoView({block:'nearest'});
  },true);
  document.getElementById('pause-fold').onclick=()=>{
    const expand=document.getElementById('pause-tools').classList.contains('folded');
    if(expand&&isMobileVersion){
      toggleMobilePanel();
      if(gameData.selectedTower)document.getElementById('mobile-cancel').click();
    }
    foldPause(!expand);
  };
  waveStatus.parentElement.title='暂停并查看战场情报（I）';
  waveStatus.parentElement.setAttribute('role','button');
  waveStatus.parentElement.tabIndex=0;
  waveStatus.parentElement.setAttribute('aria-controls','battle-intel');
  waveStatus.parentElement.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)waveStatus.parentElement.click()}
  };
  waveStatus.parentElement.onclick=()=>openBattleIntel(true);
  pauseBtn.title='暂停 / 继续（空格）';
  speedBtn.title='点击恢复 1 倍速，数字键 1、2、4、8 快速调速';
  document.body.insertAdjacentHTML('beforeend','<dialog id="slot-dialog" aria-labelledby="slot-title"><header><h2 id="slot-title"></h2><form method="dialog"><button aria-label="关闭">×</button></form></header><p></p><div class="slot-list"></div></dialog>');
  scanSlots();
  window.addEventListener('storage',e=>{if(!e.key || slotNumbers.some(n=>slotKey(n)===e.key))scanSlots()});
  try {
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
  document.getElementById('resume-game').onclick = ()=>openSlots('load');
  document.getElementById('save-as').onclick = ()=>openSlots('save');
  window.addEventListener('pagehide',()=>{if(!document.hidden)pauseInBackground()});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)pauseInBackground();
    else gameData.lastTime=0;
  });
}
