// 只在打开战场复盘时计算。把每个射程圆投影到路段，合并区间后求补集。
const coverage=(()=>{
  const $=id=>document.getElementById(id);
  const fmt=n=>Number(n.toFixed(2))+' 格';
  const canFire=(type,air)=>!supportTowers.has(type)&&type!=='howitzer'&&validLayer(type,{type:air?'drone':'normal',isFlying:air});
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
    const ready=towers.filter(t=>t.health>0&&!t.isFrozen&&canFire(t.type,air)).map(t=>({pos:t.position,r:attackRange(t)}));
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
  function mount(host,board,review,air=false,preferred){
    const g=gameData,map=mapConfigs[g.selectedMap];
    const live=g.gameState==='game';
    host.innerHTML=`<div class="atlas-tabs review-tabs"><button>伤害复盘</button><button aria-pressed="${!air}">地面覆盖</button><button aria-pressed="${air}">对空覆盖</button></div>
    <div class="op-pair coverage-grid"><div><canvas class="op-board" aria-label="当前路线射程覆盖图"></canvas>
      <p class="coverage-key"><b>━ 已覆盖</b>　<span>┄ 盲区</span>　<em>◎ 建议塔位</em></p>
      <small>点按地图上的空格，比较该位置能补上的路程。地图坐标从左上角第 1 列、第 1 行开始。</small></div>
      <div class="op-controls"><select id="cov-route" aria-label="选择分析路线"></select>
      <div class="op-metrics"><div>覆盖率<b id="cov-percent"></b></div><div>未覆盖<b id="cov-gap"></b></div><div>最长盲区<b id="cov-longest"></b></div></div>
      <select id="cov-type" aria-label="模拟补防塔型"></select><p id="cov-advice" role="status"></p>
      <div class="op-line"><button id="cov-best">推荐位置</button><button id="cov-place">确认建造</button></div></div></div>
      <p>${air?'无人机按入口到目标核心的直线计算。':'地面敌人按实际转弯路径计算。'}计入当前射程增益，排除冻结、支援建筑和手动发射井。覆盖率只表示射程，不考虑射速、伤害与隐身。</p>`;
    const tabs=host.querySelector('.review-tabs').children;
    tabs[0].onclick=review;
    tabs[1].onclick=()=>mount(host,board,review,false);
    tabs[2].onclick=()=>mount(host,board,review,true);
    const canvas=host.querySelector('canvas'),lane=$('cov-route'),type=$('cov-type'),place=$('cov-place');
    const active=map.rotation?atlas.stage(map,g.currentWave):0;
    map.routes.forEach((r,i)=>{
      const to=r.at(-1),n=map.cores.findIndex(p=>p.x===to.x&&p.y===to.y)+1;
      lane.add(new Option(String.fromCharCode(65+i)+' 线 → 核心 '+n+(map.rotation&&active===i?' · 本波':''),i,false,i===active));
    });
    for(const t of g.towerTypes)if(canFire(t.id,air))type.add(new Option(t.name,t.id,false,t.id===(air?'anti-air':'energy')));
    if(preferred&&[...type.options].some(o=>o.value===preferred))type.value=preferred;
    let report,others,reports;
    const percent=r=>(r.total?+(100*r.covered/r.total).toFixed(1):0)+'%';
    function calculate(){
      reports=map.routes.map(r=>analyze(r,air,g.towers));
      for(const [i,o] of [...lane.options].entries()){
        o.dataset.label??=o.textContent;
        o.textContent=o.dataset.label+'　'+percent(reports[i]);
      }
      selectRoute();
    }
    function selectRoute(){
      report=reports[+lane.value];
      others=reports.filter(r=>r!==report).flatMap(r=>r.gaps);
      $('cov-percent').textContent=percent(report);
      $('cov-gap').textContent=fmt(Math.max(0,report.total-report.covered));
      $('cov-longest').textContent=fmt(report.longest);
      draw();
    }
    function draw(pos){
      const base=g.towerTypes.find(t=>t.id===type.value),voucher=bestVoucher(base.id),level=voucher?.level||1;
      const radius=attackRange({type:base.id,range:levelStats(base,level).range});
      const cost=voucher?0:base.price;
      const chosen=pos||suggest(report.gaps,radius,others);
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
      for(const t of g.towers){
        c.globalAlpha=t.health>0&&!t.isFrozen&&canFire(t.type,air)?1:.38;
        unitArt.drawTower(c,t.type,t.position.x,t.position.y,.9,0,0,t.level,undefined,t);
      }
      c.globalAlpha=1;
      let text=report.gaps.length?'当前没有可补防的空地。':'本线已完全覆盖，可点选空格增加火力。';
      const available=chosen&&!g.blockedCells.has(chosen.x+','+chosen.y)&&!g.gifts.some(b=>b.x===chosen.x&&b.y===chosen.y);
      if(chosen&&!available)text='该格已有建筑、礼盒或道路，请选择空格。';
      if(available){
        const {x,y}=chosen;
        c.strokeStyle='#ffda84';c.lineWidth=.05;c.fillStyle='#ffda8414';
        c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();c.stroke();
        c.strokeRect(x-.47,y-.47,.94,.94);
        unitArt.drawTower(c,base.id,x,y,.88,0,0,level);
        const gain=gainAt(report.gaps,chosen,radius),extra=gainAt(others,chosen,radius);
        text=(pos?'选中':'推荐')+'第 '+(x+1)+' 列、第 '+(y+1)+' 行。'+base.name+' Lv.'+level+' 可补上 '+fmt(gain)+'，射程 '+fmt(radius)+'。';
        if(extra>.005)text+='其他路线累计可补 '+fmt(extra)+'。';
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
        saveSession();calculate();
        // 推荐点会随建造即时改变。再次部署前需要重新点选，避免双击连扣。
        place.disabled=true;
        $('cov-advice').textContent='已建造'+base.name+'。继续建造请重新点选地图或推荐位置。';
      };
    }
    lane.onchange=selectRoute;type.onchange=()=>draw();$('cov-best').onclick=()=>draw();
    canvas.onclick=e=>draw(fieldOps.cell(canvas,e));calculate();
  }
  return {analyze,mount};
})();
