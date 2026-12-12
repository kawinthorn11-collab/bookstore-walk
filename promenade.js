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
 for(const x of [-9.22,29.22])for(const y of [-10.8,-15.2])l.solids.push([x-.51,y-.51,x+.51,y+.51]);
 l.bounds[1]-=depth;
 l.outside.push([-36,-40,-10,-26],[30,-40,60,-26]);
 l.solids=l.solids.filter(([x,y])=>!(y===-4.2||x===6&&y===-6.15));
 for(const b of l.solids){
   if(b[0]>=-10&&b[2]<=30&&b[1]<-6.2){b[1]-=depth;b[3]-=depth}
   else if((b[0]===-10.15||b[0]===29.85)&&b[1]===-26)b[1]-=depth;
 }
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
export function bazaar(scene,load){
 const shops=islands.map(([x,z],i)=>({id:801+i,name:['Atelier','Tailoring','Style','Accessories','Studio','Objects','Porcelain','Tableware','Design','Decor','Lifestyle','Taste'][i],x,z:-z,island:true}));
 async function islandRows(shop){
   if(shop.products)return shop.products;
   if(shop.id===812){
     const dishes=await Promise.all([501,502,701,702].map(load));
     return shop.products=dishes.flat().filter(a=>a.id>=100).slice(0,30)
   }
   const rows=await load(shop.id);
   return shop.products=shop.id===811?[...rows,...(await load(402)).filter(a=>a.id>=100).slice(0,30-rows.length)]:rows
 }
 const active=new Map();
 async function assemble(shop,slot){
   const photo=new Image();photo.src=new URL('./editions53/stand'+shop.id+'.webp',import.meta.url).href;
   const [rows]=await Promise.all([islandRows(shop),photo.decode()]);
   if(active.get(shop)!==slot)return;
   const tiles=[];
   for(let i=0;i<rows.length;i++){
     const j=i%15,s=i<15?1:-1,x=(j%5)*320,y=Math.floor(i/5)*256;
     const g=new T.BoxGeometry(.764,.477,.19),uv=g.attributes.uv;
     for(let k=0;k<uv.count;k++){
       const edge=k<16;
       uv.setXY(k,(x+(edge?1:2+316*uv.getX(k)))/1600,1-(y+(edge?1:254-252*uv.getY(k)))/1536)
     }
     g.rotateY(s>0?0:Math.PI);
     g.translate((j%5-2)*.82*s,1.876-Math.floor(j/5)*.55,s*.35);
     tiles.push(g)
   }
   const mat=new T.MeshStandardMaterial({roughness:.39,emissive:0xffefd4,emissiveIntensity:.22});
   const mesh=new T.Mesh(mergeGeometries(tiles),mat);
   for(const g of tiles)g.dispose();
   mesh.position.set(shop.x,0,shop.z);mesh.userData.island=shop;
   Object.assign(slot,{mesh,photo});quality(slot,slot.close);scene.add(mesh)
 }
 function quality(slot,close){
   const mat=slot.mesh.material;
   let source=slot.photo;
   if(!close){
     source=document.createElement('canvas');source.width=400;source.height=384;
     source.getContext('2d').drawImage(slot.photo,0,0,400,384)
   }
   mat.map?.dispose();
   mat.map=mat.emissiveMap=new T.CanvasTexture(source);
   mat.map.colorSpace=T.SRGBColorSpace;mat.map.anisotropy=4;slot.close=close
 }
 function update(p,enabled){
   for(const shop of shops){
     const slot=active.get(shop),d=Math.hypot(p.x-shop.x,p.z-shop.z);
     if(enabled&&d<(slot?41:37)){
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
   if(!hit)return;
   const shop=hit.object.userData.island,index=Math.floor(hit.faceIndex/12);
   if((ray.ray.origin.z-shop.z)*(index<15?1:-1)<=0)return;
   return {shop,item:shop.products[index]}
 }
 return {update,pick,shops};
}
