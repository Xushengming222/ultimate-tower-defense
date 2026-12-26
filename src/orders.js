// 战术中心与单塔共用索敌编码，蓝图无需额外的引用。
const orders=(()=>{
  const g=gameData,$=id=>document.getElementById(id);
  const names={eta:'最快抵达',elite:'精英优先',medic:'治疗优先',fast:'移速最高'};
  const units=new Map(initialMonsterTypes.map(m=>['unit-'+m.id,m]));
  const label=id=>units.get(id)?.name||names[id];
  function compatible(t,id){
    if(id==='medic')return t.type!=='anti-air';
    const m=units.get(id);
    return !m||validLayer(t.type,{type:m.id,isFlying:m.id==='escort'||m.id==='drone'});
  }
  function score(m,id,d){
    if(id==='eta')return arrivalSeconds(m);
    if(id==='elite')return m.isElite?0:1;
    if(id==='medic')return m.type==='healer'||m.type==='mender'?0:1;
    if(id==='fast')return -m.speed*invasion.pace(m);
    return units.has(id)?(units.get(id).id===m.type?0:1):d;
  }
  function append(select){
    for(const [id,m] of units){
      const o=new Option('指定 · '+m.name,id);o.dataset.label=o.text;select.add(o);
    }
  }
  function addGuard(id,parent,towers,done){
    const label=document.createElement('label');
    label.className='ord-defense';label.textContent='自动回防';
    const select=document.createElement('select');select.id=id;
    select.add(new Option('关闭','0'));
    for(let i=1;i<=15;i++)select.add(new Option('距核心 ≤ '+i+' 格',i));
    select.onchange=()=>{
      const list=towers().filter(t=>t&&supportsAim(t));
      for(const t of list)t.guardRange=Number(select.value);
      done(list.length);
    };
    label.append(select);parent.after(label);
  }
  function init(){
    const box=document.querySelector('.aim-options');
    for(const [id,text] of Object.entries(names)){
      const b=document.createElement('button');b.dataset.aim=id;b.textContent=text;box.append(b);
    }
    const sel=document.createElement('select');sel.id='aim-unit';sel.setAttribute('aria-label','指定怪物优先');
    sel.add(new Option('指定怪物优先…',''));append(sel);
    sel.onchange=()=>{
      const t=g.selectedTowerForInfo;if(!t||!sel.value||!compatible(t,sel.value))return;
      t.targetMode=sel.value;syncAimPanel(t);$('aim-status').textContent='已指定 '+label(t.targetMode);
    };
    box.after(sel);
    addGuard('aim-guard',sel,()=>[g.selectedTowerForInfo],()=>{
      $('aim-status').textContent='回防条件已更新';
    });
  }
  function sync(t){
    const sel=$('aim-unit');if(!sel)return;
    const guard=$('aim-guard'),range=String(t.guardRange||0);
    if(guard.value!==range)guard.value=range;
    if(sel.dataset.type!==t.type){
      sel.dataset.type=t.type;
      for(const o of sel.options)o.disabled=o.value?!compatible(t,o.value):true;
    }
    const value=units.has(t.targetMode)?t.targetMode:'';
    if(sel.value!==value)sel.value=value;
  }
  function schedule(items,level,reserve,priority){
    if(!Number.isSafeInteger(reserve)||reserve<0||!Number.isInteger(level)||level<0||level>50||!items.size)return false;
    const b=fieldOps.log();
    b.reserve=reserve;b.priority=priority;b.queued=true;
    for(const t of items)t.autoLevel=level>t.level?level:0;
    return true;
  }
  function next(b){
    let pick=null,cost,rank;
    let count=0;
    for(const t of g.towers){
      if(!(t.autoLevel>t.level&&t.autoLevel<=50)||t.health<=0)continue;
      count++;
      const fee=towerUpgradeCost(t);
      if(!(fee>0&&fee<=g.money-Math.max(0,b.reserve||0)))continue;
      const r=t.level+(t.squadMask&b.priority?-51:0);
      if(!pick||r<rank||r===rank&&fee<cost){pick=t;cost=fee;rank=r}
    }
    return {pick,cost,count};
  }
  function tick(){
    const b=g.gameStats.field;
    if(!b?.queued||b.queuePaused||b.checkAt>g.skillClock)return;
    b.checkAt=g.skillClock+500;
    const {pick,cost,count}=next(b);
    b.queued=!!count;
    if(!pick)return;
    g.money-=cost;g.gameStats.moneySpent+=cost;pick.invested=(pick.invested??pick.price)+cost;
    upgradeBy(pick,1);recordUpgrade(pick);updateGameInfo();
  }
  function group(host,get,sync){
    append($('op-aim'));
    addGuard('ord-guard',$('op-aim'),()=>[...get()],n=>sync(n?'已为 '+n+' 座塔设置回防':'请先选择可索敌的建筑'));
    $('ord-guard').parentNode.insertAdjacentHTML('afterend','<small>敌人进入指定距离时，优先拦截预计最先抵达的目标。地面按各自路线，空中按直线计算。危机解除后恢复原索敌。</small>');
    const b=fieldOps.log();
    const box=document.createElement('details');
    box.innerHTML='<summary>自动升级 · '+g.towers.filter(t=>t.autoLevel>t.level).length+' 座排队</summary>'+
      '<label>目标等级<input id="ord-level" type="number" min="1" max="50" value="20"></label>'+
      '<label>全局留金<input id="ord-cash" type="number" min="0"></label>'+
      '<label>优先编队<select id="ord-first"><option value="0">均衡</option><option value="1">A</option><option value="2">B</option><option value="4">C</option></select></label>'+
      '<small>每半秒为一座塔升一级，同队优先低等级。手动消费不受留金限制。</small>'+
      '<div class="op-line"><button id="ord-go">加入队列</button><button id="ord-stop">移出选中</button></div><small id="ord-msg"></small>';
    box.className='ord-queue';host.before(box);
    box.insertAdjacentHTML('beforeend','<div class="ord-forecast"><strong></strong><small></small><button id="ord-pause"></button><div id="ord-picks"></div></div>');
    const pause=$('ord-pause');
    pause.onclick=()=>{b.queuePaused=!b.queuePaused;sync(b.queuePaused?'已暂停全部自动升级':'自动升级已恢复')};
    $('ord-cash').value=b.reserve??200;$('ord-first').value=b.priority||0;
    function apply(stop){
      const level=stop?0:$('ord-level').valueAsNumber;
      if((!stop&&level<1)||!schedule(get(),level,stop?(b.reserve||0):$('ord-cash').valueAsNumber,stop?b.priority:Number($('ord-first').value))){
        $('ord-msg').textContent='请选中建筑，并检查等级和留金。';return;
      }
      const n=g.towers.filter(t=>t.autoLevel>t.level).length;
      box.firstChild.textContent='自动升级 · '+n+' 座排队';
      $('ord-msg').textContent=stop?'选中建筑已停止自动升级。':'已安排升级至 '+level+' 级，保留 '+b.reserve+' 金。';
      sync('队列已更新');
    }
    $('ord-go').onclick=()=>apply(false);$('ord-stop').onclick=()=>apply(true);
    function refresh(){
      const units=[...get()].filter(supportsAim);
      const guard=$('ord-guard');
      guard.disabled=!units.length;
      guard.value=units.every(t=>(t.guardRange||0)===(units[0]?.guardRange||0))?String(units[0]?.guardRange||0):'';
      const {pick,cost,count}=next(b);
      pause.disabled=!count;pause.textContent=b.queuePaused?'恢复全部':'暂停全部';
      box.firstChild.textContent='自动升级 · '+count+' 座'+(b.queuePaused?'已暂停':'排队');
      const list=$('ord-picks');list.replaceChildren();
      const title=t=>g.towerTypes.find(u=>u.id===t.type).name+' ('+(t.position.x+1)+','+(t.position.y+1)+')';
      let pending=0;
      for(const t of g.towers){
        if(!(t.autoLevel>t.level&&t.autoLevel<=50)||t.health<=0)continue;
        for(let level=t.level;level<t.autoLevel;level++)pending+=towerUpgradeCost({level,price:t.price});
        const row=document.createElement('div'),remove=document.createElement('button');
        remove.textContent='移出';remove.onclick=()=>{t.autoLevel=0;sync('已移出 '+title(t))};
        row.append(title(t)+'  '+t.level+' → '+t.autoLevel,remove);list.append(row);
      }
      pause.parentNode.querySelector('strong').textContent=count?'余下升级共 '+pending.toLocaleString()+' 金':'暂无升级任务';
      pause.previousElementSibling.textContent=!count?'':(pick?'下一座 '+title(pick)+' · '+cost+' 金':'正在等待金币')+' ｜ 留金 '+b.reserve;
    }
    return refresh;
  }
  const fee=t=>Math.ceil(t.price*.3);
  function move(t,x,y){
    if(!g.isPaused||g.gameState!=='game'||!g.towers.includes(t)||t.health<=0||t.isFrozen||t.movingUntil>g.skillClock||
      !Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=18||y<0||y>=12||!isPathValid(x,y)||
      g.gifts.some(a=>a.x===x&&a.y===y)||g.money<fee(t))return false;
    g.money-=fee(t);g.gameStats.moneySpent+=fee(t);
    g.blockedCells.delete(t.position.x+','+t.position.y);t.position={x,y};g.blockedCells.add(x+','+y);
    t.movingUntil=g.skillClock+3000;t.silenceUntil=Math.max(t.silenceUntil||0,t.movingUntil);
    fieldOps.remember([]);updateSupportAuras();updateGameInfo();fieldOps.header();saveSession();return true;
  }
  function show(body,board){
    body.innerHTML='<div class="op-pair"><div><canvas class="op-board" aria-label="战术图"></canvas><p class="op-caption" id="ord-cell"></p></div>'+
      '<div class="op-controls"><strong>防线覆盖</strong><select id="ord-map" aria-label="图层"><option value="ground">对地火力</option><option value="air">对空火力</option><option value="aura">增益范围</option><option value="blind">地面盲区</option><option value="hp">建筑耐久</option><option value="kills">击杀分布</option></select>'+
      '<small id="ord-key"></small><strong>迁移建筑</strong><small>点选建筑，再点空地预览。保留等级、专精与编队，花费基础售价的 30%，搬迁后停机 3 秒。</small>'+
      '<p id="ord-pick" role="status"></p><button id="ord-move" disabled>确认搬迁</button><button id="ord-clear">取消选择</button></div></div>';
    const canvas=body.querySelector('canvas'),mode=$('ord-map'),ok=$('ord-move');
    let tower,to,values;
    const at=(x,y)=>g.towers.find(t=>t.position.x===x&&t.position.y===y);
    function draw(){
      const c=board(canvas),kind=mode.value;
      const eligible=g.towers.filter(t=>kind==='aura'?supportTowers.has(t.type):!supportTowers.has(t.type)&&t.type!=='howitzer'&&validLayer(t.type,{type:kind==='air'?'drone':'normal'}));
      const radii=eligible.map(t=>attackRange(t)**2);
      values=Array.from({length:216},(_,i)=>{
        const x=i%18,y=Math.floor(i/18),t=at(x,y);
        if(kind==='kills')return fieldOps.log().killsAt?.[i]||0;
        if(kind==='hp')return t?Math.round(t.health/t.maxHealth*100):0;
        return eligible.reduce((n,a,k)=>n+Number((x-a.position.x)**2+(y-a.position.y)**2<=radii[k]),0);
      });
      const max=Math.max(1,...values);
      values.forEach((v,i)=>{
        const x=i%18*40,y=Math.floor(i/18)*40;
        if(kind==='blind'?v:!v)return;
        c.fillStyle=kind==='blind'?'#ec745547':'rgba(64,208,185,'+(.13+.52*v/max)+')';c.fillRect(x+1,y+1,38,38);
      });
      for(const t of g.towers){
        const {x,y}=t.position;
        unitArt.drawTower(c,t.type,x*40+20,y*40+20,35,0,0,t.level,undefined,t);
        if(kind==='hp'){c.fillStyle=t.health<t.maxHealth*.4?'#f77969':'#73edb2';c.fillRect(x*40,y*40+36,40*t.health/t.maxHealth,4)}
      }
      for(const p of [tower?.position,to])if(p){c.strokeStyle=p===to?'#64efd6':'#ffd168';c.lineWidth=3;c.strokeRect(p.x*40+2,p.y*40+2,36,36)}
      if(to){c.beginPath();c.arc(to.x*40+20,to.y*40+20,attackRange(tower)*40,0,Math.PI*2);c.stroke()}
      $('ord-key').textContent=kind==='blind'?'红色格子没有对地火力。':kind==='hp'?'红条表示耐久不足 40%。':kind==='kills'?'颜色越深，击杀越多。':'颜色越深，覆盖越多。按静态射程计算。';
      $('ord-pick').textContent=tower?g.towerTypes.find(b=>b.id===tower.type).name+' Lv.'+tower.level+' · '+fee(tower)+' 金'+(tower.autoLevel>tower.level?' · 自动升至 '+tower.autoLevel:''):'尚未选择建筑';
      ok.disabled=!to||g.money<fee(tower)||tower.isFrozen||tower.movingUntil>g.skillClock;
    }
    canvas.onclick=e=>{
      const p=fieldOps.cell(canvas,e),{x,y}=p,t=at(x,y);
      if(t){tower=t;to=null}else if(tower)to=isPathValid(x,y)&&!g.gifts.some(a=>a.x===x&&a.y===y)?p:null;
      draw();$('ord-cell').textContent=(x+1)+' 列 '+(y+1)+' 行 · '+mode.selectedOptions[0].text+' '+values[x+y*18]+(mode.value==='hp'?'%':'');
      if(tower&&!t&&!to)$('ord-pick').textContent='道路、障碍与礼物位置无法搬入。';
    };
    ok.onclick=()=>{if(to&&move(tower,to.x,to.y)){tower=to=null;draw();$('ord-pick').textContent='搬迁完成，恢复战斗后 3 秒重新运转。'}};
    $('ord-clear').onclick=()=>{tower=to=null;draw()};mode.onchange=()=>{$('ord-cell').textContent='';draw()};draw();
  }
  const validGuard=n=>n===undefined||Number.isInteger(n)&&n>=0&&n<=15;
  return {init,validGuard,score,label,compatible,sync,group,show,move,schedule,tick};
})();
