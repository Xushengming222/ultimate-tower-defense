function verifyAdmin(password){return isTestVersion && simpleHash(password) === 1420006881}
// 只由两个测试入口加载。调试批次按游戏时钟推进，存档只保留参数与剩余数量。
const battleLab=(()=>{
  const g=gameData,$=id=>document.getElementById('lab-'+id),map=()=>mapConfigs[g.selectedMap];
  const batchList=()=>g.operation?.reinforcements||[];
  const pending=()=>batchList().reduce((n,b)=>n+b.left,0);
  const forms=()=>Object.keys(atlas.forms);
  let dialog,resume=false,lastRun=null;
  function mark(){
    if(!g.operation)g.operation={mode:'classic'};
    if(!g.operation.testing){g.operation.testing=true;operations.bind()}
  }
  function valid(o,level){
    if(o.testing!==true)return false;
    if(o.testRelics&&Object.entries(o.testRelics).some(([k,v])=>!Object.hasOwn(frontier.relics,k)||v!==true))return false;
    if(o.sequence!=null&&(!Number.isSafeInteger(o.sequence)||o.sequence<0))return false;
    if(!o.reinforcements)return true;
    const batches=o.reinforcements;
    return isTestVersion&&o.testing===true&&Array.isArray(batches)&&batches.length<=64&&batches.every(b=>
      b&&Number.isInteger(b.left)&&b.left>0&&b.left<=b.count&&Number.isInteger(b.count)&&b.count<=10000&&
      Number.isFinite(b.wait)&&b.wait>0&&b.wait<=10.001&&Number.isFinite(b.interval)&&b.interval>=.01&&b.interval<=10&&
      Number.isInteger(b.wave)&&b.wave>=1&&b.wave<=1000&&Number.isInteger(b.lane)&&b.lane>=-1&&b.lane<level.routes.length&&
      Number.isInteger(b.progress)&&b.progress>=0&&b.progress<=95&&Number.isFinite(b.hp)&&b.hp>=.1&&b.hp<=100&&
      Number.isFinite(b.speed)&&b.speed>=.1&&b.speed<=10&&g.monsterTypes.some(m=>m.id===b.type)&&
      typeof b.spread==='boolean'&&(!b.form||b.type==='boss'&&forms().includes(b.form))&&
      (!b.elite||b.type!=='boss'&&eliteAffixes.some(a=>a.id===b.elite))&&(b.type!=='boss'||b.count<=20))&&
      batches.reduce((n,b)=>n+b.left,0)<=10000;
  }
  function spawn(b){
    const base=g.monsterTypes.find(m=>m.id===b.type),stats=monsterStats(base,b.wave,g.difficultySettings[g.difficulty]);
    const affix=eliteAffixes.find(a=>a.id===b.elite);
    if(affix){stats.health*=g.waveSettings.eliteMonsterHealthMultiplier*affix.health;stats.speed*=g.waveSettings.eliteMonsterSpeedMultiplier*affix.speed;stats.coreDamage=Math.round(stats.coreDamage*1.35)}
    stats.health=Math.max(1,Math.round(stats.health*b.hp));stats.speed*=b.speed;
    g.operation.sequence=(g.operation.sequence||0)+1;
    const m=makeEnemy(base,b.wave,stats,affix,'lab-'+g.operation.sequence);
    m.route=b.lane<0?spawnPosition(b.wave).route:map().routes[b.lane];
    const u=b.spread ? .86*(b.count-b.left)/b.count : b.progress/100;
    m.pathIndex=Math.floor((m.route.length-1)*u);m.position={...m.route[m.pathIndex]};
    if(m.type==='boss'){
      m.rocketTimer=0;m.coreDamage=BOSS_CORE_DAMAGE;
      if(b.form)frontier.boss(m,b.form);
      g.currentBoss=m;
    }
    operations.enter(m);g.monsters.push(m);g.monstersSpawned++;b.left--;
  }
  function advance(dt){
    const list=batchList();
    for(let i=list.length-1;i>=0;i--){const b=list[i];b.wait-=dt;
      while(b.left>0&&b.wait<=1e-9){spawn(b);b.wait+=b.interval}
      if(!b.left)list.splice(i,1);
    }
  }
  function number(id){const el=$(id);if(!el.checkValidity()||!Number.isFinite(el.valueAsNumber))throw Error(el.parentNode.firstChild.textContent+'需在 '+el.min+' 至 '+el.max+' 之间');return el.valueAsNumber}
  function enqueue(preset){
    const type=preset?'normal':$('type').value,boss=type==='boss',count=preset||number('count');
    if(boss&&count>20)throw Error('每批首领最多 20 组');
    if(pending()+count>10000||g.monsters.length+pending()+count>12000||batchList().length>=64)throw Error('当前数量过多，请先清场或取消排队');
    const b={type,count,left:count,form:boss?$('form').value:'',elite:boss?'':$('elite').value,wave:number('wave'),
      lane:+$('lane').value,interval:preset?0:number('interval')/1000,wait:0,hp:number('hp'),speed:number('speed'),progress:number('progress'),spread:!!preset||$('spread').checked};
    if(count>=1000&&!confirm('即将加入 '+count+' 只怪物，可能造成短暂卡顿，继续吗？'))return '已取消';
    mark();
    g.isWaveActive=true;g.totalMonstersInWave+=count;
    if(!b.interval){while(b.left)spawn(b)}else{(g.operation.reinforcements??=[]).push(b);advance(0)}
    updateSpatialGrid();
    return (b.form||g.monsterTypes.find(m=>m.id===type).name)+' × '+count+'　已入场 '+(count-b.left)+'，排队 '+b.left;
  }
  function cancel(){g.totalMonstersInWave-=pending();g.operation.reinforcements=[];return '已取消待生成的测试怪物'}
  const canHold=()=>!trials.active()&&!race.active()&&!frontier.practice?.gauntlet;
  function manual(value){
    const prefs=fieldOps.log().prefs??={};
    prefs.manual=value;
    updateWaveStatus();
    return value?'已暂停自动开波，可手动开波或继续刷怪':'已恢复自动开波';
  }
  function clear(){
    cancel();resetWaveQueues();
    for(const key of ['monsters','shieldMonsters','projectiles','effects','explosions','particles','floatingTexts','pendingActions'])g[key]=[];
    g.currentBoss=null;g.pendingWaveGold=0;g.isWaveActive=false;g.waveStartTime=pauseStarted||Date.now();
    updateSpatialGrid();
    return '已清场，不结算击杀或波次奖励。'+(canHold()?manual(true):'开波遵循当前玩法规则');
  }
  function step(n){
    if(frontier.practice?.duel||race.active())return '计时和对照玩法请使用正常推进';
    const {gameSpeed,deltaTime,effectiveDeltaTime,skillClock,waveStartTime}=g;
    const pausedFor=pauseStarted?Date.now()-pauseStarted:0;
    try{
      g.waveStartTime=waveStartTime+pausedFor;
      g.isPaused=false;g.gameSpeed=1;g.deltaTime=.05;
      for(let i=0;i<n&&g.gameState==='game'&&!g.isPaused;i++)updateGame();
    }finally{
      Object.assign(g,{gameSpeed,deltaTime,effectiveDeltaTime,lastTime:0});
      if(g.gameState==='game'){g.isPaused=true;g.waveStartTime-=pausedFor}
      if(g.gameState!=='game'||document.querySelector('dialog[open]:not(#lab-dialog)')){resume=false;dialog.close()}
    }
    return '实际推进 '+Math.round(g.skillClock-skillClock)+' 毫秒';
  }
  function towers(){
    const target=$('scope').value;
    return g.towers.filter((t,i)=>!target||target===t.type||target==='@'+i);
  }
  function upgrade(){
    const level=number('level'),items=towers().filter(t=>t.level<level);
    if(!items.length)return '没有低于目标等级的匹配建筑';
    mark();
    for(const t of items)upgradeBy(t,level-t.level);
    updateSupportAuras();fieldOps.refreshUndo();
    return '已将 '+items.length+' 座建筑升至 '+level+' 级';
  }
  function grant(action){
    const bag=g.rogue?(g.rogue.relics??={}):(g.operation.testRelics??={});
    const keys=action==='all'?Object.keys(frontier.relics):[$('relic').value];
    for(const k of keys)if(action==='remove')delete bag[k];else bag[k]=true;
    return action==='all'?'已获得全部首领遗物':(action==='remove'?'已移除':'已获得')+frontier.relics[keys[0]][0];
  }
  const actions={spawn:()=>enqueue(),cancel,clear,upgrade,hold:()=>manual(!fieldOps.log().prefs?.manual),one:()=>grant('one'),remove:()=>grant('remove'),all:()=>grant('all'),
    money:()=>{const n=number('cash');mark();g.money+=n;return '已增加 '+n+' 金币'},
    heal:()=>{g.coreHealth=100;g.coreShield=CORE_SHIELD_CAP;for(const t of g.towers)t.health=t.maxHealth;return '核心、护盾和全部建筑已修复'},
    refill:()=>{g.skillPoints=skillCapacity;g.skillCooldowns={};g.playerSkillCooldowns={};return '技能点已补满，冷却已清空'},
    skills:()=>{for(const s of g.skills)s.level=5;for(const s of g.playerSkills)s.level=playerLevelCap;renderSkillSelection();return '建筑技能 5 级，玩家技能 20 级'},
    voucher:()=>{
      const level=number('level'),type=$('gift').value;
      if(!recruitment.allowed(type))return '本局尚未征召该建筑';
      mark();g.vouchers.push({type,level});g.vouchers.sort((a,b)=>b.level-a.level);
      updateVoucherLabels();return '已获得 '+level+' 级免费建造额度';
    },
    tick:()=>step(1),second:()=>step(20)};
  function refresh(msg){
    $('hold').hidden=!canHold();
    $('hold').textContent=fieldOps.log().prefs?.manual?'恢复自动开波':'暂停自动开波';
    $('stats').textContent=`第 ${g.currentWave} 波　场上 ${g.monsters.length}　待刷 ${pending()}　建筑 ${g.towers.length}　弹体 ${g.projectiles.length}`;
    $('owned').textContent='持有遗物　'+(Object.keys(frontier.relics).filter(k=>frontier.inventory()?.[k]).map(k=>frontier.relics[k][0]).join('、')||'无');
    $('desc').textContent=frontier.relics[$('relic').value][1];
    $('status').textContent=msg;
  }
  function refreshScope(preselect=false){
    const scope=$('scope'),old=scope.value;scope.replaceChildren(new Option('全部建筑',''));
    for(const t of g.towerTypes)if(g.towers.some(a=>a.type===t.id))scope.add(new Option('同类 · '+t.name,t.id));
    g.towers.forEach((t,i)=>scope.add(new Option(`${t.name} Lv.${t.level}　(${t.position.x+1}, ${t.position.y+1})`,'@'+i)));
    if(preselect&&g.towers.includes(g.selectedTowerForInfo))scope.value='@'+g.towers.indexOf(g.selectedTowerForInfo);
    else if((!preselect||!old.startsWith('@'))&&[...scope.options].some(o=>o.value===old))scope.value=old;
  }
  function open(){
    if(g.gameState!=='game'||dialog.open||document.querySelector('dialog[open]'))return;
    if(campaign.planning)return sessionNotice('请先确认或撤销布防方案');
    resume=!g.isPaused;if(resume)pauseBtn.click();
    refreshScope(true);
    const scope=$('scope'),gift=$('gift');
    for(const opt of gift.options)opt.disabled=!recruitment.allowed(opt.value);
    if(gift.selectedOptions[0]?.disabled)gift.value=[...gift.options].find(o=>!o.disabled)?.value||'';
    const lane=$('lane'),prev=+lane.value;lane.replaceChildren(new Option('自动分流','-1'));
    if(!operations.route()||operations.mode()!=='convoy')map().routes.forEach((r,i)=>lane.add(new Option('路线 '+(i+1)+' · '+(r.length-1)+' 格',i)));
    if(lastRun!==g.operation){$('wave').value=Math.min(1000,Math.max(1,g.currentWave));lastRun=g.operation;scope.value=g.selectedTowerForInfo?scope.value:''}
    else if(prev>=0&&prev<lane.options.length-1)lane.value=prev;
    $('login').hidden=g.isAdminMode;$('tools').hidden=!g.isAdminMode;$('password').value='';$('error').textContent='';
    refresh('已暂停战斗。使用调试功能后，本局不计入生涯纪录。');dialog.showModal();
    if(!g.isAdminMode)$('password').focus();
  }
  function init(){
    if(!isTestVersion)return;
    const button=document.createElement('button');button.id='lab-open';button.title='战场管理员 · F8';button.setAttribute('aria-label','战场管理员');button.innerHTML='<i class="fa fa-wrench"></i><span>管理</span>';
    if(isMobileVersion)document.querySelector('.mobile-bottom-buttons').append(button);else pauseBtn.after(button);
    button.onclick=open;
    document.addEventListener('keydown',e=>{if(e.code==='F8'&&g.gameState==='game'){e.preventDefault();if(!e.repeat)open()}});
    document.body.insertAdjacentHTML('beforeend',`<dialog id="lab-dialog" aria-labelledby="lab-title">
      <header><strong id="lab-title">战场管理员</strong><button id="lab-close">返回战场</button></header>
      <form id="lab-login"><label>管理员密码<input id="lab-password" type="password" required autocomplete="off"></label><button>验证并打开</button><output id="lab-error"></output></form>
      <div id="lab-tools"><div id="lab-stats"></div><nav><button data-tab="enemy">刷怪</button><button data-tab="building">建筑</button><button data-tab="loot">遗物</button><button data-tab="state">战场</button></nav>
      <main><section id="lab-enemy">
        <label>怪物类型<select id="lab-type"></select></label><label>数量 · 最多 10000<input id="lab-count" type="number" required min="1" max="10000" value="10"></label>
        <label id="lab-boss" hidden>首领形态<select id="lab-form"><option value="">基础首领</option></select></label><label id="lab-affix">精英词缀<select id="lab-elite"><option value="">普通</option></select></label>
        <label>参考波数<input id="lab-wave" type="number" required min="1" max="1000" value="1"></label>
        <label>出生路线<select id="lab-lane"></select></label><label>间隔毫秒 · 0 为同时<input id="lab-interval" type="number" required min="0" max="10000" step="10" value="0"></label>
        <label>生命倍率<input id="lab-hp" type="number" required min="0.1" max="100" step="0.1" value="1"></label><label>移速倍率<input id="lab-speed" type="number" required min="0.1" max="10" step="0.1" value="1"></label>
        <label>路径起点 %<input id="lab-progress" type="number" required min="0" max="95" value="0"></label><label class="lab-check"><input id="lab-spread" type="checkbox">沿路线均匀铺开</label>
        <button data-act="spawn" class="primary">生成怪物</button><button data-act="cancel">取消待刷</button>
        <p>压力预设 · 立即沿路线铺开普通士兵，使用上方波数和倍率。</p><div class="sizes">${[1000,4000,8000,10000].map(n=>'<button data-count="'+n+'">'+n+'</button>').join('')}</div></section>
      <section id="lab-building" hidden><label class="wide">升级范围<select id="lab-scope"></select></label><label>目标等级 · 1 至 50<input type="number" id="lab-level" value="50" min="1" max="50" required></label><button data-act="upgrade" class="primary">一键升至目标等级</button>
        <p>免费提升低于目标等级的塔，保留已有分支和专精。单座建筑按地图坐标区分。</p><label>免费建造<select id="lab-gift"></select></label><button data-act="voucher">领取目标等级建筑</button><p>在建筑栏选中对应建筑，再点空地放置。</p></section>
      <section id="lab-loot" hidden><label class="wide">首领遗物<select id="lab-relic"></select></label><p id="lab-desc"></p><button class="primary" data-act="one">获得所选遗物</button><button data-act="remove">移除所选遗物</button><button data-act="all" class="wide">获得全部遗物</button><p id="lab-owned"></p><p>同名遗物只生效一次。普通局也可测试，当前玩法保持不变。</p></section>
      <section id="lab-state" hidden><label>金币数量<input id="lab-cash" type="number" min="1" max="99999999" required value="10000"></label><button class="primary" data-act="money">增加金币</button><button data-act="heal">修复全场并满盾</button><button data-act="refill">补满技能点并清冷却</button><button class="wide" data-act="skills">所有技能升至满级</button><button data-act="tick">推进 50 毫秒</button><button data-act="second">推进 1 秒</button>
        <button class="wide" id="lab-hold" data-act="hold"></button><button class="wide danger" data-act="clear">清场并停止出怪</button><p>清场不发奖励，会移除所有排队怪物和在途攻击。支持手动开波的玩法会暂停自动开波。</p></section></main>
      <output id="lab-status" aria-live="polite"></output></div></dialog>`);
    dialog=$('dialog');dialog.onkeydown=e=>e.stopPropagation();$('close').onclick=()=>dialog.close();
    dialog.onclose=()=>{if(resume&&g.gameState==='game'&&g.isPaused)pauseBtn.click();resume=false;g.lastTime=0};
    $('login').onsubmit=e=>{e.preventDefault();const ok=verifyAdmin($('password').value.trim());$('password').value='';if(!ok){$('error').textContent='密码错误，请重试';return}g.isAdminMode=true;$('login').hidden=true;$('tools').hidden=false};
    for(const t of g.monsterTypes)$('type').add(new Option(t.name,t.id));
    for(const t of g.towerTypes)$('gift').add(new Option(t.name,t.id));
    for(const a of eliteAffixes)$('elite').add(new Option(a.name,a.id));
    for(const id of forms())$('form').add(new Option(id,id));
    for(const [key,[label]] of Object.entries(frontier.relics))$('relic').add(new Option(label,key));
    $('relic').onchange=()=>refresh('选择后可单独获得或移除');
    $('type').onchange=()=>{const boss=$('type').value==='boss';$('boss').hidden=!boss;$('affix').hidden=boss;if(boss)$('count').value=1};
    const tabs=[...dialog.querySelectorAll('nav button')];
    for(const b of tabs)b.onclick=()=>{for(const x of tabs){$(x.dataset.tab).hidden=x!==b;x.setAttribute('aria-pressed',String(x===b))}dialog.querySelector('main').scrollTop=0};tabs[0].click();
    $('tools').onclick=e=>{
      const btn=e.target.closest('button');if(!btn||!g.isAdminMode||g.gameState!=='game'||!dialog.open)return;
      const {act,count}=btn.dataset;if(!act&&!count)return;
      try{
        if(act==='clear'&&!confirm('清除本波全部敌人、队列、在途攻击和未结算波次金币？'))return;
        if(!count&&!['spawn','upgrade','money','voucher'].includes(act))mark();
        const msg=count?enqueue(+count):actions[act]();
        if(g.gameState!=='game')return;
        if(act==='upgrade')refreshScope();
        if(act==='tick'||act==='second')refreshScope(true);
        updateBossHealthBar();updateGameInfo();refreshEnergy();updateSkillSelection();updateSkillCooldownDisplay();
        if(g.selectedTowerForInfo&&g.towers.includes(g.selectedTowerForInfo))showTowerInfo(g.selectedTowerForInfo);
        refresh(msg);
      }catch(err){$('status').textContent=err.message}
    };
  }
  document.addEventListener('DOMContentLoaded',init);
  return {advance,valid};
})();
