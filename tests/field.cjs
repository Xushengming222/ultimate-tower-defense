const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  let exported;
  try{
    for(const file of ['launch','phone',...['index','indexphone'].filter(f=>fs.existsSync(f+'.html'))]){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      page.on('dialog',d=>d.accept());
      page.setDefaultTimeout(4000);
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      const press=s=>mobile?page.tap(s):page.click(s);
      const preview=async name=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+name+'.png'})};
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await press('#select-map');await press('#open-workshop');
      const box=await page.locator('#edit-map').boundingBox();
      for(const [x,y] of [[1,1],[6,1],[6,5],[11,5],[11,9],[16,9]]){
        const px=box.x+(x+.5)*box.width/18,py=box.y+(y+.5)*box.height/12;
        if(mobile)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
      }
      await preview('editor');
      await press('#edit-play');await press('[data-difficulty=normal]');await press('#pause-btn');
      await page.evaluate(()=>{
        const g=gameData;
        if(g.path.length!==24||g.selectedMap!=='random'||g.path[0].x!==1||g.path.at(-1).x!==16||!g.blockedCells.has('16,9'))throw Error('editor');
        const shared=frontier.mapFrom([[[1,1],[10,1],[10,6]],[[16,10],[10,10],[10,6]]]);
        if(shared.cores.length!==1||shared.cores[0].x!==10||shared.cores[0].y!==6)throw Error('interior core');
        for(const bad of [[[[0,1],[3,3]]],[[[0,1],[6,1]]],[[[0,1],[18,1]]],[[[0,1],[17,1],[1,1]]],[[[0,1],[10,1]],[[10,11],[10,0]]]]){
          let rejected=false;try{frontier.mapFrom(bad)}catch{rejected=true}
          if(!rejected)throw Error('accepted invalid map');
        }
        g.money=150000;g.skillClock=1000;
        for(const [i,type] of ['rocket','energy','laser','beacon','repair','rapid'].entries()){
          g.selectedTower=type;placeTower(i===4?8:i+2,2);
        }
        clearBuildChoice();
        const t=g.towers[0];
        const repair=g.towers.find(tower=>tower.type==='repair');repair.repairMultiplier=1.17;showTowerInfo(repair);
        if(!/^治疗 \+\d+$/.test(towerInfoDamage.textContent)||! /每次维修 \d+ 耐久/.test(towerInfoSpecial.textContent))throw Error('repair amount display');
        upgradeBy(t,39);showTowerInfo(t);
      });
      await press('[data-evolve=swarm]');await press('#game-confirm-dialog [data-confirm-accept]');
      const masteryId=await page.evaluate(()=>frontier.paths(gameData.towers[0])[1]);
      await press('[data-evolve="'+masteryId+'"]');await press('#game-confirm-dialog [data-confirm-accept]');
      await press('#close-tower-info');
      await page.evaluate(()=>{
        const g=gameData,t=g.towers[0];
        const m={health:23,maxHealth:23,position:{x:2,y:1},type:'normal'};
        g.monsters.push(m);shootTarget(t,m);
        if(g.projectiles.length!==3||t.mastery!==frontier.paths(t)[1])throw Error('evolution');
        damageMonster(m,100,false,'rocket',t);
        if(t.record.damage!==23||t.record.kills!==1||t.record.over!==77||g.gameStats.towerDamage.rocket!==23)throw Error('actual damage '+JSON.stringify({damage:t.record.damage,kills:t.record.kills,over:t.record.over,total:g.gameStats.towerDamage.rocket}));
        for(const [i,tower] of g.towers.entries()){
          damageMonster({position:{x:i,y:1},health:5000,maxHealth:5000,type:'normal'},1000/(i+1),false,tower.type,tower);
        }
        g.skillClock=9000;
        if(!saveSession())throw Error('saving');
        const data=localStorage.getItem(slotKey(1));
        fieldValidate({format:'td-save-1',edition:fieldEdition,data});
        let accepted=false;
        try{fieldValidate({format:'td-save-1',edition:'other',data});accepted=true}catch{}
        if(accepted)throw Error('wrong edition');
      });
      await press('#op-stats');await preview('stats');
      await press('#field-ops nav button:nth-child(2)');await preview('heat');
      await press('#field-ops nav button:nth-child(3)');await press('#op-all');
      await preview('group');
      await page.fill('#op-budget','0');await press('#op-one');
      assert.equal(await page.evaluate(()=>gameData.money),150000-await page.evaluate(()=>gameData.towers.reduce((sum,t)=>sum+t.price,0)));
      await page.fill('#op-budget','100000');await press('#op-one');
      await page.selectOption('#op-aim','boss');
      await page.selectOption('#op-aim','air');
      assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>t.targetMode||'-')),['air','boss','boss','-','-','boss']);
      await page.selectOption('#op-aim','core');
      await page.evaluate(()=>{
        const g=gameData;
        if(g.towers[0].level!==41||g.towers[1].level!==2||g.towers[1].targetMode!=='core'||g.towers[3].targetMode)throw Error('group');
        document.getElementById('field-ops').close();changeGameState('menu');
      });
      await press('#resume-game');
      if(file.startsWith('index')){
        const [download]=await Promise.all([page.waitForEvent('download'),press('[data-slot="1"] [data-action=export]')]);
        const data=fs.readFileSync(await download.path());
        if(!mobile)exported=data;
        const [upload]=await Promise.all([page.waitForEvent('filechooser'),press('[data-slot="2"] [data-action=import]')]);
        await upload.setFiles({name:'save.json',mimeType:'application/json',buffer:exported||data});
        await press('[data-slot="2"] [data-action=load]');
      }else{
        assert.equal(await page.locator('#slot-dialog [data-action=export],#slot-dialog [data-action=import]').count(),0);
        await press('[data-slot="1"] [data-action=load]');
      }
      await page.evaluate(()=>{
        const g=gameData;
        if(g.path.at(-1).x!==16||g.path.at(-1).y!==9||!g.blockedCells.has('16,9'))throw Error('interior core after import');
        if(!g.isPaused||g.towers[0].branch!=='swarm'||g.towers[0]!==g.projectiles[0].tower||g.towers[0].level!==41)throw Error('migration');
        g.rogue={last:0,ranks:{}};
        for(const [wave,form] of [[20,'铁壁'],[40,'时隙'],[50,'虫母']]){
          g.currentWave=wave;generateBoss();
          const m=g.currentBoss;
          if(m.form!==form)throw Error('boss form');
          if(wave===20){
            const hp=m.health;damageMonster(m,100,true,'energy',g.towers[1]);
            if(hp-m.health!==65)throw Error('boss armor');
            frontier.advanceBoss(m,3);
            if(m.phaseHint!=='破绽')throw Error('boss opening');
          }
          if(wave===40){
            m.pathIndex=6;m.health=m.maxHealth*.4;frontier.advanceBoss(m,1);frontier.advanceBoss(m,1);
            if(m.pathIndex!==3)throw Error('boss warp');
          }
          frontier.relic(m);frontier.relic(m);
        }
        if(Object.keys(g.rogue.relics).length!==3)throw Error('relic duplication');
        changeGameState('menu');
        window.prior=slotNumbers.map(n=>localStorage.getItem(slotKey(n)));
      });
      await press('#select-map');await press('#open-workshop');await press('[data-tab=training]');
      await page.selectOption('#sim-mob','drone');
      await press('#sim-play');
      await page.evaluate(()=>{
        const g=gameData;
        if(!g.isPaused||g.money!==200000||g.currentWave!==50||g.monsters[0].type!=='drone'||!frontier.practice)throw Error('practice');
        saveSession();clearSession();changeGameState('menu');
        if(frontier.practice||prior.some((v,i)=>v!==localStorage.getItem(slotKey(i+1))))throw Error('practice overwrote saves');
      });
      await press('#select-map');await press('#open-workshop');await press('[data-tab=daily]');await press('#daily-play');
      await press('[data-slot="3"] [data-action=write]');
      await page.evaluate(()=>{
        const g=gameData;
        if(!mapConfigs[g.selectedMap].day||g.waveSettings.endlessMode||g.rogue||g.difficulty!=='normal')throw Error('daily');
        const signature=()=>[...normalQueues].map(b=>b.groups.map(s=>s.queue.map(m=>[m.type,m.bomberTimer])));
        const first=JSON.stringify(signature());startGame('normal');
        if(first!==JSON.stringify(signature()))throw Error('day seed');
        for(const t of g.towerTypes){
          const tower={...t,type:t.id,level:40,health:1000,maxHealth:2000};
          frontier.panel(tower);
          if(document.querySelectorAll('[data-evolve]').length<2)throw Error(t.id+' branch');
          tower.branch=document.querySelector('[data-evolve]').dataset.evolve;
          frontier.panel(tower);
          if(document.querySelectorAll('[data-evolve]').length<2)throw Error(t.id+' mastery');
        }
      });
      assert.deepEqual(errors,[]);await page.close();
      console.log(file,'editor, evolution, stats, budget, '+(file.startsWith('index')?'transfer':'local saves only')+', bosses, relics, sandbox, daily OK');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
