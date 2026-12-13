const output=__dirname+'/'+(process.env.REVIEW_DIR||'v58');
require('fs').mkdirSync(output,{recursive:true});
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const mobile=process.argv[2]==='mobile', browser=mobile?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({...(mobile?devices['iPhone 13']:{}),viewport:mobile?{width:844,height:390}:{width:1200,height:720},deviceScaleFactor:1});
 const errors=[];
 p.on('pageerror',e=>{console.log('error',e.stack?.slice(0,360)||e.message);errors.push(e.message)});
 p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|ReferenceError|TypeError|Failed to fetch|startup failed|RangeError/i.test(m.text()))errors.push(m.text().slice(0,250))});
 p.on('response',r=>{if(!r.ok()&&r.status()!==304&&r.url().includes('8176'))console.log(r.status(),r.url())});
 await p.addInitScript(()=>{localStorage.setItem('gfx','medium');Object.defineProperty(window,'RTCPeerConnection',{value:undefined})});
 await p.goto(process.argv[3]||'http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:90000});
 const shot=async name=>{await p.waitForTimeout(650);await p.screenshot({path:output+'/'+process.argv[2]+'-'+name+'.jpg',quality:87})};
 await shot('welcome');
 await p.evaluate(()=>{window.d=__dbg;window.l=__life57;document.querySelector('#skyEntry57').click()});
 await p.waitForFunction(()=>d.camera.position.x>560&&!l.sky.blocked(563,-3),null,{timeout:30000});
 await p.waitForFunction(()=>d.avenue.ready,null,{timeout:60000});
 assert.ok(await p.evaluate(()=>d.canGo(560,-3,559,-3)&&d.canGo(559,-3,560,-3)));
 await p.waitForTimeout(1200);
 console.log('sky',await p.evaluate(()=>[d.camera.position,d.canGo(560,-3,559,-3),d.canGo(559,-3,560,-3),document.querySelector('#start').style.display]));
 await shot('sky');
 await p.evaluate(()=>{d.camera.position.set(570,1.6,3);d.face(1.04,.53);l.update()});await shot('canopy');
 await p.evaluate(()=>{d.camera.position.set(566,1.6,3);d.face(.088,.13);l.update()});await shot('garden');
 if(!mobile){
   const hide=await p.addStyleTag({content:'body > :not(canvas){visibility:hidden!important}'});
   await p.screenshot({path:output+'/foyer.jpg',quality:94});
   await hide.evaluate(e=>e.remove());
 }
 await p.evaluate(()=>{d.camera.position.set(570,1.6,3);d.face(.09,.27);l.update()});await shot('roof');
 for(let i=0;i<10;i++){
   await p.evaluate(i=>{d.camera.position.set(565+i*10,1.6,3);l.update()},i);
   await p.waitForFunction(i=>d.canGo(565+i*10,6.4,565+i*10,6.3),i);
   await p.evaluate(i=>{
     const x=565+i*10;
     for(let y=2;y<9;y+=.11)if(!d.canGo(x,y,x,y-.11)||!d.canGo(x,y-.11,x,y))throw Error('entrance '+i);
     if(d.canGo(x+2.2,6,x+2.2,5.9))throw Error('jamb '+i)
   },i)
 }
 await p.evaluate(()=>{d.camera.position.set(595,1.6,3);d.face(Math.PI/2,.145);l.update()});await p.waitForFunction(()=>l.sky.goods.length);await shot('entrance');
 await p.evaluate(()=>{d.camera.position.set(596.8,1.6,-8);d.face(0,-.081);l.update()});
 await p.waitForFunction(()=>l.sky.goods.length);
 await shot('shop');
 console.log('shop',await p.evaluate(()=>[l.sky.goods.length,d.prodAimed()?.it?.[0],d.canGo(595,6,595,5.9),d.canGo(592,6,592,5.9)]));
 await p.evaluate(()=>{
   let P=d.prodAimed();assertOK(P?.it[0],'product missing');
   function assertOK(v,m){if(!v)throw Error(m)}
   d.showProd(P);d.buyProd();d.addMoney(25000);d.camera.position.set(595,1.6,-15);d.doCtx();d.payNow();d.closePay();
   assertOK(d.bag['p'+P.o.idx],'payment');
   for(let x=559.8;x<637;x+=.1)if(!d.canGo(x,-3,x-.1,-3))throw Error('walk '+x);
   for(let y=-3;y<=15;y+=.1)if(!d.canGo(595,y,595,y-.1))throw Error('door '+y)
 });
 await p.evaluate(()=>{d.camera.position.set(595,1.6,-6.7);d.face(Math.PI/2,.005);l.update()});await shot('boutique');
 await p.evaluate(()=>{d.camera.position.set(565,1.6,-7);d.face(Math.PI/2);l.update()});
 await p.waitForFunction(()=>l.sky.hasRide(0)&&document.querySelector('#zone').textContent.includes('Harborland'));await shot('park');
 await p.evaluate(()=>{l.show('play');document.querySelector('#apps57 button').click();if(!l.sitting)throw Error('ride')});
 await p.waitForTimeout(600);await shot('onboard');
 assert.equal(await p.locator('#hover').innerText(),'');
 const angle=await p.evaluate(()=>{const a=l.sky.angle();return [Math.hypot(d.camera.position.x-565,d.camera.position.z+13),d.camera.quaternion.toArray()]});
 assert(Math.abs(angle[0]-1.26)<.02);
 await p.waitForTimeout(300);assert.notDeepEqual(await p.evaluate(()=>d.camera.quaternion.toArray()),angle[1]);
 await p.evaluate(()=>{l.show('play');document.querySelector('#apps57 button').click();if(l.sitting)throw Error('ride stop')});
 await p.evaluate(()=>{d.camera.position.set(575,1.6,-7);d.face(Math.PI/2,-.14);l.update()});
 await shot('suite');
 if(process.env.REVIEW_DIR==='v60'){
   await p.evaluate(()=>{d.camera.position.set(735,1.6,3);d.face(.32,.14);l.update()});
   await p.waitForFunction(()=>d.canGo(735,-3,734.9,-3));
   assert.deepEqual(await p.evaluate(()=>[l.sky.room(735,8),d.canGo(735,6,735,5.9),l.sky.goods.length]),[-1,false,0]);
   await shot('skywalk');
 }
 await p.evaluate(()=>{d.camera.position.set(10558,1.6,3);l.update()});
 await p.waitForFunction(()=>d.canGo(10558,-3,10557.9,-3));
 assert.equal(await p.evaluate(()=>d.canGo(10560,-3,10559.9,-3)),false);
 await p.evaluate(()=>{d.addMoney(50000);l.show('closet')});await shot('avatar');
 await p.evaluate(()=>{document.querySelectorAll('.fitting57 button')[0].click()});await shot('guest');
 await p.evaluate(()=>{d.camera.position.set(72.5,1.6,3);l.show('store');let s=document.querySelector('#apps57 select');s.value='3';s.onchange()});await shot('store');
 await p.evaluate(()=>{document.querySelector('#apps57 .grid57 button').click();const now=Date.now;Date.now=()=>now()+59000});
 await p.waitForFunction(()=>Object.keys(d.bag).length>1,null,{timeout:70000});
 console.log('order',await p.evaluate(()=>{l.show('closet');const b=Array.from(document.querySelectorAll('.fitting57 button')).find(b=>b.textContent.includes('ใส่'));b.click();return [l.look,Object.keys(d.bag)]}));
 for(const page of ['city','blocks','wheel','spin','calls','travel','library'])await p.evaluate(page=>l.show(page),page);
 await p.evaluate(()=>{document.querySelector('#phone57').close();d.openFull('113')});await p.waitForFunction(()=>document.querySelector('#gb article')?.textContent?.length>120);await shot('read');
 assert.deepEqual(errors,[]);console.log('PASS')
 }finally{await Promise.race([browser.close(),new Promise(res=>setTimeout(res,3500))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
