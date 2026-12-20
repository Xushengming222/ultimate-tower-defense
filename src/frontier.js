// 进化效果按结算阶段读取，不改写基础面板，避免升级、技能结束和重读档重复叠加。
const frontier=(()=>{
  const $=id=>document.getElementById(id);
  const branches={
    cadence:['脉冲供能','攻速 +18%，单发伤害 −6%'],
    siege:['破阵重弹','对首领、精英、重甲和机械 +32%，其他目标 −5%'],
    stalk:['收割协议','目标剩余生命低于 35% 时伤害 +42%'],
    reach:['远端阵列','射程 +1.5 格'],
    swarm:['蜂群火箭','普通攻击分三发，优先分散锁定，每发 39% 伤害'],
    ember:['燃烧弹头','主目标额外燃烧 3 秒，每秒造成 10% 弹头伤害'],
    aura:['聚能线圈','光环强度 +18%，穹顶仍受 50% 上限限制'],
    armor:['复合装甲','自身受到的建筑伤害降低 30%'],
    service:['应急机组','维修间隔缩短 20%，不提高核心治疗和充盾上限'],
    restore:['精密修复','每次建筑维修量 +45%，不影响核心'],
    thaw:['除霜脉冲','解冻时额外修复目标最大耐久的 5%'],
    link:['协同打击','对减速、眩晕、冰冻或中毒目标 +21%'],
    opening:['先发制人','对生命高于 75% 的目标 +30%'],
    relay:['远程中继','射程 +1 格，自身承伤降低 12%'],
    reinforced:['强化基座','最大耐久 +35%，按当前血量比例调整'],
    reserve:['耐久储备','建筑维修量额外提高 25%'],
    medic:['快速反应','维修频率 +15%，不改变每秒充盾速度']
  };
  function paths(t){
    const second=!!t.branch;
    if(t.type==='repair')return second?['medic','reserve']:['service','restore'];
    if(t.type==='flame')return second?['relay','reinforced']:['reach','thaw','armor'];
    if(supportTowers.has(t.type))return second?['relay','reinforced']:['reach','aura','armor'];
    if(second)return ['link','opening'];
    if(t.type==='rocket')return ['swarm','siege','ember'];
    if(['ice','magnetic','shockwave','storm','poison'].includes(t.type))return ['cadence','reach','stalk'];
    return ['cadence','siege','stalk'];
  }
  function validBuild(t){
    return (!t.branch?!t.mastery:t.level>=20&&paths({type:t.type}).includes(t.branch)&&
      (!t.mastery||t.level>=40&&paths(t).includes(t.mastery)));
  }
  function canEvolve(t,id){
    return !t.mastery&&t.level>=(t.branch?40:20)&&paths(t).includes(id);
  }
  // 单塔与整队共用一次校验和结算，强化基座保留受损比例。
  function evolve(towers,id){
    if(!towers.length||new Set(towers).size!==towers.length||
       towers.some(t=>!gameData.towers.includes(t)||!canEvolve(t,id)))return false;
    for(const t of towers){
      t[t.branch?'mastery':'branch']=id;
      if(id==='reinforced'){
        const ratio=t.health/t.maxHealth;
        t.maxHealth=Math.round(t.maxHealth*1.35);
        t.health=t.maxHealth*ratio;
      }
    }
    updateSupportAuras();
    fieldOps.refreshUndo();
    soundManager.playSound('towerUpgradeSound');
    saveSession();
    return true;
  }
  function panel(t){
    const el=$('evo-panel');
    if(!el)return;
    const sig=[t.type,t.level,t.branch,t.mastery,gameData.towerSkins.currentSkin].join('-');
    if(el.dataset.key===sig)return;
    el.dataset.key=sig;
    const picked=[t.branch,t.mastery].filter(Boolean);
    el.innerHTML='<strong>建筑进化</strong>';
    for(const id of picked){
      const p=document.createElement('small');p.textContent=branches[id].join(' · ');el.append(p);
    }
    if(t.mastery)return;
    const lv=t.branch?40:20;
    if(t.level<lv){el.insertAdjacentHTML('beforeend','<small>Lv.'+lv+' 解锁 · 每座建筑独立选择</small>');return}
    el.insertAdjacentHTML('beforeend','<small>Lv.'+lv+' · 免费选择一次，本局不可更改</small>');
    for(const id of paths(t).filter(id=>id!==t.branch)){
      const btn=document.createElement('button');
      btn.dataset.evolve=id;
      btn.innerHTML='<b>'+branches[id][0]+'</b>'+branches[id][1];
      btn.prepend(unitArt.icon('tower',t.type,t.level,undefined,lv===20?{branch:id}:{branch:t.branch,mastery:id}));
      btn.onclick=()=>{
        const tower=gameData.selectedTowerForInfo;
        if(!tower||!gameData.towers.includes(tower)||!!tower.branch!==(lv===40)||!canEvolve(tower,id))return;
        if(!confirm('确定进化为「'+branches[id][0]+'」？本局无法更换。'))return;
        if(evolve([tower],id))showTowerInfo(tower);
      };
      el.append(btn);
    }
  }
  const skies=['晴天 · 双方无修正','降雪 · 新入场普通敌人移速 −13%，建筑攻速 −8%',
    '沙暴 · 新入场普通敌人生命 −10%，攻击塔射程 −0.5 格','雷雨 · 新入场普通敌人移速 +12%，攻击塔伤害 +15%'];
  function weather(){
    return gameData.challengeMode==='climate'?Math.floor((Math.max(1,gameData.currentWave)-1)/5)%4:0;
  }
  function weatherNote(){
    const note=$('weather-note');
    if(!note)return;
    note.hidden=gameData.challengeMode!=='climate';
    if(!note.hidden)note.textContent=skies[weather()]+'。第 '+(Math.floor((gameData.currentWave-1)/5)*5+6)+' 波转为'+skies[(weather()+1)%4].split(' · ')[0]+'。';
  }
  function weatherNotice(){
    if(gameData.challengeMode==='climate'&&gameData.currentWave%5===1)sessionNotice(skies[weather()]);
    if(gameData.isPaused)weatherNote();
  }
  function detail(){
    const g=gameData,quality=g.displaySettings.particleQuality;
    if(quality==='low'||g.monsters.length>=1000)return 0;
    if(quality==='auto'&&g.frameBudgetEma>28)return 0;
    if(g.gameSpeed>=8||g.monsters.length>=400)return 1;
    if(quality==='auto'){
      // FPS 每秒才刷新一次，突发大波敌人时用短时帧耗时提前降档。
      const budget=g.frameBudgetEma||0;
      if(budget>18)return 1;
      return g.fps&&g.fps<34?0:g.fps&&g.fps<52?1:2;
    }
    return quality==='ultra'?3:quality==='medium'?1:2;
  }
  function ambient(c){
    const g=gameData,sky=weather(),level=detail();
    if(!level||g.gameSpeed>=8||g.monsters.length>=400)return;
    const size=g.cellSize,w=18*size,h=12*size,time=g.skillClock/1000;
    const map=mapConfigs[g.selectedMap];
    c.save();c.translate(g.gridOffset.x,g.gridOffset.y);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    c.fillStyle=sky===1?'#cbecff85':sky===2?'#efbd715e':sky===3?'#6ba5f883':map.color+'40';
    // 装饰不占用战斗随机数，也不随帧率积累对象。
    for(let i=0;i<(sky?16:7)*level;i++){
      const x=((i*.61803+time*(sky===2?.23:.009))%1)*w;
      const y=((i*.37269+time*(sky===3?.63:sky===1?.088:.019))%1)*h;
      if(sky===1){c.beginPath();c.arc(x+4*Math.sin(time+i),y,1+i%2,0,2*Math.PI);c.fill()}
      else c.fillRect(x,y,sky===2?size*.39:sky===3?1.25:2,sky===3?size*.33:2);
    }
    c.restore();
  }
  function previewLinks(c,type,cell){
    const g=gameData,s=g.cellSize,o=g.gridOffset,links=[];
    const emits=['beacon','amplifier','bastion','flame'].includes(type.id);
    const radius=emits?previewRange(type):0;
    for(const t of g.towers){
      const d=Math.hypot(t.position.x-cell.x,t.position.y-cell.y);
      if(emits&&d<=radius||!t.isFrozen&&['beacon','amplifier','bastion','flame'].includes(t.type)&&d<=attackRange(t))links.push(t);
    }
    c.save();c.strokeStyle='#8ae5cf99';c.lineWidth=1.2;c.setLineDash([3,4]);c.beginPath();
    for(const t of links){
      c.moveTo(o.x+(cell.x+.5)*s,o.y+(cell.y+.5)*s);
      c.lineTo(o.x+(t.position.x+.5)*s,o.y+(t.position.y+.5)*s);
    }
    c.stroke();c.restore();
  }
  function power(t){return (t.branch==='cadence'?.94:t.branch==='aura'?1.18:1)*(weather()===3&&!supportTowers.has(t.type)?1.15:1)}
  function range(t){return (t.branch==='reach'?1.5:0)+(t.mastery==='relay'?1:0)-(weather()===2&&!supportTowers.has(t.type||t.id)?.5:0)}
  function rate(t){return (t.jamUntil>gameData.skillClock ? .55 : 1)*(t.branch==='cadence'?1.18:t.branch==='service'?1.25:1)*(t.mastery==='medic'?1.15:1)*(weather()===1?.92:1)}
  function impact(t,m){
    let k=1;
    if(m.form==='铁壁'&&m.phaseHint==='装甲')k*=.65;
    if(m.form==='铁壁'&&m.phaseHint==='破绽')k*=1.22;
    if(!t)return k;
    if(t.branch==='siege')k*=m.isElite||['boss','mech','heavy'].includes(m.type)?1.32:.95;
    const controlled=m.isSlowed||m.isFrozen||m.isStunned||m.isPoisoned;
    if(t.branch==='stalk'&&m.health<m.maxHealth*.35)k*=1.42;
    if(t.mastery==='link'&&controlled)k*=1.21;
    if(t.mastery==='opening'&&m.health>m.maxHealth*.75)k*=1.30;
    const relics=gameData.rogue?.relics;
    if(relics?.frost&&(m.isFrozen||m.isSlowed))k*=1.10;
    if(relics?.mark&&m.type==='boss')k*=1.12;
    if(relics?.toxin&&m.isPoisoned)k*=1.08;
    return k;
  }
  const relics={
    frost:['凝霜透镜','对减速或冻结目标的直接攻击 +10%'],
    mark:['狩王徽章','对首领的直接攻击 +12%'],
    toxin:['催化芯片','对中毒目标的直接攻击 +8%'],
    charge:['余能回收','每次开波恢复 3 技能点'],
    aegis:['屏障电池','每次开波补充 4 点护盾，最多 100 点']
  };
  function relic(m){
    const run=gameData.rogue;
    if(!run||m.relicClaimed||!m.form)return;
    m.relicClaimed=true;
    const bag=run.relics??={};
    const pool=Object.keys(relics).filter(k=>!bag[k]);
    if(!pool.length)return;
    const key=pool[Math.floor(Math.random()*pool.length)];
    bag[key]=true;sessionNotice('获得遗物 · '+relics[key].join('  '));
  }
  function boss(m){
    if(!gameData.rogue&&!practice?.form&&!practice?.gauntlet)return;
    const wave=m.spawnWave,forms=Object.keys(atlas.forms);
    m.form=practice?.form||(practice?.gauntlet?forms[(wave-1)%6]:forms[wave===50?2:Math.max(0,Math.floor(wave/20)-1)%forms.length]);
    m.name=m.form+'领主';m.formTime=0;
    invasion.prepare(m);
    advanceBoss(m,0);
    sessionNotice(m.form+' · '+atlas.forms[m.form][1]);
  }
  function advanceBoss(m,dt=gameData.effectiveDeltaTime){
    m.formTime+=dt;
    atlas.advance(m);
    if(m.form==='铁壁')m.phaseHint=m.formTime%5<3?'装甲':'破绽';
    if(m.form==='时隙'&&!m.rewound&&m.health<=m.maxHealth*.5){
      m.rewound=true;m.phaseHint='跃迁';m.speed*=1.18;
      if(m.originalSpeed)m.originalSpeed*=1.18;
      m.pathIndex=Math.max(0,m.pathIndex-3);m.progress=0;
      m.position={...monsterRoute(m)[m.pathIndex]};
      createTeleportEffect(m.position.x,m.position.y);
    }
    if(m.form==='虫母')m.phaseHint=m.health<=m.maxHealth*.5?'孵化':'虫母';
  }
  function spawn(fn){
    const g=gameData,bag=g.rogue?.relics,day=practice?.race?.seed||mapConfigs[g.selectedMap].day;
    if(bag?.charge)g.skillPoints=Math.min(100,g.skillPoints+3);
    if(bag?.aegis)addCoreShield(4);
    if(bag){updateGameInfo();refreshEnergy()}
    let seed=day+g.currentWave*7919;
    fn(day?()=>((seed=seed*16807%2147483647)/2147483647):Math.random);
  }
  let lab,main,practice=null,previous;
  const archiveKey=sessionKey+'.history';
  function start(){
    if(!practice)return;
    const g=gameData;
    g.rogue=null;g.currentWave=practice.wave-1;
    // 首领远征使用固定 12 波并在清场后结算，普通沙盒仍保持无尽演练。
    g.waveSettings.endlessMode=!practice.gauntlet&&!practice.race;
    if(practice.race){
      race.reset();
      waveStatus.parentElement.dataset.label='竞速用时';
      waveStatus.parentElement.title='暂停并查看分段成绩和敌情';
    }
    if(practice.voyage)g.waveSettings.endlessMode=false;
    if(practice.trial)g.endlessMode.active=true;
    g.challengeMode='standard';
  }
  function simulate(options,map){
    const g=gameData;
    if(practice)return;
    practice=options;
    previous={selectedMap:g.selectedMap,difficulty:g.difficulty,rogue:g.rogue,challengeMode:g.challengeMode,waveSettings:g.waveSettings,achievements:g.achievements,towerSkins:g.towerSkins};
    for(const k of ['waveSettings','achievements','towerSkins'])g[k]=structuredClone(g[k]);
    g.selectedMap=map;
    if(lab.open)lab.close();
    startGame(options.difficulty||'normal');
  }
  function leave(){
    if(!practice)return;
    if(practice.race){
      waveStatus.parentElement.dataset.label='场上怪物';
      waveStatus.parentElement.title='暂停并查看战场情报（I）';
      $('relic-list').open=false;
    }
    Object.assign(gameData,previous);practice=previous=null;
    refreshSlots();
  }
  function history(){
    try{return JSON.parse(localStorage.getItem(archiveKey)||'[]')}catch{return []}
  }
  function archive(won){
    if(practice)return;
    const g=gameData,b=fieldOps.log();
    if(b.recorded===g.currentWave)return;
    b.recorded=g.currentWave;
    atlas.finish(won);
    const rows=history();
    rows.unshift({map:mapConfigs[g.selectedMap].name,wave:g.currentWave,won,kills:g.currentGameKills,
      date:Date.now(),difficulty:getDifficultyName(g.difficulty),challenge:currentChallengeRule().name,rogue:!!g.rogue});
    try{localStorage.setItem(archiveKey,JSON.stringify(rows.slice(0,50)))}catch{}
  }
  function showHistory(){
    const rows=history();
    main.innerHTML='<h3>最近战报 · 本机保存 50 场</h3><div class="op-list"></div>';
    const list=main.querySelector('.op-list');
    if(!rows.length)list.textContent='完成一次防守后，战报将出现在这里。';
    for(const item of rows){
      const row=document.createElement('article'),title=document.createElement('strong'),sub=document.createElement('small');
      title.textContent=item.map+' · 第 '+item.wave+' 波 · '+(item.won?'防守成功':'核心失守');
      sub.textContent=[new Date(item.date).toLocaleDateString(),item.difficulty,item.challenge,item.rogue?'肉鸽':'',item.kills+' 击杀'].filter(Boolean).join(' · ');
      row.append(title,sub);list.append(row);
    }
  }
  function mapFrom(lines){
    if(!Array.isArray(lines)||!lines.length||lines.length>5)throw Error('请绘制 1–5 条路线');
    const starts=new Set(),ends=new Set();
    for(const points of lines){
      if(!Array.isArray(points)||points.length<2||points.length>216)throw Error('每条路线至少要有起点和终点');
      for(const point of points)if(!Array.isArray(point)||point.length!==2||point.some((n,i)=>!Number.isInteger(n)||n<0||n>=(i?12:18)))throw Error('坐标超出战场');
      const [x,y]=points.at(-1);
      if(x!==0&&x!==17&&y!==0&&y!==11)throw Error('核心必须位于地图最外围');
      starts.add(points[0].join());ends.add(points.at(-1).join());
    }
    const map=makeMap('自制战区','#5ad5bc',...lines);
    for(const r of map.routes){
      if(r.length<10)throw Error('每条路线至少需要 10 格');
      if(r.slice(0,-1).some(p=>ends.has([p.x,p.y].join())))throw Error('路线不能穿过核心');
      if(r.slice(1).some(p=>starts.has([p.x,p.y].join())))throw Error('路线不能穿过入口');
    }
    return map;
  }
  let lines=[[]];
  function editor(){
    main.innerHTML=`<div class="op-pair"><div><canvas id="edit-map" class="op-board"></canvas><p id="edit-msg" role="status"></p></div><div class="op-controls"><h3>路线编辑器</h3>
      <p>首次点格子放入口，再点同行或同列的拐点。最后一格是外围核心。每路至少 10 格，最多 5 路，可共用核心。</p>
      <div class="op-line"><button id="edit-undo">撤销</button><button id="edit-new">新增路线</button><button id="edit-clear">清空</button></div>
      <div class="op-line"><button id="edit-in">导入地图</button><button id="edit-out">导出地图</button></div>
      <button id="edit-play">使用地图 → 选择难度</button></div></div>`;
    const canvas=$('edit-map'),note=$('edit-msg');
    canvas.width=720;canvas.height=480;
    function paint(){
      const c=canvas.getContext('2d');
      c.fillStyle='#081727';c.fillRect(0,0,720,480);
      c.strokeStyle='#29415c';c.lineWidth=1;
      for(let i=0;i<216;i++)c.strokeRect(i%18*40,Math.floor(i/18)*40,40,40);
      const colors=['#65dfcc','#ffba80','#9db9ff','#f59adc','#c5df80'];
      lines.forEach((points,i)=>{
        const route=points.length?expandRoute(points):[];
        for(const [j,p] of route.entries()){
          const x=p.x*40+20,y=p.y*40+20;
          c.fillStyle=colors[i];c.globalAlpha=.4;c.fillRect(x-19,y-19,38,38);c.globalAlpha=1;
          if(!j||j===route.length-1){
            c.beginPath();c.arc(x,y,15,0,Math.PI*2);c.fill();
            c.fillStyle='#0a1830';c.font='bold 20px system-ui';c.textAlign='center';c.fillText(j?'核':i+1,x,y+7);
          }
        }
      });
      const r=lines.at(-1);
      note.textContent='路线 '+lines.length+' / 5　·　'+(r.length?expandRoute(r).length:0)+' 格　·　'+(r.length?'点击下一处拐点':'点选入口');
    }
    function run(fn){try{fn()}catch(e){note.textContent=e.message}}
    canvas.onclick=e=>run(()=>{
      const {x,y}=fieldOps.cell(canvas,e),r=lines.at(-1),last=r.at(-1);
      if(last&&last[0]===x&&last[1]===y)return;
      expandRoute([...r,[x,y]]);r.push([x,y]);paint();
    });
    $('edit-new').onclick=()=>run(()=>{mapFrom(lines);if(lines.length>=5)throw Error('已达到 5 条路线');lines.push([]);paint()});
    $('edit-undo').onclick=()=>{if(lines.at(-1).length)lines.at(-1).pop();else if(lines.length>1)lines.pop();paint()};
    $('edit-clear').onclick=()=>{if(confirm('清空全部路线？')){lines=[[]];paint()}};
    $('edit-out').onclick=()=>run(()=>{mapFrom(lines);fieldDownload('终极塔防-自制战区.json',{format:'td-map-1',lines})});
    $('edit-in').onclick=()=>fieldPick(65536,file=>{
      if(file.format!=='td-map-1')throw Error('请选择地图文件');
      mapFrom(file.lines);lines=file.lines;paint();
    },e=>note.textContent=e.message);
    $('edit-play').onclick=()=>run(()=>{mapConfigs.random=mapFrom(lines);gameData.selectedMap='random';lab.close();changeGameState('difficulty')});
    paint();
  }
  function training(){
    const g=gameData;
    main.innerHTML=`<div class="op-pair"><div><canvas class="op-board"></canvas><p>演练不会写入存档、成就和历史战报。开局暂停，可从预设波次布防。退出后演练进度清除。</p></div>
      <div class="op-controls"><select id="sim-map" aria-label="演练地图"></select>
      <label class="op-line">起始波次<input id="sim-wave" type="number" min="1" max="1000" value="50"></label>
      <label class="op-line">初始金币<input id="sim-gold" type="number" min="0" max="99999999" value="200000"></label>
      <label class="op-line">每波数量<input id="sim-count" type="number" min="1" max="1000" value="50"></label>
      <select id="sim-mob" aria-label="演练敌人"><option value="">自然混编 · 保留首领波</option></select>
      <select id="sim-form" aria-label="首领形态" hidden><option value="">普通首领</option></select>
      <button id="sim-play">开始演练 · 普通难度</button><p role="status"></p></div></div>`;
    const maps=$('sim-map');
    for(const [id,map] of Object.entries(mapConfigs))if(map.routes.length)maps.add(new Option(map.name,id,false,g.selectedMap===id));
    maps.onchange=()=>drawPreview(main.querySelector('canvas'),mapConfigs[maps.value]);maps.onchange();
    for(const m of g.monsterTypes)$('sim-mob').add(new Option(m.name+(m.id==='boss'?' · 每波一只':''),m.id));
    for(const form of Object.keys(atlas.forms))$('sim-form').add(new Option(form+'领主',form));
    $('sim-mob').onchange=()=>{$('sim-form').hidden=$('sim-mob').value!=='boss'};
    $('sim-play').onclick=()=>{
      if([...main.querySelectorAll('input')].some(el=>!el.value||!el.reportValidity()))return;
      simulate({wave:$('sim-wave').valueAsNumber,gold:$('sim-gold').valueAsNumber,count:$('sim-count').valueAsNumber,type:$('sim-mob').value,form:$('sim-mob').value==='boss'?$('sim-form').value:''},maps.value);
    };
  }
  const escorts=[
    {normal:4,heavy:2},{normal:4,fast:4},{fast:6,healer:2,heavy:2},
    {shield:3,carapace:4,heavy:4},{drone:5,fast:6,mech:2},{heavy:7,healer:4,sprinter:4},
    {bulwark:4,shielder:4,fast:8},{teleporter:6,sprinter:8,drone:4},{splitter:6,healer:4,heavy:10},
    {carapace:8,absorber:6,shield:4,mech:4},{drone:8,phase:8,'ice-mage':3,fast:4},
    {bulwark:5,breaker:4,healer:4,mech:6,drone:6}
  ];
  function gauntlet(){
    const g=gameData;
    main.innerHTML=`<div class="op-pair"><div><canvas class="op-board"></canvas><p>首领远征不写入存档、成就和历史战报。每波一名变体首领，伴随逐渐增强的护卫。清场后手动开下一波，完成 12 波即胜利。</p></div>
      <div class="op-controls"><h3>首领远征</h3><p>六种形态轮战两轮。第 5 波起有空中护卫，第二轮加入瞬移、分裂和破盾兵。首领抵达核心即失败。</p>
      <select id="gauntlet-map" aria-label="远征地图"></select>
      <select id="gauntlet-difficulty" aria-label="远征难度"><option value="normal">普通远征</option><option value="hard">困难远征</option><option value="hell">地狱远征</option></select>
      <button id="gauntlet-play">开始首领远征</button><p role="status"></p></div></div>`;
    const maps=$('gauntlet-map');
    for(const [id,map] of Object.entries(mapConfigs))if(map.routes.length)maps.add(new Option(map.name,id,false,g.selectedMap===id));
    maps.onchange=()=>drawPreview(main.querySelector('canvas'),mapConfigs[maps.value]);maps.onchange();
    $('gauntlet-play').onclick=()=>{
      const difficulty=$('gauntlet-difficulty').value;
      simulate({gauntlet:true,wave:1,difficulty,gold:Math.floor(gameData.difficultySettings[difficulty].initialMoney*1.35),waves:escorts.length},maps.value);
    };
  }
  function daily(){
    const d=new Date(),day=d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
    const pool=Object.values(mapConfigs).filter(m=>m!==mapConfigs.random&&m.routes.length);
    const map=pool[(day*13)%pool.length],mode=['austerity','onslaught','attrition'][day%3];
    main.innerHTML=`<div class="op-pair"><canvas class="op-board"></canvas><div class="op-controls"><h3>${map.name} · ${challengeRules[mode].name}</h3><p>${d.toLocaleDateString('zh-CN')}　普通难度 · 50 波</p><p>同一天使用相同地图、挑战和初始出怪序列。暴击和战斗中的召唤仍随机。挑战占用一个正常存档位。</p><button id="daily-play">迎接今日挑战</button></div></div>`;
    drawPreview(main.querySelector('canvas'),map);
    $('daily-play').onclick=()=>{
      lab.close();
      mapConfigs.random={...map,name:'每日 '+day+' · '+map.name,day};
      gameData.selectedMap='random';gameData.challengeMode=mode;
      gameData.waveSettings.endlessMode=false;
      const toggle=$('rogue-toggle');
      if(toggle.getAttribute('aria-pressed')==='true')toggle.click();
      changeGameState('difficulty');
      startInSlot('normal');
    };
  }
  function show(key){
    const tabs={editor:['地图编辑',editor],training:['沙盒演练',training],gauntlet:['首领远征',gauntlet],trials:['战术试炼',()=>trials.show(main)],race:['竞速防线',()=>race.show(main)],lanes:['变轨防线',()=>atlas.switchboard(main)],
      models:['进化图鉴',()=>atlas.gallery(main)],daily:['每日挑战',daily],career:['生涯档案',()=>atlas.career(main)],history:['历史战报',showHistory],voyage:['远征战役',()=>voyage.show(main)]};
    const nav=lab.querySelector('nav');nav.replaceChildren();
    for(const [id,[title]] of Object.entries(tabs)){
      const button=document.createElement('button');
      button.textContent=title;button.dataset.tab=id;button.setAttribute('aria-pressed',key===id);
      button.onclick=()=>show(id);nav.append(button);
    }
    tabs[key][1]();main.scrollTop=0;
    if(!lab.open)lab.showModal();
  }
  function init(){
    $('pause-tools').insertAdjacentHTML('beforeend','<p id="weather-note" hidden></p>');
    $('settings').insertAdjacentHTML('afterend','<button class="menu-button" id="home-workshop"><i class="fa fa-cubes"></i>战术工坊</button><button class="menu-button" id="home-daily"><i class="fa fa-calendar"></i>每日挑战</button>');
    $('home-workshop').onclick=()=>show('editor');
    $('home-daily').onclick=()=>show('daily');
    document.body.insertAdjacentHTML('beforeend','<dialog id="workshop" class="field-dialog" aria-label="战术工坊"><header><div><h2>战术工坊</h2><small>关卡设计 · 阵容演练 · 战斗记录</small></div><button aria-label="关闭">×</button></header><nav></nav><main></main></dialog>');
    lab=$('workshop');main=lab.querySelector('main');
    lab.querySelector('header button').onclick=()=>lab.close();
    document.querySelector('.map-pages').insertAdjacentHTML('beforeend','<button id="open-workshop">战术工坊 ↗</button>');
    $('open-workshop').onclick=()=>show('editor');
    $('pause-tools').insertAdjacentHTML('beforeend','<details id="relic-list" name="pause-sections"><summary>首领与遗物</summary><section></section></details>');
    $('relic-list').ontoggle=()=>{
      const section=$('relic-list').querySelector('section');
      if(practice?.voyage){voyage.brief(section);return}
      if(practice?.race){if($('relic-list').open)race.brief(section);return}
      if(practice?.gauntlet){
        section.replaceChildren();
        for(const wave of [gameData.currentWave,gameData.currentWave+1]){
          if(wave>escorts.length)break;
          const form=Object.keys(atlas.forms)[(wave-1)%6];
          const p=document.createElement('p');
          const troops=Object.entries(escorts[wave-1]).map(([id,n])=>gameData.monsterTypes.find(m=>m.id===id).name+' ×'+n);
          p.textContent='第 '+wave+' 波 · '+form+'领主。'+atlas.forms[form][1]+' 护卫有'+troops.join('、')+'。';
          section.append(p);
        }
        return;
      }
      section.textContent=gameData.rogue?'铁壁周期露出破绽，时隙半血回溯，虫母半血加速孵化。击败首领随机获得一件未持有的遗物。':'开启肉鸽模式后可遇到变体首领，击败它们可收集本局遗物。';
      if(gameData.rogue){
        const next=Math.ceil((gameData.currentWave+1)/20)*20;
        const wave=!gameData.waveSettings.endlessMode&&next>50?50:next;
        const form=Object.keys(atlas.forms)[wave===50?2:(wave/20-1)%Object.keys(atlas.forms).length];
        section.textContent='第 '+wave+' 波 · '+form+'领主。'+atlas.forms[form][1];
        for(const boss of gameData.monsters.filter(m=>m.form&&m.health>0)){
          const p=document.createElement('p');p.textContent='在场 · '+boss.form+'领主　'+atlas.forms[boss.form][1];section.append(p);
        }
      }
      for(const [id,[name,desc]] of Object.entries(relics)){
        const p=document.createElement('p');p.textContent=(gameData.rogue?.relics?.[id]?'◆ ':'◇ ')+name+' · '+desc;section.append(p);
      }
    };
  }
  function repair(t){return (t.branch==='restore'?1.45:1)*(t.mastery==='reserve'?1.25:1)}
  return {init,show,start,leave,simulate,archive,boss,advanceBoss,relic,spawn,impact,range,rate,power,repair,panel,paths,branches,mapFrom,
    validBuild,canEvolve,evolve,weather,weatherNote,weatherNotice,ambient,detail,previewLinks,
    escort:()=>practice?.gauntlet?escorts[gameData.currentWave-1]:null,
    get practice(){return practice}};
})();
