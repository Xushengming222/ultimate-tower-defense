// 对比游戏实际绘制的画面，检查主题、阶段和首领是否误用了同一张缓存图。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const page=await b.newPage({offline:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('dist/launch.html').href);
  const result=await page.evaluate(preview=>{
   const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d')};
   const skins=Object.values(gameData.towerSkins.availableSkins),levels=[1,10,20,30,40,50];
   const names=['蓄能炮','回旋炮'],heads=new Set(),ammo=new Set(),bosses=new Set(),t=make(144,144),z=make(250,250);
   const forms=Object.entries(atlas.forms);
   const panel=make(1832,1576),boss=make(1550,96+347*Math.ceil(forms.length/5));
   function rect(c,x,y,w,h,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,12);c.fill()}
   function label(c,text,x,y,size,color='#c1d5ea',align='center'){
     c.fillStyle=color;c.font='600 '+size+'px "Microsoft YaHei",sans-serif';c.textAlign=align;c.fillText(text,x,y);
   }
   for(const [c,title] of [[panel,'武器图鉴    /    主题与阶段'],[boss,`首领档案    /    ${forms.length} 种形态`]]){
    c.fillStyle='#081524';c.fillRect(0,0,c.canvas.width,c.canvas.height);label(c,title,38,52,30,'#eef6ff','left');label(c,'终极塔防',c.canvas.width-40,48,19,'#76dbc9','right');
   }
   for(const [i,type] of ['capacitor','glaive'].entries()){
    const origin=158+830*i;
    label(panel,names[i],origin+397,96,24,i?'#7ee1cd':'#f5c478');
    for(const [j,level] of levels.entries()){
     const x=origin+136*j+56;label(panel,'Lv.'+level,x+14,133,17);
     for(const [k,s] of skins.entries()){
      const y=204+k*114;
      if(!s.colors[type])throw Error('missing palette '+s.id+' '+type);
      if(!i&&!j){rect(panel,22,y-52,1788,105,k%2?'#122439':'#102137');label(panel,s.name,88,y+8,19)}
      t.clearRect(0,0,144,144);unitArt.drawTower(t,type,72,72,112,-.36,0,level,s.id);heads.add(t.canvas.toDataURL());
      const a=ammoSprite(type,s.colors[type],s.id,{level}).body;ammo.add(a.toDataURL());
      panel.drawImage(t.canvas,x-55,y-54,108,108);panel.drawImage(a,x+34,y-19,48,40);
     }
    }
   }
   const descriptions=['装甲轮换','半血回溯','产卵孵化','正面减伤','锁定压制','过热易伤','吞噬护盾','模块与拦截机','分离与狂暴','蓄热冲锋','折射屏障与干扰'];
   if(forms.length!==descriptions.length)throw Error('missing boss captions');
   for(const [i,[form,[color]]] of forms.entries()){
    const x=175+(i%5)*300,y=205+Math.floor(i/5)*347;rect(boss,x-142,y-119,284,331,'#11243a');
    function draw(twinSide){z.clearRect(0,0,250,250);unitArt.stamp(z,'enemy','boss',125,125,202,0,'default',{form,twinSide});bosses.add(z.canvas.toDataURL())}
    draw(false);if(form==='深渊双子'){boss.drawImage(z.canvas,x-142,y-96,186,186);draw(true);boss.drawImage(z.canvas,x-40,y-63,178,178)}else boss.drawImage(z.canvas,x-124,y-118);
    label(boss,form,x,y+145,26,color);label(boss,descriptions[i],x,y+182,18);
   }
   return {counts:[skins.length,heads.size,ammo.size,bosses.size],images:preview?[panel.canvas.toDataURL(),boss.canvas.toDataURL()]:[]};
  },!!process.env.PREVIEW);
  // 11 种首领，深渊双子另有第二套外观。
  console.log(result.counts);assert.deepEqual(result.counts,[12,144,144,12]);
  result.images.forEach((data,i)=>fs.writeFileSync('../终极塔防-'+['蓄能与回旋','首领形态'][i]+'.png',Buffer.from(data.split(',')[1],'base64')));
  await page.click('#home-workshop');await page.click('[data-tab=models]');
  for(const type of ['capacitor','glaive']){
   await page.selectOption('#model-type',type);await page.click('#model-fire');
   const shot=()=>page.evaluate(()=>document.querySelector('.model-deck canvas').toDataURL());
   const a=await shot();await page.waitForTimeout(850);assert.notEqual((await shot())===a,true);await page.click('#model-fire');
  }
  await page.evaluate(()=>atlas.foePreview('boss','深渊双子'));await page.selectOption('.unit-demo select','机械母舰');
  assert.match(await page.innerText('.unit-demo p'),/拦截/);await page.click('.unit-demo button');assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
