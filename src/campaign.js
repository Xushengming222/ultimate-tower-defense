// 征召名单和待选项都随战局保存，读档不重抽。
const recruitment=(()=>{
  const g=gameData,$=id=>document.getElementById(id);
  const allowed=id=>!g.draft||g.draft.ids.includes(id);
  const attack=id=>!supportTowers.has(id)&&id!=='howitzer';
  const pool=()=>g.towerTypes.map(t=>t.id);
  const base=id=>g.towerTypes.find(t=>t.id===id);
  function sample(list,n){
    const copy=list.slice(),out=[];
    while(copy.length&&out.length<n)out.push(copy.splice(Math.floor(Math.random()*copy.length),1)[0]);
    return out;
  }
  function toggle(on){$('recruit-toggle').setAttribute('aria-pressed',String(on));$('recruit-toggle').textContent=on?'已启用':'已禁用'}
  function init(){
    $('recruit-toggle').onclick=()=>toggle($('recruit-toggle').getAttribute('aria-pressed')!=='true');
    document.body.insertAdjacentHTML('beforeend','<dialog id="recruit-dialog" aria-labelledby="recruit-title"></dialog>');
    $('recruit-dialog').oncancel=e=>e.preventDefault();$('recruit-dialog').onkeydown=e=>e.stopPropagation();
  }
  function reset(){
    g.draft=!frontier.practice&&$('recruit-toggle').getAttribute('aria-pressed')==='true'?{ids:[],ranks:{},last:0}:null;
    if(g.draft)g.draft.offer=['energy','anti-air',...sample(pool().filter(i=>!['energy','anti-air'].includes(i)),7)];
  }
  function roll(d){d.offer=[...sample(pool().filter(i=>!allowed(i)),3),...sample(d.ids.filter(i=>(d.ranks[i]||0)<5),2)]}
  function beforeWave(){
    const d=g.draft;
    if(!d||!g.currentWave)return false;
    if(d.offer){if(operations.autoBattle()){autoChoose();return false}return true}
    if(g.currentWave%5||d.last===g.currentWave)return false;
    d.paused=g.isPaused;d.bought=false;d.rolls=0;roll(d);
    if(operations.autoBattle()){autoChoose();return false}
    if(!g.isPaused)pauseBtn.click();show();saveSession();return true;
  }
  function autoChoose(){
    const d=g.draft;if(!d?.offer)return false;
    const first=!d.ids.length;
    if(first){
      const affordable=d.offer.filter(id=>base(id)?.price<=g.money),chosen=[];
      const ground=affordable.find(id=>attack(id)&&id!=='anti-air');
      const air=affordable.find(id=>attack(id)&&airTowers.has(id));
      for(const id of ['energy','anti-air',ground,air,...affordable,...d.offer])if(id&&!chosen.includes(id)&&chosen.length<5)chosen.push(id);
      if(chosen.length<5)return false;
      d.ids=chosen;
    }else{
      const id=d.offer[Math.floor(Math.random()*d.offer.length)];
      if(!allowed(id))d.ids.push(id);else d.ranks[id]=(d.ranks[id]||0)+1;
    }
    d.offer=null;d.last=first?0:g.currentWave;clearBuildChoice();
    generateTowerSelection();generateSkillSelection();updateSkillSelection();updateGameInfo();
    if(!first){if(!d.paused&&g.isPaused)pauseBtn.click();startWave()}
    else sessionNotice('自动征召已完成 · 已选择 '+d.ids.length+' 座建筑');
    if(first)campaign.capture();saveSession();return true;
  }
  function show(){
    const d=g.draft;if(!d?.offer)return;
    const first=!d.ids.length,dialog=$('recruit-dialog');
    const chosen=new Set();let pick;
    dialog.innerHTML='<header><small>前线指挥部　 /　 征召</small><h2 id="recruit-title"></h2><p></p></header><section></section><aside></aside><footer></footer>';
    dialog.querySelector('h2').textContent=first?'组建初始防线':'第 '+g.currentWave+' 波 · 增援';
    const section=dialog.querySelector('section'),aside=dialog.querySelector('aside'),foot=dialog.querySelector('footer');
    const button=(parent,text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b};
    function finish(){
      if(d!==g.draft||!d.offer)return;
      if(first)d.ids=[...chosen];
      else if(!pick)earnGold(100);
      else if(!allowed(pick))d.ids.push(pick);
      else d.ranks[pick]=(d.ranks[pick]||0)+1;
      d.offer=null;d.last=first?0:g.currentWave;dialog.close();clearBuildChoice();
      generateTowerSelection();generateSkillSelection();updateSkillSelection();updateGameInfo();
      if(!first){if(!d.paused&&g.isPaused)pauseBtn.click();startWave()}
      else sessionNotice('已组建防线 · 布防后点击继续');
      if(first)campaign.capture();
      saveSession();
    }
    const submit=button(foot,'确认征召',finish);
    function refresh(){
      const ground=[...chosen].some(id=>attack(id)&&id!=='anti-air'&&base(id).price<=g.money);
      const air=[...chosen].some(id=>attack(id)&&airTowers.has(id));
      submit.disabled=first?chosen.size!==5||!ground||!air:!pick&&d.offer.length>0;
      if(!d.offer.length)submit.textContent='领取 100 金币';
      dialog.querySelector('p').textContent=first?'已选 '+chosen.size+' / 5　'+(ground?'✓':'○')+' 买得起的对地炮　'+(air?'✓':'○')+' 自动对空炮':'选一座新塔或强化已有塔。当前 '+g.money+' 金币';
      for(const b of section.children)b.setAttribute('aria-pressed',String(first?chosen.has(b.dataset.type):pick===b.dataset.type));
    }
    for(const id of d.offer){
      const t=base(id),b=button(section,'',()=>{if(!first)pick=id;else if(chosen.has(id))chosen.delete(id);else if(chosen.size<5)chosen.add(id);refresh()});
      b.dataset.type=id;b.title=t.special;b.append(unitArt.icon('tower',id));
      const name=document.createElement('b'),info=document.createElement('small');name.textContent=t.name;
      info.textContent=allowed(id)?'强化 '+((d.ranks[id]||0)+1)+'/5 · 射程 +0.4':t.price+' 金 · '+(airTowers.has(id)?id==='anti-air'?'仅对空':id==='howitzer'?'手动核弹':'对空地':towerRoles[id]);b.append(name,info);
    }
    if(!first){
      const cost=80+40*d.rolls;
      button(foot,'刷新 · '+cost+' 金',()=>{if(g.money<cost)return;g.money-=cost;d.rolls++;roll(d);updateGameInfo();saveSession();show()}).disabled=g.money<cost||!d.offer.length;
      if(g.currentWave%10===0){
        aside.textContent=d.bought?'本次补给已购买':'战地商店 · 限购一件';
        if(!d.bought)for(const [name,price,valid,buy] of [['护盾 +20',180,g.coreShield<100,()=>addCoreShield(20)],['技能点 +30',250,g.skillPoints<100,()=>{g.skillPoints=Math.min(100,g.skillPoints+30);refreshEnergy()}]]){
          button(aside,name+' · '+price+' 金',()=>{if(d.bought||g.money<price)return;g.money-=price;d.bought=true;buy();updateGameInfo();saveSession();show()}).disabled=!valid||g.money<price;
        }
      }
    }
    refresh();if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  }
  return {init,reset,allowed,beforeWave,show,autoChoose,toggle};
})();

// 暂停预演使用独立快照。回溯只保留本局最近一次关键波的队列，不占用存档位。
const campaign=(()=>{
  const g=gameData,$=id=>document.getElementById(id);
  let plan,checkpoint,original;
  function coverageText(){
    return [false,true].map(air=>{
      let length=0,hit=0;
      for(const route of mapConfigs[g.selectedMap].routes){const r=coverage.analyze(route,air,g.towers);length+=r.total;hit+=r.covered}
      return Math.round(hit*100/(length||1))+'%';
    });
  }
  function refresh(){
    const bar=$('tactics');if(!bar)return;
    bar.hidden=!!frontier.practice&&!frontier.practice.rewind;
    $('plan-start').hidden=!!plan;
    $('plan-status').hidden=$('plan-keep').hidden=$('plan-cancel').hidden=!plan;
    if(plan){
      const [ground,air]=coverageText();
      $('plan-status').textContent=`预演中 · ${plan.save.state.money} → ${g.money} 金　地面 ${plan.cover[0]} → ${ground}　对空 ${plan.cover[1]} → ${air}`;
    }
    for(const key of ['save-game','save-as'])$(key).hidden=!!plan||!!frontier.practice;
  }
  function begin(){
    if(plan||!g.isPaused||g.gameState!=='game'||selectingTarget())return;
    cancelAutoSave();plan={save:structuredClone(sessionSnapshot()),achievements:structuredClone(g.achievements),cover:coverageText(),speed:g.gameSpeed};refresh();
  }
  function settle(keep){
    if(!plan)return;
    const p=plan;plan=null;
    if(!keep){
      g.achievements=p.achievements;resumeSession(activeSlot,p.save);
      displaySpeed(p.speed);
    }else{checkAchievements();saveSession()}
    refresh();sessionNotice(keep?'布防方案已采用':'已撤销整套预演');
  }
  function init(){
    $('save-as').insertAdjacentHTML('afterend','<div id="tactics"><button id="plan-start">模拟布防</button><small id="plan-status" hidden></small><button id="plan-keep" class="primary" hidden>确认方案</button><button id="plan-cancel" hidden>全部撤销</button></div>');
    $('plan-start').onclick=begin;$('plan-keep').onclick=()=>settle(true);$('plan-cancel').onclick=()=>settle(false);
  }
  function reset(){plan=checkpoint=original=null}
  function capture(force=false){
    if(frontier.practice||g.draft?.offer||g.rogue?.offer||!g.currentWave||g.coreHealth<=0)return;
    if(!force&&checkpoint&&g.currentWave%5!==0&&g.currentWave-checkpoint.state.currentWave<5)return;
    checkpoint=structuredClone(sessionSnapshot());
  }
  function report(screen,won){
    const replay=frontier.practice?.rewind;
    if(!checkpoint||frontier.practice&&!replay||won&&!replay)return;
    const card=screen.querySelector('.report-card');
    if(!replay)original={wave:g.currentWave,kills:g.currentGameKills,loss:g.currentGameDamageTaken};
    const block=document.createElement('div');block.className='rewind-block';
    const message=document.createElement('p');
    message.textContent=replay?`回溯练习 · 原局 / 本次　击杀 ${original.kills} / ${g.currentGameKills}　承伤 ${original.loss} / ${g.currentGameDamageTaken}`:'重试至失守波次，不写入成绩、成就或存档。';
    const retry=document.createElement('button');retry.textContent='回溯第 '+checkpoint.state.currentWave+' 波';
    retry.onclick=()=>{frontier.rehearse(original.wave);resumeSession(activeSlot,structuredClone(checkpoint));sessionNotice('回溯练习 · 可重新布防，目标守住第 '+original.wave+' 波')};
    if(replay)card.querySelector('footer button:last-child').remove();
    block.append(message,retry);card.querySelector('footer').before(block);
  }
  return {init,refresh,reset,capture,report,settle,get planning(){return !!plan}};
})();
