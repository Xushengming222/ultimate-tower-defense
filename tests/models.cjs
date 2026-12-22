// 使用实际战斗绘制器，按「分支 / 两个专精」对照，并检查小尺寸下的可辨识度。
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1480,height:1160}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    await page.goto(pathToFileURL('dist/launch.html').href);
    const metrics=await page.evaluate(skin=>{
      const canvas=document.createElement('canvas');
      canvas.width=1480;canvas.height=1160;
      document.body.replaceChildren(canvas);canvas.style='display:block;position:fixed;inset:0;width:1480px;height:1160px';
      const c=canvas.getContext('2d');
      c.fillStyle='#071321';c.fillRect(0,0,1480,1160);
      c.fillStyle='#91ddce';c.font='bold 26px system-ui';c.fillText('终极塔防   /   进化装配',36,49);
      c.font='17px system-ui';c.fillStyle='#a9bdce';c.fillText('每组从左至右为 30 级分支和两种 50 级专精',407,47);
      const types=['rocket','sniper','laser','storm','beacon','repair','amplifier'];
      types.forEach((type,row)=>{
        const y=148+row*154,paths=frontier.paths({type});
        c.fillStyle=row%2?'#0d2032':'#102437';c.beginPath();c.roundRect(22,y-74,1436,149,14);c.fill();
        c.fillStyle='#e1edf7';c.font='bold 20px system-ui';c.fillText(gameData.towerTypes.find(t=>t.id===type).name,42,y-8);
        c.fillStyle='#8fb6cd';c.font='15px system-ui';c.fillText(gameData.towerSkins.availableSkins[skin].name,42,y+20);
        paths.forEach((branch,i)=>{
          const x=230+432*i;
          c.fillStyle='#2d465d';c.fillRect(x-72,y-53,1,105);
          [null,...frontier.paths({type,branch})].forEach((mastery,j)=>{
            const center=x+142*j;
            unitArt.drawTower(c,type,center,y-14,89,-.36,0,mastery?50:30,skin,{branch,mastery});
            c.fillStyle=j?'#bed0df':'#f0c682';c.font='16px system-ui';c.textAlign='center';
            c.fillText(frontier.branchInfo(type,mastery||branch)[0].split(' · ').at(-1),center,y+59,130);c.textAlign='left';
          });
        });
      });
      const sample=document.createElement('canvas');sample.width=sample.height=40;
      const ctx=sample.getContext('2d',{willReadFrequently:true});
      function stamp(type,skin,branch,mastery){
        ctx.fillStyle='#091626';ctx.fillRect(0,0,40,40);
        unitArt.drawTower(ctx,type,20,20,32,-.42,0,50,skin,{branch,mastery});
        return ctx.getImageData(0,0,40,40).data;
      }
      let min=Infinity,pair,total=0;
      for(const skin of Object.keys(gameData.towerSkins.availableSkins)){
        for(const {id:type} of gameData.towerTypes){
          const records=[];
          for(const branch of frontier.paths({type})){
            for(const mastery of frontier.paths({type,branch})){
              const pixels=stamp(type,skin,branch,mastery);
              for(const r of records){
                let count=0;
                for(let i=0;i<pixels.length;i+=4){
                  if(Math.abs(pixels[i]-r.pixels[i])+Math.abs(pixels[i+1]-r.pixels[i+1])+Math.abs(pixels[i+2]-r.pixels[i+2])>85)count++;
                }
                if(count<min){min=count;pair=[skin,type,r.branch,r.mastery,branch,mastery]}
              }
              records.push({branch,mastery,pixels});total++;
            }
          }
        }
      }
      const labels=[];
      for(const {id:type} of gameData.towerTypes){
        for(const branch of frontier.paths({type}))labels.push(frontier.branchInfo(type,branch)[0]);
        const branch=frontier.paths({type})[0];
        for(const mastery of frontier.paths({type,branch}))labels.push(frontier.branchInfo(type,mastery)[0]);
      }
      return {total,min,pair,labels:labels.length,unique:new Set(labels).size};
    },process.env.SKIN||'default');
    if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW});
    console.log(metrics);assert.equal(metrics.total,1632);assert.equal(metrics.labels,metrics.unique,'branch names should be specific to each tower and effect');assert.deepEqual(errors,[]);
    assert.ok(metrics.min>=45,'low contrast between evolution choices');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
