const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const file of ['launch','index']) {
      const p=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await p.goto(pathToFileURL('dist/'+file+'.html').href);
      await p.evaluate(()=>{
        const g=gameData,check=(ok,msg)=>{if(!ok)throw Error(msg)};
        startGame('normal');resetWaveQueues();
        for(const [wave,level] of [[1,1],[50,5],[150,15],[299,29],[300,30],[900,30]]) {
          g.currentWave=wave;
          const first=chooseGiftTower();
          check(first && first.coverage>=.75 && first.hits>0,'gift coverage');
          check(placeFreeTowers(3)===3,'gift count');
          check(!g.towers.length && g.gifts.length===3,'unclaimed gifts');
          const cash=g.money;g.money=0;
          const box=g.gifts[0];
          collectGift(box);
          placeTower(g.path[0].x,g.path[0].y);
          check(!g.towers.length && g.vouchers.length===1,'invalid gift cell');
          if(wave===150){
            saveSession();resumeSession();
            check(g.gifts.length===2 && g.vouchers[0].level===15,'gift restore');
            g.isPaused=false;
          }
          g.selectedTower=box.type;
          placeTower(box.x,box.y);
          while(g.gifts.length){const present=g.gifts[0];collectGift(present);placeTower(present.x,present.y)}
          check(!g.vouchers.length && g.money===0 && g.towers.length===3,'free placement');
          g.money=cash;
          check(first.x===g.towers[0].position.x && first.y===g.towers[0].position.y,'gift location');
          for(const t of g.towers) {
            check(t.level===level && !towerRefund(t) && t.health===t.maxHealth,'gift level');
            for (const [k,v] of Object.entries(levelStats(t.baseStats,level))) check(t[k]===v,'gift '+k);
            g.blockedCells.delete(t.position.x+','+t.position.y);
          }
          g.towers=[];
        }
        g.currentWave=1;
        const skins=g.towerSkins, initial=skins.currentSkin, hostile=ammoSprite('hostile');
        // 固定朝向，不绘制等级标签，逐塔比较六档模型与十二款皮肤。
        const tile=document.createElement('canvas');
        tile.width=tile.height=64;
        const art=tile.getContext('2d');
        for(const {id} of g.towerTypes) {
          const seen=new Set();
          for(const skin of Object.keys(skins.availableSkins)) {
            const draw=level=>{
              art.clearRect(0,0,64,64);
              unitArt.drawTower(art,id,32,32,55,0,0,level,skin);
              return tile.toDataURL();
            };
            for(let level=1;level<=50;level++) {
              const pixels=draw(level);
              check(!seen.has(pixels),'duplicate '+id+' '+skin+' '+level);
              seen.add(pixels);

            }
          }
        }
        const markers=new Set();
        for(const skin of Object.keys(skins.availableSkins)){
          const sample=(core,time=0,hp=1,shield=false)=>{
            art.clearRect(0,0,64,64);
            markerArt(art,skin,core,32,32,56,time,hp,shield);
            return tile.toDataURL();
          };
          const portal=sample(false), core=sample(true);
          check(portal!==sample(false,300),'portal motion '+skin);
          check(core!==sample(true,0,.2) && core!==sample(true,0,1,true),'core state '+skin);
          markers.add(portal);markers.add(core);
        }
        check(markers.size===24,'unique portals and cores');
        const bodies=new Set(),trails=new Set();
        for(const [skin,meta] of Object.entries(skins.availableSkins)) {
          skins.currentSkin=skin;
          check(ammoSprite('hostile')===hostile,'boss rocket');
          for(const kind of Object.keys(ammoSizes)) {
            if(kind==='hostile')continue;
            const sprite=ammoSprite(kind,meta.colors[kind]);
            check(sprite===ammoSprite(kind,meta.colors[kind]),'ammo reuse');
            if(kind==='rocket') {
              bodies.add(sprite.body.toDataURL());
              trails.add(sprite.trail.toDataURL());
            }
          }
          g.effects=['laser','prism'].map(towerType=>({type:'laser',towerType,x:1,y:1,angle:.2,length:100,time:0}));
          renderEffects();
        }
        check(bodies.size===12 && trails.size===12,'skin artwork');
        g.effects=[];skins.currentSkin=initial;
        g.money=1e8;
        const enemy=(type='normal',x=1,y=1)=>({type,position:{x,y},health:1000,maxHealth:1000,speed:2,isFlying:type==='drone',
          route:[{x:0,y:0},{x:1,y:0},{x:1,y:1}],pathIndex:1,progress:.1});
        for (const base of g.towerTypes) {
          const t={...base,baseStats:base,type:base.id,position:{x:0,y:1},level:1};
          upgradeBy(t,100);
          check(t.level===50,'tower level');
          for(const [k,v] of Object.entries(levelStats(base,60,60))) check(t[k]===v,base.id+' '+k);
          g.monsters=[enemy('drone')];
          check(!!findTarget(t)===['prism','rocket','howitzer','sniper','anti-air'].includes(t.type),t.type+' air');
        }
        const s=g.playerSkills.find(s=>s.id==='sky');
        for(let i=0;i<19;i++)upgradePlayerSkill('sky');
        const cash=g.money;
        upgradePlayerSkill('sky');
        check(s.level===20 && g.money===cash && document.querySelector('#skill-sky .skill-upgrade-button').disabled,'player cap');
        for(const type of ['rocket','howitzer']){
          g.monsters=Array.from({length:60},()=>enemy());
          handleProjectileHit({type,towerType:type,damage:100,position:{x:1,y:1}});
          check(g.monsters.filter(m=>m.health<1000).length===(type==='rocket'?3:10),'area cap '+type);
          if(type==='rocket')check(g.monsters[1].health===975,'secondary');
        }
        const drone=enemy('drone'),m=enemy();
        g.monsters=[drone,m];
        handleProjectileHit({type:'normal',towerType:'shockwave',damage:30,position:m.position},m);
        check(m.isStunned && !drone.isStunned && drone.health===1000,'splash filter');
        stormPush(m);
        check(m.pathIndex===0 && Math.abs(m.progress-.6)<1e-6,'corner push');
        for(const id of ['sky','earth','wind','life','ultimate']){
          g.monsters=[{...enemy(),health:1,reward:100}];
          g.effects=[];g.deltaTime=.1;
          if(id==='sky')executeSkySkill(1,1);
          else if(id==='earth')executeEarthSkill(1,1);
          else if(id==='wind')executeWindSkill(1,1);
          else if(id==='life'){executePlayerSkill(g.playerSkills.find(s=>s.id===id));advanceActions(500);updateMonsters()}
          else {executePlayerSkill(g.playerSkills.find(s=>s.id===id));for(let i=0;i<25;i++)updateEffects()}
          check(!g.monsters.length && g.money===cash,'no bounty '+id);
        }
        g.selectedTower='energy';placeTower(2,3);
        const t=g.towers[0];
        document.querySelector('[data-id="energy"] .skill-auto').click();
        g.monsters=[enemy('normal',30,30)];t.fireTimer=t.fireRate;g.effectiveDeltaTime=.01;updateTowers();
        check(!t.skillActive && !g.skillCooldowns.energy,'idle auto');
        g.monsters=[enemy('normal',3,3)];t.isFrozen=true;t.frozenTimer=2;updateTowers();
        check(!t.skillActive,'frozen auto');
        t.isFrozen=false;updateTowers();
        check(t.skillActive && t.damage===32 && g.skillCooldowns.energy===30,'auto');
        g.hoverTower=t;g.hoverStartTime=Date.now()-2100;
        renderGame();
        check(document.getElementById('tower-readout').textContent.includes('能量爆发'),'hover');
        clearCanvasHover();
        check(document.getElementById('tower-readout').hidden,'leave');
        saveSession();resumeSession();
        check(g.skills.find(s=>s.id==='energy').auto,'auto resume');
        const legacy=decodeSession(localStorage.getItem(sessionKey)),state=legacy.state;
        delete state.desktopRules;
        state.coreShield=200;
        const old=state.towers[0];
        Object.assign(old,levelStats(old.baseStats,60,60),{level:60,skillActive:false});
        old.health=old.maxHealth/2;
        for(const k of ['originalDamage','originalFireRate','originalRange']) delete old[k];
        state.playerSkills[0].level=25;
        state.playerSkillCooldowns={sky:10};
        localStorage.setItem(sessionKey,encodeSession(legacy));
        resumeSession();
        check(g.coreShield===100,'legacy shield');
        check(g.towers[0].level===50 && g.towers[0].health===Math.ceil(old.health),'legacy tower');
        check(g.playerSkills[0].level===20 && !g.playerSkillCooldowns.sky,'legacy player');
        g.monsters=[enemy()];alertRanges.ground=3;
      });
      const speed=val=>p.evaluate(v=>{
        const slider=document.querySelector('#speed-slider');
        slider.value=v;
        for(const event of ['input','change']) slider.dispatchEvent(new Event(event));
        checkCoreAlert();
        return gameData.gameSpeed;
      },val);
      assert.equal(await speed(4),1);
      await p.click('#game-confirm-dialog[open] [data-confirm-cancel]',{timeout:3500});
      assert.equal(await p.evaluate(()=>gameData.gameSpeed),1);
      assert.equal(await p.getAttribute('#speed-slider','aria-valuetext'),'1 倍速');
      assert.equal(await speed(4),1);
      await p.click('#game-confirm-dialog[open] [data-confirm-accept]',{timeout:3500});
      assert.equal(await p.evaluate(()=>gameData.gameSpeed),4);
      assert.equal(await speed(6),6);
      assert.equal(await p.getAttribute('#speed-slider','aria-valuetext'),'6 倍速');
      await p.waitForTimeout(3050);
      assert.equal(await p.evaluate(()=>{checkCoreAlert();return gameData.gameSpeed}),1);
      assert.equal(await p.getAttribute('#speed-slider','aria-valuetext'),'1 倍速');
      for(const side of ['skill','tower']) await p.click('#'+side+'-selection-toggle');
      await p.waitForTimeout(270);
      assert.deepEqual(await p.evaluate(()=>['skill','tower'].map(x=>document.getElementById(x+'-selection-container').offsetWidth)),[0,0]);
      assert.deepEqual(errors,[]);
      await p.close(); console.log(file,'desktop rules OK');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
