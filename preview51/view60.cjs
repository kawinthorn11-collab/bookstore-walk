const {chromium}=require('playwright'),{execFileSync}=require('child_process');
(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:1200,height:720},serviceWorkers:'block'});
 await p.addInitScript(()=>{localStorage.setItem('gfx','medium');Object.defineProperty(window,'RTCPeerConnection',{value:undefined})});
 const paths=execFileSync('git',['diff','--name-only','0f70a50','5ee8b70']).toString().trim().split(/\s+/).filter(f=>f.endsWith('.js')||f==='index.html');
 for(const old of [true,false]){
  const version=old?'before':'after';
  await p.unrouteAll();
  if(old)await p.route('http://127.0.0.1:8176/**',route=>{
   const path=new URL(route.request().url()).pathname.slice(1)||'index.html';
   if(paths.includes(path))return route.fulfill({body:execFileSync('git',['show','0f70a50:'+path]),contentType:path.endsWith('js')?'application/javascript':'text/html; charset=utf-8'});
   return route.continue();
  });
  await p.goto('http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:90000});
  await p.evaluate(()=>{window.d=__dbg;window.l=__life57;document.querySelector('#skyEntry57').click()});
  await p.waitForFunction(()=>d.camera.position.x>560);
  await p.evaluate(()=>{d.camera.position.set(735,1.6,3);d.face(.54,.09);l.update()});
  await p.waitForFunction(()=>d.canGo(735,-3,734.9,-3));
  await p.waitForTimeout(2600);
  console.log(version,await p.evaluate(()=>[l.sky.room(735,8),l.sky.goods.length]));
  await p.screenshot({path:__dirname+'/v60/'+version+'-walk.jpg',quality:89});
  await p.evaluate(async()=>{const a=d.annexes[0];d.camera.position.set(a.center,1.6,-32);await d.loadAnnex(a);const t=a.stands[0];d.camera.position.set(t.x+.52,1.52,-t.y+1.85);d.face(Math.PI/2,-.016)});
  await p.waitForFunction(()=>d.annexes[0].halls[0].userData.slots.find(s=>s.fo).it.photo.page.enabled.value===1);
  await p.waitForTimeout(1700);
  console.log(version,await p.evaluate(()=>{const a=d.annexes[0],all=a.halls.flatMap(m=>[m,...(m.userData.archive||[])]).flatMap(m=>m.userData.slots.map(s=>s.it.book.key));return [all.length,new Set(all).size]}));
  await p.screenshot({path:__dirname+'/v60/'+version+'-annex.jpg',quality:89});
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
