const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
  // 本测试对 PNG 逐字节比较，固定光栅化后端，避免读回时切换 GPU/CPU 引起抗锯齿差异。
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-accelerated-2d-canvas','--disable-gpu']});
  try{
    for(const file of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      page.setDefaultTimeout(6000);
      const errors=[];
      page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const press=s=>mobile?page.tap(s):page.click(s);
      const shot=async name=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+name+'.png'})};
      const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#workshop,#workshop nav,#workshop main')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.tagName)),[]);
      await press('#encyclopedia');
      assert.equal(await page.locator('.tower-entry').count(),24);
      if(process.env.PREVIEW)await page.locator('#towers-encyclopedia').evaluate(el=>el.getAnimations().forEach(a=>a.finish()));
      await shot('tower-book');
      await press('.tower-entry[data-tower=repair]');
      assert.equal(await page.inputValue('#model-type'),'repair');
      assert.equal(await page.isVisible('#workshop nav'),false);
      assert.match(await page.innerText('#model-title'),/修理塔 · Lv.20$/);
      assert.match(await page.innerText('#model-skill'),/紧急修复/);
      const basic=await page.innerText('#model-stats');
      await press('[data-model=restore]');
      assert.notEqual(await page.innerText('#model-stats'),basic);
      await press('[data-model=restore_shell]');await press('[data-model=restore]');
      assert.equal(await page.getAttribute('[data-model=restore_shell]','aria-pressed'),'true');
      await press('[data-model=service]');
      assert.equal(await page.getAttribute('[data-model=service_cycle]','aria-pressed'),'true');
      await fit();await shot('tower-detail');
      await press('#workshop header button');await press('#back-from-encyclopedia');
      await press('#home-workshop');await press('[data-tab=models]');
      await shot('models');await fit();
      const view=async n=>press('#model-view button:nth-child('+n+')');
      const layout=()=>page.evaluate(()=>document.querySelector('.model-deck canvas').toDataURL());
      const single=await layout();await view(2);const branches=await layout();
      await fit();await shot('compare-branches');await view(3);const mastery=await layout();
      assert.equal(new Set([single,branches,mastery]).size,3);await fit();await shot('compare-mastery');
      await press('#model-level button:first-child');
      assert.equal(await page.getAttribute('#model-view button:first-child','aria-pressed'),'true');
      await view(3);assert.match(await page.innerText('#model-title'),/40$/);
      await press('#model-level button:last-child');await view(1);assert.ok(await layout()===single,'model changed after switching views');
      if(mobile){
        await page.setViewportSize({width:844,height:390});await fit();await shot('models-wide');
        await page.setViewportSize({width:390,height:844});
      }
      const variants=await page.evaluate(()=>{
        const skins=JSON.stringify(gameData.towerSkins);
        const $=s=>document.querySelector(s);
        const choose=(s,i)=>{$(s).selectedIndex=i;$(s).onchange()};
        const pics=new Set();
        const preview=()=>$('.model-deck canvas').toDataURL();
        const initial=preview();
        const levels=new Set();
        for(const b of document.querySelectorAll('#model-level button')){
          b.click();levels.add(preview());
          if(!$('#model-title').textContent.endsWith('Lv.'+b.textContent))throw Error('level display');
        }
        if(levels.size!==6||preview()!==initial)throw Error('level preview');
        choose('#model-skin',1);
        if(initial===preview())throw Error('skin preview');
        choose('#model-skin',0);
        let total=0;
        for(let i=0;i<$('#model-type').length;i++){
          choose('#model-type',i);
          const type=$('#model-type').value;
          for(const branch of frontier.paths({type})){
            $('[data-model="'+branch+'"]').click();
            if(!frontier.paths({type,branch}).includes($('#model-mastery [aria-pressed=true]')?.dataset.model))throw Error('invalid default mastery');
            for(const mastery of frontier.paths({type,branch})){
              $('[data-model="'+mastery+'"]').click();
              if(!$('#model-caption').textContent.includes(frontier.masteryById[mastery].name)||!/耐久/.test($('#model-stats').innerText)||/undefined|NaN/.test($('.catalog-layout').innerText))throw Error('invalid details '+mastery);
              const pic=preview();
              if(pics.has(pic))throw Error('duplicate '+[type,branch,mastery]);
              pics.add(pic);total++;
            }
          }
        }
        if(skins!==JSON.stringify(gameData.towerSkins))throw Error('preview changed inventory');
        return total;
      });
      assert.equal(variants,142);
      await page.selectOption('#model-type','rocket');
      await page.selectOption('#model-skin','mech');
      await press('[data-model=swarm_cluster]');
      assert.match(await page.innerText('#model-stats'),/× 3/);
      await shot('mech-cluster');
      await press('[data-model=ember]');await press('[data-model=ember_finish]');
      assert.doesNotMatch(await page.innerText('#model-stats'),/× 3/);
      await shot('mech-finish');
      await press('[data-tab=career]');await press('#career-tabs button:nth-child(3)');
      await fit();await shot('foes');
      assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('#career-list canvas')].slice(0,6).map(c=>c.toDataURL())).size),6);
      await press('[data-tab=lanes]');
      for(const zone of ['0','1','2']){
        await page.selectOption('#lane-zone',zone);
        for(const period of ['3','5','8']){
          await page.selectOption('#lane-period',period);
          const n=zone==='2'?3:2;
          assert.equal(await page.locator('#lane-set button').count(),n);
          await press('#lane-set button:last-child');
          assert.match(await page.locator('#lane-detail').innerText(),new RegExp('第 '+(n*Number(period)+1)+' 波切换至 A'));
        }
      }
      await fit();await shot('lanes');
      await page.selectOption('#lane-period','3');
      await press('#lane-play');await press('[data-difficulty=normal]');await press('#pause-btn');
      await page.evaluate(()=>{
        const g=gameData,map=mapConfigs[g.selectedMap],check=(ok,msg)=>{if(!ok)throw Error(msg)};
        check(map.rotation===3&&map.routes.length===3,'start zone');
        check(map.routes.flat().every(p=>g.blockedCells.has(p.x+','+p.y)),'unreserved road');
        const first=g.monsters[0],old=[...normalQueues][0];
        first.position={...first.route[2]};first.pathIndex=2;
        startWaveEarly();startWaveEarly();updateWaveStatus();
        check(nextWaveBtn.textContent.includes('B'),'switch notice');startWaveEarly();
        check(g.currentWave===4&&first.pathIndex===2&&first.route===map.routes[0]&&first.position.x===first.route[2].x,'old wave moved');
        check(g.monsters.at(-1).route===map.routes[1],'wrong lane');
        spawnBatch(old);
        check(g.monsters.at(-1).route===first.route,'queue rerouted');
        const air={type:'drone',isFlying:true,spawnWave:7,pathIndex:0,progress:0,health:1,maxHealth:1,...spawnPosition(7)};
        const goal=map.routes[2].at(-1);
        check(remainingDistance(air)===Math.hypot(goal.x-air.position.x,goal.y-air.position.y),'air core');
        check(remainingDistance(first)===first.route.length-3,'ground route');
        check(atlas.route(map,10)===first.route,'loop');
        g.money=100000;
        for(const [i,type] of ['rapid','rocket','energy','repair','laser'].entries()){
          g.selectedTower=type;placeTower(i,0);
        }
        clearBuildChoice();check(g.towers.length===5,'test towers');
        g.rogue={last:0,ranks:{}};g.shieldMonsters=[];
        for(const [wave,form] of [[80,'棱甲'],[100,'静默'],[120,'熔心'],[140,'虚空巨鲸'],[160,'机械母舰'],[180,'深渊双子'],[200,'熔岩泰坦'],[220,'铁壁']]){
          g.currentWave=wave;generateBoss();check(g.currentBoss.form===form,'boss rotation '+wave);
        }
        const [prism,jam,heat]=['棱甲','静默','熔心'].map(form=>g.monsters.find(m=>m.form===form));
        const t=g.towers[0];
        prism.route=map.routes[0];prism.pathIndex=2;prism.position={...prism.route[2]};
        const hit=(m,source,trueDamage=false)=>{
          const hp=m.health;damageMonster(m,100,trueDamage,'rapid',source);return hp-m.health;
        };
        check(hit(prism,g.towers[4])===60&&hit(prism,t)===130&&hit(prism,t,true)===100,'direction');
        damageMonster(heat,100,false,'rocket',t,false);check(!heat.heat,'burn counted as direct');
        for(let i=0;i<12;i++)check(hit(heat,t)===100,'heat buildup');
        check(hit(heat,t)===135,'overheat');frontier.advanceBoss(heat,3);check(hit(heat,t)===100,'hot expiry');
        jam.position={x:2,y:1};frontier.advanceBoss(jam,2);
        check(jam.marks?.length===3&&!jam.marks.includes(g.towers[3])&&frontier.rate(t)===1,'pulse targeting');
        renderGame();updateBossHealthBar();
        const id=fieldOps.log().runId;
        check(saveSession(),'save');
        fieldValidate({format:'td-save-1',edition:fieldEdition,data:localStorage.getItem(slotKey(1))});
        resumeSession(1);
        const resumed=g.monsters.find(m=>m.form==='静默');
        check(id&&fieldOps.log().runId===id&&mapConfigs[g.selectedMap].rotation===3&&g.monsters[0].route===mapConfigs[g.selectedMap].routes[0],'restore');
        check(resumed.marks.every(t=>g.towers.includes(t)),'lost target');
        frontier.advanceBoss(resumed,2);
        check(g.towers.filter(t=>frontier.rate(t)===.55).length===3,'jam count');
        g.skillClock+=3000;check(g.towers.every(t=>frontier.rate(t)===1),'jam expiry');
        g.currentWave=50;g.currentGameKills=1;updateAchievementKills(resumed,true);frontier.archive(true);
        g.currentWave=60;g.currentGameKills=3;frontier.archive(false);atlas.finish(false);
        const p=JSON.parse(localStorage.getItem(sessionKey+'.career.v1'));
        check(p.games===1&&p.best===60&&p.kills===3&&p.wins===1&&p.bosses===1&&p.forms['静默']===1&&p.towers.rapid.games===1&&p.maps[map.name].normal===60,'career');
        const guards=Array.from({length:60},(_,i)=>({type:'shield',position:{x:i?12:2,y:2},health:100}));
        g.shieldMonsters=guards;g.monsters=[...guards,...Array(400).fill(first)];
        combatGrid.begin();
        try{
          const pos={x:1,y:2};
          check(combatGrid.protectedAt(pos),'shield boundary');
          guards[0].position.x=7;combatGrid.moved(guards[0]);
          check(!combatGrid.protectedAt(pos),'displaced shield');
          guards[1].position.x=1;combatGrid.moved(guards[1]);
          check(combatGrid.protectedAt(pos),'incoming shield');
          guards[1].health=0;check(!combatGrid.protectedAt(pos),'defeated shield');
        }finally{combatGrid.end()}
        changeGameState('menu');
      });
      await press('#home-workshop');await press('[data-tab=career]');await shot('career');
      await press('#career-tabs button:nth-child(2)');await fit();
      await press('#career-tabs button:last-child');assert.match(await page.locator('#career-list').innerText(),/三相回路/);
      await press('[data-tab=training]');await page.selectOption('#sim-mob','boss');
      await page.selectOption('#sim-form','静默');await press('#sim-play');
      assert.equal(await page.evaluate(()=>{
        if(gameData.currentBoss?.form!=='静默'||!gameData.isPaused)throw Error('practice boss');
        atlas.finish(true);
        return JSON.parse(localStorage.getItem(sessionKey+'.career.v1')).games;
      }),1);
      assert.deepEqual(errors,[]);console.log(file,variants,'models, lanes, boss effects, career, save & sandbox OK');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
