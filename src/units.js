// 图案以中心为原点，64 单位一格。底盘固定，炮头的正 X 轴是射击方向。
const unitArt = (() => {
  const cache = new Map(), previewCache = new Map();
  const ink = '#060e1d', steel = '#475d79', rim = '#9eb6ce', white = '#f1fcff';
  const towerPaint = {
    capacitor:'#dda650',glaive:'#3cc4b4',energy:'#398aff', rapid:'#0dd59d', ice:'#5fd5ff', pierce:'#9268ff', laser:'#fb518f',
    rocket:'#ff5549', electro:'#ffbe29', titan:'#d47d44', sniper:'#93adbc', 'anti-air':'#31b8bc',
    howitzer:'#ffd13f', storm:'#04caec', magnetic:'#aa64ff', prism:'#db74ff',
    poison:'#97de38', shockwave:'#6b83ff', repair:'#32db85',
    beacon:'#f5c451', amplifier:'#bf7cff', bastion:'#5aa9d6'
  };
  const enemyPaint = {
    phalanx:'#67a9cf',adaptive:'#ab8ade',scavenger:'#c57464',decoy:'#55cbb2',besieger:'#d19b59',
    normal:'#92a9c4', fast:'#13d4a3', heavy:'#6a809d', shield:'#387dff', healer:'#ad7aff',
    drone:'#fa5baa', bomber:'#ff533f', mech:'#5b748b', thief:'#ffad2e', charger:'#46aeff',
    assassin:'#9a63ef', reaper:'#72738d', 'ice-mage':'#59deff', ghost:'#89baca', poisoner:'#a3d640',
    summoner:'#d455ea', teleporter:'#ff67bd', splitter:'#ff9638', vampire:'#db315b',
    shielder:'#3685ef', berserker:'#ed423b', carapace:'#19bbaf', sprinter:'#ff712c', boss:'#e63b57',
    burrow:'#ba945e',mirror:'#b3a1df',escort:'#6dbace',parasite:'#89bb68',jammer:'#cd8ed5',priest:'#e88255',truck:'#af9375',walker:'#7bcbbd',
    bulwark:'#e6b253',mender:'#53e09f',phase:'#bb8afb',absorber:'#42bdfc',breaker:'#ff5d74'
  };

  // 只在首次使用或更换皮肤时绘制细节，帧内仅叠放图层和状态标记。
  function sprite(kind,type,tier,skin,build,large=false) {
    if(kind==='enemy')skin='default';
    const form=kind==='enemy'&&build?.form;
    const key = kind+'/'+type+'/'+tier+'/'+skin+(form?'/'+form+((build.twinSide??build.echo)?'/echo':''):build?.branch?'/'+build.branch+'/'+(build.mastery||''):'');
    const color = kind === 'enemy' ? (form&&atlas.forms[form]?.[0])||enemyPaint[type] :
      gameData.towerSkins.availableSkins[skin].colors[type] || towerPaint[type];
    // 图鉴单独保留少量高清图层，翻看全部皮肤不会挤出战斗缓存。
    const store=large?previewCache:cache;
    const entry = store.get(key);
    if (entry && entry.color === color) return entry.canvas;
    const canvas = document.createElement('canvas');
    const scale=large?5:2;
    canvas.width = canvas.height = scale*80;
    const c = canvas.getContext('2d');
    c.setTransform(scale,0,0,scale,40*scale,40*scale);
    c.lineJoin = c.lineCap = 'round';
    const matte=kind!=='enemy';
    const pen = brushes(c, matte ? adjustColorBrightness(color||rim,-8) : color||rim,matte);
    if (kind==='base') {
      chassis(pen);
      if (skin!=='default') {skinFrame(pen,skin);skinTexture(pen,skin,0,type)} 
    } else if (kind==='head') {
      c.save();
      if(tier) {
        // 支援建筑采用贴合底座的环形/护罩装甲，避免炮塔式侧甲在无炮口建筑上显得像悬挂零件。
        if(['repair','beacon','amplifier','bastion'].includes(type)) supportArmor(pen,tier,skin,type);
        else rankArmor(pen,tier,skin);
      }
      if(type==='capacitor'||type==='glaive')specialHead(pen,type,tier,skin,build);
      else if(build?.branch)evolvedHead(pen,type,tier,build);
      else turret(pen,type,tier);
      c.restore();
      if (tier&&!build?.branch) {c.save();equipment(pen,type,tier);c.restore()}
      if (skin!=='default') {fittings(pen,type,skin);skinTexture(pen,skin,tier,type);themeArmor(pen,skin,tier,type)}
      if(build?.branch)evolutionKit(pen,tier,build,skin,type);
    }
    else if(form)champion(pen,form,build.twinSide??build.echo);
    else {enemy(pen,type);enemyBadge(pen,type);} 
    if(matte){
      c.save();c.globalCompositeOperation='source-atop';c.fillStyle='rgba(12,27,46,.12)';c.fillRect(-40,-40,80,80);c.restore();
    }
    canvas.addEventListener('contextlost', () => {if(store.get(key)?.canvas===canvas)store.delete(key)});
    if(store.size>=(large?8:256)) store.delete(store.keys().next().value);
    store.set(key,{canvas,color});
    return canvas;
  }

  // 每十级加装一对侧甲。配件朝向随炮头转动，底盘上的刻度记录本阶升级进度。
  function rankArmor(p,tier,skin) {
    const {c,path,line,metal,dark,color,paint}=p;
    const wing=['dragon','phoenix','shadow','elemental'].includes(skin);
    const facet=['gold','crystal','galaxy','rainbow'].includes(skin);
    for(const side of [-1,1]) {
      c.save();c.scale(1,side);
      c.translate(-3,-17-tier);
      c.scale(.72+tier*.064,.78+tier*.05);
      if (wing) {
        path('M-22 -9Q-10 -10 10 0L3 5L-14 4L-8 0Z',paint);
        if(tier>=3)path('M-23 -3L-12 1L-5 6L-18 5Z',metal);
      } else if(facet) {
        path('M-19 0L-9 -8L10 -3L14 1L-4 6Z',dark);
        path('M-15 0L-8 -5L6 -2L-3 3Z',paint);
        if(tier>=3)line('M-8 -5L-3 3L6 -2',metal,2);
      } else {
        path('M-19 -2L-14 -7H5L12 0L6 5H-15Z',dark);
        line('M-14 -4H3L7 0',color,2.6);
        for(let i=0;i<tier;i++)line('M'+(-13+4*i)+' -1l-1 4',metal,2);
      }
      if(tier===5)path('M8 -4L18 -7L15 1L10 3Z',paint);
      c.restore();
    }
  }

  function supportArmor(p,tier,skin,type) {
    const {c,path,line,disk,metal,dark,paint,bright,color}=p;
    const accent=['gold','crystal','rainbow','phoenix'].includes(skin) ? bright : paint;
    const level=tier>=5?3:tier>=3?2:1;
    c.save();
    c.lineJoin='round';
    if(type==='repair') {
      path('M-23 -12L-17 -19H17L23 -12L17 -5H-17Z',dark,ink,2);
      line('M-17 -13H17M-13 -8H13',accent,2.4);
      for(let i=0;i<level;i++) disk(-12+i*12,17,3.1,accent,ink,1.4);
      if(tier>=4) line('M-8 12H8',bright,2);
    } else if(type==='beacon') {
      path('M-19 -13L-11 -20H11L19 -13L14 -7H-14Z',dark,ink,2);
      for(let i=0;i<level;i++) {
        const y=11+i*5;
        line('M-14 '+y+'H14',accent,2.2);
      }
      if(tier>=4) { disk(0,17,3.5,bright,ink,1.4); line('M0 11V23',accent,2); }
    } else if(type==='amplifier') {
      path('M-22 -10L-14 -19H14L22 -10L14 -3H-14Z',dark,ink,2);
      for(let i=0;i<level;i++) {
        const x=-10+i*10;
        path('M'+x+' 11L'+(x+4)+' 6L'+(x+8)+' 11L'+(x+4)+' 16Z',accent,ink,1.4);
      }
      if(tier>=4) line('M-16 21H16',bright,2.2);
    } else {
      path('M-23 -12L-15 -20H15L23 -12L17 -4H-17Z',dark,ink,2);
      line('M-17 -11H17',accent,2.4);
      for(let i=0;i<level;i++) {
        const x=-12+i*12;
        path('M'+x+' 10L'+(x+6)+' 4L'+(x+12)+' 10L'+(x+6)+' 18Z',metal,accent,1.5);
      }
      if(tier>=4) line('M-12 22H12',bright,2);
    }
    c.restore();
  }

  function brushes(c, color, matte) {
    function gradient(top, bottom, extent=22) {
      const g = c.createLinearGradient(0,-extent,0,extent);
      g.addColorStop(0,top);
      g.addColorStop(1,bottom);
      return g;
    }
    const metal = gradient('#d7edff','#314967');
    const dark = gradient('#516884','#102039');
    const bright = adjustColorBrightness(color,matte?16:29);
    const paint = gradient(bright,adjustColorBrightness(color,-19));
    function path(d,fill,edge=ink,width=2.5) {
      const p = new Path2D(d);
      if (fill) { c.fillStyle=fill; c.fill(p); }
      if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(p); }
    }
    function line(d,stroke,width=2) { path(d,null,stroke,width); }
    function disk(x,y,r,fill,edge=ink,width=2) {
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
      if (fill) { c.fillStyle=fill; c.fill(); }
      if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
    }
    function mirror(fn) { fn(); c.save(); c.scale(-1,1); fn(); c.restore(); }
    function glow(x,y,r) {
      c.save(); c.shadowBlur=matte?2:12; c.shadowColor=color;
      disk(x,y,r,color,bright,1.5); disk(x-0.8,y-1,r*.5,white,null);
      c.restore();
    }
    return {c,color,paint,bright,metal,dark,path,line,disk,mirror,glow};
  }

  // 皮肤改变装甲轮廓，等级配件随炮头旋转。仅生成缓存图时绘制。
  function skinTexture(p,skin,tier,type){
    const {c,line,disk,path,color,bright,metal,dark}=p;
    c.save();c.globalAlpha=.72;
    const mark=skin==='gold'?'#ffe7a2':skin==='neon'?'#52fff2':skin==='crystal'?'#e8fbff':skin==='shadow'?'#bd8cff':
      skin==='rainbow'?'#ffcf65':skin==='cyber'?'#9affae':skin==='dragon'?'#ffb96e':skin==='phoenix'?'#ffe68a':
      skin==='galaxy'?'#f0e5ff':skin==='mech'?'#d4e4ec':skin==='elemental'?'#8af7dc':bright;
    switch(skin){
      case 'gold': for(const x of [-12,0,12])disk(x,27,1.7,mark,null);break;
      case 'neon': line('M-24 24H-10L-5 29H9L14 24H25',mark,2);break;
      case 'crystal': path('M-20 24L-13 30L-6 24L1 30L8 24L15 30L22 24',null,mark,2);break;
      case 'shadow': line('M-24 28L-13 20M-8 30L3 22M9 29L21 21',mark,2.4);break;
      case 'rainbow': ['#ff718f','#ffd35d','#67e6c5'].forEach((v,i)=>line('M'+(-20+i*12)+' 27h8',v,3));break;
      case 'cyber': for(let x=-21;x<=18;x+=8)line('M'+x+' 23v7',mark,2);break;
      case 'dragon': path('M-22 25Q-16 18 -10 25T2 25T14 25T26 25',null,mark,2.2);break;
      case 'phoenix': path('M-20 29Q-13 17 -6 28Q1 16 8 28Q15 18 22 29',null,mark,2);break;
      case 'galaxy': for(const [x,y] of [[-18,26],[0,21],[17,28]])disk(x,y,1.5,mark,null);break;
      case 'mech': for(const x of [-20,-10,0,10,20]){disk(x,27,2,dark,mark,1);line('M'+x+' 27v-5',metal,1.3)}break;
      case 'elemental': path('M-20 28Q-14 17 -8 28Q0 17 8 28Q16 17 22 28',null,mark,2.2);break;
    }
    if(tier>0){line('M-28 -29H'+(-28+tier*10),mark,1.5);line('M'+(28-tier*10)+' 29H28',mark,1.5)}
    c.restore();
  }

  // 主题会改变炮塔侧甲的轮廓和装配结构。颜色继续沿用各炮塔的主题配色。
  function themeArmor(p,skin,tier,type){
    const {c,path,line,disk,paint,metal,dark,bright}=p;
    const count=1+Math.floor(Math.max(0,tier-1)/2);
    function pair(fn){for(const s of [-1,1]){c.save();c.scale(1,s);fn(s);c.restore()}}
    pair(s=>{
      c.save();c.translate(type==='sniper'||type==='pierce'?-17:15,-17);c.rotate(type==='rocket'||type==='howitzer'?.18:-.12);
      switch(skin){
        case 'gold':path('M-7 -4L-5 -13L0 -9L5 -15L9 -4L5 7L-4 8Z','#a9823d','#ffe0a0',1.7);disk(1,-3,2,'#fff0bd',null);break;
        case 'neon':path('M-8 -9H4L10 -3V7H-7L-11 2Z',dark,'#45f4e9',2);line('M-6 -3H0L4 1H8','#ff69cf',2);break;
        case 'crystal':path('M-9 2L-6 -11L1 -16L10 -7L6 8L-2 12Z',paint,'#dffaff',1.8);path('M-5 1L-3 -8L1 -12L3 -2Z','#efffff',null);break;
        case 'shadow':path('M-8 7Q-13 -4 -2 -15Q-5 -3 9 -8L5 7Z','#261b3c','#b795ee',1.5);line('M-5 3L4 -5','#9b79d8',2);break;
        case 'rainbow':for(let i=0;i<3;i++)path('M'+(-8+i*4)+' -8L'+(-5+i*4)+' -12L'+(7+i*2)+' 4L'+(3+i*3)+' 8Z',['#e96378','#d6b446','#52bca7'][i],ink,1);break;
        case 'cyber':path('M-10 -8H7L10 -4V7H-8L-11 3Z','#173b3b','#73e692',1.8);line('M-6 -3H1V3H7M-4 3V6','#9affaa',1.7);disk(1,-3,1.5,'#e0ffae',null);break;
        case 'dragon':path('M-10 7L-7 -9L-2 -6L0 -15L4 -7L9 -10L7 7L2 10Z','#713e38','#e69b5e',1.5);line('M-6 1L2 5L7 0','#ffcf83',2);break;
        case 'phoenix':for(let i=0;i<count;i++){const y=-10+i*5;path('M-8 '+(y+7)+'Q-15 '+y+' -7 '+(y-7)+'L1 '+(y-2)+'L8 '+(y+6)+'L1 '+(y+4)+'Z',['#9a452f','#cd6339','#e89447'][i%3],'#ffd27c',1.2)}break;
        case 'galaxy':c.beginPath();c.ellipse(0,0,10,6,-.42,-.1,Math.PI*1.7);c.strokeStyle='#a88bdf';c.lineWidth=3;c.stroke();path('M-5 -2L0 -10L5 -2L0 3Z','#7856aa','#e4d8ff',1.4);disk(5,-7,1.5,'#f2e8ff',null);break;
        case 'mech':path('M-10 -8H6L11 -3V7H-9L-12 3Z','#596d7e','#b5c8d7',1.8);line('M-6 -5V4M-1 -5V4M4 -4V4','#25364a',2);disk(-7,-6,1.2,'#d7e1e8',null);disk(7,5,1.2,'#d7e1e8',null);break;
        case 'elemental':path('M-8 8Q-15 -1 -4 -13L0 -5L3 -12Q12 -3 7 7L1 11Z','#b85e32','#ffd27c',1.3);path('M-4 7Q-7 0 0 -7Q7 1 3 7Z','#55aead','#c5ffff',1);break;
      }
      c.restore();
    });
    if(tier>=3){
      const marks=Math.min(5,Math.max(1,tier-1));
      for(let i=0;i<marks;i++){
        const x=-12+i*6,y=29+(i%2)*2;
        if(skin==='mech')disk(x,y,1.6,'#d2dee7','#263a4e',.8);
        else if(skin==='crystal')path('M'+x+' '+(y-2)+'L'+(x+2)+' '+y+'L'+x+' '+(y+2)+'L'+(x-2)+' '+y+'Z','#d8f8ff',null);
        else line('M'+(x-1)+' '+y+'L'+x+' '+(y-2)+'L'+(x+2)+' '+y,bright,1.5);
      }
    }
  }

  // 低密度时仍保持小怪轮廓清晰，高密度时只绘制一次缓存图。
  function enemyBadge(p,type){
    const {c,line,disk,path,bright,metal,ink}=p;
    const accent=bright||'#d9f4ff';c.save();c.globalAlpha=.88;
    switch(type){
      case 'normal':disk(0,22,2.2,accent,ink,1);break;
      case 'fast':line('M-12 23L-4 19L4 23L12 19',accent,2.5);break;
      case 'heavy':case 'mech':for(const x of [-7,0,7])line('M'+x+' 19v7',accent,2.2);break;
      case 'shield':case 'shielder':path('M-9 20H9L6 29L0 32L-6 29Z',null,accent,2);break;
      case 'healer':line('M0 19v11M-6 25H6',accent,2.5);break;
      case 'poisoner':disk(0,24,4,accent,ink,1);disk(-1,23,1,metal,null);break;
      case 'ghost':line('M-15 24Q-8 19 0 25T15 24',accent,2);break;
      case 'drone':line('M-14 25H14M-7 20L0 27L7 20',accent,1.8);break;
      case 'bomber':disk(0,24,5,accent,ink,1.3);line('M0 20v8',ink,1.5);break;
      case 'teleporter':case 'phase':c.beginPath();c.arc(0,24,7,.2,2.9);c.strokeStyle=accent;c.lineWidth=2;c.stroke();break;
      case 'adaptive':case 'carapace':path('M-12 24L-6 19L0 25L6 19L12 24',null,accent,2);break;
      case 'phalanx':case 'bulwark':path('M-11 20L0 17L11 20L8 29L0 32L-8 29Z',null,accent,2);break;
      case 'scavenger':case 'vampire':line('M-10 20L0 29L10 20',accent,2.4);break;
      case 'decoy':case 'escort':line('M-12 28L0 20L12 28',accent,2);break;
      case 'besieger':case 'breaker':line('M-12 20H12M-8 25H8M-4 30H4',accent,2);break;
      default:disk(0,24,2,accent,ink,1);
    }
    c.restore();
  }

  // 皮肤改变装甲轮廓，等级配件随炮头旋转。仅生成缓存图时绘制。
  function skinFrame(p,skin) {
    const {c,path,line,disk,paint,metal,dark,color,glow,mirror}=p;
    mirror(()=>{
      switch(skin) {
        case 'gold':
          path('M-30 -13L-33 -34L-23 -25L-15 -35L-10 -24L-19 -20Z',paint);
          disk(-23,-25,3,'#fff5c0');line('M-29 10V22L-20 30H-8','#ffe487',4);break;
        case 'neon':
          line('M-8 -29H-23L-31 -21V20L-22 29H-8',color,6);
          line('M-8 -29H-23L-31 -21V20L-22 29H-8',white,1.7);break;
        case 'crystal':
          path('M-18 -16L-22 -35L-34 -21L-26 -5Z',paint);
          path('M-22 -34L-27 -19L-18 -16Z',white,null);
          path('M-17 21L-28 9L-32 28L-20 33Z',paint);break;
        case 'shadow':
          path('M-17 -18Q-34 -18 -31 -36Q-42 -9 -22 4L-36 27L-14 17Z',dark);
          line('M-31 -19L-24 -9M-28 17L-21 13',color,3);break;
        case 'rainbow':
          ['#fb7185','#facc15','#5eead4','#8b9aff'].forEach((ink,i)=>{
            c.beginPath();c.arc(0,0,30,Math.PI/2+i*.785+.04,Math.PI/2+(i+1)*.785-.04);
            c.strokeStyle=ink;c.lineWidth=6;c.stroke();
          });break;
        case 'cyber':
          path('M-34 -21H-24V21H-34Z',dark);
          for(const y of [-14,0,14]) {line('M-34 '+y+'h10',color,4);disk(-34,y,2,white,null)}
          line('M-21 -29H-7V-23',color,4);break;
        case 'dragon':
          path('M-19 -15Q-36 -18 -35 -35L-26 -22L-18 -34L-10 -20Z',paint);
          path('M-22 -6L-34 4L-28 6L-33 20L-20 27L-26 15Z',paint);
          glow(-21,-21,3);break;
        case 'phoenix':
          for(let j=0;j<3;j++) {
            c.save();c.rotate(-.35*j);
            path('M-18 10Q-39 -3 -35 -28Q-30 -10 -18 -12Z',j===1?metal:paint);
            c.restore();
          }break;
        case 'galaxy':
          c.save();c.rotate(-.53);c.beginPath();c.ellipse(0,0,37,15,0,1.58,4.71);
          c.strokeStyle=color;c.lineWidth=4;c.stroke();glow(-35,3,4);c.restore();glow(-18,-26,2);break;
        case 'mech':
          path('M-34 -23H-24V23H-34Z',metal);
          for(let j=-18;j<22;j+=9)line('M-33 '+j+'h8',ink,4);break;
        case 'elemental':
          for(const sign of [-1,1]) {
            c.save();c.scale(1,sign);path('M-20 -14Q-36 -20 -32 -32Q-11 -33 -20 -14Z',sign>0?paint:'#4ed8c9');
            line('M-29 -29L-20 -17',white,2);c.restore();
          }break;
      }
    });
  }

  // 每种炮头有自己的挂点，皮肤组件跟随炮头一起旋转。
  const mounts = {
    capacitor:[13,16,.15],glaive:[-12,18,Math.PI-.35],hunter:[-12,14,Math.PI], energy:[16,12,0], rapid:[-14,16,Math.PI], ice:[3,16,-.65],
    pierce:[14,12,-.18], laser:[19,11,.3], rocket:[-17,12,Math.PI],
    electro:[16,12,.4], titan:[-7,19,0], sniper:[-17,11,Math.PI],
    'anti-air':[17,15,-.25], howitzer:[10,18,0],
    repair:[0,22,-Math.PI/2], storm:[-18,9,Math.PI], magnetic:[21,8,0],
    prism:[-12,15,-2.3], poison:[-16,12,Math.PI], shockwave:[-18,10,2.8],
    beacon:[0,20,-Math.PI/2], amplifier:[0,20,-Math.PI/2], bastion:[0,20,-Math.PI/2]
  };
  function fittings(p,type,skin) {
    const {c,path,line,disk,paint,metal,dark}=p;
    const [x,y,angle]=mounts[type];
    for(const s of [-1,1]) {
      c.save();c.scale(1,s);c.translate(x,-y);c.rotate(angle);
      c.scale(.79,.79);
      switch(skin) {
        case 'gold':
          path('M-7 4L-9 -6L-3 -3L1 -10L4 -3L11 -5L6 4Z','#ffc442');
          disk(1,0,2,white,null);break;
        case 'neon':
          line('M-8 -6H3L10 0L3 5H-8',ink,7);
          line('M-8 -6H3L10 0L3 5H-8','#43fcff',3);
          line('M-7 0H3','#ff63de',3);break;
        case 'crystal':
          path('M-9 1L-2 -8L14 -2L0 5Z',paint);
          path('M-8 1L-2 -7L13 -2Z',white,null);break;
        case 'shadow':
          path('M-9 3Q-3 -12 14 -7Q4 -6 0 5Z','#281746','#b589ff',2);break;
        case 'rainbow':
          for(let i=0;i<3;i++){line('M-4 -6L1 0L-4 6', ['#ff6089','#ffdd44','#41ffda'][i],3);c.translate(5,0)}
          break;
        case 'cyber':
          path('M-8 -5H6L10 0L6 5H-8Z',dark);
          line('M-6 0H2V-4M5 0H10','#67ff84',2);disk(2,-4,2,white,null);break;
        case 'dragon':
          path('M-9 3L-11 -9L-4 -4L-2 -11L12 0L-2 5Z',paint);
          line('M-3 -1L5 0','#ffda75',3);break;
        case 'phoenix':
          path('M9 3Q-7 6 -13 -10L-2 -4L-4 -10Z','#ff782f');
          line('M-6 -3L5 2','#fff4a1',2);break;
        case 'galaxy':
          disk(0,0,6,'#9562ff');line('M-10 4L10 -4','#e2d9ff',2.5);disk(-1,-2,2,white,null);break;
        case 'mech':
          path('M-10 -5H6L10 -1V5H-10Z',metal);
          line('M-5 -3V3M0 -3V3M5 -2V3',ink,2.5);break;
        case 'elemental':
          path('M-8 1Q-2 -11 12 -4Q3 -3 0 5Z',s===1?'#ff8e37':'#46fbd9');
          line('M-4 1L3 -3',white,2);break;
      }
      c.restore();
    }
  }

  // 各塔的武器结构随十级档位变化，不影响实际弹数、射程或碰撞。
  function equipment(p,type,t) {
    const {c,path,line,disk,metal,dark,paint,color,bright,glow}=p;
    function pair(fn) {
      for(const s of [1,-1]){c.save();c.scale(1,s);fn();c.restore()}
    }
    function radial(n,x,fn) {
      c.save();c.translate(x,0);
      for(let i=0;i<n;i++){fn();c.rotate(2*Math.PI/n)}
      c.restore();
    }
    function rail(d,w,fill=metal) {line(d,ink,w+3);line(d,fill,w)}
    const hot=t===5?'#ffe58c':bright;
    switch(type) {
      case 'beacon':
        radial(3,0,()=>{
          for(let j=0;j<t;j++)line('M-6 '+(-14-3*j)+'l6 -3 6 3',hot,2);
        });
        if(t>=3)disk(0,0,10,null,metal,3);
        break;
      case 'amplifier':
        radial(t+1,0,()=>path('M-4 -21L0 -31L4 -21L0 -17Z',paint,hot,1.6));
        if(t>=4)disk(0,0,15,null,hot,2);
        break;
      case 'bastion':
        radial(t+2,0,()=>path('M-8 -20L-6 -27H6L8 -20Z',metal,hot,2));
        if(t>=3)line('M-12 2V8L0 18L12 8V2',hot,3);
        break;
      case 'hunter':
        pair(()=>{
          rail('M-17 -13L-9 -19H8L'+(14+t*3)+' -9',4,paint);
          for(let i=0;i<t;i++)line('M'+(-11+4*i)+' -15l-2 -5',hot,2.5);
        });
        if(t>=3)disk(-3,0,9,dark,hot,2);
        if(t===5)path('M-10 0L-2 -6L6 0L-2 6Z',paint);
        break;
      case 'energy':
        disk(-3,0,10+t,ink,hot,2);
        radial(t+2,-3,()=>{path('M-6 -14L-4 -23H4L6 -14Z',paint);line('M-2 -19H2',white,2)});
        glow(-3,0,6+t);
        if(t>=3)rail('M14 0H31',8,hot);
        if(t===5)disk(-3,0,5,white,null);
        break;
      case 'rapid':
        pair(()=>{
          rail('M-15 -15H6',5,paint);
          for(let i=0;i<t;i++)line('M'+(-13+i*5)+' -13v-7',hot,3);
          if(t>=2)rail('M10 -12H32',5);
          if(t>=4)rail('M7 -20H26',5,paint);
        });
        if(t>=3)rail('M18 -13V13',4,dark);
        if(t===5)rail('M28 -20V20',4,hot);
        break;
      case 'ice':
        radial(4+t,-3,()=>{
          path('M-5 -12L0 -'+(20+t*2)+'L5 -12Z',paint);
          line('M0 -14V-'+(17+t*2),'#c5ffff',2);
        });
        if(t>=3)disk(-3,0,10,'#70dafa',white);
        radial(6,-3,()=>line('M0 0V-10M-4 -6L0 -9L4 -6',white,2));
        break;
      case 'pierce':
        pair(()=>{
          path('M-17 -9L-23 -'+(16+2*t)+'L'+(6+t*5)+' -9L4 -7Z',paint);
          line('M-15 -14L'+(4+5*t)+' -9',hot,3);
          if(t>=3)path('M-26 -6L-16 -12L-10 -7L-19 -3Z',metal);
          if(t===5)line('M-18 -21L-7 -17',white,3);
        });
        if(t>=2)rail('M-12 0H32',t>=4?5:3,white);
        break;
      case 'laser':
        pair(()=>{
          rail('M-13 -14L4 -19L23 -10',4,paint);
          if(t>=2)disk(4,-19,5,hot);
          if(t>=4)rail('M13 -13L29 -7',4,hot);
        });
        for(let i=0;i<Math.ceil(t/2);i++) {
          c.save();c.translate(13+i*9,0);c.scale(.46,1);
          disk(0,0,10-i,ink,hot,4);c.restore();
        }
        line('M4 0H35',white,t===5?5:3);
        break;
      case 'rocket': {
        const n=t+3, pitch= t<3?9:7;
        const edge=n*pitch/2;
        path('M-23 -'+edge+'H14V'+edge+'H-23Z',dark);
        for(let i=0;i<n;i++){
          c.save();c.translate(0,(i-(n-1)/2)*pitch);c.scale(1,pitch/10);
          path('M-19 -4H15L22 0L15 4H-19Z',metal,ink,1.6);
          path('M12 -5H20L30 0L20 5H12Z',i%2?color:hot,ink,1.6);
          line('M-7 -1H8',white,1.7);c.restore();
        }
        rail('M-12 -'+edge+'V'+edge,6,paint);
        if(t>=3)rail('M-20 -'+(edge-3)+'V'+(edge-3),4,hot);
        break;
      }
      case 'electro':
        pair(()=>{
          rail('M-12 -16L9 -19L28 -9',5,metal);
          for(let i=0;i<t;i++)disk(-12+i*5,-17,3.5,hot,ink,1);
          if(t>=3)disk(27,-10,5,hot);
          if(t===5)line('M8 -21L16 -29L18 -20L29 -23L24 -13',hot,3);
        });
        if(t>=2)pair(()=>line('M27 -10L22 0L30 -2L26 10',white,3));
        break;
      case 'titan':
        pair(()=>{
          path('M-21 -11V-21L-13 -25H7L17 -16L11 -11Z',metal);
          for(let i=0;i<t;i++)line('M'+(-16+5*i)+' -16l3 -5',ink,3);
          if(t>=3)rail('M14 -12H27',5,paint);
        });
        if(t>=2)path('M20 -10L34 -14V14L20 10Z',paint);
        if(t>=4)rail('M28 -11V11',5,hot);
        if(t===5)rail('M-19 -12V12',7,hot);
        break;
      case 'sniper':
        rail('M-21 -8L-28 0L-21 8',5,metal);
        if(t>=2){
          rail('M-17 -13H5',7,dark);
          disk(6,-13,6,'#ff514c');disk(7,-15,2,white,null);
        }
        if(t>=3)pair(()=>rail('M11 -5L22 -17',4,metal));
        if(t>=4)rail('M24 0H35',8,paint);
        if(t===5){line('M14 0H37',hot,3);rail('M-11 13H6',5,hot)}
        break;
      case 'anti-air':
        pair(()=>{
          rail('M-8 -17H9L23 -12',5,paint);
          if(t>=2)rail('M12 -18H30',4);
          if(t>=4)path('M-9 -19Q0 -34 10 -19Z',hot);
        });
        if(t>=3){disk(-3,0,13,ink,hot,3);line('M-3 -16V16M-19 0H13',white,2)}
        if(t===5){disk(-3,0,6,'#ff5544');line('M20 -20V20',hot,4)}
        break;
      case 'howitzer':
        radial(4,-3,()=>{
          path('M-8 -14L-12 -22L-6 -'+(22+t)+'H6L12 -22L8 -14Z',t>=3?metal:paint);
          if(t>=2)line('M-5 -20H5',t>=4?hot:ink,4);
          if(t>=4)disk(0,-24,3,'#ff643d');
        });
        if(t>=3)disk(-3,0,13,null,hot,3);
        if(t===5)radial(4,-3,()=>path('M11 -13L15 -25L23 -16Z',hot));
        break;
      case 'repair':
        for(let i=0;i<(t>=3?2:1);i++){
          c.save();if(i)c.scale(-1,1);
          rail('M-12 14L-24 7L-26 -10',8,metal);
          disk(-24,7,6,paint);disk(-24,7,2.5,white,null);
          if(t>=2)rail('M-32 -19L-26 -10L-17 -18',5,hot);
          if(t>=4){rail('M-17 13L-10 24H0',7,metal);glow(-9,23,4)}
          c.restore();
        }
        if(t===5){path('M-12 -17L-16 -28L-5 -23L0 -31L5 -23L16 -28L12 -17Z',hot);glow(0,-22,3)}
        break;
      case 'storm':
        radial(3+t,-5,()=>{
          path('M-3 -10Q-22 -23 1 -26Q-9 -19 5 -10Z',paint);
          line('M-2 -13Q-10 -20 -3 -23',hot,2);
        });
        if(t>=3)disk(-5,0,11,dark,hot,3);
        glow(-5,0,t>=4?8:5);
        if(t===5)line('M18 -18Q35 0 18 18',white,4);
        break;
      case 'magnetic':
        p.mirror(()=>{
          for(let i=0;i<Math.min(t,4);i++){
            c.save();c.translate(14,8-i*6);
            rail('M-7 0L8 -2',3,hot);c.restore();
          }
          if(t>=3)path('M7 -14V-23H21V-14Z',metal);
          if(t===5){path('M8 -21L3 -29H22L24 -20Z',paint);glow(14,-24,4)}
        });
        if(t>=2)glow(0,-6,6);
        break;
      case 'prism':
        radial(t+2,-3,()=>{
          path('M-7 -16L0 -28L7 -16L0 -13Z',paint);
          path('M-6 -16L0 -26V-14Z',white,null);
        });
        if(t>=3)line('M-12 9L-3 -13L10 9Z',hot,3);
        if(t===5)glow(-2,1,5);
        break;
      case 'poison':
        radial(2+t,-3,()=>{
          disk(0,-19,7,metal);
          disk(0,-19,5,color,ink,1);
          disk(-1,-21,2,white,null);
        });
        if(t>=3)rail('M22 -7V7',5,paint);
        if(t===5)pair(()=>rail('M15 -9L29 -14',4,hot));
        break;
      case 'shockwave':
        for(let i=0;i<t;i++){
          c.save();c.translate(-5,0);c.rotate((i-(t-1)/2)*.58);
          path('M-13 -3L-26 -7V7L-13 3Z',paint);
          line('M-22 -4V4',white,3);c.restore();
        }
        if(t>=2)disk(-5,0,12,null,hot,3);
        if(t>=4)line('M17 -23Q46 0 17 23',hot,4);
        if(t===5)glow(-5,0,10);
        break;
    }
  }

  // 进化炮头按塔种、分支、专精、等级与主题缓存，绘制只发生在首次组合时。
  function evolvedHead(p,type,tier,build){
    const {c,path,line,disk,glow,paint,metal,dark,color,bright}=p;
    const b=build.branch;
    const heavy=b==='siege'||b==='armor'||b==='restore';
    const twin=['cadence','swarm','aura','service'].includes(b);
    function pair(fn){for(const side of [1,-1]){c.save();c.scale(1,side);fn();c.restore()}}
    function rotor(n,fn){c.save();for(let i=0;i<n;i++){fn(i);c.rotate(Math.PI*2/n)}c.restore()}
    function rail(y,end,width){
      c.save();c.translate(0,y);
      path('M-6 -5H'+(end-6)+'L'+end+' 0L'+(end-6)+' 5H-6Z',metal,ink,2);
      line('M5 0H'+(end-4),ink,width);
      line('M9 0H'+(end-6),bright,1.6);
      c.restore();
    }
    function muzzle(y,end,w){
      c.save();c.translate(0,y);c.scale(end/35,w/10);
      path('M-5 -5H25L27 -7H33L36 -4V4L33 7H27L25 5H-5Z',metal,ink,2);
      line('M10 -1H24',steel,3);line('M29 -4V4',paint,3);line('M34 -2V2',ink,3);c.restore();
    }
    function dart(y,length){
      c.save();c.translate(0,y);c.scale(length/33,1);
      path('M-17 -3H18L33 0L18 3H-17L-20 6V-6Z',metal,ink,1.7);
      path('M17 -4H23L34 0L23 4H17Z',b==='ember'?'#ff9052':paint,ink,1.4);
      line('M-12 -1H10',white,1.4);c.restore();
    }
    pair(()=>{
      if(heavy){
        path('M-29 -8L-24 -24L-6 -29L17 -23L25 -10L9 -6Z',dark);
        path('M-23 -18L-9 -24L12 -20L18 -13H-16Z',paint);
        line('M-14 -19L6 -17',metal,3);
      }else if(twin){
        path('M-31 -11L-21 -25H8L23 -18L10 -9Z',metal);
        path('M-28 -12L-19 -21H5L13 -17L2 -12Z',dark);
        for(let i=0;i<4;i++)line('M'+(-18+i*6)+' -18l-2 4',color,2.6);
      }else if(b==='reach'){
        path('M-30 -24L-4 -19L18 -31L12 -17L0 -8H-22Z',paint);
        line('M-23 -20L-5 -14L12 -24',metal,2.5);
        disk(17,-29,3,bright);
      }else{
        path('M-33 -27L-12 -23L20 -13L5 -5L-22 -10Z',paint);
        path('M-29 -22L-5 -16L-17 -13Z',metal,ink,1.5);
      }
      if(tier>=3)path('M-23 -12L-21 -22L-9 -25L0 -19L-13 -11Z',metal,ink,1.8);
    });
    path('M-25 -9L-13 -18H8L20 -8V8L8 18H-13L-25 9Z',dark);
    if(type==='rocket'){
      if(b==='swarm'){
        for(const y of [-12,0,12])dart(y,y===0?37:28);
        path('M-21 -19H-9V19H-21Z',paint);
        for(const y of [-12,0,12])disk(-15,y,2,white,null);
      }else if(b==='ember'){
        pair(()=>{path('M-23 -9V-19L-12 -22H10L16 -15L8 -9Z','#b85337');dart(-13,29)});
        path('M-16 -7H21L37 0L21 7H-16Z',metal);
        path('M4 0L19 -6L32 0L19 6Z','#fc853e');
        line('M10 0H23','#ffe397',2.4);
      }else{
        path('M-21 -11H15L35 0L15 11H-21L-28 16V-16Z',metal);
        path('M9 -11H19L37 0L19 11H9Z',paint);line('M-12 -9V9M-4 -9V9',dark,4);
      }
    }else if(['beacon','amplifier','bastion','repair'].includes(type)){
      disk(0,0,21,dark,ink,3);
      if(b==='aura'||b==='thaw')rotor(6,()=>path('M-6 -16L-4 -30L6 -24L5 -15Z',paint));
      if(b==='armor'||b==='restore')rotor(4,()=>path('M-12 -16L-10 -26H10L12 -16Z',metal));
      if(b==='service')rotor(3,()=>{line('M0 -10V-25',metal,5);disk(0,-25,5,color)});
      disk(0,0,16,paint,ink,2);
      if(type==='beacon'){
        rotor(3,()=>path('M1 -5L-11 -19L-6 -25L9 -13L6 -6Z',metal));
        disk(0,0,7,ink,bright,2);glow(0,0,3);
      }else if(type==='amplifier'){
        rotor(3,()=>path('M0 -23L8 -8L0 -2L-8 -8Z',dark,white,1.6));disk(0,0,4,white);
      }else if(type==='bastion'){
        path('M0 -15L14 -8V4L0 18L-14 4V-8Z',dark,white,2);line('M0 -9V10M-8 -3H8',bright,4);
      }else if(type==='repair'){
        path('M-5 -14H5V-5H14V5H5V14H-5V5H-14V-5H-5Z',white);
      }else{
        path('M-12 8Q-17 -3 -2 -21L1 -6L9 -12Q19 6 5 13Q-3 17 -12 8Z','#ff843b');
        path('M-5 10L0 -4L5 8L1 12Z','#fff3ae',null);
      }
    }else{
      const long=['sniper','hunter','pierce'].includes(type);
      const core=()=>{
        disk(-6,0,14,paint);disk(-6,0,10,dark,ink,1.8);
        glow(-6,0,4.6);
      };
      if(['prism','laser','ice','electro'].includes(type)){
        pair(()=>{path('M-6 -8L6 -19L33 -13L24 -6L9 -9Z',metal);line('M9 -14L26 -12',color,3)});
        if(type==='prism'){
          path('M-19 0L-3 -16L28 0L-3 16Z',paint,ink,3);
          line('M-17 0H26M-3 -14L4 0L-3 14',white,2);
        }else if(type==='laser'){
          line('M-3 0H34',color,6);line('M-3 0H34',white,2);core();
          if(twin)pair(()=>line('M4 -4L30 -7',bright,2));
        }else if(type==='ice'){
          c.save();c.translate(-4,0);rotor(6,()=>path('M0 -20L5 -8L0 -2L-5 -8Z',paint,white,1.5));c.restore();
          path('M10 -5L34 0L10 5Z',bright);
        }else{
          line('M-4 -13L-13 2H-4L-8 13L5 -2H-4L-1 -13',white,3);
          line('M11 -6L18 4L23 -3L31 6',bright,3);
        }
      }else if(['storm','shockwave','magnetic'].includes(type)){
        if(type==='magnetic'){
          path('M29 -19H-7Q-31 0 -7 19H29V8H-3Q-13 0 -3 -8H29Z',paint);
          line('M22 -17V-10M22 10V17',white,6);glow(1,0,4);
        }else{
          core();c.save();c.translate(-6,0);
          if(type==='storm')rotor(4,()=>path('M-2 -6Q-18 -19 1 -22L7 -16Q-4 -17 4 -7Z',paint));
          else rotor(6,()=>line('M0 -11V-16',metal,4));
          c.restore();
          for(const x of (type==='storm'?[16,24]:[13,21,29]))line('M'+x+' -15q11 15 0 30',bright,3.5);
        }
      }else if(type==='poison'){
        muzzle(0,30,12);pair(()=>{disk(-7,-9,10,dark);disk(-7,-9,6,paint,ink,1);disk(-9,-11,2,white,null)});
        path('M18 -5L33 -10V10L18 5Z',paint);
      }else{
        if(long){
          if(type==='pierce'){pair(()=>rail(-7,32,3));path('M-9 -7L37 0L-9 7Z',paint);line('M-2 0H25',white,2)}
          else{
            if(b==='cadence')pair(()=>rail(-5,36,3));
            else if(b==='siege'){muzzle(0,36,14);line('M22 -7V7M28 -8V8',ink,3)}
            else{rail(0,37,4);path('M9 -6L24 -10L36 0L24 -3H13Z',paint)}
            pair(()=>path('M-18 -8L-2 -18L23 -9H1L-8 -4Z',paint));
          }
        }else if(type==='howitzer'){
          path('M-14 -10H25L32 -14H36V14H32L25 10H-14Z',metal);
          line('M12 -9V9M20 -9V9',dark,4);
        }else if(type==='rapid'||type==='anti-air'){
          pair(()=>muzzle(-11,32,7));if(type==='rapid')muzzle(0,37,7);
          if(twin)pair(()=>muzzle(-19,22,5));
        }else if(twin){pair(()=>muzzle(-7,33,type==='titan'?11:8))}
        else muzzle(0,heavy?36:31,type==='titan'?19:13);
        core();
        c.save();c.translate(-6,0);
        switch(type){
          case 'rapid':line('M-6 -5L-1 0L-6 5M1 -5L6 0L1 5',white,2.6);break;
          case 'anti-air': case 'sniper':
            disk(0,0,7,type==='sniper'?'#ca5263':dark,white,1.7);
            line('M-10 0H10M0 -10V10',white,1.6);if(type==='sniper')line('M-8 -14H8',metal,4);break;
          case 'hunter':path('M-10 0L0 -10L10 0L0 10Z',ink,bright,2);disk(0,0,4,white);break;
          case 'titan':path('M-9 -6H3L10 0L3 6H-9L-4 0Z',metal);break;
          case 'howitzer':rotor(3,()=>path('M0 0L-5 -9H5Z',bright,null));disk(0,0,2,white);break;
          case 'pierce':line('M-9 0H8M3 -5L9 0L3 5',white,2.5);break;
        }
        c.restore();
      }
    }
  }

  // 分支独占后舱，专精使用两侧挂架，中央保留武器的原有标志。
  function evolutionKit(p,tier,{branch,mastery},skin,type){
    const {c,path,line,disk,paint,metal,dark,bright}=p;
    const trim=skin==='gold'?'#ffdf94':skin==='shadow'?'#cfb6fa':skin==='dragon'?'#ffd799':
      skin==='galaxy'?'#ded9ff':skin==='mech'?'#c2d1da':skin==='cyber'?'#bcf4b1':rim;
    const max=tier===5;
    function pair(fn){for(const side of [-1,1]){c.save();c.scale(1,side);fn();c.restore()}}
    function conduit(d,col,w=3){line(d,ink,w+3);line(d,col,w)}
    c.save();
    if(tier===2){c.translate(2,0);c.scale(.91,.92)}
    switch(branch){
      case 'cadence':
        // 外露的并联电容和两条独立供能线。
        pair(()=>{
          path('M-35 -5V-16L-29 -20L-17 -16L-14 -5Z',dark);
          path('M-34 -14H-20L-17 -9H-34Z',paint,ink,1.6);
          line('M-32 -12H-23',trim,2.3);
        });
        path('M-38 -5L-34 -8H-21L-17 0L-21 8H-34L-38 5Z',metal);
        line('M-32 -4L-28 0L-32 4M-25 -4L-21 0L-25 4',ink,2.6);
        break;
      case 'siege':
        path('M-37 -14L-32 -19L-17 -16V16L-32 19L-37 14Z',metal);
        path('M-34 -11H-26L-21 -6V6L-26 11H-34Z',dark,ink,2);
        line('M-31 -6V6','#efb879',4);
        pair(()=>path('M-21 -12L-18 -19L-4 -14L-9 -9Z',paint,ink,1.7));
        break;
      case 'stalk':
        pair(()=>{
          path('M-15 -5Q-37 -9 -37 -28L-27 -19L-9 -14Z',paint);
          path('M-36 -26L-26 -16L-16 -13Q-30 -13 -36 -26Z',trim,null);
        });
        path('M-36 0L-24 -9L-13 0L-24 9Z',dark);
        path('M-31 0L-23 -4L-18 0L-23 4Z','#ff987e',null);
        break;
      case 'reach':
        conduit('M-21 0H-35',metal,4);
        path('M-18 -19Q-36 0 -18 19Q-3 0 -18 -19Z',paint);
        line('M-18 -14Q-29 0 -18 14',trim,3);
        disk(-34,0,4,'#a3ebff');
        pair(()=>line('M-30 -8Q-28 -14 -24 -16',trim,2));
        break;
      case 'swarm':
        path('M-33 -16L-23 -21L-19 -13V13L-23 21L-33 16Z',dark);
        for(const y of [-12,0,12]){disk(-26,y,5,metal);disk(-26,y,2.7,'#ffc478',ink,1)}
        break;
      case 'ember':
        path('M-14 -10L-27 -16L-24 -8L-37 -12L-32 -3L-38 0L-32 3L-37 12L-24 8L-27 16L-14 10Z','#b34a30');
        path('M-29 0Q-18 -4 -22 -9Q-10 -3 -15 5L-22 9L-21 4Z','#ffcd77',null);
        break;
      case 'aura':
        disk(-24,0,13,dark);disk(-24,0,9,paint,trim,2);disk(-24,0,5,ink);
        line('M-28 0H-20M-24 -4V4',bright,2.6);
        pair(()=>conduit('M-26 -12L-23 -17H-12',bright,2.5));
        break;
      case 'armor':
        pair(()=>path('M-36 0V-13L-29 -21L-18 -18L-21 -9L-15 0Z',metal));
        path('M-34 -8L-28 -13L-21 -8V8L-28 13L-34 8Z',dark);
        line('M-30 -7L-26 -4V4L-30 7',trim,3);
        break;
      case 'service':
        pair(()=>{
          conduit('M-12 -12L-26 -17L-33 -8',metal,6);
          disk(-26,-17,4,paint);path('M-36 -10L-37 -3L-31 -6L-25 -4L-28 -11Z',trim);
        });
        break;
      case 'restore':
        path('M-35 -13L-28 -18H-19V18H-28L-35 13Z',dark);
        path('M-32 -10H-21V10H-32Z','#66cba9');
        line('M-27 -6V6M-31 0H-23',white,2.8);
        break;
      case 'thaw':
        disk(-25,0,12,'#24435c',metal,3);
        c.translate(-25,0);
        for(let i=0;i<6;i++){line('M0 0V-8M-3 -6L0 -4L3 -6','#a8edff',2);c.rotate(Math.PI/3)}
        break;
    }
    c.restore();
    if(!mastery)return;
    // 专精沿现有侧甲安装，左右同轴，保留中央炮管和后舱的分支轮廓。
    const effect=frontier.masteryById[mastery]?.effect;
    pair(()=>{
      if(!max){c.translate(0,2);c.scale(.91,.94)}
      switch(effect||mastery){
        case 'tempo':
          path('M-14 -18L-9 -30H9L18 -20L10 -16Z',dark);
          for(let i=0;i<(max?4:3);i++){
            c.save();c.translate(-10+6*i,0);
            path('M0 -19L2 -31H6L4 -19Z',metal,ink,1.5);
            line('M2 -26L3 -29',bright,2);c.restore();
          }
          break;
        case 'control':
          path('M-12 -18L-7 -26H18L23 -19L11 -16Z',metal);
          disk(1,-23,max?9:7,dark);disk(1,-23,4,paint,trim,1.5);
          line('M12 -22H17',ink,3);
          break;
        case 'heavy':
          path('M-15 -20L-9 -31H12L22 -22L16 -16H-5Z',metal);
          path('M-9 -20L-5 -27H10L16 -21Z',dark,ink,1.7);
          if(max)path('M-7 -30L-3 -35H8L13 -30Z',paint,ink,1.8);
          for(const x of [-3,8])disk(x,-23,1.5,trim,null);
          break;
        case 'damage':
          // 沿炮管向前延伸的增压套筒。
          path('M-8 -18L-4 -27H17L24 -22L18 -16H-5Z',dark);
          path('M-4 -25H15L19 -21H-6Z',paint,ink,1.4);
          for(const x of max?[-3,4,12]:[0,12])line(`M${x} -26l-2 7`,metal,3);
          line('M18 -24L21 -22L18 -19',trim,1.6);
          break;
        case 'execute':
          // 前置光学镜组，镜片嵌在装甲内。
          path('M-10 -18L-3 -26H13L19 -18Z',metal);
          line('M-3 -21H8',ink,3);
          disk(13,-21,max?8:6,dark);disk(13,-21,4.5,paint,ink,1.6);
          disk(14,-23,1.5,white,null);
          break;
        case 'opening':
          if(effect){
            path('M-12 -19L-3 -28L29 -20L9 -17Z',paint);
            path('M-5 -24L-1 -27L24 -21Z',trim,null);
            if(max)path('M-9 -24L-3 -33L15 -27L-1 -28Z',metal,ink,1.7);
            break;
          }
          // 旧存档的先发制人保留原有刀翼。
          path('M-14 -20L-4 -29L34 -23L15 -17L2 -18Z','#d69344');
          path('M-5 -26L31 -23L9 -21Z','#ffe2a0',null);
          line('M-5 -21L2 -24',ink,2);
          if(max)path('M-12 -25L-7 -35L20 -29L-1 -28Z',metal,ink,2);
          break;
        case 'range':
          conduit('M-8 -18L3 -26H21',metal,3);
          if(max)conduit('M3 -26L8 -31H16',trim,2);
          path('M-10 -17L-5 -26L4 -27L10 -18Z',paint);
          disk(0,-22,2.5,dark,trim,1.3);
          break;
        case 'aura':
          path('M-12 -18Q0 -38 16 -17Q1 -12 -12 -18Z',dark);
          line('M-7 -20Q1 -29 10 -19',bright,2.8);
          if(max)line('M-10 -26Q0 -37 13 -25',metal,3);
          break;
        case 'durability':
          path('M-17 -18L-12 -28L2 -33L17 -27L21 -18L4 -15Z',metal);
          path('M-11 -22L2 -28L15 -22L3 -19Z',paint,ink,1.6);
          if(max)line('M-8 -29L2 -33L12 -29',trim,2.5);
          break;
        case 'repair':
          conduit('M-11 -18V-25H12L16 -18',metal,4);
          path('M-6 -29H9V-19H-6Z',dark);
          line('M-2 -24H5','#77d7b6',3);
          if(max)for(const x of [-8,11])disk(x,-24,3,metal,ink,1.5);
          break;
        case 'link':
          // 闭合的双节点导轨，与先发制人的向前刀翼区分。
          path('M-17 -19L-11 -31H10L20 -23L14 -17L6 -21H-6L-10 -16Z',dark);
          conduit('M-11 -22L-7 -27H7L14 -22','#78dcca',3);
          for(const x of [-12,14]){disk(x,-22,5,metal);disk(x,-22,2.7,'#8bf7dc',ink,1)}
          if(max)path('M-6 -29L0 -36L6 -29L0 -25Z','#91e5d1');
          break;
        case 'relay':
          conduit('M-13 -16L-4 -26H8',metal,5);
          path('M-6 -34Q13 -36 19 -18Q-2 -16 -6 -34Z',paint);
          line('M-2 -31L14 -21',trim,2.5);
          disk(13,-32,4,'#96ece4');
          if(max)line('M18 -33Q23 -31 23 -26',trim,2.6);
          break;
        case 'reinforced':
          path('M-21 -20L-13 -32H14L24 -24L18 -16L5 -20H-8L-14 -16Z',metal);
          path('M-11 -29H12L17 -24H-14Z',dark,ink,1.5);
          for(const x of [-8,0,8])disk(x,-26,1.7,trim,null);
          if(max)path('M-11 -31L-7 -37H9L13 -31Z',paint,ink,2);
          break;
        case 'medic':
          path('M-17 -23L-5 -30H13L23 -22L13 -16H-4Z',dark);
          line('M-10 -23H-4L0 -30L4 -17L8 -23H15','#91f2cd',3);
          if(max)path('M-7 -30L0 -37L11 -31Z',metal);
          break;
        case 'reserve':
          path('M-17 -20V-28L-11 -33H13L20 -27V-20L13 -16H-11Z',metal);
          path('M-11 -30H12V-20H-11Z',dark,ink,1.5);
          for(const x of [-7,0,7])line('M'+x+' -27v4','#80e6ad',4);
          if(max)line('M-6 -35H8',trim,3);
          break;
      }
    });
  }

  function champion(p,form,echo){
    const {c,path,line,disk,mirror,paint,dark,metal,bright}=p;
    switch(form){
      case '终焉之眼':
        mirror(()=>{path('M-4 -28L-24 -35L-19 -17L-38 -8L-26 6L-32 25L-12 19L-2 34L-2 9Z','#493d6e');path('M-32 -7L-19 -12L-13 1L-24 8Z','#a38ace');line('M-18 -25L-10 -16M-23 16L-12 12','#dbbeff',2)});
        disk(0,0,21,'#29214a');path('M-22 0Q0 -27 22 0Q0 27 -22 0Z','#d9c7f4');disk(0,0,11,'#9462b9');path('M0 -11L5 0L0 11L-5 0Z',ink);disk(4,-4,3,white,null);break;
      case '虚空巨鲸':
        path('M-13 0Q-24 -2 -24 -17Q-34 -14 -35 -30Q-25 -30 -20 -24Q-14 -35 -4 -33Q-5 -23 -16 -17Q-10 -10 3 -16Q28 -23 34 1Q37 20 12 24Q-16 26 -24 7Z',paint);
        path('M-21 5Q5 16 33 4Q30 25 7 23Q-13 22 -21 5Z',metal);
        for(let i=0;i<4;i++)line(`M${4+i*6} 11l-3 9`,steel,1.6);
        path('M-4 3Q-27 5 -29 24Q-11 23 2 10',dark);disk(19,0,4,white);disk(20,0,2,ink,null);line('M-5 -11Q9 -20 23 -10',bright,2);break;
      case '机械母舰':
        mirror(()=>{path('M-7 -21L-21 -13L-34 18L-28 25H-9Z',dark);path('M-14 -16L-24 -23L-29 10L-17 15Z',metal);line('M-20 -11L-23 5',ink,6);line('M-20 -11L-23 5',bright,2);line('M-25 23V29',bright,5)});
        path('M0 -36L13 -15L10 26L0 33L-10 26L-13 -15Z',paint);path('M0 -24L7 -11L5 16H-5L-7 -11Z',dark);line('M0 -10V10M-5 -1L0 -6L5 -1',white,2);line('M-5 23H5',ink,5);break;
      case '虫母':
        mirror(()=>{for(let i=0;i<3;i++){c.save();c.translate(-12,-15+i*14);c.rotate(.42-i*.44);path('M0 -4L-15 -10L-23 9L-13 -2L0 5Z',paint);c.restore()}});
        path('M0 -30C-32 -30 -26 14 0 23C26 14 32 -30 0 -30Z',dark);
        for(const [x,y] of [[0,-19],[-10,-9],[10,-9],[0,0]])disk(x,y,6,paint,ink,2);
        path('M-15 9L0 5L15 9L10 25L0 31L-10 25Z',paint);mirror(()=>{disk(-7,15,3,white);path('M-9 20Q-22 28 -5 34L-11 28Z',metal)});break;
      case '深渊双子':
        if(echo)c.scale(-1,1);
        path('M10 -33C-31 -26 -23 16 12 18L-1 34Q-38 20 -31 -12Q-23 -32 10 -33Z',echo?'#80c9df':paint);
        path('M12 -27L31 -11L27 12L13 25L18 7L5 0Z',dark);disk(1,-3,16,ink,echo?'#97dfec':bright,3);path('M-11 -3Q0 -17 13 -3Q0 11 -11 -3Z',white);disk(1,-3,5,echo?'#468ec8':'#b54d86');disk(-21,15,4,metal);break;
      case '熔岩泰坦':
        mirror(()=>{path('M-6 -10L-19 -30L-33 -13L-30 0L-35 19L-22 28L-12 17Z',dark);path('M-31 2L-18 -3L-15 19L-27 23L-34 16Z',steel);line('M-18 -22L-24 -10L-18 -6M-30 8L-25 13L-27 20',bright,3)});
        path('M-16 -13L0 -20L16 -13L12 20L0 31L-12 20Z',dark);path('M0 -4L9 7L0 23L-9 7Z',paint);line('M0 4V13','#ffdf8c',4);path('M-12 -27L0 -33L12 -27L8 -11H-8Z',steel);line('M-6 -21L0 -18L6 -21',bright,3);break;
      case '铁壁':
        path('M-31 -27H-18V-17H-7V-29H7V-17H18V-27H31V7Q23 26 0 35Q-23 26 -31 7Z',metal);
        path('M-23 -9H23V6Q17 20 0 27Q-17 20 -23 6Z',dark);line('M-15 -1H15M0 0V18',bright,5);mirror(()=>disk(-26,-15,2,ink,null));break;
      case '时隙':
        disk(0,0,29,dark,bright,3);mirror(()=>{line('M-32 -12L-26 -24L-15 -29M-30 14L-20 28',metal,3);disk(-27,0,3,white)});
        path('M-17 -21H17Q17 -7 4 0Q17 7 17 21H-17Q-17 7 -4 0Q-17 -7 -17 -21Z',paint);path('M-11 -12H11L0 0L12 16H-12L0 0Z',white,null);line('M-19 -22H19M-19 22H19',metal,5);break;
      case '棱甲':
        mirror(()=>{path('M-7 -17L-24 -27L-35 -4L-18 22L-6 14Z',dark);path('M-23 -22L-31 -4L-16 8Z',paint);line('M-23 -22L-15 -8L-31 -4',white,1.5)});
        path('M0 -35L19 -5L0 35L-19 -5Z',paint);path('M0 -35V35L-19 -5Z',metal);path('M-19 -5L0 4L19 -5L0 35Z',dark);line('M-14 -6L0 0L14 -6',white,3);break;
      case '静默':
        path('M0 -32Q19 -28 22 4L31 24L0 30L-31 24L-22 4Q-19 -28 0 -32Z',paint);path('M0 -21Q17 -11 15 10L0 22L-15 10Q-17 -11 0 -21Z',ink);mirror(()=>{line('M-26 9L-30 -15',metal,4);disk(-30,-18,5,bright);line('M-10 -4L-4 -1',white,2)});line('M-6 9H6',bright,3);line('M-3 6V12M3 6V12',bright,2);break;
      case '熔心':
        mirror(()=>path('M0 33Q-37 17 -31 -17L-17 -5L-13 -30L0 -12Z',dark));path('M0 28C-28 5 -6 -2 2 -34Q9 -19 7 -8L20 -21Q29 7 0 28Z',paint);disk(0,5,13,'#942838');path('M0 -6L8 5L0 16L-8 5Z','#ffdf8c');break;
      default:enemy(p,'boss');
    }
  }

  function chassis({c,path,disk,line,dark,color}) {
    path('M-20 -28H20L29 -19V21L21 30H-21L-29 21V-19Z', '#101b2d');
    path('M-19 -28H19L28 -19V17L19 26H-19L-28 17V-19Z', dark, '#6a829c',1.6);
    disk(0,-1,24,'#19283b','#0b1523',3);
    disk(0,-1,21,'#0e1928','#4a6279',1.7);
    for(let i=0;i<4;i++) {
      line('M-25 -15L-25 -19L-19 -25H-15',color,3);
      disk(-19,-19,1.7,rim,null);
      c.rotate(Math.PI/2);
    }
  }

  // 两门新炮保留各自的剪影。主题决定蓄电芯、刃型和侧挂，进化套件叠在后座。
  function specialHead(p,type,tier,skin,build){
    const {c,path,line,disk,metal,dark,bright,paint}=p;
    const crystal=['crystal','rainbow','gold'].includes(skin),wild=['phoenix','dragon','elemental'].includes(skin);
    const tech=['cyber','mech','neon'].includes(skin),heavy=build?.branch==='siege';
    function pair(fn){for(const side of [1,-1]){c.save();c.scale(1,side);fn();c.restore()}}
    if(type==='capacitor'){
      // 双轨、独立电容环、随等级延伸的导电线圈。
      pair(()=>{
        path(heavy?'M-14 -14L23 -17L36 -10V-3H-14Z':'M-14 -12L23 -11L33 -7V-3H-14Z',metal);
        line('M-6 -7H26',ink,4);line('M-3 -7H24',bright,1.6);
        if(tier>=1)path('M7 -9L11 -15H19L23 -10L18 -7H9Z',metal,ink,1.5);
        if(tier>=2)path('M-20 -9L-22 -18H1L9 -11L-3 -7Z',paint);
        if(tier>=4)path('M20 -11L26 -17L36 -13L32 -5L26 -6Z',dark,bright,1.6);
      });
      for(let i=0;i<1+tier;i++)line('M'+(6+3.7*i)+' -9v18',i%2?metal:bright,2.1);
      disk(-7,0,15+tier*.75,dark);disk(-7,0,11+tier*.55,ink,paint,3);
      if(crystal)path('M-19 0L-7 -12L5 0L-7 12Z',paint,metal,2);
      else if(wild)path('M-14 7Q-21 -2 -7 -13L-8 -4L2 -7Q4 8 -7 11Z',paint);
      else if(tech)path('M-17 -6L-7 -12L3 -6V6L-7 12L-17 6Z',paint);
      else disk(-7,0,8,paint);
      path('M-5 -10L-14 1H-8L-10 10L0 -2H-6Z',white,ink,1.2);
      if(tier>=3)pair(()=>line('M-19 -11L-11 -17H-2',metal,3));
      if(tier===5)path('M25 0L30 -5L36 0L30 5Z','#ffe1a2');
    }else{
      path('M-24 -10L-10 -17L27 -7L34 0L27 7L-10 17L-24 10Z',dark);
      pair(()=>{line('M7 -4L25 -5L31 0',metal,3);if(tier>=2)path('M-21 -5L-28 -19L-6 -12Z',paint)});
      const count=2+Math.min(3,Math.ceil(tier/2))+(build?.branch==='cadence'?1:0);
      c.save();c.rotate(-.42);
      for(let i=0;i<count;i++){
        c.save();c.scale(heavy?1.12:1,.84+tier*.043);
        path(crystal?'M-7 -4L-14 -24L7 -32L18 -29L-2 -19L9 -4Z':wild?'M-8 -5Q-22 -32 19 -32L5 -24L14 -24L0 -17L9 -4Z':tech?'M-8 -5L-11 -23L3 -31L21 -28L7 -23L0 -13L9 -4Z':'M-8 -4Q-21 -35 21 -30Q-1 -24 9 -5Z',metal);
        line('M-4 -9Q-9 -24 8 -27',paint,4);
        if(tier>=3)line('M1 -15L8 -21',bright,2.3);
        if(tier===5)path('M4 -28L21 -30L11 -25Z','#ffda8e',null);
        c.restore();c.rotate(Math.PI*2/count);
      }
      c.restore();disk(0,0,10+tier*.65,dark,ink,2);disk(0,0,7,paint);
      if(tier>=4)disk(0,0,10,null,metal,2);
      path('M-4 -5L6 0L-4 5Z',white,null);
    }
  }

  function turret(p,type,tier) {
    const {c,path,line,disk,glow,paint,metal,dark,color,bright}=p;
    function barrel(y,end,width) {
      c.save(); c.translate(0,y); c.scale((end-4)/30,width/12);
      c.translate(4,0);
      path('M0 -5H30V5H0Z',metal);
      line('M8 -2H26',white,1.6);
      path('M21 -7H29L31 -5V5L29 7H21Z',dark,ink,2);
      line('M25 -4V4',bright,2.7);
      c.restore();
    }
    function fins(d) {
      path(d,paint);
      c.save(); c.scale(1,-1); path(d,paint); c.restore();
    }
    function hull() {
      path('M-20 -10L-12 -18H6L16 -10V10L6 18H-12L-20 10Z',paint);
      line('M-17 -10L-11 -15H5',bright,2);
      path('M-18 -6L-7 -12H5L11 -6V6L4 12H-7L-18 6Z',dark);
    }
    switch(type) {
      case 'repair':
        disk(0,0,20,paint);
        path('M-6 -15H6V-6H15V6H6V15H-6V6H-15V-6H-6Z',white,'#095e4c',2);
        break;
      case 'beacon':
        disk(0,0,20,dark,bright,2);
        for(let i=0;i<3;i++){c.save();c.rotate(i*2*Math.PI/3);path('M-4 -5L0 -27L4 -5Z',paint);c.restore()}
        disk(0,0,7,white,bright,2);
        break;
      case 'amplifier':
        disk(0,0,20,dark,bright,2);
        path('M-16 12L0 -22L16 12Z',paint,bright,2);
        path('M-7 7L0 -10L7 7Z',white,null);
        break;
      case 'bastion':
        disk(0,0,20,dark,bright,2);
        path('M-16 -10L0 -20L16 -10V6L0 20L-16 6Z',paint,bright,2);
        line('M0 -12V12M-10 0H10',white,3);
        break;
      case 'magnetic':
        disk(0,0,18,dark);
        path('M-20 -14H-8V4Q0 16 8 4V-14H20V4C20 29 -20 29 -20 4Z',paint);
        line('M-14 -16V-9M14 -16V-9',white,10); glow(0,-5,4);
        break;
      case 'hunter':
        barrel(0,34,8);
        fins('M-20 -6L-12 -17L5 -18L25 -8L4 -11L-4 -3Z');
        path('M-25 0L-9 -12H7L16 0L7 12H-9Z',dark);
        disk(-4,0,8,paint);line('M-4 -5V5M-9 0H1',ink,2.5);
        break;
      case 'rapid':
      case 'anti-air':
        barrel(-10,31,8); barrel(10,31,8);
        if(type==='rapid') barrel(0,36,8);
        hull();
        if(type==='rapid') line('M-9 -5L-3 0L-9 5M0 -5L6 0L0 5',bright,3.4);
        else { disk(-3,0,8,ink,bright,2); line('M-3 -11V11M-14 0H8',white); }
        break;
      case 'rocket':
        path('M-20 -17H17L25 -9V9L17 17H-20Z',dark);
        for(const y of [-10,0,10]) {
          c.save(); c.translate(0,y);
          path('M-15 -5H18L28 0L18 5H-15Z',metal,ink,2);
          path('M15 -5H21L31 0L21 5H15Z',color,ink,1.5);
          line('M-12 -1H9',white); c.restore();
        }
        path('M-11 -19H-1V19H-11Z',paint);
        break;
      case 'titan':
      case 'howitzer':
        barrel(0,35,19);
        fins('M-20 -9V-18L-13 -22H10L18 -16V-9Z');
        hull();
        if(type==='howitzer') {
          disk(-3,0,11,ink,bright);
          c.translate(-3,0);
          for(let i=0;i<3;i++){path('M0 0L-5 -8H5Z',color,null); c.rotate(2*Math.PI/3);}
          disk(0,0,2,white);
        } else line('M-10 -5H2L7 0L2 5H-10',bright,4);
        break;
      case 'sniper':
        barrel(0,27+2*tier,8); hull();
        path('M-22 -6H8L16 0L8 6H-22Z',metal);
        line('M-15 0H9',ink,4); line('M-10 0H9','#ff685d',2);
        disk(-7,-10,5,'#ff584f'); disk(-8,-11,2,white,null);
        break;
      case 'pierce':
        barrel(0,30,8);
        fins('M-18 -8L-11 -20L23 -8L9 -4H-12Z');
        path('M-19 0L-6 -9L36 0L-6 9Z',paint);
        line('M-8 0H24',white,3);
        break;
      case 'ice':
      case 'prism':
      case 'laser':
        fins('M-9 -10L2 -17L30 -9L13 -5Z');
        disk(-3,0,17,dark);
        path('M-17 0L-4 -14L29 0L-4 14Z',paint);
        path('M-17 0L-4 -14L29 0L-3 -5Z',bright,null);
        path('M-4 14L-3 -5L29 0Z',color,null);
        if(type==='ice') {
          c.translate(-3,0);
          for(let i=0;i<3;i++){line('M0 -12V12',white,3);c.rotate(Math.PI/3);}
        } else if(type==='prism') line('M-9 8L-3 -9L6 8Z',white,2.8);
        else {disk(-3,0,10,ink,bright); glow(-3,0,6);line('M4 0H32',white,3);}
        break;
      case 'electro':
        fins('M-14 -8V-16H10L31 -5H16Z'); hull();
        path('M1 -12L-10 2H-3L-6 12L7 -2H0Z',white,color,1);
        line('M17 -7L22 2L26 -3L30 6',white,2);
        break;
      case 'poison':
        barrel(0,31,12);
        fins('M-19 -8V-15L-14 -20H5L12 -15V-8Z');
        disk(-3,0,14,dark);
        glow(-6,3,5); glow(2,-4,4); disk(-8,-6,2,bright,null);
        break;
      case 'shockwave':
      case 'storm':
        disk(-5,0,16,dark);
        glow(-5,0,7);
        if(type==='storm') {
          c.translate(-5,0);
          for(let i=0;i<3;i++){path('M-3 -6Q-23 -17 0 -21Q-10 -16 5 -8Z',bright,null); c.rotate(2*Math.PI/3);}
          c.translate(5,0);
        }
        line('M12 -13Q22 0 12 13M21 -17Q34 0 21 17',color,5);
        line('M12 -13Q22 0 12 13',white);
        break;
      default:
        barrel(0,33,13); hull(); glow(-3,0,7);
    }
  }

  // 正面轮廓保持直立；头饰、护目镜和外甲用于区分同色的兵种。
  function enemy(p,type) {
    const {c,path,line,disk,glow,mirror,paint,dark,metal,color,bright}=p;
    function crest(d) { path(d,paint); }
    function plus() { line('M0 -25V-11M-7 -18H7',white,5); }
    function eyes(tint) {
      mirror(()=>path('M-13 -2L-3 1L-4 6L-11 5Z',tint,null));
    }
    function wing() { path('M-12 1L-34 -15L-29 6L-18 14Z',paint); }
    if(type==='phalanx'){
      mirror(()=>{path('M-9 -12L-29 -22L-31 11L-16 24L-7 9Z',metal);line('M-24 -10V9',bright,3)});
      crest('M0 -29L18 -18V9L0 30L-18 9V-18Z');line('M-12 -6L0 1L12 -6M0 1V19',ink,5);return;
    }
    if(type==='adaptive'){
      for(let i=0;i<6;i++){path('M-10 -12L0 -31L12 -12L0 -4Z',paint);line('M0 -23L6 -13',metal,2);c.rotate(Math.PI/3)}
      disk(0,0,16,dark);path('M-12 0Q0 -15 12 0Q0 15 -12 0Z',white);disk(0,0,5,paint);return;
    }
    if(type==='scavenger'){
      mirror(()=>path('M-9 -12L-26 -28L-28 6L-16 21L0 30L-8 5Z',paint));
      disk(0,2,20,ink,metal,3);for(let i=0;i<9;i++){path('M-5 -17L0 -7L5 -17Z',white,null);c.rotate(Math.PI*2/9)}disk(0,2,5,paint);return;
    }
    if(type==='decoy'){
      mirror(()=>{path('M-5 3L-31 -18L-23 13L-5 19Z',dark);line('M-23 -5L-17 7',bright,4);disk(-26,15,5,metal)});
      crest('M0 -30L12 5L0 23L-12 5Z');disk(0,-2,6,white);return;
    }
    if(type==='besieger'){
      mirror(()=>{path('M-6 -17L-23 -24L-33 -4L-28 24H-12Z',dark);path('M-26 -7L-20 -18L-14 -7V12H-26Z',paint);line('M-24 5H-16',white,3)});
      path('M-14 -12L0 -28L14 -12V15L0 27L-14 15Z',metal);line('M-8 2L0 6L8 2',ink,5);disk(0,-12,6,paint);return;
    }
    if(type==='drone') {
      mirror(()=>{
        path('M-8 -8L-22 -19L-25 -2L-16 18L-7 11Z',metal);
        disk(-23,-5,11,dark,color,3); disk(-23,-5,6,ink); glow(-23,-5,3);
      });
      crest('M-14 -7L0 -19L14 -7L11 9L0 23L-11 9Z');
      disk(0,1,10,ink);glow(0,1,6);
      return;
    }
    if(type==='ghost') {
      path('M-22 25V-5C-22 -35 22 -35 22 -5V25L11 17L0 26L-11 17Z',paint,bright,2);
      path('M-15 1Q-15 -18 0 -18Q15 -18 15 1L0 14Z',ink);
      eyes('#cffffe'); return;
    }
    if(type==='bomber') {
      line('M0 -13Q-4 -26 12 -27',rim,5);glow(13,-26,5);
      disk(0,3,23,dark,ink,3);
      path('M0 -16L20 17H-20Z',color,bright,2);
      line('M0 -5V4M0 10V11',white,4);
      return;
    }
    if(type==='splitter') {
      mirror(()=>{
        path('M-4 -17Q-28 -17 -27 4Q-26 24 -6 21L0 12L-6 2L0 -8Z',paint);
        disk(-14,1,7,ink);disk(-14,0,3,white,null);
      });
      return;
    }
    const massive = ['heavy','mech','carapace','berserker','boss'].includes(type);
    if(massive) c.scale(1.08,1.08);
    if(type==='vampire' || type==='boss') mirror(wing);
    if(type==='teleporter'||type==='summoner') {
      disk(0,0,28,null,color,3);
      mirror(()=>path('M-29 -12L-22 0L-29 12L-36 0Z',bright));
    }
    // 分离的肩甲和深色面罩。
    mirror(()=>{
      if(massive) path('M-17 -10L-27 -6L-29 14L-20 19L-12 11Z',metal);
      else path('M-11 7L-22 11L-25 22L-6 25Z',paint);
    });
    path('M-19 -8L-18 10L-10 23L0 26L10 23L18 10L19 -8Z',dark);
    if(['assassin','reaper','ice-mage','summoner'].includes(type)) {
      crest('M-23 13L-19 -12L0 -30L19 -12L23 13L0 22Z');
      path('M-16 7L-13 -3L0 -14L13 -3L16 7L0 20Z',ink);
      line('M-18 -10L0 -26L12 -14',bright,2.5);
    } else {
      crest('M-21 4L-22 -10L-14 -21L-6 -24H7L17 -20L22 -9L21 6L11 13H-11Z');
      line('M-18 -11L-12 -19L-4 -21H6',bright,3);
      path('M-17 -5L-11 -8H11L17 -5L15 7L6 11H-6L-15 7Z',ink);
      line('M-7 18H7',color,3);
    }
    if(type==='mech'||type==='teleporter'||type==='summoner') {
      disk(0,0,10,ink,rim);glow(0,0,6);
    } else if(type==='normal'||type==='heavy'||type==='healer') {
      line('M-12 1H12',type==='heavy'?'#ffb854':'#98fbff',5);
      line('M-10 0H-4',white,2);
    } else eyes(type==='boss'||type==='reaper'?'#ff535a':white);
    switch(type) {
      case 'burrow':mirror(()=>path('M-4 -12L-22 -26L-17 4L-9 9Z',metal));break;
      case 'mirror':mirror(()=>path('M-13 -18L-29 0L-13 18L-19 0Z',bright));break;
      case 'escort':mirror(()=>{path('M-4 -16L-30 -21L-18 15L-7 23Z',metal);line('M-22 -11L-13 10',bright,4)});break;
      case 'parasite':mirror(()=>line('M-8 -9Q-31 -22 -19 -27M-12 9Q-25 5 -22 24',bright,4));break;
      case 'jammer':mirror(()=>line('M-14 -26Q-30 -14 -16 -4M-19 -30Q-39 -14 -21 0',bright,3));break;
      case 'priest':path('M-18 -10L-23 -23L-8 -17L0 -30L8 -17L23 -23L18 -10Z',bright);break;
      case 'truck':mirror(()=>{path('M-12 -19H-24V19H-12Z',metal);for(let i=-12;i<=12;i+=8)line('M-22 '+i+'h9',ink,4)});break;
      case 'walker':line('M-9 -22H9L-9 -7H9Z',white,3);break;
      case 'bulwark':
        mirror(()=>path('M-3 -23L-22 -17L-27 8L-14 22L-9 12L-14 1Z',metal));
        line('M0 -21V-10',bright,5);break;
      case 'mender':
        mirror(()=>crest('M-3 -15Q-24 -11 -24 -30Q-5 -30 -3 -15Z'));
        line('M-7 15H7M0 8V22',white,4);break;
      case 'phase':
        mirror(()=>line('M-10 -26Q-42 0 -10 23',bright,4));glow(0,-15,5);break;
      case 'absorber':
        mirror(()=>{disk(-21,4,8,dark,bright);glow(-21,4,4)});
        path('M0 -26L8 -15L0 -8L-8 -15Z',bright);break;
      case 'breaker':
        mirror(()=>crest('M-18 -7L-28 -28L-7 -16Z'));
        line('M-9 11L0 20L9 11',white,4);break;
      case 'heavy': case 'mech':
        path('M-14 11L-8 6H8L14 11L8 23H-8Z',metal);
        line('M-5 12V18M0 12V18M5 12V18',ink,2.6);
        line('M-6 -16H6',ink,4); break;
      case 'fast': case 'sprinter':
        mirror(()=>crest('M-12 -12L-31 -24L-24 -7L-17 -1Z'));
        line('M-7 -19L0 -13L7 -19',white,3);
        if(type==='sprinter')line('M-7 12L0 17L7 12',white,3);
        break;
      case 'healer': plus();break;
      case 'thief':
        path('M-16 7L0 12L16 7L9 23H-9Z','#6e3516');
        path('M0 -26L6 -19L0 -12L-6 -19Z',white,null);break;
      case 'shield': case 'shielder':
        if(type==='shielder')disk(0,0,30,null,'#84dcff',3);
        path('M-15 9L0 5L15 9L12 21L0 30L-12 21Z',paint,white,2.5);
        line('M0 10V23',white,3);break;
      case 'charger':
        path('M-7 -12L0 -34L7 -12L0 -4Z',metal);break;
      case 'assassin':
        line('M-14 11L0 16L14 11',bright,4);break;
      case 'reaper':
        path('M-11 7L0 11L11 7L8 20H-8Z',white);
        line('M-3 16V21M3 16V21',ink,2); break;
      case 'ice-mage':
        c.translate(0,-18);
        for(let i=0;i<3;i++){line('M-10 0H10',white,3);c.rotate(Math.PI/3);}
        break;
      case 'poisoner':
        mirror(()=>disk(-13,12,7,dark,bright,2));
        path('M-6 5H6L9 15L0 22L-9 15Z',ink);
        line('M-3 11H3M-2 16H2',bright);break;
      case 'summoner':
        mirror(()=>crest('M-8 -17L-21 -29L-18 -9Z'));break;
      case 'vampire':
        mirror(()=>path('M-12 10L-5 11L-7 21Z',white,null));break;
      case 'carapace':
        path('M0 -28L10 -19L0 -8L-10 -19Z',paint); break;
      case 'berserker': case 'boss':
        mirror(()=>path('M-10 -10Q-30 -9 -30 -31L-10 -19Z','#ffcc76',ink,2));
        if(type==='boss') {
          path('M-15 -28L-7 -22L0 -34L7 -22L15 -28L11 -13L0 -9L-11 -13Z','#ffb739');
          path('M0 -24L5 -18L0 -12L-5 -18Z','#c81f40',null);
          mirror(()=>path('M-12 9L-5 10L-8 21Z',white,null));
        }
        break;
    }
  }

  function stamp(c,kind,type,x,y,size,tier=0,skin=gameData.towerSkins.currentSkin,build=null) {
    const side = size * 1.25;
    c.drawImage(sprite(kind,type,tier,skin,build,size>128), x-side/2,y-side/2,side,side);
  }

  function drawTower(c,type,x,y,size,angle,recoil=0,level=1,skin=gameData.towerSkins.currentSkin,build=null) {
    stamp(c,'base',type,x,y,size,0,skin);
    if(level>1){
      c.save();c.beginPath();
      c.arc(x,y,size*.422,.13*Math.PI,(.13+.72*(level===50?1:(level%10)/10))*Math.PI);
      c.strokeStyle='#0a162a';c.lineWidth=size*.072;c.stroke();
      c.strokeStyle=level===50?'#d3ad65':'#8caec2';c.lineWidth=size*.036;c.stroke();c.restore();
    }
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    {
      const growth=level===50?1:(level%10)/10;
      const scale=.925+.075*growth+.012*Math.floor(level/10);
      c.scale(scale,scale);
    }
    stamp(c,'head',type,-recoil,0,size,Math.floor(level/10),skin,build);
    c.restore();
  }

  function icon(kind,type,level=1,skin=gameData.towerSkins.currentSkin,build=null) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 112;
    canvas.className = 'unit-icon';
    canvas.setAttribute('aria-hidden','true');
    const c = canvas.getContext('2d');
    if(kind==='enemy') stamp(c,kind,type,56,56,96,0,skin,build);
    else drawTower(c,type,56,56,94,['repair','magnetic'].includes(type)?0:-Math.PI/6,0,level,skin,build);
    return canvas;
  }
  return {stamp,drawTower,icon,enemyPaint};
})();
