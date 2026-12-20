// 仅在直接塔击时检测。追加伤害不递归触发反应，不改变玩家击杀归属。
const links=(()=>{
  const rules=[
    ['超导','ice','electro','冰炮命中后 2 秒内电磁炮命中，目标 2 秒内受塔伤 +15%'],
    ['毒爆','poison','rocket','消耗最多 3 层毒，半径 0.8 格内至多 3 个地面目标受两倍消耗层伤害'],
    ['碎冰','ice','titan','击碎冻结，追加本次基础伤害的 60%'],
    ['扩散','poison','storm','将最强一层毒以半量传播给 1 格内另外两名地面敌人'],
    ['磁暴','magnetic','electro','牵引后 1.5 秒内追加 40% 伤害'],
    ['折射','laser','prism','激光标记 1.5 秒，下一次光棱反射伤害 +45%'],
    ['处决','hunter','sniper','追猎标记 2 秒内，生命低于 30% 时追加 65% 伤害']
  ];
  const colors=['#9beaff','#b6e675','#95cfff','#93deb0','#dbaafa','#f3b3e8','#ffbb88'];
  const name=id=>gameData.towerTypes.find(t=>t.id===id).name;
  const pairs=type=>rules.filter(r=>r[1]===type||r[2]===type);
  function hints(t){
    return pairs(t.type).filter(r=>gameData.towers.some(o=>o.type===(r[1]===t.type?r[2]:r[1]))).map(r=>r[0]).join('、');
  }
  function list(host,stats){
    const box=document.createElement('details');
    box.className='link-list';box.innerHTML='<summary>元素协同 · 7 种反应</summary><p>同一目标每种反应间隔 2 秒，首领间隔 4 秒且额外伤害减半。统计仅计实际追加生命伤害。</p>';
    rules.forEach(([title,a,b,desc],i)=>{
      const row=document.createElement('article'),r=stats?.[i];
      row.innerHTML='<b style="color:'+colors[i]+'">'+title+'</b>　'+name(a)+' + '+name(b)+'<small>'+desc+'</small>';
      if(stats)row.append((r?.n||0)+' 次 · 追加 '+Math.round(r?.damage||0).toLocaleString()+' 伤害');
      box.append(row);
    });
    host.prepend(box);
  }
  function react(m,i){
    const now=gameData.skillClock;
    if(m.linkCD?.[i]>now)return;
    (m.linkCD??={})[i]=now+(m.type==='boss'?4000:2000);
    const stats=fieldOps.log().links??={};
    const r=stats[i]??={n:0,damage:0};r.n++;
    m.linkFx=i;m.linkEnd=now+450;
    if(gameData.monsters.length<250&&gameData.floatingTexts.length<24)showFloatingText(m.position.x,m.position.y,rules[i][0],colors[i],2);
    return r;
  }
  function hit(m,t,d){
    const now=gameData.skillClock,k=t.type;
    if(k==='ice')m.chillMark=now+2000;
    if(k==='laser')m.rayMark=now+1500;
    if(k==='hunter')m.huntMark=now+2000;
    if(k==='electro'&&m.chillMark>now&&react(m,0))m.conductUntil=now+2000;
    if(m.conductUntil>now)d*=m.type==='boss'?1.075:1.15;
    let i=-1,bonus=0;
    if(k==='titan'&&m.isFrozen){i=2;bonus=.6}
    if(k==='electro'&&m.pullMark>now){i=4;bonus=.4}
    if(k==='sniper'&&m.huntMark>now&&m.health<m.maxHealth*.3){i=6;bonus=.65}
    if(i>=0){
      const r=react(m,i);
      if(r){
        if(i===2){m.isFrozen=false;m.frozenDuration=0}
        m.linkBonus=i;m.linkHit=now;
        d*=1+bonus*(m.type==='boss'?.5:1);
      }
    }
    if(m.isPoisoned&&m.poisonLayers?.length){
      if(k==='rocket'&&react(m,1)){
        const n=Math.min(3,m.poisonLayers.length),power=m.poisonLayers.splice(0,n).reduce((a,b)=>a+b,0);
        m.poisonOwners?.splice(0,n);m.poisonDamage=m.poisonLayers.reduce((a,b)=>a+b,0);
        if(!m.poisonLayers.length){m.isPoisoned=false;m.poisonDuration=0}
        for(const other of nearbyHits('poison',m.position,.8,3,m)){
          const before=other.health;
          damageMonster(other,power*(other.type==='boss'?1:2),false,'rocket',t,false);
          fieldOps.log().links[1].damage+=before-other.health;
        }
      }
      if(k==='storm'&&!(m.linkCD?.[3]>now)){
        const targets=nearbyHits('poison',m.position,1,3,m).filter(o=>o!==m&&!o.isInvulnerable);
        if(targets.length&&react(m,3))for(const o of targets)applyPoison(o,m.poisonLayers[0]*.5,m.poisonOwners?.[0]);
      }
    }
    return d;
  }
  function paint(c,m,x,y,s){
    if(!(m.linkEnd>gameData.skillClock)||!frontier.detail()||gameData.displaySettings.reduceFlash)return;
    const f=(m.linkEnd-gameData.skillClock)/450;
    c.save();c.translate(x,y);c.rotate(f*1.5);c.globalAlpha=f;
    c.strokeStyle=colors[m.linkFx];c.lineWidth=2;
    for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,s*(.8-.4*f),0,1.35);c.stroke();c.rotate(2.094)}
    c.restore();
  }
  return {list,hints,hit,paint,react};
})();