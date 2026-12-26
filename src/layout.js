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
          <input type="range" id="speed-slider" class="speed-slider" aria-label="游戏速度" aria-valuetext="1 倍速" min="0.1" max="${maxGameSpeed}" step="0.1" value="1" style="width: 60px; height: 6px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.2); border-radius: 3px; cursor: pointer; z-index: 152; position: relative;">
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
            <input type="range" id="speed-slider" class="speed-slider" aria-label="游戏速度" aria-valuetext="1 倍速" min="0.1" max="${maxGameSpeed}" step="0.1" value="1" style="width: 150px; height: 6px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.2); border-radius: 3px; cursor: pointer;">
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
          <linearGradient id="rail" x2="0" y2="1"><stop stop-color="#87ceff"/><stop offset=".18" stop-color="#3778be"/><stop offset=".57" stop-color="#173664"/><stop offset="1" stop-color="#142447"/></linearGradient>
          <linearGradient id="glass" x2=".8" y2="1"><stop stop-color="#90fff6"/><stop offset=".5" stop-color="#39cbe3"/><stop offset="1" stop-color="#2166bc"/></linearGradient>
          <pattern id="floor" width="90" height="46" patternUnits="userSpaceOnUse"><path d="M0 23 45 0 90 23 45 46Z" fill="none" stroke="#4da6fc" opacity=".22"/></pattern>
          <g id="clamp">
            <path fill="#0a1a35" stroke="#3765a1" d="M-19 0h38v22l-5 5h-28l-5-5Z"/>
            <path fill="url(#rail)" d="M-15 1h30v19l-4 4h-22l-4-4Z"/>
            <path d="M-9 9H9M-9 15H9" stroke="#8cd8fc" stroke-width="2"/>
          </g>
          <g id="coil">
            <path fill="url(#rail)" stroke="#5c9bdf" stroke-width="1.5" d="M-6-29H6L9-21V32L6 37H-6L-9 32V-21Z"/>
            <path fill="#0c2143" d="M-3-14H3V26H-3Z"/>
            <path stroke="#5de8ec" stroke-width="2" d="M0-12V8"/>
          </g>
          <g id="plinth" stroke="#5299d9" stroke-linejoin="round">
            <path fill="#101f43" d="M-214 0v32l113 65h202l113-65V0Z"/>
            <path fill="url(#alloy)" d="M-214 0 -101 -65H101L214 0 101 65H-101Z"/>
            <path fill="#0b1e3c" stroke="#55e6ff" d="M-184 0 -88 -53H88L184 0 88 53H-88Z"/>
            <path d="M-196 23 -105 75H105L196 23" stroke="#4af9ef" stroke-width="4" fill="none"/>
            <path d="M-202 9 -104 66H104L202 9M-198 34 -104 88H104L198 34" stroke="#3d76ae" fill="none" opacity=".8"/>
            <use href="#clamp" transform="translate(-75 67)"/><use href="#clamp" transform="translate(75 67)"/>
            <path d="M-32 85H32" stroke="#77b5ec" stroke-width="3" stroke-dasharray="4 4"/>
          </g>
          <g id="wing"><path fill="#152958" stroke="#749bee" stroke-width="2" d="M0 0 51-38 82-38 108-7 94 93 32 111 0 74Z"/>
            <path fill="url(#armor)" d="M0 0 51-38 82-38 52 7 38 82 32 111 0 74Z"/>
            <path fill="#264878" d="M52 7 108-7 94 93 32 111Z"/>
            <path d="M64 20 88 14 80 66 54 74Z" fill="#091e3a"/><path d="M73 26 67 61" stroke="#69fffb" stroke-width="7"/>
            <path fill="none" stroke="#79b6ec" d="M48 88 85 78 94 19M52 6 104-7"/>
            <path stroke="#102446" stroke-width="4" d="M40 92 68 84M42 99 70 91"/>
            <circle cx="85" cy="86" r="4" fill="#11284b" stroke="#73a6e1"/>
          </g>
        </defs>
        <circle cx="350" cy="300" r="310" fill="url(#aura)"/>
        <g fill="none" stroke="#57adf9" opacity=".4">
          <circle class="radar-scale" cx="350" cy="293" r="235" stroke-dasharray="2 10" stroke-width="5"/>
          <circle cx="350" cy="293" r="221"/>
          <path d="M111 293h44m390 0h44M350 48v33"/>
          <circle cx="350" cy="293" r="210" stroke-dasharray="110 220" stroke-width="2"/>
        </g>
        <path fill="url(#floor)" d="M0 450 350 285 700 450 350 620Z"/>
        <g fill="none" stroke="#508cca" opacity=".65" stroke-linecap="round">
          <path d="M52 375V263l45-45h36m412 84h58l28 28v49M194 127l-16-16h-66m331 390 70 39h79"/>
          <path stroke="#7bdfde" stroke-width="3" d="M52 362v13m70-157h11m498 149v12M111 111h13m456 429h12"/>
          <path d="M99 310h-8m8 13h-8m8 13h-8M594 327h-8m8 13h-8m8 13h-8" stroke-width="2"/>
          <circle cx="52" cy="380" r="4"/><circle cx="631" cy="384" r="4"/>
        </g>
        <g transform="translate(350 454)">
          <ellipse rx="280" ry="111" fill="#08172d" opacity=".65" stroke="#3976c1"/>
          <ellipse rx="264" ry="102" fill="none" stroke="#54decf" stroke-dasharray="75 12 4 8" opacity=".7"/>
          <use href="#plinth"/><use href="#plinth" transform="translate(0 -34) scale(.8)"/>
          <path fill="url(#alloy)" stroke="#6e9fe5" d="M-107-139H107L122-40 60-4H-60L-122-40Z"/>
          <path fill="#0e2242" d="M-50-125H50V-32L0-12 -50-32Z"/>
          <path d="M-43-83V-38L0-21 43-38V-83M-34-83V-43L0-29 34-43V-83" fill="none" stroke="#316097" stroke-width="2"/>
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
          <use href="#coil" x="192"/><use href="#coil" x="224"/>
          <path d="M241-33 248-24V21L240 33M123-1H152L167 13" fill="none" stroke="#599de2" stroke-width="3"/>
          <path d="M127 8H149M122 16H144" stroke="#4579b5" stroke-width="3"/>
          <path d="M255-22V22" stroke="#74fff6" stroke-width="7"/>
          <path class="muzzle-ray" fill="url(#spark)" d="M260-10 403-4V4L260 10Z"/>
          <path fill="url(#armor)" stroke="#a6e6ff" stroke-width="2" d="M-114-33 -63-92H66L118-46V26L69 72H-79L-114 33Z"/>
          <path fill="url(#alloy)" d="M-114-33 -46-58H52L82-28V28L45 72H-79L-114 33Z"/>
          <path fill="#193873" d="M90-27 118-46V26L69 72 90 26Z"/>
          <path d="M-70-71H54L77-50" stroke="white" stroke-width="5" opacity=".8" fill="none"/>
          <g fill="none" stroke-linejoin="round">
            <path d="M-94-43 -63-82H-34M58-81 104-42V23L76 50" stroke="#2774c4" stroke-width="2"/>
            <path d="M-105-22V28L-81 55H-65M24-45H46L70-21V22L44 53H31" stroke="#6ba0dc" stroke-width="2"/>
            <path d="M49-19H65M51-9H67M53 1H68M52 11H66M50 21H64" stroke="#0b1c39" stroke-width="5"/>
            <path d="M-101-13H-89M-101-3H-89M-101 7H-89" stroke="#85d9ff" stroke-width="3"/>
          </g>
          <circle cx="-21" cy="9" r="59" fill="#0b1834" stroke="#689bdf" stroke-width="4"/>
          <circle cx="-21" cy="9" r="54" fill="none" stroke="#67a7d9" stroke-width="3" stroke-dasharray="1 6"/>
          <circle cx="-21" cy="9" r="45" fill="#183c76" stroke="#56eee7" stroke-width="6" stroke-dasharray="59 12"/>
          <path d="M-21-19 4-5V23L-21 37 -46 23V-5Z" fill="url(#glass)" stroke="#7afffa" stroke-width="2"/>
          <path fill="#edffff" d="M-21-19 4-5 -21 37Z"/><path fill="#52f8ed" d="M-21-19 -21 37 -46-5Z"/>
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
          <i class="fa fa-music audio-toggle" id="music-toggle" role="button" tabindex="0" aria-label="音乐开关" style="font-size: 20px;"></i>
          <input type="range" min="0" max="1" step="0.05" value="0.5" class="volume-slider" id="music-volume" aria-label="音乐音量">
        </div>

        <!-- 音效控制 -->
        <div class="volume-control">
          <i class="fa fa-volume-up audio-toggle" id="sfx-toggle" role="button" tabindex="0" aria-label="音效开关" style="font-size: 20px;"></i>
          <input type="range" min="0" max="1" step="0.05" value="0.7" class="volume-slider" id="sfx-volume" aria-label="音效音量">
        </div>

        <!-- 管理员模式按钮 -->
        <button type="button" class="admin-toggle${isTestVersion ? "" : " hidden"}" id="admin-mode" aria-label="测试版管理" title="测试版管理">
          <i class="fa fa-wrench" style="font-size: 20px; color: #F59E0B;"></i>
        </button>
      </div>
    </div>

    <!-- 地图选择界面 -->
    <div class="menu-screen hidden" id="map-screen">
      <header class="subhead">
        <button type="button" id="back-from-map"><i class="fa fa-angle-left" aria-hidden="true"></i> 返回</button>
        <h1>选择地图</h1>
      </header>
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
    </div>

    <!-- 随机地图输入界面 -->
    <div class="menu-screen hidden" id="random-map-input-screen">
      <header class="subhead">
        <button type="button" id="back-from-random-map"><i class="fa fa-angle-left" aria-hidden="true"></i> 返回</button>
        <h2>随机地图</h2>
      </header>
      <div class="route-editor">
        <figure>
          <canvas id="random-preview" aria-label="随机路线预览" aria-describedby="route-summary"></canvas>
          <figcaption id="route-summary" role="status"></figcaption>
        </figure>
        <section aria-label="路线设置">
          <div class="core-options route-style" role="group" aria-label="路线偏好">
            <span>路线偏好</span>
            <button data-style="any" aria-pressed="true">随机</button>
            <button data-style="cluster" aria-pressed="false">集中火力</button>
            <button data-style="spread" aria-pressed="false">分散防守</button>
          </div>
          <label class="route-length">路径长度 <input type="number" id="random-map-length" min="10" max="114" step="1" value="50" inputmode="numeric" aria-describedby="route-range"> 格</label>
          <small id="route-range">每条路线 10–114 格，包含入口和核心</small>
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
          <small>多核心共享生命和护盾，核心均在地图外围。</small>
        </section>
      </div>
      <div class="route-actions">
        <button id="reroll-map"><i class="fa fa-random" aria-hidden="true"></i> 换一张</button>
        <button id="generate-random-map">选择难度 <i class="fa fa-angle-right" aria-hidden="true"></i></button>
      </div>
    </div>

    <!-- 难度选择界面 -->
    <div class="difficulty-screen hidden" id="difficulty-screen">
      <section class="briefing">
        <div class="brief-head"><button id="back-from-difficulty"><i class="fa fa-angle-left" aria-hidden="true"></i> 返回</button><h2>选择难度</h2></div>
        <div class="brief-content">
          <div class="brief-map">
            <div class="brief-route">
              <canvas id="mission-preview" width="360" height="240"></canvas>
              <div class="brief-name">
                <strong id="mission-name"></strong>
                <button id="mission-map"><i class="fa fa-exchange" aria-hidden="true"></i> 换地图</button>
                <small><span id="lane-summary"></span><span id="mission-cores"></span></small>
              </div>
            </div>
            <section class="mission-order">
              <label for="scenario">本局玩法</label><select id="scenario" aria-describedby="scenario-note"></select>
              <p id="scenario-note"></p>
              <label class="site-option"><input type="checkbox" id="site-toggle"> 启用战场设施和地形</label>
              <div class="mode-row gold-auto-row" id="gold-auto-row" hidden><strong>自动战斗</strong><button id="gold-auto-toggle" aria-label="淘金自动战斗" aria-pressed="false">已禁用</button></div>
              <small id="gold-auto-note" hidden>自动开波，随机选择肉鸽与征召选项。</small>
            </section>
          </div>
          <div id="mission-levels">
            <div class="mode-row challenge-row"><strong>挑战规则</strong>
              <select id="challenge-mode" aria-label="挑战规则" aria-describedby="challenge-note">
                <option value="standard">标准规则</option>
                <option value="austerity">紧缩补给</option>
                <option value="onslaught">高速入侵</option>
                <option value="attrition">消耗战</option>
                <option value="climate">气象战线</option>
              </select></div>
            <small id="challenge-note"></small>
            <div class="mission-modifiers">
              <div class="mode-row"><strong>无尽</strong><button id="endless-mode-toggle" class="endless-mode-toggle" aria-label="无尽模式">已启用</button></div>
              <div class="mode-row"><strong>肉鸽</strong><button id="rogue-toggle" aria-label="肉鸽模式" aria-pressed="false">已禁用</button></div>
              <div class="mode-row"><strong>征召</strong><button id="recruit-toggle" aria-label="征召模式" aria-pressed="false">已禁用</button></div>
            </div>
            <details id="modifier-help">
              <summary>模式说明</summary>
              <p><b>无尽</b> 关闭后守住 50 波即可通关，之后可继续无尽。</p>
              <p><b>肉鸽</b> 每 5 波三选一，第 10 波起有委托，首领掉落遗物。无尽 100 波后额外提升敌人生命。</p>
              <p><b>征召</b> 开局九选五，每 5 波扩充或强化，每 10 波开放商店。</p>
            </details>
            <div class="level-labels"><span>选择难度</span><span>开局金币</span><span>怪物血量</span><span>怪物移速</span></div>
            <button class="difficulty-button" data-difficulty="easy" style="--tone:#62e0bf"><strong>简单</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <button class="difficulty-button" data-difficulty="normal" style="--tone:#85bbff"><strong>普通</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <button class="difficulty-button" data-difficulty="hard" style="--tone:#ffca73"><strong>困难</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <button class="difficulty-button" data-difficulty="hell" style="--tone:#ff8387"><strong>地狱</strong><span></span><span></span><span></span><i class="fa fa-angle-right"></i></button>
            <small class="level-note">点击难度开战。怪物属性以普通难度为基准。</small>
            <small id="save-warning" hidden>战局自动保存</small>
          </div>
        </div>
      </section>
    </div>

    <!-- 管理员密码界面 -->
    <div class="admin-password-screen hidden" id="admin-password-screen">
      <h2 class="text-2xl mb-4">管理员模式</h2>
      <input type="password" class="admin-input" placeholder="请输入密码" id="admin-password">
      <div class="menu-button bg-accent btn-3d" id="check-password">确认</div>
      <div class="back-button mt-4" id="back-from-password">返回</div>
    </div>

    <!-- 管理员界面 -->
    <div class="admin-screen hidden" id="admin-screen">
      <h2 class="text-2xl mb-4">战场参数 <small>测试版</small></h2>
      <div class="admin-tools"><input type="search" id="admin-filter" placeholder="搜索名称或描述" aria-label="搜索当前分类"><output id="admin-count"></output></div>
      <div class="admin-tabs">
        <button class="admin-tab active" data-tab="towers">建筑</button>
        <button class="admin-tab" data-tab="skills">建筑技能</button>
        <button class="admin-tab" data-tab="player-skills">玩家技能</button>
        <button class="admin-tab" data-tab="monsters">怪物</button>
        <button class="admin-tab" data-tab="achievements">成就</button>
      </div>

      <div class="admin-content active" id="towers-content">
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>炮塔名称</th>
                <th>射程(格)</th>
                <th>伤害</th>
                <th>攻击间隔(秒)</th>
                <th>价格</th>
              </tr>
            </thead>
            <tbody id="towers-table-body">
              <!-- 炮塔参数将通过JavaScript动态生成 -->
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-content" id="skills-content">
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>技能名称</th>
                <th>描述</th>
                <th>冷却时间(秒)</th>
              </tr>
            </thead>
            <tbody id="skills-table-body">
              <!-- 技能参数将通过JavaScript动态生成 -->
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-content" id="player-skills-content">
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>玩家技能名称</th>
                <th>描述</th>
                <th>技能点</th>
                <th>基础升级费用</th>
              </tr>
            </thead>
            <tbody id="player-skills-table-body">
              <!-- 玩家技能参数将通过JavaScript动态生成 -->
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-content" id="monsters-content">
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>怪物名称</th>
                <th>血量</th>
                <th>移动速度(秒/格)</th>
                <th>核心伤害</th>
              </tr>
            </thead>
            <tbody id="monsters-table-body">
              <!-- 怪物参数将通过JavaScript动态生成 -->
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-content" id="achievements-content">
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>成就图标</th>
                <th>成就名称</th>
                <th>成就描述</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="achievements-table-body">
              <!-- 成就列表将通过JavaScript动态生成 -->
            </tbody>
          </table>
        </div>
        <div class="admin-actions mt-4">
          <button class="menu-button bg-green-600 btn-3d" id="unlock-all-achievements">解锁所有成就</button>
          <button class="menu-button bg-red-600 btn-3d" id="lock-all-achievements">锁定所有成就</button>
        </div>
      </div>

      <footer><button id="back-from-admin">返回</button><span>参数仅本次生效</span><button id="save-admin-settings">应用设置</button></footer>
    </div>

    <!-- 图鉴界面 -->
    <div class="encyclopedia-screen hidden" id="encyclopedia-screen">
      <header class="subhead">
        <button id="back-from-encyclopedia"><i class="fa fa-angle-left" aria-hidden="true"></i> 返回</button>
        <h2>图鉴</h2>
      </header>
      <nav class="encyclopedia-tabs" aria-label="图鉴分类">
        <button class="encyclopedia-tab active" data-tab="towers" aria-pressed="true">炮塔图鉴</button>
        <button class="encyclopedia-tab" data-tab="skills" aria-pressed="false">建筑技能</button>
        <button class="encyclopedia-tab" data-tab="player-skills" aria-pressed="false">玩家技能</button>
        <button class="encyclopedia-tab" data-tab="monsters" aria-pressed="false">怪物图鉴</button>
      </nav>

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

    </div>

    <!-- 成就界面 -->
    <div class="achievement-screen hidden" id="achievement-screen">
      <header class="subhead">
        <button id="back-from-achievements"><i class="fa fa-angle-left" aria-hidden="true"></i> 返回</button>
        <h2>成就</h2>
      </header>
      <div class="achievement-container">
        <div class="achievement-stats">
          <div class="achievement-stat">
            <span class="stat-label">已解锁</span>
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
        <footer><button id="reset-achievements"><i class="fa fa-trash-o" aria-hidden="true"></i> 重置成就</button></footer>
      </div>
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
      <header class="subhead">
        <button id="back-from-settings"><i class="fa fa-angle-left" aria-hidden="true"></i> 返回</button>
        <h2>游戏设置</h2>
        <nav id="settings-links" aria-label="跳转至设置分组">
          <button aria-controls="sound-settings">常用</button>
          <button aria-controls="skin-settings">皮肤</button>
          <button aria-controls="display-settings">画面</button>
        </nav>
      </header>
      <div class="settings-container">
        <div class="settings-section" id="sound-settings">
          <h3 class="settings-section-title"><i class="fa fa-volume-up" aria-hidden="true"></i>声音</h3>
          <div class="mixer"></div>
        </div>
        <div class="settings-section" id="alert-section">
          <h3 class="settings-section-title"><i class="fa fa-shield" aria-hidden="true"></i>预警与暂停</h3>
          <div id="alert-settings"></div>
          <label class="alert-row pause-preference">暂停时展开菜单<input type="checkbox" id="setting-pause-expanded"></label>
        </div>
        <div class="settings-section" id="skin-settings">
          <h3 class="settings-section-title"><i class="fa fa-diamond" aria-hidden="true"></i>建筑皮肤</h3>
          <div id="skin-selection" class="skin-grid">
          </div>
        </div>
        <div class="settings-section" id="display-settings">
          <h3 class="settings-section-title"><i class="fa fa-desktop" aria-hidden="true"></i>显示选项</h3>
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
          <div class="settings-item quality-extra"><label class="settings-label"><input type="checkbox" id="reduce-flash"> 减少闪光</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="checkbox" id="contrast-hp"> 高对比血条 · 蓝黄配色与分段</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="checkbox" id="compact-crowd"> 千怪合并显示 · 分组血条与数量</label></div>
        </div>
        <div class="settings-section" id="particle-settings">
          <h3 class="settings-section-title"><i class="fa fa-snowflake-o" aria-hidden="true"></i>粒子效果</h3>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="radio" name="particle-quality" value="auto"> 自动 · 根据帧率和怪物数量调节</label></div>
          <div class="settings-item quality-extra"><label class="settings-label"><input type="radio" name="particle-quality" value="ultra"> 极致 · 更多碎片和环境细节</label></div>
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
        <div class="settings-section" id="defeat-settings">
          <h3 class="settings-section-title"><i class="fa fa-magic" aria-hidden="true"></i>怪物死亡特效</h3>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="shards" checked> 能量碎片 <small>晶体碎裂与环形余波</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="soul"> 灵魂流光 <small>灵体上升与柔和光带</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="tech"> 机械解构 <small>扫描框与模块脱离</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="spores"> 荧光孢子 <small>粒点扩散与花瓣脉冲</small></label></div>
          <div class="settings-item"><label class="settings-label"><input type="radio" name="monster-effect-theme" value="classic"> 经典爆裂 <small>保留旧版爆发效果</small></label></div>
        </div>
      </div>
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
      <div class="tower-info" role="dialog" aria-modal="true" aria-labelledby="tower-info-name">
        <div class="tower-info-header">
          <div><h2 id="tower-info-name">能量炮</h2>
          <div class="tower-level-line">等级 <span id="tower-info-level">1</span></div>
          <div class="tower-health-track" aria-hidden="true"><i></i></div></div>
          <span id="tower-wallet"><span>持有金币</span><b></b></span>
          <button class="close-button" id="close-tower-info" aria-label="关闭建筑详情">✕</button>
        </div>
        <nav id="tower-jump" aria-label="建筑详情快捷定位">
          <button data-jump="tower-profile">属性</button>
          <button data-jump="upgrade-preview">看收益</button>
          <button data-jump="tower-growth">进化</button>
          <button data-jump="aim-panel">索敌</button>
        </nav>
        <div class="tower-info-body">
        <section class="tower-profile" id="tower-profile" aria-label="建筑属性">
          <div class="tower-numbers">
            <p><strong>射程</strong><span id="tower-info-range">6</span><small> 格</small></p>
            <p><strong>伤害</strong><span id="tower-info-damage">10</span></p>
            <p><strong>攻击间隔</strong><span id="tower-info-fire-rate">1.0</span> 秒</p>
          </div>
          <p id="tower-info-special"></p>
          <p id="tower-skill-level-container"><strong>建筑技能</strong> Lv.<span id="tower-skill-level">1</span></p>
          <p id="tower-skill-description-container"><span id="tower-skill-description"></span> <span id="tower-skill-upgrade-cost"></span></p>
          <section id="upgrade-preview" aria-label="升级收益预览" hidden>
            <header><strong>升级预览</strong><span>按当前增益计算</span></header>
            <div class="upgrade-comparison"></div>
          </section>
        </section>
        <section id="tower-growth" aria-label="建筑进化"></section>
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
        </div>
        <div class="tower-info-buttons">
          <button class="tower-info-button upgrade-button" id="upgrade-tower"><b>升级</b><span id="upgrade-cost">25</span><small></small></button>
          <button class="tower-info-button upgrade10-button" id="upgrade10-tower" onclick="handleUpgrade10Click()"><b>升 10 级</b><span id="upgrade10-cost">225</span><small></small></button>
          <button class="tower-info-button sell-button" id="sell-tower"><b>出售</b><span id="sell-amount">50</span></button>
        </div>
      </div>
    </div>

    <!-- 游戏结束界面 -->
    <div class="game-over-screen hidden" id="game-over-screen"></div>
    <div class="victory-screen hidden" id="victory-screen"></div>
  </div>

`);
