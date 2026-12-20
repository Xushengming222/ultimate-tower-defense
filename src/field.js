// 战地记录只在伤害最终结算时写入，排行榜和图表按需生成。
const fieldOps=(()=>{
  const $=id=>document.getElementById(id);
  const num=n=>Math.round(n||0).toLocaleString('zh-CN');
  const fmt=n=>n>=1e8?(n/1e8).toFixed(1)+'亿':n>=1e4?(n/1e4).toFixed(1)+'万':num(n);
  const log=()=>gameData.gameStats.field??={heat:Array(216).fill(0),breaches:{},ledger:[],retired:[],player:0};
  const label=t=>gameData.towerTypes.find(b=>b.id===t.type)?.name||'建筑';
  function record(t){
    return t.record??={since:t.placedAt??0,damage:0,over:0,kills:0,healing:0,assists:0,prevented:0};
  }
  let placement=null;
  function placed(t,voucher,batch=false){
    t.placedAt=gameData.skillClock;
    record(t);
    if(!batch)remember([{t,voucher}]);
  }
  function remember(items){
    placement=gameData.isPaused&&items.length?{
      items:items.map(({t,voucher})=>({t,voucher,level:t.level})),wave:gameData.currentWave
    }:null;
    refreshUndo();
  }
  function refreshUndo(){
    const button=$('op-undo');
    if(!button)return;
    const g=gameData;
    if(!g.isPaused||!placement||g.currentWave!==placement.wave||placement.items.some(({t,level})=>
      g.skillClock!==t.placedAt||!g.towers.includes(t)||t.level!==level||t.skillActive||t.branch||
      t.health!==t.maxHealth||firing.has(t)||g.projectiles.some(p=>p.tower===t)))placement=null;
    button.hidden=!placement;
    if(placement){
      const {items}=placement,{t,voucher}=items[0];
      button.textContent=items.length>1?'撤销蓝图 · '+items.length+' 座，退回金币与额度':
        '撤销放置 · '+label(t)+'　'+(voucher?'返还建造额度':'返还 '+num(t.invested)+' 金');
    }
  }
  function undo(){
    refreshUndo();
    if(!placement)return false;
    const {items}=placement,g=gameData;
    for(const {t,voucher} of items){
      g.towers.splice(g.towers.indexOf(t),1);
      g.blockedCells.delete(t.position.x+','+t.position.y);
      if(voucher)g.vouchers.push(voucher);
      g.money+=t.invested;g.gameStats.moneySpent-=t.invested;g.gameStats.towersBuilt--;
    }
    if(items.some(i=>i.voucher)){g.vouchers.sort((a,b)=>b.level-a.level);updateVoucherLabels()}
    placement=null;refreshUndo();updateSupportAuras();updateGameInfo();updateSkillSelection();showBattleIntel();saveSession();
    sessionNotice('已撤销放置 · '+(items.length>1?items.length+' 座建筑':label(items[0].t)));
    return true;
  }
  function retire(t){
    if(!t.record)return;
    const list=log().retired;
    list.push({type:t.type,position:t.position,level:t.level,branch:t.branch,mastery:t.mastery,invested:t.invested,record:t.record,end:gameData.skillClock});
    if(list.length>128)list.shift();
  }
  function hit(m,actual,raw,type,t){
    if(!(actual>0))return;
    const book=log();
    if(m.position){
      const x=Math.round(m.position.x),y=Math.round(m.position.y);
      if(x>=0&&x<18&&y>=0&&y<12)book.heat[x+y*18]+=actual;
    }
    if(type){
      const totals=gameData.gameStats.towerDamage;
      totals[type]=(totals[type]||0)+actual;
    }else if(!t)book.player+=actual;
    if(!t)return;
    const r=record(t);
    r.damage+=actual;
    r.over+=Math.max(0,raw-actual);
    if(m.health<=0)r.kills++;
    if(t.ampSource && t.supportDamageMultiplier>1)record(t.ampSource).assists+=Math.max(0,actual-raw/t.supportDamageMultiplier);
    if(t.rateSource)record(t.rateSource).assists++;
  }
  function breach(m){
    const rows=log().breaches;
    const r=rows[m.type]??={count:0,last:0};
    r.count++;r.last=gameData.currentWave;
  }
  function wave(){
    const b=log(),p=progress(),stats=gameData.gameStats;
    const row={wave:gameData.currentWave,income:p.income,spent:stats.moneySpent};
    if(b.ledger.at(-1)?.wave===row.wave)b.ledger.pop();
    b.ledger.push(row);
    if(b.ledger.length>61)b.ledger.shift();
  }
  const monitor={on:false,frames:0,logic:0,render:0,last:0,peak:0};
  function frame(a,b,c){
    if(!monitor.on)return;
    monitor.logic+=b-a;monitor.render+=c-b;monitor.frames++;
    monitor.peak=Math.max(monitor.peak,c-a);
    if(c-monitor.last<500)return;
    const g=gameData;
    const stats=`${g.fps||'—'} FPS  ·  逻辑 ${(monitor.logic/monitor.frames).toFixed(1)} ms  ·  绘制 ${(monitor.render/monitor.frames).toFixed(1)} ms\n敌人 ${g.monsters.length}  ·  弹药 ${g.projectiles.length}  ·  特效 ${g.effects.length+g.particles.length+g.explosions.length}`;
    $('field-meter').textContent=stats+'\n单帧处理峰值 '+monitor.peak.toFixed(1)+' ms';
    monitor.last=c;monitor.frames=monitor.logic=monitor.render=monitor.peak=0;
  }
  let dialog,body,selected,tab,sort='damage';
  function header(){
    const g=gameData;
    dialog.querySelector('header small').textContent=trials.label()+
      (trials.active()?' · 强度 '+g.currentWave+' 波':'')+'  /  '+num(g.money)+' 金币';
  }
  function open(section='stats',source=null){
    if(gameData.gameState==='game'&&!gameData.isPaused)pauseBtn.click();
    selected=new Set(source?[source]:[]);
    tab=section;
    draw();
    if(!dialog.open)dialog.showModal();
  }
  function openCoverage(air,type,enemy){
    open('heat');
    coverage.mount(body,board,review,air,type,enemy);
  }
  function draw(){
    const g=gameData,live=g.gameState==='game',b=log();
    dialog.querySelector('nav').replaceChildren();
    const options={stats:'火力排行',heat:'战场复盘',...(live?{group:'编队指挥',settings:'战斗选项',plans:'布阵蓝图'}:{})};
    for(const [key,title] of Object.entries(options)){
      const btn=document.createElement('button');
      btn.textContent=title;btn.setAttribute('aria-pressed',key===tab);
      btn.onclick=()=>{tab=key;draw()};
      dialog.querySelector('nav').append(btn);
    }
    header();
    body.innerHTML='';
    body.scrollTop=0;
    if(tab==='group')return group();
    if(tab==='plans')return blueprints.show(body,board);
    if(tab==='settings')return settings();
    if(tab==='heat')return review();
    const rows=[...g.towers,...b.retired].map(t=>{
      const r=record(t),time=((t.end??g.skillClock)-r.since)/1000;
      return {...r,t,dps:time>0?r.damage/time:0,value:t.invested?r.damage*100/t.invested:0};
    }).sort((a,b)=>b[sort]-a[sort]);
    const top=Math.max(1,rows[0]?.[sort]||0);
    body.innerHTML=`<div class="op-metrics"><div>有效伤害<b>${fmt(g.gameStats.totalDamage)}</b></div><div>本局击杀<b>${num(g.currentGameKills)}</b></div><div>最高输出<b>${rows.some(r=>r.damage)?label(rows.reduce((a,b)=>a.damage>b.damage?a:b).t):'—'}</b></div></div>
      <div class="op-line"><strong>单塔贡献</strong><select aria-label="排行依据" id="op-sort"></select></div>
      <div class="op-list"></div><p>有效伤害仅计实际损失的生命。DPS 按在场游戏秒计算，免费塔未投入金币时不计性价比。旧存档从更新后开始记录，保留最近 128 座离场建筑。</p>`;
    for(const [id,name] of Object.entries({damage:'有效伤害',dps:'平均 DPS',kills:'击杀',value:'每百金币伤害',over:'溢出伤害',healing:'修复量',prevented:'减伤量'}))$('op-sort').add(new Option(name,id,false,id===sort));
    $('op-sort').onchange=e=>{sort=e.target.value;draw()};
    const list=body.querySelector('.op-list');
    if(!rows.length)list.textContent='建造第一座塔后，这里会记录它的战斗贡献。';
    for(const r of rows){
      const t=r.t,el=document.createElement('article');
      const aux=t.type==='beacon'?'加速命中 '+num(r.assists):t.type==='amplifier'?'增伤估算 '+fmt(r.assists):t.type==='bastion'?'减伤 '+fmt(r.prevented):t.type==='repair'?'修复 '+fmt(r.healing):t.type==='flame'?'解冻 '+num(r.assists):'溢出 '+fmt(r.over)+' · 每百金 '+(t.invested?fmt(r.value):'—');
      el.innerHTML=`<div><strong>${label(t)} · Lv.${t.level}</strong> <small>${t.position.x+1},${t.position.y+1} ${t.end!=null?'已离场':''}</small><b>${fmt(r[sort])}</b></div><i style="--fill:${100*r[sort]/top}%"></i><small>伤害 ${fmt(r.damage)} · DPS ${fmt(r.dps)} · 击杀 ${r.kills} · ${aux}</small>`;
      el.prepend(unitArt.icon('tower',t.type,t.level,undefined,t));
      list.append(el);
    }
  }
  function board(canvas){
    const map=mapConfigs[gameData.selectedMap];
    canvas.width=720;canvas.height=480;
    const c=canvas.getContext('2d');
    c.fillStyle='#091526';c.fillRect(0,0,720,480);
    paintRoutes(c,map,40,true);
    atlas.mark(c,map,40,gameData.currentWave,true);
    c.strokeStyle='#607d9a35';
    for(let i=0;i<216;i++)c.strokeRect(i%18*40,Math.floor(i/18)*40,40,40);
    return c;
  }
  function review(){
    const b=log(),g=gameData;
    body.innerHTML=`<div class="op-pair"><div><h3>伤害分布</h3><canvas class="op-board"></canvas><p>颜色越亮，累计有效伤害越高。点击格子查看数值。</p></div><div><h3>经济变化</h3><canvas class="op-chart" width="560" height="200"></canvas><p><em>● 收入</em>　<span style="color:#f6bd70">● 支出</span>　最近 60 波 · 按开波区间</p><h3>漏怪记录</h3><div class="op-leaks"></div></div></div>`;
    body.insertAdjacentHTML('afterbegin','<div class="atlas-tabs review-tabs"><button aria-pressed="true">伤害复盘</button><button>地面覆盖</button><button>对空覆盖</button></div>');
    const tabs=body.querySelector('.review-tabs').children;
    tabs[1].onclick=()=>coverage.mount(body,board,review,false);
    tabs[2].onclick=()=>coverage.mount(body,board,review,true);
    const canvas=body.querySelector('canvas'),c=board(canvas),max=Math.max(1,...b.heat);
    b.heat.forEach((n,i)=>{
      if(n<=0)return;
      const intensity=Math.sqrt(n/max);
      c.fillStyle=`hsla(${12+40*intensity},95%,55%,${.28+intensity*.65})`;
      c.fillRect(i%18*40+1,Math.floor(i/18)*40+1,38,38);
    });
    canvas.onclick=e=>{
      const {x,y}=cell(canvas,e);
      canvas.nextSibling.textContent=`第 ${x+1} 列 · 第 ${y+1} 行　有效伤害 ${num(b.heat[x+18*y])}`;
    };
    const chart=body.querySelector('.op-chart').getContext('2d');
    const rows=b.ledger.slice(-60).map((row,i,all)=>{
      const next=all[i+1]||{income:progress().income,spent:g.gameStats.moneySpent};
      return [next.income-row.income,next.spent-row.spent];
    });
    const peak=Math.max(1,...rows.flat());
    chart.font='20px system-ui';chart.fillStyle='#afc9e0';
    chart.fillText(num(peak),6,22);chart.fillText(trials.label(b.ledger.at(-60)?.wave||b.ledger[0]?.wave||g.currentWave),6,193);
    chart.textAlign='right';chart.fillText(trials.label(),554,193);
    for(let j=0;j<4;j++){chart.fillStyle='#253b53';chart.fillRect(0,30+j*44,560,1)}
    rows.forEach((r,i)=>r.forEach((n,k)=>{
      const w=552/Math.max(6,rows.length);
      chart.fillStyle=['#64ddcb','#f6bd70'][k];chart.fillRect(4+w*(i+.45*k),162,w*.42,-132*n/peak);
    }));
    const leaks=body.querySelector('.op-leaks');
    leaks.textContent='尚无敌人抵达核心';
    for(const [id,r] of Object.entries(b.breaches)){
      if(!leaks.children.length)leaks.textContent='';
      const line=document.createElement('div');
      line.textContent=(g.monsterTypes.find(m=>m.id===id)?.name||'敌人')+' × '+r.count+'　最近第 '+r.last+' 波';
      leaks.append(line);
    }
  }
  function cell(canvas,e){
    const r=canvas.getBoundingClientRect();
    return {x:Math.max(0,Math.min(17,Math.floor((e.clientX-r.left)*18/r.width))),y:Math.max(0,Math.min(11,Math.floor((e.clientY-r.top)*12/r.height)))};
  }
  // 每轮每塔至多补十级，按实际报价的差额分配，保留一次升十级的折扣。
  function balancePlan(towers,limit){
    const layers=Array.from({length:MAX_TOWER_LEVEL},()=>[]);
    const picks=[];
    let cost=0,levels=0;
    for(const t of towers){
      if(t.level<MAX_TOWER_LEVEL)layers[t.level].push({t,n:0,paid:0,next:towerUpgradeCost(t)});
    }
    for(const layer of layers){
      layer.sort((a,b)=>a.next-b.next);
      for(const row of layer){
        if(cost+row.next>limit)break;
        if(!row.n)picks.push(row);
        const t=row.t;
        cost+=row.next;row.paid+=row.next;row.n++;levels++;
        if(row.n<10&&t.level+row.n<MAX_TOWER_LEVEL){
          row.next=towerUpgradeCost(t,row.n+1)-row.paid;
          layers[t.level+row.n].push(row);
        }
      }
    }
    return {picks,cost,levels};
  }
  function group(){
    const g=gameData;
    body.innerHTML=`<div class="op-pair"><div><canvas class="op-board"></canvas><p>点塔增减选择，拖动框选。金色外框代表已选。操作期间战斗暂停。</p></div>
      <div class="op-controls"><div class="op-line"><strong id="op-count"></strong><button id="op-all">全选</button><button id="op-clear">清空</button></div>
      <select id="op-type" aria-label="选择同类"><option value="">按建筑类型选择…</option></select>
      <div class="op-line"><label for="op-budget">花费上限</label><input type="number" id="op-budget" min="0" step="1" value="${Math.floor(g.money)}"></div>
      <div class="op-upgrade"><button id="op-one"></button><button id="op-ten"></button></div>
      <button id="op-balance" aria-describedby="op-policy"></button>
      <small id="op-policy">优先补低等级，同级先升花费少的。每座最多升 10 级，保留十级折扣。</small>
      <select id="op-aim" aria-label="批量索敌"><option value="">统一索敌…</option></select>
      <button id="op-sell" class="op-danger"></button><p id="op-result" role="status"></p></div></div>`;
    const canvas=body.querySelector('canvas');
    let from;
    function paint(to){
      const c=board(canvas);
      for(const t of g.towers){
        const x=t.position.x*40,y=t.position.y*40;
        unitArt.drawTower(c,t.type,x+20,y+20,38,0,0,t.level,undefined,t);
        if(selected.has(t)){c.strokeStyle='#ffd078';c.lineWidth=3;c.strokeRect(x+2,y+2,36,36)}
      }
      if(to){c.fillStyle='#62ecd748';c.fillRect(40*Math.min(to.x,from.x),40*Math.min(to.y,from.y),40*(Math.abs(to.x-from.x)+1),40*(Math.abs(to.y-from.y)+1))}
    }
    function plan(n){
      const towers=[...selected].filter(t=>t.level<MAX_TOWER_LEVEL);
      return {towers,cost:towers.reduce((s,t)=>s+towerUpgradeCost(t,n),0)};
    }
    const budget=$('op-budget'),balance=$('op-balance');
    function applyPlan(picks,cost){
      const limit=budget.valueAsNumber;
      if(!g.isPaused||g.gameState!=='game'||!picks.length)return;
      if(!Number.isSafeInteger(limit)||limit<0||cost>limit||cost>g.money)return refresh('超出预算或余额，未扣款。可减少选中数量。');
      if(picks.some(({t,n,paid})=>!g.towers.includes(t)||towerUpgradeCost(t,n)!==paid))return refresh('建筑已变化，请重新确认。');
      for(const {t,n,paid} of picks){
        t.invested=(t.invested??t.price)+paid;
        upgradeBy(t,n);recordUpgrade(t);
      }
      g.money-=cost;g.gameStats.moneySpent+=cost;
      budget.value=limit-cost;
      soundManager.playSound('towerUpgradeSound');sync('已升级 '+picks.length+' 座，花费 '+num(cost)+' 金');
    }
    function previewBalance(){
      const limit=budget.valueAsNumber;
      const valid=Number.isSafeInteger(limit)&&limit>=0;
      const {picks,cost,levels}=balancePlan(selected,valid?Math.min(limit,g.money):0);
      balance.disabled=!picks.length;
      balance.textContent=!valid?'请输入非负整数预算':!selected.size?'按预算补级 · 请先选塔':
        !picks.length?([...selected].some(t=>t.level<MAX_TOWER_LEVEL)?'按预算补级 · 金币或预算不足':'已全部满级'):
        '按预算补级 · '+picks.length+' 座共升 '+levels+' 级 / '+num(cost)+' 金';
      balance.onclick=()=>applyPlan(picks,cost);
    }
    budget.oninput=previewBalance;
    const refund=()=>[...selected].reduce((s,t)=>s+towerRefund(t),0);
    function refresh(msg=''){
      paint();$('op-count').textContent='已选 '+selected.size+' / '+g.towers.length;
      $('op-result').textContent=msg;
      const aim=$('op-aim'),units=[...selected];
      aim.disabled=!units.some(supportsAim);
      for(const option of aim.options){
        if(!option.value)continue;
        const count=units.filter(t=>supportsMode(t,option.value)).length;
        option.disabled=!count;
        option.textContent=option.dataset.label+' · '+count+' 座';
      }
      for(const [id,n] of [['op-one',1],['op-ten',10]]){
        const {cost,towers}=plan(n);
        $(id).innerHTML='升级 '+n+' 级<small>'+towers.length+' 座 / '+num(cost)+' 金</small>';
        $(id).disabled=!towers.length;
        const picks=towers.map(t=>({t,n,paid:towerUpgradeCost(t,n)}));
        $(id).onclick=()=>applyPlan(picks,cost);
      }
      previewBalance();
      $('op-sell').textContent='出售 · 返还 '+num(refund())+' 金';$('op-sell').disabled=!selected.size;
    }
    function sync(msg){
      updateSupportAuras();updateGameInfo();updateSkillSelection();showBattleIntel();saveSession();
      header();
      refresh(msg);
    }
    canvas.onpointerdown=e=>{from=cell(canvas,e);canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{if(from)paint(cell(canvas,e))};
    canvas.onpointercancel=()=>{from=null;paint()};
    canvas.onpointerup=e=>{
      if(!from)return;
      const to=cell(canvas,e),single=to.x===from.x&&to.y===from.y;
      for(const t of g.towers){
        const {x,y}=t.position;
        if((x-from.x)*(x-to.x)<=0&&(y-from.y)*(y-to.y)<=0){
          if(single&&selected.has(t))selected.delete(t);else selected.add(t);
        }
      }
      from=null;refresh();
    };
    $('op-all').onclick=()=>{selected=new Set(g.towers);refresh()};
    $('op-clear').onclick=()=>{selected.clear();refresh()};
    for(const type of new Set(g.towers.map(t=>t.type)))$('op-type').add(new Option(label({type}),type));
    $('op-type').onchange=e=>{selected=new Set(g.towers.filter(t=>t.type===e.target.value));e.target.value='';refresh()};
    for(const btn of document.querySelectorAll('[data-aim]')){
      const option=new Option(btn.textContent,btn.dataset.aim);
      option.dataset.label=btn.textContent;
      $('op-aim').add(option);
    }
    $('op-aim').onchange=e=>{
      const towers=[...selected].filter(t=>supportsMode(t,e.target.value));
      if(e.target.value)for(const t of towers)t.targetMode=e.target.value;
      e.target.value='';sync('已设置 '+towers.length+' 座可索敌建筑');
    };
    $('op-sell').onclick=()=>{
      if(!selected.size||!confirm('出售选中的 '+selected.size+' 座建筑，返还 '+num(refund())+' 金币？'))return;
      g.money+=refund();
      for(const t of selected){retire(t);g.blockedCells.delete(t.position.x+','+t.position.y)}
      g.towers=g.towers.filter(t=>!selected.has(t));selected.clear();
      soundManager.playSound('sellSound');checkAchievements();sync('已出售所选建筑');
    };
    refresh();
  }
  function settings(){
    const prefs=log().prefs??={};
    body.innerHTML='<h3>关键事件自动暂停</h3><p>选择需要停下来处理的事件。继续战斗后，同一次事件不会反复触发。</p>';
    for(const [id,title] of Object.entries({boss:'首领入场',danger:'建筑触发紧急护盾',manual:'清场后等待手动开波',meter:'显示实时性能监控'})){
      if(id==='manual'&&(trials.active()||race.active()||frontier.practice?.gauntlet))continue;
      const line=document.createElement('label');
      line.className='op-check';line.textContent=title;
      const input=document.createElement('input');
      input.type='checkbox';input.checked=id==='meter'?monitor.on:!!prefs[id];
      input.onchange=()=>{
        if(id==='meter'){monitor.on=input.checked;$('field-meter').hidden=!monitor.on}
        else {
          prefs[id]=input.checked;
          if(id==='manual')updateWaveStatus();
        }
        saveSession();
      };
      line.append(input);body.append(line);
    }
    body.insertAdjacentHTML('beforeend','<p>开波与暂停选项随战局保存。手动开波时，正常间歇结束后停止充能和修复。性能监控只在当前页面开启。</p>');
  }
  let pending='';
  function alert(id,msg){if(log().prefs?.[id]&&!gameData.isPaused)pending=msg}
  function flush(){
    if(!pending)return;
    const msg=pending;pending='';
    if(gameData.gameState!=='game'||gameData.isPaused||gameData.rogue?.offer)return;
    normalSpeed();pauseBtn.click();sessionNotice(msg+' · 已暂停');
  }
  function init(){
    $('save-as').insertAdjacentHTML('afterend','<button hidden id="op-undo"></button>');
    $('op-undo').onclick=undo;
    document.body.insertAdjacentHTML('beforeend',`<dialog id="field-ops" class="field-dialog" aria-label="战术中心"><header><div><h2>战术中心</h2><small></small></div><button aria-label="关闭">×</button></header><nav></nav><main></main></dialog><output id="field-meter" hidden></output>`);
    dialog=$('field-ops');body=dialog.querySelector('main');
    dialog.onclose=()=>{selected?.clear();body.replaceChildren();refreshUndo();trials.brief()};
    dialog.querySelector('header button').onclick=()=>dialog.close();
    $('save-as').insertAdjacentHTML('afterend','<div class="op-launch"><button id="op-stats">战斗分析</button><button id="op-group">批量操作</button><button id="op-plans">布阵蓝图</button><button id="op-settings">战斗选项</button></div>');
    for(const key of ['stats','group','settings','plans'])$('op-'+key).onclick=()=>open(key);
    $('aim-panel').insertAdjacentHTML('beforebegin','<div id="evo-panel"></div><button id="op-same">选择同类建筑 · 批量操作</button>');
    $('op-same').onclick=()=>{
      const t=gameData.selectedTowerForInfo;
      closeTowerInfo();open('group',t);selected=new Set(gameData.towers.filter(o=>o.type===t.type));draw();
    };
  }
  return {init,open,openCoverage,header,log,hit,breach,wave,record,retire,monitor,frame,alert,flush,cell,placed,remember,undo,refreshUndo};
})();

// 仅在玩家选择文件后读入。文件跨设备通用，版本分区、目标槽位仍由本机控制。
function fieldDownload(name,data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function fieldPick(maxBytes,receive,error){
  const input=document.createElement('input');
  input.type='file';input.accept='.json,application/json';
  input.onchange=async()=>{
    try{
      const file=input.files[0];
      if(!file)return;
      if(file.size>maxBytes)throw Error('文件过大');
      await receive(JSON.parse(await file.text()));
    }catch(e){error(e)}
  };
  input.click();
}
const fieldEdition=document.documentElement.dataset.edition;
function fieldExport(slot){
  const data=localStorage.getItem(slotKey(slot));
  if(!data)return;
  fieldDownload('终极塔防-'+slot+'号位-第'+slots.get(slot).wave+'波.json',{format:'td-save-1',edition:fieldEdition,data});
}
function fieldValidate(file){
  if(file?.format!=='td-save-1'||file.edition!==fieldEdition||typeof file.data!=='string')throw Error('请选择同版本导出的战局文件');
  const raw=unpackLargeSave(file.data);
  const parsed=JSON.parse(raw),nodes=Array.isArray(parsed)?parsed:parsed.nodes;
  if(!Array.isArray(nodes)||nodes.length>350000||/[<>]/.test(raw))throw Error();
  // 限制引用、字段名与节点形状，避免损坏的文件改写已有进度。
  const bad=k=>typeof k!=='string'||['__proto__','constructor','prototype'].includes(k)||/[<>"'&]/.test(k);
  const check=v=>{
    if(Array.isArray(v)){if(v.length!==1||!Number.isInteger(v[0])||!nodes[v[0]])throw Error()}
    else if(typeof v==='string'){if(/[<>"'&]/.test(v)||v.length>2048)throw Error()}
    else if(v!=null&&typeof v!=='boolean'&&!Number.isFinite(v))throw Error();
  };
  for(const [keys,sample] of parsed.layouts||[]){
    if(keys.length!==sample.length||keys.some(bad))throw Error();
    sample.forEach(check);
  }
  for(const [kind,values] of nodes){
    if(!Array.isArray(values)||!['row','list','set','object','xy'].includes(kind))throw Error();
    if(kind==='object')for(const [k,v] of values){if(bad(k))throw Error();check(v)}
    else values.forEach(check);
  }
  const save=decodeSession(raw),{state:s,map}=save;
  const summary=slotSummary(save);
  if(!Object.hasOwn(mapConfigs,s.selectedMap)||!Object.hasOwn(gameData.difficultySettings,s.difficulty)||
    typeof map.name!=='string'||!/^#[0-9a-f]{6}$/i.test(map.color)||!Number.isInteger(save.nextLane)||save.nextLane<0||
    !Number.isSafeInteger(s.currentWave)||s.currentWave<1||!Number.isFinite(s.money)||s.money<0||
    !(s.coreHealth>0&&s.coreHealth<=100)||!Number.isFinite(save.now)||!Number.isFinite(s.gameStats.startTime)||
    map.gridSize.width!==18||map.gridSize.height!==12||!(map.blockedCells instanceof Set)||!Array.isArray(map.cores))throw Error();
  for(const k of ['towers','monsters','projectiles','effects','explosions','skills','playerSkills','towerTypes','monsterTypes','pendingActions'])if(!Array.isArray(s[k]))throw Error();
  if(map.rotation!==undefined&&![3,5,8].includes(map.rotation))throw Error();
  if(s.monsters.some(m=>m.form&&!Object.hasOwn(atlas.forms,m.form)))throw Error();
  const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<18&&p.y>=0&&p.y<12;
  if(!Array.isArray(map.routes)||map.routes.length>32||map.path!==map.routes[0]||map.routes.some(r=>!Array.isArray(r)||r.length<2||r.length>216||!r.every(validPoint)))throw Error();
  for(const k of ['towerTypes','monsterTypes','skills','playerSkills']){
    if(s[k].length!==gameData[k].length||gameData[k].some(item=>!s[k].some(o=>o.id===item.id)))throw Error();
  }
  for(const t of s.towers)if(!validPoint(t.position)||!s.towerTypes.some(b=>b.id===t.type)||!Number.isInteger(t.level)||t.level<1||t.level>50||!(t.fireRate>=.001)||!frontier.validBuild(t))throw Error();
  if(s.rogue?.offer&&!s.rogue.offer.every(id=>Object.hasOwn(expeditionCards,id)||contracts.some(c=>c.id===id)))throw Error();
  if(s.rogue?.task&&!Object.hasOwn(expeditionCards,s.rogue.task.id))throw Error();
  const field=s.gameStats.field;
  if(field&&(!Array.isArray(field.ledger)||!Array.isArray(field.retired)||!Array.isArray(field.heat)||field.heat.length!==216||
      !field.heat.every(Number.isFinite)||field.retired.some(t=>!validPoint(t.position)||!t.record)))throw Error();
  for(const m of s.monsters)if(!m.position||!Number.isFinite(m.position.x)||!Number.isFinite(m.position.y)||!s.monsterTypes.some(b=>b.id===m.type))throw Error();
  for(const batch of [...save.normal,...save.endless])if(!Array.isArray(batch.groups)||batch.groups.some(g=>!Array.isArray(g.queue)))throw Error();
  return summary;
}
function fieldImport(slot,dialog,note){
  fieldPick(24*1024*1024,file=>{
    if(!dialog.open||gameData.gameState==='game')return;
    const summary=fieldValidate(file);
    if(!confirm(summary.map.name+' · 第 '+summary.wave+' 波\n导入 '+slot+' 号位？'+(slots.has(slot)?'原存档会被覆盖。':'')))return;
    localStorage.setItem(slotKey(slot),file.data);
    scanSlots();openSlots('load');
    note.textContent='导入成功 · 请选择 '+slot+' 号位继续。';
  },e=>note.textContent=e.name==='QuotaExceededError'?'空间不足，原进度已保留。':'导入失败，请检查文件完整性和游戏版本。原进度已保留。');
}
