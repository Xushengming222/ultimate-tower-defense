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
      items:items.map(({t,voucher})=>({t,voucher,level:t.level,branch:t.branch,mastery:t.mastery})),wave:gameData.currentWave
    }:null;
    refreshUndo();
  }
  function refreshUndo(){
    const button=$('op-undo');
    if(!button)return;
    const g=gameData;
    if(!g.isPaused||!placement||g.currentWave!==placement.wave||placement.items.some(({t,level,branch,mastery})=>
      g.skillClock!==t.placedAt||!g.towers.includes(t)||t.level!==level||t.skillActive||t.branch!==branch||t.mastery!==mastery||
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
    if(frontier.preparingDuel()){
      gameData.gameStats.moneySpent-=towerRefund(t);
      gameData.gameStats.towersBuilt--;
      return;
    }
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
    const book=log(),rows=book.breaches;
    book.groupBreached=true;
    if(frontier.practice?.duel)book.firstBreachAt??=gameData.skillClock;
    const r=rows[m.type]??={count:0,last:0};
    const wave=m.spawnWave??gameData.currentWave;
    r.count++;r.last=Math.max(r.last,wave);
    const g=gameData,map=mapConfigs[g.selectedMap],path=monsterRoute(m);
    let lane=map.routes.indexOf(path);
    if(lane<0)lane=map.routes.findIndex(a=>a.length===path.length&&a.every((p,i)=>p.x===path[i].x&&p.y===path[i].y));
    const damage=m.type==='boss'?BOSS_CORE_DAMAGE:m.coreDamage;
    const drain=m.type==='breaker'?Math.min(25,g.coreShield):0;
    const shield=drain+Math.min(g.coreShield-drain,damage);
    const row=book.ledger.findLast(item=>item.wave===wave);
    if(row?.lost!=null){
      if(lane>=0){
        const lanes=row.lanes??=[];
        let entry=lanes.find(e=>e.lane===lane&&e.air===!!m.isFlying);
        if(!entry){entry={lane,air:!!m.isFlying,count:0};lanes.push(entry)}
        entry.count++;
      }
      row.lost++;row.shield+=shield;row.life+=Math.min(g.coreHealth,damage+drain-shield);
    }
    const history=book.impacts??=[];
    history.push({id:m.type,lane,air:!!m.isFlying,form:m.form,wave:m.spawnWave??g.currentWave,
      hp:Math.ceil(100*m.health/m.maxHealth),shield,loss:Math.min(g.coreHealth,damage+drain-shield)});
    if(history.length>32)history.shift();
  }
  function wave(){
    const b=log(),p=progress(),stats=gameData.gameStats;
    if(!gameData.isWaveActive)b.groupBreached=false;
    b.waveGroup=gameData.isWaveActive?(b.waveGroup||1)+1:1;
    const row={wave:gameData.currentWave,income:p.income,spent:stats.moneySpent,lost:0,shield:0,life:0};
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
  function refreshCurrent(){
    if(dialog?.open&&tab==='plans')draw();
  }
  function draw(){
    const g=gameData,live=g.gameState==='game',b=log();
    dialog.querySelector('nav').replaceChildren();
    const options={stats:'火力排行',heat:'战场复盘',...(live?{group:'编队指挥',orders:'战术地图',settings:'战斗选项',plans:'布阵蓝图'}:{})};
    for(const [key,title] of Object.entries(options)){
      const btn=document.createElement('button');
      btn.textContent=title;btn.setAttribute('aria-pressed',key===tab);
      btn.onclick=()=>{tab=key;draw()};
      dialog.querySelector('nav').append(btn);
    }
    header();
    body.innerHTML='';
    body.scrollTop=0;
    if(tab==='orders')return orders.show(body,board);
    if(tab==='group')return group();
    if(tab==='plans')return blueprints.show(body,board,b);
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
    links.list(body,b.links||{});
    if(b.impacts?.length){
      const last=b.impacts.at(-1),btn=document.createElement('button');
      btn.className='impact-jump';btn.textContent='最近受击 · '+(last.form||g.monsterTypes.find(m=>m.id===last.id)?.name||'敌人')+'　查看路线与补防建议 ↗';
      btn.onclick=()=>{tab='heat';draw()};body.prepend(btn);
    }
    const list=body.querySelector('.op-list');
    if(!rows.length)list.textContent='建造第一座塔后，这里会记录它的战斗贡献。';
    for(const r of rows){
      const t=r.t,el=document.createElement('article');
      const aux=t.type==='beacon'?'加速命中 '+num(r.assists):t.type==='amplifier'?'增伤估算 '+fmt(r.assists):t.type==='bastion'?'减伤 '+fmt(r.prevented):t.type==='repair'?'修复 '+fmt(r.healing):'溢出 '+fmt(r.over)+' · 每百金 '+(t.invested?fmt(r.value):'—');
      el.innerHTML=`<div><strong>${label(t)} · Lv.${t.level}</strong> <small>${t.position.x+1},${t.position.y+1} ${t.end!=null?'已离场':''}</small><b>${fmt(r[sort])}</b></div><i style="--fill:${100*r[sort]/top}%"></i><small>伤害 ${fmt(r.damage)} · DPS ${fmt(r.dps)} · 击杀 ${r.kills} · ${aux}</small>`;
      el.prepend(unitArt.icon('tower',t.type,t.level,operations.skin(t.type),t));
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
  function impacts(rows){
    if(!rows?.length)return;
    const map=mapConfigs[gameData.selectedMap],card=document.createElement('section');
    card.className='op-impact';
    card.innerHTML='<div class="op-line"><strong>核心受击</strong><select aria-label="回看最近受击"></select></div><div class="impact-body"><div><b></b><p></p><small></small></div><button>检查路线</button></div>';
    const select=card.querySelector('select'),action=card.querySelector('button');
    const list=rows.slice().reverse();
    for(const r of list){
      const unit=gameData.monsterTypes.find(m=>m.id===r.id);
      const name=r.form?r.form+'领主':unit?.name||'敌人';
      select.add(new Option('第 '+r.wave+' 波 · '+name+' · '+(r.air?'空中':'地面'),select.length));
    }
    function inspect(){
      const r=list[select.selectedIndex],route=map.routes[r.lane],goal=route?.at(-1);
      const core=goal&&map.cores.findIndex(p=>p.x===goal.x&&p.y===goal.y)+1;
      const title=card.querySelector('b');
      title.textContent=(core?String.fromCharCode(65+r.lane)+' 线 → '+core+' 号核心　':'')+'护盾 −'+Math.round(r.shield)+'　生命 −'+Math.round(r.loss);
      const report=route&&coverage.analyze(route,r.air,gameData.towers);
      const gap=report?Math.max(0,report.total-report.covered):0;
      card.querySelector('p').textContent='抵达时剩余生命 '+r.hp+'%'+(report?' · 当前'+(gap>.01?'未覆盖 '+Number(gap.toFixed(1))+' 格':'射程覆盖全线'):'');
      const [type,hint]=enemyBrief.counter(r.id)||['energy','优先加固出口。'];
      const counter=gameData.towerTypes.find(t=>t.id===type);
      const detail=Object.hasOwn(atlas.forms,r.form)?atlas.forms[r.form][1]:hint;
      card.querySelector('small').textContent=(counter?.name||'补防')+' · '+detail;
      action.disabled=!route;action.textContent=r.air?'查看航线 ↗':'查看道路 ↗';
      action.onclick=()=>coverage.mount(body,board,review,r.air,type,undefined,r.lane);
    }
    select.onchange=inspect;inspect();
    body.querySelector('.review-tabs').after(card);
  }
  function finishGroup(){
    const p=progress();
    for(const row of log().ledger){
      if(row.wave>p.cleared&&row.lost!=null)row.kills=p.kills[row.wave]||0;
    }
  }
  function waveReview(book){
    const details=document.createElement('details');
    details.className='wave-review';
    details.innerHTML='<summary>逐波记录</summary><div class="op-line"><small></small><button aria-pressed="false">只看漏怪</button></div><div class="wave-list"></div><p>击杀和漏怪按出生波次统计，包含召唤物。金币收支按开波时间划分，连波奖励记在清场所在波。旧记录缺失的数据用 — 标记。</p>';
    const button=details.querySelector('button'),list=details.querySelector('.wave-list');
    const rows=book.ledger.slice(-60),p=progress();
    function drawRows(){
      const only=button.getAttribute('aria-pressed')==='true';
      list.replaceChildren();
      const first=rows.find(r=>r.lost>0);
      details.querySelector('small').textContent='近 '+rows.length+' 波'+(first?' · 首次漏怪在第 '+first.wave+' 波':'');
      for(let i=rows.length-1;i>=0;i--){
        const r=rows[i],next=rows[i+1]||{income:p.income,spent:gameData.gameStats.moneySpent};
        if(only&&!r.lost)continue;
        const line=document.createElement('div');
        const kills=r.kills??(r.lost==null?'—':p.kills[r.wave]||0);
        const loss=n=>n==null?'—':num(n);
        line.className=r.lost?'wave-loss':'';
        const heading=document.createElement('strong'),count=document.createElement('span'),stats=document.createElement('small');
        heading.textContent=trials.label(r.wave);
        count.textContent='击杀 '+kills+' · 漏怪 '+loss(r.lost);
        stats.textContent='盾 −'+loss(r.shield)+'　生命 −'+loss(r.life)+'　金币 +'+num(next.income-r.income)+' / −'+num(next.spent-r.spent);
        line.append(heading,count,stats);
        if(r.lanes?.length){
          const routes=document.createElement('div');
          routes.className='wave-routes';
          for(const {lane,air,count} of r.lanes.slice().sort((a,b)=>b.count-a.count)){
            if(!mapConfigs[gameData.selectedMap].routes[lane])continue;
            const link=document.createElement('button');
            link.textContent=String.fromCharCode(65+lane)+' 线 · '+(air?'空中':'地面')+' ×'+count+' ↗';
            link.onclick=()=>{
              const top=list.scrollTop;
              coverage.mount(body,board,()=>{
                review();
                const restored=body.querySelector('.wave-review');
                restored.open=true;
                restored.querySelector('button').setAttribute('aria-pressed',String(only));
                restored.addEventListener('toggle',()=>{
                  restored.scrollIntoView({block:'nearest'});
                  restored.querySelector('.wave-list').scrollTop=top;
                },{once:true});
              },air,undefined,undefined,lane);
              body.querySelector('.review-tabs')?.scrollIntoView({block:'nearest'});
            };
            routes.append(link);
          }
          line.append(routes);
        }
        list.append(line);
      }
      if(!list.childElementCount)list.textContent=only?'没有符合条件的漏怪记录':'暂无波次记录';
    }
    button.onclick=()=>{button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));drawRows()};
    details.ontoggle=()=>{if(details.open)drawRows()};
    body.querySelector('.review-tabs').after(details);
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
    waveReview(b);
    impacts(b.impacts);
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
  function isRearGuard(t){return t.type==='sniper'||t.type==='laser'||t.type==='titan'}
  function group(){
    const g=gameData;
    // 切换到蓝图页撤销部署后，旧选区可能仍指向已移除的塔。
    selected=new Set(g.towers.filter(t=>selected.has(t)));
    body.innerHTML=`<div class="op-pair op-command"><div><canvas class="op-board" aria-label="点按或框选建筑"></canvas>
      <p class="op-caption">点按增减，拖动框选。金框为已选，青色菱形表示可进化。</p>
      <div id="op-squads" aria-label="战局编队"></div><div id="op-squad-stats" aria-live="polite"></div>
      <div class="op-guard"><div><strong>后卫回防</strong><small>狙击炮、激光炮、泰坦炮优先拦截离核心最近的敌人。</small></div>
        <button id="op-guard"></button></div><small role="status" id="op-squad-note"></small></div>
      <div class="op-controls"><div class="op-line"><strong id="op-count"></strong><button id="op-all">全选</button><button id="op-clear">清空</button></div>
      <select id="op-type" aria-label="选择同类"><option value="">按建筑类型选择…</option></select>
      <div class="op-line"><label for="op-budget">花费上限</label><input type="number" id="op-budget" min="0" step="1" value="${Math.floor(g.money)}"></div>
      <div class="op-upgrade"><button id="op-one"></button><button id="op-ten"></button></div>
      <button id="op-balance" aria-describedby="op-policy"></button>
      <small id="op-policy">优先补低等级，同级先升花费少的。每座最多升 10 级，保留十级折扣。</small>
      <select id="op-aim" aria-label="批量索敌"><option value="">统一索敌…</option></select>
      <details id="op-evolution"><summary></summary><div id="op-paths"></div></details>
      <button id="op-sell" class="op-danger"></button><p id="op-result" role="status"></p></div></div>`;
    const canvas=body.querySelector('canvas');
    let from,guardUndo=null;
    const squads=$('op-squads'),note=$('op-squad-note'),guard=$('op-guard');
    const ready=t=>!t.mastery&&t.level>=(t.branch?40:20);
    // 在塔上记录三个独立标记。拆除后重建不会继承旧编队。
    for(const [index,name] of ['A','B','C'].entries()){
      const mask=1<<index;
      const box=document.createElement('div');
      box.innerHTML='<button data-squad="'+name+'"></button><button data-store="'+name+'"></button>';
      squads.append(box);
      const [recall,store]=box.children;
      recall.title='召回 '+name+' 队（键盘 '+(index+1)+'）';
      store.title='保存当前选区到 '+name+' 队（Shift+'+(index+1)+'）';
      recall.onclick=()=>{
        selected=new Set(g.towers.filter(t=>t.squadMask&mask));refresh();
        note.textContent='已选中 '+name+' 队的 '+selected.size+' 座建筑。';
      };
      store.onclick=async()=>{
        if(!g.isPaused||g.gameState!=='game')return;
        const count=g.towers.filter(t=>t.squadMask&mask).length;
        if(count){
          const picks=new Set(selected);
          const ok=await showGameConfirm({title:(picks.size?'更新':'清空')+name+' 队？',
            message:picks.size?'将 '+name+' 队从原来的 '+count+' 座改为选中的 '+picks.size+' 座。':'移除 '+name+' 队的 '+count+' 个编队标记。',
            detail:'场上的建筑和其他编队不受影响。',accept:picks.size?'更新编队':'清空编队',cancel:'保留编队',accent:'danger'});
          if(!ok||!store.isConnected||!dialog.open||!g.isPaused||g.gameState!=='game'||picks.size!==selected.size||
            [...picks].some(t=>!selected.has(t)||!g.towers.includes(t)))return;
        }
        for(const t of g.towers){
          if(selected.has(t))t.squadMask=(t.squadMask||0)|mask;
          else if(t.squadMask&mask)t.squadMask&=~mask;
        }
        saveSession();refresh();
        note.textContent=selected.size?'已将 '+selected.size+' 座建筑编入 '+name+' 队。':'已清空 '+name+' 队。';
      };
    }
    guard.onclick=()=>{
      if(!g.isPaused||g.gameState!=='game')return;
      const reverting=!!guardUndo;
      const changes=guardUndo||g.towers.filter(t=>isRearGuard(t)&&t.targetMode!=='core').map(t=>[t,t.targetMode||'nearest']);
      for(const [t,mode] of changes)t.targetMode=reverting?mode:'core';
      guardUndo=reverting?null:changes;
      saveSession();refresh();
      note.textContent=reverting?'已恢复后卫各自的索敌方式。':changes.length+' 座后卫已回防。当前选区不变。';
    };
    guard.title='将后卫塔改为离核心最近优先（G）';
    function squadStatus(){
      note.textContent='';
      const statLines=[];
      for(const [i,box] of [...squads.children].entries()){
        const [recall,store]=box.children;
        const members=g.towers.filter(t=>t.squadMask&(1<<i));
        const same=members.length===selected.size&&members.every(t=>selected.has(t));
        recall.textContent=recall.dataset.squad+' 队 · '+(members.length||'空');
        recall.disabled=!members.length;
        recall.setAttribute('aria-pressed',String(same&&members.length>0));
        store.textContent=!selected.size?'清空队伍':same?'已编入':members.length?'替换为所选':'编入所选';
        store.disabled=same;
        if(members.length){
          const hp=members.reduce((s,t)=>s+(t.maxHealth?Math.max(0,t.health/t.maxHealth):1),0)/members.length;
          const damage=members.reduce((s,t)=>s+(t.record?.damage||0),0);
          statLines.push('<span class="op-squad-stat squad-'+String.fromCharCode(65+i)+'"><b>'+String.fromCharCode(65+i)+'</b> '+members.length+' 座 · 耐久 '+Math.round(hp*100)+'% · 伤害 '+num(damage)+'</span>');
        }else statLines.push('<span class="op-squad-stat squad-'+String.fromCharCode(65+i)+'"><b>'+String.fromCharCode(65+i)+'</b> 空队</span>');
      }
      $('op-squad-stats').innerHTML=statLines.join('');
      const n=g.towers.filter(t=>isRearGuard(t)&&t.targetMode!=='core').length;
      guard.disabled=!guardUndo&&!n;
      guard.textContent=guardUndo?'撤回命令':n?'回防 '+n+' 座':g.towers.some(isRearGuard)?'已回防':'无后卫';
    }
    function evolution(units){
      const details=$('op-evolution'),list=$('op-paths'),eligible=units.filter(ready);
      details.querySelector('summary').textContent='同种建筑批量选分支 · '+eligible.length+' 座可选';
      list.replaceChildren();
      if(!eligible.length){list.textContent='选中 20 级建筑解锁分支，已有分支的 40 级建筑可选专精。';return}
      const options=new Map();
      for(const t of eligible)for(const id of frontier.paths(t)){
        const key=t.type+'|'+id;
        if(!options.has(key))options.set(key,{id,towers:[]});
        options.get(key).towers.push(t);
      }
      for(const {id,towers} of options.values()){
        const [name,desc]=frontier.branchInfo(towers[0].type,id),btn=document.createElement('button');
        btn.dataset.path=id;
        btn.innerHTML='<b>'+(towers[0].branch?'40':'20')+' 级 · '+name+'</b><em>批量应用 · '+towers.length+' 座同类建筑</em><small>'+desc+'</small>';
        btn.onclick=()=>{
          if(!g.isPaused||g.gameState!=='game')return;
          const counts=new Map();
          for(const t of towers)counts.set(label(t),(counts.get(label(t))||0)+1);
          const names=[...counts].map(([s,n])=>s+' × '+n).join('、');
          frontier.confirmEvolve(towers,id,()=>{
            if(!frontier.evolve(towers,id))return refresh('所选建筑已变化，请重新选择。');
            showBattleIntel();refresh('已为 '+towers.length+' 座建筑选择「'+name+'」。');
          });
        };
        list.append(btn);
      }
    }
    function paint(to){
      const c=board(canvas);
      for(const t of g.towers){
        const x=t.position.x*40,y=t.position.y*40;
        unitArt.drawTower(c,t.type,x+20,y+20,38,0,0,t.level,undefined,t);
        if(selected.has(t)){c.strokeStyle='#ffd078';c.lineWidth=3;c.strokeRect(x+2,y+2,36,36)}
        if(ready(t)){
          c.save();c.translate(x+30,y+10);c.rotate(Math.PI/4);
          c.fillStyle='#071d28';c.fillRect(-6,-6,12,12);
          c.fillStyle='#73ffe5';c.fillRect(-4,-4,8,8);c.restore();
        }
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
      squadStatus();evolution(units);refreshOrders();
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
    let endCell;
    canvas.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;endCell=null;from=cell(canvas,e);canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{
      if(!from||!e.isPrimary)return;
      const to=cell(canvas,e);
      if(to.x===endCell?.x&&to.y===endCell?.y)return;
      endCell=to;paint(to);
    };
    canvas.onpointercancel=()=>{from=null;paint()};
    canvas.onpointerup=e=>{
      if(!from||!e.isPrimary)return;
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
    const refreshOrders=orders.group($('op-evolution'),()=>selected,sync);
    $('op-aim').onchange=e=>{
      const towers=[...selected].filter(t=>supportsMode(t,e.target.value));
      if(guardUndo&&towers.some(isRearGuard))guardUndo=null;
      if(e.target.value)for(const t of towers)t.targetMode=e.target.value;
      e.target.value='';sync('已设置 '+towers.length+' 座可索敌建筑');
    };
    $('op-sell').onclick=async()=>{
      if(!selected.size||!g.isPaused||g.gameState!=='game')return;
      const picks=[...selected],value=refund(),high=picks.filter(t=>t.level>=20).length;
      const ok=await showGameConfirm({title:'出售 '+picks.length+' 座建筑？',
        message:'返还 '+num(value)+' 金币，出售后共 '+num(g.money+value)+' 金币。',
        detail:(high?'其中有 '+high+' 座达到 20 级或以上。':'')+'出售后无法撤销。',
        accept:'确认出售',cancel:'取消',accent:'danger'});
      if(!ok||!canvas.isConnected||!dialog.open||!g.isPaused||g.gameState!=='game')return;
      if(picks.length!==selected.size||picks.some(t=>!selected.has(t)||!g.towers.includes(t))||value!==refund()){
        refresh('选区或价格已变化，请重新确认。');return;
      }
      if(guardUndo&&guardUndo.some(([t])=>selected.has(t)))guardUndo=null;
      g.money+=value;
      for(const t of selected){retire(t);g.blockedCells.delete(t.position.x+','+t.position.y)}
      g.towers=g.towers.filter(t=>!selected.has(t));selected.clear();
      soundManager.playSound('sellSound');checkAchievements();sync('已出售所选建筑');
    };
    refresh();
  }
  function waveDelay(){
    const g=gameData,seconds=g.gameStats.field?.prefs?.breakSeconds;
    return !frontier.practice&&[1,3,5,10,15].includes(seconds)?seconds*1000:g.waveDelay;
  }
  function autoWave(){
    if(operations.last())return;
    const g=gameData,b=g.gameStats.field,p=b?.prefs;
    if(!p?.chain||b.groupBreached||p.manual||frontier.practice||!g.isWaveActive||g.isPaused||g.isGameOver||
       g.isVictory||g.rogue?.offer||pending||g.coreHealth<=0||g.gameState!=='game')return;
    if(![2,3].includes(p.chain)||(b.waveGroup||1)>=p.chain||g.monstersSpawned<g.totalMonstersInWave||
       !g.monsters.length||g.monsters.length>([1,3,5,10].includes(p.tail)?p.tail:3))return;
    const next=g.currentWave+1;
    if(next%20===0||next===g.waveSettings.bossWave||(!g.waveSettings.endlessMode&&next>=CAMPAIGN_WAVES)||
       g.currentWave%20===0||((g.rogue||g.draft)&&g.currentWave%5===0)||selectingTarget()||coreThreat()||
       g.monsters.some(m=>m.type==='boss'||m.health<=0))return;
    startWave();
  }
  function waveOptions(prefs){
    const box=document.createElement('section');
    box.className='wave-options';
    box.innerHTML='<h3>开波节奏</h3><div></div><small></small>';
    body.prepend(box);
    function choice(key,title,values,fallback){
      const label=document.createElement('label'),select=document.createElement('select');
      select.id='wave-'+key;label.textContent=title;
      for(const [v,name] of values)select.add(new Option(name,v,false,(prefs[key]??fallback)===v));
      select.onchange=()=>{prefs[key]=Number(select.value);refresh();lastWaveLabel='';updateWaveStatus();saveSession()};
      label.append(select);box.querySelector('div').append(label);
      return select;
    }
    const chain=choice('chain','自动提前',[[0,'关闭'],[2,'每组 2 波'],[3,'每组 3 波']],0);
    const tail=choice('tail','场上剩余',[1,3,5,10].map(n=>[n,n+' 只以内']),3);
    const rest=choice('breakSeconds','清场间歇',[1,3,5,10,15].map(n=>[n,n+' 秒']),5);
    function refresh(){
      chain.disabled=rest.disabled=!!prefs.manual;
      tail.disabled=!!prefs.manual||!Number(chain.value);
      box.querySelector('small').textContent=prefs.manual?'手动开波已启用，自动提前和间歇倒计时暂停。':
        Number(chain.value)?'出怪完毕且余敌达到条件时提前开波。核心预警时暂缓，漏怪后本组停止追加。首领波和肉鸽选卡前等待清场。每组结束后结算奖励并休整。':
        '清场后按现实时间倒计时，倍速不缩短布防时间。';
    }
    refresh();return refresh;
  }
  function settings(){
    const prefs=log().prefs??={};
    body.innerHTML='<h3>关键事件自动暂停</h3><p>选择需要停下来处理的事件。继续战斗后，同一次事件不会反复触发。</p>';
    const refreshWaves=frontier.practice?null:waveOptions(prefs);
    for(const [id,title] of Object.entries({boss:'首领入场',danger:'建筑触发紧急护盾',breach:'漏怪后清场时暂停布防',manual:'清场后等待手动开波',meter:'显示实时性能监控'})){
      if(id==='breach'&&frontier.practice)continue;
      if(id==='manual'&&(trials.active()||race.active()||frontier.practice?.gauntlet))continue;
      const line=document.createElement('label');
      line.className='op-check';line.textContent=title;
      const input=document.createElement('input');
      input.id='field-pref-'+id;
      input.type='checkbox';input.checked=id==='meter'?monitor.on:!!prefs[id];
      input.onchange=()=>{
        if(id==='meter'){monitor.on=input.checked;$('field-meter').hidden=!monitor.on}
        else {
          prefs[id]=input.checked;
          if(id==='manual'){refreshWaves?.();updateWaveStatus()}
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
    orders.init();
    $('save-as').insertAdjacentHTML('afterend','<button hidden id="op-undo"></button>');
    $('op-undo').onclick=undo;
    document.body.insertAdjacentHTML('beforeend',`<dialog id="field-ops" class="field-dialog" aria-label="战术中心"><header><div><h2>战术中心</h2><small></small></div><button aria-label="关闭">×</button></header><nav></nav><main></main></dialog><output id="field-meter" hidden></output>`);
    dialog=$('field-ops');body=dialog.querySelector('main');
    dialog.onclose=()=>{
      // close 事件会延后派发，不能清掉同一帧内刚重新打开的战术中心。
      if(dialog.open)return;
      selected?.clear();body.replaceChildren();refreshUndo();trials.brief();
    };
    dialog.querySelector('header button').onclick=()=>dialog.close();
    $('save-as').insertAdjacentHTML('afterend','<div class="op-launch"><button id="op-stats">战斗分析</button><button id="op-group">批量操作</button><button id="op-plans">布阵蓝图</button><button id="op-settings">战斗选项</button></div>');
    for(const key of ['stats','group','settings','plans'])$('op-'+key).onclick=()=>open(key);
    // 数字键只在战术中心的编队页生效，不会抢占战斗中的倍速快捷键。
    dialog.addEventListener('keydown',e=>{
      if(tab!=='group'||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||
         e.target.matches?.('input,textarea,select,[contenteditable=true]'))return;
      const n=Number(/^Digit[123]$/.test(e.code)?e.code.slice(-1):e.key);
      if(n>=1&&n<=3){
        const letter=String.fromCharCode(64+n);
        const button=dialog.querySelector('[data-squad="'+letter+'"]');
        const store=dialog.querySelector('[data-store="'+letter+'"]');
        if(e.shiftKey)store?.click();else button?.click();
        e.preventDefault();
      }else if(e.key.toLowerCase()==='g'){
        dialog.querySelector('#op-guard')?.click();
        e.preventDefault();
      }
    });
    $('tower-growth').innerHTML='<div id="evo-panel"></div><button id="op-same">选择同类建筑 · 批量操作</button>';
    $('op-same').onclick=()=>{
      const t=gameData.selectedTowerForInfo;
      closeTowerInfo();open('group',t);selected=new Set(gameData.towers.filter(o=>o.type===t.type));draw();
    };
  }
  return {init,open,finishGroup,autoWave,waveDelay,openCoverage,refreshCurrent,header,log,hit,breach,wave,record,retire,monitor,frame,alert,flush,cell,placed,remember,undo,refreshUndo,isRearGuard};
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
  if(!isTestVersion)return;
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
  if(!operations.valid(s,map))throw Error();
  const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<18&&p.y>=0&&p.y<12;
  if(!Array.isArray(map.routes)||map.routes.length>32||map.path!==map.routes[0]||map.routes.some(r=>!Array.isArray(r)||r.length<2||r.length>216||!r.every(validPoint)))throw Error();
  for(const k of ['towerTypes','monsterTypes','skills','playerSkills']){
    if(k==='towerTypes'||k==='skills')for(const m of gameData[k])if(newWeapons.some(([id])=>id===m.id)&&!s[k].some(o=>o.id===m.id))s[k].push({...m,auto:false});
    if(k==='monsterTypes')for(const m of [...invasionTypes,...specialistEnemies])if(!s[k].some(o=>o.id===m.id))s[k].push({...m});
    if(s[k].length!==gameData[k].length||gameData[k].some(item=>!s[k].some(o=>o.id===item.id)))throw Error();
  }
  for(const t of s.towers)if(!validPoint(t.position)||!s.towerTypes.some(b=>b.id===t.type)||!Number.isInteger(t.level)||t.level<1||t.level>50||!(t.fireRate>=.001)||!frontier.validBuild(t))throw Error();
  if(s.towers.some(t=>!validSquads(t.squadMask)||t.guardRange!=null&&!orders.validGuard(t.guardRange)||t.autoLevel!=null&&(!Number.isInteger(t.autoLevel)||t.autoLevel<0||t.autoLevel>50)||
    t.targetMode!=null&&typeof t.targetMode!=='string'))throw Error();
  if(s.draft!=null){
    const d=s.draft,valid=id=>s.towerTypes.some(t=>t.id===id),list=a=>Array.isArray(a)&&a.every(valid)&&new Set(a).size===a.length;
    if(!list(d.ids)||d.offer!=null&&!list(d.offer)||!d.ranks||typeof d.ranks!=='object'||
      (!d.ids.length?d.offer?.length!==9:d.ids.length<5)||!Number.isSafeInteger(d.last)||d.last<0||d.last>s.currentWave||
      !Number.isSafeInteger(d.rolls??0)||(d.rolls??0)<0||Object.entries(d.ranks).some(([key,n])=>!d.ids.includes(key)||!Number.isInteger(n)||n<1||n>5))throw Error();
  }
  if(s.rogue?.offer&&!s.rogue.offer.every(id=>Object.hasOwn(expeditionCards,id)||contracts.some(c=>c.id===id)))throw Error();
  if(s.rogue?.task&&!Object.hasOwn(expeditionCards,s.rogue.task.id))throw Error();
  const field=s.gameStats.field;
  if(field?.impacts&&(!Array.isArray(field.impacts)||field.impacts.length>32||field.impacts.some(r=>!r||!Number.isInteger(r.lane)||
    r.lane< -1||r.lane>=map.routes.length||![r.loss,r.shield,r.hp,r.wave].every(Number.isFinite)||!s.monsterTypes.some(t=>t.id===r.id))))throw Error();
  if(field?.killsAt&&(!Array.isArray(field.killsAt)||field.killsAt.length!==216||!field.killsAt.every(Number.isFinite)))throw Error();
  if(field&&(!Array.isArray(field.ledger)||!Array.isArray(field.retired)||!Array.isArray(field.heat)||field.heat.length!==216||
      !field.heat.every(Number.isFinite)||field.retired.some(t=>!validPoint(t.position)||!t.record)))throw Error();
  for(const m of s.monsters)if(!m.position||!Number.isFinite(m.position.x)||!Number.isFinite(m.position.y)||!s.monsterTypes.some(b=>b.id===m.type))throw Error();
  for(const batch of [...save.normal,...save.endless])if(!Array.isArray(batch.groups)||batch.groups.some(g=>!Array.isArray(g.queue)))throw Error();
  // 导入以完整战局为准，避免文件中的预览与实际波数、金币不一致。
  if(parsed.preview!==undefined&&JSON.stringify(parsed.preview)!==JSON.stringify(slotPreview(summary)))
    file.data=packLargeSave(encodeSession(save,slotPreview(summary)));
  return summary;
}
function validSquads(mask){
  return mask===undefined||Number.isInteger(mask)&&mask>=0&&mask<=7;
}
function fieldImport(slot,dialog,note){
  if(!isTestVersion){note.textContent='正式版不支持存档导入。';return}
  fieldPick(24*1024*1024,file=>{
    if(!dialog.open||gameData.gameState==='game')return;
    const summary=fieldValidate(file);
    if(!confirm(summary.map.name+' · 第 '+summary.wave+' 波\n导入 '+slot+' 号位？'+(slots.has(slot)?'原存档会被覆盖。':'')))return;
    localStorage.setItem(slotKey(slot),file.data);
    scanSlots();openSlots('load');
    note.textContent='导入成功 · 请选择 '+slot+' 号位继续。';
  },e=>note.textContent=e.name==='QuotaExceededError'?'空间不足，原进度已保留。':'导入失败，请检查文件完整性和游戏版本。原进度已保留。');
}
