const {chromium,webkit,devices}=require('playwright');
(async()=>{
 const mobile=process.argv[2]==='mobile';
 const b=mobile?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({...(mobile?devices['iPhone 13']:{}),viewport:mobile?{width:1000,height:540}:{width:1280,height:720},deviceScaleFactor:1});
 require('fs').mkdirSync(__dirname+'/v61',{recursive:true});const errors=[];
 p.on('pageerror',e=>{console.log('page',e.message);errors.push(e.message)});
 p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS/i.test(m.text()))errors.push(m.text().slice(0,380))});
 p.on('response',r=>{if(r.status()>=400&&/github.io|127.0.0.1/.test(r.url()))errors.push(r.url())});
 await p.addInitScript(()=>{Object.defineProperty(window,'RTCPeerConnection',{value:undefined});localStorage.setItem('gfx','medium')});
 await p.goto(process.argv[3]||'http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:90000});
 await p.evaluate(()=>{window.d=__dbg;d.addMoney(500000);document.querySelector('#avenue55-entry').click()});
 await p.waitForFunction(()=>d.avenue.ready,null,{timeout:60000});
 console.log(await p.evaluate(async()=>{
  window.T=await import('three');
  window.aim=(x,y,h,a,tilt=0)=>{d.camera.position.set(x,h,-y);d.face(a,tilt);d.camera.updateMatrixWorld()};
  window.line=(x,y,u,v)=>{
    let n=Math.ceil(Math.hypot(x-u,y-v)/.14);
    for(let i=0;i<=n;i++){let a=x+(u-x)*i/n,b=y+(v-y)*i/n;if(!d.canGo(a,b,a,b))throw Error('wall '+[a,b])}
  };
  line(50,-1.7,57,-1.7);line(57,-1.7,57,-3);line(57,-3,559.6,-3);line(559.6,-3,57,-3);line(78,-3,78,6);line(78,6,78,-3);
  line(-34,36.35,-42,36.35);line(58,2.6,67,2.6);
  if(d.canGo(560,4,559,4))throw Error('side wall');
  const ids=new Set();
  for(const u of d.avenue.shops){
    line(u.x,-3,u.x,u.y+u.side*5);
    line(u.x,u.y+u.side*2.45,u.counter.x,u.y+u.side*2.45);
    if(d.canGo(u.counter.x,u.counter.y,0,0))throw Error('till');
    for(const id of u.indices||[])ids.add(id)
  }
  const plan=(await import('./stock60.js')).default;
  const all=d.avenue.shops.flatMap(u=>u.indices||[]);
  if(ids.size!==all.length||all.length!==plan.retail.avenue.flat().length) throw Error('catalog');
  const retail=d.prodMeshes.flatMap(m=>m.userData.list.map(o=>o.idx));
  if(new Set(retail).size!==retail.length)throw Error('duplicate lower floor');
  if(retail.filter(n=>n>=6000).length!==6)throw Error('blind boxes');
  const base=d.bookMeshes.flatMap(m=>m.userData.slots.map(s=>s.it.n));
  if(new Set(base).size!==base.length)throw Error('repeated primary');
  console.log('primary',base.length);
  window.keys=new Set();
  aim(72.5,-14,1.6,-Math.PI/2);return 'walk + doors + counters '+ids.size
 }));
 await p.waitForFunction(()=>d.avenue.shops[0].goods?.length);
 console.log(await p.evaluate(()=>{
   const u=d.avenue.shops[0];u.group.updateMatrixWorld(true);
   const {at:[x,y,a,z],idx}=u.goods[0].userData.list[0];
   aim(u.x-x-Math.sin(a)*1.6,u.y-y+Math.cos(a)*1.6,z,-Math.PI/2+a);
   const h=d.prodAimed();if(h?.o.idx!==idx)throw Error('no product '+[h?.o.idx,idx]);
   d.tapPick();d.buyProd();
   const key=d.cart[0].key;
   aim(u.counter.x,u.counter.y+1.7,1.6,-Math.PI/2);
   d.doCtx();d.payNow();d.closePay();if(!d.bag[key])throw Error('brand purchase');
   return 'paid '+key
 }));
 for(const [i,host] of [[26,'kinokuniya.co.th'],[37,'www.asiabooks.com']]){
   await p.evaluate(i=>{const u=d.avenue.shops[i];aim(u.x,20,1.6,Math.PI/2)},i);
   await p.waitForFunction(i=>d.avenue.shops[i].shelves?.length===4,i,{timeout:45000});
   console.log(await p.evaluate(i=>{
    const u=d.avenue.shops[i],m=u.shelves[0];
    d.doCtx();
    const dialog=document.querySelector('#annex-books');
    if(!dialog.open||!dialog.querySelector('#annex-results button'))throw Error('shelf search');
    dialog.close();
    d.scene.updateMatrixWorld(true);
    let s=m.userData.slots.slice(Math.floor(m.count*.72)).find(s=>!s.fo&&s.m.elements[13]>1.2&&s.it.i);
    if(!s||m.count<300)throw Error('missing refill');
    console.log('new spine',s.it.t);
    let q=new T.Vector3().setFromMatrixPosition(s.m).applyMatrix4(m.matrixWorld);
    aim(q.x,-q.z-1.35,q.y,Math.PI/2);d.tapPick();
    if(!d.held||d.held.it!==s.it)throw Error('book pick '+i);
    const url=document.querySelector('#info a').href;
    d.buyBook();if(d.cart[0]?.key!==s.it.book.key||d.cart[0]?.shop!==u.id)throw Error('checkout');
    aim(u.counter.x,u.counter.y-1.6,1.6,Math.PI/2);d.doCtx();d.payNow();d.closePay();
    if(!d.bag[s.it.book.key])throw Error('book payment');
    return url.slice(0,74)
   },i).then(url=>{if(new URL(url).hostname!==host)throw Error('store mismatch');return url}));
   await p.waitForFunction(()=>!d.held)
 }
 for(const i of [0]){
   await p.evaluate(async i=>{const a=d.annexes[i];aim(a.center,32,1.6,0);await d.loadAnnex(a)},i);
   await p.waitForTimeout(1200);
   if(i===0){
     await p.evaluate(()=>{
       const a=d.annexes[0],m=a.halls[0],s=m.userData.slots.find(s=>s.fo&&s.m.elements[13]>1.1&&Math.abs(s.m.elements[12]-a.stands[0].x)<3.45);
       const v=new T.Vector3().setFromMatrixPosition(s.m);aim(v.x,-v.z-1.33,v.y,Math.PI/2);
     });
     await p.waitForFunction(()=>d.annexes[0].halls[0].userData.slots.find(s=>s.fo).it.photo.page.enabled.value===1);
     await p.waitForTimeout(2300);
     await p.screenshot({path:__dirname+'/v61/'+process.argv[2]+'-books.jpg',quality:88});
   }
 }
 if(errors.length)throw Error(errors.slice(0,3).join(','));
 console.log('OK')
 }catch(e){console.error(e);process.exitCode=1}finally{const t=setTimeout(()=>process.exit(process.exitCode||0),6000);await b.close();clearTimeout(t)}
})().catch(e=>{console.error(e);process.exitCode=1})
