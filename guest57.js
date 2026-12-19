import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
let asset;
const skins=[0xf9ceb0,0xd99c7b,0xb37556,0x875336,0x563525];
const hair=[0x211a18,0x5a3927,0x976142,0xc69e66,0x542635,0x474157,0xaca097,0x272e40,0x734436,0x432522];
export function normalizeLook(a){
 return [120,100,5,0x1000000,0x1000000,0x1000000].map((limit,i)=>Number.isInteger(a?.[i])&&a[i]>=0&&a[i]<limit?a[i]:[0,0,1,0x184f46,0x263754,0xede1c8][i]);
}
export function guest(){
 const root=new T.Group(),swing=[];
 let look,model,old;
 const ready=(asset??=new GLTFLoader().loadAsync('./conservatory/guest62.glb?v=62').catch(e=>{asset=null;throw e})).then(g=>{
   model=g.scene.clone();root.add(model);
   model.traverse(o=>{
     if(!o.isMesh)return;
     o.material=o.material.clone();
     if(o.material.name==='Hair'){o.material.side=T.DoubleSide;o.material.roughness=.66}
     if(o.name==='Portrait'){
       o.geometry=o.geometry.clone();
       o.userData.rest=o.geometry.attributes.position.array.slice();
     }
     if(/^Pant[01]$/.test(o.name)){
       o.geometry=o.geometry.clone();o.geometry.translate(0,-.83,0);o.position.y=.83;
     }
     if(/^(Sleeve|Wrist|Palm|Pant[01]|Sole[01])/.test(o.name))swing.push([o,o.position.clone(),o.name.endsWith('1')?1:-1,/^(Pant[01]|Sole[01])/.test(o.name)]);
   });
   dress(look);
 });
 function dress(a){
   look=normalizeLook(a);
   if(!model||old===look.join())return;
   old=look.join();
   const [face,cut,skin,Top,Bottom,Shoe]=look;
   const variant=cut%10, tone={Skin:skins[skin],Hair:hair[Math.floor(cut/10)],Top,Bottom,Shoe};
   model.traverse(o=>{
     if(!o.isMesh)return;
     const key=o.material.name;
     if(key in tone)o.material.color.setHex(tone[key]);
     if(o.name==='Portrait'){
       const attr=o.geometry.attributes.position,src=o.userData.rest;
       for(let i=0;i<src.length;i+=3){
         const x=src[i],y=src[i+1],z=src[i+2];
         const bell=(c,r)=>Math.exp(-(((y-c)/r)**2));
         attr.array[i]=x*(1.+.045*(face%5-2)*bell(1.556,.046)+.041*(Math.floor(face/5)%4-1.5)*bell(1.604,.026));
         attr.array[i+1]=y-.005*(Math.floor(face/20)%3-1)*bell(1.51,.026);
         attr.array[i+2]=z-(face>=60?.006:0)*bell(1.59,.015)*Math.exp(-((x/.019)**2));
       }
       attr.needsUpdate=true;o.geometry.computeVertexNormals();
     }
     if(o.name==='Bun')o.visible=[2,5,8].includes(variant);
     if(o.name==='Long'){o.visible=[1,3,6,7,9].includes(variant);o.scale.y=[.18,.13,.18,.18,.18,.18,.24,.16,.18,.205][variant]}
     if(o.name.startsWith('Sweep'))o.visible=o.name==='Sweep'+variant;
     if(o.name==='Crown')o.scale.y=.076+.003*(variant%5);
   });
 }
 function walk(t,speed,hold=false){
   for(const [o,base,s,leg] of swing){
     const angle=(!leg&&hold)?1.05:s*(leg?1:-1)*Math.sin(t*8)*Math.min(.36,speed*.135);
     const h=leg?.83:1.36;
     o.rotation.x=angle;o.position.y=h+(base.y-h)*Math.cos(angle);
     o.position.z=base.z+(base.y-h)*Math.sin(angle);
   }
 }
 return {root,ready,dress,walk,release(){model?.traverse(o=>{if(o.isMesh){for(const m of [].concat(o.material||[]))m?.dispose();if(o.userData.rest||/^Pant[01]$/.test(o.name))o.geometry?.dispose()}})}};
}
export function wardrobePreview(container){
 const avatar=guest(),renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setSize(320,400);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,.8,.01,6);
 const key=new T.DirectionalLight(0xffedd8,2.5);key.position.set(-2,3,-4);
 scene.add(avatar.root,key,new T.HemisphereLight(0xe6f3ff,0xd6baa0,1.7));
 renderer.domElement.className='mannequin';container.append(renderer.domElement);
 let active=true,lost=false,lastArgs=null;
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
 renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;if(active&&lastArgs)draw(...lastArgs)});
 function draw(look,zoom,turn){
   lastArgs=[look,zoom,turn];
   avatar.dress(look);
   cam.position.set(0,zoom?1.6:1,zoom?-.81:-3.66);
   cam.lookAt(0,zoom?1.59:.9,0);avatar.root.rotation.y=turn;
   avatar.ready.then(()=>{if(active&&!lost)renderer.render(scene,cam)}).catch(()=>{container.textContent='โหลดตัวละครไม่ได้ กรุณาเปิดใหม่'});
 }
 return {draw,stop(){active=false;renderer.dispose();renderer.forceContextLoss();avatar.release()}};
}
