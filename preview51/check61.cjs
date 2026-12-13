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
 for(const i of [0,1]){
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
   console.log(await p.evaluate(i=>{
    const a=d.annexes[i];d.scene.updateMatrixWorld(true);
    let total=0,shots=0;
    for(const [n,m] of a.halls.entries()){
      const {x,y,turn}=a.stands[n],r=turn*Math.PI/2;
      for(const c of [m,...(m.userData.archive||[])]){
        if(c.count!==c.userData.slots.length)throw Error('count');
        for(const s of c.userData.slots){
          if(keys.has(s.it.book.key))throw Error('repeat '+s.it.t);keys.add(s.it.book.key);total++;if(!s.it.u.startsWith(i?'https://www.asiabooks.com/':'https://kinokuniya.co.th/'))throw Error('url')
        }
        for(const index of [0,Math.floor(c.count/2),c.count-1]){
          const s=c.userData.slots[index],q=new T.Vector3().setFromMatrixPosition(s.m).applyMatrix4(c.matrixWorld);
          const h=Math.max(q.y,.85);
          const ox=q.x+Math.sin(r)*1.13,oy=-q.z-Math.cos(r)*1.13;
          if(!d.canGo(ox,oy,ox,oy))throw Error('inaccessible '+[i,n,index,ox,oy]);
          aim(ox,oy,h,r+Math.PI/2,Math.atan2(q.y-h,1.13));
          const f=d.aimed();if(f?.mesh!==c||f.i!==index)throw Error('miss '+[i,n,index,c.name,f?.i,q.toArray()]);shots++
        }
      }
    }
    const L=a.rails[0];aim(L.x,L.y-1.32,1.6,Math.PI/2);d.doCtx();
    if(!d.state.ladder?.L.high)throw Error('no rail');
    return {total,shots}
   },i));
   if(mobile){
     const point=await p.evaluate(()=>{for(let x=85;x<400;x+=32)for(let y=390;y>200;y-=20)if(document.elementFromPoint(x,y)?.id==='gl')return {x,y}});
     await p.mouse.move(point.x,point.y);await p.mouse.down();await p.mouse.move(point.x,point.y-65);
     await p.waitForTimeout(2300);console.log(point,await p.evaluate(()=>[d.state.ladder?.h,d.camera.position.y]));
   }
   else await p.keyboard.down('w');
   await p.waitForFunction(()=>d.camera.position.y>8.69,null,{timeout:60000});
   if(mobile)await p.mouse.up();else await p.keyboard.up('w');
   console.log(await p.evaluate(i=>{
    const m=d.annexes[i].halls[0].userData.archive[1];
    d.camera.updateMatrixWorld(true);
    let h=d.aimed();
    for(const s of m.userData.slots.slice(-244)){
      if(h?.mesh===m)break;
      const v=new T.Vector3().setFromMatrixPosition(s.m).applyMatrix4(m.matrixWorld).project(d.camera);
      if(Math.abs(v.x)<.9&&Math.abs(v.y)<.7)h=d.aimed(v);
    }
    if(!h||h.mesh!==m)throw Error('high shelf '+JSON.stringify([d.camera.position,d.camera.rotation.toArray(),d.state.ladder?.offset,h?.mesh?.name,m.name,m.visible,m.boundingSphere.center, d.state.ladder?.h]));d.pickUp(h);
    if(d.held.it!==h.slot.it)throw Error('wrong archive title');
    window.nextBook=m.userData.slots[(h.i+1)%m.count].it;
    document.querySelector('#info [data-dir="1"]').click();
    return d.held.it.t
   },i));
   await p.waitForFunction(()=>d.held?.it===window.nextBook);
   console.log(await p.evaluate(()=>{
    const name=d.held.it.t;d.putBack();d.doCtx();if(d.state.ladder)throw Error('down');return name
   },i));
   await p.waitForFunction(()=>!d.held&&d.camera.position.y<1.85)
 }
 for(const level of [3,6]){
   await p.evaluate(async level=>{await d.travelTo(level);},level);
   for(const id of ['kino','ab']){
     await p.evaluate(({level,id})=>{
       const w=window.w=d.westRooms.wings.find(v=>v.level===level&&v.id===id);
       const {x,y}=w;
       if(level===3){
         line(x,7,x,18);line(x,18,x+3.33,18);line(x+3.33,18,x+3.33,22.33);
         line(x+3.33,22.33,x,22.33);line(x,22.33,x,y);line(x,y,x,22.33);
       }else{
         line(-100,y,x,y);line(x,y,-100,y)
       }
       aim(x,y,1.6+(level-3)*5.6,level===3?0:Math.PI/2)
     },{level,id});
     await p.waitForFunction(()=>w.ready,null,{timeout:60000});
     console.log(await p.evaluate(()=>{
       d.scene.updateMatrixWorld(true);
       let n=0;
       for(const [i,m] of w.group.children.entries()){
         const r=w.plan[i][2]*Math.PI/2;
         for(const j of [0,Math.floor(m.count/2),m.count-1]){
           const s=m.userData.slots[j],q=new T.Vector3().setFromMatrixPosition(s.m).applyMatrix4(m.matrixWorld);
           const x=q.x+Math.sin(r)*1.13,y=-q.z-Math.cos(r)*1.13;
           if(!d.canGo(x,y,x,y))throw Error('reading room blocked '+[i,j,x,y]);
           aim(x,y,q.y,r+Math.PI/2);
           const hit=d.aimed();
           if(hit?.mesh!==m||hit.i!==j)throw Error('reading room pick '+[i,j,x,y,hit?.mesh?.name]);
           n++
         }
       }
       return [w.level,w.id,n];
     }));
   }
 }
 const db=await p.evaluate(async()=>{
    const data=await d.district.load();
    return data.levels.L6.units.filter(u=>u.style).map(u=>u.style);
 });
 for(const id of db){
   console.log(await p.evaluate(async id=>{
     const data=await d.district.load(),u=data.levels.L6.units.find(u=>u.style===id);
     await d.district.visit('L6',u);
     if(!d.district.active)throw Error('district load');
     let n=0;
     for(const [x,y] of u.racks)for(const side of [1,-1])for(const offset of [-4,0,4]){
       const xx=500+x+offset,yy=y+side*1.68;
       if(!d.canGo(xx,yy,xx,yy))throw Error('shelf access '+[id,x,y,side,offset]);
       n++
     }
     const [x,y]=u.racks[0];
     aim(500+x,y-1.65,18.4,Math.PI/2,-.168);
     d.district.update(d.camera,12,2);d.scene.updateMatrixWorld(true);
     const hit=Array.from({length:19},(_,j)=>d.aimed({x:.02*j,y:0})).find(Boolean);
     if(!hit||!d.buyURL(hit.slot.it).includes(id==='ab'?'asiabooks.com':'kinokuniya.co.th'))throw Error('branch '+[id,hit?.slot?.it?.u,d.camera.position.y]);
     return ['L6',id,n]
   },id));
 }
 if(errors.length)throw Error(errors.slice(0,3).join(','));
 console.log('OK')
 }catch(e){console.error(e);process.exitCode=1}finally{const t=setTimeout(()=>process.exit(process.exitCode||0),6000);await b.close();clearTimeout(t)}
})().catch(e=>{console.error(e);process.exitCode=1})
