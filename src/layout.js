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
            <input type="range" id="speed-slider" class="speed-slider" min="0.1" max="${maxGameSpeed}" step="0.1" value="1" style="width: 60px; height: 6px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.2); border-radius: 3px; cursor: pointer; z-index: 152; position: relative;">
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
        <button class="mobile-panel-btn mobile-intel-btn" id="mobile-intel-btn" aria-label="打开战场情报" style="flex: 1; height: 100%; background: transparent; border: none; color: white; font-size: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; pointer-events: auto; cursor: pointer;">
          <i class="fa fa-crosshairs" style="font-size: 20px;"></i>
          <span>战场情报</span>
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
      <div class="boss-health-bar hidden" id="boss-health-bar" aria-label="在场首领"></div>
` : String.raw`
        <div class="flex items-center gap-4">
          <button id="pause-btn" class="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg btn-3d transition-all">
            暂停
          </button>
          <div class="speed-control-container" style="display: inline-flex; align-items: center; gap: 8px;">
            <button id="speed-btn" class="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg btn-3d transition-all">
              速度: 1.0x
            </button>
            <input type="range" id="speed-slider" class="speed-slider" min="0.1" max="${maxGameSpeed}" step="0.1" value="1" style="width: 100px; height: 6px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.2); border-radius: 3px; cursor: pointer;">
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
          <button type="button" class="skill-selection-toggle" id="skill-selection-toggle" aria-expanded="true" aria-controls="skill-selection" aria-label="收起建筑技能">
            <i class="fa fa-chevron-left" id="skill-toggle-icon"></i>
          </button>
          <div class="skill-selection" id="skill-selection" style="width: 100%; padding: 10px; background-color: rgba(15, 23, 42, 0.8); overflow-y: auto; z-index: 20;"></div>
        </div>

        <div class="map-container" style="flex: 1; position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center;">
          <canvas id="game-canvas" width="1200" height="800"></canvas>
        </div>

        <div class="tower-selection-container" id="tower-selection-container" style="width: 220px; transition: all 0.3s ease;">
          <button type="button" class="tower-selection-toggle" id="tower-selection-toggle" aria-expanded="true" aria-controls="tower-selection" aria-label="收起建筑商店">
            <i class="fa fa-chevron-right" id="toggle-icon"></i>
          </button>
          <div class="tower-selection" id="tower-selection" style="width: 100%; padding: 10px; background-color: rgba(15, 23, 42, 0.8); overflow-y: auto; z-index: 20;"></div>
        </div>
      </div>

      <!-- 波数通知 -->
      <div class="wave-notification" id="wave-notification">第1波</div>

      <!-- Boss血条 -->
      <div class="boss-health-bar hidden" id="boss-health-bar" aria-label="在场首领"></div>

      <!-- 玩家技能栏 -->
      <div class="player-skills-container" id="player-skills-container" style="position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 1000;">
        <button class="player-skills-toggle" id="player-skills-toggle" style="padding: 12px 24px; background-color: rgba(239, 68, 68, 0.95); border: 2px solid rgba(239, 68, 68, 0.8); border-radius: 8px; cursor: pointer; color: white; font-weight: bold; font-size: 16px; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4); transition: all 0.3s ease; z-index: 1001;">
          玩家技能
        </button>
        <div class="player-skills hidden" id="player-skills" style="position: absolute; bottom: 60px; left: 50%; transform: translateX(-50%); width: 900px; max-width: 90vw; height: 250px; background-color: rgba(15, 23, 42, 0.98); overflow-y: auto; display: flex; flex-wrap: wrap; padding: 15px; gap: 12px; align-content: flex-start; border: 2px solid rgba(239, 68, 68, 0.5); border-radius: 10px; box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.5); z-index: 1000;"></div>
      </div>
`;

document.body.insertAdjacentHTML("beforeend", String.raw`
  <div class="game-container">
    <!-- 主菜单 -->
    <div class="menu-screen" id="menu-screen">
      <svg class="bastion" viewBox="0 0 700 620" aria-hidden="true">
        <defs>
          <radialGradient id="aura"><stop stop-color="#317ff6" stop-opacity=".52"/><stop offset="1" stop-color="#1760be" stop-opacity="0"/></radialGradient>
          <linearGradient id="armor" x2="0.4" y2="1"><stop stop-color="#ccfaff"/><stop offset=".42" stop-color="#64b8ff"/><stop offset="1" stop-color="#2657b5"/></linearGradient>
          <linearGradient id="alloy" x2=".15" y2="1"><stop stop-color="#5580bc"/><stop offset=".52" stop-color="#223d78"/><stop offset="1" stop-color="#101b40"/></linearGradient>
          <linearGradient id="spark"><stop stop-color="#66ffef"/><stop offset="1" stop-color="#48dfff" stop-opacity="0"/></linearGradient>
          <pattern id="floor" width="90" height="46" patternUnits="userSpaceOnUse"><path d="M0 23 45 0 90 23 45 46Z" fill="none" stroke="#4da6fc" opacity=".22"/></pattern>
          <g id="plinth" stroke="#5299d9" stroke-linejoin="round">
            <path fill="#101f43" d="M-214 0v32l113 65h202l113-65V0Z"/>
            <path fill="url(#alloy)" d="M-214 0 -101 -65H101L214 0 101 65H-101Z"/>
            <path fill="#0b1e3c" stroke="#55e6ff" d="M-184 0 -88 -53H88L184 0 88 53H-88Z"/>
            <path d="M-196 23 -105 75H105L196 23" stroke="#4af9ef" stroke-width="4" fill="none"/>
          </g>
          <g id="wing"><path fill="#152958" stroke="#749bee" stroke-width="2" d="M0 0 51-38 82-38 108-7 94 93 32 111 0 74Z"/>
            <path fill="url(#armor)" d="M0 0 51-38 82-38 52 7 38 82 32 111 0 74Z"/>
            <path fill="#264878" d="M52 7 108-7 94 93 32 111Z"/>
            <path d="M64 20 88 14 80 66 54 74Z" fill="#091e3a"/><path d="M73 26 67 61" stroke="#69fffb" stroke-width="7"/>
          </g>
        </defs>
        <circle cx="350" cy="300" r="310" fill="url(#aura)"/>
        <g fill="none" stroke="#57adf9" opacity=".4">
          <circle cx="350" cy="293" r="235" stroke-dasharray="2 10" stroke-width="5"/>
          <circle cx="350" cy="293" r="221"/>
          <path d="M111 293h44m390 0h44M350 48v33"/>
          <circle cx="350" cy="293" r="210" stroke-dasharray="110 220" stroke-width="2"/>
        </g>
        <path fill="url(#floor)" d="M0 450 350 285 700 450 350 620Z"/>
        <g transform="translate(350 454)">
          <ellipse rx="280" ry="111" fill="#08172d" opacity=".65" stroke="#3976c1"/>
          <ellipse rx="264" ry="102" fill="none" stroke="#54decf" stroke-dasharray="75 12 4 8" opacity=".7"/>
          <use href="#plinth"/><use href="#plinth" transform="translate(0 -34) scale(.8)"/>
          <path fill="url(#alloy)" stroke="#6e9fe5" d="M-107-139H107L122-40 60-4H-60L-122-40Z"/>
          <path fill="#0e2242" d="M-50-125H50V-32L0-12 -50-32Z"/>
          <path fill="#3df3ed" d="M-27-94 0-105 27-94 0-44Z"/>
          <path fill="white" d="M0-105 27-94 0-44Z"/>
          <use href="#wing" transform="translate(54 -162)"/>
          <use href="#wing" transform="translate(-54 -162) scale(-1 1)"/>
          <use href="#plinth" transform="translate(0 -160) scale(.69)"/>
        </g>
        <g transform="translate(347 238) rotate(-24)">
          <path fill="#143159" stroke="#76ccff" d="M52-40H190L204-24V20L190 35H52Z"/>
          <path fill="#66faf8" d="M110-18H200V-9H110Z"/>
          <path fill="url(#armor)" d="M90-40H194L180-24H90Z"/>
          <path fill="url(#alloy)" stroke="#86bdf2" d="M178-44H239L255-29V28L239 43H178L167 22V-24Z"/>
          <path fill="#86eaff" d="M178-44H239L255-29H167Z"/>
          <path d="M193-27V37M226-29V37" stroke="#112749" stroke-width="12"/>
          <path d="M255-22V22" stroke="#74fff6" stroke-width="7"/>
          <path class="muzzle-ray" fill="url(#spark)" d="M260-10 403-4V4L260 10Z"/>
          <path fill="url(#armor)" stroke="#a6e6ff" stroke-width="2" d="M-114-33 -63-92H66L118-46V26L69 72H-79L-114 33Z"/>
          <path fill="url(#alloy)" d="M-114-33 -46-58H52L82-28V28L45 72H-79L-114 33Z"/>
          <path fill="#193873" d="M90-27 118-46V26L69 72 90 26Z"/>
          <path d="M-70-71H54L77-50" stroke="white" stroke-width="5" opacity=".8" fill="none"/>
          <circle cx="-21" cy="9" r="59" fill="#0b1834" stroke="#689bdf" stroke-width="4"/>
          <circle cx="-21" cy="9" r="45" fill="#183c76" stroke="#56eee7" stroke-width="6" stroke-dasharray="59 12"/>
          <path d="M-21-19 4-5V23L-21 37 -46 23V-5Z" fill="#67faf4"/><path fill="#edffff" d="M-21-19 4-5 -21 37Z"/>
        </g>
        <g fill="#86fff5"><path d="M138 116h32m-16-16v32M536 381h26m-13-13v26" stroke="#83f8ff" stroke-width="2"/>
        <circle cx="104" cy="345" r="4"/><circle cx="229" cy="107" r="3"/><circle cx="610" cy="286" r="4"/></g>
      </svg>
      <div class="home-console">
        <div class="home-brand"><i class="fa fa-shield"></i> ULTIMATE TOWER DEFENSE</div>
        <h1>终极<em>塔防</em></h1>
        <div class="menu-buttons-container">
          <button class="menu-button hidden" id="resume-game">继续游戏</button>
          <button class="menu-button" id="start-game">开始游戏<i class="fa fa-play"></i></button>
          <button class="menu-button" id="select-map"><i class="fa fa-map-o"></i>选择地图</button>
          <button class="menu-button" id="encyclopedia"><i class="fa fa-book"></i>图鉴</button>
          <button class="menu-button" id="achievements"><i class="fa fa-trophy"></i>成就</button>
          <button class="menu-button" id="settings"><i class="fa fa-sliders"></i>设置</button>
          <button class="menu-button" id="stats" style="display:none">游戏统计</button>
        </div>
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
      <div class="core-options" role="group" aria-label="出生点数">
        <span>出生点数</span>
        <button type="button" data-entries="1" aria-pressed="true">1</button>
        <button type="button" data-entries="2" aria-pressed="false">2</button>
        <button type="button" data-entries="3" aria-pressed="false">3</button>
        <button type="button" data-entries="4" aria-pressed="false">4</button>
        <button type="button" data-entries="5" aria-pressed="false">5</button>
      </div>
      <div class="core-options" role="group" aria-label="核心数量">
        <span>核心数量</span>
        <button type="button" data-cores="1" aria-pressed="true">1</button>
        <button type="button" data-cores="2" aria-pressed="false">2</button>
        <button type="button" data-cores="3" aria-pressed="false">3</button>
        <button type="button" data-cores="4" aria-pressed="false">4</button>
        <button type="button" data-cores="5" aria-pressed="false">5</button>
      </div>
      <small>出生点和核心可分别设置，外围核心共享生命与护盾</small>
      <div class="route-actions">
        <button id="back-from-random-map">返回</button>
        <button id="reroll-map">换一张</button>
        <button id="generate-random-map">选择难度</button>
      </div>
    </div>

    <!-- 难度选择界面 -->
    <div class="difficulty-screen hidden" id="difficulty-screen">
      <section class="briefing">
        <div class="brief-head"><button id="back-from-difficulty"><i class="fa fa-angle-left"></i> 返回</button><h2>选择难度</h2></div>
        <div class="brief-content">
          <div class="brief-map">
            <div class="brief-name"><strong id="mission-name"></strong><span id="mission-cores"></span></div>
            <canvas id="mission-preview" width="360" height="240"></canvas>
            <div class="mode-row"><strong>无尽模式</strong>
              <button id="endless-mode-toggle" class="endless-mode-toggle" aria-label="无尽模式">已启用</button></div>
            <small>关闭时守住 50 波即可通关，之后可继续无尽。</small>
            <div class="mode-row challenge-row"><strong>挑战规则</strong>
              <select id="challenge-mode" aria-label="挑战规则">
                <option value="standard">标准规则</option>
                <option value="austerity">紧缩补给</option>
                <option value="onslaught">高速入侵</option>
                <option value="attrition">消耗战</option>
                <option value="climate">气象战线</option>
              </select></div>
            <small>挑战规则只影响本局，标准规则保持原有平衡。</small>
          </div>
          <div id="mission-levels">
            <div class="level-labels"><span>难度</span><span>开局金币</span><span>初始血量</span><span>初始移速</span></div>
            <button class="difficulty-button" data-difficulty="easy" style="--tone:#62e0bf"><strong>简单</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <button class="difficulty-button" data-difficulty="normal" style="--tone:#85bbff"><strong>普通</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <button class="difficulty-button" data-difficulty="hard" style="--tone:#ffca73"><strong>困难</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <button class="difficulty-button" data-difficulty="hell" style="--tone:#ff8387"><strong>地狱</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <small>血量和移速以普通难度怪物为基准。点击难度开战。</small>
            <small id="save-warning" hidden>战局自动保存</small>
          </div>
        </div>
      </section>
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
        <div class="settings-section" id="sound-settings">
          <h3 class="settings-section-title">声音</h3>
          <div class="mixer"></div>
        </div>
        <div class="settings-section" id="alert-section">
          <h3 class="settings-section-title">核心预警 · 自动降至 1 倍速</h3>
          <div id="alert-settings"></div>
        </div>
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
          <div class="settings-item quality-extra"><label class="settings-label"><input type="radio" name="particle-quality" value="auto"> 自动 · 根据帧率和怪物数量调节</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="radio" name="particle-quality" value="ultra"> 极致 · 更多碎片和环境细节</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="checkbox" id="reduce-flash"> 减少闪光</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="checkbox" id="contrast-hp"> 高对比血条 · 蓝黄配色与分段</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="checkbox" id="compact-crowd"> 千怪合并显示 · 分组血条与数量</label></div>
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
        <div class="settings-section">
          <h3 class="settings-section-title">怪物死亡特效</h3>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="shards" checked> 能量碎片 <small>晶体碎裂与环形余波</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="soul"> 灵魂流光 <small>灵体上升与柔和光带</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="tech"> 机械解构 <small>扫描框与模块脱离</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="spores"> 荧光孢子 <small>粒点扩散与花瓣脉冲</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="classic"> 经典爆裂 <small>保留旧版爆发效果</small></label></div>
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
            <i class="fa fa-flag"></i>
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
            <i class="fa fa-crosshairs"></i>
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
            <button data-aim="core" title="按各自路线到目标核心的剩余距离排序">离核心最近</button>
            <button data-aim="boss" title="优先攻击射程内最近的首领">首领优先</button>
            <button data-aim="air" title="优先攻击射程内最近的空中目标">对空优先</button>
          </div>
          <p id="aim-hint" hidden>射程内没有这类敌人时，优先攻击最近目标。</p>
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
    <div class="game-over-screen hidden" id="game-over-screen"></div>
    <div class="victory-screen hidden" id="victory-screen"></div>
  </div>

`);
