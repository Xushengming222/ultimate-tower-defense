const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{for(const file of ['phone','indexphone'].filter(f=>fs.existsSync(f+'.html'))){
  const page=await b.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(3500);
  await page.goto(pathToFileURL('dist/'+file+'.html').href);
  const start=()=>page.evaluate(()=>{startGame('normal');resetWaveQueues();gameData.isWaveActive=true;gameData.totalMonstersInWave=999;gameData.money=5000;waveNotification.classList.remove('show');resizeCanvas()});
  await start();await page.tap('#quick-edit');await page.tap('.quick-editor [data-id=glaive]');await page.tap('.quick-editor [data-id=capacitor]');await page.tap('.quick-editor header button');
  await page.waitForSelector('.quick-editor',{state:'detached'});await page.reload();await start();
  assert.deepEqual(await page.evaluate(()=>quickTypes.slice(0,2)),['glaive','capacitor']);
  await page.tap('#quick-build [data-type=glaive]');const client=await page.context().newCDPSession(page);
  const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const r=await page.locator('#game-canvas').boundingBox(),mid=r.y+r.height/2;
  const pair=d=>[-1,1].map((s,i)=>({id:i,x:195+s*d,y:mid}));
  await touch('touchStart',pair(39));await touch('touchMove',pair(78));await touch('touchEnd',[]);
  assert.deepEqual(await page.evaluate(()=>[mobileView.scale,gameData.towers.length]),[2,0]);
  const target=await page.evaluate(()=>{const g=gameData,r=gameCanvas.getBoundingClientRect();for(let y=4;y<9;y++)for(let x=6;x<12;x++)if(isPathValid(x,y))return {x,y,cx:r.left+(g.gridOffset.x+(x+.5)*g.cellSize)*mobileView.scale,cy:r.top+(g.gridOffset.y+(y+.5)*g.cellSize)*mobileView.scale}});
  await page.touchscreen.tap(target.cx,target.cy);assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>[t.type,t.position.x,t.position.y])),[['glaive',target.x,target.y]]);
  await page.tap('#map-fit');assert.equal(await page.evaluate(()=>mobileView.scale),1);assert.deepEqual(errors,[]);await page.close();console.log(file,'favorites, pinch zoom, placement and reset OK');
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
