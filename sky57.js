import {fitRoom} from './finish57.js?v=58';
import * as T from 'three';
const END=10560,first=560;
const names=['Harborland','Centara','Studio Live','Sneakers','Running','Sport','Denim','Western','Casual','Lifestyle'];
const zones=['bb_shoes','run_shoes','football','denim','western','casual','lifestyle'];
const bay=x=>Math.floor((x-first)/10);
const center=i=>first+i*10+5;
export function skyline({scene,camera,loader,stock,retail,finish,flash,scan,quality,half}){
 const cache={},pieces=new Map(),rooms=new Map(),panels=new Map(),goods=[],maps=new Map();
 const root=new T.Group();scene.add(root);
 function asset(k){
   return cache[k]??=loader.loadAsync(k==='ride'?'./life57/ride.glb':'./conservatory/'+(k==='arcade'?'garden':k)+'.glb').then(({scene:g})=>{
     fitRoom(g,k==='skywalk'?'arcade':k.startsWith('boutique')?'shop':k==='studio'?'play':k,finish,scan,quality);
     return g;
   }).catch(e=>{delete cache[k];throw e});
 }
 function label(group,text,x,y,z,w,h,tint='#ffedc4'){
   let material=panels.get(text);
   if(!material){
     const c=document.createElement('canvas');c.width=768;c.height=128;
     const ctx=c.getContext('2d');ctx.fillStyle='#0b292a';ctx.fillRect(0,0,768,128);
     ctx.font='500 68px Georgia, Tahoma';ctx.letterSpacing='4px';ctx.fillStyle=tint;ctx.textAlign='center';ctx.fillText(text.toUpperCase(),384,88,696);
     ctx.lineWidth=2;ctx.strokeStyle='#bc985f';ctx.strokeRect(5,5,758,118);
     const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     material=new T.MeshBasicMaterial({map});material.userData.panel=text;panels.set(text,material);
   }
   const m=new T.Mesh(new T.PlaneGeometry(w,h),material);
   m.userData.temp=true;m.position.set(x,y,z);group.add(m);return m
 }
 let panorama;
 function city(group,outside=false){
   if(!panorama){
     panorama=new T.TextureLoader().load('./life57/bangkok.jpg');
     panorama.colorSpace=T.SRGBColorSpace;
     panorama.anisotropy=4
   }
   const w=outside?100:68;
   const m=new T.Mesh(new T.PlaneGeometry(w,w*880/3840),new T.MeshBasicMaterial({map:panorama,fog:false}));
   if(outside){m.position.set(50,.6,10);m.rotation.y=Math.PI}
   else m.position.set(0,2.45,-19);
   m.userData.panorama=true;group.add(m);return m;
 }
 function populate(group,i){
   if(!stock)return;
   const [start,count]=stock.zones[zones[i-3]],byPage=new Map();
   const pool=retail.filter(idx=>idx>=start&&idx<start+count);
   // Two distinct window products. A shelf ID is never reused as a poster.
   const inside=pool.slice(2,122);
   const positions=inside.map((_,n)=>Math.floor((n+.5)*120/inside.length));
   // Keep the first display at eye level near the entrance.
   if(positions.length&&!positions.includes(9))positions[positions.reduce((b,v,n)=>Math.abs(v-9)<Math.abs(positions[b]-9)?n:b,0)]=9;
   for(const [n,idx] of pool.slice(0,122).entries()){
     const j=n<2?-1-n:positions[n-2];
     const sheet=Math.floor(idx/400),k=idx%400;
     if(!byPage.has(sheet))byPage.set(sheet,[]);
     byPage.get(sheet).push({idx,j,k});
   }
   for(const [sheet,list] of byPage){
     if(!maps.has(sheet)){
       const useHalf=half?!!half():!['veryHigh','ultra'].includes(quality());
       const map=new T.TextureLoader().load('./mall/'+(useHalf?'m/':'')+'p'+sheet+'.jpg');map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;maps.set(sheet,map);
     }
     const geo=new T.BoxGeometry(.51,.55,.26),m=new T.MeshStandardMaterial({map:maps.get(sheet),roughness:.73});
     // One shared sheet for the retail labels of each batch. Keep original photo pixels on the front.
     const card=document.createElement('canvas'),rows=Math.ceil(list.length/8);
     card.width=1536;card.height=rows*40;
     const ctx=card.getContext('2d'),labels=[];
     ctx.fillStyle='#14222e';ctx.fillRect(0,0,card.width,card.height);
     const ink=new T.CanvasTexture(card);ink.colorSpace=T.SRGBColorSpace;ink.anisotropy=4;
     m.userData.ink=ink;
     const b=new T.InstancedMesh(geo,m,list.length),data=[];
     list.forEach((o,n)=>{
       const {j,k,idx}=o;
       if(j<0){
         const sign=j===-1?1:-1;
         b.setMatrixAt(n,new T.Matrix4().makeScale(3.01,2.8,.16).setPosition(sign*3.46,2.19,.41));
         labels.push(-1,-1);o.window=true;data.push(k%20,19-Math.floor(k/20));
         const price=label(group,'฿ '+stock.items[idx][1].toLocaleString(),sign*3.46,1.05,.42,1.35,.27);
         price.userData.price=true;price.material.userData.used=(price.material.userData.used||0)+1;
         return;
       }
       const [title,cost]=stock.items[idx],x=n%8*192,y=Math.floor(n/8)*40;
       ctx.font='bold 14px Arial';ctx.fillStyle='#ffffff';
       ctx.fillText(title.length>24?title.slice(0,23)+'…':title,x+7,y+16,179);
       ctx.fillStyle='#ffdfa4';ctx.font='bold 15px Tahoma';
       ctx.fillText('฿ '+cost.toLocaleString(),x+7,y+34);
       ctx.fillStyle='#cad0d4';ctx.font='12px Arial';ctx.fillText('REF '+idx,x+121,y+33);
       labels.push(n%8,rows-1-Math.floor(n/8));
       const s=j<60?1:-1;
       b.setMatrixAt(n,new T.Matrix4().makeRotationY(-s*Math.PI/2).setPosition(s*4.01,.752+Math.floor(j%20/5)*.68,-3-Math.floor(j%60/20)*3.35+(j%5-2)*.56));
       data.push(k%20,19-Math.floor(k/20))
     });
     geo.setAttribute('tile57',new T.InstancedBufferAttribute(new Float32Array(data),2));
     geo.setAttribute('label57',new T.InstancedBufferAttribute(new Float32Array(labels),2));
     m.onBeforeCompile=sh=>{
       sh.uniforms.ink57={value:ink};
       sh.uniforms.rows57={value:rows};
       const shared='varying vec2 card57; varying vec3 local57; varying vec2 base57;\n';
       sh.vertexShader=shared+'attribute vec2 tile57; attribute vec2 label57;\n'+sh.vertexShader.replace('#include <uv_vertex>',`
         #include <uv_vertex>
         local57=position;card57=label57;base57=uv;
         vec2 f=label57.x<0.?uv:clamp((uv-vec2(.09,.183))/vec2(.82,.76),0.,1.);
         vMapUv=(tile57+.018+.964*f)/20.;
       `);
       sh.fragmentShader=shared+'uniform sampler2D ink57;uniform float rows57;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
         #include <map_fragment>
         if(card57.x>=0.){
           vec2 q=base57;
           vec3 carton=mix(vec3(.04,.068,.082),vec3(.25,.158,.091),step(4.,card57.x));
           vec3 tag=texture2D(ink57,(card57+vec2(q.x,clamp(q.y/.18,.02,.98)))/vec2(8.,rows57)).rgb;
           if(local57.z<.1299||q.y>.943||q.x<.09||q.x>.91)diffuseColor.rgb=carton;
           if(local57.z>.1299&&q.y<.18)diffuseColor.rgb=tag;
           if(abs(local57.y-.248)<.004)diffuseColor.rgb*=.21;
           if(abs(local57.y-.243)<.0016)diffuseColor.rgb=vec3(.68,.45,.22);
           diffuseColor.rgb*=.68+.32*smoothstep(-.275,-.235,local57.y);
         }
       `);
     };
     b.userData.stock=list;goods.push(b);group.add(b)
   }
 }
 const end=new T.Mesh(new T.BoxGeometry(.14,8,18),new T.MeshStandardMaterial({color:0x14352f}));end.position.set(END,4,3);root.add(end);
 const stop=label(root,'10 km   /   TERMINUS',END-.2,3.5,3,8,1.2);stop.rotation.y=-Math.PI/2;
 const wall=new T.Mesh(new T.BoxGeometry(.16,8,3),end.material);
 for(const s of [-1,1]){const m=wall.clone();m.position.set(first,4,3+s*7.5);root.add(m)}
 function remove(pool,i){
   const g=pool.get(i);pool.delete(i);if(!g)return;
   root.remove(g);g.traverse(m=>{
     if(m.userData.stock){const gi=goods.indexOf(m);if(gi>=0)goods.splice(gi,1);m.dispose();m.geometry.dispose();m.material.userData.ink.dispose();m.material.dispose()}
     if(m.userData.panorama){m.geometry.dispose();m.material.dispose()}
     if(m.userData.price){
       const key=m.material.userData.panel;
       if(!--m.material.userData.used){m.material.map.dispose();m.material.dispose();panels.delete(key)}
     }
     if(m.userData.temp||m.userData.unique)m.geometry.dispose();
     if(m.userData.unique){m.material.map?.dispose();m.material.dispose()}
   })
 }
 let retry=0;
 function load(pool,i,type){
   if(pool.has(i)||performance.now()<retry)return;
   const ticket=new T.Group();pool.set(i,ticket);
   asset(type).then(model=>{
     if(pool.get(i)!==ticket)return;
     const g=ticket;
     if(pool===pieces){
       for(let j=0;j<5;j++){const bay=model.clone();bay.position.x=j*20;g.add(bay)}
     }else g.add(model.clone());
     if(pool===pieces){
       g.position.set(first+100*i,0,3);
       if(i===0)names.forEach((n,k)=>{
         label(g,n,k*10+5,5.34,-8.46,5.9,.96);
         for(const side of [-1,1]){
           const x=k*10+5+side*3.46;
           label(g,n,x,3.39,-8.56,1.56,.35);
           if(k<3){
             const keys=[['CAROUSEL','PLAY'],['SKYLINE','SUITE'],['KARAOKE','LIVE']][k];
             for(let j=0;j<2;j++)label(g,keys[j],x,2.22-j*.37,-8.56,1.56,.35);
             label(g,'0'+(k+1),x,1.08,-8.56,.8,.24)
           }
         }
       });
       const board=label(g,'BOOK HALL   /   '+(i/10).toFixed(1)+' km',5,2.7,8.84,4,.7);
       board.rotation.y=Math.PI;
       // South windows look onto an illuminated city.
       city(g,true);
       if(i>0){const view=city(g,true);view.position.z=-10;view.rotation.y=0}
     }else{
       g.position.set(center(i),0,-6);
       if(type==='suite')city(g);
       if(i===0)asset('ride').then(model=>{
         if(pool.get(i)!==ticket)return;
         const ride=model.clone();ride.position.z=-7;g.add(ride);g.userData.ride=ride
       }).catch(console.warn);
       if(type==='play'||type==='studio')label(g,i===0?'PLAY   /   HARBORLAND':'STUDIO   /   KARAOKE',0,2.51,-12.62,5.6,1);
       if(type.startsWith('boutique')){populate(g,i);label(g,names[i],0,2.7,-12.7,6,1)}
     }
     root.add(g);g.userData.ready=true;
   }).catch(e=>{console.warn(e);remove(pool,i);retry=performance.now()+4000;flash('กำลังเชื่อมต่อโถงใหม่')})
 }
 const angle=()=>performance.now()*.00068;
 function update(on){
   const x=camera.position.x;root.visible=on&&x>470;
   const j=Math.floor((x-first)/100),k=bay(x);
   for(const i of pieces.keys())if(!root.visible||Math.abs(j-i)>1)remove(pieces,i);
   for(const i of rooms.keys())if(!root.visible||Math.abs(k-i)>3)remove(rooms,i);
   if(!root.visible)return;
   for(const [n,g] of pieces){
     for(const model of g.children)if(model.isGroup||model.isScene)model.visible=Math.abs(first+100*n+model.position.x+10-x)<84;
   }
   for(const g of rooms.values())if(g.userData.ride)g.userData.ride.rotation.y=angle();
   for(let i=Math.max(0,j-1);i<=Math.min(99,j+1);i++)load(pieces,i,i===0?'arcade':'skywalk');
   for(let i=Math.max(0,k-2);i<=Math.min(names.length-1,k+2);i++)load(rooms,i,['play','suite','studio'][i]||'boutique'+(i%3));
 }
 function blocked(x,y){
   const i=bay(x),dx=x-center(i),d=y-6;
   if(i>=names.length&&d>-.71)return true;
   if(d>-.71&&d<0&&Math.abs(dx)>2.2)return true;
   if(x>END-.36||!pieces.get(Math.floor(i/10))?.userData.ready||y< -11.58||d>12.46||x<560.35&&Math.abs(y+3)>5.68)return true;
   if(d<-.48){
     const u=(x-first)%20-10,h=Math.abs(y+3);
     return Math.abs(h-4.38)<.87&&u> -2.74&&u<2.1||h>8.06&&Math.abs((x-first+2.5)%5-2.5)<.68&&(y<0||Math.abs((x-first+5)%10-5)<.68)
   }
   if(Math.abs(dx)>4.5||!rooms.get(i)?.userData.ready||d<.48&&Math.abs(dx)>1.72)return true;
   switch(i){
     case 1:return dx<-.97&&d>3.54&&d<10.02||dx>3.4&&d>4&&d<10||dx>.85&&d>9.75&&d<11.95;
     case 0:if(Math.hypot(dx,d-7)<2.26)return true;
     case 2:return Math.abs(dx)>2.53&&d>1.78&&d<10.6;
     default:return Math.abs(dx)>3.56||Math.abs(dx)>2.47&&d>10.8||
       Math.abs(Math.abs(dx)-1.68)<.67&&Math.abs(d-4.75-Math.sign(dx)*(i%3)*1.27)<1.23||Math.abs(dx)<2.36&&Math.abs(d-10.95)<1;
   }
 }
 function pick(ray){
   const i=bay(camera.position.x);
   if(i<3||i>=names.length)return null;
   const hit=ray.intersectObjects(goods.filter(m=>m.parent===rooms.get(i)),false)[0];if(!hit)return null;
   const {idx,window:poster}=hit.object.userData.stock[hit.instanceId];if(!!poster!==(-camera.position.z<6))return null;return {o:{idx},it:stock.items[idx],avenue:'sky57'}
 }
 function room(x,y){return x>=first&&bay(x)<names.length&&y>6?bay(x):-1}
 function map(ctx,x,y,yaw){
   ctx.fillStyle='#102c31';ctx.fillRect(0,0,420,300);
   ctx.font='14px Tahoma';ctx.fillStyle='#fff';ctx.fillText('3F   /   '+((x-560)/1000).toFixed(2)+' km    ←   Book Hall',14,26);
   for(let i=bay(x)-3;i<=bay(x)+3;i++)if(i>=0&&i<names.length){
     let a=210+(center(i)-x)*6;
     ctx.fillStyle='#386961';ctx.fillRect(a-28,57,56,83);
     ctx.fillStyle='#ffdb98';ctx.fillText(names[i],a-26,90,52)
   }
   ctx.save();ctx.translate(210,140+(6-y)*6);ctx.rotate(-yaw);ctx.fillStyle='#fff';ctx.fillText('➤',-5,4);ctx.restore()
 }
 return {angle,hasRide:i=>!!rooms.get(i)?.userData.ride,update,blocked,pick,map,room,names,center,bay,goods};
}
