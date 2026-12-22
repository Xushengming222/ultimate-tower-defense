// 显示版本号
console.log('终极塔防 V9.0.0');

// 初始化音量控制
function initVolumeControls() {
  const audio=soundManager,controls=[];
  document.getElementById('pause-tools').insertAdjacentHTML('beforeend',
    '<details id="pause-audio" name="pause-sections"><summary>声音设置</summary><div class="mixer"></div></details>');
  for(const panel of document.querySelectorAll('.mixer')){
    for(const [key,name] of Object.entries({masterVolume:'总音量',musicVolume:'音乐',sfxVolume:'音效',muted:'全部静音',importantOnly:'只听重要提示'})){
      const label=document.createElement('label'),input=document.createElement('input');
      label.textContent=name;
      input.dataset.audio=key;
      if(typeof audio[key]==='number'){
        Object.assign(input,{type:'range',min:0,max:1,step:.01});
        label.append(input,document.createElement('output'));
      }else{
        input.type='checkbox';label.append(input);
      }
      input.oninput=()=>{
        audio.set(key,input.type==='checkbox'?input.checked:input.valueAsNumber);
        if(input.type==='range' && key!=='masterVolume' && input.valueAsNumber>0)audio.set(key==='musicVolume'?'musicEnabled':'sfxEnabled',true);
      };
      input.onchange=()=>audio.playSound('buttonClickSound');
      panel.append(label);controls.push(input);
    }
  }
  const channels=['music','sfx'].map(id=>{
    const icon=document.getElementById(id+'-toggle'),slider=document.getElementById(id+'-volume');
    const name=id==='music'?'音乐':'音效';
    icon.tabIndex=0;icon.setAttribute('role','button');icon.setAttribute('aria-label',name+'开关');
    slider.setAttribute('aria-label',name+'音量');slider.step=.01;
    icon.onclick=()=>audio.set(id+'Enabled',!audio[id+'Enabled']);
    icon.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();icon.click()}};
    slider.oninput=()=>{
      audio.set(id+'Volume',slider.valueAsNumber);
      if(slider.valueAsNumber>0 && !audio[id+'Enabled'])audio.set(id+'Enabled',true);
    };
    return {id,icon,slider,name};
  });
  audio.syncControls=()=>{
    for(const input of controls){
      const key=input.dataset.audio;
      if(input.type==='checkbox')input.checked=audio[key];
      else{
        input.value=audio[key];
        const off=key!=='masterVolume' && !audio[key.replace('Volume','Enabled')];
        input.nextSibling.textContent=off?'已关':Math.round(audio[key]*100)+'%';
      }
    }
    for(const {id,icon,slider,name} of channels){
      const enabled=audio[id+'Enabled'];
      icon.setAttribute('aria-pressed',String(enabled));
      icon.classList.toggle('muted',!enabled || audio.muted);
      if(id==='sfx'){icon.classList.toggle('fa-volume-up',enabled);icon.classList.toggle('fa-volume-off',!enabled)}
      slider.value=audio[id+'Volume'];
      const volume=Math.round(slider.valueAsNumber*100)+'%';
      const suffix=audio.muted?'（全部静音）':!enabled?'（已关闭）':'';
      icon.title=(enabled?'关闭':'开启')+name+suffix;
      slider.title=name+'音量 '+volume+suffix;
      slider.setAttribute('aria-valuetext',volume+suffix);
      slider.style.setProperty('--volume',volume);
    }
  };
  audio.syncControls();
}

// DOM加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', () => {
  // 初始化音效
  soundManager.init();

  // 初始化游戏
  initGame();

  // 初始化音量控制
  initVolumeControls();
  fieldOps.init();
  frontier.init();
  recruitment.init();campaign.init();command.init();

  const versionElement = document.createElement('div');
  versionElement.textContent = 'V9.0.0';
  versionElement.className = 'fixed bottom-2 right-2 text-xs text-gray-400';
  document.body.appendChild(versionElement);
  document.getElementById('boot-message')?.remove();
});
