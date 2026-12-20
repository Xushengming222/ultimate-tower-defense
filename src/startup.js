// 显示版本号
console.log('终极塔防 V5.8.2');

// 初始化音量控制
function initVolumeControls() {
  // 音乐开关
  const musicToggle = document.getElementById('music-toggle');
  musicToggle.addEventListener('click', () => {
    const enabled = soundManager.toggleMusic();
    if (enabled) {
      musicToggle.classList.remove('muted');
      musicToggle.className = 'fa fa-music audio-toggle';
    } else {
      musicToggle.classList.add('muted');
      musicToggle.className = 'fa fa-music audio-toggle muted';
    }
  });

  // 音效开关
  const sfxToggle = document.getElementById('sfx-toggle');
  sfxToggle.addEventListener('click', () => {
    const enabled = soundManager.toggleSfx();
    if (enabled) {
      sfxToggle.classList.remove('muted');
      sfxToggle.className = 'fa fa-volume-up audio-toggle';
    } else {
      sfxToggle.classList.add('muted');
      sfxToggle.className = 'fa fa-volume-off audio-toggle muted';
    }
  });

  // 音乐音量滑块
  const musicVolume = document.getElementById('music-volume');
  musicVolume.addEventListener('input', () => {
    soundManager.setMusicVolume(parseFloat(musicVolume.value));
  });

  // 音效音量滑块
  const sfxVolume = document.getElementById('sfx-volume');
  sfxVolume.addEventListener('input', () => {
    soundManager.setSfxVolume(parseFloat(sfxVolume.value));
  });

  musicVolume.value=String(soundManager.musicVolume);
  sfxVolume.value=String(soundManager.sfxVolume);
  musicToggle.className=soundManager.musicEnabled?'fa fa-music audio-toggle':'fa fa-music audio-toggle muted';
  sfxToggle.className=soundManager.sfxEnabled?'fa fa-volume-up audio-toggle':'fa fa-volume-off audio-toggle muted';
}

// DOM加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', () => {
  // 初始化音效
  soundManager.init();

  // 初始化游戏
  initGame();

  // 初始化音量控制
  initVolumeControls();

  const versionElement = document.createElement('div');
  versionElement.textContent = 'V5.8.2';
  versionElement.className = 'fixed bottom-2 right-2 text-xs text-gray-400';
  document.body.appendChild(versionElement);
  document.getElementById('boot-message')?.remove();
});
