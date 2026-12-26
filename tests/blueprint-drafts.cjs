// 同一局切换蓝图、关闭面板都保留草稿。保存才改变本地蓝图，新一局不带入未保存内容。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone'].filter(f=>fs.existsSync(f+'.html'))){
      const mobile=file.includes('phone'),errors=[];
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
      page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4500);
      const press=s=>mobile?page.tap(s):page.click(s);
      const select=i=>press('#bp-tabs button:nth-child('+i+')');
      const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(sessionKey+'.blueprints.v1')||'[]'));
      const tile=async(x,y)=>{
        const canvas=page.locator('.bp-grid canvas');await canvas.scrollIntoViewIfNeeded();
        const r=await canvas.boundingBox(),px=r.x+(x+.5)*r.width/18,py=r.y+(y+.5)*r.height/12;
        if(mobile)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
      };
      const run=async()=>page.evaluate(()=>{
        document.getElementById('field-ops')?.close();startGame('normal');pauseBtn.click();
        gameData.money=100000;fieldOps.open('plans');
      });
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      await run();
      await page.selectOption('#bp-type','rocket');await page.fill('#bp-level','30');await tile(2,3);
      assert.ok(await page.isChecked('#bp-growth'));
      assert.match(await page.innerText('#bp-detail'),/火箭炮 Lv\.30/);
      assert.match(await page.innerText('#bp-name'),/未保存/);
      assert.ok(await page.isDisabled('#bp-apply')&&await page.isDisabled('#bp-export'));
      if(process.env.SHOTS_DIR)await page.screenshot({path:process.env.SHOTS_DIR+'/'+file+'-draft.png'});
      await select(2);await page.selectOption('#bp-type','repair');await page.fill('#bp-level','12');await tile(1,3);
      await select(1);
      assert.equal(await page.inputValue('#bp-level'),'30');assert.equal(await page.inputValue('#bp-type'),'rocket');
      await page.evaluate(()=>{fieldOps.open('stats');fieldOps.open('plans')});
      assert.match(await page.innerText('#bp-detail'),/火箭炮 Lv\.30/);
      assert.deepEqual(await saved(),[]);
      await press('#bp-save');
      const s=await saved();assert.equal(s[0].towers[0].level,30);assert.equal(s[0].towers.length,1);
      assert.equal(s.length,1);assert.equal(await page.evaluate(()=>gameData.money),100000);
      await tile(4,3);await press('#bp-save');await press('#game-confirm-dialog [data-confirm-cancel]');
      assert.deepEqual(await saved(),s);assert.match(await page.innerText('#bp-name'),/2 座/);
      await press('#bp-discard');await press('#game-confirm-dialog [data-confirm-accept]');
      assert.match(await page.innerText('#bp-name'),/1 座/);assert.ok(await page.isChecked('#bp-growth'));
      await select(2);assert.match(await page.innerText('#bp-detail'),/修理塔 Lv\.12/);
      await run();assert.match(await page.innerText('#bp-name'),/空白蓝图/);assert.ok(await page.isDisabled('#bp-save'));
      await select(1);
      assert.ok(await page.isChecked('#bp-growth'));await press('#bp-apply');
      assert.deepEqual(await page.evaluate(()=>gameData.towers.map(t=>[t.type,t.level])),[['rocket',30]]);
      await press('#bp-undo');assert.deepEqual(await page.evaluate(()=>[gameData.money,gameData.towers.length]),[100000,0]);
      await press('#bp-growth');assert.match(await page.innerText('#bp-save'),/仅 1 级/);
      await press('#bp-save');await press('#game-confirm-dialog [data-confirm-accept]');
      assert.equal((await saved())[0].towers[0].level,1);
      for(const [width,height] of mobile?[[320,568],[568,320],[390,844],[844,390]]:[[1024,600],[1366,768]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(60);
        const issues=await page.evaluate(()=>['#field-ops main','.bp-editor','.bp-preplace','.bp-deploy','.bp-grid .op-controls','#bp-tabs'].filter(s=>{
          const el=document.querySelector(s);
          return el.scrollWidth>el.clientWidth+1;
        }));
        assert.deepEqual(issues,[],file+' '+width+' width');
      }
      await page.close();assert.deepEqual(errors,[]);
      console.log(file,'draft recovery, growth, overwrite, undo, new-battle isolation and responsive layout OK');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
