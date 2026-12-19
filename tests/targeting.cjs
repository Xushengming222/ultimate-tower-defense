const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const file of ['launch', 'phone']) {
      const mobile = file.includes('phone');
      const page = await browser.newPage({offline:true,hasTouch:mobile,viewport:mobile ?
        {width:375,height:667} : {width:1366,height:768}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(4000);
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        startGame('normal');
        resetWaveQueues();
        gameData.money=1e5;
        ['energy','energy','sniper','repair','magnetic','anti-air'].forEach((type,i)=>{
          gameData.selectedTower=type;
          placeTower(i,3);
        });
        const monster=(x,y,health,type='normal')=>({type,health,maxHealth:health,position:{x,y}});
        gameData.monsters=[
          monster(3,3,500),monster(0,4,50),monster(0,7,200,'drone'),monster(2,3,10),
          monster(0,3,0),monster(0,9,1000),{...monster(0,3,999),isGhostInvisible:true}
        ];
        showTowerInfo(gameData.towers[0]);
      });
      const press=selector=>mobile?page.tap(selector):page.click(selector);
      const target=()=>page.evaluate(()=>findTarget(gameData.towers[0])?.health);
      assert.equal(await target(),50);
      for(const [mode,hp] of [['farthest',mobile?200:500],['highest',500],['lowest',10],['nearest',50]]) {
        await press('[data-aim="'+mode+'"]');
        assert.equal(await target(),hp);
      }
      await press('[data-aim="highest"]');
      await press('[data-apply="same"]');
      const modes=()=>page.evaluate(()=>gameData.towers.map(t=>t.targetMode||'nearest'));
      assert.deepEqual(await modes(),['highest','highest','nearest','nearest','nearest','nearest']);
      await press('[data-aim="lowest"]');
      await press('[data-apply="all"]');
      assert.deepEqual(await modes(),['lowest','lowest','lowest','nearest','nearest','lowest']);
      await page.evaluate(()=>{
        const check=(ok,what)=>{if(!ok)throw Error(what);};
        const [tower,other,sniper,repair,magnetic,aa]=gameData.towers;
        check(findTarget(aa).type==='drone','anti-air');
        showTowerInfo(repair);
        check(document.getElementById('aim-panel').hidden,'repair');
        showTowerInfo(magnetic);
        check(document.getElementById('aim-panel').hidden,'magnetic');
        showTowerInfo(sniper);
        check(document.querySelector('[data-aim="lowest"]').getAttribute('aria-pressed')==='true','bulk state');
        closeTowerInfo();
        shootTarget(tower,gameData.monsters[0]);
        shootTarget(tower,gameData.monsters[1]);
        const shot=firing.get(tower);
        check(shot.angle===Math.PI/2,'second shot during flash');
        shot.time=-1000;
        gameData.monsters=[];
        renderGame();
        check(shot.angle===Math.PI/2,'idle direction');
        // 隔离濒危护盾测试，避免修理塔在保护期间修复被测建筑。
        gameData.towers=gameData.towers.filter(t=>t!==repair);
        hitTower(tower,1600);
        check(tower.guardTime===3,'emergency shield');
        hitTower(tower,500);
        check(tower.health===400,'shield absorption');
        gameData.gameSpeed=16;
        gameData.deltaTime=1/60;
        gameData.isWaveActive=true;
        gameData.totalMonstersInWave=1;
        for(let i=0;i<120;i++) updateGame();
        check(tower.guardTime>0 && tower.guardTime<1.1,'guard measured in real seconds');
        for(let i=0;i<65;i++) updateGame();
        hitTower(tower,500);
        check(!gameData.towers.includes(tower) && !gameData.blockedCells.has('0,3'),'destroy after protection');
        hitTower(repair,99999);
        check(repair.health===repair.maxHealth,'repair immunity');
        check(waveBonus(50)===300 && waveBonus(150)===(isMobileVersion?700:600) && waveBonus(300)===(isMobileVersion?1300:1050),'normal income');
        gameData.difficulty='hard';
        check(waveBonus(300)===(isMobileVersion?300:675),'other income');
        gameData.difficulty='normal';
        gameData.towers=[aa];
        gameData.projectiles=[];
        const drone={type:'drone',position:{x:5,y:2},health:200};
        const near={...drone,position:{x:6,y:2}};
        const ground={...drone,type:'normal'};
        gameData.monsters=[drone,near,ground];
        createAAProjectile(aa,drone);
        updateProjectiles();
        check(drone.health===120 && near.health===(isMobileVersion?160:200) && ground.health===200,'air splash');
        const rocket={isBossRocket:true,type:'rocket',position:{x:5,y:1},target:{x:5,y:3},damage:200,speed:3};
        gameData.projectiles=[rocket];
        updateProjectiles();
        check(gameData.projectiles.length===0 && aa.interceptCooldown===4 && !interceptRocket(rocket),'interception');
        gameData.towers=Array.from({length:10},()=>({...repair,level:1,fireTimer:2}));
        gameData.monsters=[];
        gameData.coreHealth=1;
        gameData.effectiveDeltaTime=0.05;
        updateTowers();
        check(gameData.coreHealth===2.75,'repair falloff');
        gameData.towers[8].level=100;
        check(repairTeam()[0]===gameData.towers[8],'highest first');
        for(let i=0;i<400;i++) updateTowers();
        check(gameData.coreHealth===31,'round cap');
        startNextWave();
        check(gameData.repairUsed===30,'early wave cap');
        activateSkillEffect('repair');
        for(let i=0;i<100;i++) updateTowers();
        check(gameData.coreHealth===46,'skill cap');
        gameData.isWaveActive=false;
        startNextWave();
        check(gameData.repairUsed===0,'new round');
        check(document.querySelectorAll('.unit-icon').length>=60,'unit artwork');
      });
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(file,'targeting, direction and durability OK');
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
