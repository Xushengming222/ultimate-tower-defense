// 图案以中心为原点，64 单位一格。底盘固定，炮头的正 X 轴是射击方向。
const unitArt = (() => {
  const cache = new Map();
  const ink = '#060e1d', steel = '#475d79', rim = '#9eb6ce', white = '#f1fcff';
  const towerPaint = {
    energy:'#398aff', rapid:'#0dd59d', ice:'#5fd5ff', pierce:'#9268ff', laser:'#fb518f',
    rocket:'#ff5549', electro:'#ffbe29', titan:'#d47d44', sniper:'#93adbc', 'anti-air':'#31b8bc',
    flame:'#ff781f', howitzer:'#ffd13f', storm:'#04caec', magnetic:'#aa64ff', prism:'#db74ff',
    poison:'#97de38', shockwave:'#6b83ff', repair:'#32db85'
  };
  const enemyPaint = {
    normal:'#92a9c4', fast:'#13d4a3', heavy:'#6a809d', shield:'#387dff', healer:'#ad7aff',
    drone:'#fa5baa', bomber:'#ff533f', mech:'#5b748b', thief:'#ffad2e', charger:'#46aeff',
    assassin:'#9a63ef', reaper:'#72738d', 'ice-mage':'#59deff', ghost:'#89baca', poisoner:'#a3d640',
    summoner:'#d455ea', teleporter:'#ff67bd', splitter:'#ff9638', vampire:'#db315b',
    shielder:'#3685ef', berserker:'#ed423b', carapace:'#19bbaf', sprinter:'#ff712c', boss:'#e63b57'
  };

  // 只在首次使用或更换皮肤时绘制细节，帧内仅叠放图层和状态标记。
  function sprite(kind,type,tier,skin) {
    const key = kind+'/'+type+'/'+tier+'/'+skin;
    const color = kind === 'enemy' ? enemyPaint[type] :
      gameData.towerSkins.availableSkins[skin].colors[type] || towerPaint[type];
    const entry = cache.get(key);
    if (entry && entry.color === color) return entry.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const c = canvas.getContext('2d');
    c.setTransform(2,0,0,2,80,80);
    c.lineJoin = c.lineCap = 'round';
    const pen = brushes(c, color || rim);
    if (kind==='base') {
      chassis(pen);
      if (!isMobileVersion && skin!=='default') skinFrame(pen,skin);
    } else if (kind==='head') {
      turret(pen,type);
      if (tier) equipment(pen,tier);
    }
    else enemy(pen,type);
    canvas.addEventListener('contextlost', () => cache.delete(key));
    cache.set(key,{canvas,color});
    return canvas;
  }

  function brushes(c, color) {
    function gradient(top, bottom, extent=22) {
      const g = c.createLinearGradient(0,-extent,0,extent);
      g.addColorStop(0,top);
      g.addColorStop(1,bottom);
      return g;
    }
    const metal = gradient('#d7edff','#314967');
    const dark = gradient('#516884','#102039');
    const bright = adjustColorBrightness(color,29);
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
      c.save(); c.shadowBlur=12; c.shadowColor=color;
      disk(x,y,r,color,bright,1.5); disk(x-0.8,y-1,r*.5,white,null);
      c.restore();
    }
    return {c,color,paint,bright,metal,dark,path,line,disk,mirror,glow};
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

  function equipment(p,tier) {
    const {c,path,line,metal,dark,paint,glow}=p;
    const side=()=>{
      if(tier>=1) path('M-17 -16L-8 -25H7L14 -17L4 -14Z',metal);
      if(tier>=2) path('M-20 -15L-27 -30L-4 -21L-10 -13Z',paint);
      if(tier>=3) {
        path('M-2 -23H19L25 -17L14 -12H-2Z',dark);
        line('M4 -18H18',white,3);
      }
      if(tier>=4) {
        path('M-13 -23L-6 -32H11L18 -24L5 -21Z','#eead46');
        glow(2,-26,3);
      }
      if(tier>=5) {
        path('M-27 -8L-34 -27L-17 -16L-22 -7Z','#fff1ae');
        path('M15 -14L32 -26L27 -10L19 -7Z','#f6b742');
        line('M21 -13L28 -19',white,2);
      }
    };
    side(); c.save(); c.scale(1,-1); side(); c.restore();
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

  function turret(p,type) {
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
      case 'magnetic':
        disk(0,0,18,dark);
        path('M-20 -14H-8V4Q0 16 8 4V-14H20V4C20 29 -20 29 -20 4Z',paint);
        line('M-14 -16V-9M14 -16V-9',white,10); glow(0,-5,4);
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
        barrel(0,38,8); hull();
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
      case 'flame':
        barrel(0,31,12);
        fins('M-19 -8V-15L-14 -20H5L12 -15V-8Z');
        disk(-3,0,14,dark);
        if(type==='flame') {
          path('M-2 -12Q-14 0 -10 6Q-4 15 5 7Q10 1 4 -6L1 0Z',color,null);
          path('M-3 -1Q-11 11 -2 10Q4 8 -3 -1','#fff2a9',null);
          path('M20 -7L32 -11V11L20 7Z',paint);
        } else {glow(-6,3,5); glow(2,-4,4); disk(-8,-6,2,bright,null);}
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

  function stamp(c,kind,type,x,y,size,tier=0,skin=gameData.towerSkins.currentSkin) {
    const side = size * 1.25;
    c.drawImage(sprite(kind,type,tier,skin), x-side/2,y-side/2,side,side);
  }

  function drawTower(c,type,x,y,size,angle,recoil=0,level=1,skin=gameData.towerSkins.currentSkin) {
    stamp(c,'base',type,x,y,size,0,skin);
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    stamp(c,'head',type,-recoil,0,size,isMobileVersion?0:Math.floor(level/10),skin);
    c.restore();
  }

  function icon(kind,type,level=1,skin=gameData.towerSkins.currentSkin) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 112;
    canvas.className = 'unit-icon';
    canvas.setAttribute('aria-hidden','true');
    const c = canvas.getContext('2d');
    if(kind==='enemy') stamp(c,kind,type,56,56,96);
    else drawTower(c,type,56,56,94,['repair','magnetic'].includes(type)?0:-Math.PI/6,0,level,skin);
    return canvas;
  }
  return {stamp,drawTower,icon,enemyPaint};
})();
