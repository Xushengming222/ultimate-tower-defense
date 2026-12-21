// 只在打开战场复盘时计算。把每个射程圆投影到路段，合并区间后求补集。
const coverage=(()=>{
  const $=id=>document.getElementById(id);
  const fmt=n=>Number(n.toFixed(2))+' 格';
  const canFire=(type,air)=>recruitment.allowed(type)&&!supportTowers.has(type)&&type!=='howitzer'&&validLayer(type,{type:air?'drone':'normal',isFlying:air});
  function intersect(seg,pos,r){
    const dx=pos.x-seg.x,dy=pos.y-seg.y;
    const along=dx*seg.ux+dy*seg.uy,side=dx*seg.uy-dy*seg.ux;
    const square=r*r-side*side;
    if(square<=0)return null;
    const half=Math.sqrt(square);
    const a=Math.max(0,along-half),b=Math.min(seg.length,along+half);
    return b>a?[a,b]:null;
  }
  function analyze(route,air,towers){
    const line=air?[route[0],route.at(-1)]:route;
    const ready=towers.filter(t=>t.health>0&&!t.isFrozen&&!(t.movingUntil>gameData.skillClock)&&canFire(t.type,air)).map(t=>({pos:t.position,r:attackRange(t)}));
    let total=0,covered=0,longest=0,run=0;
    const spans=[],gaps=[];
    for(let i=1;i<line.length;i++){
      const {x,y}=line[i-1],dx=line[i].x-x,dy=line[i].y-y,length=Math.hypot(dx,dy);
      if(length<=0)continue;
      const seg={x,y,ux:dx/length,uy:dy/length,length};
      total+=length;
      const intervals=[];
      for(const t of ready){
        const range=intersect(seg,t.pos,t.r);
        if(range)intervals.push(range);
      }
      intervals.sort((a,b)=>a[0]-b[0]);
      function add(a,b,hit){
        if(b<=a)return;
        const piece={...seg,x:x+seg.ux*a,y:y+seg.uy*a,length:b-a,hit};
        spans.push(piece);
        if(hit){covered+=piece.length;run=0}
        else{gaps.push(piece);run+=piece.length;longest=Math.max(longest,run)}
      }
      let cursor=0;
      for(const [a,b] of intervals){
        if(b<=cursor)continue;
        add(cursor,a,false);add(Math.max(a,cursor),b,true);cursor=b;
      }
      add(cursor,length,false);
    }
    return {total,covered,longest,spans,gaps};
  }
  // 沿实际路线从终点倒推，转弯处保留折点，空中只取直线。
  function finalStretch(route,air,distance){
    const line=air?[route[0],route.at(-1)]:route;
    const tail=[line.at(-1)];
    for(let i=line.length-2;i>=0&&distance>0;i--){
      const a=line[i],b=line[i+1],dx=a.x-b.x,dy=a.y-b.y;
      const length=Math.hypot(dx,dy);
      if(!length)continue;
      if(length>=distance){
        tail.push({x:b.x+dx*distance/length,y:b.y+dy*distance/length});
        break;
      }
      tail.push(a);distance-=length;
    }
    return tail.reverse();
  }
  function gainAt(gaps,pos,range){
    let gain=0;
    for(const piece of gaps){
      const interval=intersect(piece,pos,range);
      if(interval)gain+=interval[1]-interval[0];
    }
    return gain;
  }
  function suggest(gaps,range,others){
    if(!gaps.length)return;
    const g=gameData;
    let best;
    for(let y=0;y<g.gridSize.height;y++)for(let x=0;x<g.gridSize.width;x++){
      if(g.blockedCells.has(x+','+y)||g.gifts.some(b=>b.x===x&&b.y===y))continue;
      const pos={x,y};
      const gain=gainAt(gaps,pos,range);
      if(gain<=1e-6||best&&gain<best.gain-1e-6)continue;
      // 先补本线，收益相同时优先兼顾其他路线，再选靠近地图中心的位置。
      const extra=gainAt(others,pos,range);
      const distance=(x-(g.gridSize.width-1)/2)**2+(y-(g.gridSize.height-1)/2)**2;
      if(!best||gain>best.gain+1e-6||extra>best.extra+1e-6||
        Math.abs(extra-best.extra)<=1e-6&&distance<best.distance)best={x,y,gain,extra,distance};
    }
    return best;
  }
  // 情报按敌军种类聚合。只在进入补防时定位一次，避免在战斗期间遍历敌群。
  function locate(id,map){
    if(!id)return;
    let nearest,distance=Infinity;
    for(const m of gameData.monsters){
      if(m.type!==id||m.health<=0||!m.position)continue;
      const d=remainingDistance(m);
      if(d<distance){nearest=m;distance=d}
    }
    if(!nearest)return;
    const route=monsterRoute(nearest);
    let index=map.routes.indexOf(route);
    // 旧版存档可能把相同路线还原成不同数组，逐点比对以区分共用起终点的岔道。
    if(index<0)index=map.routes.findIndex(r=>r.length===route.length&&r.every((p,i)=>p.x===route[i].x&&p.y===route[i].y));
    if(index<0)return;
    const m=nearest;
    const ahead=m.isFlying?[m.position,route.at(-1)]:[m.position,...route.slice(m.pathIndex+1)];
    return {index,ahead,name:gameData.monsterTypes.find(t=>t.id===id)?.name||id};
  }
  function mount(host,board,review,air=false,preferred,enemy,routeIndex,limit=0){
    const g=gameData,map=mapConfigs[g.selectedMap];
    const live=g.gameState==='game';
    const focus=live&&locate(enemy,map);
    host.innerHTML=`<div class="atlas-tabs review-tabs"><button>伤害复盘</button><button aria-pressed="${!air}">地面覆盖</button><button aria-pressed="${air}">对空覆盖</button></div>
    <div class="op-pair coverage-grid"><div><canvas class="op-board" aria-label="当前路线射程覆盖图"></canvas>
      <p class="coverage-key"><b>━ 已覆盖</b>　<span>┄ 盲区</span>　<em>━ 预览路段</em></p>
      <small>点按地图上的空格，比较该位置的射程。金色路段为预览，不计入当前覆盖率。地图坐标从左上角第 1 列、第 1 行开始。</small></div>
      <div class="op-controls"><div class="cov-route-row"><select id="cov-route" aria-label="选择分析路线"></select><button id="cov-weak">最弱线</button></div>
      <select id="cov-scope" aria-label="分析路段"><option value="0">全线分析</option><option value="5">核心前最后 5 格</option><option value="10">核心前最后 10 格</option></select>
      <label class="op-check" id="cov-focus" hidden><span></span><input type="checkbox" checked></label>
      <div class="op-metrics"><div>覆盖率<b id="cov-percent"></b></div><div>未覆盖<b id="cov-gap"></b></div><div>最长盲区<b id="cov-longest"></b></div></div>
      <div class="cov-mode"><button id="cov-fill">填补盲区</button><button id="cov-boost">加固火力</button></div>
      <select id="cov-type" aria-label="模拟补防塔型"></select><p id="cov-advice" role="status"></p>
      <div class="op-line"><button id="cov-best">推荐位置</button><button id="cov-place">确认建造</button></div>
      <details id="cov-options"><summary>比较可负担的塔型</summary><div id="cov-picks"></div><small>按单塔射程比较，点选只预览。免费额度优先抵扣。</small></details></div></div>
      <p>${air?'无人机按入口到目标核心的直线计算。':'地面敌人按实际转弯路径计算。'}最弱线按所选路段覆盖率最低、连续盲区最长的顺序选择。计入当前射程增益，排除冻结、搬迁中、支援建筑和手动发射井。覆盖率只表示射程，不考虑射速、伤害与隐身。</p>`;
    const tabs=host.querySelector('.review-tabs').children;
    tabs[0].onclick=review;
    // 切换空地视图时沿用玩家选中的路线，变轨地图的本波标记独立计算。
    tabs[1].onclick=()=>mount(host,board,review,false,undefined,undefined,+lane.value,+scope.value);
    tabs[2].onclick=()=>mount(host,board,review,true,undefined,undefined,+lane.value,+scope.value);
    const canvas=host.querySelector('canvas'),lane=$('cov-route'),type=$('cov-type'),place=$('cov-place');
    host.scrollTop=0;
    const scope=$('cov-scope');
    scope.value=String(limit);
    const active=map.rotation?atlas.stage(map,g.currentWave):0;
    map.routes.forEach((r,i)=>{
      const to=r.at(-1),n=map.cores.findIndex(p=>p.x===to.x&&p.y===to.y)+1;
      lane.add(new Option(String.fromCharCode(65+i)+' 线 → 核心 '+n+(map.rotation&&active===i?' · 本波':'')+
        (focus?.index===i?' · 前锋':''),i,false,i===(focus?.index??routeIndex??active)));
    });
    for(const t of g.towerTypes)if(canFire(t.id,air))type.add(new Option(t.name,t.id,false,t.id===(air?'anti-air':'energy')));
    if(preferred&&[...type.options].some(o=>o.value===preferred))type.value=preferred;
    const filter=$('cov-focus'),aheadOnly=filter.querySelector('input');
    let report,others,reports,target,boost=false,manual,placed;
    const weakest=$('cov-weak');
    weakest.hidden=map.routes.length<2;
    weakest.onclick=()=>{
      let index=0;
      for(let i=1;i<reports.length;i++){
        const a=reports[i],b=reports[index];
        const diff=a.covered*b.total-b.covered*a.total;
        if(diff< -1e-6||Math.abs(diff)<1e-6&&a.longest>b.longest)index=i;
      }
      lane.value=String(index);
      aheadOnly.checked=false;
      selectRoute();
    };
    const options=$('cov-options'),picks=$('cov-picks'),cache=new Map();
    options.hidden=!live;
    const fill=$('cov-fill'),strengthen=$('cov-boost');
    fill.onclick=()=>setMode(false);
    strengthen.onclick=()=>setMode(true);
    options.ontoggle=()=>{if(options.open)compare()};
    const percent=r=>(r.total?+(100*r.covered/r.total).toFixed(1):0)+'%';
    function calculate(){
      const segment=r=>+scope.value?finalStretch(r,air,+scope.value):r;
      reports=map.routes.map(r=>analyze(segment(r),air,g.towers));
      for(const [i,o] of [...lane.options].entries()){
        o.dataset.label??=o.textContent;
        o.textContent=o.dataset.label+'　'+percent(reports[i]);
      }
      selectRoute();
    }
    function selectRoute(){
      const index=+lane.value;
      filter.hidden=focus?.index!==index;
      report=reports[index];
      if(!filter.hidden){
        const ahead=analyze(+scope.value?finalStretch(focus.ahead,air,+scope.value):focus.ahead,air,g.towers);
        filter.querySelector('span').textContent='仅看最前方'+focus.name+'在所选段剩余的 '+fmt(ahead.total);
        if(aheadOnly.checked)report=ahead;
      }
      others=reports.filter((r,i)=>i!==index).flatMap(r=>r.gaps);
      $('cov-percent').parentElement.firstChild.textContent=!filter.hidden&&aheadOnly.checked?'剩余段覆盖':+scope.value?'核心段覆盖':'覆盖率';
      $('cov-percent').textContent=percent(report);
      $('cov-gap').textContent=fmt(Math.max(0,report.total-report.covered));
      $('cov-longest').textContent=fmt(report.longest);
      setMode(report.total-report.covered<1e-6);
    }
    function setMode(reinforce){
      boost=reinforce;
      fill.disabled=report.total-report.covered<1e-6;
      fill.setAttribute('aria-pressed',String(!boost));
      strengthen.setAttribute('aria-pressed',String(boost));
      target=boost?report.spans:report.gaps;
      cache.clear();
      draw();
      if(options.open)compare();
    }
    function quote(base){
      const voucher=bestVoucher(base.id),level=voucher?.level||1;
      const radius=attackRange({type:base.id,range:levelStats(base,level).range});
      const cost=voucher?0:base.price;
      return {base,voucher,level,radius,cost};
    }
    function recommended(radius){
      if(!cache.has(radius))cache.set(radius,suggest(target,radius,others));
      return cache.get(radius);
    }
    function compare(){
      picks.replaceChildren();
      const choices=[];
      for(const base of g.towerTypes){
        if(!canFire(base.id,air))continue;
        const q=quote(base);
        if(q.cost>g.money)continue;
        const best=recommended(q.radius);
        if(best)choices.push({...q,gain:+best.gain.toFixed(2)});
      }
      if(!choices.length){picks.textContent='当前预算或空地不足，暂无可用方案。';return}
      const used=new Set();
      const rank=(label,sort,pool=choices)=>{
        const q=pool.sort(sort)[0];
        if(!q)return;
        if(used.has(q.base.id))return;
        used.add(q.base.id);
        const btn=document.createElement('button');
        btn.textContent=label+' · '+q.base.name+' Lv.'+q.level+'　'+(q.cost?q.cost+' 金':'免费')+' / '+fmt(q.gain);
        btn.onclick=()=>{type.value=q.base.id;draw();canvas.scrollIntoView({block:'nearest'})};
        picks.append(btn);
      };
      rank(boost?'覆盖最长':'补缺最多',(a,b)=>b.gain-a.gain||a.cost-b.cost);
      rank('花费最低',(a,b)=>a.cost-b.cost||b.gain-a.gain);
      rank('付费性价比',(a,b)=>b.gain*a.cost-a.gain*b.cost||b.gain-a.gain,choices.filter(q=>q.cost));
    }
    function draw(pos){
      manual=pos;
      const {base,voucher,level,radius,cost}=quote(g.towerTypes.find(t=>t.id===type.value));
      const chosen=placed?null:pos||recommended(radius);
      const c=board(canvas);
      c.save();c.fillStyle='#07142482';c.fillRect(0,0,720,480);
      c.translate(20,20);c.scale(40,40);
      for(const hit of [true,false]){
        c.lineWidth=.19;c.strokeStyle=hit?'#59edc9':'#ff917a';c.beginPath();
        for(const p of report.spans)if(p.hit===hit){
          c.moveTo(p.x,p.y);c.lineTo(p.x+p.ux*p.length,p.y+p.uy*p.length);
        }
        c.stroke();
      }
      c.setLineDash([.14,.18]);c.lineWidth=.075;c.strokeStyle='#651f30';c.beginPath();
      for(const p of report.gaps){c.moveTo(p.x,p.y);c.lineTo(p.x+p.ux*p.length,p.y+p.uy*p.length)}
      c.stroke();c.setLineDash([]);
      const available=chosen&&!g.blockedCells.has(chosen.x+','+chosen.y)&&!g.gifts.some(b=>b.x===chosen.x&&b.y===chosen.y);
      if(available){
        c.strokeStyle='#ffda84';c.lineWidth=.105;c.beginPath();
        for(const s of target){
          const interval=intersect(s,chosen,radius);
          if(!interval)continue;
          const [a,b]=interval;
          c.moveTo(s.x+a*s.ux,s.y+a*s.uy);
          c.lineTo(s.x+b*s.ux,s.y+b*s.uy);
        }
        c.stroke();
      }
      for(const t of g.towers){
        c.globalAlpha=t.health>0&&!t.isFrozen&&canFire(t.type,air)?1:.38;
        unitArt.drawTower(c,t.type,t.position.x,t.position.y,.9,0,0,t.level,undefined,t);
      }
      c.globalAlpha=1;
      let text='没有合适的推荐位置，可点选空格预览。';
      if(chosen&&!available)text='该格已有建筑、礼盒或道路，请选择空格。';
      if(available){
        const {x,y}=chosen;
        c.strokeStyle='#ffda84';c.lineWidth=.05;c.fillStyle='#ffda8414';
        c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();c.stroke();
        c.strokeRect(x-.47,y-.47,.94,.94);
        unitArt.drawTower(c,base.id,x,y,.88,0,0,level);
        const gain=gainAt(report.gaps,chosen,radius),extra=gainAt(others,chosen,radius);
        text=(pos?'选中':'推荐')+'第 '+(x+1)+' 列、第 '+(y+1)+' 行。'+base.name+' Lv.'+level+' 可补上 '+fmt(gain)+'，射程 '+fmt(radius)+'。';
        if(boost)text=(fill.disabled?'已全线覆盖。':'')+(pos?'选中':'推荐')+'第 '+(x+1)+' 列、第 '+(y+1)+' 行。'+base.name+' Lv.'+level+' 可覆盖 '+fmt(gainAt(target,chosen,radius))+'，其中盲区 '+fmt(gain)+'。';
        if(!boost&&report.total)text+='建成后覆盖率 '+percent({total:report.total,covered:report.covered+gain})+'。';
        if(extra>.005)text+='其他路线累计可补 '+fmt(extra)+'。';
      }
      if(placed){
        c.strokeStyle='#82ffda';c.lineWidth=.065;
        c.strokeRect(placed.x-.46,placed.y-.46,.92,.92);
      }
      if(!filter.hidden){
        const p=focus.ahead[0];
        c.fillStyle='#fff3ce';c.strokeStyle='#0b2035';c.lineWidth=.09;
        c.beginPath();c.arc(p.x,p.y,.29,0,Math.PI*2);c.fill();c.stroke();
        c.fillStyle='#da482c';c.beginPath();c.arc(p.x,p.y,.15,0,Math.PI*2);c.fill();
      }
      c.restore();
      place.hidden=!live;
      place.textContent=voucher?'使用 Lv.'+level+' 免费额度':'建造 · '+cost+' 金';
      place.disabled=!available||g.money<cost;
      $('cov-advice').textContent=text+(live&&available&&cost>g.money?' 还差 '+(cost-g.money)+' 金币。':'');
      place.onclick=()=>{
        if(!live||!g.isPaused||g.gameState!=='game'||!available||g.money<cost||bestVoucher(base.id)!==voucher)return;
        const before=g.towers.length;g.selectedTower=base.id;
        placeTower(chosen.x,chosen.y);clearBuildChoice();
        if(isMobileVersion)syncMobileChoice();
        if(before===g.towers.length)return;
        fieldOps.header();
        const previous=percent(report);
        saveSession();
        placed=chosen;
        calculate();
        placed=null;
        // 推荐点会随建造即时改变。再次部署前需要重新点选，避免双击连扣。
        place.disabled=true;
        place.textContent='已建造 ✓';
        $('cov-advice').textContent=base.name+' Lv.'+level+' 已建在第 '+(chosen.x+1)+' 列、第 '+(chosen.y+1)+' 行。覆盖率 '+previous+' → '+percent(report)+'。点选地图或推荐位置继续。';
      };
    }
    scope.onchange=calculate;
    lane.onchange=aheadOnly.onchange=selectRoute;type.onchange=()=>draw(manual);$('cov-best').onclick=()=>draw();
    canvas.onclick=e=>draw(fieldOps.cell(canvas,e));calculate();
  }
  return {analyze,mount,finalStretch};
})();
