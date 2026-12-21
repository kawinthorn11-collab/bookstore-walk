import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import islands from './atelier/islands.js';
const depth=14;
export function extendFood(l){
 const h=l.halls.find(h=>h.name==='food');
 h.y0-=depth;h.y1-=depth;
 for(const s of l.stalls)if(s.name.startsWith('fc')){s.y0-=depth;s.y1-=depth}
 for(const s of l.seats)if(s[0]>-10&&s[0]<30&&s[1]<-6&&(s[3]||0)===0)s[1]-=depth;
 for(const g of l.lights)if(g.x0===-9.1&&g.z>0)g.y0-=depth;
 l.lights.push({x0:-8.5,dx:3.1,nx:13,y0:-18.5,dy:2.75,ny:5,z:5.73});
 l.bounds[1]-=depth;
 l.outside.push([-36,-40,-10,-26],[30,-40,60,-26]);
 l.solids=l.solids.filter(([x,y])=>!(y===-4.2||x===6&&y===-6.15));
 for(const b of l.solids){
   if(b[0]>=-10&&b[2]<=30&&b[1]<-6.2){b[1]-=depth;b[3]-=depth}
   else if((b[0]===-10.15||b[0]===29.85)&&b[1]===-26)b[1]-=depth;
 }
 for(const x of [-9.22,29.22])for(const y of [-10.8,-15.2])l.solids.push([x-.51,y-.51,x+.51,y+.51]);
 l.solids.push([-22,-4.2,-9.94,-1.8],...islands.map(([x,y])=>[x-2.19,y-.595,x+2.19,y+.595]));
}
export function remapFood(mesh){
 let root=mesh;
 while(root.parent?.parent)root=root.parent;
 const name=root.name.replaceAll('.','');
 if(/^(Corridor|Rail|Rail00[123]|Wall019|RailPlanters|XCascade|XBanner001|Txt33[34])$/.test(name))return false;
 if(!/^(Fc|Cylinder|Stall|Txt|Hang|CeilF|DLF|Wall036|FloorF|XTreeS|potted_plant)/.test(name))return true;
 const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();
 const b=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld),c=b.getCenter(new T.Vector3());
 if(c.x>=-10&&c.x<=30&&c.z>6.2&&c.z<26.2&&b.min.y>=-.2&&b.max.y<4.8)
   mesh.matrixWorld.elements[14]+=depth;
 return true;
}
// Two independently picked faces per unit. Only nearby islands use full resolution.
export function bazaar(scene,load,circleIslands=null){
 const names=['Apple Central World','Starbucks','Bonchon','Ros Niyom · Snacks','S&P Bakery','Ginger Farm Kitchen','SEE FAH','NARA Thai Cuisine','Ros Prod','Hua Seng Hong','Ros Niyom · Noodles','Ros Niyom · Thai'];
 const shops=circleIslands
   ? circleIslands.map(ci=>({id:901+ci.srcIndex,name:names[ci.srcIndex]||'Food',x:ci.x,z:-ci.y,rot:ci.rot,island:true}))
   : islands.map(([x,z],i)=>({id:901+i,name:names[i],x,z:-z,rot:0,island:true}));
 async function islandRows(shop){return shop.products??=await load(shop.id)}
 const active=new Map();
 async function assemble(shop,slot){
   const rows=await islandRows(shop);
   if(!rows.length||active.get(shop)!==slot)return;
   const photo=document.createElement('canvas');photo.width=2048;photo.height=896;
   const ctx=photo.getContext('2d');
   await Promise.allSettled(rows.map(async (item,i)=>{
     const x=i%4*512,y=i<4?0:448;
     ctx.fillStyle='#12383b';ctx.fillRect(x,y,512,448);
     try{
       const im=new Image();im.src=item.display;await im.decode();
       if(im.width&&im.height){
         const scale=Math.min(488/im.width,331/im.height);
         ctx.drawImage(im,x+256-im.width*scale/2,y+176-im.height*scale/2,im.width*scale,im.height*scale);
       }
     }catch{}
     ctx.textAlign='center';ctx.font='bold 27px Tahoma';ctx.fillStyle='#fff';ctx.fillText(item.name,x+256,y+381,486);
     ctx.fillStyle='#ffdfad';ctx.fillText('฿'+item.price.toLocaleString(),x+256,y+421)
   }));
   if(active.get(shop)!==slot)return;
   const tiles=[];
   for(let i=0;i<rows.length;i++){
     const j=i%4,s=i<4?1:-1,x=j*512,y=i<4?0:448;
     const g=new T.BoxGeometry(.935,.817,.032),uv=g.attributes.uv;
     for(let k=0;k<uv.count;k++){
       const edge=k<16;
       uv.setXY(k,(x+(edge?1:3+506*uv.getX(k)))/2048,1-(y+(edge?1:445-442*uv.getY(k)))/896)
     }
     g.rotateY(s>0?0:Math.PI);
     g.translate((j-1.5)*.98*s,1.713,s*.09);
     tiles.push(g)
   }
   const mat=new T.MeshStandardMaterial({roughness:.39,emissive:0xffefd4,emissiveIntensity:.32});
   const mesh=new T.Mesh(mergeGeometries(tiles),mat);
   for(const g of tiles)g.dispose();
   mesh.position.set(shop.x,0,shop.z);mesh.rotation.y=shop.rot||0;mesh.userData.island=shop;
   Object.assign(slot,{mesh,photo});quality(slot,slot.close);scene.add(mesh)
 }
 function quality(slot,close){
   const mat=slot.mesh.material;
   let source=slot.photo;
   if(!close){
     source=document.createElement('canvas');source.width=512;source.height=224;
     source.getContext('2d').drawImage(slot.photo,0,0,512,224)
   }
   mat.map?.dispose();
   mat.map=mat.emissiveMap=new T.CanvasTexture(source);
   mat.map.colorSpace=T.SRGBColorSpace;mat.map.anisotropy=4;if(!close)window.__bwReleaseCPU?.(mat.map);slot.close=close
 }
 function update(p,enabled){
   for(const shop of shops){
     const slot=active.get(shop),d=Math.hypot(p.x-shop.x,p.z-shop.z);
     if(enabled&&d<(slot?54:46)){
       if(!slot){
         const next={close:d<6};active.set(shop,next);
         assemble(shop,next).catch(e=>{console.warn(e);setTimeout(()=>{if(active.get(shop)===next)active.delete(shop)},8000)})
       }else if(slot.mesh&&slot.close!==(d<(slot.close?7:6)))quality(slot,!slot.close)
     }else if(slot){
       const m=slot.mesh;active.delete(shop);
       if(m){scene.remove(m);m.material.map.dispose();m.material.dispose();m.geometry.dispose()}
     }
   }
 }
 function pick(ray){
   const hit=ray.intersectObjects(Array.from(active.values(),v=>v.mesh).filter(Boolean),false)[0];
   // Sample on the counter or menu above it.
   const {origin,direction}=ray.ray;
   for(const [shop,slot] of active){
     if(!slot.mesh)continue;
     const side=Math.sign(origin.z-shop.z);
     if(direction.z*side>=0)continue;
     const d=(shop.z+side*.36-origin.z)/direction.z;
     if(d<ray.near||d>Math.min(ray.far,hit?.distance??3.2,3.2))continue;
     const y=origin.y+d*direction.y,x=(origin.x+d*direction.x-shop.x)*side;
     const j=Math.round(x/.98+1.5);
     if(y>=1.03&&y<=1.33&&j>=0&&j<4&&Math.abs(x-(j-1.5)*.98)<.22)
       {const item=shop.products[j+(side>0?0:4)];if(item)return {shop,item}}
   }
   if(!hit)return;
   const shop=hit.object.userData.island,index=Math.floor(hit.faceIndex/12);
   if((ray.ray.origin.z-shop.z)*(index<4?1:-1)<=0)return;
   return {shop,item:shop.products[index]}
 }
 return {update,pick,shops};
}

// Local area-light approximation for the L3 fit-out. Runs on the fixtures only.
export function arcadeLighting(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(vWP.y>.025 && vWP.z>6. && vWP.z<20. && abs(vWP.x-10.)<20.){
     float heightL3=vWP.y;
     vec2 unitP=abs(vec2(mod(vWP.x-10.,6.68)-3.34,abs(vWP.z-13.)-4.35));
     float gain=.84;
     float lightL3=0.;
     if(unitP.x<2.24 && unitP.y<.75 && heightL3<3.62){
       float stripL3=abs(heightL3-.15);
       float offsetL3=abs(unitP.x-.98*floor(unitP.x/.98)-.49);
       gain=.57+.46*smoothstep(.0,.7,heightL3);
       if(heightL3<.92){
         gain*=1.-.42*smoothstep(.68,.92,heightL3);
         lightL3=.64*exp(-13.*stripL3);
       }else if(heightL3<1.04){
         vec2 sampleDelta=vec2(offsetL3,unitP.y-.36);
         gain*=.62+.38*smoothstep(.08,.27,length(sampleDelta));
         lightL3=.48*exp(-5.*abs(unitP.y-.21));
       }else{
         lightL3=.63*exp(-3.2*abs(heightL3-1.16))+.28*exp(-5.*abs(heightL3-2.53));
       }
     }else if(heightL3>4.){
       float shaft=1.-smoothstep(1.6,3.6,abs(vWP.z-13.));
       gain=.60+.4*shaft;
       lightL3=.18*shaft;
     }
     outgoingLight=(outgoingLight-totalEmissiveRadiance)*gain+totalEmissiveRadiance
       +vec3(1.,.714,.405)*lightL3*(diffuseColor.rgb+.032);
   }else if(vWP.z>36.9 && vWP.y>0.){
     float kitchenX=abs(mod(vWP.x+9.3,4.8)-2.4);
     float falloff=abs(kitchenX-1.45);
     float lamp=exp(-2.7*falloff*falloff-1.5*abs(vWP.y-1.49));
     float edge=exp(-5.6*abs(vWP.y-.94));
     outgoingLight=(outgoingLight-totalEmissiveRadiance)*(.56+.34*smoothstep(0.,1.,vWP.y))
       +totalEmissiveRadiance+(diffuseColor.rgb+.05)*vec3(1.,.64,.28)*(.8*lamp+.68*edge);
   }
   #include <opaque_fragment>`);
}
