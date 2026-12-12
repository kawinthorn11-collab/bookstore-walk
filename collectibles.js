import * as T from 'three';
export const editions=[
  {x:3,id:'Fox',title:'Fox · PixelMannen',key:'p410001',credit:'PixelMannen / tomkranis / AsoboStudio / scurest · CC0 + CC BY 4.0'},
  {x:17,id:'ToyCar',title:'Toy Car · Guido Odendahl',key:'p410002',credit:'Guido Odendahl / Eric Chadwick · CC0'}
];
export function collectors(scene,loader){
 const models=new Map();
 function load(row){
   if(!models.has(row.id))models.set(row.id,loader.loadAsync('./atelier/'+row.id+'.glb').then(({scene:model})=>{
     const bounds=new T.Box3().setFromObject(model),v=bounds.getSize(new T.Vector3());
     const k=1.88/Math.max(v.x,v.y,v.z);
     const group=new T.Group();group.add(model);
     model.position.sub(bounds.getCenter(new T.Vector3()));model.position.y+=v.y/2;
     group.scale.setScalar(k);group.rotation.y=1.05;
     group.position.set(row.x,-5.13,16.5);group.userData.edition=row;
     const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
     const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
     gradient.addColorStop(0,'rgba(32,18,6,.69)');gradient.addColorStop(.48,'rgba(42,23,10,.31)');gradient.addColorStop(1,'rgba(42,23,10,0)');
     ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
     const shadow=new T.Mesh(new T.PlaneGeometry(v.x*1.32,v.z*1.27),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
     shadow.rotation.x=-Math.PI/2;shadow.position.y=.006/k;shadow.raycast=()=>{};group.add(shadow);
     row.mesh=group;scene.add(group);return group;
   }).catch(e=>{models.delete(row.id);console.warn(e)}));
 }
 function update(p,enabled){
   for(const row of editions){
     const near=enabled&&Math.hypot(p.x-row.x,p.z-16.5)<17;
     if(near)load(row);
     if(row.mesh)row.mesh.visible=near;
   }
 }
 function pick(ray){
   return editions.find(row=>row.mesh?.visible&&ray.intersectObject(row.mesh,true).length);
 }
 return {pick,update,editions};
}
