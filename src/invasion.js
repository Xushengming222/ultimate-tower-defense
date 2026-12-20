// 所有计时使用战斗时钟。阵亡只记格子，祭司自行检查附近九宫格。
const invasion=(()=>{
  const g=gameData;
  const near=(a,b,r)=>Math.abs(a.position.x-b.position.x)<=r&&Math.abs(a.position.y-b.position.y)<=r&&
    (a.position.x-b.position.x)**2+(a.position.y-b.position.y)**2<=r*r;
  function add(m,ratio,delay){
    const health=m.maxHealth*ratio;
    const a={type:'normal',health,maxHealth:health,speed:m.speed,spawnWave:m.spawnWave,coreDamage:3,baseCoreDamage:3,
      pathIndex:m.pathIndex,progress:m.progress,position:{...m.position},route:monsterRoute(m),isInitialMonster:false,
      reward:0,waitUntil:g.skillClock+delay};
    g.monsters.push(a);return a;
  }
  function prepare(m){
    if(m.form==='深渊双子'){
      const b={...m,position:{...m.position},waitUntil:g.skillClock+2500,echo:true,isInitialMonster:false};
      m.twin=b;b.twin=m;g.monsters.push(b);
    }
    if(m.form==='机械母舰'){
      m.modules=[add(m,.12,0),add(m,.12,1200)];
      for(const a of m.modules){a.name='装甲模块';a.module=true;a.speed*=1.12}
    }
  }
  function fallen(m){
    const x=Math.round(m.position.x),y=Math.round(m.position.y);
    (g.gameStats.lastFall??={})[y*18+x]=g.skillClock;
    if(!m.echo&&!m.devoured)(fieldOps.log().killsAt??=Array(216).fill(0))[y*18+x]++;
    if(m.type==='truck'&&!m.devoured){add(m,.19,0).speed*=1.7;add(m,.19,950).speed*=1.7}
  }
  let drones=null,ground=null;
  function begin(){drones=ground=null}
  function allies(air){
    if(air)return drones??=g.monsters.filter(a=>a.type==='drone');
    return ground??=g.monsters.filter(a=>!a.isFlying&&a.type!=='boss'&&a.type!=='parasite');
  }
  function step(m){
    const now=g.skillClock;
    if(m.waitUntil>now)return true;
    if(m.type!=='boss'&&m.nextPulse>now)return false;
    switch(m.type){
      case 'burrow':
        if(!m.nextPulse)m.nextPulse=now+4000;
        else {m.isGhostInvisible=!m.isGhostInvisible;m.nextPulse=now+(m.isGhostInvisible?1000:4000)}
        break;
      case 'mirror':
        if(!m.nextPulse)m.nextPulse=now+3000;
        else if(!m.copied){m.copied=true;add(m,.12,0).speed*=1.35;add(m,.12,600)}
        break;
      case 'walker':
        if(!m.rewound&&m.health<=m.maxHealth*.5){
          m.rewound=true;m.pathIndex=Math.max(0,m.pathIndex-2);m.progress=0;
          m.position={...monsterRoute(m)[m.pathIndex]};
          if(!(m.healBlockedUntil>now))m.health+=m.maxHealth*.2;
          createTeleportEffect(m.position.x,m.position.y);
        }
        break;
      case 'priest':{
        m.nextPulse=now+400;const deaths=g.gameStats.lastFall;
        if(deaths)for(let y=Math.max(0,Math.round(m.position.y)-1);y<=Math.round(m.position.y)+1;y++)
          for(let x=Math.max(0,Math.round(m.position.x)-1);x<=Math.min(17,Math.round(m.position.x)+1);x++)
            if(deaths[y*18+x]>now-400)m.frenzy=now+3000;
        break;
      }
      case 'jammer':{
        if(m.nextPulse){
          let count=0;
          for(const t of g.towers)if(t.health>0&&near(t,m,2.6)){
            t.silenceUntil=Math.max(now+2000,t.silenceUntil||0);if(++count===2)break;
          }
          if(count)m.signal=now+2000;
        }
        m.nextPulse=now+6000;break;
      }
      case 'boss':
        if(m.form==='机械母舰')m.phaseHint='装甲 ×'+m.modules.filter(a=>a.health>0).length;
        if(m.form==='深渊双子')m.phaseHint='共生';
        if(m.form==='熔岩泰坦')m.phaseHint=m.rush>now?'暴走':'蓄热 '+(m.lastShot>now-1000?m.hits:0)+'/16';
        if(m.form!=='虚空巨鲸')break;
        if(m.nextPulse>now)break;
        if(!m.nextPulse){m.nextPulse=now+5000;break}
        m.nextPulse=now+5000;
        for(const a of g.monsters)if(a.health>0&&a.type!=='boss'&&!a.module&&near(a,m,2)){
          a.devoured=true;a.health=0;a.playerKill=true;
          m.barrier=Math.min(m.maxHealth*.15,(m.barrier||0)+m.maxHealth*.05);break;
        }
        m.phaseHint=m.barrier?'护盾':'吞噬';break;
      case 'escort':case 'parasite':{
        const air=m.type==='escort';let left=air?4:1;
        m.nextPulse=now+(air?1000:2000);
        for(const a of allies(air))if(a.health>0&&near(m,a,2)){
          if(air)a.guarded=now+1100;else a.haste=now+2000;
          m.signal=m.nextPulse;if(!--left)break;
        }
      }
    }
    return false;
  }
  function defend(m,d,hit){
    const now=g.skillClock;
    if(m.guarded>now)d*=.7;
    if(m.modules){const part=.25*d;for(const a of m.modules)if(a.health>0)d-=part}
    if(m.barrier){const take=Math.min(m.barrier,d);m.barrier-=take;d-=take;if(!m.barrier)m.phaseHint='吞噬'}
    if(hit&&m.form==='熔岩泰坦'&&!(m.rush>now)){
      m.hits=m.lastShot>now-1000?m.hits+1:1;m.lastShot=now;
      if(m.hits>=16){m.rush=now+3000;m.hits=0}
    }
    return d;
  }
  function pace(m){const n=g.skillClock;return m.rush>n?1.35:m.frenzy>n?1.25:m.haste>n?1.2:1}
  function paint(c,m,x,y,s){
    const n=g.skillClock;
    if(m.module||m.guarded>n||m.signal>n||m.barrier||pace(m)>1){
      c.strokeStyle=m.module||m.guarded>n||m.barrier?'#81d2ee':m.signal>n?'#d49cff':'#ff9852';
      c.lineWidth=2;c.beginPath();if(m.module)c.rect(x-s*.44,y-s*.44,s*.88,s*.88);else c.arc(x,y,s*.49,0,6.28);c.stroke();
    }
  }
  return {begin,step,prepare,fallen,defend,pace,paint};
})();