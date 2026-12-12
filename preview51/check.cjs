const {webkit,devices,chromium}=require('playwright'),fs=require('fs');
(async()=>{
const mobile=!process.argv[2],b=mobile?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({...(mobile?devices['iPhone 13']:{}),viewport:mobile?{width:1072,height:600}:{width:1366,height:768},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,200)));
p.on('console',m=>{if(/shader|TypeError|ReferenceError/i.test(m.text()))console.log(m.text().slice(0,340))});
if(!mobile)await p.addInitScript(()=>localStorage.setItem('gfx','ultra'));await p.goto('http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:90000});
await p.evaluate(()=>{window.d=__dbg;document.querySelector('#gallery-entry').click()})
await p.waitForFunction(()=>Math.abs(d.camera.position.x+32)<.1,null,{timeout:45000})
await p.evaluate(()=>{
const g=d.gallery
for(let n=1;n<=7;n++)for(let side of [-1,1])for(let x of n<=3?[-101.5,-90.5,-79.5,-68.5]:[-85]){
for(let y=8;y<14;y+=.1)if(g.blocked(x,-3+side*y,n))throw Error('door '+[n,x,side,y])
}

for(let dir of [1,-1]){
 const pos=dir===1?{x:-75,z:-1.05}:{x:-95,z:7.05}
 const start=g.level
 for(let i=0;i<430&&start===g.level;i++)g.advance(pos,.05)
 if(g.level!==start+dir||g.blocked(pos.x,-pos.z))throw Error('escalator '+dir+' '+g.level)
}
window.walk=(x,y)=>{const p=d.camera.position;let steps=Math.ceil(Math.hypot(p.x-x,p.z+y)/.075);if(!steps)return;
 const dx=(x-p.x)/steps,dy=(y+p.z)/steps;
 for(let i=0;i<steps;i++){if(!d.canGo(p.x+dx,-p.z+dy,p.x,-p.z))throw Error('wall '+[p.x,-p.z,x,y]);p.x+=dx;p.z-=dy}}
});
async function frame(id){await p.waitForTimeout(850);const url=await p.evaluate(()=>{const {renderer:r,scene:s,camera:c}=d;r.render(s,c);return r.domElement.toDataURL('image/jpeg',.93)});if(process.env.BW_CAPTURE)fs.writeFileSync(__dirname+'/'+id+(mobile?'':'Ultra')+'.jpg',Buffer.from(url.split(',')[1],'base64'))}
await frame('east')
await p.evaluate(()=>walk(-70,-3));console.log('bridge')
await frame('afterhall')
await p.evaluate(()=>{walk(-70,4);walk(-101.5,4);walk(-101.5,6);d.face(Math.PI/2,-.06)})
await frame('afterstore')
await p.evaluate(()=>{walk(-101.5,-3);walk(-103,-3);d.doCtx()})
console.log(await p.locator('#lift-floors').innerText())
await p.locator('#lift-floors button').nth(5).click({timeout:15000});await p.waitForFunction(()=>d.gallery.level===6)
await p.evaluate(()=>{walk(-103,4);walk(-85,4);walk(-85,5);d.face(Math.PI/2,-.06)})
await p.waitForTimeout(6000);await frame('afterbooks')
await p.evaluate(()=>{document.getElementById('sbtn').click();const q=document.getElementById('sq');q.value='The Cave Girl';q.dispatchEvent(new Event('input'))})
await p.waitForFunction(()=>document.querySelector('#sres button')?.innerText.includes('ชั้น 6'),null,{timeout:18000})
console.log('search',await p.evaluate(()=>{const b=document.querySelector('#sres button');b.click();document.getElementById('gx').click();return b.innerText}))

await p.evaluate(()=>{walk(-85,20.9);d.face(Math.PI/2,.12)});await p.waitForTimeout(2500);await frame('shelf');await p.evaluate(()=>d.doCtx())
console.log('ladder',await p.evaluate(()=>d.state.ladder))
await p.keyboard.down('w');await p.waitForFunction(()=>d.camera.position.y>=20.74,null,{timeout:22000});await p.keyboard.up('w')
await p.evaluate(()=>{d.face(Math.PI/2,0)})
await frame('high')
console.log('pickup',await p.evaluate(async()=>{const h=d.aimed({x:.153,y:0})||Array.from({length:40},(_,i)=>d.aimed({x:i/40-.5,y:0})).find(Boolean);if(!h)throw Error('miss');await d.pickUp(h);return h.slot.it.t}))
await p.waitForTimeout(650);await p.evaluate(()=>{d.addMoney(500);d.buyBook()});await p.waitForTimeout(900);await p.evaluate(()=>d.doCtx())
console.log('L6 paid',await p.evaluate(()=>{walk(-85,16.3);walk(-101,16.3);walk(-101,17.6);const key=d.cart[0].key;d.doCtx();d.payNow();d.closePay();if(!d.bag[key])throw Error('book not paid');walk(-101,16.3);walk(-85,16.3);return key}))
await p.evaluate(()=>{walk(-85,4);walk(-103,4);walk(-103,-10);walk(-85,-10);d.face(-Math.PI/2,-.06)});await p.waitForTimeout(2000);await frame('asia');await p.evaluate(()=>{walk(-85,-26.9);walk(-85,-10);walk(-103,-10);walk(-103,-3);d.doCtx()})
await p.locator('#lift-floors button').nth(1).click({timeout:15000});await p.waitForFunction(()=>d.gallery.level===2)
await p.evaluate(()=>{walk(-103,4);walk(-70,4);walk(-70,-3);walk(-32,-3)});console.log('back')

await p.evaluate(()=>{d.addMoney(10000);d.camera.position.set(10,-4,8);d.face(-Math.PI/2,-.06)})
await p.waitForFunction(()=>d.collectibles.editions.every(e=>e.mesh),null,{timeout:20000})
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
await p.evaluate(()=>{d.camera.position.set(9.475,-4,9.61);d.face(-Math.PI/2,-.178)})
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
