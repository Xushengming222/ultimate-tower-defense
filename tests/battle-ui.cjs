// 通过真实按钮和触摸检查技能、升级和落点，包含暂停、赠塔和窄屏。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone'),errors=[];
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1.25,
        viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      const press=s=>mobile?page.tap(s):page.click(s);
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await page.evaluate(()=>{
        startGame('normal');pauseBtn.click();foldPause(true);resetWaveQueues();
        gameData.monsters=[];waveNotification.classList.remove('show');
        towerSelection.dataset.filter='support';refreshFilters(towerSelection);
        document.getElementById('session-notice').hidden=true;
      });
      if(mobile)await press('#mobile-skill-btn');
      const card='.skill-option[data-id=energy]';
      assert.equal(await page.getAttribute(card,'data-state'),'unbuilt');
      await page.evaluate(()=>{
        const options=[...document.querySelectorAll('.skill-option')];
        if(new Set(options.map(o=>getComputedStyle(o.querySelector('svg')).color)).size<15)throw Error('missing ability colors');
        for(const option of options){
          if(parseFloat(option.style.getPropertyValue('--ready'))!==0)throw Error('unbuilt cooldown');
          if(option.scrollWidth>option.clientWidth+1||option.querySelector('header').scrollWidth>option.querySelector('header').clientWidth+1)throw Error('clipped '+option.dataset.id);
        }
      });
      if(mobile)await press(card+' header');
      else await page.hover(card+' header');
      await page.waitForSelector('#ability-tip:not([hidden])');
      assert.match(await page.innerText('#ability-tip'),/30 → 26\.25 秒/);
      await press(card+' .skill-activate-button');
      assert.equal(await page.evaluate(()=>gameData.selectedTower),'energy');
      assert.equal(await page.getAttribute('#tower-selection','data-filter'),'all');
      if(mobile)assert.equal(await page.locator('.mobile-panel:not(.hidden)').count(),0);
      await page.evaluate(()=>{
        const g=gameData,t=g.towerTypes.find(t=>t.id==='energy'),cell={x:3,y:2};
        g.selectedCell=cell;g.vouchers=[{type:'energy',level:20}];
        g.operation.sites=[{id:'high',...cell}];updateVoucherLabels();
        const shop=id=>towerSelection.querySelector('.tower-option[data-id="'+id+'"]');
        if(!shop('energy').textContent.includes('伤害 '+levelStats(t,20).damage))throw Error('gift shop damage');
        for(const [id,note] of [['beacon','持续生效'],['amplifier','覆盖半径'],['bastion','同类取最高'],['repair','维修间隔'],['howitzer','装填间隔']]){
          if(!shop(id).textContent.includes(note))throw Error('shop stats '+id);
          if(['repair','howitzer'].includes(id)&&!shop(id).textContent.includes('全图'))throw Error('global shop range');
        }
        const radius=previewRange(t);
        const expected=levelStats(t,20).range+1;
        if(radius!==expected)throw Error('high terrain + voucher '+radius+' '+expected);
        const arc=ctx.arc,seen=[];
        try{
          ctx.arc=function(x,y,r,...args){seen.push(r);arc.call(this,x,y,r,...args)};
          renderTowerRangePreview();renderSelectedCell();
        }finally{ctx.arc=arc}
        if(seen.filter(r=>Math.abs(r-radius*g.cellSize)<1e-5).length!==1)throw Error('duplicate ring');
        placeTower(3,2);clearBuildChoice();if(isMobileVersion)syncMobileChoice();
        const a=g.towers[0];
        if(attackRange(a)!==expected||a.level!==20||g.vouchers.length)throw Error('placed preview mismatch');
        if(!shop('energy').textContent.includes('伤害 '+t.damage)||shop('energy').textContent.includes('免费'))throw Error('shop reset');
        g.money=0;updateGameInfo();updateSkillSelection();
        if(!document.querySelector('.skill-option[data-id=energy]').classList.contains('over-budget'))throw Error('upgrade budget');
      });
      if(mobile)await press('#mobile-skill-btn');
      assert.equal(await page.getAttribute(card,'data-state'),'ready');
      await press(card+' .skill-activate-button');
      assert.equal(await page.getAttribute(card,'data-state'),'active');
      await page.evaluate(()=>{
        const g=gameData,t=g.towers[0],card=document.querySelector('.skill-option[data-id=energy]');
        g.skillClock+=11000;clearTowerSkill(t);g.skillCooldowns.energy=19;updateSkillSelection();
        if(card.dataset.state!=='cooling'||!card.querySelector('.skill-activate-button').disabled)throw Error('cooling');
        t.isFrozen=true;updateSkillSelection();
        if(card.dataset.state!=='blocked')throw Error('frozen');
        t.isFrozen=false;g.money=1e6;updateGameInfo();
        if(card.classList.contains('over-budget'))throw Error('stale budget');
        g.endlessMode.event='towerCooldown';g.rogue={ranks:{overclock:2}};
        g.skillPoints=8;refreshEnergy();
        if(document.querySelector('#skill-sky').dataset.state!=='charging')throw Error('skill points');
      });
      if(mobile)await press('#mobile-skill-btn');
      await page.evaluate(()=>showTowerInfo(gameData.towers[0]));
      const dims=mobile?[[320,568],[568,320],[844,390],[390,844]]:[[720,500],[900,540],[1280,720]];
      for(const [width,height] of dims){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>{
          for(const el of document.querySelectorAll('.tower-info,.tower-info-body,.tower-info-header,.tower-info-buttons,.upgrade-comparison,#aim-panel,#tower-jump')){
            if(el.clientWidth&&el.scrollWidth>el.clientWidth+1)throw Error('overflow '+[innerWidth,el.id,el.className,el.scrollWidth,el.clientWidth]);
          }
          const footer=document.querySelector('.tower-info-buttons').getBoundingClientRect();
          const header=document.querySelector('.tower-info-header').getBoundingClientRect();
          if(footer.bottom>innerHeight+1||header.top<0||footer.top-header.bottom<80)throw Error('no usable area '+innerHeight);
        });
        if(await page.isVisible('#tower-jump')){
          for(const id of ['upgrade-preview','tower-growth','aim-panel','tower-profile']){
            await press('[data-jump="'+id+'"]');
            assert.ok(await page.evaluate(id=>{
              const box=document.querySelector('.tower-info-body').getBoundingClientRect();
              const target=document.getElementById(id).getBoundingClientRect();
              return target.top>=box.top-1&&target.top<=box.bottom-20;
            },id),'jump '+id+' at '+width);
          }
        }
      }
      const next=await page.evaluate(()=>{
        const g=gameData,t=g.towers[0],table=document.querySelector('.upgrade-comparison table');
        const expected=Number((t.fireRate/(1.2*1.12)).toFixed(3));
        if(Number(towerInfoFireRate.textContent)!==expected)throw Error('event/contract interval '+towerInfoFireRate.textContent+' vs '+expected);
        const original=JSON.stringify(t);showTowerInfo(t);
        if(JSON.stringify(t)!==original||table!==document.querySelector('.upgrade-comparison table'))throw Error('preview mutates');
        return [table.rows[1].cells[3].textContent,table.rows[2].cells[3].textContent,g.money-towerUpgradeCost(t,10)];
      });
      await press('#upgrade10-tower');
      assert.deepEqual(await page.evaluate(()=>[towerInfoDamage.textContent,towerInfoFireRate.textContent+' 秒',gameData.money]),next);
      await page.evaluate(()=>{
        const t=gameData.towers[0];upgradeBy(t,19);gameData.money=0;showTowerInfo(t);
        if(!document.querySelector('#upgrade10-tower').hidden||!document.querySelector('#upgrade-tower small').textContent.includes('差'))throw Error('level 49');
        gameData.money=1e7;showTowerInfo(t);
      });
      await press('#upgrade-tower');
      assert.equal(await page.isVisible('#upgrade-preview'),false);
      assert.ok(await page.isDisabled('#upgrade-tower'));
      await press('#close-tower-info');
      await page.evaluate(()=>{
        const g=gameData;
        for(const type of ['repair','beacon','howitzer']){
          const free=Array.from({length:216},(_,i)=>[i%18,Math.floor(i/18)]).find(([x,y])=>isPathValid(x,y));
          g.selectedTower=type;placeTower(...free);clearBuildChoice();const a=g.towers.at(-1);
          if(a.type!==type)throw Error('fixture '+type);
          if(type==='repair'){
            const damaged=g.towers[0];
            for(const [site,expected] of [[damaged,52],[a,40]]){
              g.operation.sites=[{...site.position,id:'supply'}];damaged.health=500;
              g.coreHealth=100;a.fireTimer=99;updateRepairs(.1);
              if(damaged.health!==500+expected)throw Error('supply healing '+damaged.health);
            }
          }
          showTowerInfo(a);
          if(type==='beacon'?!towerInfoFireRate.parentElement.hidden:towerInfoRange.textContent!=='全图')throw Error('support label '+type);
          if(!document.querySelector('[data-jump=aim-panel]').hidden)throw Error('invalid aim '+type);
          if(type!=='howitzer')closeTowerInfo();
        }
      });
      await press('#fire-howitzer');
      await page.evaluate(()=>{
        const g=gameData;handleHowitzerTargetSelection(0,0);handleHowitzerTargetSelection(17,11);
        const seen=[],arc=ctx.arc;
        try{
          ctx.arc=function(x,y,r,...args){seen.push(r);arc.call(this,x,y,r,...args)};
          renderSelectedCell();
        }finally{ctx.arc=arc}
        if(!seen.includes(nukeBlast.radius*g.cellSize)||g.projectiles.length)throw Error('nuke preview');
        const t=g.selectedHowitzer;t.guardUsed=true;hitTower(t,1e7);
        if(g.selectedHowitzer||g.isHowitzerTargeting||g.selectedTargetCell||g.projectiles.length)throw Error('stale launch');
      });
      assert.deepEqual(errors,[]);await page.close();
      console.log(file,'skill states, touch, placement, tower details, upgrades and targeting OK');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
