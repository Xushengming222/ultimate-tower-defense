// 游戏循环
function gameLoop(timestamp) {
  // 计算时间差
  if (!gameData.lastTime) gameData.lastTime = timestamp;
  gameData.deltaTime = (timestamp - gameData.lastTime) / 1000; // 转换为秒
  gameData.lastTime = timestamp;

  // 计算FPS
  if (!gameData.fpsLastTime) gameData.fpsLastTime = timestamp;
  if (!gameData.frameCount) gameData.frameCount = 0;
  gameData.frameCount++;

  if (timestamp - gameData.fpsLastTime >= 1000) {
    gameData.fps = Math.round(1000*gameData.frameCount/(timestamp-gameData.fpsLastTime));
    if(gameData.gameState==='game')updateFPSDisplay();
    gameData.frameCount = 0;
    gameData.fpsLastTime = timestamp;
  }

  // 菜单和选卡界面不需要重复清空或重绘战场。
  if(gameData.gameState!=='game' || gameData.rogue?.offer) {
    requestAnimationFrame(gameLoop);
    return;
  }
  const adaptiveQuality=gameData.displaySettings.particleQuality==='auto';
  const frameBegin=adaptiveQuality?performance.now():0;
  ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);

  // 根据游戏状态更新
  switch (gameData.gameState) {
    case 'game':
      const measuring=fieldOps.monitor.on;
      const a=performance.now();
      updateGame();
      autoSaveSession(a);
      const b=measuring?performance.now():0;
      renderGame();
      if(measuring)fieldOps.frame(a,b,performance.now());
      break;
  }
  if(adaptiveQuality){
    const cost=performance.now()-frameBegin;
    gameData.frameBudgetEma=gameData.frameBudgetEma
      ? gameData.frameBudgetEma*.88+cost*.12
      : cost;
  }

  // 继续游戏循环
  requestAnimationFrame(gameLoop);
}

// 同帧重复受击只生成有限的画面反馈，伤害和状态仍逐次结算。
let remainingHitVisuals = 32;
let hitSoundBudget = 0;
function playHitSound(){if(hitSoundBudget>0){hitSoundBudget--;soundManager.playSound('enemyHitSound')}}

// 更新游戏
let batchingFrame=false,infoDirty=false,skillsDirty=false,awardsDirty=false;
// 只回收纯画面反馈。技能结算、飞行中的炮弹和状态计时始终保留。
const beamKeys=new Set();
function trimCombatVisuals() {
  const g=gameData,fx=g.effects;
  const busy=g.gameSpeed>=8 || g.monsters.length>=400;
  const hitLimit=busy?72:200, beamLimit=busy?64:140;
  if(fx.length>hitLimit) {
    beamKeys.clear();
    let hits=0,beams=0,signals=0,write=fx.length;
    for(let i=fx.length-1;i>=0;i--){
      const e=fx[i],type=e.type;
      if(type==='laser') {
        const key=((e.startGridY*18+e.startGridX)*256+e.endGridY*18+e.endGridX)*2+(e.towerType==='prism'?1:0);
        if(beams>=beamLimit || beamKeys.has(key))continue;
        beamKeys.add(key);beams++;
      } else if(type==='ghost'||type==='teleport') {
        if(++signals>(busy?36:96))continue;
      } else if(type==='hit'||type.endsWith('_hit')||type==='burn'||type==='smoke'||
                type==='crit_shockwave'||type==='death_flash'||type==='death_explosion'||type==='monster_death'||type==='freeze'||type==='stun') {
        if(++hits>hitLimit)continue;
      }
      fx[--write]=e;
    }
    if(write){fx.copyWithin(0,write);fx.length-=write}
  }
  if(g.floatingTexts.length>96)g.floatingTexts.splice(0,g.floatingTexts.length-96);
  if(g.explosions.length>96)g.explosions.splice(0,g.explosions.length-96);
}
function updateGame() {
  remainingHitVisuals=gameData.gameSpeed>=8?12:32;
  hitSoundBudget=gameData.gameSpeed>=8?8:24;
  batchingFrame=true;
  try { advanceFrame(); }
  finally {
    batchingFrame=false;
    fieldOps.flush();
    trimCombatVisuals();
    if(infoDirty){infoDirty=false;updateGameInfo()}
    if(skillsDirty){skillsDirty=false;updateSkillSelection()}
    if(awardsDirty){awardsDirty=false;checkAchievements()}
    if(gameData.gameState==='game' && !gameData.isPaused)updateWaveStatus();
  }
}

function advanceFrame() {
  if(frontier.practice?.duel)return frontier.compareFrame();
  if(race.active())return race.frame();
  if (gameData.isPaused) return;
  checkCoreAlert();
  // 每步最多推进 50ms 游戏时间，单帧限制追赶次数，避免高倍速漏发快炮。
  const frame = gameData.deltaTime;
  const elapsed = Math.min(0.4, frame * gameData.gameSpeed);
  const steps = Math.max(1, Math.ceil(elapsed / 0.05));
  const slice = elapsed / (steps * gameData.gameSpeed);
  try {
    for (let i=0; i<steps; i++) {
      let remaining=slice;
      do {
        if(gameData.isPaused||gameData.isVictory||gameData.isGameOver)return;
        // 走到下一次出生时刻再入场。新怪只移动本帧中出生后的那段时间。
        const speed=gameData.gameSpeed;
        let dt=remaining*speed;
        for(const batch of normalQueues)dt=Math.min(dt,NORMAL_SPAWN_INTERVAL-batch.time);
        if(isTestVersion&&gameData.operation?.reinforcements?.length)
          for(const batch of gameData.operation.reinforcements)dt=Math.min(dt,batch.wait);
        gameData.deltaTime=dt/speed;
        remaining-=gameData.deltaTime;
        updateStep(true);
      }while(remaining>1e-9);
    }
  } finally { gameData.deltaTime=frame; }
}

function updateStep(alertChecked=false,fixedStep=0) {
  if (gameData.isGameOver || gameData.isVictory) return;

  if (gameData.isPaused) return;
  // 等待布防不会额外充能、修复或缩短技能冷却。
  if(!gameData.isWaveActive&&(trials.active()||frontier.practice?.gauntlet||gameData.gameStats.field?.prefs?.manual)&&
    Date.now()-gameData.waveStartTime>=gameData.waveDelay)return;
  // 延长的布防时间只用于操作，超过默认间歇的部分不再充能或维修。
  if(!gameData.isWaveActive&&Date.now()-gameData.waveStartTime>=gameData.waveDelay&&
    Date.now()-gameData.waveStartTime<fieldOps.waveDelay())return;

  if(!alertChecked)checkCoreAlert();
  if(!batchingFrame)remainingHitVisuals = gameData.gameSpeed >= 8 ? 12 : 32;
  gameData.effectiveDeltaTime = fixedStep || gameData.deltaTime * gameData.gameSpeed;

  advanceActions(gameData.effectiveDeltaTime * 1000);
  gameData.skillClock += 1000 * gameData.effectiveDeltaTime;
  orders.tick();
  recoverPoints(gameData.effectiveDeltaTime);
  const spawning=normalQueues.size>0;
  advanceSpawnQueues(endlessQueues,gameData.effectiveDeltaTime,.32);

  gameData.uiUpdateTimer = (gameData.uiUpdateTimer || 0) + gameData.deltaTime;
  if (gameData.uiUpdateTimer >= 0.1) {
    if (gameData.selectedTowerForInfo && !towerInfoScreen.classList.contains('hidden')) {
      showTowerInfo(gameData.selectedTowerForInfo);
    }

    updateSkillSelection();
    if(gameData.currentBoss)updateBossHealthBar();

    gameData.uiUpdateTimer = 0;
  }

  updateKillStreak(gameData.effectiveDeltaTime);

  for (const skillId in gameData.skillCooldowns) {
    if (gameData.skillCooldowns[skillId] > 0) {
      gameData.skillCooldowns[skillId] -= gameData.effectiveDeltaTime;
      if (gameData.skillCooldowns[skillId] < 0) {
        gameData.skillCooldowns[skillId] = 0;
      }
    }
  }

  let playerSkillHasChanged = false;
  for (const skillId in gameData.playerSkillCooldowns) {
    const oldCooldown = gameData.playerSkillCooldowns[skillId];
    gameData.playerSkillCooldowns[skillId] -= gameData.effectiveDeltaTime;
    if (gameData.playerSkillCooldowns[skillId] <= 0) {
      delete gameData.playerSkillCooldowns[skillId];
      playerSkillHasChanged = true;
    } else {
      const newCooldown = Math.ceil(gameData.playerSkillCooldowns[skillId]);
      if (Math.ceil(oldCooldown) !== newCooldown) {
        playerSkillHasChanged = true;
      }
    }
  }
  if (playerSkillHasChanged) {
    updateSkillCooldownDisplay();
  }

  gameData.towers.forEach(tower => {
    if (tower.skillActive && tower.skillEndTime && gameData.skillClock >= tower.skillEndTime) {
      if (tower.originalDamage !== undefined) {
        tower.damage = tower.originalDamage;
        delete tower.originalDamage;
      }
      if (tower.originalFireRate !== undefined) {
        tower.fireRate = tower.originalFireRate;
        delete tower.originalFireRate;
      }
      if (tower.originalRange !== undefined) {
        tower.range = tower.originalRange;
        delete tower.originalRange;
      }
      delete tower.skillActive;
      delete tower.skillEndTime;
      delete tower.slowMultiplier;
      delete tower.pierceCount;
      delete tower.critRate;
      delete tower.repairMultiplier;
      delete tower.knockbackDistance;
      delete tower.reflectionCount;
      delete tower.poisonMultiplier;
      delete tower.stunRangeMultiplier;
      delete tower.rangeMultiplier;
      delete tower.freezeDuration;
      delete tower.burnDamage;
      delete tower.burnRange;
      delete tower.burnDuration;
      delete tower.multiShot;
    }
  });

  if (gameData.coreHealth>0 && gameData.isWaveActive && gameData.monsters.length === 0 && gameData.monstersSpawned >= gameData.totalMonstersInWave) {
    gameData.isWaveActive = false;
    gameData.waveStartTime = Date.now(); // 开始5秒倒计时

    // 更新成就最大波数
    fieldOps.finishGroup();
    recordWaveClear();

    // 波次结束奖励
    const waveReward = gameData.pendingWaveGold;
    gameData.pendingWaveGold = 0;
    earnGold(waveReward);
    // 连续提前开波只在清场时结算一次维修。
    for (const tower of gameData.towers) {
      tower.health = Math.min(tower.maxHealth, tower.health + Math.ceil(tower.maxHealth * 0.2));
      if (tower.health >= tower.maxHealth * 0.5) tower.guardUsed = false;
    }
    updateGameInfo();
    showFloatingText(gameData.gridSize.width / 2, gameData.gridSize.height / 2, `波次完成: +${waveReward}`, '#10B981', 2);

    // 检查是否是最后一波
    const gauntletFinal=(frontier.practice?.rewind||frontier.practice?.gauntlet||voyage.active()) && gameData.currentWave>=frontier.practice.waves;
    if (frontier.practice?.duel||race.final()||trials.final()||gauntletFinal||operations.last()&&gameData.currentWave>=operations.last()||(!gameData.waveSettings.endlessMode && gameData.currentWave >= CAMPAIGN_WAVES)) {
      gameData.isVictory = true;
      changeGameState('victory');
      return;
    }

    if(!frontier.practice&&gameData.gameStats.field?.groupBreached)
      fieldOps.alert('breach','本组有敌人抵达核心');
    if(race.active())startWave();
    else if(trials.active()||frontier.practice?.gauntlet){
      updateWaveStatus();
      sessionNotice('本波已守住 · 布防完成后手动开波');
    }
    // 波次结束，等待5秒后自动增加波次
    // 注意：currentWave会在startWave()中自动增加
  }

  // 检查是否开始下一波
  if (!gameData.isWaveActive && !trials.active() && !frontier.practice?.gauntlet && (!gameData.gameStats.field?.prefs?.manual || operations.autoBattle()) && Date.now() - gameData.waveStartTime >= (operations.autoBattle()?Math.min(1000,fieldOps.waveDelay()):fieldOps.waveDelay())) {
    startWave();
  }

  if (gameData.isPaused) return;


  // 更新炮塔
  combatGrid.begin();
  try {updateTowers()} finally {combatGrid.end()}

  // 更新怪物
  updateMonsters();
  if (gameData.coreHealth <= 0) {
    gameData.isGameOver = true;
    changeGameState('game-over');
    return;
  }
  checkCoreAlert();

  // 更新 projectile
  combatGrid.begin();
  try {updateProjectiles()} finally {combatGrid.end()}

  // 更新爆炸效果
  updateExplosions();

  // 更新特效
  updateEffects(gameData.effectiveDeltaTime);

  // 更新浮动文本
  updateFloatingTexts();
  if(spawning)advanceSpawnQueues(normalQueues,gameData.effectiveDeltaTime,NORMAL_SPAWN_INTERVAL);
  if(isTestVersion&&gameData.operation?.reinforcements?.length)battleLab.advance(gameData.effectiveDeltaTime);
  if(gameData.gameStats.field?.prefs?.chain)fieldOps.autoWave();
}

// 更新波次状态显示
let lastWaveLabel='';
function updateWaveStatus() {
  if(frontier.practice?.duel){
    lastWaveLabel='';nextWaveBtn.disabled=true;
    hudText(nextWaveBtn,frontier.practice.duel.baseline?'方案 B':'方案 A');
    hudText(waveStatus,gameData.monsters.length+' 只');return;
  }
  if(race.active()){lastWaveLabel='';race.status();return}
  if(trials.active()){lastWaveLabel='';trials.status();return}
  if(frontier.practice?.gauntlet||voyage.active()){
    lastWaveLabel='';
    const g=gameData;
    hudText(waveStatus,g.isWaveActive?g.monsters.length+' 只':'等待开波');
    if(nextWaveBtn.disabled!==g.isWaveActive)nextWaveBtn.disabled=g.isWaveActive;
    hudText(nextWaveBtn,g.isWaveActive?(g.currentWave===frontier.practice.waves?'最终决战':'清场后开波'):'开始第 '+(g.currentWave+1)+' 波');
    return;
  }
  const final=!gameData.waveSettings.endlessMode && gameData.currentWave>=CAMPAIGN_WAVES;
  const map=mapConfigs[gameData.selectedMap];
  const switchTo=map?.rotation&&gameData.currentWave%map.rotation===0
    ?String.fromCharCode(65+atlas.stage(map,gameData.currentWave+1)):'';
  if(!final&&!gameData.isWaveActive&&gameData.gameStats.field?.prefs?.manual){
    if(lastWaveLabel==='manual'+switchTo)return;
    lastWaveLabel='manual'+switchTo;waveStatus.textContent='等待开波';
    nextWaveBtn.disabled=false;nextWaveBtn.textContent=switchTo?'开启 '+switchTo+' 线':'开始下一波';
    return;
  }
  const field=gameData.gameStats.field,prefs=field?.prefs;
  const chain=!frontier.practice&&!prefs?.manual&&prefs?.chain&&gameData.isWaveActive
    ?(field.groupBreached?'已停':Math.min(field.waveGroup||1,prefs.chain)+'/'+prefs.chain):'';
  const key=switchTo+chain+'|'+(final?'final'+gameData.monsters.length:gameData.isWaveActive?'active'+gameData.monsters.length:
    'wait'+Math.max(0,Math.ceil((fieldOps.waveDelay()-Date.now()+gameData.waveStartTime)/1000)));
  if(lastWaveLabel===key)return;
  lastWaveLabel=key;
  if(!gameData.waveSettings.endlessMode && gameData.currentWave>=CAMPAIGN_WAVES) {
    waveStatus.textContent=gameData.monsters.length+' 只';
    nextWaveBtn.disabled=true;
    nextWaveBtn.textContent='最终决战';
    return;
  }
  if (gameData.isWaveActive) {
    // 波次进行中 - 按钮依然可用，允许提前开始下一波
    waveStatus.textContent = `${gameData.monsters.length} 只`;
    nextWaveBtn.disabled = false;
    nextWaveBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    nextWaveBtn.textContent = switchTo?'提前开 '+switchTo+' 线':chain?'提前开波 · '+chain:'提前下一波';
  } else {
    // 波次准备中
    const timeSinceWaveEnd = Date.now() - gameData.waveStartTime;
    const timeUntilNextWave = Math.max(0, fieldOps.waveDelay() - timeSinceWaveEnd);

    if (timeUntilNextWave > 0) {
      // 显示倒计时
      waveStatus.textContent = `间歇 ${Math.ceil(timeUntilNextWave / 1000)}秒`;
      nextWaveBtn.disabled = false;
      nextWaveBtn.classList.remove('opacity-50', 'cursor-not-allowed');
      nextWaveBtn.textContent = (switchTo?'开 '+switchTo+' 线':'立即开始')+' ('+Math.ceil(timeUntilNextWave/1000)+'s)';
    } else {
      // 可以开始下一波
      waveStatus.textContent = `准备就绪`;
      nextWaveBtn.disabled = false;
      nextWaveBtn.classList.remove('opacity-50', 'cursor-not-allowed');
      nextWaveBtn.textContent = switchTo?'开启 '+switchTo+' 线':'开始下一波';
    }
  }
}

// 玩家增益与毒师减益独立计算，结束时不覆盖升级或建筑技能。
function chargeRatio(t){
  return t.skillActive?1:Math.max(0,Math.min(1,(t.storedCharge||0)/4));
}
function shotDamage(tower) {
  const force = gameData.skillClock < gameData.forceUntil ? gameData.forceMultiplier : 1;
  const event = gameData.endlessMode.event;
  const boost = event === 'damageBoost' ? 1.25 : event === 'towerBonus' ? 1.1 : 1;
  const factor=tower.type==='capacitor'?1+2*chargeRatio(tower):tower.type==='hunter'?1+.2*(tower.skillActive?5:tower.focusStacks||0):
    tower.type==='pierce' && tower.pierceCount?2:1;
  return tower.damage * (voyage.active()?.power||1) * frontier.power(tower) * factor * force * boost * (gameData.rogue?.task?.id==='trial'?1.18:1) * (1+.12*contractRank("power")+.28*contractRank("overdrive")) *
    (tower.isPoisoned ? 0.5 : 1) * (tower.supportDamageMultiplier || 1);
}

function attackRange(tower) {
  return tower.range + .4*(gameData.draft?.ranks[tower.type||tower.id]||0) + (voyage.active()?.r.land===4?.5:0) + frontier.range(tower) + .5*contractRank("scope")+contractRank("focus") + (gameData.endlessMode.event === 'towerRange' ? 1 : 0);
}

// 每次修复到半血后可再次触发濒危保护。按实际游玩秒数计时，暂停时冻结。
function hitTower(tower, amount) {
  if (tower.type === 'repair' || tower.guardTime > 0) return;
  if(!Number.isFinite(amount) || amount<=0 || tower.health<=0)return;
  if(tower.supportDamageReduction>0)autoAuraFor(tower,'bastion');
  // 无尽第 51 至 300 波逐步增加攻城压力。契约和穹顶分别结算。
  if(tower.branch==='armor')amount*=.7;
  if(tower.mastery==='relay')amount*=.88;
  if(frontier.masteryById[tower.mastery]?.effect==='durability')amount*=.9;
  const siege=gameData.endlessMode.active?1+Math.min(.25,Math.max(0,gameData.currentWave-50)/1000):1;
  const contract=1-.12*contractRank("armor")+.2*contractRank("focus");
  amount*=siege*Math.max(.35,contract*(1-Math.min(.5,(tower.supportDamageReduction||0)+operations.damageReduction(tower)))) * currentChallengeRule().towerDamage;
  if(tower.guardSource && tower.supportDamageReduction>0)fieldOps.record(tower.guardSource).prevented+=Math.min(tower.health,amount/(1-tower.supportDamageReduction))-Math.min(tower.health,amount);
  const critical=tower.maxHealth*.25;
  if(tower.health>critical&&tower.health-amount<=critical&&!(gameData.gameStats.armorAlertAt>gameData.skillClock)){
    gameData.gameStats.armorAlertAt=gameData.skillClock+5000;
    soundManager.playSound('armorAlert');
  }
  tower.health = Math.max(0, tower.health - amount);
  if (!tower.guardUsed && tower.health <= tower.maxHealth * 0.25) {
    tower.health = Math.max(1,tower.health);
    tower.guardUsed = true;
    fieldOps.alert('danger',tower.name+' 濒危');
    tower.guardTime = 3;
    showFloatingText(tower.position.x,tower.position.y,'紧急护盾','#60eaff',2);
    return;
  }
  if (tower.health > 0) return;
  const i = gameData.towers.indexOf(tower);
  if (i < 0) return;
  gameData.blockedCells.delete(tower.position.x + ',' + tower.position.y);
  if (gameData.selectedTowerForInfo === tower) closeTowerInfo();
  progress().lost++;
  fieldOps.retire(tower);
  gameData.towers.splice(i,1);
}

// 按等级分配治疗位，平级按建造顺序。冻结时由下一座自动补位。
function repairTeam() {
  return gameData.towers.filter(t=>t.type==='repair' && !(t.movingUntil>gameData.skillClock) && !t.isFrozen).sort((a,b)=>b.level-a.level);
}

function repairCore(tower,rank) {
  if (rank<0 || rank>2 || gameData.coreHealth>=100 || gameData.coreHealth<=0) return;
  const boost = tower.skillActive && tower.repairMultiplier;
  const history = gameData.repairHistory;
  while (history.length && gameData.repairTime-history[0].time >= 1-1e-8) history.shift();
  const recent = history.reduce((sum,h)=>sum+h.amount,0);
  const amount = Math.min(
    repairAmount(tower.level) * (boost || 1) / (2 ** rank),
    (boost ? 12 : 6) - recent,
    (boost ? 45 : 30) - gameData.repairUsed,
    100 - gameData.coreHealth
  );
  if (amount<=0) return;
  fieldOps.record(tower).healing+=amount;
  gameData.repairUsed += amount;
  history.push({time:gameData.repairTime,amount});
  gameData.coreHealth += amount;
  autoCastSkills(tower);
  recordShot(tower);
  updateGameInfo();
  showFloatingText(tower.position.x,tower.position.y,'+'+Number(amount.toFixed(2)),'#10B981');
}

function weakestBuilding() {
  let target = null;
  for (const t of gameData.towers) {
    if (t.type !== 'repair' && t.health > 0 && t.health < t.maxHealth &&
        (!target || t.health < target.health)) target = t;
  }
  return target;
}

function updateRepairs(elapsed) {
  const team = repairTeam();
  if (!team.length || gameData.coreHealth <= 0) return;
  let target = weakestBuilding();
  const idle = gameData.coreHealth >= 100 && !target && gameData.coreShield < CORE_SHIELD_CAP;
  let charge = 0;
  for (const [rank,tower] of team.entries()) {
    // 护盾按独立的游戏秒计时，冷却加速、技能和等级不影响充能。
    if (idle && rank < 5) {
      tower.chargeTime = (tower.chargeTime || 0) + gameData.effectiveDeltaTime;
      const ticks = Math.floor(tower.chargeTime + 1e-8);
      tower.chargeTime = Math.max(0,tower.chargeTime-ticks);
      charge += ticks;
    } else tower.chargeTime = 0;

    tower.fireTimer += elapsed * frontier.rate(tower) * (tower.supportHasteMultiplier || 1);
    if (tower.fireTimer < tower.fireRate) continue;
    tower.fireTimer = gameData.endlessMode.active ? Math.min(elapsed,tower.fireTimer-tower.fireRate) : 0;
    const boost = tower.skillActive && tower.repairMultiplier;
    if (gameData.coreHealth < 100 && gameData.repairUsed < (boost ? 45 : 30)) {
      repairCore(tower,rank);
      continue;
    }
    if (!target) continue;
    const amount = Math.min(target.maxHealth-target.health,40 * repairAmount(tower.level) * (boost || 1) * frontier.repair(tower));
    fieldOps.record(tower).healing+=amount;
    target.health += amount;
    autoCastSkills(tower);
    if (target.health >= target.maxHealth/2) target.guardUsed = false;
    recordShot(tower,target.position);
    showFloatingText(target.position.x,target.position.y,'+'+amount+' 耐久','#60efbc');
    target = weakestBuilding();
  }
  if (charge && addCoreShield(charge)) updateGameInfo();
}

// 更新炮塔
function updateTowers() {
  gameData.repairTime += gameData.effectiveDeltaTime;
  let hasRepair = false;
  const event = gameData.endlessMode.event;
  const elapsed = gameData.effectiveDeltaTime * (event === 'towerCooldown' ? 1.2 : event === 'towerBonus' ? 1.1 : 1) * (1+.06*contractRank('overclock'));
  handleFlameTowerProtection();
  updateSupportAuras();

  gameData.towers.forEach(tower => {
    if (tower.interceptCooldown > 0) tower.interceptCooldown -= gameData.effectiveDeltaTime;
    if (tower.guardTime > 0) tower.guardTime -= race.active()?gameData.effectiveDeltaTime:gameData.deltaTime;
    // 冻结到期后恢复攻击
    if (tower.isFrozen && tower.frozenTimer > 0) {
      tower.frozenTimer -= gameData.effectiveDeltaTime;
      if (tower.frozenTimer <= 0) {
        tower.isFrozen = false;
        tower.frozenTimer = 0;
      }
    }

    if (tower.isFrozen||tower.movingUntil>gameData.skillClock) {
      if (tower.type === 'repair') tower.chargeTime = 0;
      return;
    }

    // 处理炮塔中毒效果
    if (tower.isPoisoned) {
      tower.poisonDuration -= gameData.effectiveDeltaTime;
      if (tower.poisonDuration <= 0) {
        tower.isPoisoned = false;
      }
    }

    // 处理加农炮的冷却时间
    if (tower.type === 'howitzer' && tower.cooldown !== undefined) {
      tower.cooldown -= gameData.effectiveDeltaTime*frontier.rate(tower)*(tower.supportHasteMultiplier||1);
      if (tower.cooldown < 0) {
        tower.cooldown = 0;
      }
    }

    if (supportTowers.has(tower.type)) {
      if(tower.type === 'repair')hasRepair=true;
      if(tower.type==='flame' && gameData.towers.some(t=>t.isFrozen))autoCastSkills(tower);
      return;
    }

    // 处理磁力炮的持续磁力效果
    if (tower.type === 'magnetic') {
      tower.fireTimer += elapsed * frontier.rate(tower) * (tower.supportHasteMultiplier || 1);

      if (tower.fireTimer >= tower.fireRate) {
        // 磁力炮持续对范围内的怪物施加磁力效果
        createMagneticEffect(tower);

        // 重置计时器
        tower.fireTimer = gameData.endlessMode.active ? Math.min(elapsed, tower.fireTimer - tower.fireRate) : 0;
      }
      return; // 磁力炮不需要寻找目标
    }

    if (tower.type === 'howitzer') return;
    // 保留射击余量。无目标时只保留一发，避免空等后集中补射。
    const dt=elapsed*frontier.rate(tower)*(tower.supportHasteMultiplier||1);
    if(tower.type==='capacitor')tower.storedCharge=Math.min(4,(tower.storedCharge||0)+gameData.effectiveDeltaTime);
    tower.fireTimer=Math.min(tower.fireTimer||0,tower.fireRate)+dt;
    while(tower.fireRate>=.001 && tower.fireTimer+1e-9>=tower.fireRate){
      const target=findTarget(tower);
      if(!target){tower.fireTimer=tower.fireRate;break}
      tower.fireTimer=Math.max(0,tower.fireTimer-tower.fireRate);
      autoCastSkills(tower);
      shootTarget(tower,target);
    }
  });
  if (hasRepair) updateRepairs(elapsed);
}

// 处理烈火炮的防冻保护效果
function handleFlameTowerProtection() {
  const flames=gameData.towers.filter(t=>t.type==='flame' && !(t.movingUntil>gameData.skillClock) && !t.isFrozen && t.health>0);
  const radii=flames.map(t=>attackRange(t)**2);
  for(const tower of gameData.towers){
    const heater=flames.find((flame,i)=>flame.skillActive || (flame!==tower &&
      (tower.position.x-flame.position.x)**2+(tower.position.y-flame.position.y)**2<=radii[i]));
    const inRange=!!heater;
    tower.isProtectedByFlame=inRange;
    if(inRange && tower.isFrozen){
      fieldOps.record(heater).assists++;
      if(heater.branch==='thaw'){
        const amount=Math.min(tower.maxHealth-tower.health,.05*tower.maxHealth);
        tower.health+=amount;fieldOps.record(heater).healing+=amount;
      }
      tower.isFrozen=false;tower.frozenTimer=0;
      soundManager.playSound('unfreezeSound');
      createHitEffect(tower.position.x,tower.position.y,'flame');
    }
  }
}

function autoAuraFor(target,type){
  if(gameData.skillCooldowns[type]>0 || !gameData.skills.find(s=>s.id===type)?.auto)return;
  const source=gameData.towers.find(t=>t.type===type && t!==target && t.health>0 && !t.isFrozen &&
    Math.hypot(t.position.x-target.position.x,t.position.y-target.position.y)<=attackRange(t));
  if(source)autoCastSkills(source);
}

function auraBonus(type,level=1,active=false){
  const n=Math.min(49,Math.max(0,level-1));
  const boost=active?2:1;
  if(type==='bastion')return Math.min(.5,(.18+.10*n/49)*boost);
  if(type==='beacon'||type==='amplifier')return ((type==='beacon' ? .18 : .16)+.004*n)*boost;
  return 0;
}

function updateSupportAuras(){
  const supports=gameData.towers.filter(t=>['beacon','amplifier','bastion'].includes(t.type)&&t.health>0&&!t.isFrozen&&!(t.movingUntil>gameData.skillClock));
  for(const tower of gameData.towers){
    tower.rateSource=tower.guardSource=tower.ampSource=null;
    tower.supportHasteMultiplier=1;tower.supportDamageMultiplier=1;tower.supportDamageReduction=0;
  }
  for(const support of supports){
    const radius2=attackRange(support)**2;
    const bonus=Math.min(support.type==="bastion"?.5:1,auraBonus(support.type,support.level,support.skillActive)*frontier.power(support));
    for(const tower of gameData.towers){
      if(tower===support || tower.health<=0)continue;
      if((tower.position.x-support.position.x)**2+(tower.position.y-support.position.y)**2>radius2)continue;
      if(support.type==='beacon'&&1+bonus>tower.supportHasteMultiplier)tower.rateSource=support;
      if(support.type==='amplifier'&&1+bonus>tower.supportDamageMultiplier)tower.ampSource=support;
      if(support.type==='bastion'&&bonus>tower.supportDamageReduction)tower.guardSource=support;
      if(support.type==='beacon')tower.supportHasteMultiplier=Math.max(tower.supportHasteMultiplier,1+bonus);
      if(support.type==='amplifier')tower.supportDamageMultiplier=Math.max(tower.supportDamageMultiplier,1+bonus);
      if(support.type==='bastion')tower.supportDamageReduction=Math.max(tower.supportDamageReduction,bonus);
    }
  }
}

// 寻找目标
// 普通攻击和主动齐射共用优先级。血量相同时选近处目标，完全相同时按出场顺序。
const airTowers=new Set(['prism','rocket','howitzer','sniper','anti-air']);
function validLayer(type,m) {
  const air=m.isFlying || m.type==='drone';
  return type==='anti-air' ? air : !air || airTowers.has(type);
}

// 同一批攻击共用 2×2 格的空间索引。每位对应原数组下标，按出场顺序
// 枚举命中候选，平局、穿刺顺序和伤害仍由原规则裁定。
const combatGrid=(()=>{
  const columns=9,rows=6;
  let masks=new Uint32Array(0), union=new Uint32Array(0);
  const scratch=[];
  let active=false,words=0,requests=0;
  // 同一次齐射内只有拉回和击退能改变路径进度，两者都只会增加剩余距离。
  const threats=[];
  let threshold=0;
  function intercept(t,guard,limit){
    if(!active)return;
    if(guard>threshold){
      threshold=guard;threats.length=0;
      for(const m of gameData.monsters)if(m.health>0&&remainingDistance(m)<=guard)threats.push(m);
    }
    let best=null,time=Infinity,nearest=Infinity;
    const {x,y}=t.position;
    for(let i=0;i<threats.length;i++){
      const m=threats[i],dx=m.position.x-x,dy=m.position.y-y,d=dx*dx+dy*dy;
      if(d>limit||!canAimAt(t,m))continue;
      const left=remainingDistance(m);
      if(left>guard)continue;
      const eta=arrivalSeconds(m,left);
      if(eta<time||eta===time&&d<nearest){best=m;time=eta;nearest=d}
    }
    return best;
  }
  const clampX=x=>Math.min(columns-1,Math.max(0,Math.floor(x/2)));
  const clampY=y=>Math.min(rows-1,Math.max(0,Math.floor(y/2)));
  // 只在同一批塔击或弹药结算内复用。护盾查询不能覆写索敌的 scratch。
  const guards=Array.from({length:columns*rows},()=>[]);
  let guardsReady=false;
  function inShieldRange(list,x,y){
    for(let i=0;i<list.length;i++){
      const m=list[i];
      if(!m||m.health<=0)continue;
      const dx=x-m.position.x,dy=y-m.position.y;
      if(dx*dx+dy*dy<=1)return true;
    }
    return false;
  }
  function protectedAt(position){
    const list=gameData.shieldMonsters;
    if(!list?.length||!position)return false;
    const {x,y}=position;
    if(!active||list.length<48)return inShieldRange(list,x,y);
    if(!guardsReady){
      for(const bucket of guards)bucket.length=0;
      for(const m of list)if(m?.health>0)guards[clampY(m.position.y)*columns+clampX(m.position.x)].push(m);
      guardsReady=true;
    }
    const x0=clampX(x-1),x1=clampX(x+1),y0=clampY(y-1),y1=clampY(y+1);
    for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
      if(inShieldRange(guards[row*columns+col],x,y))return true;
    }
    return false;
  }
  function mark(i,pos){
    const cell=clampY(pos.y)*columns+clampX(pos.x);
    masks[cell*words+(i>>>5)]|=1<<(i&31);
  }
  function build(list){
    words=Math.ceil(list.length/32);
    if(union.length<words){
      union=new Uint32Array(words+32);
      masks=new Uint32Array(union.length*columns*rows);
    }else masks.fill(0,0,words*columns*rows);
    for(let i=0;i<list.length;i++)mark(i,list[i].position);
  }
  return {
    protectedAt,intercept,
    dense(){return active&&gameData.monsters.length>=1024},
    begin(){active=gameData.monsters.length>=384;words=requests=0;guardsReady=false},
    end(){
      if(guardsReady)for(const bucket of guards)bucket.length=0;
      guardsReady=active=false;scratch.length=0;threshold=threats.length=0;
    },
    moved(m){
      if(m.type==='shield')guardsReady=false;
      // 只需补入新格。旧格中的候选仍会经过精确距离检查。
      if(!active || !words)return;
      const i=gameData.monsters.indexOf(m);
      if(i>=0)mark(i,m.position);
    },
    query(x,y,r){
      const list=gameData.monsters;
      if(!active || r>=8 || ++requests<3)return list;
      if(!words)build(list);
      union.fill(0,0,words);
      const x0=clampX(x-r),x1=clampX(x+r),y0=clampY(y-r),y1=clampY(y+r);
      for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
        const start=(row*columns+col)*words;
        for(let i=0;i<words;i++)union[i]|=masks[start+i];
      }
      let n=0;
      for(let i=0;i<words;i++){
        let bits=union[i];
        while(bits){
          const bit=31-Math.clz32(bits&-bits);
          scratch[n++]=list[(i<<5)+bit];
          bits&=bits-1;
        }
      }
      scratch.length=n;
      return scratch;
    }
  };
})();

// 数组压缩会改变下标，命中缓存前始终校验对象身份。无需把索引写入存档。
const targetIndices=new WeakMap();
function onField(m) {
  const list=gameData.monsters;
  if(list.length<256)return list.includes(m);
  if(list[targetIndices.get(m)]===m)return true;
  const i=list.indexOf(m);
  if(i<0)return false;
  targetIndices.set(m,i);
  return true;
}

// 先选直接命中的目标，再按距离选有限个邻居。挤在同一点也不能绕过数量上限。
function nearbyHits(type,center,radius,count,primary) {
  const hits=[];
  const radius2=radius*radius;
  for (const m of combatGrid.query(center.x,center.y,radius)) {
    if (m.health<=0 || !validLayer(type,m)) continue;
    const d=(m.position.x-center.x)**2+(m.position.y-center.y)**2;
    if (d>radius2) continue;
    const score=m===primary?-1:d;
    if (hits.length===count && hits[count-1].score<=score) continue;
    let i=hits.length;
    while(i && hits[i-1].score>score) i--;
    hits.splice(i,0,{score,m});
    if (hits.length>count) hits.pop();
  }
  return hits.map(h=>h.m);
}

function resolveBlast(p) {
  const nuke=p.type==='howitzer', radius=nuke?1.65:.65;
  const hits=nearbyHits(p.type,p.position,radius,nuke?10:3,p.lock);
  createExplosion(p.position.x,p.position.y,radius);
  hits.forEach((m,i)=>{
    const armored=['heavy','mech',gameData.waveSettings.bossMonster].includes(m.type);
    const damage=nuke ? p.damage : p.damage*(i ? .25 : 1)*(armored ? .55 : 1);
    damageMonster(m,damage,nuke,p.type,p.tower);
    if(i===0&&p.tower?.branch==='ember'&&m.health>0&&!m.isInvulnerable){
      if(!m.isBurning)m.burnTimer=0;
      m.isBurning=true;m.burnSource=p.tower;m.burnDuration=3;m.burnDamage=p.damage*.1;
    }
  });
  if (nuke) showFloatingText(p.position.x,p.position.y,'核弹打击!','#F59E0B',2);
}

function canAimAt(tower, m) {
  return m.health > 0 && !m.isGhostInvisible && validLayer(tower.type,m);
}

function findTarget(tower, range = attackRange(tower)) {
  const mode = tower.targetMode || 'nearest';
  const limit = range * range;
  let guard=tower.guardRange||0;
  if(guard){
    const first=combatGrid.intercept(tower,guard,limit);
    if(first)return first;
    if(first===null)guard=0;
  }
  const nearest=mode==='nearest'&&!guard,x=tower.position.x,y=tower.position.y;
  // 高密度时先查近邻。仅在圆内确有合法目标时返回，平局仍按出场顺序。
  if(nearest&&range>2&&combatGrid.dense()){
    const local=combatGrid.query(x,y,2);
    let closest=null,r2=4;
    for(let i=0;i<local.length;i++){
      const m=local[i],dx=m.position.x-x,dy=m.position.y-y,d=dx*dx+dy*dy;
      if(d>r2||closest&&d===r2||!canAimAt(tower,m))continue;
      closest=m;r2=d;if(!d)break;
    }
    if(closest)return closest;
  }
  let best = null, bestScore = Infinity, bestDistance = Infinity, emergency=false;
  // 使用当前帧存活列表，避免空间索引刷新前锁定已被移除的目标。
  const targets=combatGrid.query(tower.position.x,tower.position.y,range);
  for(let i=0;i<targets.length;i++) {
    const m=targets[i];
    const dx=m.position.x-x, dy=m.position.y-y;
    const distance=dx*dx+dy*dy;
    if (distance>limit || (nearest && distance>=bestDistance) || !canAimAt(tower,m)) continue;
    const left=guard?remainingDistance(m):Infinity;
    const urgent=left<=guard;
    if(emergency&&!urgent)continue;
    const score = urgent?arrivalSeconds(m,left):mode === 'farthest' ? -distance : mode === 'highest' ? -m.health :
      mode === 'lowest' ? m.health : mode==='core' ? remainingDistance(m) :
      mode==='boss' ? (m.type==='boss'?0:1) : mode==='air' ? (m.isFlying||m.type==='drone'?0:1) : nearest?distance:orders.score(m,mode,distance);
    if ((urgent&&!emergency)||score < bestScore || (score === bestScore && distance < bestDistance)) {
      emergency=urgent;
      best=m;
      bestScore=score;
      bestDistance=distance;
      if(nearest && distance===0)break;
    }
  }
  return best;
}

// 射击目标
function shootTarget(tower, target) {
  if(tower.supportHasteMultiplier>1)autoAuraFor(tower,'beacon');
  if(tower.supportDamageMultiplier>1)autoAuraFor(tower,'amplifier');
  // 根据炮塔类型创建不同的 projectile
  switch (tower.type) {
    case 'energy':
    case 'rapid':
    case 'ice':
    case 'titan':
    case 'storm':
    case 'poison':
    case 'shockwave':
      // 泰坦炮的平行射击
      if (tower.type === 'titan' && tower.multiShot) {
        // 发射两颗平行的子弹
        const dx = target.position.x - tower.position.x;
        const dy = target.position.y - tower.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const dirX = dx / distance;
        const dirY = dy / distance;

        // 计算垂直方向
        const perpX = -dirY * 0.3;
        const perpY = dirX * 0.3;

        // 第一颗子弹
        createProjectile(tower, {
          position: {
            x: target.position.x + perpX,
            y: target.position.y + perpY
          }
        });

        // 第二颗子弹
        createProjectile(tower, {
          position: {
            x: target.position.x - perpX,
            y: target.position.y - perpY
          }
        });
      } else {
        // 创建普通 projectile
        createProjectile(tower, target);
      }
      break;

    case 'anti-air':
      // 防空炮使用专门的防空炮弹
      createAAProjectile(tower, target);
      break;

    case 'capacitor':
      createSniperProjectile(tower,target);
      tower.storedCharge=0;
      break;
    case 'glaive':
      createPierceProjectile(tower,target);
      break;
    case 'hunter':
      tower.focusStacks=tower.focusTarget===target?Math.min(5,(tower.focusStacks||0)+1):0;
      tower.focusTarget=target;
      createSniperProjectile(tower,target);
      break;
    case 'sniper':
      // 狙击炮使用高速子弹
      createSniperProjectile(tower, target);
      break;

    case 'pierce':
      // 创建穿透 projectile
      createPierceProjectile(tower, target);
      break;

    case 'laser':
    case 'prism':
      // 创建激光
      createLaserEffect(tower, target);
      break;

    case 'rocket':
      // 创建火箭 projectile
      if(tower.branch==='swarm'){
        const other=nearbyHits('rocket',tower.position,attackRange(tower),4,target).filter(m=>m!==target&&canAimAt(tower,m));
        for(let lane=-1;lane<=1;lane++){
          createRocketProjectile(tower,lane===0?target:other[lane===-1?0:1]||target,lane);
          gameData.projectiles.at(-1).damage*=.39;
        }
      }else createRocketProjectile(tower, target);
      break;

    case 'electro':
      // 创建电磁 projectile
      createElectroProjectile(tower, target);
      break;


  }
}

// 创建狙击炮高速子弹
function createSniperProjectile(tower, target) {
  recordShot(tower, target.position);
  const projectile = {
    type: 'sniper',
    towerType: tower.type,
    damage: shotDamage(tower),
    position: { ...tower.position },
    target: target, // 存储怪物对象的引用，而不是固定位置
    speed: 20, // 格/秒
    tower: tower
  };

  // 计算方向，让子弹从炮塔边缘开始
  const dx = target.position.x - tower.position.x;
  const dy = target.position.y - tower.position.y;
  const distance = Math.sqrt(dx * dx + dy * dy);

  // 将子弹位置向目标方向移动0.5格（炮塔半径）
  if (distance > 0) {
    projectile.position.x += (dx / distance) * 0.5;
    projectile.position.y += (dy / distance) * 0.5;
  }

  gameData.projectiles.push(projectile);
}

// 创建普通 projectile
function createProjectile(tower, target) {
  recordShot(tower, target.position);
  const projectile = {
    type: 'normal',
    aimedAt: target,
    towerType: tower.type,
    damage: shotDamage(tower),
    position: { ...tower.position },
    target: { ...target.position },
    speed: 10, // 格/秒
    tower: tower
  };

  gameData.projectiles.push(projectile);
}

// 创建穿透 projectile
function createPierceProjectile(tower, target) {
  recordShot(tower, target.position);
  const projectile = {
    type: 'pierce',
    towerType: tower.type,
    damage: shotDamage(tower),
    position: { ...tower.position },
    direction: { x: 0, y: -1 }, // 默认向上
    speed: 8, // 格/秒
    distance: 0,
    hitTargets: new Set(),
    maxDistance: attackRange(tower),
    penetration: tower.type==='glaive' ? (tower.skillActive?5:3) : tower.pierceCount ? 10 : 5,
    empoweredReturn: tower.type==='glaive'&&!!tower.skillActive,
    tower: tower
  };

  // 使用传入的目标设置方向
  if (target) {
    const dx = target.position.x - tower.position.x;
    const dy = target.position.y - tower.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > 0) projectile.direction = { x: dx / distance, y: dy / distance };
  }

  gameData.projectiles.push(projectile);
}

// 创建激光效果
function createLaserEffect(tower, target) {
  if (!target) return;

  recordShot(tower, target.position);
  // 光棱塔反射效果
  if (tower.type === 'prism') {
    createPrismLaserEffect(tower, target);
    return;
  }

  // 创建激光效果
  const startX = gameData.gridOffset.x + tower.position.x * gameData.cellSize + gameData.cellSize / 2;
  const startY = gameData.gridOffset.y + tower.position.y * gameData.cellSize + gameData.cellSize / 2;
  const endX = gameData.gridOffset.x + target.position.x * gameData.cellSize + gameData.cellSize / 2;
  const endY = gameData.gridOffset.y + target.position.y * gameData.cellSize + gameData.cellSize / 2;

  createLaser(startX, startY, endX, endY, tower.type,tower);

  // 激光只锁定单体，阻断医疗兵和再生体的回复。
  const before=target.health;
  damageMonster(target,shotDamage(tower),false,'laser',tower);
  if(target.health<before){
    target.healBlockedUntil=gameData.skillClock+1500;
  }
}

// 创建光棱塔反射激光效果
function createPrismLaserEffect(tower, firstTarget) {
  let currentTarget = firstTarget;
  let damage = shotDamage(tower);
  let reflectedTargets = [firstTarget];
  const maxReflections = tower.skillActive ? 4 : 2;
  const damageReduction = .4;

  // 对第一个目标造成伤害
  damageMonster(firstTarget, damage, false, tower.type,tower);


  // 反射激光
  for (let i = 0; i < maxReflections; i++) {
    // 寻找下一个目标（排除已反射的目标）
    const nextTarget = findNextPrismTarget(tower, currentTarget, reflectedTargets);

    if (!nextTarget) break;

    // 计算伤害递减
    damage = Math.floor(damage * (1 - damageReduction));
    if (damage < 1) break;

    // 对目标造成伤害
    const refract=i===0&&!race.active()&&firstTarget.rayMark>gameData.skillClock&&links.react(firstTarget,5);
    const old=nextTarget.health,factor=refract?(nextTarget.type==='boss'?1.225:1.45):1;
    damageMonster(nextTarget,damage*factor,false,'prism',tower);
    if(refract)refract.damage+=(old-nextTarget.health)*(1-1/factor);

    // 创建激光视觉效果
    const startX = gameData.gridOffset.x + currentTarget.position.x * gameData.cellSize + gameData.cellSize / 2;
    const startY = gameData.gridOffset.y + currentTarget.position.y * gameData.cellSize + gameData.cellSize / 2;
    const endX = gameData.gridOffset.x + nextTarget.position.x * gameData.cellSize + gameData.cellSize / 2;
    const endY = gameData.gridOffset.y + nextTarget.position.y * gameData.cellSize + gameData.cellSize / 2;

    createLaser(startX, startY, endX, endY, tower.type,tower);

    // 更新当前目标和已反射目标列表
    currentTarget = nextTarget;
    reflectedTargets.push(nextTarget);
  }

  // 创建从炮塔到第一个目标的激光
  const startX = gameData.gridOffset.x + tower.position.x * gameData.cellSize + gameData.cellSize / 2;
  const startY = gameData.gridOffset.y + tower.position.y * gameData.cellSize + gameData.cellSize / 2;
  const endX = gameData.gridOffset.x + firstTarget.position.x * gameData.cellSize + gameData.cellSize / 2;
  const endY = gameData.gridOffset.y + firstTarget.position.y * gameData.cellSize + gameData.cellSize / 2;

  createLaser(startX, startY, endX, endY, tower.type,tower);
}

// 寻找光棱塔的下一个反射目标
function findNextPrismTarget(tower, currentTarget, reflectedTargets) {
  let closestTarget = null;
  let closestDistance = Infinity;
  const range=attackRange(tower);
  for (const monster of combatGrid.query(currentTarget.position.x,currentTarget.position.y,2)) {
    // 排除已反射的目标
    if (reflectedTargets.includes(monster) || !canAimAt(tower,monster)) continue;

    // 计算距离
    const dx = monster.position.x - currentTarget.position.x;
    const dy = monster.position.y - currentTarget.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 检查是否在炮塔射程内
    const towerDx = monster.position.x - tower.position.x;
    const towerDy = monster.position.y - tower.position.y;
    const towerDistance = Math.sqrt(towerDx * towerDx + towerDy * towerDy);

    if ((distance<=2) && towerDistance <= range && distance < closestDistance) {
      closestDistance = distance;
      closestTarget = monster;
      if(distance===0)break;
    }
  }

  return closestTarget;
}

function createRocketProjectile(tower, target, lane=0) {
  recordShot(tower, target.position);
  // 同帧齐射的五枚弹从炮口两侧分开，沿各自的航线汇聚到同一落点。
  const dx=target.position.x-tower.position.x, dy=target.position.y-tower.position.y;
  const offset=lane*.19/(Math.hypot(dx,dy)||1);
  const projectile = {
    type: 'rocket',
    towerType: tower.type,
    damage: shotDamage(tower),
    position: {x:tower.position.x-dy*offset,y:tower.position.y+dx*offset},
    target: { ...target.position },
    lock: target,
    speed: 5, // 格/秒
    tower: tower
  };

  gameData.projectiles.push(projectile);
}

// 创建电磁 projectile
function createElectroProjectile(tower, target) {
  recordShot(tower, target.position);
  const projectile = {
    type: 'electro',
    towerType: tower.type,
    damage: shotDamage(tower) * (tower.skillActive ? 2 : 1),
    position: { ...tower.position },
    target: { ...target.position },
    lock: target,
    speed: 7, // 格/秒
    tower: tower
  };

  gameData.projectiles.push(projectile);
}

// 创建防空炮 projectile
function createAAProjectile(tower, target) {
  recordShot(tower, target.position);
  const projectile = {
    type: 'anti-air',
    towerType: tower.type,
    damage: shotDamage(tower),
    position: { ...tower.position },
    target: { ...target.position },
    lock: target,
    speed: 15, // 格/秒，防空炮炮炮弹速度更快
    tower: tower
  };

  gameData.projectiles.push(projectile);
}

// 创建磁力效果
function pullAlongRoute(m, center, budget) {
  if (m.isFlying || m.type === gameData.waveSettings.bossMonster || m.magnetCooldown > 0 ||
      !Number.isInteger(m.pathIndex)) return;
  const remaining=remainingDistance(m);
  if (remaining > m.nextPullDistance) return;
  const route = monsterRoute(m);
  let best = Math.hypot(m.position.x-center.x, m.position.y-center.y);
  // 只在身后有限路段上求投影，避免跨路线或把目标推向核心。
  for (let i=m.pathIndex; i>=0 && budget>0; i--) {
    const a=route[i], b=route[i+1];
    if (!a || !b) break;
    const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
    if (!length) continue;
    const end=i===m.pathIndex ? Math.min(length,m.progress) : length;
    const projection=((center.x-a.x)*dx+(center.y-a.y)*dy)/length;
    const progress=Math.max(0,end-budget,Math.min(end,projection));
    const x=a.x+dx*progress/length, y=a.y+dy*progress/length;
    const distance=Math.hypot(x-center.x,y-center.y);
    if (distance < best-1e-6) {
      best=distance;
      m.pathIndex=i;
      m.progress=progress;
      m.position={x,y};
      combatGrid.moved(m);
      m.magnetCooldown=3;
      m.nextPullDistance=remaining-.5; // 必须越过上次受力位置半格，不能永久困住慢速怪。
    }
    budget-=end;
  }
}

function createMagneticEffect(tower) {
  const range=attackRange(tower), damage=shotDamage(tower);
  const {x,y}=tower.position;
  let nearest=Infinity, angle=0;
  for (const m of nearbyHits('magnetic',tower.position,range,4)) {
    if (m.health<=0) continue;
    const hp=m.health, shield=m.shieldHealth, speed=m.speed, before=m.position;
    if (damage>0) damageMonster(m,damage,false,tower.type,tower);
    if (m.health>0 && m.type!=='mech') {
      pullAlongRoute(m,tower.position,tower.skillActive ? 1.6 : .8);
      if(before.x!==m.position.x||before.y!==m.position.y)m.pullMark=gameData.skillClock+1500;
      m.originalSpeed ??= m.speed;
      m.isSlowed=true;
      m.speed=Math.min(m.speed,m.originalSpeed*slowedSpeed(m,tower.skillActive ? .9 : .45));
      m.slowDuration=Math.max(m.slowDuration || 0,1.6);
    }
    // 只刷新已有减速的时长时不闪光。一次范围攻击只指向最近的实际受影响目标。
    if (!(m.health<hp || m.shieldHealth<shield || m.speed<speed ||
          before.x!==m.position.x || before.y!==m.position.y)) continue;
    const dx=before.x-x, dy=before.y-y, d2=dx*dx+dy*dy;
    if (d2<nearest) {
      nearest=d2;
      angle=Math.atan2(dy,dx);
    }
  }
  if (nearest===Infinity) return;
  if(tower.supportHasteMultiplier>1)autoAuraFor(tower,'beacon');
  if(tower.supportDamageMultiplier>1)autoAuraFor(tower,'amplifier');
  autoCastSkills(tower);
  if (gameData.effects.some(e=>e.type==='magnetic-field' && e.x===x && e.y===y)) return;
  soundManager.playSound('pulse');
  gameData.effects.push({type:'magnetic-field',x,y,angle,boost:tower.skillActive,lifetime:.16,maxLifetime:.16});
}

// 更新 projectile
// 独立于常规射击，不争用对空冷却。一枚火箭只消耗一座防空炮的拦截机会。
function interceptRocket(rocket) {
  const {x,y} = rocket.position;
  for (const tower of gameData.towers) {
    if (tower.type !== 'anti-air' || tower.isFrozen || tower.interceptCooldown > 0) continue;
    const p = tower.position;
    if ((x-p.x)**2 + (y-p.y)**2 > attackRange(tower)**2) continue;
    tower.interceptCooldown = 4;
    recordShot(tower, rocket.position);
    const cell = gameData.cellSize;
    const ox = gameData.gridOffset.x + cell/2, oy = gameData.gridOffset.y + cell/2;
    createLaser(ox+p.x*cell, oy+p.y*cell, ox+x*cell, oy+y*cell, tower.type,tower);
    createExplosion(x,y,0.45);
    showFloatingText(x,y,'拦截','#64f8ef');
    return true;
  }
  return false;
}

// 按飞行线段判定。跨过折返点的一帧把余量留给回程，避免倍速改变命中。
function advanceBlade(projectile,index){
  const blade=projectile.towerType==='glaive';
  let travel=projectile.speed*gameData.effectiveDeltaTime;
  while(travel>0){
    const step=Math.min(travel,projectile.maxDistance-projectile.distance);
    const {x, y} = projectile.direction;
    const hits = [];
    const half=step/2;
    const candidates=projectile.hitTargets.size>=projectile.penetration?[]:combatGrid.query(projectile.position.x+x*half,projectile.position.y+y*half,half+.5);
    for (const monster of candidates) {
      const dx = monster.position.x - projectile.position.x;
      const dy = monster.position.y - projectile.position.y;
      const along = Math.max(0, Math.min(step, dx*x + dy*y));
      if ((dx - along*x)**2 + (dy - along*y)**2 > 0.25) continue;
      if (monster.health<=0 || !validLayer('pierce',monster) || projectile.hitTargets.has(monster)) continue;
      const rank=dx*x+dy*y, cap=projectile.penetration-projectile.hitTargets.size;
      if(hits.length===cap && hits[cap-1].along<=rank)continue;
      let j=hits.length;
      while(j && hits[j-1].along>rank)j--;
      hits.splice(j,0,{monster,along:rank});
      if(hits.length>cap)hits.pop();
    }
    for (const {monster} of hits) {
      if (projectile.hitTargets.size >= projectile.penetration) break;
      projectile.hitTargets.add(monster);
      const dealt=blade?projectile.damage:projectile.damage*.5**(projectile.hitTargets.size-1);
      damageMonster(monster,dealt,false,projectile.towerType,projectile.tower);
    }
    projectile.position.x += x * step;
    projectile.position.y += y * step;
    projectile.distance+=step;
    travel-=step;
    if(projectile.distance+1e-9>=projectile.maxDistance){
      if(blade&&!projectile.returning){
        projectile.returning=true;projectile.distance=0;projectile.hitTargets.clear();
        projectile.direction={x:-x,y:-y};
        if(projectile.empoweredReturn)projectile.damage*=2;
        continue;
      }
    }else if(blade||projectile.hitTargets.size<projectile.penetration)return;
    gameData.projectiles.splice(index,1);return;
  }
}

function updateProjectiles() {
  for (let i = gameData.projectiles.length - 1; i >= 0; i--) {
    const projectile = gameData.projectiles[i];

    if (projectile.isBossRocket && interceptRocket(projectile) || invasion.intercept(projectile)) {
      gameData.projectiles.splice(i,1);
      continue;
    }
    switch (projectile.type) {
      case 'normal':
      case 'sniper':
      case 'rocket':
      case 'electro':
      case 'anti-air':
      case 'howitzer':
        // 丢失锁定时冻结落点，剩余飞行过程不再引用原目标或改道。
        if (projectile.lock) {
          const lock=projectile.lock;
          if (!lock.isGhostInvisible && lock.position) {
            projectile.target.x=lock.position.x;
            projectile.target.y=lock.position.y;
          }
          if (!canAimAt(projectile.tower,lock) || !onField(lock)) {
            projectile.lock=null;
            projectile.lostLock=true;
          }
        }
        // 获取目标位置
        let targetX, targetY;
        if (projectile.target && projectile.target.position) {
          // 目标是怪物对象，使用实时位置
          targetX = projectile.target.position.x;
          targetY = projectile.target.position.y;
        } else {
          // 目标是固定位置
          targetX = projectile.target.x;
          targetY = projectile.target.y;
        }

        const dx = targetX - projectile.position.x;
        const dy = targetY - projectile.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // 狙击炮子弹速度很快，只追踪目标怪物
        if (projectile.type === 'sniper') {
          // 检查目标怪物是否还存在
          if (!projectile.target || !onField(projectile.target)) {
            // 目标已消失，移除子弹
            gameData.projectiles.splice(i, 1);
            continue;
          }

          // 先移动 projectile
          const speed = projectile.speed * gameData.effectiveDeltaTime;
          const moveDistance = Math.min(speed, distance);
          if (distance > 0) {
            projectile.position.x += (dx / distance) * moveDistance;
            projectile.position.y += (dy / distance) * moveDistance;
          }

          // 检查是否命中目标怪物

          if (distance <= Math.max(0.2, speed)) {
            // 命中目标
            handleProjectileHit(projectile, projectile.target);
            gameData.projectiles.splice(i, 1);
          }
        } else {
          // 普通子弹使用距离检测

          const hitThreshold = 0.1;

          if (distance < hitThreshold || distance <= projectile.speed * gameData.effectiveDeltaTime) {
            projectile.position.x = targetX;
            projectile.position.y = targetY;
            // 命中目标
            handleProjectileHit(projectile);

            // 移除 projectile
            gameData.projectiles.splice(i, 1);
          } else {
            // 移动 projectile
            // 单帧步长不能越过目标，否则低帧率时会反复来回飞行。
            const speed = Math.min(distance, projectile.speed * gameData.effectiveDeltaTime);
            projectile.position.x += (dx / distance) * speed;
            projectile.position.y += (dy / distance) * speed;

          }
        }
        break;

      case 'pierce': {
        advanceBlade(projectile,i);
        break;
      }
    }
  }
}

function poisonDose(tower) {
  return Math.round(12 * tower.damage / (tower.baseStats?.damage || 38));
}

function applyPoison(monster, dose, source) {
  if (monster.health <= 0 || monster.isInvulnerable) return;
  const layers = monster.poisonLayers ||= [];
  // 混合等级时保留最强的十层，低级塔只刷新持续时间。
  const owners=monster.poisonOwners??=Array(layers.length).fill(null);
  let at=0;
  while(at<layers.length&&layers[at]>=dose)at++;
  layers.splice(at,0,dose);owners.splice(at,0,source||null);
  if(layers.length>10){layers.pop();owners.pop()}
  monster.poisonDamage = layers.reduce((sum,d) => sum+d,0);
  monster.poisonDuration = 5;
  monster.vulnerableTime = 2;
  if (!monster.isPoisoned) monster.poisonTimer = 0;
  monster.isPoisoned = true;
}

function vulnerability(monster) {
  return monster.vulnerableTime > 0 ? 2 : 1;
}

// 处理 projectile 命中
function slowedSpeed(m,reduction) {
  const resistance=m.type===gameData.waveSettings.bossMonster ? .5 : 1;
  return 1-reduction*(.5*resistance);
}

function applyStun(monster,seconds) {
  monster.isStunned = true;
  monster.stunDuration = seconds * .5 * (monster.type === gameData.waveSettings.bossMonster ? .25 : 1);
}

// 按实际路段长度退回，保留小数进度，拐角处也不吸附到格点。
function stormPush(m) {
  if (m.type===gameData.waveSettings.bossMonster) { m.stormSlow=.1; return; }
  const path=monsterRoute(m);
  if (!path?.length || !Number.isInteger(m.pathIndex)) return;
  let i=Math.min(m.pathIndex,path.length-1);
  let offset=(i===path.length-1?0:m.progress||0)-.5;
  while (offset<0 && i>0) {
    i--;
    offset+=Math.hypot(path[i+1].x-path[i].x,path[i+1].y-path[i].y);
  }
  const a=path[i],b=path[i+1]||a;
  const dx=b.x-a.x,dy=b.y-a.y;
  m.pathIndex=i;
  m.progress=Math.max(0,offset);
  const fraction=m.progress/(Math.hypot(dx,dy)||1);
  m.position={x:a.x+dx*fraction,y:a.y+dy*fraction};
  combatGrid.moved(m);
}

function handleProjectileHit(projectile, targetMonster = null) {
  // 灼烧伤害倍率。
  const dotScale = gameData.endlessMode.active && projectile.tower?.baseStats?.damage ?
    Math.max(1, projectile.damage / projectile.tower.baseStats.damage) : 1;
  // 无尽 Boss 火箭按锁定位置结算，只伤害炮塔。
  if (projectile.isBossRocket) {
    const target = gameData.towers.find(t => t.position.x === projectile.target.x && t.position.y === projectile.target.y);
    if (target) hitTower(target, projectile.damage);
    createExplosion(projectile.position.x, projectile.position.y, 0.75);
    return;
  }

  if (projectile.type==='rocket'||projectile.type==='howitzer') return resolveBlast(projectile);
  // 非范围型制导弹失锁后只有落点特效，不把伤害转给远处的新目标。
  if (projectile.lostLock) {
    createExplosion(projectile.position.x,projectile.position.y,.35);
    return;
  }
  switch (projectile.type) {
    case 'normal':
    case 'sniper':
      // 如果没有传入目标怪物，则寻找附近的怪物
      const aimed = projectile.aimedAt;
      const hitAim = aimed && aimed.health > 0 && onField(aimed) &&
        Math.hypot(aimed.position.x-projectile.position.x,aimed.position.y-projectile.position.y) <= .5;
      const monsterToDamage = targetMonster || (hitAim ? aimed : findClosestMonster(projectile.position.x, projectile.position.y, 0.5, projectile.towerType));
      if (monsterToDamage && validLayer(projectile.towerType,monsterToDamage)) {
        // 造成伤害
        const finishing=projectile.towerType==='titan' && monsterToDamage.health<=monsterToDamage.maxHealth*.3;
        const impact=projectile.damage*(finishing?1.5:1);
        damageMonster(monsterToDamage,impact,false,projectile.towerType,projectile.tower);


        // 特殊效果
        if (projectile.towerType === 'ice') {
          // 检查是否激活了冰霜风暴技能
          if (projectile.tower && projectile.tower.skillActive && projectile.tower.freezeDuration) {
            // 冰霜风暴技能：小范围冻结敌人2秒
            const freezeRange = 1.5;

            // 对范围内的所有敌人造成冻结效果
            nearbyHits(projectile.towerType,projectile.position,0.8,3,monsterToDamage).forEach(monster => {
              const dx = monster.position.x - projectile.position.x;
              const dy = monster.position.y - projectile.position.y;
              const distance = Math.sqrt(dx * dx + dy * dy);

              if (distance <= freezeRange) {
                if (!monster.isFrozen && monster.type !== 'mech') {
                  monster.isFrozen = true;
                  monster.frozenDuration = projectile.tower.freezeDuration;
                  createFreezeEffect(monster.position.x, monster.position.y);
                  showFloatingText(monster.position.x, monster.position.y, '冻结!', '#60A5FA');
                } else if (monster.isFrozen && monster.type !== 'mech') {
                  // 如果已经被冻结，延长持续时间
                  monster.frozenDuration = Math.max(monster.frozenDuration, projectile.tower.freezeDuration);
                }
              }
            });
          } else {
            // 普通减速效果 - 支持叠加
            if (!monsterToDamage.isSlowed && monsterToDamage.type !== 'mech') {
              monsterToDamage.isSlowed = true;
              monsterToDamage.originalSpeed = monsterToDamage.speed;
              monsterToDamage.speed *= slowedSpeed(monsterToDamage,.5);
              monsterToDamage.slowDuration = 5;
              createFreezeEffect(monsterToDamage.position.x, monsterToDamage.position.y);
            } else if (monsterToDamage.isSlowed && monsterToDamage.type !== 'mech') {
              // 如果已经被减速，取更强的减速效果
              const currentSlowFactor = monsterToDamage.speed / monsterToDamage.originalSpeed;
              const newSlowFactor = Math.min(currentSlowFactor, slowedSpeed(monsterToDamage,.5));
              monsterToDamage.speed = monsterToDamage.originalSpeed * newSlowFactor;
              // 延长持续时间
              monsterToDamage.slowDuration = Math.max(monsterToDamage.slowDuration, 5);
            }
          }
        } else if (projectile.towerType === 'flame') {
          // 检查是否激活了烈火焚天技能
          if (projectile.tower && projectile.tower.skillActive && projectile.tower.burnDamage) {
            // 烈火焚天技能：造成范围灼烧伤害
            const burnRange = projectile.tower.burnRange || 1.5;
            const burnDamage = projectile.tower.burnDamage * dotScale || 15;
            const burnDuration = projectile.tower.burnDuration || 3;

            // 对范围内的所有敌人造成灼烧伤害
            nearbyHits(projectile.towerType,projectile.position,0.75,3,monsterToDamage).forEach(monster => {
              const dx = monster.position.x - projectile.position.x;
              const dy = monster.position.y - projectile.position.y;
              const distance = Math.sqrt(dx * dx + dy * dy);

              if (distance <= burnRange) {
                // 造成灼烧伤害
                damageMonster(monster, burnDamage, false, projectile.towerType,projectile.tower);

                // 添加灼烧状态 - 支持叠加
                if (!monster.isBurning) {
                  monster.isBurning = true;
                  monster.burnSource=projectile.tower;
                  monster.burnDamage = burnDamage;
                  monster.burnDuration = burnDuration;
                  monster.burnTimer = 0;
                  createBurnEffect(monster.position.x, monster.position.y);
                } else {
                  // 如果已经在燃烧，叠加伤害
                  monster.burnDamage = Math.min(5 * burnDamage, monster.burnDamage + burnDamage);
                  // 延长持续时间
                  monster.burnDuration = Math.max(monster.burnDuration, burnDuration);
                }
              }
            });

            showFloatingText(projectile.position.x, projectile.position.y, '灼烧!', '#F59E0B');
          } else {
            // 普通灼烧效果：对单个怪物造成灼烧 - 支持叠加
            if (!monsterToDamage.isBurning) {
              monsterToDamage.isBurning = true;
              monsterToDamage.burnSource=projectile.tower;
              monsterToDamage.burnDamage = 10 * dotScale;
              monsterToDamage.burnDuration = 3;
              monsterToDamage.burnTimer = 0;
              createBurnEffect(monsterToDamage.position.x, monsterToDamage.position.y);
            } else {
              // 如果已经在燃烧，叠加伤害
              monsterToDamage.burnDamage = Math.max(monsterToDamage.burnDamage, Math.min(50 * dotScale, monsterToDamage.burnDamage + 10 * dotScale));
              // 延长持续时间
              monsterToDamage.burnDuration = Math.max(monsterToDamage.burnDuration, 3);
            }
          }
        } else if (projectile.towerType === 'sniper') {
          // 25%概率造成双倍伤害
          if ((race.active()?race.random():frontier.combatRoll()) < (projectile.tower?.critRate ?? 0.25)) {
            damageMonster(monsterToDamage, projectile.damage, false, projectile.towerType,projectile.tower);
            showFloatingText(monsterToDamage.position.x, monsterToDamage.position.y, '暴击!', '#FFD700');
            createCritEffect(monsterToDamage.position.x, monsterToDamage.position.y);
          }
        } else if (projectile.towerType==='storm') {
          stormPush(monsterToDamage);
        } else if (projectile.towerType === 'poison') {
          const tower = projectile.tower;
          const spread = tower.skillActive && tower.poisonMultiplier;
          const dose = poisonDose(tower) * (spread || 1);
          applyPoison(monsterToDamage,dose,tower);
          if (spread) for (const other of nearbyHits('poison',projectile.position,.75,3,monsterToDamage)) {
            if (other !== monsterToDamage && Math.hypot(other.position.x-projectile.position.x,
              other.position.y-projectile.position.y) <= 1.5) applyPoison(other,dose,tower);
          }
        } else if (projectile.towerType === 'shockwave') {
          // 震荡炮：眩晕1.5秒，范围受技能影响
          const stunRange = (projectile.tower && projectile.tower.skillActive && projectile.tower.stunRangeMultiplier) ?
            1.5 * projectile.tower.stunRangeMultiplier : 1.5;

          // 对范围内的所有怪物造成眩晕效果
          nearbyHits(projectile.towerType,projectile.position,stunRange*.8/1.5,3,monsterToDamage).forEach(monster => {
            const dx = monster.position.x - projectile.position.x;
            const dy = monster.position.y - projectile.position.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance <= stunRange && !monster.isStunned && monster.type !== 'mech') {
              applyStun(monster,1.5);
              createStunEffect(monster.position.x, monster.position.y);
              showFloatingText(monster.position.x, monster.position.y, '眩晕!', '#8B5CF6');
            }
          });
        }
      }
      break;

    case 'electro': {
      const target = projectile.lock || targetMonster;
      if (!target || !validLayer('electro',target) || target.health <= 0 || target.isInvulnerable) break;
      if (target.type === 'shielder' && target.shieldHealth > 0) {
        target.shieldHealth = 0;
        target.shieldRegenTimer = 5;
        showFloatingText(target.position.x,target.position.y,'破盾','#ffdb66');
      }
      if (target.type === 'carapace' && (target.plates ?? 3) > 0) {
        target.plates = 0;
        showFloatingText(target.position.x,target.position.y,'破甲','#ffdb66');
      }
      const heavy = ['heavy','mech',gameData.waveSettings.bossMonster].includes(target.type);
      const damage = projectile.damage * (heavy ? 2 : 1);
      damageMonster(target,damage,false,'electro',projectile.tower);
      break;
    }

    case 'anti-air': {
      const primary = projectile.lock;
      if (!primary || !primary.isFlying && primary.type !== 'drone') break;
      const {x,y} = primary.position;
      for (const m of nearbyHits('anti-air',primary.position,.85,3,primary)) {
        if ((!m.isFlying && m.type !== 'drone') || m.health <= 0) continue;
        if ((m.position.x-x)**2 + (m.position.y-y)**2 > 1.5**2) continue;
        const damage = projectile.damage * (m === primary ? 1 : .35);
        damageMonster(m,damage,false,'anti-air',projectile.tower);
      }
      createExplosion(x,y,0.65);
      break;
    }


  }
}

// 寻找最近的怪物
function findClosestMonster(x, y, radius, type) {
  let closestMonster = null;
  let closestDistance = Infinity;

  for (const monster of combatGrid.query(x,y,radius)) {
    const dx = monster.position.x - x;
    const dy = monster.position.y - y;
    const distance = dx * dx + dy * dy;

    if (validLayer(type,monster) && monster.health > 0 && !monster.isGhostInvisible && distance < closestDistance && distance <= radius*radius) {
      closestDistance = distance;
      closestMonster = monster;
    }
  }

  return closestMonster;
}

// 更新怪物
// 同一逻辑步内的医疗兵共用受伤名单。持续伤害和离场同步改动该名单。
let woundedThisStep=null;
// 仅在大量敌人同时受伤时按 2×2 格分区。每名医疗兵仍按原顺序、当前坐标独立治疗。
function woundedIndex(){
  const hurt=new Set();
  for(const m of gameData.monsters)if(m.health>0&&m.health<m.maxHealth)hurt.add(m);
  if(hurt.size<192)return hurt;
  const cells=new Map(),locations=new Map();
  function add(m){
    const key=Math.floor(m.position.x/2)+32*Math.floor(m.position.y/2);
    const old=locations.get(m);
    if(old===key)return;
    if(old!==undefined)cells.get(old).delete(m);
    let cell=cells.get(key);
    if(!cell)cells.set(key,cell=new Set());
    cell.add(m);locations.set(m,key);
  }
  for(const m of hurt)add(m);
  return {add,cells,delete(m){
    const key=locations.get(m);
    if(key!==undefined){cells.get(key).delete(m);locations.delete(m)}
  }};
}
function healWounded(group,x,y){
  for(const m of group){
    if(m.health<=0||m.health>=m.maxHealth){woundedThisStep.delete(m);continue}
    const dx=m.position.x-x,dy=m.position.y-y;
    if(dx*dx+dy*dy>4||m.healBlockedUntil>gameData.skillClock)continue;
    const amount=gameData.endlessMode.active?Math.max(8,Math.round(m.maxHealth*.004)):8;
    m.health=Math.min(m.maxHealth,m.health+amount);
    if(m.twin&&!m.separated)m.twin.health=m.health;
    if(m.health===m.maxHealth)woundedThisStep.delete(m);
  }
}
function healNearby({x,y}){
  woundedThisStep??=woundedIndex();
  const cells=woundedThisStep.cells;
  if(!cells)return healWounded(woundedThisStep,x,y);
  const center=Math.floor(x/2)+32*Math.floor(y/2);
  for(let dy=-32;dy<=32;dy+=32)for(let dx=-1;dx<=1;dx++){
    const group=cells.get(center+dy+dx);
    if(group)healWounded(group,x,y);
  }
}
function relocateWounded(m){
  if(woundedThisStep?.cells&&m.health>0&&m.health<m.maxHealth)woundedThisStep.add(m);
}
// 密集治疗按出手顺序分为两段。先处理本单位行动之前的治疗，影响血量技能与持续伤害。
// 其余治疗按行动后的新坐标补齐。相同位置的医疗兵共享一次距离判断。
function healingSweep(units){
  const order=units.slice(),events=[],cells=new Map();
  let firstProcessed=order.length;
  function emit(x,y){
    const key=Math.floor(x/2)+32*Math.floor(y/2);
    let list=cells.get(key);
    if(!list)cells.set(key,list=[]);
    // 扫描上限避免大量不同坐标集中在同一格时建表退化。
    for(let i=0;i<Math.min(8,list.length);i++){
      const p=list[i];
      if(p.x===x&&p.y===y){p.count++;return}
    }
    list.push({x,y,count:1});
  }
  function receive(m){
    if(!m||m.health<=0||m.health>=m.maxHealth||m.healBlockedUntil>gameData.skillClock)return;
    let count=0;
    const {x,y}=m.position;
    const center=Math.floor(x/2)+32*Math.floor(y/2);
    for(let dy=-32;dy<=32;dy+=32)for(let dx=-1;dx<=1;dx++){
      const list=cells.get(center+dy+dx);
      if(!list)continue;
      for(let j=0;j<list.length;j++){
        const p=list[j],u=p.x-x,v=p.y-y;
        if(u*u+v*v<=4)count+=p.count;
      }
    }
    if(count){
      const amount=gameData.endlessMode.active?Math.max(8,Math.round(m.maxHealth*.004)):8;
      // 逐次加算以保持小数生命值的舍入顺序。
      while(count--&&m.health<m.maxHealth)m.health+=amount;
      if(m.health>m.maxHealth)m.health=m.maxHealth;
      if(m.twin&&!m.separated)m.twin.health=m.health;
    }
  }
  return {
    before(m,i){firstProcessed=i;if(events.length)receive(m)},
    leave(i){order[i]=null},
    fire(m,index){
      const {x,y}=m.position;
      if(m.health<m.maxHealth&&!(m.healBlockedUntil>gameData.skillClock)){
        const amount=gameData.endlessMode.active?Math.max(8,Math.round(m.maxHealth*.004)):8;
        m.health=Math.min(m.maxHealth,m.health+amount);
      }
      events.push({x,y,index});emit(x,y);
    },
    finish(){
      if(!events.length)return;
      // 核心失守可能提前中止循环。尚未行动的单位也应收到已经发生的治疗。
      for(let i=0;i<firstProcessed;i++)receive(order[i]);
      cells.clear();
      // 事件按倒序写入。从低下标向高下标回放，只补本单位行动之后的治疗。
      let j=events.length-1;
      for(let i=0;i<order.length;i++){
        while(j>=0&&events[j].index<i){const e=events[j--];emit(e.x,e.y)}
        if(cells.size)receive(order[i]);
      }
    }
  };
}

// 死亡按原有逆序即时结算。大波次只在本步结束时整理一次数组，
// 保留幸存者和新召唤物的相对顺序。同一逻辑步只刷新一次首领血条。
const settledDeaths=[];
let bossDefeated=false;
const detonationCells=new Set();
function updateMonsters() {
  detonationCells.clear();
  invasion.begin();
  const g=gameData,large=g.monsters.length>=1024;
  let ready=0,hurt=0;
  // 复用护盾名单的遍历。医疗兵少或伤员稀疏时仍直接逐次治疗。
  g.shieldMonsters.length=0;
  for(let i=0;i<g.monsters.length;i++){
    const m=g.monsters[i];
    if(m.health<=0)continue;
    if(m.type==='shield')g.shieldMonsters.push(m);
    if(large){
      if(m.health<m.maxHealth)hurt++;
      if(m.type==='healer'&&m.healerTimer<=g.effectiveDeltaTime)ready++;
    }
  }
  const sweep=ready>=32&&hurt>=192&&ready*hurt>=50000?healingSweep(g.monsters):null;
  try { advanceMonsters(sweep); } finally {
    if(sweep)sweep.finish();
    woundedThisStep=null;
    if(settledDeaths.length)compactDefeated(settledDeaths);
    if(bossDefeated){bossDefeated=false;updateBossHealthBar()}
  }
}
function compactDefeated(dead){
  const list=gameData.monsters;
  let write=0,death=dead.length-1;
  for(let read=0;read<list.length;read++){
    if(death>=0 && list[read]===dead[death]){death--;continue}
    if(write!==read)list[write]=list[read];
    write++;
  }
  list.length=write;
  dead.length=0;
}
function advanceDamageOverTime(monster) {
  // 控制状态不能延长毒伤和易伤。
  if (monster.isPoisoned) {
    const dt = Math.min(gameData.effectiveDeltaTime, monster.poisonDuration);
    monster.poisonTimer += dt;
    monster.poisonDuration -= dt;
    while (monster.poisonTimer >= 1 - 1e-9) {
      monster.poisonTimer -= 1;
      const before=monster.health;
      damageMonster(monster,monster.poisonDamage,false,'poison');
      const dealt=before-monster.health;
      if(dealt>0&&monster.poisonOwners){
        monster.poisonOwners.forEach((owner,i)=>{
          if(!owner)return;
          const r=fieldOps.record(owner);
          r.damage+=dealt*monster.poisonLayers[i]/monster.poisonDamage;
          if(i===0&&monster.health<=0)r.kills++;
        });
      }
    }
    if (monster.poisonDuration <= 1e-9) {
      monster.isPoisoned = false;
      monster.poisonLayers = [];
      delete monster.poisonOwners;
      monster.poisonDamage = 0;
    }
  }
  if (monster.health<=0)return;
  if (monster.vulnerableTime > 0) {
    monster.vulnerableTime -= gameData.effectiveDeltaTime;
    if (monster.vulnerableTime < 1e-9) monster.vulnerableTime = 0;
  }
  if (monster.isFrozen) {
    monster.frozenDuration ??= monster.frozenTimer || 0;
    monster.frozenDuration -= gameData.effectiveDeltaTime;
    if (monster.frozenDuration <= 0) {
      monster.isFrozen = false;
      monster.frozenDuration = 0;
    } else {
      // 冻结状态下不移动
      return;
    }
  }

  if (monster.isBurning) {
    monster.burnTimer += gameData.effectiveDeltaTime;
    if (monster.burnTimer >= 1) {
      // 每秒造成灼烧伤害
      damageMonster(monster,monster.burnDamage,false,monster.burnSource?.type||null,monster.burnSource,false);
      monster.burnTimer -= 1;
      monster.burnDuration -= 1;

      if (monster.burnDuration <= 0) {
        monster.isBurning = false;
      }
    }
  }
}
function advanceMonsters(sweep) {
  // 怪物行动与移动共用游戏时间，避免普通波次开倍速时隐身和无敌被延长。
  const abilityTime = gameData.effectiveDeltaTime;

  for (let i = gameData.monsters.length - 1; i >= 0; i--) {
    const monster = gameData.monsters[i];
    if(sweep)sweep.before(monster,i);
    if(monster.waitUntil>gameData.skillClock&&monster.health>0)continue;
    if(monster.form&&monster.health>0){frontier.advanceBoss(monster);relocateWounded(monster)}
    const slowedFor=Math.min(monster.stormSlow||0,gameData.effectiveDeltaTime);
    if (slowedFor) monster.stormSlow-=slowedFor;
    if(monster.type==='mender' && monster.health>0) {
      monster.quiet=(monster.quiet||0)+gameData.effectiveDeltaTime;
      if(monster.quiet>=2 && !(monster.healBlockedUntil>gameData.skillClock))monster.health=Math.min(monster.maxHealth,monster.health+.05*monster.maxHealth*gameData.effectiveDeltaTime);
    }
    if(monster.eliteAffix==='regenerator' && monster.health>0 && !(monster.healBlockedUntil>gameData.skillClock)) {
      monster.eliteAffixTimer=(monster.eliteAffixTimer||0)+gameData.effectiveDeltaTime;
      if(monster.eliteAffixTimer>=2-1e-8) {
        monster.eliteAffixTimer=0;
        monster.health=Math.min(monster.maxHealth,monster.health+.018*monster.maxHealth);
      }
    }
    if(monster.type==='phase')monster.cycle=((monster.cycle||0)+gameData.effectiveDeltaTime)%4;
    if (monster.magnetCooldown>0) monster.magnetCooldown-=gameData.effectiveDeltaTime;
    const route = monsterRoute(monster);

    // 致命持续伤害先结算。已死亡的单位不能再行动、引爆或抵达核心。
    if(monster.health>0&&(monster.isPoisoned||monster.vulnerableTime>0||monster.isFrozen||monster.isBurning)){
      advanceDamageOverTime(monster);
      if(monster.health>0&&monster.isFrozen)continue;
    }
    // 检查是否死亡
    if (monster.health <= 0) {
      // 检查是否是分裂者
      if (monster.type === 'splitter' && !monster.isSplit) {
        // 分裂成两个小怪物
        const monsterData = gameData.monsterTypes.find(m => m.id === 'splitter');
        const difficulty = gameData.difficultySettings[gameData.difficulty];

        for (let j = 0; j < 2; j++) {
          const splitHealth = monster.maxHealth * 0.4;
          const splitSpeed = monster.speed;
          const splitCoreDamage = monster.coreDamage;

          const splitMonster = {
            id: `monster-${Date.now()}-${gameData.monsters.length-settledDeaths.length}`,
            type: 'splitter',
            name: '小分裂者',
            health: splitHealth,
            maxHealth: splitHealth,
            speed: splitSpeed,
            coreDamage: splitCoreDamage,
            baseCoreDamage: splitCoreDamage,
            position: { x: monster.position.x, y: monster.position.y },
            route,
            pathIndex: monster.pathIndex,
            progress: monster.progress,
            isFlying: false,
            isStunned: false,
            isSlowed: false,
            isKnockedBack: false,
            knockbackDuration: 0,
            slowDuration: 0,
            isElite: false,
            reward: monsterData.reward,
            isInvulnerable: false,
            invulnerableDuration: 0,
            isBomberActivated: false,
            bomberTimer: 5,
            healerTimer: 0,
            reaperTimer: 0,
            iceMageTimer: 0,
            ghostTimer: 0,
            ghostCooldown: 0,
            isGhostInvisible: false,
            poisonTimer: 0,
            summonTimer: 0,
            teleportTimer: 8,
            isSplit: true,
            vampireTimer: 0,
            shieldHealth: 0,
            shieldRegenTimer: 0,
            spawnWave: monster.spawnWave,
            isInitialMonster: false // 标记为非初始生成的怪物
          };

          gameData.monsters.push(splitMonster);
        }
      }

      invasion.fallen(monster);
      if(monster.echo){
        bossDefeated=true;
        if(gameData.monsters.length>=256)settledDeaths.push(monster);
        else gameData.monsters.splice(i,1);
        continue;
      }
      // 无尽模式统计击杀数
      if (gameData.endlessMode.active) {
        gameData.endlessMode.totalKills++;
      }

      // 创建击杀粒子效果
      showMonsterDefeat(monster);

      // 移除怪物
      if(gameData.monsters.length>=256)settledDeaths.push(monster);
      else gameData.monsters.splice(i, 1);

      // 添加金钱
      if(monster.type==='boss')frontier.relic(monster);
      const money = awardKill(monster);
      updateGameInfo();

      handleKillStreak(monster);

      // 显示浮动文本
      if (money) showFloatingText(monster.position.x, monster.position.y, `+${money}`, '#f8cd68', 'gold');

      // 播放敌人死亡音效
      soundManager.playSound('enemyDieSound');

      if(monster.type===gameData.waveSettings.bossMonster)bossDefeated=true;

      continue;
    }

    if (monster.isStunned) {
      monster.stunDuration -= gameData.effectiveDeltaTime;
      if (monster.stunDuration <= 0) {
        monster.isStunned = false;
      } else {
        // 眩晕状态下不移动
        continue;
      }
    }

    if (monster.isKnockedBack) {
      monster.knockbackDuration -= gameData.effectiveDeltaTime;
      if (monster.knockbackDuration <= 0) {
        monster.isKnockedBack = false;
      } else {
        // 击退状态下不沿路径移动
        continue;
      }
    }

    if (monster.isSlowed) {
      monster.slowDuration -= gameData.effectiveDeltaTime;
      if (monster.slowDuration <= 0) {
        monster.isSlowed = false;
        monster.speed = monster.originalSpeed ?? monster.speed;
        monster.originalSpeed=undefined;
      }
    }


    if (monster.isInvulnerable) {
      monster.invulnerableDuration -= abilityTime;
      if (monster.invulnerableDuration <= 0) {
        monster.isInvulnerable = false;
      }
    }

    // 更新刺客无敌技能冷却时间
    if (monster.type === 'assassin' && monster.invulnerableCooldown > 0) {
      monster.invulnerableCooldown -= abilityTime;
    }

    // 特殊怪物效果
    if (monster.type === 'bomber') {
      // 爆破兵倒计时
      monster.bomberTimer -= abilityTime;
      if (monster.bomberTimer <= 0 && !monster.isBomberActivated) {
        monster.isBomberActivated = true;

        // 大规模同时引爆时仅合并半格内的重叠画面，逐个结算建筑受击。
        const cell=Math.round(monster.position.x*2)+64*Math.round(monster.position.y*2);
        if(gameData.monsters.length<256||(!detonationCells.has(cell)&&detonationCells.size<96)){
          detonationCells.add(cell);
          createExplosion(monster.position.x,monster.position.y,1.5);
        }

        // 损伤爆炸半径内的炮塔
        for (let j = gameData.towers.length - 1; j >= 0; j--) {
          const tower = gameData.towers[j];
          const dx = tower.position.x - monster.position.x;
          const dy = tower.position.y - monster.position.y;
          if (dx*dx+dy*dy<=2.25) {
            hitTower(tower, 240);
          }
        }

        // 移除怪物
        woundedThisStep?.delete(monster);
        if(gameData.monsters.length>=256){monster.health=0;settledDeaths.push(monster)}
        else gameData.monsters.splice(i,1);
        continue;
      }
    } else if (monster.type === 'healer') {
      // 医疗兵治疗
      monster.healerTimer -= gameData.effectiveDeltaTime;
      if (monster.healerTimer <= 0) {
        if(sweep)sweep.fire(monster,i);
        else healNearby(monster.position);

        monster.healerTimer = 1; // 每秒治疗一次
      }
    } else if (monster.type === 'reaper') {
      // 收割者发射激光
      monster.reaperTimer -= abilityTime;
      if (monster.reaperTimer <= 0) {
        // 随机方向
        const directions = [
          { x: 0, y: -1 }, // 上
          { x: 0, y: 1 },  // 下
          { x: -1, y: 0 }, // 左
          { x: 1, y: 0 }   // 右
        ];
        const direction = directions[Math.floor(frontier.combatRoll() * directions.length)];

        // 创建激光效果
        const startX = gameData.gridOffset.x + monster.position.x * gameData.cellSize + gameData.cellSize / 2;
        const startY = gameData.gridOffset.y + monster.position.y * gameData.cellSize + gameData.cellSize / 2;
        const endX = startX + direction.x * 3 * gameData.cellSize;
        const endY = startY + direction.y * 3 * gameData.cellSize;

        createLaser(startX, startY, endX, endY);

        // 损伤激光路径上的炮塔
        for (let j = 1; j <= 3; j++) {
          const x = monster.position.x + direction.x * j;
          const y = monster.position.y + direction.y * j;

          // 检查是否在网格范围内
          if (x >= 0 && x < gameData.gridSize.width && y >= 0 && y < gameData.gridSize.height) {
            // 检查是否有炮台
            for (let k = gameData.towers.length - 1; k >= 0; k--) {
              const tower = gameData.towers[k];
              if (tower.position.x === x && tower.position.y === y) {
                hitTower(tower, 180);
                break;
              }
            }
          }
        }

        monster.reaperTimer = 3; // 每3秒发射一次
      }
    } else if (monster.type === 'ice-mage') {
      // 寒冰法师冻结炮台
      monster.iceMageTimer -= gameData.effectiveDeltaTime;
      if (monster.iceMageTimer <= 0 && gameData.towers.length > 0) {
        // 随机选择一个炮台
        const tower = gameData.towers[Math.floor(frontier.combatRoll() * gameData.towers.length)];

        // 冻结炮台
        if (!tower.isFrozen && !tower.isProtectedByFlame) {
          tower.isFrozen = true;
          tower.frozenTimer = tower.type === 'flame' ? 1 : 4;

          // 创建冻结效果
          createFreezeEffect(tower.position.x, tower.position.y);
        }

        monster.iceMageTimer = 3; // 每3秒冻结一次
      }
    } else if (monster.type === 'ghost') {
      // 幽灵：每隔7秒进入隐身状态0.8秒
      monster.ghostCooldown -= abilityTime;
      if (monster.ghostCooldown <= 0 && !monster.isGhostInvisible) {
        // 进入隐身状态
        monster.isGhostInvisible = true;
        monster.ghostTimer = 0.8;
        monster.ghostCooldown = 7;

        // 创建隐身效果
        createGhostEffect(monster.position.x, monster.position.y);
      }

      if (monster.isGhostInvisible) {
        monster.ghostTimer -= abilityTime;
        if (monster.ghostTimer <= 0) {
          // 隐身结束
          monster.isGhostInvisible = false;
        }
      }
    } else if (monster.type === 'poisoner') {
      // 毒师：释放毒气使周围2格内的炮塔中毒
      monster.poisonAuraTimer = (monster.poisonAuraTimer || 0) + abilityTime;
      if (monster.poisonAuraTimer >= 1) {
        gameData.towers.forEach(tower => {
          const dx = tower.position.x - monster.position.x;
          const dy = tower.position.y - monster.position.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance <= 2) {
            // 炮塔中毒，攻击力降低50%
            if (!tower.isPoisoned) {
              tower.isPoisoned = true;
              tower.poisonDuration = 5;
            }
          }
        });
        monster.poisonAuraTimer = 0;
      }
    } else if (monster.type === 'summoner') {
      // 召唤师：每隔8秒召唤一个普通士兵
      monster.summonTimer -= gameData.effectiveDeltaTime;
      if (monster.summonTimer <= 0 && gameData.monsters.length-settledDeaths.length < 30) {
        const monsterData = gameData.monsterTypes.find(m => m.id === 'normal');
        const difficulty = gameData.difficultySettings[gameData.difficulty];
        const {health, speed, coreDamage} = monsterStats(monsterData, monster.spawnWave ?? gameData.currentWave, difficulty);

        const newMonster = {
          id: `monster-${Date.now()}-${gameData.monsters.length}`,
          type: 'normal',
          name: monsterData.name,
          health: health,
          maxHealth: health,
          speed: speed,
          coreDamage: coreDamage,
          position: { x: monster.position.x, y: monster.position.y },
          route,
          pathIndex: monster.pathIndex,
          progress: monster.progress,
          isFlying: false,
          isStunned: false,
          isSlowed: false,
          isKnockedBack: false,
          knockbackDuration: 0,
          slowDuration: 0,
          isElite: false,
          reward: monsterData.reward,
          isInvulnerable: false,
          invulnerableDuration: 0,
          isBomberActivated: false,
          bomberTimer: 5,
          healerTimer: 0,
          reaperTimer: 0,
          iceMageTimer: 0,
          ghostTimer: 0,
          ghostCooldown: 0,
          isGhostInvisible: false,
          poisonTimer: 0,
          summonTimer: 0,
          teleportTimer: 8,
          isSplit: false,
          vampireTimer: 0,
          shieldHealth: 0,
          shieldRegenTimer: 0,
          spawnWave: monster.spawnWave,
          isInitialMonster: false // 标记为非初始生成的怪物
        };

        gameData.monsters.push(newMonster);
        monster.summonTimer = 8;
      }
    } else if (monster.type === 'teleporter') {
      monster.teleportTimer -= gameData.effectiveDeltaTime;
      if (monster.teleportTimer <= 0 && !monster.isStunned && !monster.isFrozen && !monster.isSlowed) {
        const landing = Math.min(monster.pathIndex + 2, route.length - 1 - 5);
        if (landing > monster.pathIndex) {
          monster.position = { ...route[landing] };
          relocateWounded(monster);
          monster.pathIndex = landing;
          monster.progress = 0;
          createTeleportEffect(monster.position.x, monster.position.y);
          monster.teleportTimer = 8;
          continue;
        }
      }
    } else if (monster.type === 'vampire') {
      // 吸血鬼：吸取周围炮塔的生命值
      monster.vampireTimer += abilityTime;
      if (monster.vampireTimer >= 1) {
        gameData.towers.slice().forEach(tower => {
          const dx = tower.position.x - monster.position.x;
          const dy = tower.position.y - monster.position.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance <= 2) {
            // 吸取12点耐久
            hitTower(tower, 12);
          }
        });
        monster.vampireTimer = 0;
      }
    } else if (monster.type === 'shielder') {
      // 无尽阶段的护盾按最大生命成长
      if (monster.shieldHealth <= 0) {
        // 护盾破裂，等待重新生成
        monster.shieldRegenTimer -= abilityTime;
        if (monster.shieldRegenTimer <= 0) {
          // 重新生成护盾
          monster.shieldHealth = shieldCapacity(monster.maxHealth,monster.spawnWave);
        }
      }
    } else if (monster.type === 'berserker') {
      // 狂暴者：血量越低攻击力越高
      const healthPercent = monster.health / monster.maxHealth;
      const lostPercent = 1 - healthPercent;
      const damageBonus = Math.floor(lostPercent / 0.1) * 2;
      monster.coreDamage = monster.baseCoreDamage + damageBonus;
    } else if (monster.type === gameData.waveSettings.bossMonster) {
      // BOSS特殊效果 - 优化性能
      // 减少召唤频率和数量
      monster.summonTimer -= gameData.effectiveDeltaTime;
      if (monster.summonTimer <= 0 && gameData.monsters.length-settledDeaths.length < 30) { // 限制最多30个怪物同时存在
        // 随机选择一个怪物类型
        const monsterType = gameData.waveSettings.allMonsters[Math.floor(frontier.combatRoll() * gameData.waveSettings.allMonsters.length)];
        const monsterData = gameData.monsterTypes.find(m => m.id === monsterType);

        // 应用难度乘数
        const difficulty = gameData.difficultySettings[gameData.difficulty];
        const {health, speed, coreDamage} = monsterStats(monsterData, monster.spawnWave ?? gameData.currentWave, difficulty);

        // 创建怪物
        const newMonster = {
          id: `monster-${Date.now()}-${gameData.monsters.length}`,
          type: monsterType,
          vampireTimer: 0,
          baseCoreDamage: coreDamage,
          shieldHealth: monsterType === 'shielder' ? shieldCapacity(health,monster.spawnWave) : 0,
          shieldRegenTimer: 0,
          teleportTimer: 8,
          summonTimer: 8,
          poisonTimer: 0,
          name: monsterData.name,
          health: health,
          maxHealth: health,
          speed: speed,
          coreDamage: coreDamage,
          position: { x: monster.position.x, y: monster.position.y },
          route,
          pathIndex: monster.pathIndex,
          progress: monster.progress,
          isFlying: monsterType === 'drone',
          isStunned: false,
          isSlowed: false,
          isKnockedBack: false,
          knockbackDuration: 0,
          slowDuration: 0,
          isInvulnerable: false,
          invulnerableDuration: 0,
          isBomberActivated: false,
          bomberTimer: 5,
          healerTimer: 0,
          reaperTimer: 0,
          iceMageTimer: 0,
          ghostTimer: 0,
          ghostCooldown: 0,
          isGhostInvisible: false,
          spawnWave: monster.spawnWave,
          isInitialMonster: false // 标记为非初始生成的怪物
        };

        gameData.monsters.push(newMonster);

        monster.summonTimer = monster.form==='虫母'?(monster.health<=monster.maxHealth*.5?3:5)*(monster.parts&&!operations.target(monster)?2:1):8;
      }

      // 发射火箭弹 - 减少发射频率和数量
      monster.rocketTimer -= abilityTime;
      if (gameData.endlessMode.active && monster.rocketTimer <= 0 && gameData.towers.length > 0) {
        // 选择1-2个炮台，减少火箭弹数量
        const rocketCount = monster.form==='机械母舰'&&monster.parts?monster.parts.filter(p=>p.hp>0).length:gameData.towers.length>5?2:1;
        const targetTowers = [];
        const availableTowers = [...gameData.towers];

        for (let j = 0; j < rocketCount && availableTowers.length > 0; j++) {
          const index = Math.floor(frontier.combatRoll() * availableTowers.length);
          targetTowers.push(availableTowers[index]);
          availableTowers.splice(index, 1);
        }

        // 发射火箭弹
        targetTowers.forEach(tower => {
          const projectile = {
            type: 'rocket',
            towerType: 'rocket',
            damage: 200,
            position: { ...monster.position },
            target: { ...tower.position },
            speed: 3, // 格/秒
            isBossRocket: true
          };

          gameData.projectiles.push(projectile);
        });

        monster.rocketTimer = 8; // 增加发射间隔到8秒
      }


    }

    // 移动怪物
    if (!monster.isStunned) {
      if(invasion.step(monster))continue;
      if (monster.isFlying) {
        // 飞行怪物直接飞向终点
        const endPoint = route[route.length - 1];
        const dx = endPoint.x - monster.position.x;
        const dy = endPoint.y - monster.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 0.3) {
          // 到达终点
          resolveBreach(i,route.at(-1),sweep);
          if (gameData.coreHealth<=0) return;
        } else {
          // 移动怪物 - 调整速度
          const speed = Math.min(distance, monster.speed * gameData.effectiveDeltaTime * 0.15);
          monster.position.x += (dx / distance) * speed;
          monster.position.y += (dy / distance) * speed;
          relocateWounded(monster);
        }
      } else {
        // 地面怪物沿路径移动
        if (monster.pathIndex < route.length - 1) {
          const currentPoint = route[monster.pathIndex];
          const nextPoint = route[monster.pathIndex + 1];

          // 计算方向
          const dx = nextPoint.x - currentPoint.x;
          const dy = nextPoint.y - currentPoint.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          // 更新进度 - 调整速度
          const sprint = monster.type === 'sprinter' && monster.health < monster.maxHealth * 0.4 &&
            !monster.isSlowed && !monster.isFrozen;
          // 冲刺不改写减速的原始速度，避免两个效果先后结束时丢失移速。
          let speed = monster.speed*invasion.pace(monster)*(monster.form==='熔心'&&monster.hotUntil>monster.formTime ? .75 : 1);
          if (!monster.isSlowed && monster.isCharging) speed = Math.max(6, speed);
          if (!monster.isSlowed && monster.type === 'assassin' && monster.isInvulnerable) speed = Math.max(8, speed);
          monster.progress += speed * (gameData.effectiveDeltaTime-.2*slowedFor) * 0.15 * (sprint ? 1.65 : 1);

          // 检查是否到达下一个点
          if (monster.progress >= distance) {
            monster.pathIndex++;
            // 保留过弯时多走的距离，避免高倍速在每个路点多损失一段路程。
            monster.progress -= distance;
            monster.position = { ...nextPoint };
            const following=route[monster.pathIndex+1];
            if(!gameData.endlessMode.active&&following&&monster.progress>0){
              const dx=following.x-nextPoint.x,dy=following.y-nextPoint.y;
              const ratio=monster.progress/(Math.hypot(dx,dy)||1);
              monster.position.x+=dx*ratio;monster.position.y+=dy*ratio;
            }
            // Boss 踏入终点当帧结算，避免下一帧被击退或补刀。
            if (monster.type==='boss' && monster.pathIndex===route.length-1) {
              resolveBreach(i,nextPoint,sweep);
              return;
            }
          } else {
            // 计算当前位置
            const progressRatio = monster.progress / distance;
            monster.position.x = currentPoint.x + dx * progressRatio;
            monster.position.y = currentPoint.y + dy * progressRatio;
          }
          relocateWounded(monster);
        } else {
          // 到达终点
          resolveBreach(i,route.at(-1),sweep);
          if (gameData.coreHealth<=0) return;
        }
      }
    }
  }
}

// 伤害怪物
function damageMonster(monster, damage, isTrueDamage = false, towerType = null, source = null, direct = true) {
  if(!Number.isFinite(damage) || damage<=0 || monster.health<=0)return;
  if (towerType && !validLayer(towerType,monster)) return;
  if (monster.isInvulnerable && !isTrueDamage) return;
  if(!isTrueDamage)damage=invasion.defend(monster,damage,direct&&source);
  if(damage<=0)return;
  const baseHit=damage;
  if(source&&direct&&towerType&&!isTrueDamage&&!race.active())damage=links.hit(monster,source,damage);
  if(monster.health<=0)return;
  const extraShare=1-baseHit/damage;
  const conduction=extraShare>0&&monster.conductUntil>gameData.skillClock?(monster.type==='boss'?.075:.15)*baseHit/damage:0;
  damage *= vulnerability(monster);
  if(monster.form&&source&&direct&&!isTrueDamage)damage*=atlas.impact(source,monster);
  if(source?.branch||source?.mastery||monster.form||frontier.inventory())damage*=frontier.impact(source,monster);
  if(monster.type==='mender' && damage>0)monster.quiet=0;
  if(!isTrueDamage){
    if(monster.eliteAffix==='armored')damage*=.78;
    if(monster.type==='bulwark' && (monster.shells??2)>0 && damage>0){
      monster.shells=(monster.shells??2)-1;
      damage*=.25;
    }
    if(monster.type==='phase' && monster.cycle>=3)damage*=.35;
  }

  const showHit = towerType !== 'magnetic' && (towerType!=='rocket') && remainingHitVisuals > 0;
  if (showHit) remainingHitVisuals--;

  // 真实伤害：无视护甲和技能
  if (isTrueDamage) {
    fieldOps.hit(monster,reduceHealth(monster,damage),damage,towerType,source);
    playHitSound();
    if (showHit && towerType) {
      createHitEffect(monster.position.x, monster.position.y, towerType);
    }
    return;
  }

  const event = gameData.endlessMode.event;
  if (event === 'criticalBoost' && Math.random() < 0.15) damage *= 2;

  const isProtected = monster.type!=='shield' && combatGrid.protectedAt(monster.position);

  if (monster.type === 'carapace' && towerType !== 'sniper' && (monster.plates ?? 3) > 0) {
    monster.plates = Math.max(0, (monster.plates ?? 3) - (towerType === 'rapid' ? 2 : 1));
    damage *= 0.4;
  }
  let incoming = isProtected ? damage * 0.55 : damage;
  if(monster.type==='absorber')incoming=Math.min(incoming,monster.maxHealth*.3);
  if (monster.type === 'shielder' && monster.shieldHealth > 0) {
    const absorbed = Math.min(monster.shieldHealth, incoming);
    monster.shieldHealth -= absorbed;
    incoming -= absorbed;
    if (!monster.shieldHealth) monster.shieldRegenTimer = 5;
    soundManager.playSound('shieldHitSound');
  }
  const effective=reduceHealth(monster,incoming);
  if(monster.parts&&source&&direct)operations.impact(monster,effective);
  fieldOps.hit(monster,effective,incoming,towerType,source);
  if(extraShare>0){
    const stats=gameData.gameStats.field?.links;
    if(conduction&&stats?.[0])stats[0].damage+=effective*conduction;
    const stat=stats?.[monster.linkBonus];
    if(stat&&monster.linkHit===gameData.skillClock)stat.damage+=effective*Math.max(0,extraShare-conduction);
  }

  // 播放敌人被击中音效
  playHitSound();

  // 创建击中效果
  if (showHit && towerType) {
    createHitEffect(monster.position.x, monster.position.y, towerType);
  }

  // 特殊怪物效果
  if (monster.type === 'charger') {
    // 冲锋兵受到伤害后加速
    if (!monster.isCharging) {
      monster.isCharging = true;
    }
  } else if (monster.type === 'assassin') {
    // 刺客受到伤害后无敌
    if (!monster.isInvulnerable && (!monster.invulnerableCooldown || monster.invulnerableCooldown <= 0)) {
      monster.isInvulnerable = true;
      monster.invulnerableDuration = 0.5;
      monster.invulnerableCooldown = 12.314;
    }
  }

  // 创建受击效果
  if (!showHit || towerType) return;
  const x = gameData.gridOffset.x + monster.position.x * gameData.cellSize + gameData.cellSize / 2;
  const y = gameData.gridOffset.y + monster.position.y * gameData.cellSize + gameData.cellSize / 2;

  const effect = {
    type: 'hit',
    x,
    y,
    size: gameData.cellSize,
    time: 0
  };

  gameData.effects.push(effect);
}

// 伤害核心
function resolveBreach(index, endPoint, sweep) {
  sweep?.leave(index);
  const monster=gameData.monsters[index];
  fieldOps.breach(monster);
  if(race.active())race.breach();
  if(monster.type==='breaker')gameData.coreShield=Math.max(0,gameData.coreShield-25);
  progress().damaged[monster.spawnWave??gameData.currentWave]=true;
  damageCore(monster.type==='boss' ? BOSS_CORE_DAMAGE : monster.coreDamage, endPoint);
  woundedThisStep?.delete(monster);
  gameData.monsters.splice(index,1);
  refreshBossAfterRemoval(monster);
}

function damageCore(amount, endPoint = mapCores()[0]) {
  soundManager.playSound('coreDamageSound');
  const cell = gameData.effectiveCellSize || gameData.cellSize;

  gameData.currentGameDamageTaken += amount;

  let damageToShield = Math.min(gameData.coreShield || 0, amount);
  let damageToHealth = amount - damageToShield;

  if (damageToShield > 0) {
    gameData.coreShield -= damageToShield;
    if(!gameData.coreShield)operations.broken();
    if (gameData.displaySettings.showDamageNumbers) {
      showFloatingText(endPoint.x, endPoint.y, `-${damageToShield.toFixed(1)} 护盾`, '#60A5FA');
    }
  }

  if (damageToHealth > 0) {
    if(gameData.rogue?.task?.id==='escort')gameData.rogue.task.failed=true;
    gameData.coreHealth -= damageToHealth;
    gameData.coreHealth = Math.max(0, gameData.coreHealth);
    if (gameData.displaySettings.showDamageNumbers) {
      showFloatingText(endPoint.x, endPoint.y, `-${damageToHealth.toFixed(1)}`, '#EF4444');
    }
  }

  updateGameInfo();

  const effect = {
    type: 'hit',
    x: gameData.gridOffset.x + (endPoint.x + 0.5) * cell,
    y: gameData.gridOffset.y + (endPoint.y + 0.5) * cell,
    size: gameData.cellSize * 1.5,
    time: 0
  };

  gameData.effects.push(effect);
}

// 更新爆炸效果
function updateExplosions() {
  for (let i = gameData.explosions.length - 1; i >= 0; i--) {
    const explosion = gameData.explosions[i];

    explosion.time += gameData.deltaTime;

    // 动画在 0.25 秒时已完全透明，立即回收。
    if (explosion.time >= 0.25) {
      gameData.explosions.splice(i, 1);
    }
  }
}

// 更新特效
function updateEffects(gameTime=gameData.deltaTime) {
  for (let i = gameData.effects.length - 1; i >= 0; i--) {
    const effect = gameData.effects[i];

    if (effect.time !== undefined) effect.time += gameData.deltaTime;

    switch (effect.type) {
      case 'laser':
        if (effect.time >= 0.4) {
          gameData.effects.splice(i, 1);
        }
        break;

      case 'freeze':
      case 'stun':
      case 'teleport':
      case 'ghost':
      case 'hit':
      case 'smoke':
      case 'energy_hit':
      case 'rapid_hit':
      case 'ice_hit':
      case 'pierce_hit':
      case 'laser_hit':
      case 'rocket_hit':
      case 'electro_hit':
      case 'titan_hit':
      case 'sniper_hit':
      case 'anti_air_hit':
      case 'flame_hit':
      case 'storm_hit':
      case 'magnetic_hit':
      case 'prism_hit':
      case 'poison_hit':
      case 'shockwave_hit':
      case 'sky_hit':
      case 'death_explosion':
      case 'monster_death':
      case 'burn':
      case 'crit_shockwave':
      case 'boss_shockwave':
      case 'repair_hit':
      case 'default_hit':
      case 'death_flash':
        if (effect.time >= (effect.maxTime || 1)) {
          gameData.effects.splice(i, 1);
        }
        break;

      case 'magnetic-field':
        effect.lifetime -= gameData.deltaTime;
        if (effect.lifetime <= 0) {
          gameData.effects.splice(i, 1);
        }
        break;

      case 'player_cast':
      case 'earthquake':
      case 'earthquake_wave':
      case 'meteor':
      case 'wind':
      case 'force':
      case 'water':
      case 'ice':
      case 'ice_area':
      case 'frozen_monster':
      case 'light_beam':
      case 'life':
      case 'ultimate':
      case 'ultimate_wave':
        // 冲击波参与命中判定，跟随游戏时间。纯视觉效果仍按实际时间播放。
        effect.lifetime -= effect.type==='ultimate_wave'?gameTime:gameData.deltaTime;

        if (effect.type === 'ultimate_wave') {
          // 旧存档的分行特效只让第一行参与结算。
          if (effect.y!==0) { gameData.effects.splice(i,1); break; }
          const ultimateDamage = effect.damage ?? playerDamage(gameData.playerSkills.find(s=>s.id==='ultimate'));
          const progress = 1 - (effect.lifetime / effect.maxLifetime);
          const currentX = effect.x + (effect.targetX - effect.x) * progress;

          const hits=effect.damagedMonsters??=new Set();
          const batch={dead:[],cells:new Set()};
          const left=(effect.previousX??effect.x)-.5,right=currentX+.5;
          for(let j=gameData.monsters.length-1;j>=0;j--){
            const m=gameData.monsters[j];
            if(m.position.x<left || m.position.x>right || hits.has(m))continue;
            strikeGroup(batch,m,ultimateDamage,'#DC2626');
            if(m.health>0)hits.add(m);
          }
          finishStrikes(batch);
          effect.previousX=currentX;
        }

        if (effect.lifetime <= 0) {
          gameData.effects.splice(i, 1);
        }
        break;
    }
  }
}

// 更新浮动文本
function updateFloatingTexts() {
  for (let i = gameData.floatingTexts.length - 1; i >= 0; i--) {
    const text = gameData.floatingTexts[i];

    text.time += gameData.deltaTime;
    // 用格子位置与经过时间绘制，旋转屏幕时浮字仍跟随原来的位置。

    if (text.time >= 1) {
      gameData.floatingTexts.splice(i, 1);
    }
  }
}
