import * as T from 'three';
// One immutable set of buffers per ornament, shared across streamed floors.
const pending=new Map();
export function frame(loader,name,finish){
 if(!pending.has(name)){
  pending.set(name,loader.loadAsync('./conservatory/'+name+'.glb').then(({scene})=>{
   scene.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(/Fern|Leaf|Lime/.test(m.name))m.side=T.DoubleSide;
    m.envMapIntensity=1.4;
    finish(m,/Verdigris|Iron/.test(m.name)?'plaster':undefined);
    o.userData.shared58=true;
   });
   return scene
  }).catch(e=>{pending.delete(name);throw e}));
 }
 return pending.get(name)
}
export function mount(model,parent,x,y,z,width=1,height=1,yaw=0){
 const g=model.clone();g.position.set(x,y,z);g.scale.set(width,height,1);g.rotation.y=yaw;parent.add(g);return g;
}
