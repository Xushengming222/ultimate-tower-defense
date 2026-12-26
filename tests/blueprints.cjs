const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 let shared;
 try{
  for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
   const mobile=file.includes('phone');
   const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(5000);
   await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
   const press=s=>mobile?page.tap(s):page.click(s);
   const shot=async n=>{if(process.env.PREVIEW)await page.screenshot({path:'../.tmp/'+file+'-'+n+'.png'})};
   await page.goto(pathToFileURL('dist/'+file+'.html').href);
   await page.evaluate(()=>{
     startGame('normal');pauseBtn.click();const g=gameData;g.money=50000;
     for(const [i,type] of ['energy','rocket','rapid','pierce','anti-air','repair','beacon','shockwave','laser','ice'].entries()){
       g.selectedTower=type;placeTower(i%5+1,3+Math.floor(i/5));
     }
     if(g.towers.length!==10)throw Error('tiles');
     g.towers[0].squadMask=3;g.towers[1].squadMask=4;
     upgradeBy(g.towers[0],49);g.towers[0].targetMode='core';g.towers[1].targetMode='air';g.towers[8].targetMode='boss';g.towers[0].branch='cadence';g.towers[0].mastery='opening';
     clearBuildChoice();renderGame();
   });
   await press('#pause-fold');await shot('folded');
   assert.ok(await page.isHidden('#op-plans'));assert.ok(await page.evaluate(()=>gameData.isPaused));
   for(const [width,height] of mobile?[[740,360],[390,844]]:[[1024,700],[1366,768]]){
     await page.setViewportSize({width,height});
     assert.ok(await page.evaluate(()=>{
       const btn=document.getElementById('pause-fold'),r=btn.getBoundingClientRect(),map=gameCanvas.getBoundingClientRect();
       return (r.right<=map.left||r.bottom<=map.top)&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===btn;
     }),'folded control clear of map');
   }
   await press('#pause-fold');await press('#op-plans');await press('#bp-store');await press('#bp-save');
   assert.match(await page.innerText('#bp-name'),/10 座/);
   await press('#bp-tabs button:nth-child(2)');await press('#bp-store');await press('#bp-save');
   const download=page.waitForEvent('download');await press('#bp-export');
   const chunks=[];
   for await(const chunk of await (await download).createReadStream())chunks.push(chunk);
   const exported=JSON.parse(Buffer.concat(chunks).toString());
   if(!mobile)shared=exported;
   assert.deepEqual(exported,shared);
   const upload=async plan=>{
     const pick=page.waitForEvent('filechooser');await press('#bp-import');
     await (await pick).setFiles({name:'layout.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(plan))});
   };
   await press('#bp-tabs button:last-child');
   await upload({...shared,towers:[{...shared.towers[0],squadMask:8}]});
   await page.waitForFunction(()=>document.getElementById('bp-note').textContent.includes('无效'),null,{polling:25});
   assert.ok(await page.isDisabled('#bp-export'));
   await upload({...shared,towers:[shared.towers[0],shared.towers[0]]});
   await page.waitForFunction(()=>document.getElementById('bp-note').textContent.includes('无效'),null,{polling:25});
   assert.ok(await page.isDisabled('#bp-export'));
   await upload(shared);await press('#game-confirm-dialog [data-confirm-accept]');
   await page.waitForFunction(()=>document.getElementById('bp-name').textContent.includes('10 座'),null,{polling:25});
   assert.equal(await page.evaluate(()=>gameData.towers.length),10);
   await page.reload();
   const gold=await page.evaluate(()=>{
     startGame('normal');pauseBtn.click();const g=gameData;g.money=9000;
     g.selectedTower='sniper';placeTower(3,3);clearBuildChoice();
     g.vouchers=[{type:'rocket',level:30}];g.gifts=[{x:4,y:3,type:'rapid',level:2}];
     return g.towerTypes.find(t=>t.id==='energy').price;
   });
   await press('#op-plans');await page.fill('#bp-budget','0');
   assert.ok(await page.isDisabled('#bp-apply'));
   await press('#bp-vouchers');assert.match(await page.innerText('#bp-apply'),/部署 1 座/);
   await page.fill('#bp-budget',String(gold));
   const tile=async(x,y)=>{
     await page.locator('.bp-grid canvas').scrollIntoViewIfNeeded();
     const rect=await page.locator('.bp-grid canvas').boundingBox();
     const px=rect.x+(x+.5)*rect.width/18,py=rect.y+(y+.5)*rect.height/12;
     if(mobile)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
   };
   await tile(1,3);assert.match(await page.innerText('#bp-summary'),/已排除 1/);
   await press('#bp-reset');assert.match(await page.innerText('#bp-apply'),/部署 2 座/);
   await shot('blueprints');
   await press('#bp-apply');
   assert.ok(await page.isDisabled('#bp-apply'));
   await press('#bp-undo');
   assert.ok(await page.evaluate(()=>{
     const g=gameData;
     return g.towers.length===1&&g.vouchers.length===1&&g.vouchers[0].level===30&&g.gameStats.towersBuilt===1&&
       g.money===9000-g.towers[0].price&&!g.blockedCells.has('1,3')&&!g.blockedCells.has('2,3');
   }));
   assert.equal(await page.inputValue('#bp-budget'),String(gold));
   await press('#bp-apply');
   await page.evaluate(()=>{
     const g=gameData,[existing,paid,free]=g.towers;
     if(existing.squadMask||paid.squadMask!==3||free.squadMask!==4)throw Error('squad transfer');
     if(g.towers.length!==3||existing.type!=='sniper'||paid.targetMode!=='core'||paid.branch||paid.level!==1||free.level!==30||free.targetMode!=='air'||free.invested!==0||g.vouchers.length||!g.gifts.length)throw Error('layout');
     if(g.money!==9000-existing.price-paid.price||g.gameStats.moneySpent!==existing.price+paid.price)throw Error('budget');
   });
   await page.fill('#bp-budget','50000');await press('#bp-apply');
   await page.evaluate(()=>{
     const g=gameData;
     if(g.towers.length!==9||new Set(g.towers.map(t=>t.id)).size!==9||g.gameStats.towersBuilt!==9||g.money!==9000-g.gameStats.moneySpent)throw Error('duplicate or charge');
     document.getElementById('field-ops').close();changeGameState('menu');resumeSession(1);
     if(g.towers.length!==9||g.towers[2].level!==30||g.towers[1].targetMode!=='core'||g.towers[2].targetMode!=='air'||!g.towers.some(t=>t.type==='laser'&&t.targetMode==='boss'))throw Error('reload');
     changeGameState('menu');g.selectedMap='dual';startGame('normal');pauseBtn.click();
   });
   await press('#op-plans');
   assert.ok(await page.isDisabled('#bp-apply'));assert.match(await page.innerText('#bp-summary'),/地图路线不同/);
   await upload(shared);await page.waitForFunction(()=>document.getElementById('bp-note').textContent.includes('不匹配'),null,{polling:25});
   await press('#bp-delete');await press('#game-confirm-dialog [data-confirm-cancel]');assert.match(await page.innerText('#bp-name'),/10 座/);
   await press('#bp-delete');await press('#game-confirm-dialog [data-confirm-accept]');assert.match(await page.innerText('#bp-name'),/空白/);
   await press('#bp-tabs button:nth-child(2)');assert.match(await page.innerText('#bp-name'),/10 座/);
   assert.deepEqual(errors,[]);console.log(file,'blueprints, occupied cells, budget, vouchers, restore, map checks OK');await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
