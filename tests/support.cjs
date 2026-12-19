const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const file of ['launch','phone']){
      const page=await browser.newPage({offline:true,viewport:file.includes('phone')?
        {width:390,height:844}:{width:1366,height:768}});
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        const check=(ok,msg)=>{if(!ok)throw Error(msg)};
        startGame('normal');
        resetWaveQueues();
        const g=gameData;
        g.monsters=[];
        g.money=1e5;
        g.deltaTime=g.effectiveDeltaTime=.05;
        ['repair','energy','energy','electro','shockwave'].forEach((type,i)=>{
          g.selectedTower=type;
          placeTower(i,3);
        });
        const [repair,a,b,electric,shock]=g.towers;
        Object.assign(a,{health:600,maxHealth:6000});
        Object.assign(b,{health:500,maxHealth:1000,guardUsed:true});
        g.coreHealth=99;
        repair.fireTimer=2;
        updateTowers();
        check(g.coreHealth===100 && b.health===500,'core first');
        repair.fireTimer=2;
        updateTowers();
        check(b.health===540 && !b.guardUsed && a.health===600 && g.coreShield===0,'lowest absolute');
        a.health=a.maxHealth;
        b.health=b.maxHealth;
        g.towers=Array.from({length:8},(_,i)=>({...repair,level:i+1}));
        activateSkillEffect('repair');
        for(let i=0;i<19;i++)updateTowers();
        check(!g.coreShield,'early charge');
        updateTowers();
        check(g.coreShield===5,'five towers');
        for(const t of g.towers.slice(0,6)){t.isFrozen=true;t.frozenTimer=5}
        for(let i=0;i<20;i++)updateTowers();
        check(g.coreShield===7,'frozen');
        const cap=isMobileVersion ? 200 : 100;
        check(addCoreShield(300)===cap-7 && g.coreShield===cap,'normal cap');
        g.endlessMode.active=true;
        check(addCoreShield(20)===0 && g.coreShield===cap,'endless cap');
        g.towers=[electric,shock];
        const target=type=>({type,health:2000,maxHealth:2000,position:{x:4,y:4},speed:0,
          pathIndex:0,progress:0,route:g.path});
        const shield=target('shielder'), armor=target('carapace'), boss=target('boss'),mech=target('mech');
        shield.shieldHealth=400;
        g.monsters=[shield,armor,boss,mech];
        const shoot=m=>{
          createElectroProjectile(electric,m);
          handleProjectileHit(g.projectiles.pop());
        };
        shoot(shield); shoot(armor);
        check(!shield.shieldHealth && shield.health===1932 && armor.plates===0 && armor.health===1932,'armor');
        activateSkillEffect('electro'); shoot(boss);
        check(boss.health===1728 && !boss.isStunned && mech.health===2000,'single target');
        handleProjectileHit({type:'normal',towerType:'shockwave',tower:shock,damage:72,position:boss.position},boss);
        check(boss.stunDuration===(isMobileVersion?.75:.1875) && armor.stunDuration===(isMobileVersion?1.5:.75) && !mech.isStunned,'stun');
        g.gameSpeed=16;
        g.monsters=[target('normal')];
        executeIceSkill(4,4);
        check(g.monsters[0].frozenDuration===4,'ice duration');
        g.monsters[0].health=1e8;
        executeSkySkill(4,4);
        executeEarthSkill(8,6);
        executeWindSkill(7,6);
        for(const id of ['force','water','life','ultimate'])executePlayerSkill(g.playerSkills.find(s=>s.id===id));
        advanceActions(1);
        check(new Set(g.effects.filter(e=>e.type==='player_cast').map(e=>e.kind)).size===7,'all casts');
        for(let i=0;i<60;i++){updateEffects();renderGame()}
        check(!g.effects.some(e=>e.type==='player_cast'||e.type==='ultimate_wave'),'expired');
        const types=Object.keys(ammoSizes);
        g.projectiles=types.map((type,i)=>({type,towerType:type,isBossRocket:type==='hostile',
          position:{x:i,y:4},target:{x:6,y:7}}));
        const before=JSON.stringify(g.projectiles);
        renderProjectiles();
        const count=ammoSprites.size;
        for(let frame=0;frame<20;frame++)renderProjectiles();
        check(count>=types.length && ammoSprites.size===count,'sprite cache');
        check(JSON.stringify(g.projectiles)===before,'render changed trajectory');
      });
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(file,'repair, shields, combat and casts OK');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
