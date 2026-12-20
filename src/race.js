// 竞速使用独立的模拟时钟，记录只在守住全部波次后写入本机。
const race=(()=>{
  const $=id=>document.getElementById(id);
  const courses=[
    {map:'classic',name:'弯道冲刺',seed:171,gold:1700,targets:[35,55,90],
      hint:'在第一个折角布置火力。等重甲进入射程再开快兵波，让两队在弯道相遇。',
      waves:[{normal:9},{fast:10},{heavy:5,normal:6},{fast:9,heavy:4},{sprinter:12},{shield:5,normal:8},{fast:9,heavy:7},{mech:5,sprinter:10}]},
    {map:'tide',name:'双岸追风',seed:389,gold:3200,targets:[55,80,120],
      hint:'两岸的无人机反向直飞。把防空炮设在地图中段，地面火力分守两条折返线。',
      waves:[{fast:12},{drone:8},{heavy:8,normal:5},{drone:8,fast:6},{sprinter:14},{shield:8,drone:7},{heavy:10,healer:3},{drone:15},{mech:7,fast:9},{sprinter:9,drone:12}]},
    {map:'compass',name:'风眼决胜',seed:857,gold:4800,targets:[80,110,220],
      hint:'四路共用核心，射程先覆盖交汇处。留技能应对后半程的装甲和治疗编队。',
      waves:[{normal:16},{fast:16},{shield:8,heavy:8},{mech:8,fast:8},{drone:16},{sprinter:16,heavy:4},
        {shielder:8,fast:12},{heavy:12,healer:4},{carapace:12,drone:8},{mech:12,sprinter:8},{shield:12,healer:6},{heavy:12,drone:12,fast:8}]}
  ];
  const active=()=>frontier.practice?.race;
  const final=()=>active()&&gameData.currentWave>=active().waves.length;
  const current=()=>active()?.waves[gameData.currentWave-1];
  const key=s=>sessionKey+'.race.v1.'+s.map;
  let selected=0,carry=0,leaks=0,seed=0,best,total=0,splits=[];
  function read(s){
    try{
      const value=JSON.parse(localStorage.getItem(key(s)));
      const ms=typeof value==='number'?value:value?.ms;
      if(Number.isSafeInteger(ms)&&ms>0){
        const marks=value?.splits;
        const valid=Array.isArray(marks)&&marks.length===3&&marks.every((n,i)=>Number.isSafeInteger(n)&&n>=0&&n<=ms&&(!i||n>=marks[i-1]));
        return {ms,splits:valid?marks:[]};
      }
    }catch{}
    return {ms:0,splits:[]};
  }
  function reset(){
    carry=leaks=0;seed=active().seed;best=read(active());splits=[];
    total=active().waves.reduce((n,w)=>n+Object.values(w).reduce((a,b)=>a+b,0),0);
  }
  function random(){
    seed=seed*16807%2147483647;
    return seed/2147483647;
  }
  const score=()=>gameData.skillClock+leaks*5000;
  const pad=n=>String(n).padStart(2,'0');
  const time=ms=>Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60)+'.'+pad(Math.floor(ms%1000/10));
  const medal=(s,ms)=>['金牌','银牌','铜牌'][s.targets.findIndex(t=>ms<=t*1000)]||'完赛';
  function show(main){
    main.innerHTML=`<div class="race-courses"></div><div class="op-pair trial-grid race-grid">
      <div><canvas class="op-board" aria-label="赛道路线"></canvas>
      <div id="race-waves" aria-label="查看各波敌情"></div><div class="trial-units" aria-live="polite"></div></div>
      <div class="op-controls"><h3 id="race-title"></h3><small id="race-info"></small>
      <div class="race-medals"></div><p id="race-hint"></p>
      <button id="race-play">开始竞速　→</button></div></div>
      <p class="trial-foot">开局暂停布防。清场即开下一波，也可提前叠波。按战斗时间计分，暂停不计时，倍速同步加快计时。每漏一只加 5 秒，失守不计成绩。每处理完四分之一敌人记录一次用时，暂停或结算可与个人最佳对比。仅保存本机最佳，不占存档位。</p>`;
    const list=main.querySelector('.race-courses');
    function select(i){
      selected=i;
      const s=courses[i],map=mapConfigs[s.map];
      for(const [j,btn] of [...list.children].entries())btn.setAttribute('aria-pressed',String(i===j));
      drawPreview(main.querySelector('canvas'),map);
      $('race-title').textContent=map.name+' · '+s.waves.length+' 波';
      $('race-info').textContent=s.gold.toLocaleString('zh-CN')+' 初始金币　普通难度';
      $('race-hint').textContent=s.hint;
      main.querySelector('.race-medals').innerHTML=s.targets.map((t,k)=>'<span>'+['金牌','银牌','铜牌'][k]+'<b>'+time(t*1000).slice(0,-3)+'</b></span>').join('');
      const row=$('race-waves');row.replaceChildren();
      for(const [k,wave] of s.waves.entries()){
        const b=document.createElement('button');b.textContent=k+1;b.setAttribute('aria-label','第 '+(k+1)+' 波');
        b.onclick=()=>{
          for(const o of row.children)o.setAttribute('aria-pressed',String(o===b));
          trials.lineup(main.querySelector('.trial-units'),wave,s);
        };
        row.append(b);
      }
      row.firstChild.click();
      $('race-play').onclick=()=>frontier.simulate({race:s,gold:s.gold,wave:1,waves:s.waves.length},s.map);
    }
    courses.forEach((s,i)=>{
      const b=document.createElement('button'),pb=read(s).ms;
      b.dataset.course=s.map;
      b.innerHTML='<b>'+s.name+'</b><span>'+(pb?medal(s,pb)+' '+time(pb):'暂无成绩')+'</span>';
      b.onclick=()=>select(i);list.append(b);
    });
    select(selected);
  }
  function frame(){
    const g=gameData,dt=g.deltaTime;
    if(g.isPaused||g.isVictory||g.isGameOver)return;
    checkCoreAlert();
    // 只累积本帧实际推进的模拟时间。预警降速或暂停后立即停止追帧。
    const speed=g.gameSpeed;
    carry+=Math.min(400,dt*1000*speed);
    try{
      while(carry>=50-1e-7){
        carry-=50;
        g.deltaTime=.05/speed;
        updateStep(true,.05);
        // 提前开波会改变出场时机。按已击杀或抵达核心的敌人数比较相同进度。
        while(splits.length<3&&(g.currentGameKills+leaks)*4>=total*(splits.length+1))splits.push(score());
        if(g.isPaused||g.isVictory||g.isGameOver||g.gameSpeed!==speed){carry=0;break}
      }
    }finally{g.deltaTime=dt}
  }
  function status(){
    const done=final();
    hudText(waveStatus,time(score()).slice(0,-1));
    if(nextWaveBtn.disabled!==done)nextWaveBtn.disabled=done;
    hudText(nextWaveBtn,done?'最后一波':'提前下一波');
  }
  function back(){changeGameState('menu');frontier.show('race')}
  function checkpoints(host,reference){
    const row=document.createElement('div');row.className='race-splits';
    for(let i=0;i<3;i++){
      const actual=splits[i],pb=reference.splits[i];
      const cell=document.createElement('div');
      const diff=actual-pb;
      const compare=actual==null?(pb?'最佳 '+time(pb):'未到达'):!pb?'':diff===0?'持平':(diff<0?'快 ':'慢 ')+(Math.abs(diff)/1000).toFixed(2)+' 秒';
      cell.innerHTML='<small>'+(i+1)*25+'%</small><strong>'+(actual==null?'—':time(actual))+'</strong><span>'+compare+'</span>';
      if(actual!=null&&pb)cell.className=diff<0?'ahead':diff>0?'behind':'';
      row.append(cell);
    }
    host.append(row);
  }
  function brief(section){
    const s=active(),g=gameData;
    section.innerHTML='<p>'+s.name+' · '+time(score())+'<br>漏怪 '+leaks+' 只　罚时 '+leaks*5+' 秒<br>个人最佳 '+(best.ms?time(best.ms):'暂无成绩')+'</p>';
    checkpoints(section,best);
    for(const k of [g.currentWave-1,g.currentWave]){
      if(!s.waves[k])continue;
      const list=document.createElement('div');list.className='trial-units';
      section.append('第 '+(k+1)+' 波',list);trials.lineup(list,s.waves[k],s);
    }
    const row=document.createElement('div');row.className='op-launch';
    for(const [name,fn] of [['重试',()=>startGame('normal')],['赛道列表',back]]){
      const b=document.createElement('button');b.textContent=name;
      b.onclick=()=>{if(confirm('放弃本次竞速，'+name+'？'))fn()};
      row.append(b);
    }
    section.append(row);
    const panel=$('pause-tools');
    panel.scrollTop+=section.parentElement.getBoundingClientRect().top-panel.getBoundingClientRect().top-8;
  }
  function report(screen,won){
    const s=active(),ms=score(),old=read(s);
    let text=won?'个人最佳 '+time(old.ms):'未完赛，本次不计成绩';
    if(won&&(!old.ms||ms<old.ms)){
      text=old.ms?'刷新纪录 · 快了 '+time(old.ms-ms):'首次完赛';
      try{localStorage.setItem(key(s),JSON.stringify({ms,splits}))}catch{text='浏览器未允许保存纪录'}
    }
    screen.querySelector('header time').textContent='用时 '+time(gameData.skillClock);
    screen.querySelector('.report-map').textContent='竞速防线 · '+s.name;
    const result=document.createElement('section');result.className='trial-result race-result';
    result.innerHTML='<b>'+(won?medal(s,ms)+'　'+time(ms):'未完赛')+'</b><div>漏怪 '+leaks+' 只 · 罚时 '+leaks*5+' 秒</div><div>'+text+'</div>';
    checkpoints(result,old);
    screen.querySelector('footer').before(result);
    const home=screen.querySelector('.report-home');home.textContent='赛道列表';home.onclick=back;
    const retry=screen.querySelector('footer button:last-child');retry.textContent='重试赛道';retry.onclick=()=>startGame('normal');
  }
  return {active,final,current,reset,random,show,frame,status,brief,report,score,breach:()=>leaks++};
})();
