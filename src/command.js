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
  function shop(panel){
    const nav=panel.querySelector('nav');if(!nav)return;
    const btn=document.createElement('button');btn.className='shop-switch';
    const set=compact=>{panel.classList.toggle('compact-shop',compact);btn.innerHTML='<i class="fa fa-'+(compact?'list':'th-large')+'"></i>';btn.title=compact?'显示详细属性':'使用双列图标';btn.setAttribute('aria-label',btn.title)};
    set(pref('shop')!=='list');btn.onclick=()=>{const compact=!panel.classList.contains('compact-shop');set(compact);store('shop',compact?'grid':'list')};nav.append(btn);
    for(const card of panel.querySelectorAll('.tower-option'))card.title=Array.from(card.children).map(n=>n.innerText).filter(Boolean).join('\n');
  }
  function brief(){
    if(!$('scenario'))return;
    const key=$('scenario').value,m=mapConfigs[g.selectedMap];
    $('scenario-note').textContent=modes[key][1]+(fixed(key)?' 使用固定波次，关闭无尽、肉鸽和征召。':'');
    for(const id of ['endless-mode-toggle','rogue-toggle','recruit-toggle']){
      const el=$(id);if(!el)continue;
      el.disabled=fixed(key);el.closest('.mode-row').hidden=fixed(key);
      const note=el.closest('.mode-row').nextElementSibling;
      if(note?.matches('small'))note.hidden=fixed(key);
    }
    $('lane-summary').textContent=`${m.routes.length} 条路线  ·  最短 ${Math.min(...m.routes.map(r=>r.length-1))} 格  ·  ${m.cores.length} 个核心`;
  }
  function screen(state){
    if(state!=='game'){document.body.classList.remove('focus-play');const f=$('layout-prefs')?.querySelector('button');if(f)f.textContent='沉浸模式'+(isMobileVersion?'':'  ·  `')}
    if(state==='menu'&&$('scenario')){operations.leave();$('scenario').value='classic';$('site-toggle').checked=false}
  }
  function init(){
    $('start-game').insertAdjacentHTML('afterend','<button id="choose-mode" class="menu-button"><i class="fa fa-compass"></i>选择玩法</button>');
    $('mission-levels').insertAdjacentHTML('afterbegin',`<section class="mission-order"><label for="scenario">本局玩法</label><select id="scenario"></select><p id="scenario-note"></p><small id="lane-summary"></small><label class="site-option"><input type="checkbox" id="site-toggle"> 启用战场设施和地形</label></section>`);
    for(const [key,[name]] of Object.entries(modes))$('scenario').add(new Option(name,key));
    $('scenario').onchange=refreshMissionStats;operations.init();brief();
    $('choose-mode').onclick=()=>{changeGameState('difficulty');$('scenario').focus();$('scenario').scrollIntoView({block:'nearest'})};
    $('pause-tools').insertAdjacentHTML('beforeend','<details name="pause-sections" id="layout-prefs"><summary>操作布局</summary><section></section></details>');
    function control(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('layout-prefs').querySelector('section').append(b);return b}
    const focus=()=>{document.body.classList.toggle('focus-play');sync();resizeCanvas()};
    const f=control('沉浸模式',focus);function sync(){f.textContent=document.body.classList.contains('focus-play')?'恢复完整界面':'沉浸模式'+(isMobileVersion?'':'  ·  `')}
    sync();
    if(isMobileVersion){
      const hand=control('切换操作侧',()=>{document.body.classList.toggle('left-play');store('left',String(document.body.classList.contains('left-play')));handLabel()});
      function handLabel(){hand.textContent='常用操作放在'+(document.body.classList.contains('left-play')?'右侧':'左侧')}
      document.body.classList.toggle('left-play',pref('left')==='true');handLabel();
    }else document.addEventListener('keydown',e=>{if(e.code==='Backquote'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&g.gameState==='game'&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea,select,[contenteditable]'))focus()});
  }
  return {init,shop,brief,screen,modes,selected,fixed,initial,name};
})();

