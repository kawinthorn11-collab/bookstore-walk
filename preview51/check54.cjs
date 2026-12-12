const {chromium,webkit,devices}=require('playwright'),fs=require('fs');
(async()=>{
 const mobile=process.argv[2]==='mobile';
 const b=mobile?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({...(mobile?devices['iPhone 13']:{}),viewport:mobile?{width:1072,height:600}:{width:1280,height:720},deviceScaleFactor:1});
 const errors=[];
 p.on('console',m=>{if(/shader error|VALIDATE_STATUS/i.test(m.text()))errors.push(m.text())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400&&/github.io|127.0.0.1/.test(r.url()))errors.push(r.url())});
 await p.addInitScript(mobile=>{Object.defineProperty(window,'RTCPeerConnection',{value:undefined});localStorage.setItem('gfx',mobile?'medium':'ultra')},mobile);
 await p.goto(process.argv[3]||'http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:100000});
 await p.evaluate(()=>{window.d=__dbg;d.addMoney(90000);document.querySelector('#promenade-entry').click();if(d.camera.position.x!==-6)throw Error('entry');d.camera.position.set(10,1.6,13);d.face(Math.PI/2)});
 await p.waitForFunction(()=>d.scene.children.filter(o=>o.userData.island).length===12,null,{timeout:60000});
 await p.evaluate(async()=>{window.T53=await import('three')});
 console.log(await p.evaluate(()=>{
  function line(x,y,u,v){
   let n=Math.ceil(Math.hypot(x-u,y-v)/.08);
   for(let i=0;i<=n;i++){const a=x+(u-x)*i/n,b=y+(v-y)*i/n;if(!d.canGo(a,b,a,b))throw Error('blocked '+[a,b])}
  }
  line(0,1,0,-5);line(-9,-5,29,-5);line(10,-5,10,-20);line(-9,-13,29,-13);
  const found=new Set();
  d.scene.updateMatrixWorld(true);
  for(const o of d.arcade53.shops){
   for(let i=0;i<8;i++){
    const j=i%4,sign=i<4?1:-1;
    d.camera.position.set(o.x+(j-1.5)*.98*sign,1.6,o.z+sign*2);
    d.face(sign>0?Math.PI/2:-Math.PI/2,Math.atan2(1.713-1.6,1.91));
    d.camera.updateMatrixWorld();
    const T=window.T53,ray=new T.Raycaster();ray.far=3.2;ray.setFromCamera({x:0,y:0},d.camera);
    const hit=d.arcade53.pick(ray);
    if(hit?.item!==o.products[i])throw Error('miss '+o.name+' '+i);
    found.add(hit.item.key);
    d.face(sign>0?Math.PI/2:-Math.PI/2,Math.atan2(1.16-1.6,1.64));
    d.camera.updateMatrixWorld();ray.setFromCamera({x:0,y:0},d.camera);
    if(d.arcade53.pick(ray)?.item!==o.products[i])throw Error('sample '+o.name+' '+i);
   }
   if(d.canGo(o.x,-o.z,o.x,-o.z)||o.products.length!==8)throw Error(o.name);
   for(const dy of [-1.5,1.5])line(o.x-1.65,-o.z+dy,o.x+1.65,-o.z+dy)
  }
  if(d.canGo(-9.22,-10.8,-9.22,-10.8))throw Error('planter');
  if(found.size!==96)throw Error('duplicate');
  if(d.canGo(-1,-41,-1,-40))throw Error('back wall');
  return d.arcade53.shops.map(a=>a.products.length)
 }));
 async function aim(x,z,a){
  await p.evaluate(({x,z,a})=>{d.camera.position.set(x,1.6,z);d.face(a,.06)}, {x,z,a});
  await p.waitForTimeout(1100);
  await p.evaluate(()=>{d.camera.updateMatrixWorld();if(!d.pickCourtProduct({x:0,y:0}))throw Error('miss')});
  const btn=p.locator('#court-shop-items button').first();await btn.waitFor({timeout:7000});
  console.log(await p.locator('#court-shop-items').innerText());
  await btn.click();
 }
 await aim(-6.21,6.65,-Math.PI/2);
 await p.waitForFunction(()=>document.querySelector('#court-shop-balance').innerText.includes('ซื้อแล้ว'),null,{timeout:6000});
 await p.evaluate(()=>document.querySelector('#court-shop').close());
 await aim(27.19,15.35,-Math.PI/2);
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('court.portion'))?.equipped,null,{timeout:6000});
 await p.waitForFunction(()=>d.state.ctx?.k==='court-eat');
 for(let i=4;i>=0;i--){
  await p.evaluate(()=>d.doCtx());
  await p.waitForFunction(n=>(JSON.parse(localStorage.getItem('court.portion'))?.bites||0)===n,i,{timeout:6000});
 }
 console.log('finished meal');
 await p.evaluate(()=>{d.camera.position.set(7.5,1.6,36.2);d.face(-Math.PI/2)});
 await p.waitForTimeout(900);
 if(await p.evaluate(()=>d.state.ctx?.k)!=='order')throw Error('food court');
 console.log('food court order OK');
 if(errors.length)throw Error(errors.join(',').slice(0,280));
 }finally{const t=setTimeout(()=>process.exit(process.exitCode||0),6000);await b.close();clearTimeout(t)}
})().catch(e=>{console.error(e);process.exitCode=1})
