// 固定建筑的正面略向上倾斜，坐标原点在格子中心。一格 64 单位，保留下缘给实战等级。
// 每个组合只在首次生成缓存图时创建材质。所有小型附件共用机身的左右挂点。
const stationArt=(()=>{
  const ink='#070f1f',white='#f0fbff';
  // 每套材质给出受光边、面漆、背光面、承重件和五种设备的能源色。
  const materials={
    default:  ['#d9efff','#7598ba','#385775','#1d314b','#44e2ab','#ffd269','#bc91ff','#62bcff','#b28afb'],
    gold:     ['#fff1bc','#e1ae51','#93592d','#433147','#54e7b4','#ffe8a1','#5bdec4','#84dedc','#cb93ee'],
    neon:     ['#7ef9eb','#445584','#363162','#171932','#50f4c6','#ffe174','#ff74ce','#51e5fc','#ab94ff'],
    crystal:  ['#f2fcff','#a6d8f6','#5b84bb','#34436d','#8fffe5','#fff4b8','#cbabff','#7ce7ff','#dba9eb'],
    shadow:   ['#cfa5e6','#734163','#442445','#26182f','#75deb1','#ff996c','#ee83ce','#c388ed','#ff78ae'],
    rainbow:  ['#fff5df','#b2b8de','#656db5','#3c3762','#5ff5c1','#ffd56d','#ed96f3','#71ddff','#b28cf7'],
    cyber:    ['#afeacb','#527579','#25404a','#112430','#83f38a','#e8fa76','#72f4d6','#68d9fc','#90b0ff'],
    dragon:   ['#ffdc8e','#b74942','#742d34','#372137','#6ae0af','#ffd684','#ff9362','#70ddce','#ec8e71'],
    phoenix:  ['#fff1bd','#ef8538','#b24528','#632038','#a6f5c1','#ffe491','#ffae77','#ffd369','#ff8988'],
    galaxy:   ['#b6cdff','#515ec2','#323374','#1b2048','#72e5ef','#ffe296','#a89bff','#71abff','#aca6ff'],
    mech:     ['#eff2e4','#8898a9','#465465','#262c38','#65e5b2','#ffca55','#e7ae68','#7ec7ef','#ffc465'],
    elemental:['#cdf6c6','#4f9e87','#28605b','#203d40','#83efad','#ffd689','#92e9d5','#65daca','#88dfaf']
  };
  const energyIndex={repair:4,beacon:5,amplifier:6,bastion:7,magnetic:8};
  function render(p,type,tier,skin,build,compact){
    const {c,path,line,disk,mirror}=p;
    const palette=materials[skin]||materials.default;
    const [rim,paint,shade,body]=palette;
    // 为羽尖、晶体尖端和抗锯齿边缘各留出空间，紧密排布也不会伸进邻格。
    c.scale(.964,.972);
    const light=palette[energyIndex[type]],gold='#ffcf73';
    const branch=build?.branch,mastery=build?.mastery;
    const effect=frontier.masteryById[mastery]?.effect||mastery;
    const high=tier>=4,elite=tier===5;
    const trim=skin==='neon'?'#ff77cf':skin==='dragon'||skin==='mech'?gold:rim;
    function grad(top,bottom,...stops){
      const g=c.createLinearGradient(0,top,0,bottom);
      stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
      return g;
    }
    function glass(x,y,r,...stops){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
      return g;
    }
    function oval(x,y,w,h,fill,stroke,width=1.5){
      c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
    function at(x,y,sx,sy,fn){
      c.save();c.translate(x,y);c.scale(sx,sy);fn();c.restore();
    }
    function star(x,y,r,tint){
      at(x,y,r,r,()=>path('M0 -1.28Q.12 -.13 .92 0Q.1 .13 0 1.28Q-.11 .12 -.92 0Q-.12 -.13 0 -1.28Z',tint,null));
    }
    function lens(x,y,r,tint=light){
      disk(x,y,r,glass(x,y-r*.45,r*1.6,white,tint,shade),ink,1.5);
      oval(x,y-r*.36,r*.54,r*.26,'#ffffffbf');
    }
    function vane(d,tint,shine,w=1.9){
      path(d,tint,ink,w);if(shine)line(shine,rim,1.35);
    }
    const plating=grad(-22,15,rim,paint,shade),steel=grad(-8,23,rim,paint,shade,body);
    const signal=grad(-18,10,white,light,shade);
    const organic=['phoenix','elemental','dragon','shadow'].includes(skin);
    // 前部的承台和两只落地支脚。不同设备的宽度、坡面和上下层分开处理。
    function foundation(){
      const width=({repair:1,beacon:.79,amplifier:.87,bastion:1.03,magnetic:.93})[type];
      oval(0,19,28*width,8,'#030b16aa');
      at(0,0,width,1,()=>{
        if(organic||skin==='galaxy'){
          path('M-27 8Q0 -8 27 8V15Q26 26 0 26Q-26 26 -27 15Z',grad(7,26,paint,body,ink),ink,2.1);
          oval(0,9,27,8,steel,ink,1.5);
        }else{
          path('M-28 9L-19 1H19L28 9V18L19 25H-19L-28 18Z',grad(8,25,shade,body,ink),ink,2.2);
          path('M-28 9L-18 0H18L28 9L18 18H-18Z',steel,ink,1.5);
        }
        mirror(()=>{
          path('M12 16L25 7L29 12V18L19 25H11Z',grad(9,24,paint,shade,body),ink,1.8);
          path('M13 16L25 7L29 12L18 20L11 20Z',paint,null);
          line('M13 16L24 8',rim,1.6);
          if(tier)line('M16 21L26 14',trim,2.1);
          else line('M18 21L23 17',light,1.9);
        });
        path('M-16 14H16L11 21H-11Z',body,ink,1.8);
        if(tier>=3){
          for(let i=-2;i<=2;i++)line('M'+(i*4)+' 16v2',elite?gold:light,2);
        }else line('M-7 17H7',light,2);
      });
    }

    // 主题件从设备的后部伸出，挂点随泵舱、天线、晶体托架、穹顶和磁轭改变。
    function silhouette(){
      const [x,y,s]=({repair:[17,-8,.9],beacon:[11,-1,1.09],amplifier:[15,-5,.99],bastion:[17,-6,.91],magnetic:[17,-7,.9]})[type];
      mirror(()=>at(x,y,s,s,()=>{
        switch(skin){
          case 'gold':
            vane('M0 13L-4 0L1 -16L8 -23L8 -11L15 -15L11 3Z',grad(-23,9,'#fff0a2','#db9642','#6b3825'),'M1 -14L7 -21V-12');
            path('M3 5L7 -8L13 -12L10 -1Z','#ffe28a',null);
            break;
          case 'neon':
            vane('M-4 11L-3 -6L6 -18L13 -15L13 3L5 11Z',body,'M1 -8L6 -15L11 -13');
            line('M10 -11V1L5 6','#fa6ec4',2.5);
            break;
          case 'crystal':
            path('M-5 6L-3 -15L6 -24L11 -10L6 5Z','#719dd7',rim,1.2);
            path('M-3 -15L6 -24L4 -9L-4 2Z','#d6f6ff',null);
            path('M2 9L6 -6L15 -12L14 -1L8 11Z','#7dc6ee',ink,1.5);
            path('M6 -6L15 -12L10 0L4 5Z','#dbfaff',null);
            break;
          case 'shadow':
            path('M-7 8Q7 -1 10 -23L15 -11L12 -2L16 -5L12 8L1 13Z',grad(-19,9,'#a182dd',shade,body),ink,2);
            path('M2 3L10 -18L11 -9Z','#b883f1',null);
            break;
          case 'rainbow':
            path('M-5 10Q-2 -16 11 -20L15 -15L12 1L4 12Z',body,ink,2);
            line('M0 2Q6 -16 11 -17','#ff92a4',3);
            line('M4 4Q8 -11 12 -12','#ffd77f',3);
            line('M7 6L12 -6','#66f1d4',3);
            break;
          case 'cyber':
            path('M-3 8V-15H3V-20H9V-8H14V7L6 13Z',grad(-21,9,paint,body),ink,1.8);
            line('M6 -16V-6L11 -1V5','#a0f39c',2);
            disk(6,-16,1.9,'#e1ffb1',null);
            break;
          case 'dragon':
            path('M-3 3Q10 -8 10 -24Q17 -14 10 -4L16 -7L12 3L5 8Z',grad(-23,5,'#fff2bd','#edaf56','#9f4930'),ink,1.9);
            path('M-3 10L4 -3L14 -1L7 12Z',paint,ink,1.7);
            line('M1 6L5 0L11 1',gold,1.8);
            break;
          case 'phoenix':
            path('M-4 13Q-6 -2 12 -23Q15 -13 9 -6L16 -12Q16 -3 10 2L15 0Q12 10 1 14Z',grad(-22,11,'#fff291','#ff963b','#a12f32'),ink,1.6);
            path('M1 10Q1 -4 11 -18Q10 -7 6 -1L12 -5Z','#ffdd75',null);
            break;
          case 'galaxy':
            path('M-2 7Q14 -6 5 -19Q21 -10 10 7Z',grad(-18,9,'#a2baff','#6460ba',body),ink,1.8);
            star(10,-17,3.9,'#ffdfa1');disk(14,-7,1.6,'#8de3ff',null);
            break;
          case 'mech':
            vane('M-4 7V-14L2 -19H10L15 -11V7L9 12Z',plating,'M0 -15L3 -17H9L13 -11');
            path('M4 -10H13V4H4Z',body,ink,1.2);
            for(let y=-7;y<=1;y+=4)line('M6 '+y+'h5',y===-7?gold:paint,1.8);
            break;
          case 'elemental':
            path('M-4 9Q-7 -10 11 -22Q15 -5 5 3Q10 -3 16 -4Q15 8 1 12Z',grad(-19,10,'#b8ec90','#49af80','#18726c'),ink,1.7);
            line('M0 6Q6 -4 9 -16M5 4L12 0','#d1ee9b',1.6);
            break;
        }
      }));
    }

    // 支脚与机身咬合，受光面延续各主题的材质。避免在中央图案外叠完整的装饰圈。
    function feet(){
      const w=type==='beacon'?.81:type==='amplifier'?.87:type==='magnetic'?.93:1;
      mirror(()=>at(0,0,w,1,()=>{
        switch(skin){
          case 'gold':
            path('M9 18L18 15L28 6L30 13L24 22L12 26Z',grad(8,25,'#fff1b4',paint,shade),ink,1.7);
            path('M12 21L23 15L28 10L24 19L14 23Z','#fff3bb',null);
            path('M20 20L24 15L25 19L21 22Z','#347d78',ink,1);
            break;
          case 'neon':
            path('M10 18H18L29 7V17L21 25H13Z',body,ink,1.6);
            line('M14 22H20L27 15','#f467c2',2.6);
            line('M12 18H17L26 9','#62e3ec',1.9);
            break;
          case 'crystal':
            path('M9 17L21 12L29 7L30 18L15 26Z','#649acf',ink,1.6);
            path('M11 17L28 9L20 20Z','#d5f9ff',null);
            path('M20 20L28 9L29 17L15 24Z','#8ed9ef',null);
            break;
          case 'shadow':
            path('M8 17L18 16L30 5Q27 21 12 27L16 21Z',grad(9,26,'#8f74c0',shade,body),ink,1.75);
            line('M15 22L23 17L27 12','#cf8aeb',1.8);
            break;
          case 'rainbow':
            path('M8 15L16 14L28 5L30 14Q25 25 12 25Z','#e6efff',ink,1.6);
            line('M12 18L18 17L27 10','#f879a1',2.4);
            line('M13 21L20 19L27 14','#ffc557',2.4);
            line('M14 24L22 21L27 18','#45cdbb',2.4);
            break;
          case 'cyber':
            path('M10 15H22V9H29V20H24V25H12Z',shade,ink,1.8);
            line('M12 18H25V13M16 22H21','#a4f294',2);
            break;
          case 'dragon':
            path('M9 17Q20 15 30 6Q31 16 25 20L28 19Q23 26 11 26Z',grad(6,27,'#fdac54',paint,shade),ink,1.8);
            line('M13 23Q22 21 27 14M14 18L22 15',gold,2);
            break;
          case 'phoenix':
            path('M9 18Q20 18 30 2L30 13L25 18L29 17Q22 27 11 25Z',grad(9,25,'#fff09b','#ff9746',shade),ink,1.7);
            path('M13 23Q24 19 28 10Q25 22 13 23Z','#ffe5a3',null);
            break;
          case 'galaxy':
            path('M9 18Q25 15 29 5Q33 22 11 25Z',grad(7,23,'#8d89ef',shade),ink,1.7);
            line('M9 21Q27 20 30 10','#e1be82',1.5);
            lens(23,17,3.3,'#bba3ff');
            break;
          case 'mech':
            path('M12 15L23 9H30V19L24 25H12Z',steel,ink,2);
            path('M14 17L27 13V17L21 22H14Z',gold,ink,1.3);
            line('M18 16L21 21M23 14L25 18',body,2.5);
            break;
          case 'elemental':
            path('M10 23Q14 9 30 7Q29 25 10 25Z',grad(8,25,'#bdea8c','#50b487','#20766c'),ink,1.6);
            line('M12 23Q21 20 27 11M19 19L18 15','#d1efaa',1.5);
            break;
        }
      }));
    }

    function repair(){
      // 双液压罐、上盖和突出的白瓷维修舱。十字是嵌入舱盖的液晶窗。
      mirror(()=>{
        line('M6 -15Q7 -23 15 -21L20 -15',ink,6);
        line('M6 -15Q7 -23 15 -21L20 -15',paint,3);
        at(19,-3,1,1,()=>{
          path('M-6 -12Q0 -17 6 -12V12L3 16H-4L-6 11Z',body,ink,2);
          path('M-4 -8H4V9L1 12H-3Z',grad(-9,11,white,light,'#1a756c'),ink,1.4);
          line('M-2 -6V6','#edfff6a8',1.9);
          path('M-6 -13L-3 -16H3L6 -13V-8H-6Z',plating,ink,1.7);
          line('M-3 -14H3',trim,1.8);
          if(tier>=1)line('M-5 4H5',body,2.5);
          if(tier>=3)line('M-5 -3H5',body,2.5);
        });
      });
      path('M-16 -10L-10 -20H10L16 -10V9L10 16H-10L-16 9Z',grad(-16,15,paint,shade,body),ink,2.1);
      path('M-16 -10L-10 -20H10L16 -10L10 -6H-10Z',grad(-20,-6,rim,paint),ink,1.45);
      line('M-7 -17H7',body,2.1);
      if(tier>=2)line('M-4 -17H4',elite?gold:light,2);
      const face=skin==='shadow'||skin==='neon'||skin==='cyber'||skin==='galaxy'
        ?grad(-12,12,paint,shade,body):grad(-12,13,'#fffdf1',rim,paint);
      if(branch==='restore'){
        disk(0,0,15,grad(-14,14,rim,shade,body),ink,2.1);
        disk(0,0,12.4,grad(-13,13,'#e6fff5','#abefe2','#51978c'),light,1.7);
        mirror(()=>path('M10 -11L15 -18L20 -12L14 -5Z',plating,ink,1.6));
      }else{
        path('M-10 -12H10L14 -7V6L9 12H-9L-14 6V-7Z',face,ink,1.9);
        line('M-12 -6L-9 -10H9L12 -6',rim,1.7);
        if(branch==='service')mirror(()=>{
          path('M9 -14L12 -24H17L18 -5L15 7L11 3Z',body,ink,1.6);
          line('M14 -20V-7',light,2.7);
        });
      }
      const cross='M-3.4 -9H3.4V-4H9V3H3.4V9H-3.4V3H-9V-4H-3.4Z';
      path(cross,grad(-9,11,light,'#20be94','#087d71'),'#103846',1.8);
      line('M-2 -7H2M-7 -2H-3M7 -2H3','#c5fff3',1.3);
      if(branch==='service')line('M-6 10H6',light,1.6);
      if(tier>=1){
        path('M-12 -16L-8 -25H8L12 -16L8 -13H-8Z',plating,ink,1.8);
        path('M-6 -22H6L8 -17H-8Z',body,null);
        line('M-4 -19H4',light,1.9);
        mirror(()=>{
          path('M12 7L18 2H24L22 10L15 14L10 11Z',steel,ink,1.6);
          line('M15 10L20 6',trim,2);
        });
      }
      if(tier>=3)mirror(()=>{
        path('M12 -11L18 -17L24 -12L16 -5Z',steel,ink,1.6);
        line('M15 -10L19 -13',light,2.2);
      });
    }

    function beacon(){
      // 通信桅杆上部留出负空间。发射单元、斜撑和两侧天线分别有独立的光照。
      const fork=branch==='reach'||(!branch&&tier>=3);
      mirror(()=>{
        path('M5 11L12 0L14 -11L20 -15L22 -5L17 9L11 14Z',grad(-15,13,rim,paint,body),ink,2);
        path('M12 6L17 -10L20 -11L17 3Z',body,null);
        line('M15 3L18 -7',light,2);
        const wave=skin==='mech'||skin==='cyber'?'M13 -24L18 -19V-13L15 -10':'M13 -24Q21 -17 14 -10';
        line(wave,ink,4.8);line(wave,light,2.7);
        if(branch==='armor'){
          path('M10 2L10 -12L20 -27L26 -19L23 -5L16 7Z',plating,ink,2.1);
          path('M14 -6L20 -21L23 -17L20 -8Z',body,null);
          line('M20 -15L17 -8',rim,2);
        }else if(branch==='aura'){
          path('M9 -7L10 -18L16 -25L20 -17L15 -5Z',signal,ink,2.2);
          line('M14 -12L16 -21',light,2.4);
        }else if(fork){
          line('M18 -28Q29 -17 21 -8',ink,4.4);
          line('M18 -28Q29 -17 21 -8',trim,2.4);
        }
      });
      path('M-14 12L-9 -1L-3 -18H3L9 -1L14 12L9 16H-9Z',grad(-14,14,rim,paint,shade),ink,2);
      path('M-8 11L0 -10L8 11Z',body,ink,1.6);
      line('M0 -9V6',light,2.7);
      mirror(()=>line('M4 -7L11 10',rim,1.6));
      path('M-9 -10L-6 -15H6L9 -10L5 -6H-5Z',steel,ink,1.7);
      line('M-5 -9H5',light,2.2);
      if(branch==='armor'){
        path('M-11 -10L-13 -21L-6 -28H6L13 -21L11 -10Z',plating,ink,2.2);
        path('M-10 -20H10L7 -13H-7Z',body,ink,1.8);
        line('M-6 -17H6',light,3);
        line('M-5 -25H5',trim,2.2);
      }else if(branch==='aura'||(!branch&&['crystal','shadow','elemental'].includes(skin))){
        path('M0 -29L8 -19L5 -12H-5L-8 -19Z',grad(-29,-12,white,light,paint),ink,2);
        path('M0 -28L4 -19L0 -14L-4 -19Z',white,null);
      }else if(skin==='phoenix'||skin==='dragon'){
        path('M0 -30Q1 -24 6 -23L7 -26Q14 -11 0 -10Q-14 -11 -7 -26L-6 -23Q-1 -24 0 -30Z',grad(-29,-11,white,light,paint),ink,1.9);
        path('M0 -24Q8 -15 0 -13Q-8 -15 0 -24Z','#fff1ac',null);
      }else if(skin==='mech'||skin==='cyber'){
        path('M-10 -14V-22L-5 -27H5L10 -22V-14L6 -11H-6Z',plating,ink,2);
        path('M-7 -21H7V-15H-7Z',body,ink,1.6);
        for(const x of [-4,0,4])line('M'+x+' -20v4',light,2);
      }else{
        disk(0,-19,9,plating,ink,2);
        lens(0,-19,6.7);
      }
      if(tier>=1){
        mirror(()=>{
          path('M7 10L15 -4L20 1L16 12L9 16Z',steel,ink,1.8);
          line('M11 10L16 3',trim,2.5);
        });
        path('M-11 9L-6 5H6L11 9L8 14H-8Z',steel,ink,1.6);
        line('M-5 10H5',light,2.5);
      }
      if(tier>=3){
        path('M-9 10L-5 -5H5L9 10L0 15Z',plating,ink,2);
        path('M-4 8L0 -2L4 8L0 11Z',light,ink,1.5);
      }
    }

    function amplifier(){
      // 悬浮主晶体不与下方的能量槽相连。两翼是朝内收拢的托臂。
      const frost=skin==='crystal'||skin==='elemental',broad=skin==='mech'||skin==='cyber';
      oval(0,11,19,6,body,ink,2);
      oval(0,10,13.5,3.7,grad(6,14,shade,light,body),light,1.4);
      mirror(()=>{
        vane('M7 13L15 1L17 -12L23 -15L24 -1L19 11L13 16Z',steel,'M9 12L17 1L19 -10');
        path('M17 6L20 -9L23 -11L22 0Z',light,null);
        if(tier>=1){
          path('M14 -10L20 -23L26 -11L20 -2Z',grad(-23,-2,white,light,shade),ink,1.9);
          path('M20 -20L23 -10L20 -6Z',white,null);
          path('M10 10L16 2L24 0L19 10L12 14Z',plating,ink,1.7);
        }
      });
      const gem=()=>{
        const hue=skin==='rainbow'?'#96e6fb':light;
        path('M0 -29L14 -14L11 -5L0 6L-11 -5L-14 -14Z',grad(-30,6,white,light,shade),ink,2.4);
        mirror(()=>{
          path('M0 -27L12 -14L5 -12Z',grad(-27,-12,white,hue,paint),null);
          path('M12 -14L10 -6L0 4L5 -12Z',grad(-14,4,light,shade,body),null);
          path('M5 -12L12 -14L10 -6Z','#ffffff42',null);
          line('M0 4L5 -12L12 -14',light,1.15);
        });
        path('M0 -27L5 -12L0 4L-5 -12Z',grad(-26,5,light,white,hue,shade),null);
        path('M0 -21L3 -13L0 -7L-3 -13Z',white,null);
        line('M-11 -15L0 -27L11 -15','#fffaffaa',1.25);
      };
      if(branch==='armor'){
        path('M-14 -17L-8 -26H8L14 -17L12 -4L0 6L-12 -4Z',plating,ink,2.1);
        path('M0 -24L10 -15L7 -6L0 1L-7 -6L-10 -15Z',signal,body,2);
        path('M0 -22L4 -13L0 -3L-4 -13Z',white,null);
        mirror(()=>line('M9 -23L13 -16L10 -6',rim,2.2));
      }else if(branch==='aura'){
        mirror(()=>at(12,-3,.48,.68,gem));
        at(0,-2,.81,.99,gem);
      }else{
        at(0,-1,branch==='reach'?.8:broad?1.09:frost?.91:1,branch==='reach'?1:broad?.87:.97,gem);
        if(branch==='reach')mirror(()=>line('M9 -24L15 -15L12 -8',trim,1.9));
      }
      if(tier>=3)mirror(()=>{
        star(12,-22,2.5,trim);
        path('M3 11L11 3L19 2L14 12L6 15Z',steel,ink,1.5);
        line('M8 11L15 6',light,2.3);
      });
    }

    function bastion(){
      // 护盾本身构成上半部轮廓，边缘折射和经线保持在玻璃内部。
      const shield=glass(0,-17,32,'#ebfcff',light,shade,body);
      path('M-22 5C-22 -30 22 -30 22 5Q0 15 -22 5Z',shield,ink,2.5);
      path('M-20 3C-20 -28 20 -28 20 3Q0 12 -20 3Z',null,light,1.45);
      path('M-17 -6Q0 -19 17 -6Q15 -13 9 -16Q0 -22 -9 -16Q-15 -13 -17 -6Z','#ffffff45',null);
      line('M-11 -15Q0 -22 11 -15','#e7ffffcc',2.2);
      mirror(()=>{
        line('M4 -19Q14 -14 14 4',light,1.3);
        if(tier>=1)line('M9 -5L15 -8L20 -5M13 4L15 -1L9 -5','#d9ffff8a',1);
      });
      path('M0 -12L8 -9V-3Q8 3 0 7Q-8 3 -8 -3V-9Z',grad(-12,7,white,light,paint),ink,1.4);
      path('M0 -9L5 -7V-3Q5 0 0 4Q-5 0 -5 -3V-7Z',body,null);
      line('M0 -7V1',light,1.7);
      path('M-24 1Q0 12 24 1L26 9Q0 23 -26 9Z',steel,ink,2);
      line('M-22 5Q0 14 22 5',light,2.3);
      mirror(()=>{
        path('M15 9L20 -6L26 -4L29 10L22 17H15Z',grad(-5,16,rim,paint,shade),ink,2);
        path('M19 8L22 -1L25 1L26 8L22 12H18Z',body,null);
        line('M22 3V8',light,2.3);
      });
      if(tier>=1)mirror(()=>{
        path('M10 -19L15 -22L24 -13L26 -2L21 3L17 -2L17 -10Z',plating,ink,1.9);
        line('M15 -17L21 -10L22 -4',trim,2.2);
      });
      if(branch==='armor'){
        mirror(()=>{
          path('M1 -22Q18 -23 23 -7L17 2L10 -3L8 -12L1 -14Z',plating,ink,1.8);
          line('M5 -19L12 -16L18 -9',trim,2.4);
          path('M7 4L14 -3L20 3L13 10L4 11Z',steel,ink,1.6);
        });
      }else if(branch==='aura'){
        mirror(()=>{
          path('M9 -8L13 -14L19 -13L22 -6L18 -1H12Z',shade,light,1.6);
          lens(15,-7,3.7);
        });
        path('M-7 -16L0 -27L7 -16L0 -10Z',signal,ink,1.8);
      }else if(branch==='reach'){
        line('M-19 -15Q0 -33 19 -15',ink,4.6);
        line('M-19 -15Q0 -33 19 -15',light,2.2);
        disk(0,-24,3,trim,ink,1.2);
      }
      if(tier>=3){
        path('M-16 5L-9 7L0 12L9 7L16 5L13 14L0 18L-13 14Z',steel,ink,1.8);
        line('M-11 10L0 15L11 10',trim,2.2);
      }
    }

    function magnetic(){
      // 粗磁轭、独立磁极和渐变绕组。静止时保留两极之间的暗部。
      const coil=skin==='neon'?'#ee77c7':skin==='crystal'?'#a4edff':skin==='cyber'?'#8dfcc2':
        skin==='galaxy'||skin==='shadow'?'#bb99fe':'#e59554';
      path('M-24 -9H-11V0Q0 12 11 0V-9H24V6Q20 19 0 19Q-20 19 -24 6Z',grad(-11,18,rim,paint,shade,body),ink,2.5);
      path('M-24 3L-15 8Q0 17 15 8L24 3L21 11Q0 26 -21 11Z',body,ink,1.6);
      line('M-19 8Q0 21 19 8',light,2);
      mirror(()=>{
        path('M9 -20L13 -24H21L25 -18V1L18 7H10Z',grad(-23,5,rim,paint,shade),ink,2);
        path('M9 -18L5 -15V-7L10 -5L16 -10V-18Z',grad(-18,-6,white,light,shade),ink,1.8);
        path('M9 -18L13 -23H21L24 -18L17 -14H10Z',plating,ink,1.55);
        line('M13 -20H20',trim,1.8);
        path('M11 -9L25 -13V1L14 6L11 4Z',body,ink,1.5);
        for(let n=0;n<(tier>=1?4:3);n++){
          const y=-6+n*(tier>=1?3.25:4.5);
          line('M13 '+y+'l10 -3',coil,2.6);
          line('M16 '+(y-.9)+'l3 -.9',trim,1.4);
        }
        if(tier>=1){
          path('M7 -13L7 -22L12 -27H22L26 -20L20 -15L13 -11Z',grad(-26,-12,rim,paint,shade),ink,1.9);
          path('M9 -21L13 -25H20L23 -21L18 -19H9Z',body,null);
          line('M12 -22H19',light,2.6);
        }
      });
      if(branch==='stalk'){
        mirror(()=>path('M21 -18L14 -26L3 -21L11 -12L7 -17L15 -14Z',plating,ink,1.8));
        path('M0 -13L6 -5L0 2L-6 -5Z',signal,ink,1.8);
      }else if(branch==='reach'){
        mirror(()=>{
          path('M6 -10L6 -24L11 -27L15 -12Z',grad(-26,-10,rim,paint,body),ink,1.6);
          line('M9 -22V-14',light,2.3);
        });
        lens(0,-2,4.6);
      }else{
        if(branch==='cadence')mirror(()=>{
          path('M5 -12L5 -24L10 -27L13 -15Z',body,ink,2);
          for(const y of [-21,-17,-13])line('M6 '+y+'h6',coil,2.5);
        });
        if(branch==='cadence'){
          mirror(()=>{
            path('M3 -7L7 -12L12 -9L11 1L6 5L3 1Z',steel,ink,1.8);
            line('M7 -8V-1',coil,3);
          });
          lens(0,0,5.3);
        }else lens(0,-5,4.8);
      }
      if(tier>=1){
        path('M-10 7Q0 13 10 7L8 16L0 19L-8 16Z',steel,ink,1.8);
        line('M-5 13H5',trim,2.4);
      }
      if(tier>=3){
        mirror(()=>{
          path('M7 4L14 2L19 6L15 13L8 12Z',plating,ink,1.7);
          line('M11 8H15',light,2.3);
        });
        disk(0,branch==='cadence'?0:-5,7.1,null,light,1.9);
      }
    }

    // 20 级分支改变后部设备的结构，30 级加强支架。未进化的同级塔保留通用支架。
    function equipment(){
      if(tier<2)return;
      const rail=tier>=3?trim:paint;
      mirror(()=>{
        switch(branch){
          case 'reach':
            line('M14 1L24 -10V-26',ink,5.5);
            line('M14 1L24 -10V-26',rail,2.7);
            path('M18 -18L24 -23L28 -21V-15L22 -10Z',plating,ink,1.6);
            lens(24,-25,4.5);
            if(tier>=3)line('M22 -18L26 -20',body,2);
            break;
          case 'aura':
            path('M11 -4L12 -23L16 -30L22 -23L19 -6Z',plating,ink,2);
            path('M13 -19L16 -27L20 -22L18 -12Z',light,null);
            path('M18 -6L24 -22L29 -16L26 -6Z',signal,ink,2);
            break;
          case 'armor':
            path('M13 -13L13 -21L20 -26L29 -16L28 5L18 7Z',plating,ink,2.2);
            path('M17 -19L20 -22L26 -15L25 -5L19 -8Z',body,null);
            line('M20 -17L23 -13V-9',rail,2.4);
            break;
          case 'service':
            path('M5 -10V-24L8 -29H17L21 -24V-12Z',plating,ink,2);
            path('M9 -25H17V-15H9Z',body,ink,1.6);
            line('M12 -23V-17M16 -23V-17',light,2.1);
            break;
          case 'restore':
            line('M4 -12Q9 -31 21 -24Q29 -19 24 -5',ink,8);
            line('M4 -12Q9 -31 21 -24Q29 -19 24 -5',rail,4.5);
            disk(17,-23,6.3,body,ink,1.8);
            line('M17 -26V-20M14 -23H20',light,2.7);
            break;
          case 'cadence':
            path('M7 -18L8 -29H21L25 -22L19 -13Z',plating,ink,1.8);
            for(let i=0;i<3;i++)line('M'+(11+4*i)+' -26v6',body,2.3);
            break;
          case 'stalk':
            path('M16 -11L20 -24L29 -29L27 -6L22 1Z',plating,ink,2);
            path('M22 -21L27 -26L25 -12Z',light,null);
            break;
          default:
            path('M11 -9L15 -23L21 -22L27 -11L25 2Z',steel,ink,2);
            line('M17 -20L21 -16',trim,2.5);
        }
        if(tier>=3){
          path('M21 0L27 -12L30 -7V8L24 14L20 10Z',steel,ink,1.7);
          line('M27 -4V6',rail,2.5);
        }
      });
    }

    // 专精替换对应的测距天线、聚焦镜、能量舱、泵管或装甲。保留脚座上的主题件。
    function specialization(){
      if(!high)return;
      const ice='#94e9ff',warm='#ffd073';
      const w=type==='beacon'?.93:1;
      mirror(()=>at(0,0,w,1,()=>{
        switch(effect){
          case 'range':case 'relay':
            path('M13 14L21 6L23 -13L29 -21L30 -3L24 9Z',grad(-20,11,rim,paint,body),ink,2.1);
            line('M16 12L25 4L27 -13',ice,2.5);
            lens(27,-17,3.3,ice);
            break;
          case 'damage':
            path('M12 11L20 -6H28L30 5L19 15Z',steel,ink,2);
            disk(22,4,7.2,body,ink,1.9);
            disk(22,4,5.6,shade,warm,1.8);
            lens(22,4,3.5,warm);
            break;
          case 'aura':case 'reserve':
            path('M13 12L15 3L26 -10L30 -3L26 8L18 15Z',grad(-9,15,rim,shade,body),ink,1.9);
            path('M17 9L19 3L26 -5L26 3L20 10Z',grad(-5,10,white,light,warm),ink,1.3);
            line('M16 14L22 12L26 8',warm,1.9);
            break;
          case 'durability':case 'reinforced':
            path('M10 10L17 -5L29 -4V9L20 17L12 16Z',grad(-5,17,rim,paint,shade),ink,2.2);
            path('M15 10L19 0H26V6L20 12Z',body,null);
            line('M17 9L21 3H25',rim,2.3);
            break;
          case 'repair':case 'medic':
            line('M11 13Q28 18 27 1V-9',ink,7);
            line('M11 13Q28 18 27 1V-9',rim,4.2);
            path('M15 -10L20 -13L26 -8V5L20 9L15 4Z',body,ink,1.6);
            path('M17 -7H24V3L20 6L17 3Z',grad(-7,6,'#bbffdb',light,'#16836f'),null);
            line('M18 -3H23',white,1.5);
            break;
          case 'tempo':
            path('M12 8L17 -5L29 -9V6L21 15L13 15Z',steel,ink,2.1);
            for(let i=0;i<3;i++){
              const d='M'+(16+i*1.6)+' '+(10-5*i)+'l8 -5';
              line(d,ink,4.7);line(d,warm,2.5);
            }
            break;
          case 'control':case 'link':
            path('M10 12L21 3L27 -13L30 -6L27 6L19 15Z',plating,ink,2.1);
            line('M16 12L24 5L28 -6',ice,2.5);
            disk(25,3,4,body,ice,1.8);
            line('M5 -15Q1 -12 4 -9',ice,1.7);
            break;
          case 'execute':
            path('M12 6Q27 4 29 -14Q35 10 16 17Z',grad(-10,16,white,paint,shade),ink,2.2);
            line('M17 11Q25 8 28 1',warm,2.4);
            break;
          case 'opening':
            path('M10 9L16 1L25 -3L30 4L23 14L13 15Z',steel,ink,2.1);
            path('M15 9L24 2L27 6L20 11Z',warm,ink,1.5);
            line('M10 -3L6 1L10 5',warm,2.2);
            break;
          default:
            path('M12 12L20 1L27 0L24 10L17 16Z',plating,ink,2);
            line('M17 10L22 5',ice,2.6);
        }
        if(elite){
          path('M6 19L14 13L22 15L15 21L9 23Z',grad(13,24,'#fff8c6','#e5ac49','#7f4829'),ink,1.7);
          line('M10 19L15 16',body,1.7);
        }
      }));
    }

    // 外部装甲在满级可能盖住后方轮廓，保留镶嵌在主机上的主题识别点。
    function finish(){
      if(skin==='galaxy'){
        const [y,r]=({repair:[7,17],beacon:[-17,13],amplifier:[-8,15],bastion:[4,22],magnetic:[4,14]})[type];
        at(0,y,r/16,1,()=>{
          line('M-13 -3C-22 1 -13 4 0 4C13 4 22 1 13 -3','#201d46b8',2.5);
          line('M-13 -3C-22 1 -13 4 0 4C13 4 22 1 13 -3','#f4cf8e',1.25);
          mirror(()=>star(15,1,2.4,white));
        });
      }else if(skin==='dragon'){
        const y=type==='repair'?-14:type==='magnetic'?-18:-15;
        mirror(()=>at(0,y,1,1,()=>{
          path('M8 3Q14 -2 19 -9L18 -4L23 -8Q21 1 12 6Z',grad(-8,5,'#fff0b8','#f6b954','#af5228'),ink,1.5);
          line('M13 3L18 -1','#fff0ac',1.2);
        }));
      }else if(skin==='rainbow'){
        const y=type==='repair'?-16:type==='beacon'?-7:type==='magnetic'?9:type==='amplifier'?8:6;
        at(0,y,1,1,()=>{
          line('M-11 -2Q0 3 11 -2',ink,5);
          line('M-10 -2Q0 2 10 -2','#ff90ac',2);
          line('M-10 0Q0 4 10 0','#78f2e2',1.8);
        });
      }else if(skin==='elemental'){
        mirror(()=>{
          path('M8 12Q12 1 19 3Q18 12 8 12Z',grad(3,12,'#bfea93','#39a78a'),ink,1.45);
          line('M10 11L16 6','#d0efae',1.3);
        });
      }else if(skin==='mech'&&high){
        mirror(()=>{
          path('M14 -11L19 -16L24 -12L18 -7Z',gold,ink,1.5);
          line('M17 -13L21 -10',body,2.5);
        });
      }
    }

    silhouette();
    foundation();
    equipment();
    c.save();
    if(compact){c.translate(0,-4.2);c.scale(1,.9)}
    ({repair,beacon,amplifier,bastion,magnetic})[type]();
    c.restore();
    feet();
    specialization();
    if(!compact)finish();
  }
  return render;
})();
