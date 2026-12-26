// 战局规则保存在 operation 中。地图模板与已入场单位的路径始终保持不变。
const operations=(()=>{
  const g=gameData,$=id=>document.getElementById(id),op=()=>g.operation;
  const mode=()=>op()?.mode||'classic',map=()=>mapConfigs[g.selectedMap];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const last=()=>mode()==='convoy'?12:mode()==='rescue'?18:0;
  const isolated=()=>mode()!=='classic'||!!op()?.sites||!!(isTestVersion&&op()?.testing);
  let backup=null,wardrobe={},brokenAt=-Infinity;
  function leave(){
    if(backup){Object.assign(g,backup);backup=null}
    if(command.fixed(mode())){
      g.waveSettings.endlessMode=op().previousEndless;
      const el=$('endless-mode-toggle');el.setAttribute('aria-pressed',String(g.waveSettings.endlessMode));
      el.textContent=g.waveSettings.endlessMode?'已启用':'已禁用';el.classList.toggle('active',g.waveSettings.endlessMode);el.classList.toggle('inactive',!g.waveSettings.endlessMode);
    }
    g.operation=null;brokenAt=-Infinity;
    $('field-choice')?.close();
  }
  function bind(){
    // 兼容旧版本含闸门的存档。闸门不再生成，载入时静默移除旧标记。
    if(Array.isArray(op()?.sites))op().sites=op().sites.filter(s=>s.id!=='gate'&&Object.hasOwn(keys,s.id));
    if(isolated()&&!frontier.practice&&!backup){
      backup={achievements:g.achievements,towerSkins:g.towerSkins};Object.assign(g,structuredClone(backup));
    }
    $('scenario').value=mode();$('site-toggle').checked=!!op()?.sites;
    reserve();wardrobe=costume();brokenAt=-Infinity;
  }
  function start(){
    const key=frontier.practice?'classic':command.selected();
    g.operation={mode:key,previousEndless:g.waveSettings.endlessMode,risks:0,autoBattle:key==='gold'&&command.autoBattle()};
    if(frontier.practice){wardrobe=costume();return}
    if($('site-toggle').checked)op().sites=sites();
    bind();
    if(command.fixed(key)){g.rogue=g.draft=null;g.waveSettings.endlessMode=false}
    if(key==='rescue'){g.currentWave=15;g.coreHealth=15}
  }
  function openings(){
    if(mode()!=='rescue')return;
    const slots=freeCells();
    for(const [i,type] of ['rapid','energy','anti-air','laser','rapid','ice'].entries()){
      const route=map().routes[i%map().routes.length],p=route[Math.floor(route.length*(.26+.12*i))];
      slots.sort((a,b)=>distance(a,p)-distance(b,p));const q=slots.shift();if(!q)break;
      g.vouchers.unshift({type,level:i===2?3:5});g.selectedTower=type;placeTower(q.x,q.y,true);
      const t=g.towers.at(-1);if(t)t.health=Math.ceil(t.maxHealth*.35);
    }
    g.selectedTower=null;updateSupportAuras();updateSkillSelection();updateGameInfo();
  }
  const hunts=[['侦察队','normal','fast',1],['钢甲军团','heavy','mech',1.7],['空袭编队','drone','heavy',2.2]];
  function choose(){
    const o=op(),w=g.currentWave+1;
    if(mode()!=='hunt'||w===1||milestone(w)||w%20===0||(!g.waveSettings.endlessMode&&w===50)||o.chosen===w)return false;
    if(!o.offer){o.offer=true;o.wasPaused=g.isPaused;if(!g.isPaused)pauseBtn.click();saveSession()}
    showOffer();return true;
  }
  function showOffer(){
    const o=op(),d=$('field-choice');if(!o?.offer||d.open)return;
    d.replaceChildren();heading(d,'第 '+(g.currentWave+1)+' 波 · 选择赏金目标','奖励限本波原生敌人，由建筑完成击杀。');
    for(const [i,[label,a,b,rate]] of hunts.entries()){
      const names=[a,b].map(id=>g.monsterTypes.find(m=>m.id===id).name);
      const btn=button(d,label+'　×'+rate+'\n'+names.join(' + '),()=>{
        if(o!==op()||!o.offer)return;
        o.chosen=g.currentWave+1;o.choice=i;o.offer=false;d.close();
        if(!o.wasPaused&&g.isPaused)pauseBtn.click();startWave();saveSession();
      });btn.prepend(unitArt.icon('enemy',a));btn.dataset.hunt=i;
    }
    d.showModal();
  }
  function before(){
    if(last()&&(g.currentWave>=last()||g.isWaveActive)){sessionNotice('守住当前波次后再出发');return true}
    return false;
  }
  function wave(){
    const o=op(),w=g.currentWave;if(!o||frontier.practice&&!frontier.practice.rewind)return;
    if(mode()==='convoy'){
      const r=map().path,stop=Math.min(r.length,Math.max(2,Math.ceil(1+(r.length-1)*(.5+.5*(w-1)/11))));
      o.route=r.slice(0,stop);sessionNotice('护送第 '+w+' 站 / 12 · 剩余 '+(r.length-stop)+' 格');
    }
    if(mode()==='hunt'&&o.chosen===w){if(o.choice)o.risks++;sessionNotice(hunts[o.choice][0]+' · 本波赏金 ×'+hunts[o.choice][3])}
    if(mode()==='gold'&&w%5===0)sessionNotice('金潮来袭 · 本波原生敌军赏金 ×6');
    if(milestone(w))sessionNotice('无尽关隘 · '+milestone(w)+'和护卫同时入场');
  }
  function milestone(w){return !frontier.practice&&g.waveSettings.endlessMode&&({150:'机械母舰',300:'熔岩泰坦',500:'终焉之眼'})[w]}
  function roster(){
    const w=g.currentWave,o=op();
    if(frontier.practice&&!frontier.practice.rewind)return;
    if(mode()==='convoy'&&w===12)return {boss:1};
    if(milestone(w))return w===150?{mech:6,healer:3}:w===300?{phalanx:8,besieger:4,drone:8}:{adaptive:12,priest:4,escort:6,drone:12};
    if(mode()==='hunt'&&o.chosen===w){
      const [,a,b]=hunts[o.choice],n=Math.min(5+w*2,50)+Math.min(60,Math.max(0,w-50));
      return {[a]:Math.ceil(n*.6),[b]:Math.floor(n*.4)};
    }
    if(mode()==='rescue')return [{heavy:12,fast:14},{drone:14,mech:8,healer:5},{shield:4,heavy:12,fast:12,drone:8}][w-16];
  }
  function formation(i){
    if(frontier.practice||!g.waveSettings.endlessMode||g.currentWave<100||i%12>2)return;
    const groups=[['heavy','phalanx','healer'],['escort','drone','drone'],['shield','mech','besieger']];
    return groups[(g.currentWave+Math.floor(i/12))%3][i%12];
  }
  function enter(m){
    const b=fieldOps.log(),seen=b.encounters??={};seen[m.type]=(seen[m.type]||0)+1;
  }
  function tag(m){if(mode()==='hunt'&&op().chosen===m.spawnWave)m.bountyRate=hunts[op().choice][3];
  }
  function payout(m,n){
    if(mode()!=='gold'||!m.isInitialMonster||n<=0)return Math.round(n*(m.bountyRate||1));
    const o=op(),w=m.spawnWave||g.currentWave;
    o.goldKills=(o.goldKills||0)+1;
    const chest=o.goldKills%25===0?250+Math.min(1250,w*10):0;
    if(chest){
      o.chestGold=(o.chestGold||0)+chest;
      if(!(o.chestAt>g.skillClock))sessionNotice('金箱开启 · +'+chest+' 金');
      o.chestAt=g.skillClock+1200;
    }
    return n*(w%5===0?6:3)+chest;
  }
  function heading(parent,title,sub){
    const h=document.createElement('h3');h.textContent=title;parent.append(h);
    if(sub){const p=document.createElement('p');p.textContent=sub;parent.append(p)}
  }
  function button(parent,label,fn,disabled=false){const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.disabled=disabled;parent.append(b);return b}
  // 部位与本体共用伤害结算，击破不会再次扣血或增加击杀。
  const parts={机械母舰:['左发射器','右发射器'],熔岩泰坦:['胸甲'],虚空巨鲸:['能量器官'],虫母:['孵化囊'],终焉之眼:['左棱镜','右棱镜','眼核']};
  function prepare(m){
    const labels=parts[m.form];m.arrival=g.skillClock;
    if(!labels)return;
    m.parts=labels.map(label=>{const hp=Math.max(1,Math.round(m.maxHealth*(labels.length===1?.24:.13)));return {label,hp,max:hp}});
    m.focusPart=-1;
  }
  function target(m){return m.parts?.[m.focusPart]?.hp>0?m.parts[m.focusPart]:m.parts?.find(p=>p.hp>0)}
  function impact(m,n){
    const p=target(m);if(!p||!n)return;
    p.hp=Math.max(0,p.hp-n);
    if(!p.hp){
      if(m.form==='虚空巨鲸'){m.barrier=0;m.veil=0}
      if(m.form==='虫母')m.eggAt=0;
      m.focusPart=-1;sessionNotice(m.form+' · '+p.label+'已击破');
    }
  }
  function focus(m){
    if(!m.parts||m.health<=0||g.gameState!=='game')return;
    if(!g.isPaused)pauseBtn.click();
    const d=$('field-choice');if(d.open)return;d.replaceChildren();
    heading(d,m.form+' · 指定攻击部位',({机械母舰:'每击破一侧减少一枚导弹，双侧击破后停火。',熔岩泰坦:'击穿胸甲后，受到的普通伤害增加 25%。',虚空巨鲸:'摧毁器官，解除护盾并阻止吞噬。',虫母:'摧毁孵化囊，停止产卵，召唤间隔翻倍。',终焉之眼:'击毁三处部位可解除屏障并停止脉冲。'})[m.form]+' 建筑直击同时损伤部位。');
    const pick=i=>{m.focusPart=i;d.close();updateBossHealthBar();sessionNotice('已更新目标 · 点击继续恢复战斗')};
    for(const [i,p] of m.parts.entries())button(d,p.label+'　'+Math.ceil(p.hp)+' / '+p.max,()=>pick(i),!p.hp);
    button(d,'自动选择弱点',()=>pick(-1));d.showModal();
  }
  function bossRow(row,m){
    if(row._boss===m)return;row._boss=m;row.classList.toggle('has-parts',!!m.parts);row.tabIndex=m.parts?0:-1;
    if(!m.parts){row.onclick=row.onkeydown=null;row.removeAttribute('role');return}
    row.setAttribute('role','button');row.title='点击指定部位';row.onclick=()=>focus(m);
    row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();focus(m)}};
  }
  function partText(m){const p=target(m);return !m.parts?'':p?'◎ '+p.label+' '+Math.ceil(100*p.hp/p.max)+'%':'部位已破'}
  function finalBoss(m){
    if(m.form!=='终焉之眼'||!target(m))return;
    const phase=m.formTime%8;m.phaseHint=phase<2?'折射屏障':phase>6?'脉冲蓄能':'凝视';
    if(m.formTime>=(m.pulseDue??8)){
      m.pulseDue=m.formTime+8;
      for(const t of g.towers)if(distance(m.position,t.position)<=4)t.jamUntil=g.skillClock+1800;
    }
  }
  function defense(m){return m.form==='熔岩泰坦'&&m.parts&&!target(m)?1.25:m.form==='终焉之眼'&&target(m)&&m.formTime%8<2?.65:1}
  const keys={ruin:['修','花 120 金修复 Lv.5 速射炮'],ore:['矿','花 180 金激活，半径 3 格内攻击伤害 +15%'],oil:['火','引爆，半径 2 格内地面敌人损失 45% 当前生命'],bridge:['桥','坍塌，半径 2 格内地面敌人停顿 3 秒'],high:['高','在此建塔，射程 +1 格'],low:['低','在此建塔，攻速 +15%'],bastion:['堡','在此建塔，受到伤害 −20%'],supply:['补','在此建塔，受到维修量 +30%'],relay:['能','在此建塔，攻击伤害 +8%']};
  function freeCells(){
    const cells=[];
    for(let y=0;y<12;y++)for(let x=0;x<18;x++)if(!g.blockedCells.has(x+','+y)&&isPathValid(x,y))cells.push({x,y});
    return cells;
  }
  function sites(){
    const cells=freeCells(),result=[],r=map().path;
    const ids=['ruin','ore','oil','bridge','high','low','bastion','supply','relay','high','low'];
    ids.forEach((id,i)=>{
      const p=r[Math.floor((.12+.72*((i*5)%ids.length)/ids.length)*(r.length-1))];
      const score=a=>distance(a,p)+result.reduce((n,q)=>n+Math.max(0,3-distance(a,q)),0)*.65;
      cells.sort((a,b)=>score(a)-score(b));const cell=cells.shift();if(!cell)return;
      result.push({...cell,id});
    });return result;
  }
  const terrain=s=>['high','low','bastion','supply','relay'].includes(s.id);
  // 放置预览只说明当前塔能得到的效果，避免把补给地块当作修理塔的输出加成。
  const siteLabels={
    high:'高地 · 射程 +1 格',low:'低地 · 攻速 +15%',bastion:'掩体 · 减伤 20%',
    supply:'补给 · 受修 +30%',relay:'能源 · 伤害 +8%',
    ruin:'遗迹 · 修复速射炮',ore:'矿脉 · 区域增伤',oil:'油桶 · 引爆',bridge:'桥梁 · 阻滞敌人'
  };
  function siteAt(cell){
    return cell&&op()?.sites?.find(s=>!s.spent&&s.x===cell.x&&s.y===cell.y);
  }
  function siteHint(s,type){
    if(!s)return '';
    if(s.active)return '矿脉供能中';
    if(type){
      const repair=type==='repair',passive=supportTowers.has(type)&&!repair;
      if(s.id==='high'&&(repair||type==='howitzer')||s.id==='low'&&passive||
          s.id==='relay'&&supportTowers.has(type)||(s.id==='bastion'||s.id==='supply')&&repair)return '此塔不受该地形加成';
      if(s.id==='low'&&type==='howitzer')return '低地 · 装填 +15%';
      if(s.id==='low'&&repair)return '低地 · 维修速度 +15%';
    }
    return siteLabels[s.id]||'';
  }
  function reserve(){for(const s of op()?.sites||[])if(!terrain(s)&&!s.spent)g.blockedCells.add(s.x+','+s.y)}
  // 多路径战局由每只新生成的怪物随机选线。只有护送玩法保留固定路线。
  function route(){return op()?.route}
  function use(s){
    const o=op();if(!o?.sites?.includes(s)||s.spent||terrain(s)||campaign.planning||s.active)return;
    const cost=s.id==='ruin'?120:s.id==='ore'?180:0;
    if(g.money<cost)return showInsufficientFunds(cost);
    if(s.id==='ore')s.active=true;
    else{
      if(s.id==='ruin'&&!recruitment.allowed('rapid'))return sessionNotice('先征召速射炮再修复');
      s.spent=true;g.blockedCells.delete(s.x+','+s.y);
      if(s.id==='ruin'){
        const old=g.selectedTower,credit={type:'rapid',level:5};g.vouchers.unshift(credit);g.selectedTower='rapid';placeTower(s.x,s.y,true);g.selectedTower=old;
        if(g.vouchers[0]===credit){g.vouchers.shift();s.spent=false;reserve();return sessionNotice('此处暂时无法修复')}
        updateSkillSelection();
      }else{
        for(const m of g.monsters)if(!m.isFlying&&m.health>0&&distance(m.position,s)<=2){
          if(s.id==='oil')damageMonster(m,m.health*.45,true,null,null,false);
          else if(m.type!=='mech')applyStun(m,m.type==='boss'?3:6);
        }
        createExplosion(s.x,s.y,2);
      }
    }
    g.money-=cost;updateSupportAuras();updateGameInfo();tools();saveSession();
    sessionNotice(keys[s.id][1]+' · 已生效');
  }
  function tap(x,y){
    const s=op()?.sites?.find(a=>a.x===x&&a.y===y&&!a.spent&&!terrain(a));if(!s)return false;
    if(s.active){sessionNotice('矿脉供能中 · 半径 3 格');return true}
    if(!g.isPaused)pauseBtn.click();
    const d=$('field-choice');d.replaceChildren();heading(d,'战场设施',keys[s.id][1]);
    button(d,'确认使用',()=>{d.close();use(s)});button(d,'取消',()=>d.close());d.showModal();return true;
  }
  const zone=t=>t.position&&(t.position.y>=6?2:0)+(t.position.x>=9?1:0);
  const endless=()=>g.waveSettings.endlessMode&&!frontier.practice;
  function tools(){
    const box=$('field-tools');if(!box)return;
    box.hidden=!op()||!op().sites&&!endless();if(box.hidden)return;
    const el=box.querySelector('section');el.replaceChildren();
    if(endless()){
      heading(el,'区域供电','每次选择一个区域，攻击塔攻速 +12%。可在暂停时切换。');
      for(const [i,label] of ['左上','右上','左下','右下','断开'].entries())button(el,(op().grid===i?'✓ ':'')+label,()=>{op().grid=i;tools();saveSession()});
    }
    if(op().sites){heading(el,'设施与地形','地图上点按设施也可操作。位置从左上角起算。');
      for(const s of op().sites)if(!s.spent)button(el,`[${s.x+1}, ${s.y+1}] ${keys[s.id][1]}${s.active?' · 已激活':''}`,()=>use(s),terrain(s)||s.active||!!campaign.planning);
    }
  }
  function controls(el,t){
    if(!endless())return;
    const cost=600;
    const ready=()=>endless()&&g.selectedTowerForInfo===t&&g.towers.includes(t)&&!campaign.planning&&t.level===MAX_TOWER_LEVEL&&t.branch;
    if(t.level===MAX_TOWER_LEVEL&&t.branch)button(el,'重选分支与专精 · '+cost+' 金',async()=>{
      if(!ready())return;
      if(g.money<cost)return showInsufficientFunds(cost);
      const branch=t.branch,mastery=t.mastery;
      const detail=[branch,mastery].filter(Boolean).map(id=>frontier.branchInfo(t.type,id)[0].split(' · ').at(-1)).join(' → ');
      if(!await showGameConfirm({title:'重选'+t.name+'的进化路线？',message:'清除「'+detail+'」，保留等级和当前耐久比例。',
        detail:'花费 '+cost+' 金币，剩余 '+Math.floor(g.money-cost).toLocaleString('zh-CN')+' 金币。',accept:'确认重选',cancel:'保留路线',accent:'danger'}))return;
      if(!ready()||branch!==t.branch||mastery!==t.mastery)return;
      if(g.money<cost)return showInsufficientFunds(cost);
      if(t.mastery==='reinforced'){const ratio=t.health/t.maxHealth;t.maxHealth=levelStats(t.baseStats,t.level).maxHealth;t.health=ratio*t.maxHealth}
      delete t.branch;delete t.mastery;
      g.money-=cost;g.gameStats.moneySpent+=cost;
      updateSupportAuras();updateGameInfo();showTowerInfo(t);saveSession();
    }).id='reset-evolution';
  }
  function rate(t){
    let r=1;
    if(op()?.grid!=null&&op().grid===zone(t)&&!supportTowers.has(t.type))r*=1.12;
    return op()?.sites?.some(s=>s.id==='low'&&s.x===t.position?.x&&s.y===t.position.y)?r*1.15:r;
  }
  function range(t){return op()?.sites?.some(s=>s.id==='high'&&s.x===t.position?.x&&s.y===t.position.y)?1:0}
  function power(t){
    if(!t.position||supportTowers.has(t.type))return 1;
    const activeOre=op()?.sites?.some(s=>s.active&&s.id==='ore'&&distance(s,t.position)<=3);
    const relay=op()?.sites?.some(s=>s.id==='relay'&&s.x===t.position.x&&s.y===t.position.y);
    return (activeOre?1.15:1)*(relay?1.08:1);
  }
  function damageReduction(t){return op()?.sites?.some(s=>s.id==='bastion'&&s.x===t.position?.x&&s.y===t.position.y)?.2:0}
  function repair(t){return op()?.sites?.some(s=>s.id==='supply'&&s.x===t.position?.x&&s.y===t.position.y)?1.3:1}
  function valid(s,m){
    const o=s.operation;if(o==null)return true;
    const index=(n,k)=>Number.isInteger(n)&&n>=0&&n<k;
    if(!Object.hasOwn(command.modes,o.mode)||o.autoBattle!=null&&typeof o.autoBattle!=='boolean'||o.choice!=null&&!index(o.choice,hunts.length)||o.offer&&o.mode!=='hunt'||o.grid!=null&&!index(o.grid,5)||o.lane!=null&&o.lane!==-1&&!index(o.lane,m.routes.length))return false;
    if((o.testing||o.reinforcements||o.testRelics)&&(!isTestVersion||!battleLab.valid(o,m)))return false;
    if(o.goldKills!=null&&(!Number.isSafeInteger(o.goldKills)||o.goldKills<0))return false;
    if(o.chestGold!=null&&(!Number.isSafeInteger(o.chestGold)||o.chestGold<0))return false;
    if(o.route&&(!Array.isArray(o.route)||o.mode!=='convoy'||o.route.length<2||o.route.some((p,i)=>p.x!==m.path[i]?.x||p.y!==m.path[i]?.y)))return false;
    if(o.sites&&(!Array.isArray(o.sites)||o.sites.length>12||o.sites.some(a=>{const legacyGate=a.id==='gate';return !index(a.x,18)||!index(a.y,12)||(!legacyGate&&!Object.hasOwn(keys,a.id))||(!legacyGate&&m.routes.some(r=>r.some(p=>p.x===a.x&&p.y===a.y)))})))return false;
    return s.monsters.every(b=>!b.parts||Array.isArray(b.parts)&&b.parts.length===parts[b.form]?.length&&b.parts.every((p,i)=>p.label===parts[b.form][i]&&p.hp>=0&&p.hp<=p.max&&Number.isFinite(p.max)));
  }
  // 外观只读取已结算的档案，随机搭配在开战前确定，不消耗战斗随机数。
  const looksKey=sessionKey+'.looks',recordKey=sessionKey+'.missions';
  function read(key){try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
  function write(key,obj){try{localStorage.setItem(key,JSON.stringify(obj))}catch{sessionNotice('本机空间不足，未保存')}}
  function archive(won){
    if(isTestVersion&&op().testing)return;
    const rows=read(recordKey),key=mode()+(op().sites?'+':'')+g.difficulty;
    const row=rows[key]??={wave:0,kills:0};row.wave=Math.max(row.wave,g.currentWave);row.kills=Math.max(row.kills,g.currentGameKills);row.won=won||!!row.won;write(recordKey,rows);
  }
  function costume(){
    const p=atlas.profile(),a=read(looksKey),skins=g.towerSkins.unlockedSkins;
    const options={pins:{},themes:{},title:a.title&&p.games?(p.best>=300?'永夜长明':p.wins?'不落要塞':'前线新星'):''};
    if(p.forms[a.form]&&Object.hasOwn(atlas.forms,a.form))options.form=a.form;
    for(const t of g.towerTypes){
      if(a.pins&&p.towers[t.id]?.games>=5)options.pins[t.id]=p.towers[t.id].games>=20?2:1;
      const id=a.themes?.[t.id];if(skins.includes(id)&&Object.hasOwn(g.towerSkins.availableSkins,id))options.themes[t.id]=id;
    }
    return options;
  }
  function skin(id){return wardrobe.themes?.[id]||g.towerSkins.currentSkin}
  function closet(el,p){
    const a=read(looksKey),skins=g.towerSkins.unlockedSkins;
    const save=()=>{write(looksKey,a);el.replaceChildren();closet(el,p)};
    const panel=document.createElement('section');panel.className='op9';el.append(panel);
    heading(panel,'出战外观','仅影响外观，下局生效。出战 5 / 20 局的建筑佩戴银 / 金标。');
    button(panel,(a.pins?'✓ ':'')+'熟练度徽标',()=>{a.pins=!a.pins;save()});
    button(panel,(a.title?'✓ ':'')+'最高生涯称号',()=>{a.title=!a.title;save()},!p.games);
    heading(panel,'首领纪念核心','经典战局中击败对应首领后解锁。');
    button(panel,(!a.form?'✓ ':'')+'原始核心',()=>{delete a.form;save()});
    for(const id of Object.keys(atlas.forms))button(panel,(a.form===id?'✓ ':'')+id,()=>{a.form=id;save()},!p.forms[id]).prepend(unitArt.icon('enemy','boss',1,'default',{form:id}));
    heading(panel,'建筑与弹药搭配',a.themes?'已混搭 '+new Set(Object.values(a.themes)).size+' 种主题':'跟随当前皮肤');
    button(panel,'随机混搭',()=>{a.themes=Object.fromEntries(g.towerTypes.map(t=>[t.id,skins[Math.floor(Math.random()*skins.length)]]));save()},skins.length<2);
    button(panel,'跟随当前皮肤',()=>{delete a.themes;save()});
    for(const i of [1,2,3]){button(panel,'保存搭配 '+i,()=>{a[i]=a.themes||Object.fromEntries(g.towerTypes.map(t=>[t.id,g.towerSkins.currentSkin]));save()});button(panel,'应用 '+i,()=>{a.themes=a[i];save()},!a[i])}
    heading(panel,'独立玩法纪录','每种难度单独保存。带「设施」的战局单列。');
    const records=read(recordKey);
    for(const k of Object.keys(command.modes))for(const ext of ['','+'])for(const diff of Object.keys(g.difficultySettings)){
      const row=records[k+ext+diff];if(row){const label=document.createElement('p');label.textContent=command.name(k)+(ext?' · 设施':'')+' · '+getDifficultyName(diff)+' · 第 '+row.wave+' 波 · 最多击杀 '+row.kills;panel.append(label)}
    }
  }
  function core(c,p,s,hp){
    const f=wardrobe.form,u=(g.skillClock-brokenAt)/550;
    if(!f&&hp>.6&&u>=1)return;
    c.save();c.translate((p.x+.5)*s,(p.y+.5)*s);
    if(f){c.strokeStyle=atlas.forms[f][0];c.lineWidth=s*.055;c.setLineDash([s*.24,s*.075]);c.beginPath();c.arc(0,0,.5*s,0,Math.PI*2);c.stroke();c.setLineDash([]);unitArt.stamp(c,'enemy','boss',0,0,s*.68,0,'default',{form:f})}
    if(hp<=.6){c.strokeStyle='#291c32';c.lineWidth=Math.max(1,s*.054);c.beginPath();c.moveTo(-.2*s,-.29*s);c.lineTo(.05*s,-.04*s);c.lineTo(-.07*s,.08*s);c.lineTo(.1*s,.28*s);if(hp<.3){c.moveTo(0,0);c.lineTo(.29*s,-.08*s)}c.stroke()}
    if(u>=0&&u<1){c.globalAlpha=1-u;c.fillStyle='#8fddff';for(let i=0;i<9;i++){c.rotate(Math.PI*2/9);c.fillRect((.53+u*.5)*s,0,.12*s,.055*s)}}c.restore();
  }
  function floor(c){
    const s=g.cellSize,scale=frontier.detail(),t=g.skillClock/1000;
    if(!op()?.sites&&(!scale||g.gameSpeed>=8))return;
    c.save();c.translate(g.gridOffset.x,g.gridOffset.y);
    if(scale&&g.gameSpeed<8){
      const theme=frontier.weather()===1?3:['tide','delta','dual'].includes(g.selectedMap)?0:['cross','fortress','maze'].includes(g.selectedMap)?2:['spiral','zigzag'].includes(g.selectedMap)?3:1;
      c.strokeStyle=['#60daf34d','#bbd68955','#f895515e','#bddfff5e'][theme];c.lineWidth=Math.max(1,s*.045);c.beginPath();
      for(let i=0;i<8*scale;i++){
        const x=((i*5.13+t*(theme===0?.55:.26))%18)*s,y=((i*3.79+1008+t*(theme===2?-.43:theme===0?0:.39))%12)*s;
        c.moveTo(x,y);if(theme===0)c.quadraticCurveTo(x+s*.18,y+s*.09,x+s*.4,y);
        else if(theme===1)c.quadraticCurveTo(x+s*.13,y+s*.08*Math.sin(t+i),x+s*.14,y-s*.08);
        else c.lineTo(x+s*.04,y+s*(theme===3?.13:-.08));
      }c.stroke();
    }
    c.font=`bold ${Math.max(10,s*.36)}px sans-serif`;c.textAlign='center';c.textBaseline='middle';
    for(const a of op()?.sites||[])if(!a.spent){const x=(a.x+.5)*s,y=(a.y+.5)*s;c.fillStyle=a.active?'#287767':terrain(a)?'#253d4c':'#302d30';c.strokeStyle=terrain(a)?'#91ceee':'#ffc277';c.lineWidth=1.5;c.beginPath();c.roundRect(x-s*.35,y-s*.35,s*.7,s*.7,s*.12);c.fill();c.stroke();c.fillStyle=c.strokeStyle;c.fillText(keys[a.id][0],x,y)}
    c.restore();
  }
  function action(c,t,x,y,s,angle,v){
    const fixed=unitArt.stationary(t.type);
    const pin=wardrobe.pins?.[t.type];
    if(pin){
      c.fillStyle=pin===2?'#ffda70':'#cedde5';
      c.fillRect(x-.35*s,y+.25*s,s*.15,s*.09);
      if(fixed)c.fillRect(x+.20*s,y+.25*s,s*.15,s*.09);
    }
    if(fixed)return; // 维修脉冲和磁场已有独立特效，固定设施没有转向炮口。
    if(v<0||v>=1||!frontier.detail()||g.gameSpeed>=8)return;
    const k=Math.sin(Math.PI*v),id=skin(t.type);c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);c.strokeStyle='#bbdeebaa';c.lineWidth=.035;
    c.beginPath();for(const sign of [-1,1]){const a=sign*(.15+.08*k);
      if(['dragon','phoenix','elemental'].includes(id)){c.moveTo(.08,a);c.quadraticCurveTo(-.28,a*2,-.32-k*.13,a)}
      else if(['crystal','galaxy','neon','rainbow'].includes(id))c.arc(0,0,.28+k*.11,sign*1.5+v,sign*1.5+v+.82);
      else{c.moveTo(.28-.18*k,a);c.lineTo(-.04-.18*k,a);c.lineTo(-.1-.18*k,a*.7)}c.stroke();c.beginPath()}
    c.restore();
  }
  function enemy(c,m,x,y,s){
    const boss=m.type==='boss',t=g.skillClock,beat=Math.sin(t*.012+m.position.x*2),hit=t-m.struckAt<115;
    const enter=boss?Math.max(0,1-(t-m.arrival)/780)||0:0,form=m.form;
    const offset=(!m.isFrozen&&!m.isStunned?beat*(m.isFlying?.043:.017):0)*s;
    if(enter){c.save();c.strokeStyle=atlas.forms[form]?.[0]||'#dfa374';c.globalAlpha=enter*.68;c.lineWidth=s*.043;c.setLineDash([s*.21,s*.11]);c.beginPath();c.arc(x,y,(.5+enter*.44)*s,0,Math.PI*2);c.stroke();c.restore()}
    c.save();c.translate(x,y+offset);c.rotate(enter*(['虚空巨鲸','机械母舰'].includes(form)?-.5:1.8)+(hit?.09:0));
    unitArt.stamp(c,'enemy',m.type,0,0,s*(1+enter*.3),0,'default',form?m:null);
    if(hit||m.health<m.maxHealth*.5){c.strokeStyle=hit?'#fff4b1':'#542937';c.lineWidth=s*.048;c.beginPath();c.moveTo(-s*.17,-s*.22);c.lineTo(s*.03,0);c.lineTo(-s*.06,s*.14);c.stroke()}
    if(m.parts)for(const [i,p] of m.parts.entries()){c.fillStyle=!p.hp?'#382d36':target(m)===p?'#ffde82':'#82d4df';c.fillRect((i-(m.parts.length-1)/2)*s*.31-s*.083,-s*.31,s*.166,s*.086)}
    if(m.marks||m.launchAt>t&&m.launchAt<t+700||m.eggAt>t&&m.eggAt<t+700||m.type==='healer'&&m.healTimer<.3){c.strokeStyle='#80e4c6';c.lineWidth=1.5;c.beginPath();c.arc(0,0,s*(.45+beat*.04),0,Math.PI*2);c.stroke()}
    c.restore();
  }
  function init(){
    document.body.insertAdjacentHTML('beforeend','<dialog class="op9" id="field-choice"></dialog>');
    const d=$('field-choice');d.oncancel=e=>{if(op()?.offer)e.preventDefault()};d.onkeydown=e=>e.stopPropagation();
    $('pause-tools').insertAdjacentHTML('beforeend','<details id="field-tools" name="pause-sections" hidden><summary>区域供电与战场设施</summary><section class="op9"></section></details>');
  }
  return {init,start,bind,leave,mode,autoBattle:()=>mode()==='gold'&&!!op()?.autoBattle,isolated,openings,before,choose,showOffer,wave,last,milestone,roster,formation,enter,tag,payout,prepare,target,impact,bossRow,partText,finalBoss,defense,route,reserve,tap,siteAt,siteHint,terrain,controls,tools,rate,range,power,damageReduction,repair,valid,archive,closet,core,skin,floor,action,enemy,broken:()=>brokenAt=g.skillClock,title:()=>wardrobe.title};
})();
