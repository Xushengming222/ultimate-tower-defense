// 仅展示存档列表时不应还原三场完整战斗，加载时则必须保留对象共享关系。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const file of ['launch','phone']){
      const mobile=file.includes('phone');
      const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:360,height:740}:{width:1280,height:720}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
      await page.goto(pathToFileURL('dist/'+file+'.html').href);
      const result=await page.evaluate(async()=>{
        const g=gameData,check=(ok,msg)=>{if(!ok)throw Error(msg)};
        startGame('normal');resetWaveQueues();
        const seed=g.monsters[0],oldDecode=decodeSession;let calls=0;
        decodeSession=text=>{calls++;return oldDecode(text)};
        const make=n=>Array.from({length:n},(_,i)=>({...seed,id:'m-'+i,progress:i/n,position:{...seed.position}}));
        g.monsters=make(250);g.money=1024;g.coreHealth=78.123456;
        check(saveSession(true,1),'compact');
        const first=localStorage.getItem(slotKey(1));
        check(first.startsWith('{"preview"'),'plain overview');
        const legacy=JSON.parse(first);delete legacy.preview;
        localStorage.setItem(slotKey(2),JSON.stringify(legacy));
        check(readSlotSummary(localStorage.getItem(slotKey(2))).gold===1024&&calls===1,'missing overview');
        legacy.preview=[-1,'bad'];
        check(readSlotSummary(JSON.stringify(legacy)).hp===g.coreHealth&&calls===2,'broken overview');
        g.money=2048;check(saveSession(true,2),'second');
        g.monsters=make(10000);g.money=4096;
        check(saveSession(true,3),'large');
        check(localStorage.getItem(slotKey(3)).startsWith('~1'),'packed');
        calls=0;slots.clear();scanSlots();
        check(calls===0&&slotNumbers.every(n=>slots.get(n).gold===512*2**n),'scan unpacked a full battle');
        openSlots('load');
        const list=document.querySelector('.slot-list');
        check(list.innerText.includes('78.1')&&!list.innerText.includes('78.123456'),'health display');
        document.getElementById('slot-dialog').close();
        g.monsters=[];resumeSession(3);
        check(g.monsters.length===10000&&g.isPaused&&g.money===4096&&calls===1,'full restore');
        check(g.monsters[0].route===g.monsters[9999].route,'lost shared route');
        g.isPaused=false;g.money=4321;lastSaved=-20000;autoSaveSession();
        check(!!pendingAutoSave,'worker submission');
        while(pendingAutoSave)await new Promise(r=>setTimeout(r,5));
        calls=0;scanSlots();
        check(calls===0&&slots.get(3).gold===4321,'worker overview');
        const saved=oldDecode(localStorage.getItem(slotKey(3)));
        check(saved.state.money===4321&&saved.state.monsters.length===10000,'worker contents');
        return slotNumbers.map(n=>slots.get(n).gold);
      });
      assert.deepEqual(result,[1024,2048,4321]);assert.deepEqual(errors,[]);
      console.log(file,'legacy, indexed, packed, resume and worker OK');await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
