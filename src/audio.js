// 音高为 MIDI 音符编号。每曲四段，低音、旋律和鼓点共用音频时钟。
const scores={
  menu:{step:.36,bass:[50,46,53,48],lead:[69,0,72,74,0,76,72,0,65,69,0,72,0,69,65,0,69,72,77,0,76,0,72,69,67,0,64,67,72,0,0,0]},
  battle:{step:.235,bass:[38,41,34,36],lead:[62,69,65,69,74,0,72,69,65,72,69,72,77,0,76,72,58,65,62,65,70,0,69,65,60,67,64,67,72,74,72,67]},
  danger:{step:.2,bass:[38,38,34,33],lead:[62,0,57,0,65,0,57,60,62,0,57,0,65,0,69,0,58,0,53,0,62,0,65,0,57,0,52,0,61,0,64,0]},
  boss:{step:.18,bass:[38,39,34,33],lead:[50,50,0,57,50,62,0,57,51,51,0,58,51,63,62,58,46,46,0,53,46,58,0,53,45,52,57,0,61,0,57,52]},
  draft:{step:.42,bass:[46,48,50,53],lead:[74,77,81,0,0,77,0,0,76,79,84,0,0,79,0,0,77,81,86,0,84,81,0,0,72,77,81,0,79,0,77,0]}
};
const soundPatterns={
  buttonClickSound:[[520,.045,'sine',.12,0,80]],
  towerPlaceSound:[[260,.08,'triangle',.18,0,180],[520,.1,'sine',.12,.06,120]],
  towerUpgradeSound:[[392,.08,'triangle',.15,0,120],[587,.1,'triangle',.16,.07,180],[784,.13,'sine',.13,.14,220]],
  enemyHitSound:[[150,.035,'square',.045,0,-50]], enemyDieSound:[[360,.08,'triangle',.08,0,-160]],
  shieldHitSound:[[95,.12,'sawtooth',.1,0,45]], unfreezeSound:[[300,.08,'sine',.08,0,180],[600,.12,'sine',.06,.07,220]],
  armorAlert:[[294,.08,'triangle',.17,0,-80],[196,.17,'triangle',.13,.1,-65]],
  alertSound:[[330,.13,'square',.08,0,100],[660,.17,'square',.06,.16,120]],
  waveStartSound:[[392,.12,'triangle',.08,0,120],[523,.16,'triangle',.07,.11,160]],
  bossAlertSound:[[110,.2,'sawtooth',.1,0,35],[165,.22,'sawtooth',.08,.17,55],[220,.3,'square',.06,.35,80]],
  coreDamageSound:[[82,.16,'sawtooth',.13,0,-35]], skillSound:[[260,.08,'sine',.08,0,180],[520,.12,'sine',.07,.06,260],[780,.16,'sine',.05,.14,300]],
  gameOverSound:[[220,.2,'sawtooth',.11,0,-50],[147,.25,'sawtooth',.09,.18,-40],[98,.38,'sine',.07,.4,-30]],
  victorySound:[[523,.1,'triangle',.08,0,80],[659,.1,'triangle',.08,.09,80],[784,.14,'triangle',.09,.18,110],[1047,.24,'sine',.08,.31,150]],
  sellSound:[[659,.11,'sine',.1,0,-130],[392,.15,'triangle',.1,.09,-75]],
  cannon:[[145,.095,'triangle',.11,0,-95]],
  beam:[[770,.085,'sine',.054,0,-465]],
  shot:[[360,.05,'triangle',.07,0,-200]],
  frost:[[920,.1,'sine',.04,0,225]],
  pulse:[[185,.12,'sine',.075,0,245]]
};
const gunSounds={laser:'beam',prism:'beam',electro:'pulse',magnetic:'pulse',shockwave:'pulse',ice:'frost',storm:'frost',
  titan:'cannon',howitzer:'cannon',sniper:'cannon',rocket:'cannon'};
const ambientSfx=new Set(['enemyHitSound','enemyDieSound','shieldHitSound','unfreezeSound','shot','pulse','frost','beam','cannon']);
const audioDefaults={musicEnabled:true,sfxEnabled:true,muted:false,importantOnly:false,masterVolume:.8,musicVolume:.32,sfxVolume:.62};
const soundManager={
  ...audioDefaults,context:null,unlocked:false,musicTimer:null,scene:'',voices:0,lastPlayed:new Map(),
  init(){
    try{
      const saved=JSON.parse(localStorage.getItem('td.audioSettings')||'{}');
      for(const [k,v] of Object.entries(audioDefaults)){
        if(typeof v==='boolean' && typeof saved[k]==='boolean')this[k]=saved[k];
        if(typeof v==='number' && Number.isFinite(saved[k]))this[k]=Math.min(1,Math.max(0,saved[k]));
      }
    }catch{}
    const unlock=event=>{
      if(!event.isTrusted)return;
      if(this.context?.state==='running' || this.muted || (!this.musicEnabled && !this.sfxEnabled))return;
      this.unlocked=true;
      this.ensureContext();
      this.context?.resume().catch(()=>{});
      this.playBackgroundMusic();
    };
    for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlock,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.pauseBackgroundMusic();this.context?.suspend().catch(()=>{})}
      else if(this.unlocked){this.context?.resume().catch(()=>{});this.playBackgroundMusic()}
    });
  },
  ensureContext(){
    if(this.context)return this.context;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return null;
    try{
      const c=new Audio();
      this.master=c.createGain();this.musicGain=c.createGain();this.sfxGain=c.createGain();
      this.musicGain.connect(this.master);this.sfxGain.connect(this.master);this.master.connect(c.destination);
      this.context=c;
      this.master.gain.value=this.muted?0:this.masterVolume;
      this.musicGain.gain.value=this.musicEnabled?this.musicVolume:0;
      this.sfxGain.gain.value=this.sfxEnabled?this.sfxVolume:0;
    }catch{return null}
    return this.context;
  },
  set(key,value){
    this[key]=typeof audioDefaults[key]==='number'?Math.max(0,Math.min(1,Number(value)||0)):!!value;
    try{localStorage.setItem('td.audioSettings',JSON.stringify(Object.fromEntries(Object.keys(audioDefaults).map(k=>[k,this[k]]))))}catch{}
    if(this.context){
      const t=this.context.currentTime;
      this.master.gain.setTargetAtTime(this.muted?0:this.masterVolume,t,.012);
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled?this.sfxVolume:0,t,.012);
      this.musicGain.gain.setTargetAtTime(this.musicEnabled?this.musicVolume:0,t,.025);
    }
    if(!this.muted && (this.sfxEnabled||this.musicEnabled) && !this.context && navigator.userActivation?.isActive){
      this.unlocked=true;
      this.ensureContext()?.resume().catch(()=>{});
    }
    if(this.muted||!this.musicEnabled)this.pauseBackgroundMusic();
    else this.playBackgroundMusic();
    this.syncControls?.();
    return this[key];
  },
  toggleMusic(){return this.set('musicEnabled',!this.musicEnabled)},
  toggleSfx(){return this.set('sfxEnabled',!this.sfxEnabled)},
  setMusicVolume(v){this.set('musicVolume',v)},
  setSfxVolume(v){this.set('sfxVolume',v)},
  tone(f,d,type,level,delay,music,slide=0){
    const c=this.context,start=c.currentTime+Math.max(0,delay),osc=c.createOscillator(),gain=c.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,start);
    if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),start+d);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(level,start+Math.min(.025,d*.17));
    gain.gain.exponentialRampToValueAtTime(.0001,start+d);
    osc.connect(gain);gain.connect(music?this.musicGain:this.sfxGain);
    if(!music){this.voices++;osc.onended=()=>{this.voices--}}
    osc.start(start);osc.stop(start+d+.01);
  },
  playSound(id){
    if(!this.sfxEnabled || !this.unlocked || this.muted || !this.sfxVolume || !this.masterVolume ||
       this.context?.state!=='running' || document.hidden)return;
    const minor=ambientSfx.has(id),pattern=soundPatterns[id];
    if(!pattern || (minor && this.importantOnly) || this.voices+pattern.length>(minor?6:14))return;
    const now=performance.now(),gap=minor?(gameData.gameSpeed>=4?180:95):75;
    if(now-(this.lastPlayed.get(id)??-Infinity)<gap)return;
    this.lastPlayed.set(id,now);
    for(const [f,d,t,v,o,s] of pattern)this.tone(f,d,t,v,o,false,s);
  },
  track(){
    if(['victory','game-over'].includes(gameData.gameState))return '';
    if(gameData.gameState!=='game')return 'menu';
    return gameData.rogue?.offer?'draft':gameData.currentBoss?'boss':gameData.coreHealth<=25?'danger':'battle';
  },
  playBackgroundMusic(){
    if(!this.unlocked||!this.musicEnabled||this.muted||document.hidden||this.musicTimer||!this.track())return;
    const c=this.ensureContext();
    if(!c)return;
    c.resume().catch(()=>{});
    this.musicGain.gain.setTargetAtTime(this.musicVolume,c.currentTime,.045);
    const hz=n=>440*2**((n-69)/12);
    const tick=()=>{
      const scene=this.track();
      if(!scene){this.pauseBackgroundMusic();return}
      if(c.state!=='running')return;
      if(scene!==this.scene){this.scene=scene;this.nextBeat=c.currentTime;this.beat=0}
      const {step,bass,lead}=scores[scene],combat=scene==='battle'||scene==='boss'||scene==='danger';
      // 后台或卡顿恢复后跳过过期音符，禁止积压后集中播放。
      if(this.nextBeat<c.currentTime-.1)this.nextBeat=c.currentTime;
      while(this.nextBeat<c.currentTime+.12){
        const i=this.beat++%32,offset=this.nextBeat-c.currentTime;
        const root=hz(bass[i>>3]);
        if(i%4===0)this.tone(root,step*3.8,'sine',.115,offset,true);
        if(lead[i])this.tone(hz(lead[i]),step*(combat?1.45:2.75),combat?'triangle':'sine',.065,offset,true);
        if(combat && (i%4===0 || scene==='boss' && i%8===3))this.tone(130,.13,'sine',.14,offset,true,-88);
        if(combat&&!gameData.isPaused&&(gameData.monsters.length>=32||gameData.coreHealth<=35)){
          if(i%4===2)this.tone(root*2,step*.76,'triangle',.045,offset,true);
          if(i%8===7)this.tone(190,.09,'sine',.09,offset,true,-125);
        }
        if(!combat && i%8===2)this.tone(root*1.5,step*4,'triangle',.036,offset,true);
        this.nextBeat+=step;
      }
    };
    this.musicTimer=setInterval(tick,65);tick();
  },
  pauseBackgroundMusic(){
    clearInterval(this.musicTimer);this.musicTimer=null;this.scene='';
    if(this.context)this.musicGain.gain.setTargetAtTime(0,this.context.currentTime,.025);
  }
};
