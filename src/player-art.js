// 技能栏、图鉴、瞄准和战场使用同一组色板。图标采用 48 单位矢量坐标，随面板缩放。
const playerArt=(()=>{
  const tones={
    force:'#ffc567',sky:'#ff9268',earth:'#efb37a',water:'#58e6b7',
    wind:'#5de2e7',ice:'#90caff',life:'#c7a2ff',ultimate:'#ff92ae'
  };
  const symbols={
    force:`<path fill="#d77c2c" d="M5 28l9-12h7l-8 12-1 9zm38-8-9 12h-7l8-12 1-9z"/>
      <path fill="currentColor" d="M24 5h12L25 21h10L14 44l5-17H9z"/>
      <path fill="#fff1bb" d="M24 5h7L18 23h8L14 44l5-17H9z"/>`,
    sky:`<path fill="#dc562f" d="M8 27Q11 20 41 7L30 20l13-7Q33 34 25 40L12 41 6 34Z"/>
      <path fill="#ffb053" d="M8 28L30 15l-7 11 12-6-12 18-10 2-6-6Z"/>
      <path fill="#fff1bd" d="M8 30l6-7 10 1 3 8-6 7H12Z"/>
      <path fill="#ff7841" d="M12 31l4-5 6 2 1 6-6 2-5-2Z"/>
      <path stroke="#ffe2a6" stroke-width="2" d="M9 18L24 8M30 38l9-10"/>`,
    earth:`<path fill="#a8623e" d="M5 31l8-16 10-7 1 12-5 7 5 13-14-2zm22-20 9 6 7 15-6 6-9 2-4-12 6-6Z"/>
      <path fill="currentColor" d="M5 31l8-16 10-7-7 16zm22-20 9 6 7 15-11-8zm-3 17 8-4 5 14Z"/>
      <path fill="#fff1bc" d="M24 4l4 16-5 6 4 17-9-16 5-8z"/>
      <path fill="#e7894a" d="M4 14l1-5 6 1-2 5zm33-5 4-2 3 6-5 1Z"/>`,
    water:`<path fill="#156875" stroke="currentColor" stroke-width="2.2" d="M7 13l17-7 17 7q1 21-17 30Q6 34 7 13Z"/>
      <path fill="#39caae" d="M24 10v29Q10 31 11 16Z"/>
      <path fill="#e2fff7" d="M24 12c-4 6-9 11-9 15a9 9 0 0018 0c0-4-5-9-9-15Z"/>
      <path fill="#16857f" d="M22 21h4v4h4v4h-4v4h-4v-4h-4v-4h4Z"/>`,
    wind:[0,120,240].map(a=>`<g transform="rotate(${a} 24 24)">
      <path fill="currentColor" d="M5 27C2 10 25 0 36 11 24 8 18 14 18 21q-2 7 5 10C14 31 10 21 16 14Q8 18 5 27Z"/>
      <path fill="#dcfffd" d="M9 15Q19 2 33 10Q18 7 9 15Z"/></g>`).join('')+
      '<circle cx="24" cy="24" r="3" fill="#dfffff"/>',
    ice:[0,60,120,180,240,300].map(a=>`<g transform="rotate(${a} 24 24)">
      <path fill="currentColor" d="M24 3l2 4-1 5 5-3v4l-5 3 2 7-3 2-3-2 2-7-5-3V9l5 3-1-5Z"/>
      <path fill="#f5ffff" d="M24 3v20l-2-5Z"/></g>`).join('')+
      '<path fill="#428fdd" stroke="#edffff" stroke-width="2" d="M24 16l7 4v8l-7 4-7-4v-8Z"/><path fill="#e7ffff" d="M24 19l3 5-3 5-3-5Z"/>',
    life:`<path fill="none" stroke="#a47ae8" stroke-width="2.5" d="M14 13L5 23l10 11m19-21 9 10-10 11M12 23h24"/>
      <path fill="currentColor" d="M21 6h6v6l11-2-7 8-2 16-5 10-5-10-2-16-7-8 11 2Z"/>
      <path fill="#faf2ff" d="M24 5l3 10-3 27-3-27Z"/>
      <path fill="#7c4bb1" d="M24 11l4 5-4 5-4-5Z"/>`,
    ultimate:`<circle cx="24" cy="24" r="14" stroke="#e95c83" stroke-width="2" fill="none"/>
      <path fill="currentColor" d="M3 10l16 9 2 12L8 25l8 1-9-6 8 2zm42 0-16 9-2 12 13-6-8 1 9-6-8 2Z"/>
      <path fill="#ffbd76" d="M24 2l5 16 11 6-11 5-5 17-5-17-11-5 11-6Z"/>
      <path fill="#fff0ce" d="M24 8l3 13 8 3-8 3-3 13-3-13-8-3 8-3Z"/>
      <path fill="#e84871" d="M24 17l3 7-3 7-3-7Z"/>`
  };
  function icon(id){
    return `<svg class="skill-glyph skill-glyph-${id}" viewBox="0 0 48 48" aria-hidden="true" focusable="false"
      style="color:${tones[id]}" stroke-linejoin="round" stroke-linecap="round">
      <path fill="currentColor" opacity=".08" d="M0 0h48v15L0 39Z"/>${symbols[id]}</svg>`;
  }
  const tau=Math.PI*2;
  // 只在棋盘内绘制。手机缩放和侧栏折叠时沿用渲染器当前使用的格子尺寸。
  function board(c){
    const {gridOffset,gridSize,cellSize}=gameData;
    c.save();c.translate(gridOffset.x,gridOffset.y);c.scale(cellSize,cellSize);
    c.beginPath();c.rect(0,0,gridSize.width,gridSize.height);c.clip();
    c.lineCap='round';c.lineJoin='round';c.setLineDash([]);
    c.globalCompositeOperation='source-over';
  }
  function aim(c,cell){
    const g=gameData;
    const id=g.isSkySkillActive?'sky':g.isWindSkillActive?'wind':
      g.isEarthSkillActive?'earth':g.isIceSkillActive?'ice':null;
    if(!id)return false;
    const radius=playerTargetRadius(g.playerSkills.find(s=>s.id===id));
    const color=tones[id],thin=Math.max(.038,1.25/g.cellSize);
    board(c);c.translate(cell.x+.5,cell.y+.5);
    c.beginPath();c.arc(0,0,radius,0,tau);
    c.fillStyle=color+'18';c.fill();c.strokeStyle='#081529aa';c.lineWidth=thin*2;c.stroke();
    c.strokeStyle=color;c.lineWidth=thin;c.setLineDash([.24,.14]);c.stroke();c.setLineDash([]);
    c.beginPath();
    for(let i=0;i<4;i++){
      c.rotate(tau/4);c.moveTo(.22,0);c.lineTo(.52,0);c.moveTo(.34,.09);c.lineTo(.24,0);c.lineTo(.34,-.09);
    }
    c.moveTo(.12,0);c.arc(0,0,.12,0,tau);
    c.strokeStyle='#081529';c.lineWidth=thin*3;c.stroke();c.strokeStyle=color;c.lineWidth=thin*1.45;c.stroke();
    if(id==='sky'){
      // 三个落点用实心刻度指示剩余次数，边缘选格时将刻度翻到棋盘内。
      for(let i=0;i<3;i++){
        c.beginPath();c.arc((i-1)*.29,cell.y===0?.76:-.76,.095,0,tau);
        c.fillStyle=i<3-g.skySkillSelections?'#ffd391':'#26364a';c.fill();
        c.lineWidth=thin*.75;c.strokeStyle='#ffe1b3';c.stroke();
      }
    }
    c.restore();return true;
  }

  // 特效只读取一次施法记录，在当前帧按时间重建轨迹。避免向战斗队列塞入装饰粒子。
  function cast(c,e){
    const g=gameData,kind=e.type==='ultimate_wave'?'ultimate':e.kind;
    const t=Math.min(1,Math.max(0,1-e.lifetime/e.maxLifetime));
    if(t>=1)return;
    const quiet=g.displaySettings.reduceFlash;
    const simple=quiet||g.gameSpeed>=8||g.displaySettings.particleQuality==='low'||frontier.detail()<2;
    const u=1-(1-t)**3,fade=(quiet?.58:1)*Math.min(1,(1-t)*(kind==='ultimate'?8:2.7));
    const r=e.radius,color=tones[kind],thin=Math.max(.032,1/g.cellSize);
    function stroke(ink,width,alpha=1){
      c.globalAlpha=alpha*fade;c.strokeStyle=ink;c.lineWidth=Math.max(thin,width);c.stroke();
    }
    function fill(ink,alpha=1){
      c.globalAlpha=alpha*fade;c.fillStyle=ink;c.fill();
    }
    function ring(d,ink,width,alpha=1,a=0,b=tau){
      c.beginPath();c.arc(0,0,d,a,b);stroke(ink,width,alpha);
    }
    function shard(x,y,w,h,ink,alpha=1){
      c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath();
      fill(ink,alpha);
    }
    board(c);
    c.translate(e.x+.5,e.y+.5);
    switch(kind){
      case 'force': {
        // 全体强化只在实际塔位画上升箭羽，合成一个路径完成描边。
        c.beginPath();
        for(const {position:{x,y}} of g.towers){
          const top=y===0?-.16:y-.24-.52*u;
          c.moveTo(x-.24,top+.06);c.lineTo(x,top-.13);c.lineTo(x+.24,top+.06);
          if(!simple){
            c.moveTo(x-.20,top+.24);c.lineTo(x,top+.08);c.lineTo(x+.20,top+.24);
          }
        }
        stroke('#6e3518',.17,.82);stroke('#ffb32e',.106);stroke('#fff3c4',.044);
        if(!simple){
          c.beginPath();
          for(const {position:{x,y}} of g.towers){
            for(const s of [-1,1]){
              c.moveTo(x+.35*s,y+.28-u*.18);c.lineTo(x+.35*s,y-.12-u*.24);
            }
          }
          stroke(color,.044,.72);
        }
        break;
      }
      case 'sky': {
        // 先掠过一条带亮芯的火尾，再让碎片沿落点向外弹开。
        const hit=Math.max(0,(t-.21)/.79),d=Math.sqrt(hit);
        ring(r,color,.045,.56);
        if(t<.58){
          const lean=e.x>g.gridSize.width-3?-.62:.62;
          c.save();c.rotate(e.y<2?Math.PI-lean:lean);
          c.translate(0,-4.1*Math.max(0,1-t/.21)**1.4);
          const tail=3.9*(1-t/.58),a=1-hit*1.8;
          c.beginPath();c.moveTo(-.37,.06);c.quadraticCurveTo(-.43,-.64,.12,-tail);
          c.lineTo(.18,-tail*.4);c.lineTo(.52,-tail*.76);c.lineTo(.34,.08);c.closePath();
          fill('#ec5430',a*.8);
          c.beginPath();c.moveTo(-.23,.02);c.lineTo(.02,-tail*.79);c.lineTo(.24,.05);c.closePath();fill('#ffbc52',a);
          c.beginPath();c.moveTo(-.27,-.19);c.lineTo(-.06,-.36);c.lineTo(.24,-.18);
          c.lineTo(.30,.09);c.lineTo(.04,.30);c.lineTo(-.22,.2);c.closePath();
          fill('#ff9042',a);stroke('#ffebad',.078,a);shard(-.06,-.06,.12,.17,'#fff0b1',a);
          c.restore();
        }
        if(hit>0){
          ring(r*d,'#fc6b39',.2*(1-d),.8);ring(r*d*.91,'#ffe2a1',.055,.92);
          const count=simple?7:15;
          for(let i=0;i<count;i++){
            c.rotate(tau/count);
            const dist=d*(1.05+.5*Math.cos(i*2.3));
            c.beginPath();c.moveTo(dist*.7,0);c.lineTo(dist+.15,.07);c.lineTo(dist,.015);c.lineTo(dist,-.072);
            fill(i%3?'#ffc15e':'#ff8858',.94);
          }
        }
        break;
      }
      case 'earth': {
        const n=simple?6:10,reach=r*(1-(1-t)**2);
        ring(reach,'#e6a263',.072,.58);
        c.beginPath();
        for(let i=0;i<n;i++){
          c.rotate(tau/n);
          const d=reach*(.82+.14*Math.cos(i*7)),side=i%2?1:-1;
          c.moveTo(.08,0);c.lineTo(d*.24,.08*side);c.lineTo(d*.31,-.13*side);
          c.lineTo(d*.48,.14*side);c.lineTo(d*.58,-.08*side);c.lineTo(d*.8,.11*side);c.lineTo(d,0);
          if(!simple){c.moveTo(d*.48,.14*side);c.lineTo(d*.54,.34*side);c.lineTo(d*.68,.44*side)}
        }
        stroke('#421f23',.174,.88);stroke('#fa8942',.085,.95);stroke('#ffe5ae',.034,.92);
        for(let i=0;i<n;i++){
          c.rotate(tau/n);
          const x=reach*(.58+.21*Math.sin(7*i)),y=.25*Math.sin(t*Math.PI);
          const z=(.10+(i%3)*.055)*Math.sin(t*Math.PI);
          c.beginPath();c.moveTo(x-z,y);c.lineTo(x,y-z);c.lineTo(x+z,y-.4*z);
          c.lineTo(x+.58*z,y+z);c.lineTo(x-.64*z,y+.8*z);c.closePath();fill('#945237');stroke(color,.038);
          c.beginPath();c.moveTo(x-z,y);c.lineTo(x,y-z);c.lineTo(x+z,y-.4*z);c.lineTo(x,y+.27*z);fill('#f1b16c');
        }
        break;
      }
      case 'wind': {
        // 宽度渐收的弧带和向心的尖端表现牵引方向。
        const count=simple?3:5,d=r*(1-.79*t),reach=Math.min(d,8);
        c.rotate(t*4.2);
        for(let i=0;i<count;i++){
          c.rotate(tau/count);
          c.beginPath();c.moveTo(d,0);
          c.bezierCurveTo(d*.66,-.45*reach,-.12*d,-.52*reach,.12,-.12);
          c.bezierCurveTo(.1*d,-.42*reach,.61*d,-.36*reach,d,0);c.closePath();
          fill('#26c4c9',.38);stroke('#8cefe5',.027,.62);
          // 箭头沿弧带中线移动，用曲线切线确定朝向。
          const a=(t*1.6+i/count)%1,b=1-a;
          const x=d*(b*b*b+1.905*b*b*a-.03*b*a*a)+.12*a*a*a;
          const y=-reach*(1.215*b*b*a+1.41*b*a*a)-.12*a*a*a;
          const dx=d*(-.365*b*b-1.29*b*a+.01*a*a)+.12*a*a;
          const dy=reach*(-.405*b*b-.13*b*a+.47*a*a)-.12*a*a;
          c.save();c.translate(x,y);c.rotate(Math.atan2(-dy,-dx));
          c.beginPath();c.moveTo(.19,-.095);c.lineTo(-.16,0);c.lineTo(.19,.095);c.lineTo(.08,0);
          fill('#cbfff1',.94);c.restore();
        }
        for(let i=0;i<3;i++)ring(.23+(1-t)*.34,color,.095,.86,t*2+i*tau/3,t*2+i*tau/3+1.55);
        break;
      }
      case 'ice': {
        const d=r*Math.sqrt(u),arm=Math.min(d,5.1);
        ring(d,'#85cdff',.054,.62);
        c.rotate(-Math.PI/6);
        c.beginPath();
        for(let i=0;i<6;i++){
          c.rotate(tau/6);c.moveTo(.1,0);c.lineTo(arm,0);
          for(let j=simple?2:1;j<=2;j++){
            const p=arm*(.18+j*.245);
            c.moveTo(p+arm*.14,-arm*.13);c.lineTo(p,0);c.lineTo(p+arm*.14,arm*.13);
          }
        }
        stroke('#4a9dec',.135,.46);stroke('#e0fdff',.042,.88);
        for(let i=0;i<6;i++){
          c.rotate(tau/6);const p=.3+.2*u;
          c.beginPath();c.moveTo(.08,0);c.lineTo(p,-.13);c.lineTo(p+.29,0);c.lineTo(p,.13);c.closePath();
          fill('#5eabff',.88);stroke('#d6faff',.032,.94);
          c.beginPath();c.moveTo(.08,0);c.lineTo(p,-.13);c.lineTo(p+.29,0);fill('#d9fbff');
          if(!simple){
            const drift=arm*(.58+.2*Math.sin(i*8));
            shard(drift,.41+.3*u,.064,.16,'#dffcff',.87);
            shard(arm*.85,-.32,.054,.115,'#88d9ff');
          }
        }
        shard(0,0,.15,.19,'#f3ffff');
        break;
      }
      case 'water': {
        const d=.48+.62*u;
        ring(.56+.79*t,'#70e5fd',.05,.69);
        c.beginPath();c.moveTo(0,-d);c.lineTo(.82*d,-.64*d);
        c.quadraticCurveTo(.86*d,.53*d,0,d);c.quadraticCurveTo(-.86*d,.53*d,-.82*d,-.64*d);c.closePath();
        fill('#1fc1b9',.16);stroke('#4ad8bc',.11,.68);stroke('#c9fff3',.042,.95);
        c.beginPath();
        for(const s of [-1,1]){
          const x=s*(.57+.49*u),y=.32-.68*t;
          c.moveTo(x-.12,y);c.lineTo(x+.12,y);c.moveTo(x,y-.12);c.lineTo(x,y+.12);
        }
        stroke('#94ffcc',.081);
        if(!simple)for(let i=0;i<3;i++)ring(.68+.47*u,'#b4ffec',.062,.82,i*tau/3+t*2,i*tau/3+t*2+.75);
        break;
      }
      case 'life': {
        // 判决落剑跟随每次实际命中，透明光柱在目标上方收束。
        if(e.y<1.8)c.rotate(e.x>g.gridSize.width/2?-Math.PI/2:Math.PI/2);
        const a=1-t,w=.25*a+.05;
        c.beginPath();c.moveTo(-w*1.45,-4.4);c.lineTo(w*1.45,-4.4);c.lineTo(.08,.12);c.lineTo(-.08,.12);c.closePath();
        if(!simple){
          const grad=c.createLinearGradient(0,-4.4,0,0);
          grad.addColorStop(0,'#a86bff00');grad.addColorStop(1,'#c18aff');
          fill(grad,.48);
        }
        c.beginPath();c.moveTo(0,-2.45*a);c.lineTo(0,.04);stroke('#bf80ff',.15*a,.83);stroke('#fff1ff',.048,.94);
        const y=-1.2-.85*a;
        c.beginPath();c.moveTo(-.33,y-.09);c.lineTo(0,y);c.lineTo(.33,y-.09);stroke('#e7c6ff',.082,.96);
        shard(0,y,.085,.21,'#fff6ff');
        ring(r*(.5+.67*u),color,.053,.92);
        for(let i=0;i<4;i++){c.rotate(tau/4);shard(r*(.52+.67*u),0,.14,.065,'#efdfff')}
        break;
      }
      case 'ultimate': {
        // 三道波的前缘跟随结算位置，弧带仅向后拖尾。
        const h=g.gridSize.height,wave=e.wave||0;
        c.translate((e.targetX-e.x)*t,-.5);
        const ink=['#ff976f','#ff6f93','#cf8cff'][wave]||color;
        const pulse=.65+.18*Math.sin(t*8+wave);
        c.beginPath();c.moveTo(-.25,0);
        c.bezierCurveTo(.14,h*.27,.14,h*.73,-.25,h);
        c.bezierCurveTo(-pulse*1.4,h*.75,-pulse*1.4,h*.25,-.25,0);
        fill(ink,.23);
        c.beginPath();c.moveTo(-.25,0);c.bezierCurveTo(.14,h*.27,.14,h*.73,-.25,h);
        stroke(ink,.26,.52);stroke('#ffefd2',.06,.98);
        for(let i=0;i<h;i+=simple?2:1){
          const y=i+.5,w=.55+.55*Math.sin(i*4+t*14)+.57;
          c.beginPath();c.moveTo(-.22,y-.08);c.lineTo(-w,y);c.lineTo(-.22,y+.08);c.closePath();fill(ink,.56);
          if(!simple)shard(-w,y,.17,.045,'#ffe1a6',.94);
        }
        c.translate(-.04,h*.5);
        shard(0,0,.46,1.28,ink,.82);shard(0,0,.84,.17,'#ffc988');
        shard(0,0,.22,.84,'#fff4ce');shard(0,0,.095,.27,ink);
        break;
      }
    }
    c.restore();
  }
  return {icon,tones,aim,cast};
})();
