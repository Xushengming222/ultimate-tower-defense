// 工坊战区只改变新波次的出怪路线。地图保存所有预留道路，已入场怪物始终持有自己的路径。
const atlas=(()=>{
  const $=id=>document.getElementById(id);
  const zones=[
    ['潮汐双闸','#55ddc7','两翼轮换进攻同一座核心。在中段两条相邻的道路旁布防，可以兼顾两线。',
      [[0,2],[5,2],[5,5],[10,5],[10,1],[14,1],[14,6],[17,6]],
      [[0,9],[5,9],[5,6],[10,6],[10,10],[14,10],[14,6],[17,6]]],
    ['日蚀分流','#efa963','共用入口，后半段分往两座不同的核心。前段集中火力，末段注意补防。',
      [[0,5],[3,5],[3,8],[7,8],[7,3],[10,3],[10,1],[16,1],[16,4],[13,4],[13,5],[17,5]],
      [[0,5],[3,5],[3,8],[7,8],[7,3],[10,3],[10,9],[15,9],[15,7],[17,7]]],
    ['三相回路','#ae9afa','三个入口依次启动。B 线从下方进攻，注意三座核心的对空覆盖。',
      [[0,1],[6,1],[6,4],[10,4],[10,1],[15,1],[15,3],[17,3]],
      [[9,11],[9,8],[4,8],[4,5],[13,5],[13,6],[17,6]],
      [[0,10],[2,10],[2,7],[7,7],[7,10],[13,10],[13,8],[17,8]]]
  ];
  function stage(map,wave){
    return Math.floor((Math.max(1,wave)-1)/map.rotation)%map.routes.length;
  }
  function route(map,wave){return map.routes[stage(map,wave)]}
  function forecast(map,wave){
    const index=stage(map,wave),next=index===map.routes.length-1?0:index+1;
    const turn=wave+(map.rotation-(wave-1)%map.rotation);
    return '当前 '+String.fromCharCode(65+index)+' 线 · 第 '+turn+' 波切换至 '+String.fromCharCode(65+next)+' 线';
  }
  const routeArt=new WeakMap();
  function laneArt(map){
    if(routeArt.has(map))return routeArt.get(map);
    const layers=map.routes.map(r=>{
      const path=new Path2D();
      for(const {x,y} of r)path.lineTo(x+.5,y+.5);
      // 把字母放在分流后的独占格，避免压住入口、核心和交叉点。
      const label=r.slice(1,-1).find(q=>map.routes.every(other=>other===r||!other.some(t=>t.x===q.x&&t.y===q.y)))||r[1];
      return {path,label};
    });
    routeArt.set(map,layers);
    return layers;
  }
  function mark(c,map,s,wave,preview=false){
    if(!map.rotation)return;
    const layers=laneArt(map),active=stage(map,wave),{path}=layers[active];
    c.save();c.scale(s,s);c.lineJoin=c.lineCap='round';
    c.lineWidth=preview ? .34 : .18;c.strokeStyle='#07172a';c.stroke(path);
    c.lineWidth=preview ? .2 : .105;c.strokeStyle='#ffe2a0';c.setLineDash([.43,.31]);
    c.lineDashOffset=preview?0:-(gameData.skillClock%1480)/2000;
    c.stroke(path);c.setLineDash([]);
    layers.forEach(({label:p},i)=>{
      c.fillStyle=i===active?'#ffe2a0':'#233954';c.beginPath();c.arc(p.x+.5,p.y+.5,.36,0,Math.PI*2);c.fill();
      c.font='800 .47px system-ui';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=i===active?'#132239':'#bad4ee';c.fillText(String.fromCharCode(65+i),p.x+.5,p.y+.5);
    });
    c.restore();
  }
  function switchboard(main){
    main.innerHTML=`<div class="op-pair"><div><canvas class="op-board" aria-label="变轨路线预览"></canvas>
      <div id="lane-set" class="atlas-tabs"></div><p id="lane-detail"></p></div>
      <div class="op-controls"><h3>变轨防线</h3><select id="lane-zone" aria-label="选择战区"></select>
      <label class="op-line">换线间隔<select id="lane-period"><option value="3">每 3 波</option><option selected value="5">每 5 波</option><option value="8">每 8 波</option></select></label>
      <p id="lane-blurb"></p><p>金色虚线标出当前路线。换线时，旧波次的敌人和待入场队列继续走原路。所有路线全程禁止建造。</p>
      <button id="lane-play">部署防线 → 选择难度</button></div></div>`;
    const select=$('lane-zone'),period=$('lane-period'),canvas=main.querySelector('canvas');
    zones.forEach(([name],i)=>select.add(new Option(name,i)));
    let map;
    function refresh(){
      const [name,color,blurb,...paths]=zones[+select.value];
      map=makeMap(name,color,...paths);map.rotation=+period.value;
      $('lane-blurb').textContent=blurb;
      const row=$('lane-set');row.replaceChildren();
      map.routes.forEach((r,i)=>{
        const button=document.createElement('button'),wave=1+i*map.rotation;
        button.textContent=String.fromCharCode(65+i)+' 线 · '+wave+'–'+(wave+map.rotation-1)+' 波';
        button.onclick=()=>{
          for(const b of row.children)b.setAttribute('aria-pressed',String(b===button));
          drawPreview(canvas,map);mark(canvas.getContext('2d'),map,20,wave,true);
          $('lane-detail').textContent=forecast(map,wave)+' · '+(r.length-1)+' 格路程';
        };
        row.append(button);
      });
      row.firstChild.click();
    }
    select.onchange=period.onchange=refresh;refresh();
    $('lane-play').onclick=()=>{mapConfigs.random=map;gameData.selectedMap='random';$('workshop').close();changeGameState('difficulty')};
  }
  const forms={
    铁壁:['#a7c3dc','装甲持续 3 秒，随后暴露弱点 2 秒。'],
    时隙:['#9986ff','半血回溯 3 格，随后提速 18%。'],
    虫母:['#85cb70','沿路产卵，2.2 秒后孵化。半血后召唤和产卵加快，提前清掉虫卵。'],
    棱甲:['#53d7db','正面直击减伤 40%，背面直击增伤 30%。在弯道前后交叉布防。'],
    静默:['#c385ed','锁定附近最多 3 座攻击塔，预警 2 秒后使其攻速降低 45%，持续 3 秒。摧毁首领可取消预警。'],
    熔心:['#fc805b','每 12 次塔击后过热 3 秒，移速降低 25%，受到的建筑直击伤害增加 35%。']
  };
  Object.assign(forms,{
    虚空巨鲸:['#8b91df','每 5 秒吞噬一只附近小怪，获得 5% 生命值的护盾，最多 15%。半血后每次吞噬时展开 1.8 秒屏障，普通伤害降低 40%。'],
    机械母舰:['#84cedb','携带两座可独立击破的装甲模块，每座提供 25% 减伤。定期释放无人机拦截锁定母舰的火箭，半血后增至两架。'],
    深渊双子:['#dc8cbb','半血时分离并平分剩余生命。一方倒下后另一方提速 45%。任一抵达即失败。'],
    熔岩泰坦:['#ef9156','连续遭受 16 次直击后加速 35%，持续 3 秒。停火一秒可重置蓄热。半血碎甲后提速 20%，普通伤害增加 20%。']
  });
  forms.终焉之眼=['#bc9bea','每 8 秒展开 2 秒折射屏障，减伤 35%，脉冲干扰 4 格内的建筑。击破棱镜和眼核可中断。'];
  function facing(m,t){
    const r=monsterRoute(m),p=r[m.pathIndex],q=r[m.pathIndex+1];
    if(!q||!p||!t.position)return 1;
    const dx=t.position.x-m.position.x,dy=t.position.y-m.position.y;
    const cos=((q.x-p.x)*dx+(q.y-p.y)*dy)/(Math.hypot(dx,dy)||1);
    return cos>=.5 ? .6 : cos<=-.5 ? 1.3 : 1;
  }
  function impact(t,m){
    if(!t)return 1;
    if(m.form==='棱甲')return facing(m,t);
    if(m.form==='熔心'){
      if(m.hotUntil>m.formTime)return 1.35;
      m.heat=(m.heat||0)+1;
      if(m.heat>=12){m.heat=0;m.hotUntil=m.formTime+3;m.phaseHint='过热'}
    }
    return 1;
  }
  function advance(m){
    if(m.form==='棱甲')m.phaseHint='棱甲';
    if(m.form==='熔心')m.phaseHint=m.hotUntil>m.formTime?'过热':'熔心 '+(m.heat||0)+'/12';
    if(m.form!=='静默')return;
    if(m.marks){
      if(m.formTime>=m.pulseAt){
        for(const t of m.marks)if(gameData.towers.includes(t))t.jamUntil=gameData.skillClock+3000;
        delete m.marks;m.nextPulse=m.formTime+7;m.phaseHint='静默';
        soundManager.playSound('shieldHitSound');
      }
      return;
    }
    if(m.formTime<(m.nextPulse??2))return;
    m.nextPulse=m.formTime+.5;
    const dist=t=>Math.hypot(t.position.x-m.position.x,t.position.y-m.position.y);
    const targets=gameData.towers.filter(t=>t.health>0&&!supportTowers.has(t.type)&&dist(t)<=5).sort((a,b)=>dist(a)-dist(b)).slice(0,3);
    if(!targets.length)return;
    m.marks=targets;m.pulseAt=m.formTime+2;m.phaseHint='锁定';
    soundManager.playSound('alertSound');
  }
  function telegraph(c,m,x,y,s){
    c.save();c.translate(x,y);
    if(m.form==='棱甲'){
      const r=monsterRoute(m),a=r[m.pathIndex],b=r[m.pathIndex+1];
      if(a&&b)c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      c.strokeStyle='#86e8ef';c.lineWidth=s*.06;c.beginPath();c.arc(0,0,s*.53,-Math.PI/3,Math.PI/3);c.stroke();
    }else if(m.form==='静默'&&m.marks){
      const cell=gameData.cellSize;
      c.strokeStyle='#efadf5';c.lineWidth=1.7;
      for(const t of m.marks){
        if(!gameData.towers.includes(t))continue;
        const dx=(t.position.x-m.position.x)*cell,dy=(t.position.y-m.position.y)*cell;
        c.setLineDash([3,5]);c.beginPath();c.moveTo(0,0);c.lineTo(dx,dy);c.stroke();c.setLineDash([]);
        c.beginPath();c.arc(dx,dy,.5*cell,-Math.PI/2,Math.PI*(1.5-(m.pulseAt-m.formTime)));c.stroke();
      }
    }else if(m.form==='熔心'){
      const hot=m.hotUntil>m.formTime;
      c.fillStyle=hot?'#86ebef':'#ffb163';
      for(let i=0;i<(hot?12:m.heat||0);i++){c.fillRect(-s*.027,-s*.54,s*.054,s*.08);c.rotate(Math.PI/6)}
    }else invasion.signal(c,m,s);
    c.restore();
  }
  // 演示只读图鉴数据，不启动战斗或改写战局时钟。
  function foePreview(type,form){
    const dialog=document.createElement('dialog');dialog.className='unit-demo';
    dialog.innerHTML='<header><select aria-label="敌军类型"></select><button aria-label="关闭">×</button></header><canvas width="560" height="270"></canvas><p></p>';
    document.body.append(dialog);const select=dialog.querySelector('select'),c=dialog.querySelector('canvas').getContext('2d');
    for(const key of Object.keys(forms))select.add(new Option(key+'领主',key));
    for(const t of gameData.monsterTypes)if(t.id!=='boss')select.add(new Option(t.name,t.id));
    select.value=form||type;let frame;
    function show(){
      const key=select.value,boss=Object.hasOwn(forms,key),t=gameData.monsterTypes.find(o=>o.id===(boss?'boss':key));
      dialog.querySelector('p').textContent=boss?forms[key][1]:t.special||'沿路线向核心移动。';
      cancelAnimationFrame(frame);
      function draw(now){
        if(!dialog.open)return;
        const u=(now%4200)/4200,x=90+380*u;
        c.clearRect(0,0,560,270);c.fillStyle='#102238';c.fillRect(0,106,560,62);
        c.fillStyle='#36526b';for(let i=0;i<560;i+=40)c.fillRect(i,136,16,3);
        const size=boss?138:98;
        c.save();c.translate(x,135+Math.sin(now*.005)*5);
        if(key==='burrow'||key==='ghost')c.globalAlpha=u>.54&&u<.8?.35:1;
        if(key==='虫母')for(let i=1;i<=3;i++){c.fillStyle='#8bc887';c.beginPath();c.ellipse(-56*i-19,8,12,17,0,0,7);c.fill()}
        if(key==='深渊双子')unitArt.stamp(c,'enemy','boss',-108,42,108,0,'default',{form:key,twinSide:true});
        if(key==='机械母舰'||key==='decoy')for(const side of [-1,1])unitArt.stamp(c,'enemy','drone',-66,side*(60+Math.sin(now*.003)*14),48);
        unitArt.stamp(c,'enemy',t.id,0,0,size,0,'default',boss?{form:key}:null);c.restore();
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)frame=requestAnimationFrame(draw);
      }
      draw(2100);
    }
    dialog.onkeydown=e=>e.stopPropagation();select.onchange=show;dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclose=()=>{cancelAnimationFrame(frame);dialog.remove()};dialog.showModal();show();
  }
  function gallery(main,previewType){
    const g=gameData;
    main.innerHTML=`<div class="catalog-head"><select id="model-type" aria-label="建筑类型"></select><select id="model-skin" aria-label="皮肤预览"></select></div>
      <div class="catalog-layout"><div class="model-deck">
        <div class="atlas-tabs" id="model-view"><button>整塔</button><button>分支对比</button><button>专精对比</button></div>
        <canvas width="500" height="330" aria-label="进化效果预览"></canvas><div id="model-title"></div><small id="model-caption"></small><div id="model-level" class="atlas-tabs" aria-label="等级预览"></div>
        <div id="model-stats" aria-live="polite"></div><button id="model-fire" aria-pressed="false">试射演示</button></div>
      <div><h3>Lv.20　选择分支</h3><div id="model-path"></div><h3>Lv.40　选择专精</h3><div id="model-mastery"></div><div id="model-skill"></div></div></div>
      <p>属性按所选形态计算，不含战局加成。实战中进化会将该类建筑的技能重置为 1 级。预览不会改变装备和存档。</p>`;
    if(!previewType)links.list(main);
    const type=$('model-type'),skin=$('model-skin'),canvas=main.querySelector('canvas'),c=canvas.getContext('2d');
    for(const t of g.towerTypes)type.add(new Option(t.name,t.id,false,t.id===(previewType||'rocket')));
    for(const s of Object.values(g.towerSkins.availableSkins))skin.add(new Option(s.name,s.id,false,s.id===operations.skin(type.value)));
    let branch,mastery,level=previewType?20:50,mode=0,frame;
    const shortName=(type,id)=>frontier.branchInfo(type,id)[0].split(' · ').at(-1);
    function showStats(t){
      const base=g.towerTypes.find(o=>o.id===t.type),stats=levelStats(base,level);
      const skill=g.skills.find(s=>s.id===t.type);
      const interval=Number((stats.fireRate/frontier.buildRate(t)).toFixed(3))+' 秒';
      const global=t.type==='repair'||t.type==='howitzer';
      const rows=[['耐久',stats.maxHealth],[global?'作用范围':supportTowers.has(t.type)?'覆盖半径':'射程',global?'全图':(stats.range+frontier.buildRange(t))+' 格']];
      if(t.type==='repair'){
        rows.push(['核心治疗','+'+repairAmount(level)],['建筑维修','+'+Math.round(40*repairAmount(level)*frontier.repair(t))],['维修间隔',interval]);
      }else if(supportTowers.has(t.type)){
        const label={beacon:'攻速',amplifier:'伤害',bastion:'减伤'}[t.type];
        const bonus=Math.min(t.type==='bastion'?.5:1,auraBonus(t.type,level)*frontier.buildPower(t));
        rows.push(label?[label+'光环',Number((100*bonus).toFixed(1))+'%']:['支援','持续']);
      }else{
        const neutral={type:'normal',health:60,maxHealth:100};
        const hit=stats.damage*frontier.buildPower(t)*frontier.buildImpact(t,neutral);
        rows.push(['基础直击',t.branch==='swarm'?Number((hit*.39).toFixed(1))+' × 3':Number(hit.toFixed(1))],[global?'装填间隔':'攻击间隔',interval]);
      }
      rows.push(['类型',layerLabel(t.type)]);
      if(rows.length<6)rows.push(['定位',towerRoles[t.type]]);
      $('model-stats').innerHTML=rows.map(([label,value])=>`<span>${label}<b>${value}</b></span>`).join('');
      $('model-skill').innerHTML=`<b>${skill.name}</b><small>基础冷却 ${skill.cooldown} 秒</small><div>${skill.description}</div>`;
    }
    const fire=$('model-fire');
    fire.onclick=()=>{fire.setAttribute('aria-pressed',String(fire.getAttribute('aria-pressed')!=='true'));mode=0;paint()};
    function demo(t){
      const start=performance.now(),color=g.towerSkins.availableSkins[skin.value].colors[t.type],s=ammoSprite(t.type,color,skin.value,{...t,level});
      function draw(now){
        if(!fire.isConnected||!fire.closest('dialog')?.open)return;
        const u=((now-start)%2600)/2600,blade=t.type==='glaive',phase=Math.min(1,Math.max(0,(u-.22)/.68));
        c.clearRect(0,0,500,330);c.fillStyle='#18314a';c.fillRect(0,137,500,56);
        unitArt.stamp(c,'enemy',t.type==='anti-air'?'drone':'heavy',404,165,90);
        unitArt.drawTower(c,t.type,98,165,133,0,Math.max(0,1-Math.abs(u-.24)*21)*9,level,skin.value,t);
        if(t.type==='capacitor'&&u<.22){c.beginPath();c.strokeStyle='#e1be6f';c.lineWidth=5;c.arc(98,165,68,-1.57,-1.57+6.28*u/.22);c.stroke()}
        if(u>=.22&&u<.9){
          const x=164+(blade?286*(1-Math.abs(phase*2-1)):240*phase);
          c.save();c.translate(x,165);
          if(['laser','prism','magnetic'].includes(t.type)){c.fillStyle=color;c.fillRect(0,0,404-x,4);c.drawImage(s.trail,0,-16,404-x,32)}
          else{
            if(!blade)c.drawImage(s.trail,-89,-22,72,44);
            c.scale(80/96,80/96);
            drawAmmoBody(c,s,now-start);
          }
          c.restore();
        }
        frame=requestAnimationFrame(draw);
      }
      draw(start);
    }
    for(const [i,btn] of [...$('model-view').children].entries()){
      btn.onclick=()=>{mode=i;level=Math.max(level,20*i);paint()};
    }
    function compare(t){
      const second=mode===2;
      const ids=frontier.paths({type:t.type,branch:second?branch:null});
      const width=500/ids.length;
      const ammo=!supportTowers.has(t.type);
      const beam=['laser','prism','magnetic'].includes(t.type);
      for(const [i,id] of ids.entries()){
        const x=width*(i+.5),build=second?{branch,mastery:id}:{branch:id};
        const active=id===(second?mastery:branch);
        c.fillStyle=active?'#173d49':'#0c1d32';c.strokeStyle=active?'#75e3cc':'#304d68';
        c.beginPath();c.roundRect(i*width+6,13,width-12,304,16);c.fill();c.stroke();
        unitArt.drawTower(c,t.type,x,ammo?112:135,ids.length>2?114:150,-.44,0,level,skin.value,build);
        if(ammo){
          const color=g.towerSkins.availableSkins[skin.value].colors[t.type];
          const s=ammoSprite(t.type,color,skin.value,{...build,level});
          if(beam){
            c.fillStyle=color||'#b6ebff';c.fillRect(x-56,222,112,3);
            c.drawImage(s.trail,x-56,204,112,38);
          }else{
            c.drawImage(s.trail,x-65,205,58,34);
            c.save();c.translate(x+17,222);c.scale(.75,.75);drawAmmoBody(c,s);c.restore();
          }
        }
        c.textAlign='center';c.font='bold 22px system-ui';c.fillStyle=active?'#9cf5df':'#c7daea';
        c.fillText(shortName(t.type,id),x,290,width-20);
      }
    }
    for(const n of [1,10,20,30,40,50]){
      const button=document.createElement('button');
      button.textContent=n;button.setAttribute('aria-label','预览 '+n+' 级');
      button.onclick=()=>{level=n;paint()};
      $('model-level').append(button);
    }
    function paint(){
      if(level<20*mode)mode=0;
      const t={type:type.value,branch:level>=20?branch:null,mastery:level>=40&&mode!==1?mastery:null};
      for(const [i,b] of [...$('model-view').children].entries())b.setAttribute('aria-pressed',String(i===mode));
      for(const b of $('model-level').children)b.setAttribute('aria-pressed',String(+b.textContent===level));
      c.clearRect(0,0,500,330);c.lineWidth=1.5;c.strokeStyle='#335676';
      cancelAnimationFrame(frame);
      fire.hidden=supportTowers.has(t.type);
      if(mode||fire.hidden)fire.setAttribute('aria-pressed','false');
      const playing=fire.getAttribute('aria-pressed')==='true';
      fire.textContent=playing?'停止演示':'试射演示';
      if(playing)demo(t);
      else if(mode)compare(t);
      else{
        for(const r of [109,127,142]){c.beginPath();c.setLineDash(r===142?[3,10]:[]);c.arc(250,165,r,0,Math.PI*2);c.stroke()}
        c.setLineDash([]);
        unitArt.drawTower(c,t.type,250,165,224,-.44,0,level,skin.value,t);
      }
      $('model-title').textContent=g.towerTypes.find(o=>o.id===t.type).name+' · Lv.'+level;
      $('model-caption').textContent=(mode?'当前高亮 · ':'')+([t.branch,t.mastery].filter(Boolean).map(k=>shortName(t.type,k)).join(' → ')||'基础形态 · 20 级解锁分支');
      showStats(t);
      for(const [id,second] of [['model-path',false],['model-mastery',true]]){
        const list=$(id);list.replaceChildren();
        for(const key of frontier.paths({type:t.type,branch:second?branch:null})){
          const btn=document.createElement('button'),name=shortName(t.type,key),desc=frontier.branchInfo(t.type,key)[1];
          btn.dataset.model=key;
          btn.setAttribute('aria-pressed',String(key===(second?t.mastery:t.branch)));
          btn.innerHTML='<span><b>'+name+'</b><small>'+desc+'</small></span>';
          const view=second?{branch,mastery:key}:{branch:key};
          btn.prepend(unitArt.icon('tower',t.type,second?40:20,skin.value,view));
          btn.onclick=()=>{
            if(second){mastery=key;if(mode===1)mode=2}
            else if(branch!==key){
              branch=key;
              mastery=frontier.paths({type:t.type,branch})[0];
              if(mode===2&&!mastery)mode=0;
            }
            level=Math.max(level,second?40:20);
            paint();
          };
          list.append(btn);
        }
      }
    }
    type.onchange=()=>{branch=frontier.paths({type:type.value})[0];mastery=frontier.paths({type:type.value,branch})[0];paint()};
    skin.onchange=paint;type.onchange();
  }

  // 生涯在结算时合并，50 波转入无尽或从旧槽重玩时只追加同一局的新进度。
  const profileKey=sessionKey+'.career.v1';
  function profile(){
    try{
      const p=JSON.parse(localStorage.getItem(profileKey));
      if(Array.isArray(p?.runs)&&p.maps&&p.foes&&p.towers&&p.forms)return p;
    }catch{}
    return {runs:[],maps:{},foes:{},towers:{},forms:{},games:0,wins:0,best:0,kills:0,bosses:0};
  }
  function start(){
    const b=fieldOps.log();
    b.runId=Date.now().toString(36)+'-'+(globalThis.crypto?.randomUUID?.()||performance.now().toString(36));
  }
  function kill(m){
    const book=fieldOps.log(),foes=book.foes??={};
    foes[m.type]=(foes[m.type]||0)+1;
    if(m.form&&Object.hasOwn(forms,m.form)){
      const found=book.forms??={};found[m.form]=(found[m.form]||0)+1;
    }
  }
  function finish(won){
    if(frontier.practice)return;
    const g=gameData,p=profile(),b=fieldOps.log();
    const id=b.runId||('old-'+g.gameStats.startTime);
    let prior=p.runs.find(row=>row.id===id);
    if(!prior){
      prior={id,kills:0,foes:{},forms:{},damage:{},built:[]};
      p.runs.unshift(prior);p.games++;
      if(p.runs.length>64)p.runs.pop();
    }
    if(won&&!prior.won){prior.won=true;p.wins++}
    p.kills+=Math.max(0,g.currentGameKills-prior.kills);
    prior.kills=Math.max(prior.kills,g.currentGameKills);
    p.best=Math.max(p.best,g.currentWave);
    const map=mapConfigs[g.selectedMap];
    const name=map.day?'每日挑战':map.name;
    if(!Object.hasOwn(p.maps,name))Object.defineProperty(p.maps,name,{value:{},enumerable:true});
    const best=p.maps[name];
    best[g.difficulty]=Math.max(best[g.difficulty]||0,g.currentWave);
    prior.encounters??={};p.encounters??={};
    for(const [kind,keys] of [['encounters',g.monsterTypes.map(t=>t.id)],['foes',g.monsterTypes.map(t=>t.id)],['forms',Object.keys(forms)]]){
      for(const key of keys){
        const n=b[kind]?.[key]||0;
        const delta=Math.max(0,n-(prior[kind][key]||0));
        if(!delta)continue;
        prior[kind][key]=n;p[kind][key]=(p[kind][key]||0)+delta;
        if(kind==='foes'&&key==='boss')p.bosses+=delta;
      }
    }
    const field=[...g.towers,...b.retired];
    for(const tower of g.towerTypes){
      const type=tower.id,d=g.gameStats.towerDamage[type]||0;
      const deployed=field.filter(t=>t.type===type);
      if(!deployed.length&&!d)continue;
      const row=p.towers[type]??={games:0,damage:0,level:0};
      if(!prior.built.includes(type)){prior.built.push(type);row.games++}
      row.damage+=Math.max(0,d-(prior.damage[type]||0));prior.damage[type]=Math.max(prior.damage[type]||0,d);
      row.level=Math.max(row.level,...deployed.map(t=>t.level));
    }
    try{localStorage.setItem(profileKey,JSON.stringify(p))}catch{sessionNotice('本机空间不足，生涯记录未保存')}
  }
  const fmt=n=>Math.floor(n||0).toLocaleString('zh-CN');
  function career(main){
    const p=profile();
    main.innerHTML=`<div class="op-metrics"><div>完成战局<b>${fmt(p.games)}</b></div><div>战役通关<b>${fmt(p.wins)}</b></div><div>最高波次<b>${fmt(p.best)}</b></div></div>
      <div class="atlas-tabs" id="career-tabs"></div><div id="career-list"></div><p>仅统计本浏览器从 6.1 开始结算的战局。沙盒不计入。通关后继续无尽算同一局。</p>`;
    const list=$('career-list');
    function add(icon,name,text,rank){
      const row=document.createElement('div'),title=document.createElement('b'),sub=document.createElement('small'),tag=document.createElement('em');
      row.className='career-item';title.textContent=name;sub.textContent=text;tag.textContent=rank;
      if(icon)row.append(icon);
      const column=document.createElement('div');column.append(title,sub);row.append(column,tag);list.append(row);
    }
    const tabs={
      '勋章':()=>{
        const medals=[['前线新星','完成一次战局',p.games,1],['不落要塞','在战役中守住 50 波',p.wins,1],['全能指挥','部署 22 种建筑',Object.keys(p.towers).length,22],
          ['重装猎手','累计击败 20 名首领',p.bosses,20],['六相征服者','击败六种变体首领',Object.keys(p.forms).length,6],['永夜长明','生存到第 300 波',p.best,300]];
        const symbols=['M20 9l2.7 5.5 6.3 1-4.5 4.3 1 6.2-5.5-3-5.5 3 1-6.2-4.5-4.3 6.3-1z',
          'M12 12h4v4h3v-4h3v4h3v-4h3v13H12zM19 25v-5h3v5','M12 24v-7h4v7zm6 0V11h4v13zm6 0V15h4v9z',
          'M11 11l6 3 3-3 3 3 6-3-3 10-6 5-6-5zM16 18l2 1m6-1-2 1','M20 10l8 5v8l-8 4-8-4v-8zM20 10v9l8 4m-8-4-8 4',
          'M21 10a8 8 0 1 0 7 12 9 9 0 0 1-7-12zM26 11v6m-3-3h6'];
        medals.forEach(([name,desc,value,goal],i)=>{
          const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
          icon.setAttribute('viewBox','0 0 40 44');icon.setAttribute('aria-hidden','true');
          icon.setAttribute('class','medal'+(value>=goal?' earned':''));
          icon.innerHTML='<path fill="currentColor" opacity=".36" d="M11 25l-4 17 9-4 4 5 4-5 9 4-4-17z"/>'+
            '<g stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path fill="#12293f" d="M20 2l14 8v16l-14 8-14-8V10z"/><path fill="none" d="'+symbols[i]+'"/></g>';
          add(icon,name,desc,value>=goal?'已获得':fmt(value)+' / '+goal);
        });
      },
      '建筑':()=>{
        const towers=[...gameData.towerTypes].sort((a,b)=>(p.towers[b.id]?.games||0)-(p.towers[a.id]?.games||0));
        for(const t of towers){
          const row=p.towers[t.id]||{},n=row.games||0;
          add(unitArt.icon('tower',t.id,row.level||1),t.name,'出战 '+n+' 局 · 最高 Lv.'+(row.level||0)+' · 伤害 '+fmt(row.damage),n>=20?'精通':n>=5?'熟练':n?'初识':'未使用');
        }
      },
      '敌军':()=>{
        for(const [name,[color,desc]] of Object.entries(forms)){
          const icon=unitArt.icon('enemy','boss',1,'default',{form:name});
          add(icon,name+'领主',desc,'击败 '+fmt(p.forms[name]));
          const row=list.lastElementChild;row.tabIndex=0;row.setAttribute('role','button');row.onclick=()=>foePreview('boss',name);
          row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}};
        }
        for(const t of gameData.monsterTypes)add(unitArt.icon('enemy',t.id),t.name,t.special||'普通敌人','遭遇 '+fmt(p.encounters?.[t.id])+' · 击败 '+fmt(p.foes[t.id]));
      },
      '外观与纪录':()=>operations.closet(list,p),
      '地图':()=>{
        const rows=Object.entries(p.maps).sort((a,b)=>Math.max(...Object.values(b[1]))-Math.max(...Object.values(a[1])));
        for(const [name,records] of rows)add(null,name,Object.entries(records).map(([d,w])=>getDifficultyName(d)+' '+w).join(' · '),'最高 '+Math.max(...Object.values(records))+' 波');
        if(!rows.length)list.textContent='完成第一场防守后，可在这里查看各地图与难度记录。';
      }
    };
    for(const [label,fn] of Object.entries(tabs)){
      const btn=document.createElement('button');btn.textContent=label;
      btn.onclick=()=>{for(const b of $('career-tabs').children)b.setAttribute('aria-pressed',String(b===btn));list.replaceChildren();fn()};
      $('career-tabs').append(btn);
    }
    $('career-tabs').firstChild.click();
  }
  return {profile,stage,route,forecast,mark,switchboard,forms,impact,advance,telegraph,foePreview,gallery,start,kill,finish,career};
})();
