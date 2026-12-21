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
      m.twinSide=false;
      const b={...m,twinSide:true,position:{...m.position},waitUntil:g.skillClock+2500,echo:true,isInitialMonster:false};
      m.twin=b;b.twin=m;g.monsters.push(b);
    }
    if(m.form==='机械母舰'){
      m.modules=[add(m,.12,0),add(m,.12,1200)];
      for(const a of m.modules){a.name='装甲模块';a.module=true;a.speed*=1.12}
    }
  }
  // 共生阶段只结算一份生命。破裂时将剩余生命平分，最后倒下的一方承担首领奖励。
  function split(m){
    const a=m.twin;
    if(!a||m.separated||m.health>m.maxHealth/2||m.health<=0)return;
    for(const b of [m,a]){b.separated=true;b.health/=2;b.maxHealth/=2;b.phaseHint='分离'}
    sessionNotice('双子分离 · 同时压低两侧血量，避免单体狂暴');
  }
  function casualty(m){
    if(!m.separated||m.twin.health<=0)return;
    m.echo=true;m.twin.echo=false;m.twin.enraged=true;
    m.twin.waitUntil=0;m.twin.isInitialMonster=true;
  }
  function intercept(p){
    if(p.isBossRocket||p.type!=='rocket'||!p.lock?.drones||p.lock.health<=0)return false;
    const m=p.lock;
    if(!near(p,m,1.25))return false;
    m.drones--;createExplosion(p.position.x,p.position.y,.32);return true;
  }
  function phase(m,now){
    if(m.form==='熔岩泰坦'&&!m.cracked&&m.health<=m.maxHealth*.5){
      m.cracked=true;sessionNotice('泰坦碎甲 · 移速提高，受到的普通伤害增加 20%');
    }
    if(m.form==='机械母舰'){
      m.launchAt??=now+6000;
      if(now>=m.launchAt){m.launchAt=now+7000;m.drones=m.health<=m.maxHealth*.5?2:1}
    }
    if(m.form==='虫母'&&(!m.parts||operations.target(m))){
      m.eggAt??=now+4500;
      if(now>=m.eggAt&&g.monsters.length<120){
        const egg=add(m,.035,2200);egg.egg=true;egg.name='虫卵';egg.speed*=1.55;
        m.eggAt=now+(m.health<=m.maxHealth*.5?3200:5500);
      }
    }
  }
  function fallen(m){
    const x=Math.round(m.position.x),y=Math.round(m.position.y);
    (g.gameStats.lastFall??={})[y*18+x]=g.skillClock;
    if(!m.echo&&!m.devoured)(fieldOps.log().killsAt??=Array(216).fill(0))[y*18+x]++;
    if(m.type==='truck'&&!m.devoured){add(m,.19,0).speed*=1.7;add(m,.19,950).speed*=1.7}
  }
  let drones=null,ground=null,groups=null;
  function begin(){drones=ground=groups=null}
  // 每轮复用四格宽的邻域，盾阵兵只访问周围九个分区。
  function* nearbyGround(m){
    if(!groups){
      groups=new Map();
      for(const a of allies(false)){
        const key=Math.floor(a.position.x/4)+8*Math.floor(a.position.y/4);
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(a);
      }
    }
    const key=Math.floor(m.position.x/4)+8*Math.floor(m.position.y/4);
    for(const offset of [0,-1,1,8,-8,7,-7,9,-9]){const row=groups.get(key+offset);if(row)yield* row}
  }
  function allies(air){
    if(air)return drones??=g.monsters.filter(a=>a.type==='drone');
    return ground??=g.monsters.filter(a=>!a.isFlying&&a.type!=='boss'&&a.type!=='parasite');
  }
  function step(m){
    const now=g.skillClock;
    // 等待入场的单位已在行动循环开头跳过。
    if(m.type!=='boss'&&m.nextPulse>now)return false;
    if(m.egg){m.egg=false;m.name='幼虫'}
    switch(m.type){
      case 'phalanx':{
        m.nextPulse=now+1000;
        let count=0;
        for(const a of nearbyGround(m)){
          if(a===m||a.health<=0||a.type==='phalanx'||!near(m,a,2))continue;
          a.guarded=now+1050;if(++count===3)break;
        }
        if(count)m.signal=now+1000;
        break;
      }
      case 'decoy':
        if(!m.deployed&&m.health<=m.maxHealth/2){
          m.deployed=true;
          for(const k of [0,1]){
            const a=add(m,.14,0);a.type='drone';a.isFlying=true;a.name='诱饵';a.speed*=k?1.26:.78;
          }
        }
        break;
      case 'scavenger':{
        m.nextPulse=now+400;
        const deaths=g.gameStats.lastFall;if(!deaths||m.feeds>=3||m.health>=m.maxHealth||m.healBlockedUntil>now)break;
        const x=Math.round(m.position.x),y=Math.round(m.position.y);
        for(let j=Math.max(0,y-1);j<=Math.min(11,y+1);j++)for(let i=Math.max(0,x-1);i<=Math.min(17,x+1);i++){
          const at=deaths[j*18+i];
          if(at>now-450&&at>(m.lastMeal??-1)){
            m.lastMeal=at;m.feeds=(m.feeds||0)+1;m.signal=now+450;
            m.health=Math.min(m.maxHealth,m.health+m.maxHealth*.12);return false;
          }
        }
        break;
      }
      case 'besieger':{
        if(m.aim){
          if(now<m.releaseAt)return true;
          g.projectiles.push({type:'rocket',towerType:'rocket',damage:180,position:{...m.position},target:m.aim,speed:3,isBossRocket:true});
          m.aim=null;m.nextPulse=now+6500;
        }else{
          const t=g.towers.find(a=>a.health>0&&near(m,a,4));
          if(t){m.aim={...t.position};m.releaseAt=now+1500;return true}
          m.nextPulse=now+500;
        }
        break;
      }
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
        phase(m,now);
        if(m.form==='机械母舰')m.phaseHint='装甲 ×'+m.modules.filter(a=>a.health>0).length;
        if(m.form==='深渊双子')m.phaseHint=m.enraged?'狂暴':m.separated?'分离':'共生';
        if(m.form==='熔岩泰坦')m.phaseHint=m.rush>now?'暴走':'蓄热 '+(m.lastShot>now-1000?m.hits:0)+'/16';
        if(m.form!=='虚空巨鲸'||m.parts&&!operations.target(m))break;
        if(m.nextPulse>now)break;
        if(!m.nextPulse){m.nextPulse=now+5000;break}
        m.nextPulse=now+5000;
        if(m.health<=m.maxHealth*.5)m.veil=now+1800;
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
    if(m.parts)d*=operations.defense(m);
    const now=g.skillClock;
    if(m.type==='adaptive'&&hit?.type){
      m.adapt=m.adaptUntil>now&&m.weapon===hit.type?Math.min(4,m.adapt+1):0;
      m.weapon=hit.type;m.adaptUntil=now+2000;d*=1-.12*m.adapt;
    }
    if(m.cracked)d*=1.2;
    if(m.veil>now)d*=.6;
    if(m.guarded>now)d*=.7;
    if(m.modules){const part=.25*d;for(const a of m.modules)if(a.health>0)d-=part}
    if(m.barrier){const take=Math.min(m.barrier,d);m.barrier-=take;d-=take;if(!m.barrier)m.phaseHint='吞噬'}
    if(hit&&m.form==='熔岩泰坦'&&!(m.rush>now)){
      m.hits=m.lastShot>now-1000?m.hits+1:1;m.lastShot=now;
      if(m.hits>=16){m.rush=now+3000;m.hits=0}
    }
    return d;
  }
  function pace(m){
    const n=g.skillClock;
    // 普通兵种只会受到寄生加速，避免每次移动都查找首领阶段字段。
    if(m.type==='boss'){
      if(m.enraged)return 1.45;
      if(m.cracked)return m.rush>n?1.48:1.2;
      if(m.rush>n)return 1.35;
    }
    if(m.type==='priest'&&m.frenzy>n)return 1.25;
    return m.haste>n?1.2:1;
  }
  function status(m){
    const now=g.skillClock;
    const secs=until=>Math.max(0,Math.ceil((until-now)/1000));
    if(m.enraged)return '狂暴 · 加速 45%';
    if(m.separated)return '分离';
    if(m.cracked)return m.rush>now?'碎甲 · 暴走':'碎甲 · 易伤';
    if(m.eggAt)return '产卵 '+secs(m.eggAt)+'s';
    if(m.veil>now)return '屏障 '+secs(m.veil)+'s';
    if(m.modules&&m.launchAt)return '减伤 '+m.modules.filter(a=>a.health>0).length*25+'% · 拦截 '+(m.drones||0)+' · '+secs(m.launchAt)+'s';
    if(m.form==='虚空巨鲸'&&m.parts&&!operations.target(m))return '器官已破';
    if(m.form==='虚空巨鲸')return (m.barrier?'盾 '+Math.ceil(m.barrier/m.maxHealth*100)+'% · ':'')+'吞噬 '+secs(m.nextPulse||now+5000)+'s';
    if(m.modules)return '减伤 '+m.modules.filter(a=>a.health>0).length*25+'%';
    if(m.twin)return m.waitUntil>now?'共生 · 等待 '+secs(m.waitUntil)+'s':'共生';
    if(m.form==='熔岩泰坦')return m.rush>now?'暴走 '+secs(m.rush)+'s':'蓄热 '+(m.lastShot>now-1000?m.hits:0)+'/16';
    return m.phaseHint;
  }
  function signal(c,m,s){
    const now=g.skillClock;
    const arc=(radius,part,color)=>{
      if(!(part>0))return;
      c.strokeStyle=color;c.lineWidth=Math.max(1.5,s*.045);
      c.beginPath();c.arc(0,0,radius,-Math.PI/2,Math.PI*(2*Math.min(1,part)-.5));c.stroke();
    };
    if(m.cracked||m.enraged)arc(s*.55,1,'#f18757');
    if(m.veil>now)arc(s*.64,1,'#99caff');
    const due=m.launchAt||m.eggAt;
    if(due-now<=2000)arc(s*.59,1-(due-now)/2000,'#f1cb78');
    for(let i=0;i<m.drones;i++){
      const angle=now*.002+i*Math.PI;
      c.save();c.rotate(angle);c.translate(0,-s*.57);c.fillStyle='#9adbe9';c.beginPath();c.moveTo(-s*.08,0);c.lineTo(s*.07,-s*.06);c.lineTo(s*.07,s*.06);c.fill();c.restore();
    }
    if(m.form==='虚空巨鲸'){
      arc(s*.53,1-(m.nextPulse-now)/5000,'#baa7ff');
      arc(s*.59,m.barrier/(m.maxHealth*.15),'#71d2ff');
      if(m.nextPulse-now<1000&&g.monsters.length<350){
        c.setLineDash([4,5]);c.globalAlpha=.55;arc(g.cellSize*2,1,'#bfa3ff');
      }
    }else if(m.modules){
      for(const [i,a] of m.modules.entries()){
        c.fillStyle=a.health>0?'#74e0ea':'#5a677d';
        const x=(i?1:-1)*s*.48;
        c.fillRect(x-2,-s*.14,4,s*.28);
      }
    }else if(m.twin&&!m.echo&&m.twin.health>0){
      const dx=(m.twin.position.x-m.position.x)*g.cellSize,dy=(m.twin.position.y-m.position.y)*g.cellSize;
      c.strokeStyle='#d58cb8';c.lineWidth=1.5;c.setLineDash([3,4]);
      c.beginPath();c.moveTo(0,0);c.lineTo(dx,dy);c.stroke();
    }else if(m.form==='熔岩泰坦'){
      if(m.rush>now)arc(s*.52,(m.rush-now)/3000,'#ff8867');
      else if(m.lastShot>now-1000){
        c.fillStyle=m.hits>=12?'#ff785d':'#eac07e';
        for(let i=0;i<m.hits;i++){c.fillRect(-s*.025,-s*.54,s*.05,s*.075);c.rotate(Math.PI/8)}
      }
    }
  }
  function paint(c,m,x,y,s){
    const n=g.skillClock;
    if(m.aim){
      const cx=g.gridOffset.x+(m.aim.x+.5)*g.cellSize,cy=g.gridOffset.y+(m.aim.y+.5)*g.cellSize;
      c.save();c.strokeStyle='#f49869';c.lineWidth=1.5;c.setLineDash([4,4]);
      c.beginPath();c.moveTo(x,y);c.lineTo(cx,cy);c.stroke();c.setLineDash([]);
      c.beginPath();c.arc(cx,cy,s*.45,-1.57,4.71-6.28*Math.max(0,m.releaseAt-n)/1500);c.stroke();c.restore();
    }
    if(m.adapt&&m.adaptUntil>n){c.fillStyle='#d7b3f0';for(let i=0;i<m.adapt;i++)c.fillRect(x+s*(i*.18-.32),y+s*.39,s*.13,s*.07)}
    if(m.module||m.guarded>n||m.signal>n||m.barrier||pace(m)>1){
      c.strokeStyle=m.module||m.guarded>n||m.barrier?'#81d2ee':m.signal>n?'#d49cff':'#ff9852';
      c.lineWidth=2;c.beginPath();if(m.module)c.rect(x-s*.44,y-s*.44,s*.88,s*.88);else c.arc(x,y,s*.49,0,6.28);c.stroke();
    }
  }
  return {casualty,split,intercept,begin,step,prepare,fallen,defend,pace,paint,status,signal};
})();