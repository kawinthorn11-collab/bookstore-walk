const {webkit,devices,chromium}=require('playwright'),fs=require('fs');
(async()=>{
const mobile=!process.argv[2],b=mobile?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({...(mobile?devices['iPhone 13']:{}),viewport:mobile?{width:1072,height:600}:{width:1366,height:768},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,200)));
p.on('console',m=>{if(/shader|TypeError|ReferenceError/i.test(m.text()))console.log(m.text().slice(0,340))});
await p.addInitScript(()=>{localStorage.setItem('gfx','low');Object.defineProperty(window,'RTCPeerConnection',{value:undefined})});
p.on('response',r=>{if(/ToyCar|Fox|main.js|stock60/.test(r.url())||r.status()>=400&&r.url().includes('github.io'))console.log(r.url(),r.status())});
p.on('requestfailed',r=>{if(/ToyCar|Fox/.test(r.url()))console.log(r.failure())});
await p.goto(process.argv[3]||'http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:160000});
await p.evaluate(()=>{window.d=__dbg;document.querySelector('#start').click();d.goFloor(1)});
const frame=async()=>p.waitForTimeout(800);
await p.evaluate(()=>{d.addMoney(10000);d.camera.position.set(10,-4,8);d.face(-Math.PI/2,-.06)})
console.log('floor',await p.evaluate(()=>[d.state.fl,d.camera.position]));
await p.waitForFunction(()=>d.collectibles.editions.every(e=>e.mesh),null,{timeout:160000})
await frame('aftertoys')
await p.evaluate(()=>{d.camera.position.set(3,-4,14.2);d.face(-Math.PI/2,-.24)})
await frame('fox')
console.log('figurines',await p.evaluate(async()=>{
const results=[]
for(const row of d.collectibles.editions){
 d.camera.position.set(row.x,-4,14.2);d.face(-Math.PI/2,-.24);d.camera.updateMatrixWorld()
 let hit=false
 for(let i=-5;i<7&&!hit;i++)hit=d.pickModel({x:0,y:i*.08})
 if(!hit)throw Error('missing '+row.id)
 document.querySelector('[data-g="direct"]').click()
 if(d.cart.at(-1)?.key!==row.key)throw Error('wrong selection')
 const c=d.COUNTERS.find(c=>c.shop==='blindbox');d.openPay(c);d.payNow();d.closePay();results.push([row.id,d.bag[row.key]?.[0]])
}
return results
}))
await p.evaluate(()=>{d.camera.position.set(10,-4,9.61);d.face(-Math.PI/2,-.137)})
await frame('box')
console.log('box',await p.evaluate(()=>{
const q=d.prodAimed();if(!q)throw Error('no box')
d.showProd(q);document.querySelector('#info [data-g="buy"]').click()
let key=d.cart.at(-1).key
const c=d.COUNTERS.find(c=>c.shop==='blindbox');d.openPay(c);d.payNow();d.closePay()
if(!d.bag[key])throw Error('unpaid')
d.openNextBox(key.slice(1))
if(key!=='xatelier2'||d.bag[key]||!Object.keys(d.bag).some(x=>/^p60(1[6-9]|2[012])$/.test(x)))throw Error('wrong series or unopened')
return [key,!!d.bag[key],Object.keys(d.bag).filter(x=>/^p60/.test(x))]
}))

}catch(e){console.error(e);process.exitCode=1}finally{const timer=setTimeout(()=>process.exit(process.exitCode||0),5000);await b.close();clearTimeout(timer)}})()
