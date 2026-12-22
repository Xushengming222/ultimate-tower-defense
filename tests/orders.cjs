const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const name of ['launch','phone','index','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
   const mobile=name.includes('phone'),errors=[];
   const page=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:375,height:740}:{width:1366,height:800}});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(4000);
   await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await page.goto(require('node:url').pathToFileURL('dist/'+name+'.html').href);
   const press=s=>mobile?page.tap(s):page.click(s);
   await page.evaluate(()=>{
    startGame('normal');resetWaveQueues();const g=gameData;g.money=10000;g.isPaused=true;
    const ok=(v,k)=>{if(!v)throw Error(k)};
    const slots=[];for(let y=0;y<12;y++)for(let x=0;x<18;x++)if(isPathValid(x,y))slots.push([x,y]);
    for(let i=0;i<2;i++){g.selectedTower='energy';placeTower(...slots[i])}
    const [a,b]=g.towers;b.squadMask=2;const cash=g.money;
    ok(!orders.move(a,...slots[1])&&g.money===cash,'occupied');
    ok(orders.move(a,...slots[2])&&isPathValid(...slots[0])&&!isPathValid(...slots[2]),'move');
    orders.schedule(new Set([a,b]),3,g.money,2);orders.tick();ok(a.level===1&&b.level===1,'reserve');
    g.skillClock+=3100;g.money+=towerUpgradeCost(b);orders.tick();ok(b.level===2&&a.level===1,'priority');
    const m={health:100,type:'healer',speed:3,position:{...a.position},pathIndex:0};
    const n={...m,type:'heavy',speed:5,isElite:true};g.monsters=[m,n];
    for(const [mode,t] of [['eta',n],['fast',n],['medic',m],['elite',n],['unit-heavy',n]]){
      a.targetMode=mode;ok(findTarget(a,12)===t,mode);
    }
    syncAimPanel(a);ok(document.getElementById('aim-unit').value==='unit-heavy','select');
    fieldOps.open('orders');
    for(const o of document.querySelector('#ord-map').options){o.selected=true;o.parentNode.onchange()}
   });
   await page.screenshot({path:'../.tmp/'+name+'-orders.png'});
   await press('#field-ops nav button:nth-child(3)');await press('#op-all');await press('.ord-queue summary');await press('#ord-go');
   assert.equal(await page.evaluate(()=>gameData.towers.every(t=>t.autoLevel===20)),true);
   assert.deepEqual(errors,[]);await page.close();console.log(name,'OK');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
