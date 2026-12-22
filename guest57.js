import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
let asset;
const skins=[0xf9ceb0,0xd99c7b,0xb37556,0x875336,0x563525];
const hair=[0x211a18,0x5a3927,0x976142,0xc69e66,0x542635,0x474157,0xaca097,0x272e40,0x734436,0x432522];
export function normalizeLook(a){
 return [120,100,5,0x1000000,0x1000000,0x1000000].map((limit,i)=>Number.isInteger(a?.[i])&&a[i]>=0&&a[i]<limit?a[i]:[0,0,1,0x184f46,0x263754,0xede1c8][i]);
}

// Clone a glTF scene that contains SkinnedMeshes: skinned meshes need their skeleton re-bound to the *cloned* bones
// (plain Object3D.clone keeps pointing at the source skeleton, so every clone would share one body's pose).
function cloneSkinned(src){
 const model=src.clone(true);
 const byName=new Map();
 model.traverse(o=>{if(o.isBone||o.name)byName.set(o.name,o)});
 const skCache=new Map();
 model.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const os=o.skeleton;
  let ns=skCache.get(os.uuid);
  if(!ns){
   const bones=os.bones.map(b=>byName.get(b.name)||b);
   ns=new T.Skeleton(bones,os.boneInverses.map(m=>m.clone()));
   skCache.set(os.uuid,ns);
  }
  const bm=o.bindMatrix.clone();
  o.bind(ns,bm);
 });
 return model;
}

// Materials are shared across every character (keyed by source material + tint) instead of cloned per bot/mesh:
// 20 skinned customers keep one small material set, less memory churn and far fewer shader state changes at boot.
const MAT_CACHE=new Map();
const MAT_TWEAK={Hair:{side:T.DoubleSide,roughness:.62},Jacket:{side:T.DoubleSide,roughness:.84},Skirt:{side:T.DoubleSide,roughness:.82},Top:{side:T.DoubleSide},Bottom:{side:T.DoubleSide}};
function matFor(src,hex){
 const key=src.uuid+'|'+(hex??'b');
 let m=MAT_CACHE.get(key); if(m)return m;
 m=src.clone();
 const tw=MAT_TWEAK[src.name]; if(tw)Object.assign(m,tw);
 if(hex!=null)m.color.setHex(hex);
 MAT_CACHE.set(key,m); return m;
}
export function guest(){
 const root=new T.Group(),swing=[];
 let look,model,old,released=false;
 let bones={}, poseArgs=[0,0,false], modelOffset=new T.Group();
 root.add(modelOffset);
 const ready=(asset??=new GLTFLoader().loadAsync('./conservatory/guest63.glb?v=102')
   .catch(()=>new GLTFLoader().loadAsync('./conservatory/guest62.glb?v=102'))
   .catch(e=>{asset=null;throw e})).then(g=>{
   if(released)return;
   model=cloneSkinned(g.scene);
   modelOffset.add(model);
   model.traverse(o=>{
     if(o.isMesh||o.isSkinnedMesh){
       if(/^Portrait/.test(o.name)){
         o.geometry=o.geometry.clone();
         o.userData.rest=o.geometry.attributes.position.array.slice();
       }
     }
     if(o.isBone)bones[o.name]=o;
   });
   setupPose();
   dress(look);
   applyPose(...poseArgs);
 });

 // ---- pose: 24 animated bones out of the 206-bone skeleton
 const ANIM=['root','hips','spine1','spine2','chest','neck','head','shoulder.L','shoulder.R','upperarm.L','upperarm.R','forearm.L','forearm.R','hand.L','hand.R','thigh.L','thigh.R','shin.L','shin.R','foot.L','foot.R','toe.L','toe.R'];
 const E={};
 function boneOf(n){return bones[n]||bones[n.replace(/\./g,'')]||bones[n.replace(/\./g,'_')]||null;}
 function setupPose(){
   for(const n of ANIM){
     const b=boneOf(n); if(!b)continue;
     const rest=b.quaternion.clone();
     const inv=rest.clone().invert();
     E[n]={b,rest,ax:new T.Vector3(1,0,0).applyQuaternion(inv).normalize(),ay:new T.Vector3(0,1,0).applyQuaternion(inv).normalize(),az:new T.Vector3(0,0,1).applyQuaternion(inv).normalize()};
     b.quaternion.copy(rest);
   }
 }
 const _q=new T.Quaternion(), _v=new T.Vector3();
 function rot(n,axis,ang){const e=E[n];if(!e)return;const ax=axis==='x'?e.ax:axis==='y'?e.ay:e.az;_q.setFromAxisAngle(ax,ang);e.b.quaternion.copy(e.rest).multiply(_q);}
 function applyPose(t,speed,hold){
   poseArgs=[t,speed,hold];
   if(!model||!E.head)return;
   for(const n in E)E[n].b.quaternion.copy(E[n].rest);
   const sp=Math.max(0,speed||0);
   if(sp<.06){
     const idle=Math.sin(t*1.6)*.012;
     rot('chest','x',idle*.6); rot('spine2','x',idle*.35); rot('head','z',Math.sin(t*.55)*.025); rot('neck','z',Math.sin(t*.55)*.015);
     rot('upperarm.L','x',.04+idle*.5); rot('upperarm.R','x',.04+idle*.5);
     rot('forearm.L','x',.14); rot('forearm.R','x',.14);
     if(hold){rot('upperarm.L','x',.52);rot('upperarm.R','x',.52);rot('forearm.L','x',1.05);rot('forearm.R','x',1.05);rot('head','x',.16);}
     modelOffset.position.y=0;
     return;
   }
   const ph=t*8, sn=Math.sin(ph), cs=Math.cos(ph), rate=Math.min(1,sp/1.3);
   const stride=Math.min(.55,.06+sp*.17), knee=Math.min(.8,.12+sp*.2), arm=Math.min(.5,stride*.66);
   // torso: gentle forward lean + counter twist, head stays level
   rot('hips','x',-.02*rate); rot('hips','z',sn*.05*rate);
   rot('spine1','x',.035+.012*cs*rate); rot('spine2','z',-sn*.045*rate); rot('chest','z',sn*.075*rate);
   rot('neck','z',-sn*.055*rate); rot('head','z',-sn*.035*rate); rot('head','x',.015-.02*cs*rate);
   // legs
   rot('thigh.L','x',stride*sn); rot('thigh.R','x',-stride*sn);
   rot('shin.L','x',-knee*Math.max(0,Math.cos(ph-.35))); rot('shin.R','x',-knee*Math.max(0,Math.cos(ph+Math.PI-.35)));
   rot('foot.L','x',stride*.55*Math.sin(ph+.6)); rot('foot.R','x',-stride*.55*Math.sin(ph+.6));
   rot('toe.L','x',-.12*Math.max(0,-sn)*rate); rot('toe.R','x',-.12*Math.max(0,sn)*rate);
   // arms swing opposite to legs, elbows follow
   const armL=.04+arm*sn*-1, armR=.04+arm*sn;
   rot('upperarm.L','x',armL); rot('upperarm.R','x',armR);
   rot('upperarm.L','z',-.03*rate); rot('upperarm.R','z',.03*rate);
   rot('forearm.L','x',.2+.3*Math.max(0,-sn)*rate); rot('forearm.R','x',.2+.3*Math.max(0,sn)*rate);
   rot('hand.L','x',.05); rot('hand.R','x',.05);
   // vertical bob
   modelOffset.position.y=-.02*Math.abs(sn)*rate;
   if(hold){
     rot('upperarm.L','x',.52); rot('upperarm.R','x',.52); rot('forearm.L','x',1.02); rot('forearm.R','x',1.02);
     rot('hand.L','x',.25); rot('hand.R','x',.25); rot('head','x',.17); rot('neck','x',.06);
     modelOffset.position.y*=.35;
   }
 }

 function dress(a){
   look=normalizeLook(a);
   if(!model||old===look.join())return;
   old=look.join();
   const [face,cut,skin,Top,Bottom,Shoe]=look;
   const variant=cut%10;
   const topC=new T.Color(Top), botC=new T.Color(Bottom);
   const jacket=new T.Color(Top).lerp(botC,.38).multiplyScalar(.72).getHex();
   const hsl={}; topC.getHSL(hsl);
   const trim=new T.Color().setHSL((hsl.h+.52)%1,.46,.58).getHex();
   const skirtCol=new T.Color().setHSL((hsl.h+.06)%1,.28,.72).getHex();
   const tone={Skin:skins[skin],Hair:hair[Math.floor(cut/10)],Top,Bottom,Shoe,Jacket:jacket,Trim:trim,Skirt:skirtCol};
   model.traverse(o=>{
     const base=(o.name||'').replace(/_\d+$/,'');
     const sw=/^Sweep(\d+)/.exec(base);
     if(sw)o.visible=(+sw[1])===variant;
     if(base==='Bun')o.visible=[2,5,8].includes(variant);
     if(base==='Long')o.visible=[1,3,6,7,9].includes(variant);
     if(base==='Skirt')o.visible=[2,5,8].includes(variant);
     if(base==='Jacket')o.visible=![8,9].includes(variant);
     if(!(o.isMesh||o.isSkinnedMesh))return;
     const srcs=o.userData.bm||(o.userData.bm=[].concat(o.material||[]));
     if(srcs.length){
       const mapped=srcs.map(sm=>matFor(sm,(sm.name in tone)?tone[sm.name]:null));
       o.material=Array.isArray(o.material)?mapped:mapped[0];
     }
     if(/^Portrait/.test(o.name)){
       const attr=o.geometry.attributes.position, src=o.userData.rest; if(!src)return;
       for(let i=0;i<src.length;i+=3){
         const x=src[i],y=src[i+1],z=src[i+2];
         const bell=(c,r)=>Math.exp(-(((y-c)/r)**2));
         attr.array[i]=x*(1+.045*(face%5-2)*bell(1.556,.046)+.041*(Math.floor(face/5)%4-1.5)*bell(1.604,.026));
         attr.array[i+1]=y-.005*(Math.floor(face/20)%3-1)*bell(1.51,.026);
         attr.array[i+2]=z-(face>=60?.006:0)*bell(1.59,.015)*Math.exp(-((x/.019)**2));
       }
       attr.needsUpdate=true; o.geometry.computeVertexNormals();
     }
   });
 }
 function visChain(){let o=root;while(o){if(o.visible===false)return false;o=o.parent;}return true;}
 function walk(t,speed,hold=false){if(model&&!visChain())return;applyPose(t,speed,hold);}
 function release(){
   released=true;
   if(!model)return;
   // materials + geometry are shared/cached across characters, so only drop what this instance cloned
   model.traverse(o=>{if((o.isMesh||o.isSkinnedMesh)&&o.userData.rest)o.geometry?.dispose?.();});
 }
 return {root,ready,dress,walk,release};
}
export function wardrobePreview(container){
 const avatar=guest(),renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setSize(320,400);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,.8,.01,6);
 const key=new T.DirectionalLight(0xffedd8,2.5);key.position.set(-2,3,-4);
 scene.add(avatar.root,key,new T.HemisphereLight(0xe6f3ff,0xd6baa0,1.7));
 renderer.domElement.className='mannequin';container.append(renderer.domElement);
 let active=true,lost=false,lastArgs=null;
 const onLost=e=>{e.preventDefault();lost=true};
 const onRestored=()=>{lost=false;if(active&&lastArgs)draw(...lastArgs)};
 renderer.domElement.addEventListener('webglcontextlost',onLost);
 renderer.domElement.addEventListener('webglcontextrestored',onRestored);
 function draw(look,zoom,turn){
   lastArgs=[look,zoom,turn];
   avatar.dress(look);
   cam.position.set(0,zoom?1.6:1,zoom?-.81:-3.66);
   cam.lookAt(0,zoom?1.59:.9,0);avatar.root.rotation.y=turn;
   avatar.ready.then(()=>{if(active&&!lost)renderer.render(scene,cam)}).catch(()=>{if(active)container.textContent='โหลดตัวละครไม่ได้ กรุณาเปิดใหม่'});
 }
 return {draw,stop(){active=false;renderer.domElement.removeEventListener('webglcontextlost',onLost);renderer.domElement.removeEventListener('webglcontextrestored',onRestored);renderer.domElement.remove();renderer.dispose();renderer.forceContextLoss();avatar.release()}};
}
