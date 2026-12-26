// 主菜单、开局简报和战斗面板都使用同一份模式定义。
const command=(()=>{
  const $=id=>document.getElementById(id),g=gameData;
  const modes={
    classic:['经典防守','先在弯道部署能量炮，再补对空火力。可自由组合挑战、肉鸽和征召。'],
    gold:['淘金模式','开局资金 ×4，过波奖励 ×3。建筑击杀原生敌军得 3 倍金币，每 5 波金潮为 6 倍。累计 25 次有效击杀自动开启金箱。可搭配无尽和肉鸽。'],
    convoy:['移动要塞','护送核心走完主路后半程。每清一波前进一站，共 12 波，最后迎战首领。开局双倍资金。'],
    hunt:['赏金挑战','首波侦察后，每波自选敌军与赏金。可叠加肉鸽、征召和无尽。首领波固定。'],
    rescue:['残局大师','核心只剩 15 点，接管受损的防线，用有限资金守住第 16 至 18 波。开局暂停，先检查薄弱处。']
  };
  const selected=()=>$('scenario')?.value||'classic';
  const fixed=k=>k==='convoy'||k==='rescue';
  const initial=(amount,key=selected())=>key==='gold'?amount*4:key==='convoy'?amount*2:key==='rescue'?Math.floor(amount*.8):amount;
  const name=k=>Object.hasOwn(modes,k)?modes[k][0]:modes.classic[0];
  const pref=k=>{try{return localStorage.getItem('td.ui.'+k)}catch{return null}};
  function store(k,v){try{localStorage.setItem('td.ui.'+k,v)}catch{}}
  function autoBattle(){return $('gold-auto-toggle')?.getAttribute('aria-pressed')==='true'}
  let expandOnPause=pref('pause-expanded')!=='false';
  function pauseDefaultExpanded(){return expandOnPause}
  // 金币只要没有跨过下一档建造价格，就不用反复查询商店和快捷栏。
  let minBudget=0,nextPrice=0;
  function priceChanged(){minBudget=nextPrice=0}
  function refreshPrices(force=false){
    const money=g.money;
    if(!force && money>=minBudget && money<nextPrice)return;
    minBudget=-Infinity;nextPrice=Infinity;
    for(const card of document.querySelectorAll('#tower-selection .tower-option,#quick-build button,#game-screen .ability[data-price],#upgrade-regen[data-price]')){
      const type=card.dataset.id||card.dataset.type;
      const shop=card.classList.contains('tower-option')||!!card.dataset.type;
      const cost=shop&&bestVoucher(type)?0:Number(card.dataset.price);
      const short=money<cost;
      if(short)nextPrice=Math.min(nextPrice,cost);
      else minBudget=Math.max(minBudget,cost);
      if(!force&&short===card.classList.contains('over-budget'))continue;
      card.classList.toggle('over-budget',short);
      if(!shop||!card.dataset.id)continue;
      const lines=Array.from(card.querySelectorAll('h3,p:not([hidden])'),el=>el.matches('h3')?
        el.firstChild.textContent+' · '+el.querySelector('.tower-role').textContent:el.textContent);
      card.title=lines.join('\n')+(short?'\n金币不足，仍可预览射程':'');
      card.setAttribute('aria-label',[lines[0],layerLabel(type),lines[1],short?'金币不足，可预览':''].filter(Boolean).join('，'));
    }
  }
  function shop(panel){
    const nav=panel.querySelector('nav');if(!nav)return;
    const btn=document.createElement('button');btn.className='shop-switch';
    const set=compact=>{panel.classList.toggle('compact-shop',compact);btn.innerHTML='<i class="fa fa-'+(compact?'list':'th-large')+'" aria-hidden="true"></i>';btn.title=compact?'查看详细属性':'切换精简视图';btn.setAttribute('aria-label',btn.title)};
    set(pref('shop')!=='list');
    btn.onclick=()=>{
      const host=panel.closest('.mobile-panel')||panel;
      const top=nav.getBoundingClientRect().bottom;
      const first=[...panel.querySelectorAll('.tower-option:not([hidden])')].find(el=>el.getBoundingClientRect().bottom>top);
      const compact=!panel.classList.contains('compact-shop');
      set(compact);store('shop',compact?'grid':'list');
      if(first&&host.scrollTop>0)host.scrollTop+=first.getBoundingClientRect().top-nav.getBoundingClientRect().bottom;
    };
    nav.append(btn);
  }
  function brief(){
    if(!$('scenario'))return;
    const key=selected(),m=mapConfigs[g.selectedMap];
    $('scenario-note').textContent=modes[key][1]+(fixed(key)?' 使用固定波次，关闭无尽、肉鸽和征召。':'');
    for(const id of ['endless-mode-toggle','rogue-toggle','recruit-toggle'])$(id).disabled=fixed(key);
    document.querySelector('.mission-modifiers').hidden=$('modifier-help').hidden=fixed(key);
    const auto=$('gold-auto-toggle'),row=$('gold-auto-row'),autoNote=$('gold-auto-note');
    if(auto&&row){const visible=key==='gold';row.hidden=!visible;if(autoNote)autoNote.hidden=!visible;auto.disabled=!visible;}
    const lengths=m.routes.map(r=>r.length),shortest=Math.min(...lengths),longest=Math.max(...lengths);
    $('lane-summary').textContent=`${m.routes.length} 条路线 · ${shortest===longest?shortest:shortest+'–'+longest} 格 · `;
  }
  function screen(state){
    if(state!=='game'){document.body.classList.remove('focus-play');const f=$('layout-prefs')?.querySelector('button');if(f)f.textContent='沉浸模式'+(isMobileVersion?'':'  ·  `')}
    if(state==='menu'&&$('scenario')){operations.leave();$('scenario').value='classic';$('site-toggle').checked=false}
  }
  function init(){
    $('start-game').insertAdjacentHTML('afterend','<button id="choose-mode" class="menu-button"><i class="fa fa-compass"></i>选择玩法</button>');
    for(const [key,[name]] of Object.entries(modes))$('scenario').add(new Option(name,key));
    $('scenario').onchange=refreshMissionStats;operations.init();brief();
    const auto=$('gold-auto-toggle');
    if(auto){const enabled=pref('gold-auto')==='true';auto.setAttribute('aria-pressed',String(enabled));auto.textContent=enabled?'已启用':'已禁用';auto.onclick=()=>{const on=auto.getAttribute('aria-pressed')!=='true';auto.setAttribute('aria-pressed',String(on));auto.textContent=on?'已启用':'已禁用';store('gold-auto',String(on));brief()}}
    brief();
    $('choose-mode').onclick=()=>{changeGameState('difficulty');$('scenario').focus({preventScroll:true});$('scenario').scrollIntoView({block:'nearest'})};
    $('pause-tools').insertAdjacentHTML('beforeend','<details name="pause-sections" id="layout-prefs"><summary>操作布局</summary><section></section></details>');
    function control(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('layout-prefs').querySelector('section').append(b);return b}
    const focus=()=>{document.body.classList.toggle('focus-play');sync();resizeCanvas()};
    const f=control('沉浸模式',focus);function sync(){f.textContent=document.body.classList.contains('focus-play')?'恢复完整界面':'沉浸模式'+(isMobileVersion?'':'  ·  `')}
    sync();
    const pauseSetting=$('setting-pause-expanded');
    function setPausePreference(on){
      expandOnPause=on;store('pause-expanded',String(on));pauseExpandedLabel();
    }
    pauseSetting.onchange=()=>setPausePreference(pauseSetting.checked);
    const pauseExpanded=control('',()=>setPausePreference(!expandOnPause));
    pauseExpanded.id='pause-default';
    function pauseExpandedLabel(){
      pauseSetting.checked=expandOnPause;
      pauseExpanded.textContent='暂停时默认展开：'+(expandOnPause?'是':'否');
      pauseExpanded.setAttribute('aria-pressed',String(expandOnPause));
      pauseExpanded.title='从下次暂停开始生效。收起后仍可在顶部点“展开”。';
    }
    pauseExpandedLabel();
    const links=[...$('settings-links').querySelectorAll('button')];
    const settings=$('settings-screen').querySelector('.settings-container');
    function currentGroup(){
      if(!settings.clientHeight)return;
      const top=settings.getBoundingClientRect().top+Math.min(70,settings.clientHeight*.2);
      const bottom=settings.scrollHeight-settings.clientHeight-settings.scrollTop<2;
      const active=bottom&&settings.scrollTop>0?links.at(-1):
        links.filter(link=>$(link.getAttribute('aria-controls')).getBoundingClientRect().top<=top).at(-1)||links[0];
      for(const link of links){
        if(link===active)link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      }
    }
    links[0].setAttribute('aria-current','location');
    settings.addEventListener('scroll',currentGroup,{passive:true});
    if(window.ResizeObserver)new ResizeObserver(currentGroup).observe(settings);
    for(const link of links){
      link.onclick=()=>{
        const section=$(link.getAttribute('aria-controls'));
        section.scrollIntoView({block:'start'});
        section.tabIndex=-1;
        section.focus({preventScroll:true});
        currentGroup();
      };
    }
    if(isMobileVersion){
      const hand=control('切换操作侧',()=>{document.body.classList.toggle('left-play');store('left',String(document.body.classList.contains('left-play')));handLabel()});
      function handLabel(){hand.textContent='常用操作放在'+(document.body.classList.contains('left-play')?'右侧':'左侧')}
      document.body.classList.toggle('left-play',pref('left')==='true');handLabel();
    }else document.addEventListener('keydown',e=>{if(e.code==='Backquote'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&g.gameState==='game'&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea,select,[contenteditable]'))focus()});
  }
  return {init,shop,refreshPrices,priceChanged,brief,screen,modes,selected,fixed,initial,name,autoBattle,pauseDefaultExpanded};
})();

