// 游戏数据
const CORE_SHIELD_CAP = 100;
const BOSS_CORE_DAMAGE = 200;
const CAMPAIGN_WAVES=50;
const auraStartPercent={beacon:16,amplifier:14};
function auraDescription(type){
  const stat=type==='beacon'?'攻速':'伤害',base=auraStartPercent[type];
  return `范围内其他建筑${stat}初始提升${base}%（技能期间${base*2}%），随等级成长，同类只取最强`;
}
const gameData = {
  // 游戏状态
  gameState: 'menu', // menu, difficulty, admin-password, admin, encyclopedia, game, game-over, victory, achievements, stats
  isAdminMode: false,
  selectedTower: null,
  selectedCell: null,
  hoverTower: null,
  hoverStartTime: 0,
  hoverMonster: null,
  hoverMonsterStartTime: 0,
  currentWave: 1,
  difficulty: 'easy',
  challengeMode: 'standard',
  money: 1000,
  coreHealth: 100,
  isGameOver: false,
  isVictory: false,
  isWaveActive: false,
  waveStartTime: 0,
  waveDelay: 5000, // 5秒波间隔
  currentBoss: null,
  selectedMap: 'classic', // 当前选中的地图

  // 游戏暂停和速度
  isPaused: false,
  gameSpeed: 1.0,
  effectiveDeltaTime: 0,

  // 显示设置
  displaySettings: {
    compactCrowd: true,
    showDamageNumbers: true,
    showFloatingText: true,
    particleQuality: 'high', // 'high', 'medium', 'low'
    monsterEffectTheme: 'shards' // shards, soul, tech, spores, classic
  },

  // 性能优化缓存
  monsterColorCache: {},
  monsterNameCache: {},
  lastFontSettings: '',
  renderOptimization: {
    skipMonsterNames: false,
    monsterCountThreshold: 50
  },

  // 连杀系统
  killStreak: 0,
  killStreakTimer: 0,
  killStreakReward: 0,

  // 成就系统
  achievements: {
    totalKills: 0,
    completions: 0,
    noDamageCompletions: 0,
    maxWave: 0,
    maxMoney: 0,
    fastestCompletion: Infinity,
    maxCombo: 0,
    maxDPS: 0,
    minMoneySpent: Infinity,
    skillsUsed: 0,
    mapsCompleted: 0,
    hardCompletions: 0,
    hellCompletions: 0,
    perfectWaves: 0,
    maxTowerLevel: 0,
    maxLevelTowers: 0,
    maxWaveKills: 0,
    maxTowersBuilt: 0,
    noTowersLostGames: 0,
    earlyTowerBuilder: 0,
    towerTypesBuilt: 0,
    bossKills: 0,
    endlessMaxWave: 0,
    totalDamage: 0,
    unlockedAchievements: []
  },
  currentGameKills: 0,
  currentGameDamageTaken: 0,
  currentWaveKills: 0,
  currentWaveDamageTaken: 0,
  killStreak: 0,
  killStreakTimer: 0,

  // 游戏统计
  gameStats: {
    startTime: 0,
    totalDamage: 0,
    moneySpent: 0,
    towersBuilt: 0,
    skillsUsed: 0,
    towerDamage: {},
    damageHistory: []
  },

  // 无尽模式状态
  endlessMode: {
    active: false,
    waveCount: 0,
    totalKills: 0,
    totalMoneyEarned: 0,
    lastEventWave: 0,
    eventInterval: 5,
    specialEvents: []
  },

  // 塔的皮肤系统
  towerSkins: {
    unlockedSkins: ['default'],
    currentSkin: 'default',
    availableSkins: {
      default: { id: 'default', name: '默认皮肤', description: '经典外观', achievement: null, colors: {} },
      gold: { id: 'gold', name: '黄金皮肤', description: '闪耀的金色外观', achievement: 'tenCompletions', colors: { energy: '#FFD700', rapid: '#FFA500', ice: '#87CEEB', pierce: '#DDA0DD', laser: '#FF69B4', rocket: '#FF4500', electro: '#FFC125', titan: '#2F4F4F', sniper: '#696969', 'anti-air': '#708090', howitzer: '#FFB90F', storm: '#00CED1', magnetic: '#9370DB', prism: '#BA55D3', poison: '#32CD32', shockwave: '#4169E1', repair: '#228B22' } },
      neon: { id: 'neon', name: '霓虹皮肤', description: '炫酷的霓虹灯效果', achievement: 'hundredKills', colors: { energy: '#00FFFF', rapid: '#FF00FF', ice: '#00BFFF', pierce: '#FF1493', laser: '#FF69B4', rocket: '#FF4500', electro: '#FFFF00', titan: '#00FF00', sniper: '#FF0000', 'anti-air': '#FF1493', howitzer: '#FFD700', storm: '#00FFFF', magnetic: '#FF00FF', prism: '#FF69B4', poison: '#00FF00', shockwave: '#00FFFF', repair: '#00FF00' } },
      crystal: { id: 'crystal', name: '水晶皮肤', description: '晶莹剔透的水晶质感', achievement: 'noDamage5', colors: { energy: '#E0FFFF', rapid: '#98FB98', ice: '#B0E0E6', pierce: '#DDA0DD', laser: '#FFB6C1', rocket: '#FFA07A', electro: '#FFD700', titan: '#D3D3D3', sniper: '#A9A9A9', 'anti-air': '#B0C4DE', howitzer: '#FFFACD', storm: '#AFEEEE', magnetic: '#E6E6FA', prism: '#DDA0DD', poison: '#90EE90', shockwave: '#87CEEB', repair: '#98FB98' } },
      shadow: { id: 'shadow', name: '暗影皮肤', description: '神秘的暗影风格', achievement: 'hellMode', colors: { energy: '#4B0082', rapid: '#006400', ice: '#191970', pierce: '#800080', laser: '#8B0000', rocket: '#800000', electro: '#B8860B', titan: '#2F4F4F', sniper: '#1C1C1C', 'anti-air': '#2F4F4F', howitzer: '#A0522D', storm: '#008080', magnetic: '#483D8B', prism: '#800080', poison: '#2E8B57', shockwave: '#191970', repair: '#006400' } },
      rainbow: { id: 'rainbow', name: '彩虹皮肤', description: '绚丽的彩虹效果', achievement: 'thousandKills', colors: { energy: '#FF0000', rapid: '#FF7F00', ice: '#FFFF00', pierce: '#00FF00', laser: '#0000FF', rocket: '#4B0082', electro: '#9400D3', titan: '#DC143C', sniper: '#FF4500', 'anti-air': '#FFD700', howitzer: '#0000FF', storm: '#4B0082', magnetic: '#9400D3', prism: '#FF0000', poison: '#FF7F00', shockwave: '#FFA500', repair: '#90EE90' } },
      cyber: { id: 'cyber', name: '赛博皮肤', description: '未来科技风格', achievement: 'endlessSurvivor', colors: { energy: '#00FF00', rapid: '#00FFFF', ice: '#0000FF', pierce: '#FF00FF', laser: '#FF0000', rocket: '#FFFF00', electro: '#32CD32', titan: '#00FFFF', sniper: '#0000FF', 'anti-air': '#FF00FF', howitzer: '#FFFF00', storm: '#00FF00', magnetic: '#00FFFF', prism: '#FF00FF', poison: '#00FF00', shockwave: '#0000FF', repair: '#00FF00' } },
      dragon: { id: 'dragon', name: '龙之皮肤', description: '威严的龙族风格', achievement: 'combo100', colors: { energy: '#DC143C', rapid: '#FF4500', ice: '#FF6347', pierce: '#FF7F50', laser: '#FF8C00', rocket: '#FFA500', electro: '#FFB6C1', titan: '#FFD700', sniper: '#FFDEAD', 'anti-air': '#FFE4B5', howitzer: '#FFEFD5', storm: '#FFF0F5', magnetic: '#FFF5EE', prism: '#FFF8DC', poison: '#FFFACD', shockwave: '#FFFAF0', repair: '#FFF5F5' } },
      phoenix: { id: 'phoenix', name: '凤凰皮肤', description: '重生的凤凰之焰', achievement: 'waveClear10', colors: { energy: '#FF4500', rapid: '#FF6B35', ice: '#FF8C42', pierce: '#FFA500', laser: '#FFB347', rocket: '#FFD700', electro: '#FF6347', titan: '#FF7F50', sniper: '#FFA07A', 'anti-air': '#FFB6C1', howitzer: '#FF7F50', storm: '#FF6B6B', magnetic: '#FFA07A', prism: '#FFDAB9', poison: '#FFA500', shockwave: '#FF6347', repair: '#FF4500' } },
      galaxy: { id: 'galaxy', name: '银河皮肤', description: '浩瀚的宇宙星河', achievement: 'highDPS50', colors: { energy: '#4B0082', rapid: '#800080', ice: '#8B008B', pierce: '#9400D3', laser: '#9932CC', rocket: '#8A2BE2', electro: '#9370DB', titan: '#6A5ACD', sniper: '#7B68EE', 'anti-air': '#483D8B', howitzer: '#5F9EA0', storm: '#6495ED', magnetic: '#00CED1', prism: '#20B2AA', poison: '#008B8B', shockwave: '#008080', repair: '#2E8B57' } },
      mech: { id: 'mech', name: '机甲皮肤', description: '钢铁机甲战士', achievement: 'towerMaxLevel5', colors: { energy: '#708090', rapid: '#778899', ice: '#B0C4DE', pierce: '#87CEEB', laser: '#87CEFA', rocket: '#00BFFF', electro: '#1E90FF', titan: '#6495ED', sniper: '#4169E1', 'anti-air': '#000080', howitzer: '#191970', storm: '#2F4F4F', magnetic: '#696969', prism: '#808080', poison: '#A9A9A9', shockwave: '#C0C0C0', repair: '#D3D3D3' } },
      elemental: { id: 'elemental', name: '元素皮肤', description: '四大元素的融合', achievement: 'bossSlayer50', colors: { energy: '#FF4500', rapid: '#FFA500', ice: '#00CED1', pierce: '#32CD32', laser: '#FFD700', rocket: '#FF6347', electro: '#9370DB', titan: '#4169E1', sniper: '#DC143C', 'anti-air': '#FF69B4', howitzer: '#FF7F50', storm: '#008B8B', magnetic: '#8A2BE2', prism: '#FF1493', poison: '#FF0000', shockwave: '#6495ED', repair: '#228B22' } }
    }
  },

  // 天气系统
  // 游戏参数
  gridSize: { width: 18, height: 12 },
  cellSize: 35,
  gridOffset: { x: 100, y: isMobileVersion ? 70 : 60 },

  // 游戏对象
  towers: [],
  monsters: [],
  projectiles: [],
  explosions: [],
  effects: [],
  floatingTexts: [],
  particles: [],

  // 波次追踪
  totalMonstersInWave: 0, // 当前波次的总怪物数
  monstersSpawned: 0, // 已生成的怪物数

  // 性能优化：对象池
  projectilePool: [],
  explosionPool: [],
  effectPool: [],
  floatingTextPool: [],
  particlePool: [],

  // 性能优化：空间分区（用于快速查找怪物）
  spatialGrid: [],
  cellSizeSpatial: 1, // 空间分区单元格大小（格）

  // 性能优化：缓存
  lastSpatialUpdate: 0,
  spatialUpdateInterval: 0.1, // 每0.1秒更新一次空间分区

  // 路径数据
  path: [],
  blockedCells: new Set(),

  // 初始炮塔数据
  towerTypes: [
    { id: 'energy', name: '能量炮', range: 5, damage: 16, fireRate: 1, price: editionCost(10, 100), special: '最基础的炮台，也是最便宜的' },
    { id: 'rapid', name: '速射炮', range: 5, damage: 9, fireRate: 0.2, price: editionCost(30, 300), special: '每次命中可击碎甲壳卫士两层护甲' },
    { id: 'ice', name: '冰锥炮', range: 5, damage: 14, fireRate: 1.25, price: editionCost(20, 200), special: '减速减速，射中后怪物速度减慢50%，持续五秒' },
    { id: 'pierce', name: '穿刺炮', range: 7, damage: 32, fireRate: 0.95, price: editionCost(40, 400), special: '沿直线最多命中5个目标，每穿过一个目标伤害减半' },
    { id: 'laser', name: '激光炮', range: 6, damage: 8, fireRate: 0.16, price: editionCost(50, 500), special: '发射激光，用穿透性激光击中怪物' },
    { id: 'rocket', name: '火箭炮', range: 6, damage: 86, fireRate: 1.55, price: editionCost(60, 600), special: '爆炸半径 1.2 格，可同时命中多个敌人' },
    { id: 'electro', name: '电磁炮', range: 6, damage: 68, fireRate: 1.8, price: editionCost(70, 700), special: '单体追踪，先击碎护盾者的护盾或甲壳卫士的全部甲片，再造成伤害。对重甲士兵、机械士兵和 Boss 伤害翻倍' },
    { id: 'titan', name: '泰坦炮', range: 7, damage: 210, fireRate: 1.65, price: editionCost(100, 1000), special: '对地重炮，命中时目标生命不超过30%则额外造成50%伤害。推荐低血量优先' },
    { id: 'sniper', name: '狙击炮', range: 24, damage: 260, fireRate: 2.25, price: editionCost(120, 1200), special: '高速追踪，穿透甲壳，25%概率造成双倍伤害' },
    { id: 'anti-air', name: '防空炮', range: 9, damage: 80, fireRate: 0.5, price: editionCost(25, 250), special: '对空追踪，命中后对1.5格内其他无人机造成50%溅射伤害。每4秒可额外拦截1枚射程内的Boss火箭' },
    { id: 'howitzer', name: '核弹发射井', range: 15, damage: 2400, fireRate: 28, price: editionCost(200, 2000), special: '核弹打击，对5x5范围内的敌人造成面板数值的真实伤害（无视技能、护甲）' },
    { id: 'repair', name: '修理塔', range: 15, damage: 0, fireRate: 2, price: editionCost(120, 1200), special: '全图优先治疗核心，满血或本轮额度耗尽后维修剩余耐久最低的建筑。全员满血时每座每秒充盾1点，最多5座，护盾上限' + CORE_SHIELD_CAP },
    { id: 'storm', name: '风暴炮', range: 5, damage: 75, fireRate: 1.75, price: editionCost(80, 800), special: '击退目标1格，Boss免疫击退，改为减速20%持续0.1秒' },
    { id: 'magnetic', name: '磁力炮', range: 5, damage: 9, fireRate: 1.4, price: editionCost(90, 900), special: '向塔附近的路径牵引最多0.8格，减速45%持续1.6秒。同一目标每3秒最多被拉一次，Boss与空中单位只减速，机械士兵免疫控制' },
    { id: 'prism', name: '光棱塔', range: 7, damage: 38, fireRate: 0.8, price: editionCost(110, 1100), special: '光棱反射，激光可以在敌人之间反射，最多反射5次，每次反射伤害递减20%' },
    { id: 'poison', name: '毒气炮', range: 6, damage: 38, fireRate: 1.1, price: editionCost(75, 750), special: '中毒5秒，最多10层。每层每秒12点，随建筑伤害成长。命中后2秒受到双倍伤害' },
    { id: 'shockwave', name: '震荡炮', range: 5, damage: 72, fireRate: 2.5, price: editionCost(85, 850), special: '命中单体并眩晕周围1.5格的敌人1.5秒，Boss眩晕时间减半，机械士兵免疫眩晕' },
    { id: 'beacon', name: '速率信标', range: 4, damage: 0, fireRate: 2, price: editionCost(90, 900), special: auraDescription('beacon') },
    { id: 'amplifier', name: '增幅棱镜', range: 4, damage: 0, fireRate: 2, price: editionCost(110, 1100), special: auraDescription('amplifier') },
    { id: 'bastion', name: '护卫穹顶', range: 4, damage: 0, fireRate: 2, price: editionCost(105, 1050), special: '为范围内其他建筑提供减伤光环，基础减少18%受击伤害，随等级成长，不能攻击' }
  ],

  // 技能数据（炮塔技能）
  skills: [
    { id: 'energy', name: '能量爆发', description: '所有能量炮在10秒内伤害翻倍，射速提升300%', cooldown: 30, level: 1, upgradeCostBase: editionCost(100, 500) },
    { id: 'rapid', name: '极速射击', description: '所有速射炮在8秒内攻速提升100%', cooldown: 25, level: 1, upgradeCostBase: editionCost(80, 400) },
    { id: 'ice', name: '冰霜风暴', description: '所有冰锥炮在10秒内攻击会对小范围（1.5格）内的敌人造成冻结2秒', cooldown: 35, level: 1, upgradeCostBase: editionCost(100, 500) },
    { id: 'pierce', name: '穿透强化', description: '10秒内首击伤害翻倍，每发最多命中10个目标，后续逐个减半', cooldown: 30, level: 1, upgradeCostBase: editionCost(120, 600) },
    { id: 'laser', name: '激光聚焦', description: '8秒内单体光束伤害变为3倍，持续压制治疗', cooldown: 40, level: 1, upgradeCostBase: editionCost(150, 750) },
    { id: 'rocket', name: '火箭齐射', description: '所有火箭炮立即依次发射9枚火箭弹', cooldown: 20, level: 1, upgradeCostBase: editionCost(200, 1000) },
    { id: 'electro', name: '电磁过载', description: '10秒内电磁炮发射的炮弹伤害翻倍，可与重型目标加成叠加', cooldown: 35, level: 1, upgradeCostBase: editionCost(140, 700) },
    { id: 'titan', name: '泰坦之力', description: '15秒内双发平行弹，每发伤害提升50%，分别判断收割加成', cooldown: 45, level: 1, upgradeCostBase: editionCost(250, 1250) },
    { id: 'sniper', name: '狙击锁定', description: '所有狙击炮在10秒内暴击率提升至50%，射速提升100%', cooldown: 30, level: 1, upgradeCostBase: editionCost(300, 1500) },
    { id: 'anti-air', name: '防空网络', description: '所有防空炮在10秒内射程提升50%，射速提高50%', cooldown: 25, level: 1, upgradeCostBase: editionCost(100, 500) },
    { id: 'howitzer', name: '核弹打击', description: '立即刷新所有核弹发射井的发射冷却，需手动选择目标', cooldown: 60, level: 1, upgradeCostBase: editionCost(500, 2500) },
    { id: 'repair', name: '紧急修复', description: '5秒内核心治疗和建筑维修量×4，核心每秒上限12点、本轮45点。充盾速度不变', cooldown: 40, level: 1, upgradeCostBase: editionCost(200, 1000) },
    { id: 'storm', name: '风暴聚集', description: '所有风暴炮在10秒内击退距离提升至3格', cooldown: 30, level: 1, upgradeCostBase: editionCost(160, 800) },
    { id: 'magnetic', name: '磁力强化', description: '10秒内磁力炮减速提升至90%，牵引距离提升至1.6格', cooldown: 35, level: 1, upgradeCostBase: editionCost(180, 900) },
    { id: 'prism', name: '光棱折射', description: '所有光棱塔在10秒内反射次数增加7次，伤害提升50%', cooldown: 35, level: 1, upgradeCostBase: editionCost(220, 1100) },
    { id: 'poison', name: '剧毒扩散', description: '10秒内毒气扩散至1.5格，新增毒层伤害翻倍，附带2秒易伤', cooldown: 30, level: 1, upgradeCostBase: editionCost(150, 750) },
    { id: 'shockwave', name: '震荡冲击', description: '所有震荡炮在10秒内眩晕范围提升70%', cooldown: 35, level: 1, upgradeCostBase: editionCost(170, 850) },
    { id: 'beacon', name: '信标超频', description: '10秒内信标光环攻速加成提高至基础的两倍', cooldown: 35, level: 1, upgradeCostBase: editionCost(180, 900) },
    { id: 'amplifier', name: '棱镜过载', description: '10秒内增幅棱镜伤害光环提高至基础的两倍', cooldown: 35, level: 1, upgradeCostBase: editionCost(220, 1100) },
    { id: 'bastion', name: '穹顶护盾', description: '10秒内护卫穹顶减伤光环提高至基础的两倍', cooldown: 40, level: 1, upgradeCostBase: editionCost(210, 1050) }
  ],

  // 玩家技能数据
  playerSkills: [
    {
      id: 'force',
      name: '力之涌现',
      description: '所有炮塔伤害提升100%，持续10秒',
      cooldown: 25,
      cost: 55,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'sky',
      name: '天之降诞',
      description: '从天而降的陨石，对指定3x3区域造成1500点伤害',
      cooldown: 30,
      cost: 35,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'earth',
      name: '地之觉醒',
      description: '地震波，击退所有怪物2格距离并造成600点伤害',
      cooldown: 28,
      cost: 30,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'water',
      name: '水之生灵',
      description: '治疗核心40点生命值，并为核心提供20点临时护盾',
      cooldown: 20,
      cost: 25,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'wind',
      name: '风之涌动',
      description: '将所有怪物聚集到技能释放点，并造成400点伤害',
      cooldown: 22,
      cost: 15,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'ice',
      name: '冰之固结',
      description: '冻结所有怪物4秒，冻结期间怪物无法移动和攻击',
      cooldown: 26,
      cost: 40,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'life',
      name: '命之主宰',
      description: '随机对6个怪物造成1000点真实伤害（无视护甲）',
      cooldown: 24,
      cost: 45,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    },
    {
      id: 'ultimate',
      name: '终极信任',
      description: '对全图造成4000点巨大伤害，并给核心增加50点护盾值（终极技能）',
      cooldown: 60,
      cost: 100,
      level: 1,
      upgradeCostBase: playerUpgradeBase
    }
  ],

  // 玩家技能冷却状态
  playerSkillCooldowns: {},

  // 玩家技能状态标志
  isSkySkillActive: false,
  skySkillSelections: 0, // 天之降诞已选择的陨石数量
  isWindSkillActive: false,
  isEarthSkillActive: false,
  isIceSkillActive: false,

  // 技能冷却状态
  skillCooldowns: {},

  // 初始怪物数据
  monsterTypes: [
    { id: 'normal', name: '普通士兵', health: 100, speed: 3, coreDamage: 3, reward: 14, special: '最基础的怪物' },
    { id: 'fast', name: '极速士兵', health: 70, speed: 5.4, coreDamage: 3, reward: 15, special: '快如闪电，直逼防线' },
    { id: 'heavy', name: '重甲士兵', health: 220, speed: 1.7, coreDamage: 6, reward: 19, special: '移动坦克，坚不可摧' },
    { id: 'shield', name: '盾牌士兵', health: 190, speed: 2.1, coreDamage: 6, reward: 19, special: '保护保护，保护自身半径一格以内的怪物，让他们拥有45%的免伤效果（自己没有）' },
    { id: 'healer', name: '医疗兵', health: 135, speed: 2.6, coreDamage: 5, reward: 18, special: '每秒为两格内的怪物恢复8点生命，无尽阶段至少恢复最大生命的0.4%' },
    { id: 'drone', name: '无人机', health: 110, speed: 6, coreDamage: 7, reward: 18, special: '极速飞跃，无视地形飞向核心' },
    { id: 'bomber', name: '爆破兵', health: 130, speed: 2.7, coreDamage: 10, reward: 20, special: '倒计时结束后自爆，半径1.5格内炮塔损失240耐久。提前击杀可阻止爆炸' },
    { id: 'mech', name: '机械士兵', health: 270, speed: 2.1, coreDamage: 12, reward: 22, special: '机械之心，免疫眩晕效果和减速效果' },
    { id: 'thief', name: '窃取者', health: 85, speed: 5.5, coreDamage: 6, reward: 19, special: '高速突袭，击杀可获得额外赏金' },
    { id: 'charger', name: '冲锋兵', health: 175, speed: 3, coreDamage: 10, reward: 18, special: '极速冲锋，受到伤害后速度参数变为6' },
    { id: 'assassin', name: '刺客', health: 85, speed: 4.5, coreDamage: 9, reward: 18, special: '偷家偷家，受到伤害后无敌0.5s并且速度参数变为8' },
    { id: 'reaper', name: '收割者', health: 335, speed: 1.6, coreDamage: 16, reward: 24, special: '每3秒向随机方向发射3格激光，命中的炮塔损失180耐久' },
    { id: 'ice-mage', name: '寒冰法师', health: 160, speed: 2, coreDamage: 9, reward: 21, special: '寒冰冻结，登场后每隔三秒冻结一座随机建筑。建筑等级越高，冻结持续时间越短，最低约1.5秒' },
    { id: 'ghost', name: '幽灵', health: 125, speed: 3.9, coreDamage: 8, reward: 19, special: '幽灵穿梭，每隔7秒进入隐身状态0.8秒，无法被攻击' },
    { id: 'poisoner', name: '毒师', health: 150, speed: 2.4, coreDamage: 10, reward: 18, special: '毒气弥漫，释放毒气使周围2格内的炮塔中毒，攻击力降低50%，持续5秒' },
    { id: 'summoner', name: '召唤师', health: 245, speed: 1.9, coreDamage: 13, reward: 21, special: '召唤军团，每隔8秒召唤一个普通士兵' },
    { id: 'teleporter', name: '传送者', health: 115, speed: 2.6, coreDamage: 7, reward: 18, special: '每8秒向前传送至多2格，最后5格步行，受控时无法传送' },
    { id: 'splitter', name: '分裂者', health: 140, speed: 2.5, coreDamage: 7, reward: 18, special: '致命分裂，死亡时分裂成两个小怪物，每个小怪物拥有原血量的40%' },
    { id: 'vampire', name: '吸血鬼', health: 190, speed: 2.8, coreDamage: 12, reward: 20, special: '鲜血渴望，吸取周围炮塔的生命值，每秒使2格内炮塔损失12耐久' },
    { id: 'shielder', name: '护盾者', health: 240, speed: 2.4, coreDamage: 14, reward: 22, special: '能量护盾，护盾抵挡200点伤害，无尽阶段至少抵挡最大生命的12%，护盾破裂后5秒重新生成' },
    { id: 'berserker', name: '狂暴者', health: 240, speed: 3, coreDamage: 12, reward: 22, special: '狂暴之力，血量越低攻击力越高，每损失10%血量，核心伤害增加2' },
    { id: 'carapace', name: '甲壳卫士', health: 185, speed: 2, coreDamage: 8, reward: 22, special: '三层甲壳，每层抵挡一次攻击的60%伤害，怕速射、狙击和电磁破甲' },
    { id: 'sprinter', name: '疾行者', health: 105, speed: 3.6, coreDamage: 6, reward: 18, special: '生命低于40%时加速65%，减速和冻结可阻止冲刺' },
    { id: 'boss', name: '最终boss', health: 30000, speed: 1.7, coreDamage: BOSS_CORE_DAMAGE, reward: 350, special: '免疫击退，眩晕时间减半。在场时按波次独立显示血条，并在自身位置召唤以上的各种怪物，无尽阶段每8秒向至多两座炮塔发射火箭弹，每枚造成200点耐久伤害，可被防空炮拦截' }
  ],

  // 难度设置
  difficultySettings: {
    easy: { initialMoney: 1000, monsterHealthMultiplier: 0.8, monsterSpeedMultiplier: 1.0, monsterCoreDamageMultiplier: 0.8, rewardMultiplier: 1.1 },
    normal: { initialMoney: 800, monsterHealthMultiplier: 1.0, monsterSpeedMultiplier: 1.0, monsterCoreDamageMultiplier: 1.0, rewardMultiplier: 1 },
    hard: { initialMoney: 600, monsterHealthMultiplier: 1.5, monsterSpeedMultiplier: 1.2, monsterCoreDamageMultiplier: 1.5, rewardMultiplier: 1.1 },
    hell: { initialMoney: 500, monsterHealthMultiplier: 1.8, monsterSpeedMultiplier: 1.3, monsterCoreDamageMultiplier: 1.8, rewardMultiplier: 1.15 }
  },

  // 波数设置
  waveSettings: {
    baseMonsters: ['normal', 'fast', 'heavy'],
    allMonsters: ['normal', 'fast', 'heavy', 'shield', 'healer', 'drone', 'bomber', 'mech', 'thief', 'charger', 'assassin', 'reaper', 'ice-mage', 'ghost', 'poisoner', 'summoner', 'teleporter', 'splitter', 'vampire', 'shielder', 'berserker', 'carapace', 'sprinter'],
    bossMonster: 'boss',
    bossWave: 20, // 第20波是BOSS波
    // 无尽模式设置
    endlessMode: true,
    maxBaseWave: 20, // 20波后进入无尽模式
    maxMonsterCount: 120, // 最大怪物数量限制
    eliteMonsterChancePerWave: 0.003,
    eliteMonsterHealthMultiplier: 1.6,
    eliteMonsterSpeedMultiplier: 1.15,
    eliteMonsterRewardMultiplier: 1.5 // 精英怪物奖励倍数
  },

  // 游戏时间
  lastTime: 0,
  deltaTime: 0
};

// 保存初始数据（用于重置）

gameData.monsterTypes.find(m=>m.id==='boss').special=
  '免疫击退，风暴炮命中减速20%持续0.1秒，眩晕时长为普通怪的1/4，减速幅度为普通怪的1/2。可召唤援军，无尽阶段每8秒发射最多2枚火箭，每枚对建筑造成200点耐久伤害，可被防空炮拦截';
gameData.monsterTypes.find(m=>m.id==='boss').special += '。抵达任意核心造成200点伤害，立即战败。';
const reinforcements = [
  {id:'bulwark',name:'盾壳卫士',from:6,health:165,speed:2.5,coreDamage:6,reward:20,special:'前两次非真实伤害降低 75%，适合用速射炮先破防。'},
  {id:'mender',name:'再生体',from:9,health:145,speed:2.8,coreDamage:7,reward:21,special:'连续 2 秒未受伤后每秒恢复 5% 生命，持续伤害可中断再生。'},
  {id:'phase',name:'相位行者',from:12,health:135,speed:3.1,coreDamage:8,reward:23,special:'每隔 4 秒进入 1 秒相位状态，非真实伤害降低 65%。紫环亮起时可用真实伤害穿透。'},
  {id:'absorber',name:'脉冲吞噬者',from:15,health:185,speed:2.3,coreDamage:9,reward:26,special:'单次非真实伤害最多扣除 30% 最大生命，速射炮和持续伤害更有效。'},
  {id:'breaker',name:'破盾先锋',from:18,health:210,speed:2.6,coreDamage:12,reward:30,special:'触及核心时先额外摧毁最多 25 点护盾，额外损失不会扣除生命。'}
];
const invasionTypes=[
  ['burrow','钻地虫',26,120,3.6,'每 5 秒钻地 1 秒，短暂脱离锁定。用持续伤害追击。'],
  ['mirror','镜像兽',29,150,2.8,'首次进入战斗 3 秒后生成两个低血量幻象。'],
  ['escort','护航舰',32,175,2.7,'空中单位。为两格内最多四架无人机提供 30% 减伤。'],
  ['parasite','寄生体',35,110,3.2,'每两秒使附近一名地面友军加速 20%，持续两秒。'],
  ['jammer','干扰车',38,185,2.5,'每 6 秒干扰附近两座塔 2 秒，使其无法开启技能。'],
  ['priest','狂热祭司',41,160,2.9,'附近单位阵亡时提速 25%，持续 3 秒。'],
  ['truck','重装运输车',44,260,2,'被击毁后放出两名步兵。'],
  ['walker','时间行者',47,165,3.2,'首次半血时后退两格，恢复 20% 生命。禁疗可以阻止回复。']
].map(([id,name,from,health,speed,special])=>({id,name,from,health,speed,special,reward:25,coreDamage:8}));
const specialistEnemies=[
  ['phalanx','盾阵兵',22,210,2.2,'为身边最多三名地面友军减伤 30%。在入口用单体火力先击破盾阵。'],
  ['adaptive','适应兽',28,175,2.9,'两秒内连续受到同类塔直击时逐次减伤 12%，最多 48%。交叉使用不同武器。'],
  ['scavenger','吞噬兽',34,245,2.4,'附近有单位阵亡时回复 12% 生命，最多三次。激光炮的禁疗能打断回复。'],
  ['decoy','诱饵机',39,130,3.1,'首次半血时释放两架低血量无人机。用防空炮溅射清理诱饵。'],
  ['besieger','攻城兽',46,315,1.9,'每 8 秒锁定附近建筑，预警 1.5 秒后发射火箭。击杀可打断蓄力，防空炮可以拦截。']
].map(([id,name,from,health,speed,special])=>({id,name,from,health,speed,special,reward:28,coreDamage:9}));
reinforcements.push(...invasionTypes,...specialistEnemies);
gameData.monsterTypes.push(...reinforcements);
const initialMonsterTypes = JSON.parse(JSON.stringify(gameData.monsterTypes));

// 拐点展开成单格路径，移动、禁建、战场和选图预览共用同一份坐标。
function expandRoute(points) {
  const path = [];
  const seen = new Set();
  let [x, y] = points[0];
  function append() {
    const key = x + ',' + y;
    if (x < 0 || x >= 18 || y < 0 || y >= 12 || seen.has(key)) throw Error('无效路径 ' + key);
    seen.add(key);
    path.push({x, y});
  }
  append();
  for (const [tx, ty] of points.slice(1)) {
    if (tx !== x && ty !== y) throw Error('路径必须沿网格移动');
    while (x !== tx || y !== ty) {
      x += Math.sign(tx - x);
      y += Math.sign(ty - y);
      append();
    }
  }
  return path;
}

function makeMap(name, color, ...lanes) {
  return mapFromRoutes(name,color,lanes.map(expandRoute));
}

function mapFromRoutes(name, color, routes) {
  const entries=routeEndpoints(routes,0),cores=routeEndpoints(routes,-1);
  return {name, color, entries, cores, gridSize: {width: 18, height: 12}, path: routes[0] || [], routes, blockedCells: new Set()};
}

function routeEndpoints(routes,index){
  const unique=new Map();
  for(const route of routes){
    const p=route.at(index);
    unique.set(p.x+','+p.y,p);
  }
  return [...unique.values()];
}

const mapConfigs = {
  classic: makeMap('经典地图', '#60a5fa',
    [[0,0],[4,0],[4,2],[8,2],[8,5],[3,5],[3,8],[13,8],[13,10],[17,10]]),
  spiral: makeMap('螺旋地图', '#b794ff',
    [[0,1],[16,1],[16,10],[2,10],[2,3],[14,3],[14,8],[4,8],[4,5],[11,5]]),
  zigzag: makeMap('之字形地图', '#38dfb5',
    [[0,1],[15,1],[15,4],[2,4],[2,7],[15,7],[15,10],[0,10]]),
  cross: makeMap('十字地图', '#ffca62',
    [[0,4],[7,4],[7,0],[10,0],[10,4],[16,4],[16,7],[10,7],[10,11],[7,11],[7,7],[1,7]]),
  maze: makeMap('迷宫地图', '#ff97bb',
    [[0,1],[5,1],[5,6],[3,6],[3,3],[1,3],[1,10],[7,10],[7,1],[11,1],[11,4],
     [9,4],[9,8],[12,8],[12,10],[16,10],[16,6],[14,6],[14,1],[17,1]]),
  dual: makeMap('双通道地图', '#91a3ff',
    [[1,0],[1,1],[4,1],[4,4],[8,4],[8,1],[14,1],[14,5],[17,5]],
    [[0,9],[4,9],[4,6],[8,6],[8,9],[14,9],[14,5],[17,5]]),
  fortress: makeMap('堡垒地图', '#35d6d0',
    [[0,10],[2,10],[2,1],[5,1],[5,3],[7,3],[7,1],[10,1],[10,3],[12,3],[12,1],
     [15,1],[15,10],[5,10],[5,6],[12,6],[12,8],[8,8]]),
  random: makeMap('随机地图', '#ff995f')
};

// 电脑版第二批手工路线，卡片和对局共用同一份数据。
const extraMaps = {
  pulse: ['脉冲电网','#62e8bb','高低脉冲，塔位可兼顾多段路线',
    [[0,6],[2,6],[2,3],[4,3],[4,8],[6,8],[6,1],[8,1],[8,10],[10,10],[10,4],[12,4],[12,8],[14,8],[14,5],[17,5]]],
  crown: ['王冠高地','#ffd05b','穿越三座尖塔，回守王座',
    [[0,2],[1,2],[1,9],[16,9],[16,2],[14,2],[14,5],[11,5],[11,3],[10,3],[10,0],[7,0],[7,3],[6,3],[6,5],[3,5],[3,7],[9,7]]],
  wings: ['蝶翼回廊','#fa93d4','两翼包夹，中央合流',
    [[0,1],[7,1],[7,4],[4,4],[4,7],[1,7],[1,10],[8,10],[8,6]],
    [[17,2],[17,1],[10,1],[10,4],[13,4],[13,7],[16,7],[16,10],[10,10],[10,6],[8,6]]],
  tide: ['逆流海峡','#40c9ff','海峡两岸反向行军，分守双核',
    [[0,1],[5,1],[5,4],[10,4],[10,1],[15,1],[15,4],[17,4]],
    [[17,10],[12,10],[12,7],[7,7],[7,10],[2,10],[2,7],[0,7]]],
  fork: ['霜刃山口','#9ddfff','共用前段，山口分流至上下双核',
    [[0,5],[2,5],[2,1],[5,1],[5,9],[8,9],[8,5],[11,5],[11,1],[15,1],[15,3],[17,3]],
    [[0,5],[2,5],[2,1],[5,1],[5,9],[8,9],[8,5],[11,5],[11,9],[15,9],[15,7],[17,7]]],
  trident: ['三叉戟港','#bfa3ff','三路并进，留意中线突袭',
    [[0,0],[4,0],[4,3],[9,3],[9,0],[14,0],[14,2],[17,2]],
    [[2,5],[6,5],[6,7],[11,7],[11,5],[17,5]],
    [[0,11],[4,11],[4,9],[9,9],[9,11],[14,11],[14,9],[17,9]]],
  compass: ['四方风眼','#ff797e','四面来袭，最后齐聚风眼',
    [[0,1],[7,1],[7,3],[3,3],[3,5],[8,5]],
    [[17,10],[10,10],[10,8],[14,8],[14,6],[8,6],[8,5]],
    [[16,0],[16,4],[12,4],[12,1],[9,1],[9,5],[8,5]],
    [[1,11],[1,7],[5,7],[5,10],[7,10],[7,5],[8,5]]],
  basin: ['沉降盆地','#95cf98','双环回折，中央高地覆盖内外两圈',
    [[0,6],[2,6],[2,1],[15,1],[15,10],[4,10],[4,3],[13,3],[13,8],[6,8],[6,5],[11,5],[11,6]]],
  relay: ['折光棱镜','#e2a0ff','对角双线穿过同一交叉口，随后分流',
    [[0,1],[6,1],[6,5],[12,5],[12,9],[17,9]],
    [[16,0],[9,0],[9,8],[3,8],[3,11]]],
  lock: ['双闸水道','#6fc5ee','两侧闸门汇入中线，再向上下游分流',
    [[0,1],[4,1],[4,5],[11,5],[11,2],[17,2]],
    [[1,11],[1,8],[4,8],[4,5],[11,5],[11,9],[17,9]]],
  spire: ['烽火哨站','#efa973','三条短路分别突袭，分配远程火力',
    [[0,1],[6,1],[6,3],[13,3],[13,0]],
    [[17,5],[9,5],[9,7],[4,7],[4,5],[0,5]],
    [[2,11],[2,9],[11,9],[11,11],[17,11]]],
  delta: ['星河三角洲','#64dfec','一条长干道，五处分流出口',
    ...[1,3,5,7,9].map(y=>[[0,6],[2,6],[2,1],[6,1],[6,10],[9,10],[9,5],[12,5],[12,y],[17,y]])]
};
for (const [id,[name,color,description,...lanes]] of Object.entries(extraMaps)) {
  mapConfigs[id]={...makeMap(name,color,...lanes),description};
}

// 按顺序配对两端，较少的一侧轮流复用，避免改变每波出怪总数。
function routeScaffold(length,entries,cores) {
  const choose=list=>list[Math.floor(Math.random()*list.length)];
  const offsets=[[],[0],[-4,2],[-4,0,4],[-4,-2,2,4],[-4,-2,0,2,4]];
  // 两个方向都从可达的行列范围取样。超长图需要较宽的主干区。
  const verticalAxis=length<=65 && Math.random()<.46;
  const width=verticalAxis?12:18, height=verticalAxis?18:12;
  const center=cores===1&&length>=20?Math.floor(Math.random()*height):
    4+Math.floor(Math.random()*(height-8));
  const flipX=Math.random()<.5, flipY=Math.random()<.5;
  const point=(x,y)=>{
    if(verticalAxis)[x,y]=[y,x];
    return [flipX?17-x:x,flipY?11-y:y];
  };
  const count=Math.max(entries,cores);
  const pairs=Array.from({length:count},(_,i)=>[
    offsets[entries][Math.floor((i+.5)*entries/count)],
    offsets[cores][Math.floor((i+.5)*cores/count)]
  ]);
  // 短图空间紧凑，单独连接各对端点，禁止穿过其他出入口。
  if(length<=12) {
    const start=u=>[5+(length-10)+(entries===3 && !u?2:Math.abs(u)%4),center+u];
    const blocked=new Set(pairs.flatMap(([u,v])=>[start(u).join(),[0,center+v].join()]));
    const lanes=pairs.map(([u,v])=>{
      const path=[],target=center+v,used=new Set();
      function walk(x,y,left){
        const key=x+','+y;
        if(!left)return x===0 && y===target && !!path.push(point(x,y));
        if(x<1||x>=width||y<0||y>=height||x+Math.abs(y-target)>left||
          used.has(key)||(path.length && blocked.has(key)))return false;
        path.push(point(x,y));used.add(key);
        const dy=y<target?1:-1;
        if(walk(x-1,y,left-1)||walk(x,y+dy,left-1)||walk(x,y-dy,left-1)||walk(x+1,y,left-1))return true;
        path.pop();used.delete(key);return false;
      }
      if(!walk(...start(u),length-1))throw Error('无法连接短路线');
      return path;
    });
    return makeMap('随机地图','#ff995f',...lanes);
  }
  // 每列只走一个方向。最短走法直达终点行，最长走法交替触及上下边界。
  // 单核心可以直接抵达，也可在靠边两列转向。先扣除这一段，再分配主干长度。
  const exits=[];
  const reach=Math.min(6,length-9);
  for(let i=0;i<height;i++)if(Math.abs(i-center)<=reach)exits.push(i);
  const goal=cores===1?choose(exits):center;
  const tail=cores===1?Math.abs(goal-center):4;
  function possible(cols,row,end,left) {
    if(!cols)return row===end && left===0;
    const direct=Math.abs(row-end);
    const max=(cols-1)*(height-1)+(cols%2?direct:Math.abs(height-1-row-end));
    return left>=direct && left<=max && (left-direct)%2===0;
  }
  const options=[];
  for(let extra=4;extra<=8;extra++) {
    for(let join=4;join<width-extra;join++){
      const vertical=length-1-join-extra-tail;
      for(let end=4;end<height-4;end++){
        if(possible(join-3,center,end,vertical))options.push({extra,join,vertical,end});
      }
    }
  }
  const {extra,join,vertical,end}=choose(options);
  const trunk=[];
  let row=center,left=vertical;
  for(let x=3;x<join;x++){
    trunk.push(point(x,row));
    const choices=[];
    for(let next=0;next<height;next++){
      if(possible(join-x-1,next,end,left-Math.abs(next-row)))choices.push(next);
    }
    const next=choose(choices);
    left-=Math.abs(next-row);
    row=next;
    trunk.push(point(x,row));
  }
  trunk.push(point(join,end));
  trunk.reverse();
  const exitColumn=Math.random()<.5?1:2;
  const lanes=pairs.map(([u,v])=>{
    const turn=join+extra-Math.abs(u);
    const route=[point(turn,end+u),point(turn,end),...trunk,point(2,center)];
    if(cores===1){
      route.push(point(exitColumn,center),point(exitColumn,goal),point(0,goal));
      return route;
    }
    // 多核路线的任意出口距汇合点均为六步，核心位于地图边界。
    if(!v)route.push(point(2,center+2),point(1,center+2),point(1,center));
    else if(Math.abs(v)===2)route.push(point(2,center+v*1.5),point(1,center+v*1.5),point(1,center+v));
    else route.push(point(2,center+v));
    route.push(point(0,center+v));
    return route;
  });
  return makeMap('随机地图','#ff995f',...lanes);
}

// 在不同位置分流，再从汇合格反向生长等长支路。共用入口的路线整组修改，
// 其余路线和保留段均标为不可用，所以任何一次尝试都不会截断其他入口。
const routeNeighbors=Array.from({length:216},(_,i)=>
  [i%18?i-1:-1,i%18<17?i+1:-1,i-18,i+18].filter(j=>j>=0&&j<216));
function growEntrance(group,others,attempts){
  const reserved=new Uint8Array(216);
  const main=group[0];
  const peers=[...new Set(others.map(l=>l[0]))];
  let limit=Math.min(main.length-2,26);
  for(let i=1;i<=limit;i++)if(group.some(l=>l[i]!==main[i])){limit=i-1;break}
  if(!limit)return false;
  const fixed=new Uint8Array(216);
  for(const lane of others)for(const p of lane)fixed[p]=1;
  let best=null,bestScore=-Infinity;
  for(let attempt=0;attempt<attempts;attempt++){
    const depth=1+Math.floor(Math.random()*Math.min(limit,[5,12,26][attempt%3]));
    reserved.set(fixed);
    for(const lane of group)for(let i=depth;i<lane.length;i++)reserved[lane[i]]=1;
    const arm=[];
    let at=main[depth],dir=at-main[depth+1],bends=0,crowd=0;
    for(let i=0;i<depth;i++){
      let pick=-1,high=-Infinity,touch=0;
      for(const step of routeNeighbors[at]){
        if(reserved[step])continue;
        let near=-1;
        for(const adj of routeNeighbors[step])near+=reserved[adj];
        const merit=Math.random()*3+(step-at===dir?1.25:0)-near*1.9;
        if(merit>high){high=merit;pick=step;touch=near}
      }
      if(pick<0)break;
      if(dir!==pick-at)bends++;
      dir=pick-at;at=pick;reserved[at]=1;arm.push(at);crowd+=touch;
    }
    if(arm.length!==depth||at===main[0])continue;
    const x=at%18,y=Math.floor(at/18);
    let gap=8;
    for(const p of peers)gap=Math.min(gap,Math.hypot(p%18-x,Math.floor(p/18)-y));
    if(gap<2)continue;
    if(peers.length===1&&(peers[0]%18===x||Math.floor(peers[0]/18)===y))continue;
    if(peers.length>1){
      const dx=peers[0]%18-x,dy=Math.floor(peers[0]/18)-y;
      if(peers.every(p=>(p%18-x)*dy===(Math.floor(p/18)-y)*dx))continue;
    }
    const score=Math.random()*4+gap*.85+Math.min(depth,12)*.21-bends*.52-crowd*1.2;
    if(score>bestScore){best=arm;bestScore=score}
  }
  if(!best)return false;
  for(const lane of group)for(let i=0;i<best.length;i++)lane[i]=best[best.length-i-1];
  return true;
}

// 从外围核心向棋盘另一侧铺设长路线，给最后几排预留分叉空间。
// 折返点随行变化。剩余容量允许时隔行留出建塔带。
function borderSpine(length){
  const transpose=Math.random()<.5,w=transpose?12:18,h=transpose?18:12;
  const flipX=Math.random()<.5,flipY=Math.random()<.5;
  const margin=transpose?2:3,minRow=w-2*margin;
  const inset=()=>Math.floor(Math.random()*(margin+1));
  const lane=[];
  let x=inset(),y=0,dir=1;
  function add(){
    const a=flipX?w-1-x:x,b=flipY?h-1-y:y;
    lane.push(transpose?18*a+b:18*b+a);
  }
  add();
  while(lane.length<length){
    const turn=dir>0?w-1-inset():inset();
    while(x!==turn&&lane.length<length){x+=dir;add()}
    const need=Math.ceil((length-lane.length)/minRow);
    const gap=y+2+need<=h-3&&Math.random()<.56?2:1;
    for(let i=0;i<gap&&lane.length<length;i++){y++;add()}
    dir=-dir;
  }
  return lane.reverse();
}

function branchedMap(length,entries,cores) {
  const cells=route=>route.map(p=>18*p.y+p.x);
  const assemble=lanes=>mapFromRoutes('随机地图','#ff995f',
    lanes.map(lane=>lane.map(i=>({x:i%18,y:Math.floor(i/18)}))));
  // 单核图还可以从一条完整的横向或纵向主路生长出其余入口。
  // 空地不足时，改用预留了所有端点的骨架，避免无限重试。
  if(cores===1&&Math.random()<.76){
    const tree=[length>=28&&Math.random()<.62?borderSpine(length):cells(singleRouteMap(length).path)];
    while(tree.length<entries){
      const next=tree[Math.floor(Math.random()*tree.length)].slice();
      if(!growEntrance([next],tree,28))break;
      tree.push(next);
    }
    if(tree.length===entries)return assemble(tree);
  }
  const base=routeScaffold(length,entries,cores);
  const lanes=base.routes.map(cells);
  const groups=new Map();
  for(const lane of lanes){
    if(!groups.has(lane[0]))groups.set(lane[0],[]);
    groups.get(lane[0]).push(lane);
  }
  const order=[...groups.values()];
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  for(const group of order)growEntrance(group,lanes.filter(l=>!group.includes(l)),14);
  return assemble(lanes);
}

// 单入口地图保留横向和纵向两类折返。
function generateRandomMap(length, entries = 1, cores = 1) {
  if (!Number.isInteger(length) || length < 10 || length > 114) throw RangeError('路径长度须为 10–114 格');
  for(const n of [entries,cores])if(!Number.isInteger(n)||n<1||n>5)throw RangeError('入口和核心数量须为 1–5');
  return entries>1||cores>1 ? branchedMap(length,entries,cores) : singleRouteMap(length);
}

function singleRouteMap(length) {
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const vertical = Math.random() < 0.5;
  const width = vertical ? 12 : 18;
  const height = vertical ? 18 : 12;
  const mirror = Math.random() < 0.5;
  const flip = Math.random() < 0.5;
  function transform(x,y) {
    if (mirror) x = width - 1 - x;
    if (flip) y = height - 1 - y;
    return vertical ? [y,x] : [x,y];
  }

  const center = Math.floor(height / 2) - pick([0,1]);
  const target = center + pick([-1,0,1]);

  // 按剩余长度筛选可行拐点。长图可以增加折返，短图优先留出建塔空间。
  const span = Math.min(width - 3, Math.floor(length * (0.4 + Math.random() * 0.25)));
  let remaining = length - 3 - span;
  const capacity = height - 1;
  const firstReach = Math.max(center, capacity - center);
  const minLegs = 1 + Math.ceil(Math.max(0, remaining - firstReach) / capacity);
  const legs = Math.min(span + 1, remaining, Math.max(minLegs, Math.min(
    Math.floor(span / 2) + 1, Math.round(remaining / (3 + Math.random() * 5)))));
  const gaps = Array(legs + 1).fill(0);
  for (let i = 1; i < legs; i++) gaps[i] = 1;
  let spare = span - (legs - 1);
  const indices = Array.from({length:legs - 1}, (_,i)=>i+1);
  while (spare > 0 && indices.length) {
    gaps[indices.splice(Math.floor(Math.random()*indices.length), 1)[0]]++;
    spare--;
  }
  while (spare-- > 0) gaps[Math.floor(Math.random() * gaps.length)]++;

  let x = 2, y = center;
  const points = [transform(x,y)];
  for (let i = 0; i < legs; i++) {
    x += gaps[i];
    points.push(transform(x,y));
    const left = legs - i - 1;
    const choices = [];
    for (let row = 0; row < height; row++) {
      const distance = Math.abs(row - y);
      const rest = remaining - distance;
      const limit = left ? Math.max(row, capacity - row) + capacity * (left - 1) : 0;
      if (distance && rest >= left && rest <= limit) choices.push(row);
    }
    const next = pick(choices);
    remaining -= Math.abs(next - y);
    y = next;
    points.push(transform(x,y));
  }
  points.push(transform(2 + span,y));
  const trunk = expandRoute(points);
  const branch = expandRoute([transform(1,center),transform(1,target),transform(0,target)]);
  const lane = trunk.slice(0,length - branch.length).reverse().concat(branch);
  return makeMap('随机地图', '#ff995f', lane.map(p=>[p.x,p.y]));
}

// 评估随机图的可玩性。路线可以共享一小段合流区，但不能把整张图压成一条拥挤的走廊。
function routeLayoutScore(map,style) {
  const traffic=new Uint8Array(216),occupied=new Set();
  let turns=0;
  for(const route of map.routes) {
    for(const p of route) { traffic[p.y*18+p.x]++; occupied.add(p.x+','+p.y); }
    for(let i=2;i<route.length;i++) {
      const a=route[i-2],b=route[i-1],c=route[i];
      if((a.x-b.x)!==(b.x-c.x)||(a.y-b.y)!==(b.y-c.y))turns++;
    }
  }
  const starts=map.entries,cores=map.cores;
  const pairGap=(list)=>list.length<2?8:Math.min(...list.flatMap((a,i)=>list.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))));
  const startGap=pairGap(starts),coreGap=pairGap(cores);
  let span=0;
  for(const a of starts)for(const b of starts)span+=Math.hypot(a.x-b.x,a.y-b.y);
  span/=Math.max(1,starts.length*(starts.length-1));
  const maxTraffic=Math.max(...traffic),usable=216-occupied.size;
  let localCoverage=0;
  for(let k=0;k<216;k++)if(!traffic[k]) {
    const x=k%18,y=Math.floor(k/18);let score=0;
    for(let j=Math.max(0,y-4);j<=Math.min(11,y+4);j++) {
      const span=Math.floor(Math.sqrt(16-(j-y)**2));
      for(let a=Math.max(0,x-span);a<=Math.min(17,x+span);a++)score+=traffic[18*j+a];
    }
    localCoverage=Math.max(localCoverage,score);
  }
  // 入口和核心必须有呼吸空间，避免第一眼看起来像一条直线。
  const endpointPenalty=Math.max(0,2-startGap)*8+Math.max(0,2-coreGap)*8;
  if(style==='cluster') return localCoverage*1.6+maxTraffic*2+turns*.08+usable*.03-endpointPenalty;
  if(style==='spread') return usable*.22+span*2.5+startGap*1.5+coreGap*1.5+turns*.08-localCoverage*.85-maxTraffic*1.8-endpointPenalty;
  return usable*.1+span*.75+turns*.12+startGap+coreGap-localCoverage*.15-maxTraffic*.35-endpointPenalty;
}

// 两两间距不受端点编号、整体平移和镜像影响，换图时优先排除同形入口。
function entryShape(map){
  const distances=[];
  map.entries.forEach((a,i)=>{
    for(let j=0;j<i;j++){
      const b=map.entries[j];
      distances.push((a.x-b.x)**2+(a.y-b.y)**2);
    }
  });
  return distances.sort((a,b)=>a-b).join(',');
}

// 区分横向铺开、纵向分布和四周散开，避免长图连续把入口挤在同一条窄带里。
function entryAxis(map){
  const xs=map.entries.map(p=>p.x),ys=map.entries.map(p=>p.y);
  const width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys);
  return width>height*1.3?'horizontal':height>width*1.3?'vertical':'mixed';
}

// 在满足相同端点数和长度的候选中，按建造空间、端点分散和路线形状选图。
function chooseRouteLayout(length,entries,cores,style,previous) {
  let best,merit=-Infinity;
  const shape=entries>1&&previous?.entries?.length===entries?entryShape(previous):null;
  const axis=shape&&entries>=4&&style==='any'?entryAxis(previous):null;
  const signature=entries===1&&previous&&JSON.stringify(previous.routes);
  const attempts=style==='any'?(entries>=4?9:6):18;
  for(let i=0;i<attempts;i++) {
    const map=generateRandomMap(length,entries,cores);
    const same=shape!==null?shape===entryShape(map):signature&&signature===JSON.stringify(map.routes);
    const score=routeLayoutScore(map,style)-(same?10000:0)-(axis&&axis===entryAxis(map)?11:0);
    if(score>merit){best=map;merit=score}
  }
  return best;
}

function mapCores(map = mapConfigs[gameData.selectedMap]) {
  if(map===mapConfigs[gameData.selectedMap]&&gameData.operation?.route)return [gameData.operation.route.at(-1)];
  return map.cores;
}

// 平衡参数以建造时的数据为基准，技能加成和升级互不覆盖。
const baseTowerHealth = 2000;
{
  gameData.towerTypes.push({id:'hunter',name:'追猎炮',range:6,damage:46,fireRate:.52,
    price:editionCost(90,900),special:'只对地。连续射击同一目标，每发增加20%基础伤害，最多5层。更换目标后重新积累。'});
  gameData.skills.push({id:'hunter',name:'猎手直觉',description:'8秒内追猎炮直接以满层伤害射击，切换目标时也生效。',cooldown:30,level:1,upgradeCostBase:editionCost(160,800)});
  for(const skin of Object.values(gameData.towerSkins.availableSkins))skin.colors.hunter=skin.colors.sniper||'#d99c67';
  const supportPalette={default:['#f5c451','#bf7cff','#5aa9d6'],gold:['#f4c95d','#d3a64a','#87b7c9'],neon:['#f8e16c','#ff78dd','#62f5ff'],crystal:['#ffe6a6','#d9b8ff','#a6e3ff'],shadow:['#8f7130','#60428f','#315b78'],rainbow:['#f59e0b','#c084fc','#22d3ee'],cyber:['#d8ee55','#8cf7ff','#57a5ff'],dragon:['#f29b38','#9a63e8','#4b9bd5'],phoenix:['#ffb347','#f36aff','#68d8ff'],galaxy:['#e8b4ff','#a78bfa','#67e8f9'],mech:['#d2b46a','#8c8aa8','#6c9bb5'],elemental:['#f7b267','#b084eb','#6bc9c8']};
  for(const skin of Object.values(gameData.towerSkins.availableSkins)){const p=supportPalette[skin.id]||supportPalette.default;skin.colors.beacon??=p[0];skin.colors.amplifier??=p[1];skin.colors.bastion??=p[2];}
  const info={
    storm:'沿路径击退0.5格，Boss免疫击退，改为减速20%持续0.1秒',
    ice:'命中减速25%，持续5秒',laser:'对地单体瞬时命中，造成伤害后禁止目标接受治疗和再生1.5秒',
    pierce:'直线最多命中5个目标，后续伤害逐个减半',
    rocket:'半径0.65格，最多溅射2个目标，各受25%伤害。对重甲、机械和Boss仅造成55%伤害',
    'anti-air':'仅对空，半径0.85格，最多2个邻近无人机各受35%伤害。每4秒拦截1枚Boss火箭',
    howitzer:'手动打击半径1.65格内最近的10个目标，造成真实伤害',
    magnetic:'每次脉冲影响最近4个地面目标，牵引最多0.8格，减速22.5%持续1.6秒。Boss免疫牵引，机械士兵免疫控制',
    prism:'最多折射2次，每次伤害降低40%，折射距离最多2格',
    shockwave:'半径0.8格内最多眩晕3个目标0.75秒，Boss时间为1/4，机械士兵免疫'
  };
  const skills={storm:'10秒内风暴炮伤害翻倍，击退距离不变',ice:'10秒内命中冻结0.8格内最多3个目标2秒',rocket:'每座火箭炮同时发射5枚火箭弹',
    magnetic:'10秒内减速提升至45%，牵引距离提升至1.6格',prism:'10秒内最多折射4次，伤害提升50%',
    poison:'10秒内毒层伤害翻倍，扩散至0.75格内最多2个额外目标'};
  info.bastion='邻塔减伤18%至28%，技能期间36%至50%，同类只取最强';
  for (const t of gameData.towerTypes) if (info[t.id]) t.special=info[t.id];
  skills.beacon='10秒内信标攻速光环翻倍';
  skills.amplifier='10秒内增幅棱镜伤害光环翻倍';
  skills.bastion='10秒内减伤翻倍，上限50%';
  for (const s of gameData.skills) if (skills[s.id]) s.description=skills[s.id];
}
// 两种地面武器沿用现有升级曲线。蓄能以战斗秒计，回旋按单程分别结算。
const newWeapons=[
  ['capacitor','蓄能炮',6,120,1.75,115,'每秒蓄力增加 50% 伤害，4 秒满蓄为 3 倍。每次发射后清空，适合守住间歇来敌的后段。','超载放电','8 秒内每发都以满蓄力发射。','electro'],
  ['glaive','回旋炮',4,49,1.6,105,'沿直线飞到射程尽头再返回。去程和回程各命中至多 3 个地面目标，同一目标每程只命中一次。','回风刃阵','8 秒内发出的飞刃每程最多命中 5 个目标，回程伤害翻倍。','storm']
];
for(const [id,name,range,damage,fireRate,price,special,skill,description,palette] of newWeapons){
  gameData.towerTypes.push({id,name,range,damage,fireRate,price:editionCost(price,price*10),special});
  gameData.skills.push({id,name:skill,description,cooldown:32,level:1,upgradeCostBase:editionCost(180,900)});
  for(const skin of Object.values(gameData.towerSkins.availableSkins))skin.colors[id]=skin.colors[palette]||(id==='capacitor'?'#dda650':'#3cc4b4');
}
const initialTowerTypes = JSON.parse(JSON.stringify(gameData.towerTypes));
const MAX_TOWER_LEVEL = 50;
const playerLevelCap = 20;
function levelStats(base, level, cap=MAX_TOWER_LEVEL) {
  const n = (level - 1)*59/(cap-1);
  const fixedRange = ['sniper','repair','howitzer'].includes(base.id);
  const growth = 1 + 0.32 * n + 0.012 * n * n / (1 + n / 50);
  const haste = 1 + 0.65 * n / (n + 10);
  return {
    damage: Math.round(base.damage * growth),
    range: fixedRange ? base.range : base.range + Math.min(3, Math.floor(n / 5)),
    fireRate: Number((base.fireRate / haste).toFixed(4)),
    maxHealth: baseTowerHealth + Math.round(200 * n / (1 + n / 40))
  };
}


function upgradeBy(tower, levels) {
  levels = Math.min(levels, MAX_TOWER_LEVEL - tower.level);
  if (levels <= 0) return;
  const base = tower.baseStats || gameData.towerTypes.find(t => t.id === tower.type);
  const before = levelStats(base, tower.level);
  const after = levelStats(base, tower.level + levels);
  for (const key of ['damage','range','fireRate']) {
    const original = 'original' + key[0].toUpperCase() + key.slice(1);
    const normal = tower[original] ?? tower[key];
    const factor = normal ? tower[key] / normal : 1;
    let value = normal === before[key] ? after[key] :
      Number((normal + after[key] - before[key]).toFixed(4));
    if (key === 'fireRate') value = Math.max(Math.min(0.05, after.fireRate), value);
    if (tower[original] !== undefined) tower[original] = value;
    tower[key] = Number((value * factor).toFixed(4));
  }
  tower.maxHealth = tower.health = tower.mastery==='reinforced'?Math.round(after.maxHealth*1.35):after.maxHealth;
  tower.guardUsed = false;
  tower.level += levels;
}

function repairAmount(level) {
  return 1 + Math.floor(6 * (level - 1) / (level + 9));
}

const endlessTuning={
  easy:{horizon:500,pressure:.88,stipend:3},
  normal:{horizon:300,pressure:1.55,stipend:3},
  hard:{horizon:150,pressure:1.08,stipend:2.6},
  hell:{horizon:110,pressure:1.25,stipend:1}
};
const challengeRules={
  standard:{name:'标准规则',initial:1,reward:1,health:1,speed:1,coreDamage:1,towerDamage:1},
  austerity:{name:'紧缩补给',initial:.78,reward:.84,health:1,speed:1,coreDamage:1,towerDamage:1},
  onslaught:{name:'高速入侵',initial:.95,reward:1.12,health:1.1,speed:1.12,coreDamage:1.1,towerDamage:1},
  climate:{name:'气象战线',initial:1,reward:1,health:1,speed:1,coreDamage:1,towerDamage:1},
  attrition:{name:'消耗战',initial:.9,reward:.95,health:1.06,speed:1.04,coreDamage:1.08,towerDamage:1.18}
};
function currentChallengeRule(){return challengeRules[gameData.challengeMode]||challengeRules.standard}
function monsterStats(base, wave, difficulty) {
  const n = Math.max(0, wave - 1);
  const late = Math.max(0, wave - 20);
  const boss = base.id === 'boss';
  const challenge=currentChallengeRule();
  // 普通波同时增加人数与单体血量；20 波后改为较缓的独立曲线。
  const early = Math.min(n, 19);
  const pressure = Math.max(0, wave - 70);
  // 无尽模式逐渐拉开难度，标准战役沿用原曲线。
  const tuning = gameData.waveSettings.endlessMode && endlessTuning[gameData.difficulty];
  // 简单模式满级阵容的余量较大，300 波以后逐渐提高压力，不改变前期或其他难度。
  const lateEasy=tuning===endlessTuning.easy ? Math.max(0,wave-300)/200 : 0;
  let endurance = tuning ? 1 + tuning.pressure * (Math.max(0,wave-50)/(tuning.horizon-50)) ** 2
    + 1.08*lateEasy*lateEasy
    + (tuning===endlessTuning.easy ? 3.1*(Math.max(0,wave-465)/65)**2 : 0)
    + (tuning===endlessTuning.normal ? 1.9*(Math.max(0,wave-210)/100)**2 : 0) : 1;
  // 困难经典无尽在百波后逐步加压，到达原曲线的 1.5 倍后不再扩大差距。
  // 只影响新生成单位的生命和与普通兵生命挂钩的技能，不改淘金和演练。
  if(tuning===endlessTuning.hard&&wave>100&&operations.mode()==='classic'&&!frontier.practice){
    endurance+=Math.min(endurance*.5,1.15*((wave-100)/60)**2);
  }
  // 肉鸽仅在无尽中后段追加压力，弥补多轮强化和遗物带来的持续增幅。
  const roguePressure=tuning&&gameData.rogue?1+Math.min(2.4,1.25*(Math.max(0,wave-100)/Math.max(100,tuning.horizon-100))**1.65):1;
  const growth = boss ? (wave / 20) ** 1.36 * (1 + pressure * 0.0017) :
    1 + 0.10 * early + 0.009 * early * early + late * (0.23 + 0.00065 * late)
    + 0.0009 * pressure * pressure;
  // 高难度的移速与血量加成逐步收敛，避免两者和精英倍率一起放大。
  const spread = 1 - 0.78 * late / (late + 45);
  const adjust = multiplier => multiplier > 1 ? 1 + (multiplier - 1) * spread : multiplier;
  return {
    health: Math.round(base.health * adjust(difficulty.monsterHealthMultiplier) * growth * endurance * roguePressure * challenge.health * (1+.14*contractRank("overdrive"))),
    speed: base.speed * adjust(difficulty.monsterSpeedMultiplier) * challenge.speed * (1+.1*contractRank("rush")) * (1 + 0.55 * n / (n + 55)),
    coreDamage: boss ? BOSS_CORE_DAMAGE : Math.round(base.coreDamage * difficulty.monsterCoreDamageMultiplier * challenge.coreDamage * (1 + 0.6 * n / (n + 45)))
  };
}

// 单升、十连升和面板使用相同报价。十连升免最后一级费用。
function towerUpgradeCost(tower, levels = 1) {
  let cost = 0;
  const count = Math.min(levels, MAX_TOWER_LEVEL - tower.level);
  const steps = count === 10 ? 9 : count;
  for (let i = 0; i < steps; i++) {
    const n = tower.level + i - 1;
    // 16 级后边际费用缓慢增加，给满图后的持续升级留出空间。
    const percent = 35 + 9 * Math.min(n,15) + 4 * Math.max(0,n-15);
    cost += Math.ceil(tower.price * percent / 100);
  }
  return cost;
}

function towerRefund(tower) {
  const paid=tower.invested??tower.price;
  return frontier.preparingDuel()?paid:Math.floor(paid*.6);
}

function earnGold(amount) {
  gameData.money += amount;
  const p=progress(),a=gameData.achievements;
  p.income+=amount;
  a.bestIncome=Math.max(a.bestIncome||0,p.income);
  a.maxMoney=Math.max(a.maxMoney,gameData.money);
  if (gameData.endlessMode.active) gameData.endlessMode.totalMoneyEarned += amount;
}

function awardKill(monster,player=false) {
  if ((player || monster.playerKill)) return 0;
  const base = monster.reward ?? gameData.monsterTypes.find(m => m.id === monster.type)?.reward ?? 14;
  const multiplier = gameData.difficultySettings[gameData.difficulty].rewardMultiplier;
  const wave = monster.spawnWave ?? gameData.currentWave;
  const late = Math.max(0, wave - 20);
  // 同波怪物使用出生时的赏金。召唤、分裂不能反复赚取完整奖励。
  const bounty = monster.type === 'boss' ? base + Math.min(3000, late * 12)
    : base * (1 + 0.45 * late / (late + 120));
  const amount = Math.round(bounty * multiplier * currentChallengeRule().reward * (1+.15*contractRank("bounty")+.35*contractRank("rush")) * (monster.isInitialMonster === false ? 0.2 : 1));
  const total=operations.payout(monster,amount);
  earnGold(total);return total;
}

function waveBonus(wave) {
  const base = Math.min(300, 50 + 7 * wave);
  // 无尽模式按难度提供后期补给，不依赖击杀数或随机事件。
  if(gameData.waveSettings.endlessMode) {
    const rate=endlessTuning[gameData.difficulty].stipend;
    return Math.floor((base + Math.floor(Math.min(750,Math.max(0,wave-50)*rate))) * currentChallengeRule().reward);
  }
  return Math.floor(base * currentChallengeRule().reward);
}

function shieldCapacity(health, wave) {
  return wave > 20 ? Math.max(200, Math.round(health * 0.12)) : 200;
}
