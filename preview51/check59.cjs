const fs=require('fs'),assert=require('node:assert/strict'),{chromium,webkit,devices}=require('playwright');
const dir=__dirname+(process.env.EDGE_TOUCH?'/v59-edge/':'/v59/'),mode=process.argv[2],mobile=mode==='mobile';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=mobile&&!process.env.EDGE_TOUCH?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({...(mobile?{...devices['iPhone 13'],screen:{width:844,height:390}}:{}),viewport:mobile?{width:844,height:390}:{width:1280,height:760},deviceScaleFactor:1});
 const errors=[];
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|ReferenceError|TypeError|Failed to fetch|startup failed|RangeError/i.test(m.text()))errors.push(m.text().slice(0,250))});
 await p.addInitScript(()=>{localStorage.setItem('gfx','medium');Object.defineProperty(window,'RTCPeerConnection',{value:undefined})});
 const shot=async n=>{await p.waitForTimeout(450);await p.screenshot({path:dir+mode+'-'+n+'.jpg',quality:88});console.log(n)};
 const click=async s=>p.locator(s).first().click({timeout:9000});
 try{
 if(mobile)await p.setViewportSize({width:844,height:390});
 await p.goto(process.argv[3]||'http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('body.ready57',{timeout:100000});await p.waitForTimeout(700);await shot('start');
 await click('#choose59');await shot('choose');await click('#places59 header button');
 await click('#help59');await shot('manual');await click('#manual59 header button');
 if(mobile&&process.env.ROTATE){await p.setViewportSize({width:390,height:844});await p.waitForTimeout(1000);await shot('portrait');await p.setViewportSize({width:844,height:390});await p.waitForTimeout(1400);console.log(await p.evaluate(()=>[innerWidth,innerHeight,visualViewport?.width,visualViewport?.height,document.getElementById('skyEntry57').getBoundingClientRect().toJSON()]))}
 await click('#skyEntry57');
 await p.waitForFunction(()=>window.__dbg.camera.position.x>560&&!window.__life57.sky.blocked(563,-3),null,{timeout:70000});
 if(!mobile&&await p.evaluate(()=>!!document.pointerLockElement))await p.keyboard.press('Tab');
 await p.waitForTimeout(2400);
 console.log(await p.evaluate(()=>{const c=document.getElementById('gl'),b=c.getBoundingClientRect();return [navigator.userAgent,c.width,c.height,b.x,b.y,b.width,b.height,window.__dbg.renderer.getContext().isContextLost(),window.__dbg.renderer.info.render.calls]}));await shot('sky');
 if(process.env.ROTATE){
  const shotData=await p.screenshot({clip:{x:240,y:115,width:200,height:120}});
  const stats=await p.evaluate(async bytes=>{const img=new Image();img.src='data:image/png;base64,'+bytes;await img.decode();const c=document.createElement('canvas');c.width=12;c.height=6;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,12,6);return new Set(ctx.getImageData(0,0,12,6).data).size},shotData.toString('base64'));
  console.log('render colours',stats);assert.ok(stats>12)
 }
 await click('#launch57');await shot('explore');
 for(const [i,k] of ['mine','play','settings'].entries()){await click('.tabs59 button:nth-child('+(i+2)+')');await shot(k)}
 assert.equal(await p.locator('#quality59 option').count(),6);
 await click('.tabs59 button:first-child');await click('.actions59 button:first-child');await shot('directory');
 assert.ok(await p.locator('#directory-rows>details').count()>=7);
 await click('#directory-rows>details:first-child summary');await p.waitForSelector('#district-results',{timeout:24000});await shot('directory-open');await click('#directory form button');
 await click('#find59');await p.fill('#sq','Harry');await shot('search');await click('#search [data-x]');
 await click('#bag59');await shot('bag');
 await click('[data-g=colx]');
 await click('#launch57');await click('.tabs59 button:nth-child(2)');await click('.actions59 button:nth-child(3)');await shot('avatar');
 await click('#home57');
 await click('.actions59 button:nth-child(4)');
 await p.fill('#apps57 input[type=search]','garden');
 await p.waitForSelector('.library59 button',{timeout:9000});await shot('library');
 await click('#home57');await click('.tabs59 button:nth-child(4)');await click('.actions59>button:last-of-type');await shot('resume');
 await click('#skyEntry57');await p.waitForFunction(()=>document.getElementById('start').style.display==='none');
 assert.ok(await p.evaluate(()=>window.__dbg.camera.position.x>560));assert.deepEqual(errors,[]);console.log('PASS')
 }catch(e){await shot('fail');throw e}finally{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,3000))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
