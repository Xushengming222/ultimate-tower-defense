// 蓝图描述布阵、成长和指挥偏好。部署必须经由正常建造流程，由当前版本结算费用。
const blueprints=(()=>{
  const key=sessionKey+'.blueprints.v1';
  const books=new WeakMap();
  const modes=new Set(['nearest','farthest','highest','lowest','core','boss','air','eta','elite','medic','fast',...initialMonsterTypes.map(m=>'unit-'+m.id)]);
  const $=id=>document.getElementById(id);
  let slot=0;
  function read(){
    try{
      const plans=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(plans))return plans.slice(0,3);
    }catch{}
    return [];
  }
  function write(plans){
    try{localStorage.setItem(key,JSON.stringify(plans));return true}
    catch{return false}
  }
  function terrain(map){
    return map.routes.map(r=>r.map(p=>p.x+18*p.y).join('.')).join('/');
  }
  function levelOf(t){return Math.max(1,Math.min(MAX_TOWER_LEVEL,Number.isInteger(t.level)?t.level:1))}
  function growthCost(type,from,to){
    let cost=0;
    for(let level=from;level<to;level+=10){
      cost+=towerUpgradeCost({price:type.price,level},Math.min(10,to-level));
    }
    return cost;
  }
  function validGrowth(t){
    if(t.level!==undefined&&(!Number.isInteger(t.level)||t.level<1||t.level>MAX_TOWER_LEVEL))return false;
    const level=levelOf(t);
    if(t.branch&&!frontier.paths({type:t.type}).includes(t.branch))return false;
    if(t.mastery&&(!t.branch||level<40||!frontier.paths({type:t.type,branch:t.branch}).includes(t.mastery)))return false;
    if(t.branch&&level<20)return false;
    return true;
  }
  function entries(plan){
    if(!plan||!Array.isArray(plan.towers)||plan.towers.length>216)return [];
    const cells=new Set();
    return plan.towers.filter(t=>{
      if(!t||!orders.validGuard(t.guardRange)||!validSquads(t.squadMask)||!Number.isInteger(t.x)||!Number.isInteger(t.y)||t.x<0||t.x>=18||t.y<0||t.y>=12||!gameData.towerTypes.some(b=>b.id===t.type)||!validGrowth(t))return false;
      const id=t.x+18*t.y;
      if(cells.has(id))return false;
      cells.add(id);return true;
    });
  }
  function show(host,board,battle){
    const g=gameData,map=mapConfigs[g.selectedMap],code=terrain(map);
    let plans=read(),excluded=new Set(),rows=[],focus;
    // 草稿只在当前战局内保留，切换页签不会丢失，也不会写入正式存档。
    let drafts=books.get(battle);
    if(!drafts||drafts.code!==code){drafts={code};books.set(battle,drafts)}
    host.innerHTML=`<div class="atlas-tabs" id="bp-tabs" aria-label="蓝图位置"></div><div class="op-pair bp-grid">
      <div class="bp-editor">
        <section class="bp-preplace">
          <div class="op-line"><label>预放建筑<select id="bp-type"></select></label><label>等级<input id="bp-level" type="number" min="1" max="50" value="1"></label></div>
        </section>
        <canvas class="op-board" aria-label="点空格预放建筑，点预放塔位可排除或重新选中"></canvas>
        <p id="bp-legend"><b>待建</b><span>超预算</span><i>占用</i><em>排除</em></p>
        <div class="bp-selection"><small id="bp-detail"></small><button id="bp-remove" disabled>移除</button></div>
      </div>
      <div class="op-controls">
        <h3 id="bp-name"></h3>
        <div class="op-line bp-storage"><button id="bp-store">载入当前布局</button><button id="bp-discard" hidden>放弃修改</button></div>
        <label class="op-check">保存等级、分支与专精<input id="bp-growth" type="checkbox"></label>
        <button id="bp-save" class="bp-save">保存蓝图</button>
        <div class="op-line bp-files"><button id="bp-export">导出</button><button id="bp-import">导入</button><button class="op-danger" id="bp-delete">删除</button></div>
        <p id="bp-note" role="status"></p>
        <div class="bp-deploy">
          <label class="op-line">花费上限<input id="bp-budget" type="number" min="0" step="1" value="${Math.floor(g.money)}"></label>
          <label class="op-check">允许使用免费建造额度<input id="bp-vouchers" type="checkbox"></label>
          <label class="op-check" hidden>只建塔位，跳过升级和进化<input id="bp-layout" type="checkbox"></label>
          <p id="bp-summary"></p><div class="op-line"><button id="bp-reset">全选</button><button id="bp-apply"></button></div>
          <button id="bp-undo" hidden>撤销本次部署</button>
        </div>
      </div></div>
      <p>蓝图可在相同路线复用。按预放顺序补齐空位，保留已有建筑。排除只影响本次部署。未保存的草稿只在本局内保留。</p>`;
    const canvas=host.querySelector('canvas');
    const tabs=$('bp-tabs'),budget=$('bp-budget'),useFree=$('bp-vouchers'),saveGrowth=$('bp-growth');
    const apply=$('bp-apply'),note=$('bp-note'),layoutOnly=$('bp-layout');
    const newType=$('bp-type'),newLevel=$('bp-level');
    for(const t of g.towerTypes){const o=document.createElement('option');o.value=t.id;o.textContent=t.name;newType.append(o)}
    function rememberDraft(){
      drafts[slot]={rows,focus,excluded,growth:saveGrowth.checked,type:newType.value,level:newLevel.value};
    }
    function changed(message){
      rememberDraft();
      layoutOnly.checked=false;
      refresh(message);
    }
    function price(){
      const limit=budget.valueAsNumber;
      const valid=Number.isSafeInteger(limit)&&limit>=0;
      const vouchers=Array.from(g.vouchers);
      let paid=0;
      const result=rows.map(t=>{
        if(!recruitment.allowed(t.type))return {t,state:'未征召'};
        const type=g.towerTypes.find(b=>b.id===t.type);
        const existing=g.towers.find(o=>o.position.x===t.x&&o.position.y===t.y);
        if(existing)return {t,state:existing.type===t.type?'已建':'占用'};
        if(g.blockedCells.has(t.x+','+t.y)||g.gifts.some(b=>b.x===t.x&&b.y===t.y)||!isPathValid(t.x,t.y))return {t,state:'占用'};
        if(excluded.has(t))return {t,state:'已排除'};
        const v=vouchers.findIndex(o=>o.type===t.type);
        if(v>=0&&!useFree.checked)return {t,state:'保留额度'};
        const voucher=vouchers[v],base=voucher?.level||1;
        const targetLevel=Math.max(base,skipGrowth()?1:levelOf(t));
        const upgrade=growthCost(type,base,targetLevel);
        const cost=(voucher?0:type.price)+upgrade;
        if(!valid||paid+cost>Math.min(g.money,limit))return {t,state:'超预算',cost,targetLevel};
        if(voucher)vouchers.splice(v,1);
        paid+=cost;
        return {t,state:'待建',cost,targetLevel,voucher,upgrade};
      });
      return {result,paid,valid,picks:result.filter(r=>r.state==='待建')};
    }
    function skipGrowth(){return drafts[slot]?!saveGrowth.checked:layoutOnly.checked}
    function refresh(message=''){
      const plan=plans[slot],match=plan?.terrain===code,dirty=!!drafts[slot];
      const hasLevels=rows.some(t=>levelOf(t)>1);
      layoutOnly.parentElement.hidden=dirty||!hasLevels;
      for(const [j,b] of [...tabs.children].entries()){
        const draft=drafts[j];
        b.setAttribute('aria-pressed',String(slot===j));
        b.textContent='蓝图 '+(j+1)+(draft?' · 草稿':plans[j]?' · '+entries(plans[j]).length+' 座':' · 空');
        b.classList.toggle('bp-dirty',!!draft);
      }
      const c=board(canvas);
      for(const t of g.towers)unitArt.drawTower(c,t.type,t.position.x*40+20,t.position.y*40+20,36,0,0,t.level,operations.skin(t.type),t);
      const {result,paid,picks,valid}=price();
      const focused=result.find(r=>r.t===focus);
      $('bp-detail').textContent=focused?g.towerTypes.find(b=>b.id===focus.type).name+' Lv.'+(focused.targetLevel||(skipGrowth()?1:levelOf(focus)))+' · '+focused.state+(focused.cost!==undefined?' · '+focused.cost.toLocaleString('zh-CN')+' 金':''):'点空格预放，点塔位排除或重新选中。';
      for(const r of result){
        if(r.state==='已建')continue;
        const {t,state}=r,x=t.x*40,y=t.y*40;
        c.save();c.globalAlpha=state==='待建' ? .92 : .42;
        if(state!=='占用')unitArt.drawTower(c,t.type,x+20,y+20,36,0,0,r.targetLevel||(skipGrowth()?1:levelOf(t)),operations.skin(t.type),skipGrowth()?undefined:t);
        c.globalAlpha=1;c.lineWidth=3;
        c.strokeStyle=state==='待建'?'#68f2cb':state==='超预算'?'#f1c26f':state==='占用'?'#fa7c82':'#7d91a5';
        c.strokeRect(x+2,y+2,36,36);c.restore();
      }
      const count=state=>result.filter(r=>r.state===state).length;
      $('bp-name').textContent=dirty?map.name+' · '+rows.length+' 座 · 未保存':plan?plan.name+' · '+entries(plan).length+' 座':'空白蓝图';
      $('bp-name').classList.toggle('bp-dirty',dirty);
      $('bp-discard').hidden=!dirty;
      $('bp-store').disabled=!g.towers.length;
      $('bp-delete').disabled=!plan;
      $('bp-export').disabled=!plan||dirty;
      $('bp-save').disabled=!rows.length||!dirty;
      $('bp-save').textContent='保存到蓝图 '+(slot+1)+(dirty&&hasLevels&&!saveGrowth.checked?' · 仅 1 级':'');
      $('bp-remove').disabled=!focus||!rows.includes(focus);
      $('bp-reset').disabled=!excluded.size;
      apply.disabled=dirty||!valid||!picks.length||!match;
      apply.textContent='部署 '+picks.length+' 座 · '+paid.toLocaleString('zh-CN')+' 金';
      $('bp-summary').textContent=dirty?'保存蓝图后可部署或导出。':!plan?'载入当前布局或点地图预放建筑。':!match?'地图路线不同，无法部署。':!valid?'请输入非负整数预算。':
        '已建 '+count('已建')+' · 占用 '+count('占用')+' · 超预算 '+count('超预算')+' · 已排除 '+count('已排除')+
        (count('保留额度')?' · 保留额度跳过 '+count('保留额度'):'')+'。将使用 '+picks.filter(r=>r.voucher).length+' 份免费额度。升级费用 '+picks.reduce((n,r)=>n+r.upgrade,0).toLocaleString('zh-CN')+' 金。';
      note.textContent=message;
      apply.onclick=()=>{
        if(dirty||!valid||!match||!picks.length||!g.isPaused||g.gameState!=='game')return;
        const now=price();
        if(paid!==now.paid||picks.length!==now.picks.length||picks.some((p,i)=>p.t!==now.picks[i].t||p.voucher!==now.picks[i].voucher||p.cost!==now.picks[i].cost||p.targetLevel!==now.picks[i].targetLevel))return refresh('布局或余额变化，请重新确认。');
        const placed=[];
        const before=g.money;
        for(const {t,voucher,cost,targetLevel,upgrade:upgradeCost} of picks){
          if(bestVoucher(t.type)!==voucher||g.money<cost)break;
          const n=g.towers.length;
          g.selectedTower=t.type;placeTower(t.x,t.y,true);
          if(g.towers.length!==n+1)break;
          const tower=g.towers[n];
          if(supportsMode(tower,t.aim)&&modes.has(t.aim))tower.targetMode=t.aim;
          if(t.squadMask)tower.squadMask=t.squadMask;
          if(t.guardRange)tower.guardRange=t.guardRange;
          if(targetLevel>tower.level){
            g.money-=upgradeCost;g.gameStats.moneySpent+=upgradeCost;tower.invested+=upgradeCost;
            upgradeBy(tower,targetLevel-tower.level);recordUpgrade(tower);
          }
          if(!layoutOnly.checked&&t.branch)frontier.evolve([tower],t.branch,true);
          if(!layoutOnly.checked&&t.mastery)frontier.evolve([tower],t.mastery,true);
          placed.push({t:tower,voucher});
        }
        fieldOps.remember(placed);
        clearBuildChoice();updateSupportAuras();updateGameInfo();updateSkillSelection();updateVoucherLabels();
        if(isMobileVersion)syncMobileChoice();
        showBattleIntel();trials.brief();saveSession();
        if(placed.length)soundManager.playSound('towerPlaceSound');
        fieldOps.header();
        const spent=before-g.money,limit=budget.valueAsNumber;
        budget.value=Math.max(0,limit-spent);
        const undo=$('bp-undo');
        undo.hidden=!placed.length;
        undo.onclick=()=>{
          undo.hidden=true;
          if(!fieldOps.undo())return refresh('建筑状态已改变，无法撤销。');
          if(budget.valueAsNumber===limit-spent)budget.value=limit;
          fieldOps.header();
          refresh('已撤销本次部署，金币与免费额度已退回。');
        };
        refresh('已部署 '+placed.length+' 座，花费 '+spent+' 金币。');
      };
    }
    function select(i,message=''){
      slot=i;$('bp-undo').hidden=true;
      const draft=drafts[i];
      rows=draft?.rows??(plans[i]?.terrain===code?entries(plans[i]):[]);
      focus=draft?.focus??null;excluded=draft?.excluded??new Set();
      saveGrowth.checked=draft?.growth??rows.some(t=>levelOf(t)>1);
      newLevel.value=draft?.level??(rows.length?levelOf(rows.at(-1)):1);
      if(draft)newType.value=draft.type;
      layoutOnly.checked=false;
      refresh(message);
    }
    for(let i=0;i<3;i++){
      const button=document.createElement('button');
      button.onclick=()=>{
        if(i===slot)return;
        if(drafts[slot])rememberDraft();
        select(i);
      };
      tabs.append(button);
    }
    canvas.onclick=e=>{
      const {x,y}=fieldOps.cell(canvas,e),t=rows.find(o=>o.x===x&&o.y===y);
      if(t){
        focus=t;
        if(!['已建','占用'].includes(price().result.find(r=>r.t===t).state)){
          if(excluded.has(t))excluded.delete(t);else excluded.add(t);
        }
        if(drafts[slot])rememberDraft();
        refresh();return;
      }
      if(g.towers.some(a=>a.position.x===x&&a.position.y===y)||g.blockedCells.has(x+','+y)||g.gifts.some(a=>a.x===x&&a.y===y)||!isPathValid(x,y)){
        note.textContent='这个格子已被建筑、地形或路径占用。';return;
      }
      const type=newType.value,level=newLevel.valueAsNumber;
      if(!recruitment.allowed(type)){note.textContent='征召模式尚未解锁该炮塔。';return}
      if(!Number.isInteger(level)||level<1||level>50){note.textContent='等级请输入 1 至 50。';return}
      focus={x,y,type,level,aim:'nearest',squadMask:0,guardRange:0};rows.push(focus);
      if(level>1)saveGrowth.checked=true;
      changed('已预放 '+g.towerTypes.find(a=>a.id===type).name+' · Lv.'+level+' · '+(x+1)+' 列 '+(y+1)+' 行。');
    };
    $('bp-remove').onclick=()=>{
      if(!focus||!rows.includes(focus))return;
      rows=rows.filter(t=>t!==focus);excluded.delete(focus);focus=null;changed('已移除选中的蓝图塔位。');
    };
    saveGrowth.onchange=()=>{
      if(!rows.some(t=>levelOf(t)>1)){if(drafts[slot])rememberDraft();return}
      changed(saveGrowth.checked?'将保留等级、分支与专精。':'保存时将重置为 1 级，移除分支与专精。');
    };
    newLevel.oninput=newType.onchange=()=>{if(drafts[slot])rememberDraft()};
    budget.oninput=layoutOnly.onchange=useFree.onchange=()=>refresh();
    $('bp-reset').onclick=()=>{excluded.clear();refresh()};
    function store(plan){
      const copy=plans.slice();copy[slot]=plan;
      if(!write(copy)){note.textContent='写入失败，原蓝图已保留。';return}
      delete drafts[slot];plans=copy;select(slot,plan?'布局已保存。':'蓝图已删除。');
    }
    const confirmChange=async(title,message,accept,detail='')=>{
      const before=slot;
      return await showGameConfirm({title,message,detail,accept,cancel:'返回编辑',accent:'danger'})&&
        before===slot&&canvas.isConnected&&host.closest('dialog')?.open;
    };
    $('bp-discard').onclick=async()=>{
      if(!drafts[slot]||!await confirmChange('放弃本次修改？','仅清除蓝图 '+(slot+1)+' 的草稿，已保存的布局不受影响。','放弃修改'))return;
      delete drafts[slot];select(slot,'已放弃修改。');
    };
    $('bp-store').onclick=async()=>{
      if(!g.towers.length||drafts[slot]&&!await confirmChange('重新载入布局？','用当前战局的建筑替换本格草稿。已保存的蓝图会保留到下次保存。','载入布局'))return;
      // 先完整载入，允许玩家在保存前改变是否保留成长的决定。
      rows=g.towers.map(t=>({x:t.position.x,y:t.position.y,type:t.type,level:t.level,branch:t.branch,mastery:t.mastery,aim:t.targetMode||'nearest',squadMask:t.squadMask||0,guardRange:t.guardRange||0}));
      excluded.clear();focus=null;changed('已载入 '+rows.length+' 座建筑。确认后保存。');
    };
    $('bp-save').onclick=async()=>{
      const towers=rows.map(t=>({x:t.x,y:t.y,type:t.type,level:saveGrowth.checked?levelOf(t):1,branch:saveGrowth.checked?t.branch:undefined,mastery:saveGrowth.checked?t.mastery:undefined,aim:t.aim||'nearest',squadMask:t.squadMask||0,guardRange:t.guardRange||0}));
      if(!towers.length||entries({towers}).length!==towers.length){note.textContent='蓝图中有无效位置或建筑，无法保存。';return}
      const plan=plans[slot];
      if(plan&&!await confirmChange('覆盖蓝图 '+(slot+1)+'？',plan.name+' · '+entries(plan).length+' 座  →  '+map.name+' · '+towers.length+' 座','确认保存',
        saveGrowth.checked?'保留等级、分支与专精。':'只保存 1 级塔位、索敌与编队。'))return;
      store({name:map.name,terrain:code,towers});
    };
    $('bp-delete').onclick=async()=>{
      if(plans[slot]&&await confirmChange('删除蓝图 '+(slot+1)+'？',plans[slot].name+' · '+entries(plans[slot]).length+' 座','删除蓝图',
        (drafts[slot]?'本格草稿也会删除。':'')+'当前战局不受影响。'))store(null);
    };
    $('bp-export').onclick=()=>{
      const plan=plans[slot];
      if(plan)fieldDownload('终极塔防-蓝图'+(slot+1)+'-'+plan.name+'.json',
        {format:'td-plan-1',terrain:plan.terrain,towers:entries(plan)});
    };
    $('bp-import').onclick=()=>{
      const target=slot;
      const current=()=>target===slot&&canvas.isConnected&&host.closest('dialog')?.open;
      fieldPick(65536,async file=>{
        if(!current())return;
        if(file?.format!=='td-plan-1')throw Error();
        if(file.terrain!==code){note.textContent='路线不匹配，请在相同地图中导入。';return}
        const towers=entries(file),blocked=new Set(map.blockedCells);
        for(const route of map.routes)for(const p of route)blocked.add(p.x+','+p.y);
        if(!towers.length||towers.length!==file.towers.length||towers.some(t=>!modes.has(t.aim)||blocked.has(t.x+','+t.y)))throw Error();
        if(!await confirmChange('导入到蓝图 '+(slot+1)+'？',map.name+' · '+towers.length+' 座','确认导入',
          (plans[slot]||drafts[slot]?'本格的原布局与草稿会被覆盖。':'')+'导入不会自动建造。'))return;
        store({name:map.name,terrain:code,towers:towers.map(({x,y,type,level=1,branch,mastery,aim,squadMask=0,guardRange=0})=>({x,y,type,level,branch,mastery,aim,squadMask,guardRange}))});
      },()=>{if(current())note.textContent='蓝图无效，原布局已保留。'});
    };
    select(slot);
  }
  return {show};
})();
