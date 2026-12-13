import plan60 from './stock60.js';
import {frame as loadFrame58,mount as mount58} from './conservatory.js';
import * as T from 'three';
import units from './atelier/avenue55.js';
import {projectScan} from './district.js?v=58';

// Coordinates are metres in the Blender floor plan. North is -Z in the browser.
export function createAvenue({scene,loader,stock,layouts,finish,scan,lit,makeCase,quality}){
 const root=new T.Group(), bayModels=[], catalogues={},textures=new Map(),surfaces=new Set();
 const walls=[], shops=units.map((u,i)=>({...u,
   ...(u.book?{name:u.number===0?u.name.split('/')[0].trim():'BOOK HALL  /  '+String.fromCharCode((u.book==='kino'?65:70)+u.number/2-1)}
     :{name:plan60.retail.names[i],indices:plan60.retail.avenue[i]}),id:'boulevard'+i,x:72.5+25*u.bay,y:-3+6*u.side}));
 scene.add(root);
 const rect=(x,y,w,d)=>walls.push([x-w/2,y-d/2,x+w/2,y+d/2]);
 for(const u of shops){
   const {x,y,side:s}=u;
   u.counter={x:x+7*s,y:y+4*s,shop:u.id,along:'x',len:3.25,s:[0,s],fz:0,avenue:true};
   for(const a of [-1,1]){
     rect(x+8.48*a,y,8.04,.35);
     if(!u.book||a===-1&&u.number===0||a===1&&u.number===10)rect(x+12.46*a,y+10.5*s,.15,21);
   }
   for(const [dx,dy,w,d] of layouts[u.style].boxes)rect(x+s*dx,y+s*dy,w,d);
 }
 for(let bay=0;bay<20;bay++)for(const side of [-1,1])rect(81.25+25*bay,-3+side*4.45,2.22,1.32);
 function blocked(x,y){
   if(x>=559.7&&Math.abs(y+3)>5.6||y<=-29.54||y>=(x<110?-.25:23.54))return true;
   return walls.some(([a,b,c,d])=>x>a-.25&&x<c+.25&&y>b-.25&&y<d+.25);
 }
 function store(x,y){return shops.find(u=>Math.abs(u.x-x)<=12.5&&(y-u.y)*u.side>0&&(y-u.y)*u.side<21)}
 function draw(g,x,y,yaw){
   g.fillStyle='#122128';g.fillRect(0,0,420,300);
   const center=Math.max(123,Math.min(497,x)),px=a=>210+(a-center)*3.05,py=b=>148-(b+3)*4;
   g.fillStyle='#d7c8ac';g.fillRect(px(60),124,1525,48);
   g.font='bold 12px Tahoma';g.textAlign='center';
   g.fillStyle='#36664e';g.fillRect(px(60),55,110,80);
   g.fillStyle='#ffedbb';g.fillText('ASIA BOOKS',px(78),94,100);g.fillRect(px(73.5),132,27,5);
   for(const u of shops){
     const a=px(u.x),b=py(u.y+u.side*10.5);if(a< -40||a>460)continue;
     g.fillStyle=u.book?'#36664e':'#354852';g.fillRect(a-37,b-41,74,82);
     g.fillStyle='#ffd7a0';g.fillText(u.name.split(' /')[0],a,b,70);
     g.fillStyle='#fff';g.fillText(u.name.split('/')[1]||'',a,b+16,65);
     g.fillRect(a-10,b+u.side*39,20,4);
   }
   g.fillStyle='#fff';g.fillText('3F   •   '+Math.round(x-60)+' / 500 ม.    ← โถงเดิม',210,25);
   g.save();g.translate(px(x),py(y));g.rotate(-yaw);
   g.fillStyle='#ff5533';g.beginPath();g.moveTo(9,0);g.lineTo(-6,-6);g.lineTo(-6,6);g.fill();g.restore();
 }
 const signs=new Map();
 function sign(text,w,h,bg='#17201f',fg='#ffe5b1'){
   if(!signs.has(text)){
     const c=document.createElement('canvas');c.width=1024;c.height=128;
     const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,1024,128);
     g.textAlign='center';g.font='600 73px "Segoe UI",Tahoma';g.fillStyle=fg;g.fillText(text,512,89,982);
     const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     signs.set(text,new T.MeshBasicMaterial({map}))
   }
   return new T.Mesh(new T.PlaneGeometry(w,h),signs.get(text))
 }
 function accent(shader){
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 boulevard=vec2(mod(vWP.x-60.,25.)-12.5,abs(vWP.z-3.));
     float distanceL3=abs(boulevard.y-6.);
     float washL3=exp(-.56*distanceL3);
     float roofL3=1.-smoothstep(2.5,5.6,boulevard.y);
     float bounceL3=.68+.24*smoothstep(.0,1.,vWP.y)+.45*roofL3+.22*washL3;
     vec3 sunLight=vec3(1.,.82,.62)*washL3*.32;
     if(vWP.y>.025){
       float high=exp(-1.8*abs(vWP.y-5.46));
       float under=1.-smoothstep(.02,.75,vWP.y);
       float flank=exp(-.56*abs(abs(boulevard.x)-11.92));
       float cone=exp(-.54*pow(abs(mod(boulevard.y-6.,4.2)-2.1),2.));
       float facing=exp(-.6*abs(boulevard.y-26.5));
       float rim=exp(-2.1*abs(vWP.y-4.4));
       bounceL3*=.76+.32*roofL3-.28*under;
       sunLight+=vec3(1.,.73,.43)*(.65*high+.72*flank*cone+.86*facing*rim);
       sunLight+=vec3(.52,.72,1.)*.41*roofL3;
     }
     outgoingLight=totalEmissiveRadiance+(outgoingLight-totalEmissiveRadiance)*bounceL3+diffuseColor.rgb*sunLight;
     #include <opaque_fragment>`);
 }
 let request,ready=false,retry=0;
 function shell(){
   if(request)return request;
   request=loader.loadAsync('./atelier/avenue55.glb').then(({scene:asset})=>{
     const parts={};
     asset.traverse(m=>{
       if(!m.isMesh)return;
       const id=m.name.split('_')[0];
       (parts[id]??=new T.Group()).add(m.clone());
       const mat=m.material;
       if(/oak|limestone/i.test(mat.name))projectScan(m);
       if(mat.userData.avenue)return;
       mat.userData.avenue=true;
       if(/glazing/i.test(mat.name)){mat.transparent=true;mat.opacity=.13;mat.depthWrite=false}
       else {lit(mat,accent);finish(mat)}
       if(/oak|limestone/i.test(mat.name)){mat.userData.baseColor=mat.color.clone();surfaces.add(mat)}
     });
     const edge=new T.MeshStandardMaterial({color:0x856244,roughness:.46});
     function block(x,y,w,d,h){
       const m=new T.Mesh(new T.BoxGeometry(w,h,d),edge);m.position.set(x,h/2,-y);root.add(m);
     }
     block(60,-7.5,.16,3,5.7);
     const pane=new T.MeshStandardMaterial({color:0xa3cfda,transparent:true,opacity:.16,depthWrite:false,roughness:.17});
     for(const x of [68.5,87.5]){
       const windowPane=new T.Mesh(new T.BoxGeometry(10,4.35,.04),pane);
       windowPane.position.set(x,2.4,0);root.add(windowPane)
     }
     block(103,0,14,.14,5.65);block(110,1.5,.16,3,5.65);
     block(410,13.5,.15,21,5.6);block(560,13.5,.15,21,5.6);
     for(let i=0;i<20;i++){
       const m=parts.Walk.clone();m.position.set(72.5+25*i,0,3);// The northern 3 m of the first two floor slabs used to overlap Asia Books.
       if(i<2)for(const part of m.children){
         if(!/limestone/i.test(part.material.name))continue;
         part.geometry=part.geometry.clone();
         const pos=part.geometry.attributes.position;
         for(let v=0;v<pos.count;v++)if(pos.getZ(v)<-3)pos.setZ(v,-3);
         part.geometry.computeBoundingBox();part.geometry.computeBoundingSphere();
       }
       root.add(m);bayModels.push(m);
       if(i%2===0){
         for(const z of [-2,2]){
           const rod=new T.Mesh(new T.BoxGeometry(.038,2.46,.038),edge);
           rod.position.set(-12.42,6.32,z);m.add(rod)
         }
         for(const s of [-1,1]){
           const a=sign((s>0?'←  3F   BOOK HALL':'ASIA BOOKS   3F  →')+'     /     '+(i*25)+' m',5.2,.65);
           a.position.set(-12.42+s*.03,4.83,0);a.rotation.y=s*Math.PI/2;m.add(a);
         }
       }
     }
     for(const u of shops){
       const m=u.group=parts['Unit'+u.style].clone();
       m.rotation.y=u.side===1?0:Math.PI;m.position.set(u.x,0,-u.y);
       const logo=sign(u.name,10.3,1.29,['#171719','#551621','#103f32','#192842','#103f32','#7c2032'][u.style]);
       logo.position.set(0,4.68,.21);m.add(logo);
       const till=sign('ชำระเงิน    /    CASHIER',2.7,.34);till.position.set(7,.53,-3.516);m.add(till);
       const header=sign(u.book?u.name+'     /     BOOK GALLERY':u.name+'     /     COLLECTION',8.8,1.1,'#1c1c1b');
       header.position.set(0,3.74,-20.59);m.add(header);
       root.add(m);
     }
     loadFrame58(loader,'bays',finish).then(g=>{for(const b of bayModels)mount58(g,b,0,0,0)}).catch(console.warn);
     loadFrame58(loader,'lintel',finish).then(g=>{for(const u of shops)mount58(g,u.group,0,0,.09)}).catch(console.warn);
     ready=true;
   }).catch(e=>{request=null;retry=performance.now()+4500;console.warn(e)});
   return request
 }
 function texture(i){
   if(!textures.has(i)){
     const tx=new T.TextureLoader().load('./mall/'+(quality().half?'m/':'')+'p'+i+'.jpg',undefined,undefined,()=>textures.delete(i));
     tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=quality().aniso;textures.set(i,tx);
   }
   return textures.get(i)
 }
 function retail(u){
   const sites=layouts[u.style].sites;
   const spaces=[];
   for(const [x,y,a,n,h] of sites.slice(4))for(let i=0;i<4;i++)spaces.push([x+.87*(i-1.5),y,0,1.206]);
   for(const row of [1,2,0,3])for(let i=0;i<12;i++)for(const [x,y,a,n] of sites.slice(0,4)){
     if(i>=n)continue;
     const t=a*Math.PI/2,j=(i%2?1:-1)*(Math.floor(i/2)+(n%2?0:.5));
     const offset=(n%2?(i===0?0:Math.ceil(i/2)*(i%2?1:-1)):j)*.82;
     spaces.push([x+Math.cos(t)*offset+.095*Math.sin(t),y+Math.sin(t)*offset-.095*Math.cos(t),t,.612+row*.644])
   }
   const bySheet={};
   const count=Math.min(u.indices.length,spaces.length);
   u.indices.slice(0,count).forEach((idx,i)=>{
     const at=spaces[Math.floor((i+.5)*spaces.length/count)];
     const page=Math.floor(idx/(stock.n*stock.n));
     (bySheet[page]??=[]).push({idx,at})
   });
   u.goods=Object.entries(bySheet).map(([sheet,list])=>{
     const geo=new T.BoxGeometry(.61,.59,.098),mat=new T.MeshStandardMaterial({map:texture(+sheet),roughness:.53});
     const cells=[];
     mat.onBeforeCompile=sh=>{
       sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 cell;varying float facing55;')
        .replace('#include <uv_vertex>',`#include <uv_vertex>
         vMapUv=(cell+.015+uv*.97)/${stock.n}.0;facing55=normal.z;`);
       sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float facing55;')
        .replace('#include <map_fragment>',`#include <map_fragment>
         if(abs(facing55)<.5)diffuseColor.rgb=vec3(.26,.20,.15);
         else if(facing55<0.)diffuseColor.rgb*=.7;
         else if(min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b)>.83)diffuseColor.rgb=vec3(.77,.74,.67);`)
     };
     const mesh=new T.InstancedMesh(geo,mat,list.length);
     list.forEach(({idx,at:[x,y,t,z]},i)=>{
       const a=idx%(stock.n*stock.n);
       cells.push(a%stock.n,stock.n-1-Math.floor(a/stock.n));
       mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(t).setPosition(x,z,-y))
     });
     geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(cells),2));
     mesh.userData.list=list;u.group.add(mesh);return mesh
   })
 }
 function unload(u){
   for(const m of u.goods||[]){u.group.remove(m);m.geometry.dispose();m.material.dispose();m.dispose()}
   u.goods=null;
   for(const m of u.shelves||[]){u.group.remove(m);m.userData.releasePrint();m.geometry.dispose();m.material.dispose();m.dispose()}
   u.shelves=null;
 }
 function pick(ray,books){
   if(!root.visible||!ready)return;
   const {x,z}=ray.ray.origin,u=store(x,-z);
   if(!u)return;
   const h=ray.intersectObjects((books?u.shelves:u.goods)||[],false)[0];if(!h)return;
   if(books)return {mesh:h.object,i:h.instanceId,slot:h.object.userData.slots[h.instanceId]};
   const o=h.object.userData.list[h.instanceId];
   return {o,it:stock.items[o.idx],avenue:u.id}
 }
 function update(p,on,time){
   root.visible=on&&p.x>6;
   if(root.visible&&!request&&performance.now()>retry)shell();
   if(!ready)return;
   if(root.visible)for(const m of surfaces)scan(m);
   for(const b of bayModels)b.visible=Math.abs(b.position.x-p.x)<103;
   for(const u of shops){
     const d=root.visible?Math.hypot(p.x-u.x,p.z+u.y+8*u.side):Infinity;
     u.group.visible=d<76;
     if(d>43&&(u.shelves||u.goods))unload(u);
     if(!u.group.visible)continue;
     if(u.book){
       if(d<30&&!u.shelves&&!u.busy){
         u.busy=true;
         makeCase(u).then(shelves=>{u.shelves=shelves;u.group.add(...shelves)}).catch(console.warn).finally(()=>{u.busy=false})
       }
       for(const m of u.shelves||[]){
         const center=m.boundingSphere.center;
         m.userData.updatePrint(time,Math.hypot(p.x-u.x-center.x,p.z+u.y-center.z)<10.7,quality().aniso)
       }
     }else if(d<36&&!u.goods&&stock)retail(u);
   }
 }
 return {shops,blocked,draw,store,shell,pick,update,get ready(){return ready}};
}
