const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const [file,width,height] of [['index',1280,720],['indexphone',360,740],['indexphone',844,390]]){
      const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:file==='indexphone'});
      p.setDefaultTimeout(3000);
      await p.goto(pathToFileURL('dist/'+file+'.html').href);
      await p.evaluate(()=>changeGameState('admin'));
      assert.ok(await p.evaluate(()=>{const el=document.querySelector('#towers-content .admin-table-container');return el.scrollWidth<=el.clientWidth+1}));
      await p.fill('#admin-filter','穹顶');
      assert.equal(await p.locator('.admin-content.active tbody tr:visible').count(),1);
      const field=p.locator('.admin-content.active tr:visible input[data-property=price]');
      await field.fill('123');await field.blur();
      assert.equal(await p.evaluate(()=>gameData.towerTypes.find(t=>t.id==='bastion').price),123);
      for(const tab of await p.locator('.admin-tab').all()){
        await tab.tap();
        assert.ok(await p.locator('.admin-content.active tbody tr:visible').count());
        assert.ok(await p.evaluate(()=>{
          const box=document.querySelector('.admin-content.active .admin-table-container');
          return box.clientHeight>60 && document.querySelector('#save-admin-settings').getBoundingClientRect().bottom<=innerHeight+1 &&
            document.querySelector('#admin-screen').scrollWidth<=innerWidth+1;
        }));
      }
      await p.tap('#save-admin-settings');
      await p.tap('#back-from-admin');
      assert.ok(await p.isVisible('#menu-screen'));
      console.log(file,width,'admin OK');await p.close();
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
