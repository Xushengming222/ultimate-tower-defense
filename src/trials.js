// 试炼使用演练的隔离机制，普通关卡不读取试炼星级或编队。
const trials=(()=>{
  const $=id=>document.getElementById(id);
  const key=sessionKey+'.trials.v1';
  const stages=[
    {id:'bend',name:'转角哨兵',map:'classic',tag:'交叉火力',wave:3,gold:1300,limit:3,
      hint:'把炮塔放在折返段内侧，让同一座塔有多次攻击机会。优先升级能同时覆盖两段路的塔。',
      waves:[{normal:9,fast:3},{heavy:5,fast:10},{sprinter:9,heavy:7,fast:6}]},
    {id:'sky',name:'低空走廊',map:'tide',tag:'双核防空',wave:8,gold:2450,silent:true,
      hint:'无人机直飞各自的核心。中间的防空炮可以兼顾两条航线，另留地面火力对付装甲兵。',
      waves:[{drone:12},{drone:14,fast:8},{heavy:7,drone:18},{drone:26,mech:4}]},
    {id:'armor',name:'铁甲车队',map:'fork',tag:'破盾与禁疗',wave:13,gold:4300,budget:4900,
      hint:'电磁炮能击破护盾，速射炮可快速拆甲。用激光炮压制治疗，尽量在分流前歼灭车队。',
      waves:[{carapace:10,fast:8},{shielder:10,shield:6},{mender:7,healer:5,heavy:10},{shield:8,mech:7,carapace:8}]},
    {id:'frost',name:'冰封前哨',map:'lock',tag:'解冻支援',wave:17,gold:6800,limit:7,
      hint:'烈焰解冻塔能让周围建筑恢复工作。把主力集中在合流处，避免寒冰法师分散火力。',
      waves:[{'ice-mage':6,fast:12},{mech:9,'ice-mage':7},{sprinter:12,shield:7,'ice-mage':6},{'ice-mage':10,heavy:12,shielder:5}]},
    {id:'echo',name:'静默峡谷',map:'pulse',tag:'干扰预警',wave:23,gold:10200,silent:true,form:'静默',
      hint:'静默会压制附近三座攻击塔。将远程火力分散在锁定范围外，再用防空炮拦截首领火箭。',
      waves:[{phase:12,fast:9},{drone:16,mech:9},{absorber:9,heavy:8,shield:6},{boss:1}]},
    {id:'forge',name:'熔炉之眼',map:'compass',tag:'四面合围',wave:32,gold:18000,budget:20500,form:'熔心',
      hint:'四路敌人共用一座核心。让速射炮和激光炮触发过热，再用重炮抓住三秒的增伤窗口。',
      waves:[{heavy:12,fast:16},{drone:20,mech:9},{phase:12,carapace:14,shield:6},{breaker:8,healer:6,mech:10,drone:12},{boss:1}]}
  ];
  let selected=0;
  const active=()=>frontier.practice?.trial;
  const number=()=>gameData.currentWave-active().wave+1;
  const label=(wave=gameData.currentWave)=>active()?'试炼 '+(wave-active().wave+1)+'/'+active().waves.length:'第 '+wave+' 波';
  const current=()=>active()?.waves[number()-1];
  const final=()=>active()&&number()>=active().waves.length;
  function records(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(data&&typeof data==='object'&&!Array.isArray(data))return data;
    }catch{}
    return {};
  }
  const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
  const score=(data,s)=>Math.max(0,Math.min(3,Math.trunc(Number(data[s.id]?.stars)||0)));
  function goals(s){
    const g=gameData,b=g.gameStats;
    return [
      ['守住全部 '+s.waves.length+' 波',true],
      ['核心和护盾均未受伤',g.currentGameDamageTaken===0],
      s.limit?['累计建造不超过 '+s.limit+' 座',b.towersBuilt<=s.limit]:
        s.silent?['不使用玩家技能',b.skillsUsed===0]:
        ['累计花费不超过 '+s.budget.toLocaleString('zh-CN')+' 金币',b.moneySpent<=s.budget]
    ];
  }
  function lineup(host,wave,s){
    host.replaceChildren();
    for(const [id,n] of Object.entries(wave)){
      const unit=gameData.monsterTypes.find(t=>t.id===id);
      const item=document.createElement('span');
      item.textContent=(id==='boss'?s.form+'领主':unit.name)+' ×'+n;
      item.title=id==='boss'?atlas.forms[s.form][1]:unit.special;
      item.prepend(unitArt.icon('enemy',id,1,'default',id==='boss'?{form:s.form}:null));
      host.append(item);
      enemyBrief.bind(item,id,id==='boss'?s.form:null);
    }
  }
  function show(main){
    const data=records();
    const total=stages.reduce((sum,s)=>sum+score(data,s),0);
    main.innerHTML=`<div class="trial-heading"><h3>战术试炼</h3><b>★ ${total} / ${stages.length*3}</b></div>
      <div class="trial-stages"></div><div class="op-pair trial-grid">
      <div><canvas class="op-board" aria-label="试炼地图"></canvas><div class="atlas-tabs" id="trial-waves"></div>
      <div class="trial-units" aria-live="polite"></div></div>
      <div class="op-controls"><h3 id="trial-title"></h3><small id="trial-info"></small><div class="trial-goals"></div>
      <p id="trial-hint"></p><button id="trial-play">开始试炼</button></div></div>
      <p class="trial-foot">点按敌人查看应对方法。开局暂停布防，清场后手动开波。每关记录单局最高星数，未通关不计星。试炼不写入战局存档、成就和生涯。</p>`;
    const list=main.querySelector('.trial-stages');
    function select(i){
      selected=i;
      const s=stages[i],map=mapConfigs[s.map];
      for(const [j,b] of [...list.children].entries())b.setAttribute('aria-pressed',String(i===j));
      drawPreview(main.querySelector('canvas'),map);
      $('trial-title').textContent=s.name+' · '+s.tag;
      $('trial-info').textContent=map.name+'　'+s.gold.toLocaleString('zh-CN')+' 初始金币　强度 '+s.wave+'–'+(s.wave+s.waves.length-1)+' 波';
      main.querySelector('.trial-goals').innerHTML=goals(s).map(([label])=>'<div>★　'+label+'</div>').join('');
      $('trial-hint').textContent=s.hint;
      const row=$('trial-waves');row.replaceChildren();
      for(const [k,wave] of s.waves.entries()){
        const b=document.createElement('button');b.textContent=wave.boss?'首领':'第 '+(k+1)+' 波';
        b.onclick=()=>{
          for(const o of row.children)o.setAttribute('aria-pressed',String(o===b));
          lineup(main.querySelector('.trial-units'),wave,s);
        };
        row.append(b);
      }
      row.firstChild.click();
      $('trial-play').textContent=score(data,s)?'再次挑战　→':'开始试炼　→';
      $('trial-play').onclick=()=>launch(i);
    }
    stages.forEach((s,i)=>{
      const b=document.createElement('button');
      b.dataset.trial=s.id;
      b.innerHTML='<small>0'+(i+1)+'</small><b>'+s.name+'</b><span>'+stars(score(data,s))+'</span>';
      b.onclick=()=>select(i);list.append(b);
    });
    select(selected);
  }
  function launch(i){
    const s=stages[i];
    selected=i;
    frontier.simulate({trial:s,wave:s.wave,gold:s.gold,form:s.form},s.map);
  }
  function back(){
    changeGameState('menu');
    frontier.show('trials');
  }
  function pause(){
    const s=active();
    let panel=$('trial-brief');
    if(!panel){
      panel=document.createElement('details');panel.id='trial-brief';panel.setAttribute('name','pause-sections');
      panel.innerHTML='<summary></summary><section></section><div class="op-launch"><button id="trial-retry">重试本关</button><button id="trial-back">试炼列表</button></div>';
      $('pause-tools').querySelector('strong').after(panel);
      panel.ontoggle=()=>{if(panel.open)brief()};
      $('trial-retry').onclick=()=>{
        if(active()&&confirm('放弃本次进度，重新挑战本关？'))startGame('normal');
      };
      $('trial-back').onclick=()=>{
        if(active()&&confirm('放弃本次进度，返回试炼列表？'))back();
      };
    }
    panel.hidden=!s;
    if(!s){panel.open=false;return}
    $('pause-tools').querySelector('strong').textContent=s.name+' · '+number()+'/'+s.waves.length+' 波';
    panel.querySelector('summary').textContent='试炼目标与敌情 · 强度 '+gameData.currentWave+' 波';
    if(panel.open)brief();
  }
  function brief(){
    const s=active();
    if(!s||!gameData.isPaused||!$('trial-brief')?.open)return;
    const g=gameData,host=$('trial-brief').querySelector('section');
    const stamp=[s.id,number(),g.gameStats.towersBuilt,g.gameStats.moneySpent,g.gameStats.skillsUsed,g.currentGameDamageTaken].join('/');
    if(host.dataset.stamp===stamp)return;
    host.dataset.stamp=stamp;
    const next=s.waves[number()];
    host.innerHTML=goals(s).map(([label,ok])=>'<div class="'+(ok?'':'missed')+'">'+(ok?'◇ ':'× ')+label+'</div>').join('')+
      '<p>已建 '+g.gameStats.towersBuilt+' 座 · 花费 '+g.gameStats.moneySpent+' 金币</p><p>'+s.hint+'</p>';
    for(const [wave,name] of [[current(),'本波'],[next,'下波']]){
      if(!wave)continue;
      const list=document.createElement('div');list.className='trial-units';
      lineup(list,wave,s);host.append(name,list);
    }
  }
  function status(){
    const g=gameData,s=active(),n=number();
    const text=g.isWaveActive?g.monsters.length+' 只':'等待开波';
    if(waveStatus.textContent!==text)waveStatus.textContent=text;
    nextWaveBtn.disabled=g.isWaveActive;
    const label=g.isWaveActive?(final()?'最终防线':'清场后开波'):'开始第 '+(n+1)+' 波';
    if(nextWaveBtn.textContent!==label)nextWaveBtn.textContent=label;
  }
  function report(screen,won){
    const s=active(),goalsNow=goals(s),data=records(),old=score(data,s);
    const n=won?goalsNow.filter(([,ok])=>ok).length:0;
    let message=won?(n>old?'刷新纪录':'最佳 '+stars(old)):'清场后才能获得星级';
    if(n>old){
      data[s.id]={stars:n};
      try{localStorage.setItem(key,JSON.stringify(data))}catch{message='浏览器存储不可用，星级未保存'}
    }
    screen.querySelector('.report-map').textContent=s.name+' · '+mapConfigs[s.map].name;
    screen.querySelector('.report-wave strong').textContent='第 '+number()+' / '+s.waves.length+' 波';
    const result=document.createElement('section');result.className='trial-result';
    result.innerHTML='<b>'+stars(n)+'</b>　'+message+goalsNow.map(([label,ok])=>'<div>'+(won&&ok?'✓ ':'— ')+label+'</div>').join('');
    const footer=screen.querySelector('footer');
    footer.before(result);
    const home=screen.querySelector('.report-home');
    home.textContent='试炼列表';
    home.onclick=back;
    const retry=footer.lastElementChild;
    retry.textContent='重试';retry.onclick=()=>startGame('normal');
    if(won&&selected<stages.length-1){
      const next=document.createElement('button');next.textContent='下一关';
      next.onclick=()=>{changeGameState('menu');launch(selected+1)};
      footer.append(next);
    }
  }
  return {lineup,show,active,current,final,number,label,report,pause,brief,status};
})();
