// 战斗中的建筑卡片和详情。预览只读取战局，升级计算沿用实际结算函数。
const battleUI=(()=>{
  const g=gameData;
  // 每个技能有自己的剪影和高光。用一个本地 SVG 即可适应商店、技能栏和高分屏。
  const emblems={
    energy:['#62b7ff','M21 2L25 13L35 9L29 18L39 21L27 25L30 35L20 29L11 37L13 26L2 22L13 17L7 7L17 12Z','M20 13L14 23H20L19 29L26 18H20Z'],
    rapid:['#52e3bb','M5 10L16 20L5 30H13L24 20L13 10Z M19 10L30 20L19 30H26L37 20L26 10Z','M4 16H9M2 20H13M4 24H9'],
    ice:['#81e0ff','M17 6L20 2L23 6L21 16L29 10L35 11L33 17L24 20L33 23L35 29L29 30L21 24L23 34L20 38L17 34L19 24L11 30L5 29L7 23L16 20L7 17L5 11L11 10L19 16Z','M15 17L20 14L25 17V23L20 26L15 23Z'],
    pierce:['#bb9aff','M4 31L22 13L18 10L37 3L30 22L27 18L9 36L10 30Z','M7 17L15 25M15 9L23 17M16 32L24 24'],
    laser:['#ff779d','M3 31L23 14L30 12L27 19L9 37Z M28 10L32 3L33 9L39 12L33 14L31 20Z','M6 34L28 14M9 17L8 10L15 11M24 32L31 33L30 26'],
    rocket:['#ff9470','M20 2L25 10V23L20 20L15 23V10Z M6 10L12 15V25L8 23L4 26V16Z M34 10L36 16V26L32 23L28 25V15Z','M20 25V36M8 28V33M32 28V33M17 13H23'],
    electro:['#ffe075','M23 2L7 23H18L15 38L34 15H23L27 2Z','M4 15L7 10L12 7M36 23L32 30L27 33M20 9L15 19H23'],
    titan:['#ffad73','M5 15L11 7H27L34 14L28 20H18L13 16L8 20Z M16 21L22 22L17 35L10 33Z','M9 13H26M26 24L30 29L35 30M27 32L30 36'],
    sniper:['#b9d9eb','M19 3H21V14H19Z M19 26H21V37H19Z M3 19H14V21H3Z M26 19H37V21H26Z M20 16L24 20L20 24L16 20Z','M14 8A13 13 0 0 0 8 14M26 8A13 13 0 0 1 32 14M14 32A13 13 0 0 1 8 26M26 32A13 13 0 0 0 32 26'],
    'anti-air':['#65d6eb','M20 3L24 9V15L37 23V27L24 23V30L29 34V37L20 34L11 37V34L16 30V23L3 27V23L16 15V9Z','M5 12L10 7L15 12M25 12L30 7L35 12'],
    howitzer:['#ffcf6a','M17 16L11 5Q20 0 29 5L23 16Z M15 21H3Q3 31 13 36L18 25Z M25 21H37Q37 31 27 36L22 25Z','M24 20A4 4 0 1 1 16 20A4 4 0 1 1 24 20'],
    repair:['#59e4b4','M16 7H24V15H33V24H24V33H16V24H7V15H16Z','M5 12Q7 5 13 4M35 27Q33 34 27 36M17 17H25M21 13V21'],
    storm:['#61d8f8','M4 15Q12 1 28 6Q40 11 31 24Q34 13 25 12Q16 11 17 19Z M36 25Q28 39 12 34Q0 29 9 16Q6 27 15 28Q24 29 23 21Z','M15 21Q14 14 21 14Q28 15 26 22Q24 28 18 25Q15 23 18 20'],
    magnetic:['#cb9bff','M4 7H13V21C13 30 27 30 27 21V7H36V21C36 41 4 41 4 21Z','M5 14H12M28 14H35M22 4L17 12H22L18 20'],
    prism:['#e499ff','M20 4L35 31H5Z','M3 21H19L34 12M19 21H37M19 21L35 30'],
    poison:['#a3e379','M14 4H26V8H24V15L34 30L31 35H9L6 30L16 15V8H14Z','M12 23Q15 19 21 23L28 22M15 29H16M23 15L25 17M31 9H32'],
    shockwave:['#91a7ff','M20 12L27 20L20 28L13 20Z M8 7Q-3 20 8 33L11 30Q3 20 11 10Z M32 7Q43 20 32 33L29 30Q37 20 29 10Z','M14 12Q6 20 14 28M26 12Q34 20 26 28'],
    beacon:['#ffcf67','M20 10L30 34H24L20 24L16 34H10Z M16 10L20 5L24 10L20 15Z','M11 5Q2 11 11 18M29 5Q38 11 29 18M15 26H25'],
    amplifier:['#ddadff','M20 2L32 17L20 33L8 17Z','M20 4V31M10 17H30M4 25L7 31L13 35M36 25L33 31L27 35'],
    bastion:['#77c5ff','M20 3L35 9V18Q34 29 20 37Q6 29 5 18V9Z','M20 9L29 13V18Q29 25 20 31Q11 25 11 18V13ZM20 10V28'],
    hunter:['#ffc178','M3 18Q20 1 37 18Q20 36 3 18Z M14 30L20 34L26 30L20 38Z','M26 18A6 6 0 1 1 14 18A6 6 0 1 1 26 18M20 15V21'],
    capacitor:['#ffcb76','M10 7H16V3H24V7H30V36H10Z','M22 10L15 23H22L19 32L26 18H19Z'],
    glaive:['#64e6cf','M18 17Q1 15 6 4Q14 9 23 7L21 17Q25 2 36 8Q29 14 32 23L23 21Q39 25 33 36Q25 30 17 33L19 23Q15 39 4 32Q11 26 7 17Z','M24 20A4 4 0 1 1 16 20A4 4 0 1 1 24 20']
  };
  function skillIcon(id,card){
    const [color,shape,detail]=emblems[id]||emblems.energy;
    const box=document.createElement('span');
    box.className='ability-emblem';
    card.style.setProperty('--skill-tone',color);
    box.setAttribute('aria-hidden','true');
    box.innerHTML='<svg viewBox="0 0 40 40" fill="none" stroke-linejoin="round" stroke-linecap="round"><path fill="currentColor" d="'+shape+'"/><path d="'+detail+'" stroke="#091b30" stroke-width="3.9" opacity=".76"/><path d="'+detail+'" stroke="#effbff" stroke-width="1.8"/></svg>';
    return box;
  }
  function shopModel(el,type,level){
    const skin=operations.skin(type),key=skin+'/'+level;
    if(el.dataset.previewModel===key)return;
    el.dataset.previewModel=key;
    const icon=unitArt.icon('tower',type,level,skin),old=el.querySelector('.unit-icon');
    if(old)old.replaceWith(icon);else el.prepend(icon);
  }
  // 普通建造、领取礼盒和使用额度后都由同一份属性生成商店卡片。
  function shopStats(el,base,level=1){
    const id=base.id,stats=level===1?base:levelStats(base,level);
    const repair=id==='repair',manual=id==='howitzer',aura=supportTowers.has(id)&&!repair;
    const [,power,rate,range]=el.querySelectorAll('p');
    shopModel(el,id,level);
    hudText(power,supportLabel(id,level)||'伤害 '+stats.damage);
    hudText(rate,aura?'持续生效 · 同类取最高':(repair?'维修':manual?'装填':'攻击')+'间隔 '+Number(stats.fireRate.toFixed(3))+' 秒');
    hudText(range,(repair||manual?'全图':(aura?'覆盖半径 ':'射程 ')+stats.range+' 格')+' · '+layerLabel(id));
  }
  function chooseFromSkill(id){
    const card=towerSelection.querySelector('.tower-option[data-id="'+id+'"]');
    if(!card||selectingTarget()||g.gameState!=='game')return;
    hideAbilityTip();
    if(card.hidden){towerSelection.dataset.filter='all';refreshFilters(towerSelection)}
    card.click();
    if(!isMobileVersion){
      const rail=document.getElementById('tower-selection-container');
      if(rail.classList.contains('tower-selection-collapsed'))document.getElementById('tower-selection-toggle').click();
      card.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  function skillState(option,btn,skill,status,remaining,duration,active){
    const unbuilt=status==='未建造';
    const state=unbuilt?'unbuilt':status?'blocked':active?'active':remaining?'cooling':'ready';
    option.dataset.state=state;
    const type=g.towerTypes.find(t=>t.id===skill.id);
    btn.disabled=!unbuilt&&(!!remaining||!!status||!!active);
    btn.textContent=unbuilt?'去建造':status||(active?'生效 '+active+'秒':remaining?'冷却 '+remaining+'秒':'释放技能');
    btn.setAttribute('aria-label',unbuilt?'选择建造'+type.name:skill.name+' · '+btn.textContent);
    if(unbuilt)btn.title='选择'+type.name+'，点空地后建造';
    else btn.removeAttribute('title');
    const progress=remaining?Math.max(0,1-remaining/Math.max(1,duration)):0;
    option.style.setProperty('--ready',(state==='cooling'||state==='active'?progress*100:0)+'%');
    const sub=option.querySelector('.skill-cooldown-info');
    sub.textContent=type.name+' · '+(state==='active'?'冷却 '+remaining+'秒':Number(duration.toFixed(1))+' 秒');
    const upgrade=option.querySelector('.skill-upgrade-button');
    upgrade.setAttribute('aria-label',skill.level>=5?'已满级':skill.name+'升至 '+(skill.level+1)+' 级');
  }
  function skillPrice(card,price,max){
    const label=card.querySelector('.skill-upgrade-cost'),btn=card.querySelector('.skill-upgrade-button');
    hudText(label,max?'已满级':'升级 '+price+' 金币');
    btn.disabled=max;
    hudText(btn,max?'✓':'+');
    const next=String(max?0:price);
    if(card.dataset.price!==next){card.dataset.price=next;command.priceChanged()}
    card.classList.toggle('over-budget',!max&&g.money<price);
  }
  const number=(v,places=2)=>String(Number(v.toFixed(places)));
  const $=id=>document.getElementById(id);
  function detailNavigation(t,remaining){
    const nav=$('tower-jump');
    if(!nav.onclick)nav.onclick=e=>{
      const button=e.target.closest('[data-jump]');
      if(!button)return;
      const body=nav.nextElementSibling,target=$(button.dataset.jump);
      if(target.hidden)return;
      body.scrollTop+=target.getBoundingClientRect().top-body.getBoundingClientRect().top-10;
    };
    const key=[t.type,remaining>0,!!t.branch,!!t.mastery,t.level>=20,t.level>=40].join('/');
    if(nav.dataset.key===key)return;
    nav.dataset.key=key;
    nav.querySelector('[data-jump=aim-panel]').hidden=!supportsAim(t);
    nav.querySelector('[data-jump=upgrade-preview]').hidden=remaining<=0;
    const growth=nav.querySelector('[data-jump=tower-growth]');
    const choice=!t.mastery&&t.level>=(t.branch?40:20);
    growth.classList.toggle('available',choice);
    growth.textContent=choice?(t.branch?'选专精':'选分支'):'进化';
  }
  function projected(t,n){
    const copy=n?{...t}:t;
    if(n)upgradeBy(copy,n);
    const repair=t.type==='repair',aura=supportTowers.has(t.type)&&!repair;
    const damage=repair?'+'+Math.round(repairPower(copy)):aura?
      supportLabel(t.type,copy.level,copy.skillActive,copy).replace(/^[^0-9]+/,''):number(shotDamage(copy));
    const rows=[[repair?'基础治疗':aura?({beacon:'攻速加成',amplifier:'伤害加成',bastion:'减伤'})[t.type]:'单次伤害',damage]];
    if(repair)rows.push(['建筑维修',String(Math.round(repairBuildingAmount(copy)))]);
    if(!aura)rows.push([repair?'维修间隔':t.type==='howitzer'?'装填间隔':'攻击间隔',number(towerInterval(copy),3)+' 秒']);
    if(!repair&&t.type!=='howitzer')rows.push([aura?'覆盖半径':'射程',number(attackRange(copy))+' 格']);
    rows.push(['耐久上限',String(copy.maxHealth)]);
    return {level:copy.level,rows};
  }
  function updateComparison(section,columns){
    // 蓄能、追猎等会不断改变伤害。复用表格，保留滚动位置和焦点。
    const box=section.querySelector('.upgrade-comparison');
    const shape=columns.length+'/'+columns[0].rows.length;
    let table=box.firstElementChild;
    if(box.dataset.shape!==shape||!table){
      box.dataset.shape=shape;
      table=document.createElement('table');
      const head=table.createTHead().insertRow(),body=table.createTBody();
      const label=(row,scope)=>{
        const cell=document.createElement('th');cell.scope=scope;row.append(cell);
      };
      label(head,'col');
      for(const col of columns)label(head,'col');
      for(const _ of columns[0].rows){
        const row=body.insertRow();label(row,'row');
        for(const col of columns)row.insertCell();
      }
      box.replaceChildren(table);
    }
    const head=table.rows[0].cells;
    hudText(head[0],'属性');
    columns.forEach((col,i)=>hudText(head[i+1],'Lv.'+col.level));
    columns[0].rows.forEach(([name,base],i)=>{
      const cells=table.rows[i+1].cells;
      hudText(cells[0],name);
      columns.forEach((col,j)=>{
        const cell=cells[j+1],value=col.rows[i][1];
        hudText(cell,value);
        cell.classList.toggle('increased',value!==base);
      });
    });
  }
  function upgradePreview(t,cost,bulkCost){
    const section=document.getElementById('upgrade-preview');
    const wallet=document.querySelector('#tower-wallet b');
    const balance=Math.floor(g.money),money=balance.toLocaleString('zh-CN');
    if(wallet.textContent!==money)wallet.textContent=money;
    const track=document.querySelector('.tower-health-track');
    const health=Math.max(0,Math.min(100,Math.round(100*t.health/t.maxHealth)));
    if(track.dataset.value!==String(health)){
      track.dataset.value=health;track.style.setProperty('--hp',health+'%');
      track.classList.toggle('critical',health<=30);
    }
    const remaining=MAX_TOWER_LEVEL-t.level;
    detailNavigation(t,remaining);
    for(const [id,price] of [['upgrade-tower',cost],['upgrade10-tower',bulkCost]]){
      const action=$(id),bulk=id==='upgrade10-tower';
      const short=remaining>0&&price>balance,full=remaining<=0;
      const label=full?'已满级':bulk?'升 '+Math.min(10,remaining)+' 级':'升级';
      const sub=short?'差 '+(price-balance):!full&&bulk&&remaining>=10?'免 1 级费用':'';
      const hint=short?'还差 '+(price-balance)+' 金币':!full?'升级后剩余 '+(balance-price)+' 金币':'已满级';
      if(action.title!==hint)action.title=hint;
      const hidden=bulk&&remaining<=1;
      if(action.hidden!==hidden)action.hidden=hidden;
      if(action.disabled!==full)action.disabled=full;
      action.classList.toggle('short-gold',short);
      const amount=action.querySelector('span');
      if(amount.hidden!==full)amount.hidden=full;
      hudText(action.querySelector('b'),label);
      hudText(amount,String(price));
      hudText(action.querySelector('small'),sub);
      const aria=full?label:label+'，花费 '+price+' 金币，'+hint;
      if(action.getAttribute('aria-label')!==aria)action.setAttribute('aria-label',aria);
    }
    if(section.hidden!==(remaining<=0))section.hidden=remaining<=0;
    if(remaining<=0)return;
    const next=[0,1];if(remaining>1)next.push(Math.min(10,remaining));
    const columns=next.map(n=>projected(t,n));
    const key=JSON.stringify(columns);
    if(section.dataset.preview===key)return;
    section.dataset.preview=key;
    updateComparison(section,columns);
  }
  return {skillIcon,shopStats,chooseFromSkill,skillState,skillPrice,upgradePreview};
})();
