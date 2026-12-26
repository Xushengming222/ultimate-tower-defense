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
    link:['协同打击','对减速、眩晕、冰冻或中毒目标 +21%'],
    opening:['先发制人','对生命高于 75% 的目标 +30%'],
    relay:['远程中继','射程 +1 格，自身承伤降低 12%'],
    reinforced:['强化基座','最大耐久 +35%，按当前血量比例调整'],
    reserve:['耐久储备','建筑维修量额外提高 25%'],
    medic:['快速反应','维修频率 +15%，不改变每秒充盾速度']
  };
  const branchTitles={
    energy:{cadence:'三相稳压',siege:'磁芯穿甲',stalk:'临界电容'},rapid:{cadence:'双轨供弹',siege:'破盾针簇',stalk:'残弹追猎'},ice:{cadence:'连霜喷射',siege:'霜甲碎裂',stalk:'寒潮追猎'},pierce:{cadence:'贯穿导轨',siege:'攻坚弹芯',stalk:'终点狙杀'},laser:{cadence:'连续聚焦',siege:'装甲灼穿',stalk:'临界锁束'},rocket:{swarm:'蜂群分导',siege:'攻坚弹舱',ember:'灼烧弹头'},electro:{cadence:'脉冲蓄能',siege:'重甲穿击',stalk:'残能追锁'},titan:{cadence:'双级装填',siege:'破城炮芯',stalk:'末段处决'},sniper:{cadence:'快机闭锁',siege:'反器材弹',stalk:'弱点测距'},'anti-air':{cadence:'高射速控',siege:'重型拦截',stalk:'低空猎杀'},howitzer:{cadence:'快速再装填',siege:'深钻弹芯',stalk:'末段校射'},repair:{service:'双泵机组',restore:'精密维修臂'},storm:{cadence:'旋流加压',siege:'重涡弹芯',stalk:'末线压制'},magnetic:{cadence:'磁通脉冲',siege:'铁芯贯击',stalk:'临界捕获'},prism:{cadence:'多棱共振',siege:'折射重束',stalk:'弱点折光'},poison:{cadence:'连续雾化',siege:'腐蚀弹芯',stalk:'毒素追击'},shockwave:{cadence:'共振连震',siege:'重压波核',stalk:'余震追猎'},beacon:{reach:'远域信标',aura:'脉冲增益',armor:'稳固塔基'},amplifier:{reach:'广域棱镜',aura:'聚能晶阵',armor:'折射护板'},bastion:{reach:'穹顶延伸',aura:'护盾共鸣',armor:'重装壁垒'},capacitor:{cadence:'并联电容',siege:'高压炮芯',stalk:'临界放电'},glaive:{cadence:'双相回旋',siege:'重刃贯线',stalk:'返程追斩'},hunter:{cadence:'连发索敌',siege:'装甲破口',stalk:'弱点追踪'}};
  const branchSuffix={link:'协同校准',opening:'首轮过载',relay:'远域中继',reinforced:'加固挂架',medic:'急救泵组',reserve:'耐久备件'};
  const masteryProfiles={
    cadence:[['cadence_drive','双路超频','攻速额外提高 10%。','tempo'],['cadence_sync','同步点射','对减速、眩晕、冰冻或中毒目标伤害 +12%。','control']],
    siege:[['siege_breach','复合破甲','对首领和精英伤害 +18%。','heavy'],['siege_core','重芯增压','直接伤害 +8%。','damage']],
    stalk:[['stalk_finish','斩杀校准','目标生命低于 50% 时伤害 +20%。','execute'],['stalk_open','预瞄弱点','对生命高于 75% 的目标伤害 +16%。','opening']],
    reach:[['reach_long','远距增程','射程额外增加 0.75 格。','range'],['reach_focus','远端聚焦','直接伤害 +8%。','damage']],
    swarm:[['swarm_cluster','分导集束','直接伤害 +8%。','damage'],['swarm_control','目标交叉锁','对受控目标伤害 +12%。','control']],
    ember:[['ember_ignite','复燃药剂','直接伤害 +8%。','damage'],['ember_finish','灼伤追猎','目标生命低于 50% 时伤害 +20%。','execute']],
    aura:[['aura_reach','增益扩域','支援效果范围额外增加 0.75 格。','range'],['aura_power','共振增益','支援效果强度额外提高 10%。','aura']],
    armor:[['armor_wall','联防装甲','该塔受到的伤害额外降低 10%。','durability'],['armor_field','护盾共鸣','支援效果强度额外提高 10%。','aura']],
    service:[['service_cycle','快速泵送','维修频率额外提高 12%。','repair'],['service_drive','伺服超频','维修频率额外提高 10%，自身冻结时间缩短 30%。','tempo']],
    restore:[['restore_suture','精密补缀','单次建筑维修量额外提高 12%。','repair'],['restore_shell','维修护甲','刚维修的建筑减伤 10%，持续 2 秒。重复维修刷新时间，与地形、穹顶合计最多减伤 50%。','durability']],
  };
  const masteryById=Object.fromEntries(Object.values(masteryProfiles).flat().map(([id,name,desc,effect])=>[id,{name,desc,effect}]));
  const oldMastery={repair:['medic','reserve'],support:['relay','reinforced'],attack:['link','opening']};
  function branchInfo(type,id){const tower=gameData.towerTypes.find(t=>t.id===type)?.name||'炮塔',mastery=masteryById[id];if(mastery)return [tower+' · '+mastery.name,mastery.desc];const p=branches[id];return [tower+' · '+(branchTitles[type]?.[id]||branchSuffix[id]||p[0]),p[1]]}
  function paths(t){
    const second=!!t.branch;
    if(second)return (masteryProfiles[t.branch]||[]).map(p=>p[0]);
    if(t.type==='repair')return ['service','restore'];
    if(supportTowers.has(t.type))return ['reach','aura','armor'];
    if(t.type==='rocket')return ['swarm','siege','ember'];
    if(['ice','magnetic','shockwave','storm','poison'].includes(t.type))return ['cadence','reach','stalk'];
    return ['cadence','siege','stalk'];
  }
  function validBuild(t){
    if(!t.branch)return !t.mastery;
    if(t.level<20||!paths({type:t.type}).includes(t.branch))return false;
    if(!t.mastery)return true;
    if(t.level<40)return false;
    if(paths(t).includes(t.mastery))return true;
    const legacy=t.type==='repair'?oldMastery.repair:supportTowers.has(t.type)?oldMastery.support:oldMastery.attack;
    return legacy.includes(t.mastery);
  }
  function canEvolve(t,id){
    return !t.mastery&&t.level>=(t.branch?40:20)&&paths(t).includes(id);
  }
  // 单塔与整队共用一次校验和结算，强化基座保留受损比例。
  function evolve(towers,id,batch=false){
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
    for(const type of new Set(towers.map(t=>t.type))){const skill=gameData.skills.find(s=>s.id===type);if(skill){skill.level=1;gameData.skillCooldowns[type]=0}}
    if(campaign.planning)campaign.refresh();
    if(batch)return true;
    updateSupportAuras();
    updateSkillSelection();updateSkillCooldownDisplay();
    fieldOps.refreshUndo();
    soundManager.playSound('towerUpgradeSound');
    saveSession();
    return true;
  }
  function confirmEvolve(towers,id,accept){
    if(!towers.length)return;
    const [name,desc]=branchInfo(towers[0].type,id),count=towers.length;
    const prior=towers[0].branch?branchInfo(towers[0].type,towers[0].branch)[0]:'基础形态';
    const detail=prior+'  →  '+name+'\n分支技能：'+desc+'\n建筑技能等级将重置为 1 级。';
    showGameConfirm({title:'确认进化形态',message:count===1?'进化后会更换炮塔结构与专属技能。':count+' 座同类型建筑将同时进化。',detail,accept:'确认进化',cancel:'返回选择'}).then(ok=>{if(ok)accept()});
  }
  function panel(t){
    const el=$('evo-panel');
    if(!el)return;
    const sig=[t.id,t.type,t.level,t.branch,t.mastery,operations.skin(t.type),gameData.waveSettings.endlessMode].join('-');
    if(el.dataset.key===sig)return;
    el.dataset.key=sig;
    const picked=[t.branch,t.mastery].filter(Boolean);
    el.innerHTML='<strong>建筑进化</strong>';
    for(const id of picked){
      const p=document.createElement('small');p.textContent=branchInfo(t.type,id).join(' · ');el.append(p);
    }
    operations.controls(el,t);
    if(t.mastery)return;
    const lv=t.branch?40:20;
    if(t.level<lv){el.insertAdjacentHTML('beforeend','<small>Lv.'+lv+' 解锁 · 每座建筑独立选择</small>');return}
    el.insertAdjacentHTML('beforeend','<small>Lv.'+lv+' · 免费选择一次，无尽满级后可付费重选</small>');
    for(const id of paths(t).filter(id=>id!==t.branch)){
      const btn=document.createElement('button');
      btn.dataset.evolve=id;
      const [branchName,branchDesc]=branchInfo(t.type,id);
      const name=document.createElement('b'),desc=document.createElement('span');
      name.textContent=branchName;desc.textContent=branchDesc;btn.append(name,desc);
      btn.prepend(unitArt.icon('tower',t.type,t.level,operations.skin(t.type),lv===20?{branch:id}:{branch:t.branch,mastery:id}));
      btn.onclick=()=>{
        const tower=gameData.selectedTowerForInfo;
        if(!tower||!gameData.towers.includes(tower)||!!tower.branch!==(lv===40)||!canEvolve(tower,id))return;
        confirmEvolve([tower],id,()=>{if(evolve([tower],id))showTowerInfo(tower)});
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
    const emits=['beacon','amplifier','bastion'].includes(type.id);
    const radius=emits?previewRange(type,cell):0;
    for(const t of g.towers){
      const d=Math.hypot(t.position.x-cell.x,t.position.y-cell.y);
      if(t.health>0&&(emits&&d<=radius||!t.isFrozen&&!(t.movingUntil>g.skillClock)&&['beacon','amplifier','bastion'].includes(t.type)&&d<=attackRange(t)))links.push(t);
    }
    c.save();c.strokeStyle='#8ae5cf99';c.lineWidth=1.2;c.setLineDash([3,4]);c.beginPath();
    for(const t of links){
      c.moveTo(o.x+(cell.x+.5)*s,o.y+(cell.y+.5)*s);
      c.lineTo(o.x+(t.position.x+.5)*s,o.y+(t.position.y+.5)*s);
    }
    c.stroke();c.restore();
  }
  // 图鉴与战斗共享进化倍率。图鉴不读取当前关卡、遗物、天气或临时增益。
  function buildPower(t){return (t.branch==='cadence'?.94:t.branch==='aura'?1.18:1)*(masteryById[t.mastery]?.effect==='aura'?1.1:1)}
  function buildRange(t){return (t.branch==='reach'?1.5:0)+(t.mastery==='relay'?1:0)+(masteryById[t.mastery]?.effect==='range'?.75:0)}
  function buildRate(t){const effect=masteryById[t.mastery]?.effect;return (t.branch==='cadence'?1.18:t.branch==='service'?1.25:1)*(t.mastery==='medic'?1.15:effect==='tempo'?1.1:t.mastery==='service_cycle'?1.12:1)}
  function power(t){return operations.power(t)*buildPower(t)*(weather()===3&&!supportTowers.has(t.type)?1.15:1)}
  function range(t){return operations.range(t)+buildRange(t)-(weather()===2&&!supportTowers.has(t.type||t.id)?.5:0)}
  function rate(t){return operations.rate(t)*(t.jamUntil>gameData.skillClock ? .55 : 1)*buildRate(t)*(weather()===1?.92:1)}
  function buildImpact(t,m,k=1){
    if(t.branch==='siege')k*=m.isElite||['boss','mech','heavy'].includes(m.type)?1.32:.95;
    const controlled=m.isSlowed||m.isFrozen||m.isStunned||m.isPoisoned;
    if(t.branch==='stalk'&&m.health<m.maxHealth*.35)k*=1.42;
    if(t.mastery==='link'&&controlled)k*=1.21;
    if(t.mastery==='opening'&&m.health>m.maxHealth*.75)k*=1.30;
    const skill=masteryById[t.mastery];
    if(skill?.effect==='heavy'&&(m.isElite||['boss','mech','heavy'].includes(m.type)))k*=1.18;
    if(skill?.effect==='damage')k*=1.08;
    if(skill?.effect==='control'&&controlled)k*=1.12;
    if(skill?.effect==='execute'&&m.health<m.maxHealth*.5)k*=1.20;
    if(skill?.effect==='opening'&&m.health>m.maxHealth*.75)k*=1.16;
    return k;
  }
  function impact(t,m){
    let k=1;
    if(m.form==='铁壁'&&m.phaseHint==='装甲')k*=.65;
    if(m.form==='铁壁'&&m.phaseHint==='破绽')k*=1.22;
    if(!t)return k;
    k=buildImpact(t,m,k);
    const relics=inventory();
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
  function inventory(){return gameData.rogue?.relics||(isTestVersion&&gameData.operation?.testRelics)}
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
  function boss(m,forcedForm){
    const special=forcedForm||operations.milestone(m.spawnWave);
    if(!special&&!gameData.rogue&&!practice?.form&&!practice?.gauntlet)return;
    const wave=m.spawnWave,forms=Object.keys(atlas.forms).filter(id=>id!=='终焉之眼');
    m.form=special||practice?.form||(practice?.gauntlet?forms[(wave-1)%6]:forms[wave===50?2:Math.max(0,Math.floor(wave/20)-1)%forms.length]);
    m.name=m.form+'领主';m.formTime=0;
    invasion.prepare(m);operations.prepare(m);
    advanceBoss(m,0);
    sessionNotice(m.form+' · '+atlas.forms[m.form][1]);
  }
  function advanceBoss(m,dt=gameData.effectiveDeltaTime){
    m.formTime+=dt;
    atlas.advance(m);operations.finalBoss(m);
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
    const g=gameData,bag=inventory(),day=practice?.duel?.seed||practice?.race?.seed||mapConfigs[g.selectedMap].day;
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
    if(practice.duel)Object.assign(practice.duel,{carry:0,rng:practice.duel.seed,done:false,opening:null})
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
    previous={selectedMap:g.selectedMap,difficulty:g.difficulty,rogue:g.rogue,draft:g.draft,challengeMode:g.challengeMode,waveSettings:g.waveSettings,achievements:g.achievements,towerSkins:g.towerSkins};
    for(const k of ['waveSettings','achievements','towerSkins'])g[k]=structuredClone(g[k]);
    g.selectedMap=map;
    if(lab.open)lab.close();
    startGame(options.difficulty||'normal');
  }
  function rehearse(waves){
    if(practice)return;
    const g=gameData;
    previous={selectedMap:g.selectedMap,difficulty:g.difficulty,rogue:g.rogue,draft:g.draft,challengeMode:g.challengeMode,waveSettings:g.waveSettings,achievements:g.achievements,towerSkins:g.towerSkins};
    practice={rewind:true,waves};g.achievements=structuredClone(g.achievements);g.towerSkins=structuredClone(g.towerSkins);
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
    if(operations.isolated()){operations.archive(won);return}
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
    main.innerHTML=`<div class="op-pair draw-editor"><div><canvas id="edit-map" class="op-board" aria-label="手绘路线，18 列 12 行"></canvas>
      <div id="edit-counts"></div><p id="edit-msg" role="status"></p></div><div class="op-controls"><h3>路线编辑器</h3>
      <p>任选入口，横竖连线，末格为核心。每路至少 10 格。共用入口可分流，共用核心可合流。</p>
      <div class="edit-reuse"><div><b>共用入口</b><div id="edit-entries"></div></div><div><b>共用核心</b><div id="edit-cores"></div></div></div>
      <div class="op-line"><button id="edit-undo">撤销</button><button id="edit-new">新增路线</button><button id="edit-clear">清空</button></div>
      <button id="edit-play">使用地图 → 选择难度</button>
      <div class="op-line"><button id="edit-in">导入地图</button><button id="edit-out">导出地图</button></div></div></div>`;
    const canvas=$('edit-map'),note=$('edit-msg');
    canvas.width=720;canvas.height=480;
    const letter=i=>'ABCDE'[i];
    const unique=points=>[...new Map(points.map(p=>[p.join(),p])).values()];
    const same=(a,b)=>a&&a[0]===b[0]&&a[1]===b[1];
    function useStart(p){
      if(lines.at(-1).length)newLine();
      lines.at(-1).push([...p]);paint();
    }
    function connectTo(p){
      const r=lines.at(-1),[x,y]=r.at(-1);
      if(x===p[0]&&y===p[1])return;
      // 对角连接只尝试两种直角拐法，均不合法时保留原稿。
      const options=x===p[0]||y===p[1]?[[p]]:[[[p[0],y],p],[[x,p[1]],p]];
      let reason;
      for(const tail of options){
        const trial=[...lines.slice(0,-1),[...r,...tail]];
        try{mapFrom(trial)}catch(e){reason=e;continue}
        lines=trial;paint();return;
      }
      throw Error(reason.message+'，请先补一个拐点');
    }
    function reuse(list,kind,ready,action){
      const bar=$(kind==='entry'?'edit-entries':'edit-cores');
      bar.replaceChildren();
      if(!list.length){bar.textContent=kind==='entry'?'先绘制一条路线':'路线末格会成为核心';return}
      list.forEach((p,i)=>{
        const b=document.createElement('button'),isEntry=kind==='entry';
        const current=!isEntry&&same(lines.at(-1).at(-1),p);
        b.textContent=isEntry?letter(i):i+1;
        b.setAttribute('data-reuse-'+kind,i);
        b.title=(isEntry?'从入口 '+b.textContent+' 另画一路':current?'当前路线终点 · 核心 '+b.textContent:'连接到核心 '+b.textContent);
        b.setAttribute('aria-label',b.title);
        if(current)b.setAttribute('aria-current','true');
        b.disabled=!ready||current;
        b.onclick=()=>run(()=>action(p));
        bar.append(b);
      });
    }
    function paint(){
      const c=canvas.getContext('2d');
      c.fillStyle='#081727';c.fillRect(0,0,720,480);
      c.strokeStyle='#29415c';c.lineWidth=1;
      for(let i=0;i<216;i++)c.strokeRect(i%18*40,Math.floor(i/18)*40,40,40);
      const colors=['#65dfcc','#ffba80','#9db9ff','#f59adc','#c5df80'];
      const arrows=new Map();
      lines.forEach((points,i)=>{
        const route=points.length?expandRoute(points):[];
        for(const [j,p] of route.entries()){
          const x=p.x*40+20,y=p.y*40+20;
          c.fillStyle=colors[i];c.globalAlpha=.4;c.fillRect(x-19,y-19,38,38);c.globalAlpha=1;
          const back=route[j-1],next=route[j+1];
          if(!back||!next||j%3!==1)continue;
          const dx=next.x-back.x,dy=next.y-back.y;
          if(dx&&dy)continue;
          arrows.set(p.y*18+p.x,{x,y,angle:Math.atan2(dy,dx),color:colors[i]});
        }
      });
      for(const {x,y,angle,color} of arrows.values()){
        c.save();c.translate(x,y);c.rotate(angle);c.lineJoin=c.lineCap='round';
        c.beginPath();c.moveTo(-4,-7);c.lineTo(4,0);c.lineTo(-4,7);
        c.strokeStyle='#0b1a29aa';c.lineWidth=7;c.stroke();c.strokeStyle=color;c.lineWidth=3.5;c.stroke();
        c.restore();
      }
      const r=lines.at(-1),active=lines.filter(a=>a.length),n=r.length?expandRoute(r).length:0;
      const entries=unique(active.map(a=>a[0])),cores=unique(active.filter(a=>a.length>1).map(a=>a.at(-1)));
      // 路线着色完成后，每个共用端点只画一个标记。
      function marker([x,y],label,entry){
        c.save();c.translate(40*x+20,40*y+20);
        c.beginPath();
        if(entry)c.arc(0,0,16,0,Math.PI*2);else c.rect(-15,-15,30,30);
        c.fillStyle=entry?'#66efe0':'#ffcb81';c.fill();
        c.strokeStyle='#081727';c.lineWidth=2;c.stroke();
        c.fillStyle='#0a1830';c.font='bold 21px system-ui';c.textAlign='center';c.fillText(label,0,7);
        c.restore();
      }
      entries.forEach((p,i)=>marker(p,letter(i),true));
      cores.forEach((p,i)=>marker(p,i+1,false));
      $('edit-counts').textContent='入口 '+entries.length+'　·　核心 '+cores.length+'　·　路线 '+active.length+' / 5';
      const from=n?letter(entries.findIndex(p=>same(p,r[0]))):'';
      const to=r.length>1?cores.findIndex(p=>same(p,r.at(-1)))+1:'…';
      note.textContent='第 '+lines.length+' 路 · '+(!n?'点选入口':from+' → '+to+' · '+n+' 格'+(n<10?'　还需 '+(10-n)+' 格':''));
      $('edit-new').disabled=lines.length>=5;
      reuse(entries,'entry',!n||(n>=10&&lines.length<5),useStart);
      reuse(cores,'core',n>0,connectTo);
    }
    function run(fn){try{fn()}catch(e){note.textContent=e.message}}
    canvas.onclick=e=>run(()=>{
      const {x,y}=fieldOps.cell(canvas,e),r=lines.at(-1),p=[x,y];
      if(same(r.at(-1),p))return;
      if(lines.some(a=>same(a[0],p)))return useStart(p);
      if(lines.slice(0,-1).some(a=>same(a.at(-1),p))){
        if(!r.length)throw Error('核心不能作为入口，请另选一格');
        return connectTo(p);
      }
      expandRoute([...r,p]);r.push(p);paint();
    });
    function newLine(){mapFrom(lines);if(lines.length>=5)throw Error('已达到 5 条路线');lines.push([])}
    $('edit-new').onclick=()=>run(()=>{newLine();paint()});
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
  // 对照演练的战斗随机数与装饰粒子分离，两轮均以 50ms 的步长推进。
  function preparingDuel(){
    return !!practice?.duel&&gameData.isPaused&&!practice.duel.opening&&gameData.skillClock===0;
  }
  function combatRoll(){
    if(practice?.race)return race.random();
    const d=practice?.duel;
    return d?(d.rng=d.rng*16807%2147483647)/2147483647:Math.random();
  }
  function compareFrame(){
    const d=practice.duel,g=gameData,dt=g.deltaTime;
    if(g.isPaused||g.isVictory||g.isGameOver)return;
    d.opening??=g.towers.map(t=>({...t.position,type:t.type,level:t.level,invested:t.invested,
      branch:t.branch,mastery:t.mastery,targetMode:t.targetMode,guardRange:t.guardRange,squadMask:t.squadMask}));
    checkCoreAlert();
    const speed=g.gameSpeed;
    d.carry+=Math.min(400,dt*1000*speed);
    try{
      while(d.carry>=50-1e-7){
        d.carry-=50;g.deltaTime=.05;
        updateStep(true,.05);
        if(g.isPaused||g.isVictory||g.isGameOver||g.gameSpeed!==speed){d.carry=0;break}
      }
    }finally{g.deltaTime=dt}
  }
  function replayOpening(layout){
    const g=gameData;
    if(!practice?.duel||!g.isPaused||g.towers.length)return;
    // 只还原开局建筑。按原实付金额结算，保留批量升级折扣。
    for(const {x,y,type,level,invested,...settings} of layout){
      if(g.money<invested)break;
      const n=g.towers.length;
      g.selectedTower=type;placeTower(x,y,true);
      if(g.towers.length===n)break;
      const t=g.towers[n],cost=invested-t.invested;
      Object.assign(t,settings,{invested});
      upgradeBy(t,level-1);
      g.money-=cost;g.gameStats.moneySpent+=cost;
    }
    clearBuildChoice();updateSupportAuras();updateGameInfo();updateSkillSelection();
    if(isMobileVersion)syncMobileChoice();
    showBattleIntel();fieldOps.header();
    sessionNotice('沿用 A 的开局建筑 '+g.towers.length+' / '+layout.length+' 座 · 技能单独配置');
  }
  function comparison(screen,won){
    const d=practice.duel,g=gameData,b=g.gameStats;
    if(d.done)return;
    d.done=true;
    const result=[won?'守住':'失守',g.currentGameKills,g.currentGameDamageTaken,
      Object.values(b.field?.breaches||{}).reduce((n,r)=>n+r.count,0),
      b.field?.firstBreachAt==null?'未漏怪':(b.field.firstBreachAt/1000).toFixed(2)+' 秒',
      (g.skillClock/1000).toFixed(2)+' 秒',b.moneySpent,b.skillsUsed,Math.round(b.totalDamage),
      Object.values(b.field?.links||{}).reduce((n,r)=>n+r.n,0)];
    const baseline=d.baseline;
    const pin=()=>{d.baseline=result;d.layout=d.opening||[]};
    if(!baseline)pin();
    screen.querySelector('time').textContent=baseline?'方案 B':'方案 A';
    const labels=['结果','击杀','核心承伤','漏怪数','首次漏怪','战斗时长','累计花费','玩家施法','有效伤害','协同触发'];
    const panel=document.createElement('div');panel.className='sim-results';
    const cell=(s,cls='')=>{const el=document.createElement('span');el.className=cls;
      el.textContent=typeof s==='number'?s.toLocaleString('zh-CN'):s;panel.append(el)};
    cell('单波对照');cell('基准 A');cell('本次 B');
    labels.forEach((name,i)=>{
      cell(name);cell(d.baseline[i]);
      const diff=baseline&&result[i]!==baseline[i];
      cell(baseline?result[i]:'—',diff?'changed':'');
    });
    screen.querySelector('.report-map').textContent='第 '+practice.wave+' 波 · '+getDifficultyName(g.difficulty)+' · '+mapConfigs[g.selectedMap].name+' · 种子 '+d.seed;
    const footer=screen.querySelector('footer');
    const reuse=document.createElement('label');reuse.className='sim-reuse';
    const option=document.createElement('input');option.type='checkbox';
    const refresh=()=>{
      reuse.replaceChildren(option,'沿用 A 开局建筑 · '+d.layout.length+' 座 / '+d.layout.reduce((n,t)=>n+t.invested,0).toLocaleString('zh-CN')+' 金');
      reuse.hidden=!d.layout.length;
    };
    refresh();footer.before(panel,reuse);
    if(baseline){
      const replace=document.createElement('button');replace.className='sim-replace';replace.textContent='将本次 B 设为基准 A';
      replace.onclick=()=>{pin();refresh();replace.textContent='已更新，下轮将与本次对比';replace.disabled=true};
      footer.before(replace);
    }
    const home=footer.querySelector('.report-home');
    home.textContent='结束对照';home.onclick=()=>{changeGameState('menu');show('training')};
    const next=footer.lastElementChild;
    next.textContent=baseline?'再测一轮':'布置方案 B';
    next.onclick=()=>{
      const layout=option.checked?d.layout:null;
      startGame(g.difficulty);
      if(layout?.length)replayOpening(layout);
    };
  }
  function buildRoster(){
    const box=$('sim-roster'),rows=[],presets=[
      ['空中突袭',{drone:18,escort:8,fast:12}],
      ['冰封压制',{'ice-mage':8,heavy:10,healer:6,mech:6}],
      ['首领护卫',{boss:1,shielder:8,healer:4,fast:14}]
    ];
    const select=$('sim-mob'),count=$('sim-count'),form=$('sim-form'),status=box.querySelector('small');
    function read(){
      if(select.value!=='custom')return null;
      const group={};
      for(const {type,n} of rows)if(type.value)group[type.value]=(group[type.value]||0)+n.valueAsNumber;
      return group;
    }
    function refresh(){
      const group=read();
      box.hidden=!group;
      const total=Object.values(group||{}).reduce((a,b)=>a+b,0);
      for(const {type,n} of rows){
        n.disabled=!group||!type.value||type.value==='boss';
        if(type.value==='boss')n.value=1;
      }
      count.disabled=count.parentElement.hidden=!!group||select.value==='boss';
      form.hidden=select.value!=='boss'&&!group?.boss;
      const ok=total>=1&&total<=1000&&!(group?.boss>1);
      status.textContent=ok?'每波 '+total+' 只 · 交替出场，首领先行':'请配置 1～1000 只敌人，首领最多 1 只';
      status.classList.toggle('invalid',!ok);
      $('sim-play').disabled=!!group&&!ok;
    }
    for(let i=0;i<4;i++){
      const row=document.createElement('div');
      row.innerHTML='<select aria-label="第 '+(i+1)+' 组敌人"><option value="">不出场</option></select><input aria-label="第 '+(i+1)+' 组数量" type="number" min="1" max="1000" value="1">';
      const [type,n]=row.children;
      for(const m of gameData.monsterTypes)type.add(new Option(m.name,m.id));
      rows.push({type,n});box.insertBefore(row,status);
      type.onchange=()=>{if(type.value==='boss')n.value=1;refresh()};
      n.oninput=refresh;
    }
    function apply(preset){
      const values=Object.entries(preset);
      rows.forEach(({type,n},i)=>{[type.value,n.value]=values[i]||['',1]});
      refresh();
    }
    for(const [label,preset] of presets){
      const button=document.createElement('button');button.textContent=label;
      button.onclick=()=>apply(preset);box.firstElementChild.append(button);
    }
    select.onchange=refresh;apply(presets[0][1]);
    return read;
  }
  function training(){
    const g=gameData;
    main.innerHTML=`<div class="op-pair"><div><canvas class="op-board"></canvas><p>演练不会写入存档、成就和历史战报。开局暂停，可从预设波次布防。退出后演练进度清除。</p></div>
      <div class="op-controls"><select id="sim-map" aria-label="演练地图"></select>
      <select id="sim-difficulty" aria-label="演练难度"></select>
      <label class="op-line">起始波次<input id="sim-wave" type="number" min="1" max="1000" value="50"></label>
      <label class="op-line">初始金币<input id="sim-gold" type="number" min="0" max="99999999" value="200000"></label>
      <label class="op-line">每波数量<input id="sim-count" type="number" min="1" max="1000" value="50"></label>
      <select id="sim-mob" aria-label="演练敌人"><option value="">自然混编 · 保留首领波</option><option value="custom">自选混编 · 最多四组</option></select>
      <section id="sim-roster" hidden><div></div><small role="status"></small></section>
      <select id="sim-form" aria-label="首领形态" hidden><option value="">普通首领</option></select>
      <label class="op-check">单波对照演练<input type="checkbox" id="sim-compare"></label>
      <label class="op-line" id="sim-seed-row" hidden>出怪种子<input type="number" id="sim-seed" value="962" min="1" max="999999" disabled></label>
      <small id="sim-policy" hidden>每轮使用相同初始金币、地图、敌军与随机种子，结束后比较两轮。开战前拆塔全额返还。可沿用开局建筑、等级、分支与索敌，技能需重新配置。退出清除对照结果。</small>
      <button id="sim-play">开始演练</button><p role="status"></p></div></div>`;
    for(const id of Object.keys(g.difficultySettings))$('sim-difficulty').add(new Option('演练难度 · '+getDifficultyName(id),id,false,id==='normal'));
    const maps=$('sim-map');
    for(const [id,map] of Object.entries(mapConfigs))if(map.routes.length)maps.add(new Option(map.name,id,false,g.selectedMap===id));
    maps.onchange=()=>drawPreview(main.querySelector('canvas'),mapConfigs[maps.value]);maps.onchange();
    for(const m of g.monsterTypes)$('sim-mob').add(new Option(m.name+(m.id==='boss'?' · 每波一只':''),m.id));
    for(const form of Object.keys(atlas.forms))$('sim-form').add(new Option(form+'领主',form));
    const roster=buildRoster();
    $('sim-compare').onchange=()=>{
      const on=$('sim-compare').checked;
      $('sim-seed-row').hidden=$('sim-seed').disabled=$('sim-policy').hidden=!on;
      $('sim-play').textContent=on?'开始对照 · 布置方案 A':'开始演练';
    };
    $('sim-play').onclick=()=>{
      if([...main.querySelectorAll('input:enabled')].some(el=>!el.value||!el.reportValidity()))return;
      const duel=$('sim-compare').checked?{seed:$('sim-seed').valueAsNumber}:null;
      simulate({duel,difficulty:$('sim-difficulty').value,wave:$('sim-wave').valueAsNumber,
        gold:$('sim-gold').valueAsNumber,count:$('sim-count').valueAsNumber,roster:roster(),
        type:$('sim-mob').value==='custom'?'':$('sim-mob').value,form:$('sim-form').hidden?'':$('sim-form').value},maps.value);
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
  function show(key,previewType){
    const fromBook=key==='models'&&!!previewType;
    const title=fromBook?'炮塔图鉴':'战术工坊';
    lab.setAttribute('aria-label',title);
    lab.querySelector('header h2').textContent=title;
    lab.querySelector('header small').textContent=fromBook?'选择等级与进化路线，查看对应属性和技能':'关卡设计 · 阵容演练 · 战斗记录';
    lab.classList.toggle('from-book',fromBook);
    const tabs={editor:['地图编辑',editor],training:['沙盒演练',training],gauntlet:['首领远征',gauntlet],trials:['战术试炼',()=>trials.show(main)],race:['竞速防线',()=>race.show(main)],lanes:['变轨防线',()=>atlas.switchboard(main)],
      models:['进化图鉴',()=>atlas.gallery(main,previewType)],daily:['每日挑战',daily],career:['生涯档案',()=>atlas.career(main)],history:['历史战报',showHistory],voyage:['远征战役',()=>voyage.show(main)]};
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
        const p=document.createElement('p');p.textContent=(inventory()?.[id]?'◆ ':'◇ ')+name+' · '+desc;section.append(p);
      }
    };
  }
  function repair(t){return (t.branch==='restore'?1.45:1)*(t.mastery==='reserve'?1.25:1)*(t.mastery==='restore_suture'?1.12:1)}
  return {relics,inventory,init,show,start,leave,rehearse,simulate,comparison,compareFrame,combatRoll,preparingDuel,archive,boss,advanceBoss,relic,spawn,impact,range,rate,power,repair,panel,paths,branches,branchInfo,masteryProfiles,masteryById,confirmEvolve,mapFrom,
    buildPower,buildRange,buildRate,buildImpact,validBuild,canEvolve,evolve,weather,weatherNote,weatherNotice,ambient,detail,previewLinks,
    escort:()=>practice?.gauntlet?escorts[gameData.currentWave-1]:null,
    get practice(){return practice}};
})();
