const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH});try{
 for(const file of ['launch','phone','index','indexphone']){
  const mobile=file.includes('phone'),p=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>window.requestAnimationFrame=()=>0);await p.goto(pathToFileURL('dist/'+file+'.html').href);
  const r=await p.evaluate(()=>{
   startGame('normal');resetWaveQueues();const g=gameData,check=(v,m)=>{if(!v)throw Error(m)};
   g.money=1e6;const add=(type,x,y)=>{g.selectedTower=type;placeTower(x,y);return g.towers.at(-1)};
   const gun=add('energy',3,3),beacon=add('beacon',3,4),amp=add('amplifier',4,3),bastion=add('bastion',4,4),repair=add('repair',5,3);
   const free=[];for(let y=0;y<12;y++)for(let x=0;x<18;x++)if(!g.blockedCells.has(x+','+y)&&!g.towers.some(t=>t.position.x===x&&t.position.y===y))free.push([x,y]);
   const far=add('energy',...free.at(-1));
   check([gun,beacon,amp,bastion,repair,far].every(Boolean),'build support');
   gun.fireTimer=0;updateSupportAuras();check(gun.supportHasteMultiplier>1 && shotDamage(gun)>gun.damage,'auras');check(gun.supportDamageReduction>0,'guard aura');
   gun.isFrozen=true;gun.frozenTimer=.02;g.effectiveDeltaTime=.05;updateTowers();check(!gun.isFrozen,'range thaw');
   far.isFrozen=true;far.frozenTimer=3;updateTowers();check(far.isFrozen,'range limit');
   far.isFrozen=true;far.frozenTimer=.2;g.effectiveDeltaTime=.3;updateTowers();check(!far.isFrozen,'freeze expires');
   const plain={...gun,position:{x:3,y:3},health:1000,maxHealth:1000,guardTime:0,guardUsed:false,supportDamageReduction:0};
   const guarded={...plain,supportDamageReduction:.36};hitTower(plain,100);hitTower(guarded,100);check(guarded.health>plain.health && guarded.health===936,'guard reduction');
   g.monsters=[{type:'normal',health:100000,maxHealth:100000,position:{x:5,y:5}}];const m=g.monsters[0];for(let i=0;i<500;i++)damageMonster(m,100);check(m.health===50000,'concurrent damage');
   check(g.towerTypes.length===23 && new Set(Object.values(towerRoles)).size===23,'23 unique roles');
   for(const t of g.towerTypes)check(towerRoles[t.id] && g.skills.some(s=>s.id===t.id),'role '+t.id);
   const beam={...gun,type:'laser',damage:10,supportDamageMultiplier:1},other={...m,position:{x:6,y:6}};
   g.monsters.push(other);
   createLaserEffect(beam,m);
   check(m.health===49990 && m.healBlockedUntil===g.skillClock+1500 && other.health===50000,'laser suppression');
   createLaserEffect({...beam,type:'prism'},m);
   check(Math.abs(other.health-(50000-6*1.45))<1e-6,'marked prism chain');
   m.health=30000;
   handleProjectileHit({type:'normal',towerType:'titan',damage:100,position:m.position},m);
   check(m.health===29850,'titan finishing');
   const shield={...m,type:'shielder',shieldHealth:1000};
   damageMonster(shield,NaN);
   for(let i=0;i<10000;i++)damageMonster(shield,1);
   check(shield.health===20850 && shield.shieldHealth===0,'10k shield packets');
   g.currentWave=300;g.endlessMode.active=true;
   for(const [level,active,loss] of [[1,false,246],[1,true,192],[50,false,216],[50,true,150]]){
     bastion.level=level;bastion.skillActive=active;updateSupportAuras();
     gun.health=2000;hitTower(gun,240);check(Math.abs(2000-gun.health-loss)<1e-6,'siege '+loss);
   }
   bastion.skillActive=false;
   for(const id of ['beacon','amplifier','bastion'])g.skills.find(s=>s.id===id).auto=true;
   g.monsters=[];updateTowers();
   check(!beacon.skillActive&&!amp.skillActive&&!bastion.skillActive,'idle aura');
   g.monsters=[m];gun.fireTimer=gun.fireRate;updateTowers();
   check(beacon.skillActive && amp.skillActive && !bastion.skillActive,'attack auto aura');
   hitTower(gun,100);check(bastion.skillActive && gun.supportDamageReduction===.5,'defense auto');
   g.towers=[gun];gun.fireRate=.05;gun.fireTimer=0;g.effectiveDeltaTime=.4;g.projectiles=[];
   updateTowers();check(g.projectiles.length===8,'catch-up shots');
   if(!isMobileVersion){
     for(const type of ['beacon','amplifier','bastion']){
       const images=new Set();
       for(const skin of Object.keys(g.towerSkins.availableSkins))for(const level of [1,10,20,30,40,50]){
         const sprite=unitArt.icon('tower',type,level,skin).toDataURL();
         check(!images.has(sprite),'duplicate '+type+' '+level+' '+skin);
         images.add(sprite);
       }
     }
   }
   const guide=document.getElementById('new-player-guide');check(guide && guide.textContent.includes('放置建筑'),'guide');
   return {has:gameData.towerTypes.filter(t=>['beacon','amplifier','bastion'].includes(t.id)).length,health:shield.health,guide:!!guide};
  });
  assert.deepEqual(errors,[]);console.log(file,r);await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
