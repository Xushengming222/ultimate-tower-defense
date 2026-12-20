// 远征只保存已结算的节点。中途离开可从该节点重试。
const voyage=(()=>{
  const baseKey=sessionKey+'.voyage.1';
  let hard=false;
  const key=()=>baseKey+(hard?'.siege':'');
  const commanders=['虫母','虚空巨鲸','机械母舰','深渊双子','熔岩泰坦'];
  const reserves=[
    {mirror:4,burrow:4,healer:2},{escort:3,drone:9,fast:6},{jammer:3,walker:4,'ice-mage':4},
    {truck:5,parasite:4,mech:5},{priest:4,walker:5,charger:7}
  ];
  function describe(w){
    return Object.entries(w).map(([id,n])=>gameData.monsterTypes.find(m=>m.id===id).name+' ×'+n).join('、');
  }
  function brief(section){
    const v=active();
    section.replaceChildren();
    const add=text=>{const p=document.createElement('p');p.textContent=text;section.append(p)};
    add((v.hard?'逆境 · ':'常规 · ')+lands[v.r.land][0]+' ｜ 备用能量 '+Math.round(v.energy||0)+' 点');
    v.waves.forEach((w,i)=>{
      if(i+v.first>=gameData.currentWave)add('第 '+(i+1)+' 批 · '+describe(w));
    });
    if(v.form)add(v.form+'领主 · '+atlas.forms[v.form][1]);
    add('火力加成 '+Math.round((v.power-1)*100)+'% · 无漏怪可额外获得一星。');
  }
  function replenish(){
    const v=active();
    if(!v?.energy)return;
    const n=Math.min(v.energy,skillCapacity-gameData.skillPoints);
    gameData.skillPoints+=n;v.energy-=n;
  }
  const lands=[
    ['青苔前哨','classic','铁壁','normal','林地掩护，开局获得 15 护盾'],
    ['潮汐双岸','tide','时隙','drone','逆风，无人机移速降低 15%'],
    ['冰封闸口','lock','静默','ice-mage','严寒，所有敌人减速 8%'],
    ['脉冲峡谷','pulse','棱甲','mech','蓄能，开局技能点 +30'],
    ['风眼堡垒','compass','熔心','charger','逆流，所有建筑射程 +0.5 格']
  ];
  const guards=[{burrow:4,mirror:3},{escort:4,drone:8},{jammer:3,walker:4},{truck:4,parasite:5},{priest:4,walker:4,mirror:4}];
  const fresh=()=>({land:0,step:0,cash:0,cores:0,stars:0,tech:[0,0,0],wins:0,plan:[],relics:[],revision:0,medals:Array(25).fill(0),runScore:0,best:0});
  function read(){
    try{
      const r=JSON.parse(localStorage.getItem(key()));
      if(r&&lands[r.land]&&Number.isInteger(r.step)&&r.step>=0&&r.step<=7&&Array.isArray(r.tech)&&Array.isArray(r.plan)&&Array.isArray(r.relics))return {...fresh(),...r};
    }catch{}
    return fresh();
  }
  function save(r){
    try{
      if(read().revision!==r.revision)throw Error();
      localStorage.setItem(key(),JSON.stringify({...r,revision:r.revision+1}));
      return true;
    }catch{return false}
  }
  const active=()=>frontier.practice?.voyage;
  const names=['补给','火力','护盾'],gems=['增幅器','护盾晶片','能量罐'];
  function show(host){
    const r=read(),[name,map,usual,enemy,weather]=lands[r.land];
    const boss=hard?commanders[r.land]:usual;
    const stages=['遭遇','岔路','商店','险道','事件','关隘','休整','首领'];
    host.innerHTML='<div class="voyage"><h3>战区 '+(r.land+1)+' / 5　'+name+'　·　'+stages[r.step]+'</h3><div class="voyage-road"></div>'+
      '<div class="op-pair"><div><canvas class="op-board"></canvas><p></p><small></small></div><div class="op-controls"><strong></strong></div></div>'+
      '<details><summary>远征科技　·　'+r.stars+' 点可用　·　通关 '+r.wins+' 次</summary><div class="voyage-tech"></div></details>'+
      '<p>每站自动保存。失守可重试，离开战斗后从本节点重新布防。胜利继承 25% 余额，最多 1500 金。每区首领掉落遗物。科技跨轮次保留，仅限远征。</p><button class="op-danger">重开远征</button><output></output></div>';
    const $=q=>host.querySelector(q),box=$('.op-controls');
    const banner=document.createElement('div');
    banner.className='journey-mode';
    banner.innerHTML='<div><button>常规远征</button><button>逆境远征</button></div><span></span><div class="journey-medals"></div>';
    $('.voyage').prepend(banner);
    [...banner.querySelectorAll('button')].forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===Number(hard));
      b.onclick=()=>{hard=!!i;show(host)};
    });
    banner.querySelector('span').textContent='本轮 '+r.runScore+' / 65 ★　通关纪录 '+r.best+' ★';
    const medalBox=banner.querySelector('.journey-medals');
    for(let i=0;i<5;i++){
      const total=r.medals.slice(i*5,i*5+5).reduce((a,b)=>a+b,0);
      const tag=document.createElement('span');tag.textContent=lands[i][0]+' '+total+'/13';
      if(i===r.land)tag.className='active';medalBox.append(tag);
    }
    const intro=document.createElement('small');intro.textContent=(hard?'逆境独立存档 · 额外增援波，首领带队出击。':'两条远征独立保存。')+' 通关、零漏怪、精英路线各得一星，战区显示各站历史最高星数。';
    banner.append(intro);
    drawPreview($('canvas'),mapConfigs[map]);
    $('p').textContent=mapConfigs[map].name+' · '+weather;
    $('.op-pair small').textContent='遗物　'+(r.relics.map(i=>gems[i]).join('、')||'暂无');
    $('strong').textContent='补给金 '+r.cash+'　·　远征币 '+r.cores;
    stages.forEach((s,i)=>{
      const el=document.createElement('span');el.textContent=s;el.className=i<r.step?'done':i===r.step?'here':'';
      $('.voyage-road').append(el);
    });
    const commit=()=>{const expanded=$('details').open;if(save(r)){show(host);$('details').open=expanded}else{show(host);$('output').textContent='保存失败，请检查空间或其他页面的进度。'}};
    $('.op-danger').onclick=()=>{if(confirm('重置本次路线和遗物？已解锁科技与科技点保留。')){
      const {stars,tech,wins,revision,medals,best}=r;Object.assign(r,fresh(),{stars,tech,wins,revision,medals,best});commit();
    }};
    function button(label,fn,disabled=false,parent=box){
      const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=fn;parent.append(b);
    }
    names.forEach((n,i)=>button(n+' '+r.tech[i]+'/3 · '+['初始金 +150','伤害 +4%','护盾 +10'][i],()=>{
      r.tech[i]++;r.stars--;commit();
    },!r.stars||r.tech[i]>=3||i>0&&!r.tech[0],$('.voyage-tech')));
    $('.voyage-tech').insertAdjacentHTML('beforeend','<small>每级消耗 1 点，先解锁补给。每守住一场获得 1 点。</small>');
    const advance=()=>{r.step++;commit()};
    if(r.step===2){
      gems.forEach((n,i)=>button(n+' · '+['伤害 +6%','初始护盾 +18','备用能量 +20'][i]+' / 2 币',()=>{r.cores-=2;r.relics.push(i);advance()},r.cores<2));
      button('保留远征币，继续前进',advance);return;
    }
    if(r.step===4){
      button('开启遗迹箱 · 随机获得 150～450 金',()=>{r.cash+=150+Math.floor(Math.random()*301);advance()});
      button('拆解遗迹 · 获得 1 远征币',()=>{r.cores++;advance()});return;
    }
    if(r.step===6){
      button('修整装甲 · 首领战额外 40 护盾',()=>{r.rest=true;advance()});
      button('补充物资 · 获得 400 金',()=>{r.cash+=400;advance()});return;
    }
    const gate=r.step===7,rank=[0,1,3,5,7].indexOf(r.step),wave=2+r.land*6+rank;
    const gold=2100+3500*r.land+500*rank+150*r.tech[0]+r.cash;
    const hint=document.createElement('small');hint.textContent='开局 '+gold+' 金 · '+(gate?boss+'领主':gameData.monsterTypes.find(m=>m.id===enemy).name+' 出没');
    box.append(hint);
    if(hard||gate){
      const intel=document.createElement('small');
      intel.textContent=(gate?atlas.forms[boss][1]+' ':'')+(hard?'增援 · '+describe(reserves[r.land]):'');
      box.append(intel);
    }
    const use=document.createElement('input');use.type='checkbox';
    if(r.plan.length){
      const label=document.createElement('label');label.className='op-check';label.append('按上次布局付费重建空位',use);box.append(label);
    }
    // 每区三处分岔各有常规与精英战，另有一个关隘和一个独立首领。
    for(const elite of (rank<3?[false,true]:[false])){
      const guard=guards[r.land],power=elite?1.55+.35*r.land:1;
      const second={heavy:4+rank,[enemy]:6+rank};
      if(elite)for(const [id,n] of Object.entries({...guard,shield:4,healer:3}))second[id]=(second[id]||0)+n;
      const waves=gate?[{boss:1,...(hard?reserves[r.land]:{})}]:[{normal:8+rank,fast:4+r.land},second];
      if(hard&&!gate)waves.push(reserves[r.land]);
      if(elite){
        const risk=document.createElement('small');
        risk.textContent='精英路线全员生命 ×'+power.toFixed(2)+'，增援含 '+Object.keys(guard).map(id=>gameData.monsterTypes.find(m=>m.id===id).name).join('、');
        box.append(risk);
      }
      button(gate?'进入首领战':elite?'精英路线 · 2 币 · 额外护卫':'常规路线 · 1 币',()=>{
        const count=i=>r.relics.filter(k=>k===i).length;
        const v={r,elite,hard,waves,form:gate?boss:null,energy:20*count(2)+(r.land===3?30:0),enemyPower:power,first:wave,power:1+.04*r.tech[1]+.06*count(0)};
        frontier.simulate({voyage:v,form:gate?boss:null,wave,waves:wave+waves.length-1,gold},map);
        const g=gameData;
        addCoreShield(10*r.tech[2]+18*count(1)+(r.rest?40:0)+(r.land===0?15:0));
        replenish();
        if(use.checked)for(const t of r.plan){
          const base=g.towerTypes.find(b=>b.id===t.type);
          if(!base||base.price>g.money||g.blockedCells.has(t.x+','+t.y))continue;
          const n=g.towers.length;g.selectedTower=t.type;placeTower(t.x,t.y,true);
          if(g.towers.length>n){g.towers[n].targetMode=t.aim;if(orders.validGuard(t.guardRange))g.towers[n].guardRange=t.guardRange||0}
        }
        clearBuildChoice();updateSupportAuras();updateGameInfo();updateSkillSelection();refreshEnergy();
        sessionNotice(name+' · '+weather);
      });
    }
  }
  function report(screen,won){
    const v=active(),r=v.r,g=gameData;
    if(v.finished)return;
    v.finished=true;
    const btn=screen.querySelector('footer button:last-child');
    btn.textContent='返回远征路线';btn.onclick=()=>{changeGameState('menu');frontier.show('voyage')};
    const info=screen.querySelector('.report-map');
    if(!won){info.textContent='远征失守 · 本节点可重新挑战';return}
    r.stars++;r.cores+=v.elite?2:1;r.cash=Math.min(1500,Math.floor(g.money*.25));
    r.plan=g.towers.map(t=>({...t.position,type:t.type,aim:t.targetMode||'nearest',guardRange:t.guardRange||0}));
    const index=r.land*5+[0,1,3,5,7].indexOf(r.step);
    const clean=!Object.keys(g.gameStats.field?.breaches||{}).length;
    const stars=1+Number(v.elite)+Number(clean);
    r.medals[index]=Math.max(r.medals[index],stars);r.runScore+=stars;
    info.textContent='★'.repeat(stars)+(clean?' 零漏怪':' 守住防线')+' · 科技 +1 · 继承 '+r.cash+' 金';
    if(++r.step===8){
      r.step=0;r.rest=false;r.plan=[];
      r.relics.push(r.land%3);
      if(++r.land===lands.length){
        const {stars,tech,wins,revision,runScore,medals}=r;
        Object.assign(r,fresh(),{stars,tech,wins:wins+1,revision,medals,best:Math.max(runScore,r.best)});
        info.textContent='五大战区收复 · 本轮 '+runScore+' ★ · 最佳 '+r.best+' ★';
      }
    }
    if(!save(r))info.textContent='进度保存失败，请检查本机空间或其他页面。';
  }
  return {show,active,report,read,brief,replenish,current:()=>active()?.waves[gameData.currentWave-active().first]};
})();