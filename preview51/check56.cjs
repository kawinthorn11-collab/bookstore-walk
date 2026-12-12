// Render both sides of real door thresholds. Detect frame-wide flashes, depth conflicts and WebGL errors.
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const mobile=process.argv[2]==='mobile', mode=process.argv[3]||'ultra';
  const browser=mobile?await webkit.launch():await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({...(mobile?devices['iPhone 13']:{}),viewport:{width:844,height:390},deviceScaleFactor:1});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|feedback loop|Reflection disabled|Using ambient floor/i.test(m.text()))errors.push(m.text().slice(0,400))});
    await p.addInitScript(level=>{
      localStorage.setItem('gfx',level);
      Object.defineProperty(window,'RTCPeerConnection',{value:undefined});
    },mode);
    await p.goto(process.argv[4]||'http://127.0.0.1:8176/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__dbg?.renderer.info.render.calls>0,null,{timeout:90000});
    await p.evaluate(()=>{window.d=__dbg;document.querySelector('#avenue55-entry').click()});
    await p.waitForFunction(()=>d.avenue.ready,null,{timeout:45000});
    const routes=[[78,0,0,1],[0,0,0,1],[45.99,0,0,1],[72.5,-9,0,-1],[-36,36.35,-1,0],[60,2.6,1,0],[38,-3,1,0]];
    for(const route of routes){
      const result=await p.evaluate(async([x,y,dx,dy])=>{
        const T=await import('three'), r=d.renderer, eye=d.camera.position;
        const canvas=document.createElement('canvas');canvas.width=80;canvas.height=40;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const step=()=>new Promise(ok=>requestAnimationFrame(ok));
        const move=t=>{eye.set(x+dx*t,1.6,-y-dy*t);d.face(Math.atan2(dy,dx),-.22)};
        move(-.25);await step();await step();await step();
        const trace=[],walls=[],overlaps=[];
        for(const t of [-.2,-.1,-.03,.03,.1,.2,.1,.03,-.03,-.1,-.2]){
          const tx=x+dx*t,ty=y+dy*t;
          if(!d.canGo(tx,ty,eye.x,-eye.z))walls.push([tx,ty]);
          move(t);await step();
          ctx.drawImage(r.domElement,0,0,80,40);
          const data=ctx.getImageData(0,0,80,40).data;
          let sum=0;
          for(let i=0;i<data.length;i+=4)sum+=data[i]*.21+data[i+1]*.72+data[i+2]*.07;
          trace.push(+(sum/3200).toFixed(1));
          if(t===.1||t===-.1){
            const meshes=[];
            d.scene.traverseVisible(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.material.transparent&&/terrazzo|limestone|floor|marble|oak_veneer|caramel oak/i.test(m.material.name))meshes.push(m)});
            const ray=new T.Raycaster(new T.Vector3(tx+.007,1,-ty+.004),new T.Vector3(0,-1,0));
            const hits=ray.intersectObjects(meshes,false).filter(h=>Math.abs(h.point.y)<.02&&h.face.normal.y>0);
            if(hits.length>1&&Math.abs(hits[0].distance-hits[1].distance)<.0005)overlaps.push(hits.map(h=>h.object.material.name));
          }
        }
        return {trace,walls,overlaps,level:document.querySelector('#gfx').innerText};
      },route);
      console.log(route.slice(0,2),JSON.stringify(result));
      if(result.walls.length||result.overlaps.length||result.trace.some((v,i,a)=>v<20||v>242||(i&&Math.abs(v-a[i-1])>10)))errors.push('Threshold '+route);
    }
    console.log(errors.slice(0,5));assert.equal(errors.length,0);
    console.log('PASS',mobile?'WebKit':'Edge',mode);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
