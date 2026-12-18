// 同步创建界面，以便直接通过 file:// 打开游戏。
const gameControls = isMobileVersion ? String.raw`
        <div class="flex items-center gap-2" style="z-index: 150; position: relative;">
          <button id="pause-btn" class="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded-lg btn-3d transition-all text-sm" style="z-index: 151; position: relative; min-width: 50px;">
            暂停
          </button>
          <div class="speed-control-container" style="display: inline-flex; align-items: center; gap: 4px; z-index: 151; position: relative;">
            <button id="speed-btn" class="bg-green-600 hover:bg-green-500 text-white px-2 py-1 rounded-lg btn-3d transition-all text-sm" style="z-index: 152; position: relative; min-width: 60px;">
              1.0x
            </button>
            <input type="range" id="speed-slider" class="speed-slider" min="0.1" max="16" step="0.1" value="1" style="width: 60px; height: 6px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.2); border-radius: 3px; cursor: pointer; z-index: 152; position: relative;">
          </div>
          <button id="next-wave-btn" class="bg-accent hover:bg-amber-500 text-white px-3 py-1 rounded-lg btn-3d transition-all text-sm" style="z-index: 151; position: relative; min-width: 60px;">
            下一波
          </button>
          <button id="back-to-menu-btn" class="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded-lg btn-3d transition-all text-sm" style="z-index: 151; position: relative; min-width: 70px;">
            返回
          </button>
        </div>
      </div>

      <div class="game-content" style="position: absolute; top: 195px; left: 0; width: 100%; height: calc(100% - 255px); display: block; z-index: 5;">
        <div class="map-container" style="width: 100%; height: 100%; overflow: auto; display: block; -webkit-overflow-scrolling: touch;">
          <canvas id="game-canvas" style="display: block; z-index: 10; pointer-events: auto;"></canvas>
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="mobile-bottom-buttons" style="position: absolute; bottom: 0; left: 0; width: 100%; height: 60px; background-color: rgba(15, 23, 42, 0.9); display: flex; justify-content: space-around; align-items: center; z-index: 1000; border-top: 1px solid rgba(255, 255, 255, 0.1); pointer-events: auto;">
        <button class="mobile-panel-btn" id="mobile-tower-btn" style="flex: 1; height: 100%; background: transparent; border: none; color: white; font-size: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; pointer-events: auto; cursor: pointer;">
          <i class="fa fa-cube" style="font-size: 20px;"></i>
          <span>建筑</span>
        </button>
        <button class="mobile-panel-btn" id="mobile-skill-btn" style="flex: 1; height: 100%; background: transparent; border: none; color: white; font-size: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; pointer-events: auto; cursor: pointer;">
          <i class="fa fa-bolt" style="font-size: 20px;"></i>
          <span>建筑技能</span>
        </button>
        <button class="mobile-panel-btn" id="mobile-player-skill-btn" style="flex: 1; height: 100%; background: transparent; border: none; color: white; font-size: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; pointer-events: auto; cursor: pointer;">
          <i class="fa fa-magic" style="font-size: 20px;"></i>
          <span>玩家技能</span>
        </button>
      </div>

      <!-- 建筑选择弹窗 -->
      <div class="mobile-panel hidden" id="mobile-tower-panel" style="position: absolute; bottom: 60px; left: 0; width: 100%; height: 70vh; background-color: rgba(15, 23, 42, 0.98); z-index: 200; border-top: 2px solid rgba(59, 130, 246, 0.5); overflow-y: auto; box-sizing: border-box; top: auto;">
        <div class="mobile-panel-header" style="position: sticky; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: 15px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); background-color: rgba(15, 23, 42, 0.98); z-index: 10;">
          <h3 style="color: white; font-size: 18px; margin: 0;">选择建筑</h3>
          <button class="mobile-panel-close" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer;">✕</button>
        </div>
        <div class="tower-selection" id="tower-selection" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; padding: 15px 15px 15px 15px; width: 100%; box-sizing: border-box; margin-top: 60px;"></div>
      </div>

      <!-- 建筑技能弹窗 -->
      <div class="mobile-panel hidden" id="mobile-skill-panel" style="position: absolute; bottom: 60px; left: 0; width: 100%; height: 70vh; background-color: rgba(15, 23, 42, 0.98); z-index: 200; border-top: 2px solid rgba(16, 185, 129, 0.5); overflow-y: auto; box-sizing: border-box; top: auto;">
        <div class="mobile-panel-header" style="position: sticky; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: 15px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); background-color: rgba(15, 23, 42, 0.98); z-index: 10;">
          <h3 style="color: white; font-size: 18px; margin: 0;">建筑技能</h3>
          <button class="mobile-panel-close" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer;">✕</button>
        </div>
        <div class="skill-selection" id="skill-selection" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; padding: 15px 15px 15px 15px; width: 100%; box-sizing: border-box; margin-top: 60px;"></div>
      </div>

      <!-- 玩家技能弹窗 -->
      <div class="mobile-panel hidden" id="mobile-player-skill-panel" style="position: absolute; bottom: 60px; left: 0; width: 100%; height: 70vh; background-color: rgba(15, 23, 42, 0.98); z-index: 200; border-top: 2px solid rgba(239, 68, 68, 0.5); overflow-y: auto; box-sizing: border-box; top: auto;">
        <div class="mobile-panel-header" style="position: sticky; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: 15px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); background-color: rgba(15, 23, 42, 0.98); z-index: 10;">
          <h3 style="color: white; font-size: 18px; margin: 0;">玩家技能</h3>
          <button class="mobile-panel-close" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer;">✕</button>
        </div>
        <div class="player-skills" id="player-skills" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; padding: 15px 15px 15px 15px; width: 100%; box-sizing: border-box; margin-top: 60px;"></div>
      </div>

      <!-- 波数通知 -->
      <div class="wave-notification" id="wave-notification">第1波</div>

      <!-- Boss血条 -->
      <div class="boss-health-bar hidden" id="boss-health-bar">
        <div class="boss-health-fill" id="boss-health-fill" style="width: 100%;"></div>
      </div>
      <div class="boss-health-text hidden" id="boss-health-text">BOSS: 100000/100000</div>
` : String.raw`
        <div class="flex items-center gap-4">
          <button id="pause-btn" class="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg btn-3d transition-all">
            暂停
          </button>
          <div class="speed-control-container" style="display: inline-flex; align-items: center; gap: 8px;">
            <button id="speed-btn" class="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg btn-3d transition-all">
              速度: 1.0x
            </button>
            <input type="range" id="speed-slider" class="speed-slider" min="0.1" max="16" step="0.1" value="1" style="width: 100px; height: 6px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.2); border-radius: 3px; cursor: pointer;">
          </div>
          <button id="next-wave-btn" class="bg-accent hover:bg-amber-500 text-white px-4 py-2 rounded-lg btn-3d transition-all">
            下一波
          </button>
          <button id="back-to-menu-btn" class="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg btn-3d transition-all">
            返回主菜单
          </button>
        </div>
      </div>

      <div class="game-content" style="position: absolute; top: 60px; left: 0; width: 100%; height: calc(100% - 60px); display: flex;">
        <div class="skill-selection-container" id="skill-selection-container" style="width: 220px; transition: all 0.3s ease;">
          <div class="skill-selection-toggle" id="skill-selection-toggle">
            <i class="fa fa-chevron-right" id="skill-toggle-icon"></i>
          </div>
          <div class="skill-selection" id="skill-selection" style="width: 100%; padding: 10px; background-color: rgba(15, 23, 42, 0.8); overflow-y: auto; z-index: 20;"></div>
        </div>

        <div class="map-container" style="flex: 1; position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center;">
          <canvas id="game-canvas" width="1200" height="800"></canvas>
        </div>

        <div class="tower-selection-container" id="tower-selection-container" style="width: 220px; transition: all 0.3s ease;">
          <div class="tower-selection-toggle" id="tower-selection-toggle">
            <i class="fa fa-chevron-left" id="toggle-icon"></i>
          </div>
          <div class="tower-selection" id="tower-selection" style="width: 100%; padding: 10px; background-color: rgba(15, 23, 42, 0.8); overflow-y: auto; z-index: 20;"></div>
        </div>
      </div>

      <!-- 波数通知 -->
      <div class="wave-notification" id="wave-notification">第1波</div>

      <!-- Boss血条 -->
      <div class="boss-health-bar hidden" id="boss-health-bar">
        <div class="boss-health-fill" id="boss-health-fill" style="width: 100%;"></div>
      </div>
      <div class="boss-health-text hidden" id="boss-health-text">BOSS: 100000/100000</div>

      <!-- 玩家技能栏 -->
      <div class="player-skills-container" id="player-skills-container" style="position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 1000;">
        <button class="player-skills-toggle" id="player-skills-toggle" style="padding: 12px 24px; background-color: rgba(239, 68, 68, 0.95); border: 2px solid rgba(239, 68, 68, 0.8); border-radius: 8px; cursor: pointer; color: white; font-weight: bold; font-size: 16px; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4); transition: all 0.3s ease; z-index: 1001;">
          玩家技能
        </button>
        <div class="player-skills hidden" id="player-skills" style="position: absolute; bottom: 60px; left: 50%; transform: translateX(-50%); width: 900px; max-width: 90vw; height: 250px; background-color: rgba(15, 23, 42, 0.98); overflow-y: auto; display: flex; flex-wrap: wrap; padding: 15px; gap: 12px; align-content: flex-start; border: 2px solid rgba(239, 68, 68, 0.5); border-radius: 10px; box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.5); z-index: 1000;"></div>
      </div>
`;

document.body.insertAdjacentHTML("beforeend", String.raw`
  <!-- 音频元素 -->
  <audio id="bgMusic" loop preload="auto">
    <source src="https://example.com/background-music.mp3" type="audio/mpeg">
  </audio>
  <audio id="buttonClickSound" preload="auto">
    <source src="https://example.com/button-click.mp3" type="audio/mpeg">
  </audio>
  <audio id="towerPlaceSound" preload="auto">
    <source src="https://example.com/tower-place.mp3" type="audio/mpeg">
  </audio>
  <audio id="towerUpgradeSound" preload="auto">
    <source src="https://example.com/tower-upgrade.mp3" type="audio/mpeg">
  </audio>
  <audio id="enemyHitSound" preload="auto">
    <source src="https://example.com/enemy-hit.mp3" type="audio/mpeg">
  </audio>
  <audio id="enemyDieSound" preload="auto">
    <source src="https://example.com/enemy-die.mp3" type="audio/mpeg">
  </audio>
  <audio id="shieldHitSound" preload="auto">
    <source src="https://example.com/shield-hit.mp3" type="audio/mpeg">
  </audio>
  <audio id="gameOverSound" preload="auto">
    <source src="https://example.com/game-over.mp3" type="audio/mpeg">
  </audio>
  <audio id="victorySound" preload="auto">
    <source src="https://example.com/victory.mp3" type="audio/mpeg">
  </audio>
  <div class="game-container">
    <!-- 主菜单 -->
    <div class="menu-screen" id="menu-screen">
      <div class="menu-title-container">
        <h1 class="menu-title">终极塔防</h1>
        <div class="title-decoration"></div>
        <div class="floating-icon" style="position: absolute; top: -30px; left: -50px; font-size: 40px; color: #3B82F6; opacity: 0.6;">
          <i class="fa fa-shield"></i>
        </div>
        <div class="floating-icon" style="position: absolute; top: -20px; right: -60px; font-size: 35px; color: #10B981; opacity: 0.6; animation-delay: 1s;">
          <i class="fa fa-bolt"></i>
        </div>
        <div class="floating-icon" style="position: absolute; bottom: -40px; left: -40px; font-size: 30px; color: #F59E0B; opacity: 0.6; animation-delay: 2s;">
          <i class="fa fa-star"></i>
        </div>
        <div class="floating-icon" style="position: absolute; bottom: -30px; right: -50px; font-size: 38px; color: #8B5CF6; opacity: 0.6; animation-delay: 0.5s;">
          <i class="fa fa-magic"></i>
        </div>
      </div>
      <div class="menu-buttons-container">
        <div class="menu-button bg-primary btn-3d" id="start-game">开始游戏</div>
        <div class="menu-button bg-secondary btn-3d" id="select-map">选择地图</div>
        <div class="menu-button bg-secondary btn-3d" id="encyclopedia">图鉴查看</div>
        <div class="menu-button bg-secondary btn-3d" id="achievements">成就</div>
        <div class="menu-button bg-secondary btn-3d" id="settings">设置</div>
        <div class="menu-button bg-secondary btn-3d" id="stats" style="display: none;">游戏统计</div>
      </div>

      <!-- 音量控制 -->
      <div class="volume-controls" style="position: absolute; bottom: 20px; right: 20px; display: flex; gap: 15px; align-items: center;">
        <!-- 音乐控制 -->
        <div class="volume-control">
          <i class="fa fa-music audio-toggle" id="music-toggle" style="font-size: 20px;"></i>
          <input type="range" min="0" max="1" step="0.05" value="0.5" class="volume-slider" id="music-volume">
        </div>

        <!-- 音效控制 -->
        <div class="volume-control">
          <i class="fa fa-volume-up audio-toggle" id="sfx-toggle" style="font-size: 20px;"></i>
          <input type="range" min="0" max="1" step="0.05" value="0.7" class="volume-slider" id="sfx-volume">
        </div>

      </div>
    </div>

    <!-- 地图选择界面 -->
    <div class="menu-screen hidden" id="map-screen">
      <h1 class="menu-title">选择地图</h1>
      <div class="map-selection-container">
        <div class="map-card bg-primary btn-3d" data-map="classic">
          <i class="fa fa-road" style="font-size: 1.5rem; margin-bottom: 10px; color: #60A5FA;"></i>
          <h3>经典地图</h3>
          <p>缓弯回折，适合初次布防</p>
        </div>
        <div class="map-card bg-secondary btn-3d" data-map="spiral">
          <i class="fa fa-spinner" style="font-size: 1.5rem; margin-bottom: 10px; color: #A78BFA;"></i>
          <h3>螺旋地图</h3>
          <p>逐圈向内，守住中央核心</p>
        </div>
        <div class="map-card bg-accent btn-3d" data-map="zigzag">
          <i class="fa fa-exchange" style="font-size: 1.5rem; margin-bottom: 10px; color: #34D399;"></i>
          <h3>之字形地图</h3>
          <p>四段折返，长直道适合穿刺</p>
        </div>
        <div class="map-card bg-green-500 btn-3d" data-map="cross">
          <i class="fa fa-plus" style="font-size: 1.5rem; margin-bottom: 10px; color: #FBBF24;"></i>
          <h3>十字地图</h3>
          <p>绕行四臂，中央适合范围攻击</p>
        </div>
        <div class="map-card bg-pink-500 btn-3d" data-map="maze">
          <i class="fa fa-puzzle-piece" style="font-size: 1.5rem; margin-bottom: 10px; color: #FB923C;"></i>
          <h3>迷宫地图</h3>
          <p>窄道回环，利用相邻弯道</p>
        </div>
        <div class="map-card bg-indigo-500 btn-3d" data-map="dual">
          <i class="fa fa-code-fork" style="font-size: 1.5rem; margin-bottom: 10px; color: #818CF8;"></i>
          <h3>双通道地图</h3>
          <p>上下分兵，末段汇入同一核心</p>
        </div>
        <div class="map-card bg-teal-500 btn-3d" data-map="fortress">
          <i class="fa fa-fort-awesome" style="font-size: 1.5rem; margin-bottom: 10px; color: #2DD4BF;"></i>
          <h3>堡垒地图</h3>
          <p>穿越城垛，绕回内堡</p>
        </div>
        <div class="map-card bg-orange-500 btn-3d" id="random-map" data-map="random">
          <i class="fa fa-random" style="font-size: 1.5rem; margin-bottom: 10px; color: #FB923C;"></i>
          <h3>随机地图</h3>
          <p>自定长度，预览后再出战</p>
        </div>
      </div>
      <div class="menu-button bg-gray-700 btn-3d" id="back-from-map">返回</div>
    </div>

    <!-- 随机地图输入界面 -->
    <div class="menu-screen hidden" id="random-map-input-screen">
      <h2>随机地图</h2>
      <p>每条路线 10–114 格，包含入口和核心</p>
      <canvas id="random-preview" aria-label="随机路线预览"></canvas>
      <div id="route-summary" role="status"></div>
      <label>路径长度 <input type="number" id="random-map-length" min="10" max="114" step="1" value="50"> 格</label>
      <div class="core-options" role="group" aria-label="核心数量">
        <span>核心数量</span>
        <button type="button" data-cores="1" aria-pressed="true">1</button>
        <button type="button" data-cores="2" aria-pressed="false">2</button>
        <button type="button" data-cores="3" aria-pressed="false">3</button>
        <button type="button" data-cores="4" aria-pressed="false">4</button>
        <button type="button" data-cores="5" aria-pressed="false">5</button>
      </div>
      <small>外围核心共享生命和护盾，每波怪物按路线分流</small>
      <div class="route-actions">
        <button id="back-from-random-map">返回</button>
        <button id="reroll-map">换一张</button>
        <button id="generate-random-map">选择难度</button>
      </div>
    </div>

    <!-- 难度选择界面 -->
    <div class="difficulty-screen hidden" id="difficulty-screen">
      <h2 class="text-3xl mb-6">选择难度</h2>
      <div class="difficulty-button bg-green-500 btn-3d" data-difficulty="easy">
        <i class="fa fa-smile-o" style="margin-right: 10px;"></i>简单
      </div>
      <div class="difficulty-button bg-blue-500 btn-3d" data-difficulty="normal">
        <i class="fa fa-meh-o" style="margin-right: 10px;"></i>普通
      </div>
      <div class="difficulty-button bg-yellow-500 btn-3d" data-difficulty="hard">
        <i class="fa fa-frown-o" style="margin-right: 10px;"></i>困难
      </div>
      <div class="difficulty-button bg-red-500 btn-3d" data-difficulty="hell">
        <i class="fa fa-fire" style="margin-right: 10px;"></i>地狱
      </div>

      <div class="mt-6 p-4 bg-gray-800 bg-opacity-50 rounded-lg">
        <div class="flex items-center justify-between mb-4">
          <span class="text-lg">无尽模式</span>
          <button id="endless-mode-toggle" class="endless-mode-toggle btn-3d transition-all">
            已禁用
          </button>
        </div>
        <p class="text-sm text-gray-400">
          启用后将在第20波后进入无尽模式，挑战无限波数的怪物潮！
        </p>
      </div>

      <div class="back-button mt-4" id="back-from-difficulty">返回</div>
    </div>

    <!-- 图鉴界面 -->
    <div class="encyclopedia-screen hidden" id="encyclopedia-screen">
      <h2 class="text-2xl mb-4">图鉴</h2>
      <div class="encyclopedia-tabs">
        <div class="encyclopedia-tab active" data-tab="towers">炮塔图鉴</div>
        <div class="encyclopedia-tab" data-tab="skills">技能图鉴</div>
        <div class="encyclopedia-tab" data-tab="player-skills">玩家技能</div>
        <div class="encyclopedia-tab" data-tab="monsters">怪物图鉴</div>
      </div>

      <div class="encyclopedia-container">
        <div class="encyclopedia-content active" id="towers-encyclopedia">
          <!-- 炮塔图鉴将通过JavaScript动态生成 -->
        </div>

        <div class="encyclopedia-content" id="skills-encyclopedia">
          <!-- 技能图鉴将通过JavaScript动态生成 -->
        </div>

        <div class="encyclopedia-content" id="player-skills-encyclopedia">
          <!-- 玩家技能图鉴将通过JavaScript动态生成 -->
        </div>

        <div class="encyclopedia-content" id="monsters-encyclopedia">
          <!-- 怪物图鉴将通过JavaScript动态生成 -->
        </div>
      </div>

      <div class="back-button" id="back-from-encyclopedia">返回</div>
    </div>

    <!-- 成就界面 -->
    <div class="achievement-screen hidden" id="achievement-screen">
      <h2 class="text-2xl mb-4">成就</h2>
      <div class="achievement-container">
        <div class="achievement-stats">
          <div class="achievement-stat">
            <span class="stat-label">已解锁成就</span>
            <span class="stat-value" id="unlocked-count">0/13</span>
          </div>
          <div class="achievement-stat">
            <span class="stat-label">总击杀数</span>
            <span class="stat-value" id="total-kills">0</span>
          </div>
          <div class="achievement-stat">
            <span class="stat-label">通关次数</span>
            <span class="stat-value" id="completion-count">0</span>
          </div>
        </div>
        <div class="achievement-grid" id="achievement-grid">
          <!-- 成就将通过JavaScript动态生成 -->
        </div>
      </div>
      <div class="back-button" id="back-from-achievements">返回</div>
      <div class="reset-achievement-button" id="reset-achievements">重置成就</div>
    </div>

    <!-- 游戏统计界面 -->
    <div class="stats-screen hidden" id="stats-screen">
      <h2 class="text-2xl mb-4">游戏统计</h2>
      <div class="stats-container">
        <div class="stats-section">
          <h3 class="stats-section-title">当前游戏</h3>
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-label">当前波次</span>
              <span class="stat-value" id="stats-current-wave">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">击杀数</span>
              <span class="stat-value" id="stats-kills">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">伤害输出</span>
              <span class="stat-value" id="stats-damage">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">每秒伤害(DPS)</span>
              <span class="stat-value" id="stats-dps">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">金币使用</span>
              <span class="stat-value" id="stats-money-spent">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">建造炮塔</span>
              <span class="stat-value" id="stats-towers-built">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">使用技能</span>
              <span class="stat-value" id="stats-skills-used">0</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">游戏时间</span>
              <span class="stat-value" id="stats-game-time">0:00</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">核心受损</span>
              <span class="stat-value" id="stats-damage-taken">0</span>
            </div>
          </div>
        </div>
        <div class="stats-section">
          <h3 class="stats-section-title">炮塔统计</h3>
          <div class="tower-stats-grid" id="tower-stats-grid">
            <!-- 炮塔统计将通过JavaScript动态生成 -->
          </div>
        </div>
      </div>
      <div class="back-button" id="back-from-stats">返回</div>
    </div>

    <!-- 设置界面 -->
    <div class="settings-screen hidden" id="settings-screen">
      <h2 class="text-2xl mb-4">游戏设置</h2>
      <div class="settings-container">
        <div class="settings-section">
          <h3 class="settings-section-title">塔的皮肤</h3>
          <div id="skin-selection" class="skin-grid">
          </div>
        </div>
        <div class="settings-section">
          <h3 class="settings-section-title">显示选项</h3>
          <div class="settings-item">
            <label class="settings-label">
              <input type="checkbox" id="setting-damage-numbers" checked>
              显示伤害数字
            </label>
          </div>
          <div class="settings-item">
            <label class="settings-label">
              <input type="checkbox" id="setting-floating-text" checked>
              显示浮动文字
            </label>
          </div>
        </div>
        <div class="settings-section">
          <h3 class="settings-section-title">粒子效果</h3>
          <div class="settings-item">
            <label class="settings-label">
              <input type="radio" name="particle-quality" value="high" checked>
              高质量
            </label>
          </div>
          <div class="settings-item">
            <label class="settings-label">
              <input type="radio" name="particle-quality" value="medium">
              中等质量
            </label>
          </div>
          <div class="settings-item">
            <label class="settings-label">
              <input type="radio" name="particle-quality" value="low">
              低质量
            </label>
          </div>
        </div>
      </div>
      <div class="back-button" id="back-from-settings">返回</div>
    </div>

    <!-- 游戏界面 -->
    <div class="game-screen hidden" id="game-screen">
      <div class="game-info" style="position: absolute; top: 0; left: 0; width: 100%; height: 60px; display: flex; justify-content: space-between; align-items: center; padding: 0 1rem; background-color: rgba(15, 23, 42, 0.8); backdrop-filter: blur(5px); z-index: 10;">
        <div class="info-items" style="display: flex; gap: 20px;">
          <div class="info-item">
            <i class="fa fa-star"></i>
            <span id="difficulty-display">难度: 简单</span>
          </div>
          <div class="info-item">
            <i class="fa fa-wave-square"></i>
            <span id="wave-display">波数: 1/100</span>
          </div>
          <div class="info-item">
            <i class="fa fa-money"></i>
            <span id="money-display">金钱: 1000</span>
          </div>
          <div class="info-item">
            <i class="fa fa-clock-o"></i>
            <span id="wave-status">准备中</span>
          </div>
          <div class="info-item">
            <i class="fa fa-heart"></i>
            <span id="core-health-display">核心血量: 100</span>
          </div>
          <div class="info-item hidden" id="endless-stats">
            <i class="fa fa-infinity"></i>
            <span id="endless-kills">击杀: 0</span>
          </div>
          <div class="info-item" id="fps-stats">
            <i class="fa fa-tachometer"></i>
            <span id="fps-display">FPS: 60</span>
          </div>
        </div>
${gameControls}
    </div>

    <!-- 炮塔信息界面 -->
    <div class="tower-info-screen hidden" id="tower-info-screen">
      <div class="tower-info">
        <div class="tower-info-header">
          <h2 id="tower-info-name">能量炮</h2>
          <button class="close-button" id="close-tower-info">✕</button>
        </div>
        <p><strong>等级:</strong> <span id="tower-info-level">1</span></p>
        <p><strong>射程:</strong> <span id="tower-info-range">6</span> 格</p>
        <p><strong>伤害:</strong> <span id="tower-info-damage">10</span></p>
        <p><strong>攻击间隔:</strong> <span id="tower-info-fire-rate">1.0</span> 秒</p>
        <p><strong>特殊效果:</strong> <span id="tower-info-special">最基础的炮台，也是最便宜的</span></p>
        <p id="tower-skill-level-container" style="display: none;"><strong>建筑技能等级:</strong> <span id="tower-skill-level">1</span></p>
        <p id="tower-skill-description-container" style="display: none; margin-top: 10px; padding: 8px; background-color: rgba(59, 130, 246, 0.1); border-radius: 5px;"><strong>建筑技能:</strong> <span id="tower-skill-description"></span> <span id="tower-skill-upgrade-cost" style="color: #FBBF24; font-size: 0.9em;"></span></p>
        <section id="aim-panel" aria-label="索敌设置">
          <div class="aim-caption"><strong>索敌优先级</strong><span id="aim-status" role="status"></span></div>
          <div class="aim-options">
            <button data-aim="nearest">最近</button>
            <button data-aim="farthest">最远</button>
            <button data-aim="highest">血量最高</button>
            <button data-aim="lowest">血量最低</button>
          </div>
          <div class="aim-actions">
            <button data-apply="same">应用到同类</button>
            <button data-apply="all">应用到全部</button>
          </div>
        </section>
        <div class="tower-info-buttons">
          <div class="tower-info-button upgrade-button" id="upgrade-tower">升级 (花费: <span id="upgrade-cost">25</span>)</div>
          <div class="tower-info-button upgrade10-button" id="upgrade10-tower" onclick="handleUpgrade10Click()">升十级 (花费: <span id="upgrade10-cost">225</span>)</div>
          <div class="tower-info-button sell-button" id="sell-tower">出售 (获得: <span id="sell-amount">50</span>)</div>
        </div>
      </div>
    </div>

    <!-- 游戏结束界面 -->
    <div class="game-over-screen hidden" id="game-over-screen">
      <h2>游戏结束</h2>
      <p>你坚持了 <span id="waves-survived">0</span> 波</p>
      <p id="endless-stats-summary" class="hidden">
        无尽模式统计:<br>
        总击杀: <span id="final-kills">0</span><br>
        总获得金钱: <span id="final-money">0</span><br>
        触发事件: <span id="final-events">0</span>
      </p>
      <p class="countdown-text">将在 <span id="game-over-countdown">5</span> 秒后跳转</p>
      <div class="game-over-buttons">
        <div class="restart-button" id="restart-game">重新开始</div>
        <div class="cancel-button" id="cancel-redirect">取消跳转</div>
      </div>
    </div>

    <!-- 胜利界面 -->
    <div class="victory-screen hidden" id="victory-screen">
      <h2>恭喜通关!</h2>
      <p>你成功击败了最终BOSS!</p>
      <div class="restart-button" id="victory-restart">重新开始</div>
    </div>
  </div>

`);
