import {uniqueUnits} from './destinations60.js';
import {frame as loadFrame58,mount as mount58} from './conservatory.js';
import editions from './reading/editions.js';
import * as T from 'three';
const BASE=500,dist=Math.hypot;
const floors=['B2','B1','L1','L2','L3','L4','L5','L6','L7','L8'];
function inside(ring,x,y){
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }
  return yes;
}
function near([a,b,c,d],x,y){
  const dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  return dist(x-a-dx*t,y-b-dy*t)<.27;
}
const rect=(x,y,w,h)=>[x-w,y-h,x+w,y+h];
function label(t,w){
  const c=document.createElement('canvas');c.width=512;c.height=100;
  const g=c.getContext('2d');g.fillStyle='#112d2c';g.fillRect(0,0,512,100);g.fillStyle='#f7dfae';g.fillRect(10,89,492,2);
  g.font='600 43px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff8e9';g.fillText(t,256,48,484);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.Mesh(new T.PlaneGeometry(w,Math.min(.91,w*.25)),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
}
function prepare(data){
 const listed=uniqueUnits(data);
 const index=new Map();
 for(const [f,level] of Object.entries(data.levels)){
   level.obstacles=[];
   for(const u of level.units){
     u.f=f;
     for(const id of u.ids){
       if(!index.has(id))index.set(id,[]);
       index.get(id).push(u);
     }
     u.name=u.ids.length?data.shops[u.ids[0]][0].split('|')[0].trim()+(u.ids.length>1?' + '+(u.ids.length-1):''):'GALLERY · '+f+' / '+(level.units.indexOf(u)+1);
     const x=u.ring.map(p=>p[0]),y=u.ring.map(p=>p[1]);
     u.bounds=[Math.min(...x)-1,Math.min(...y)-1,Math.max(...x)+1,Math.max(...y)+1];
     if(u.classics)level.obstacles.push(rect(...u.classics,1.95,.69));
     for(const [a,b] of u.benches||[])level.obstacles.push(rect(a,b,2.05,.88));
     for(const [a,b] of u.racks||[])level.obstacles.push(rect(a,b,4.5,.79));
     for(const [a,b] of u.desks||[])level.obstacles.push(rect(a,b,2.45,.77));
     if(!u.style&&u.radius>1.15){
       const w=Math.min(1.6,u.radius*.6),dx=Math.abs(Math.cos(u.angle)),dy=Math.abs(Math.sin(u.angle));
       level.obstacles.push(rect(...u.center,w*dy+.41*dx+.2,w*dx+.41*dy+.2));
       for(const [a,b] of u.display||[])level.obstacles.push(rect(a,b,1.65*dx+.4*dy+.2,1.65*dy+.4*dx+.2));
     }
   }
 }
 return {...data,index,listed};
}
function blocked(level,x,y){
 if(!level.outline.some(([ring,...holes])=>inside(ring,x,y)&&!holes.some(h=>inside(h,x,y))))return true;
 if(level.obstacles.some(([a,b,c,d])=>x>a&&x<c&&y>b&&y<d))return true;
 return level.units.some(u=>{
   const [a,b,c,d]=u.bounds;
   return x>a&&x<c&&y>b&&y<d&&u.walls.some(w=>near(w,x,y));
 });
}
function arrival(l,u){
 const [x,y]=u.door;
 for(const step of [-2,-1.2,-.55,0,.7,1.4,2.3]){
   const a=x+step*Math.cos(u.angle),b=y+step*Math.sin(u.angle);
   if(!blocked(l,a,b))return [a,b,u.angle];
 }
 for(let r=.5;r<9;r+=.5)for(let t=0;t<6.28;t+=.39){
   const a=x+r*Math.cos(t),b=y+r*Math.sin(t);
   if(!blocked(l,a,b))return [a,b,t+Math.PI];
 }
 return null;
}
export function createDistrict({scan,scene,loader,finish,prepareBooks,prepareDishes,locate,flash,transact,sample,disposeFoodMesh,menu}){
 const dishes=new Map(),surfaces=new Set();
 let db,pending,active=null,root,request=0,target,books=[],localSigns=[],locationName='';
 const load=()=>pending??=fetch('./district/world.json?v=55').then(r=>r.json()).then(data=>db=prepare(data)).catch(e=>{pending=null;throw e});
 function clear(){
   request++;if(!root)return;
   for(const items of dishes.values())items.forEach(disposeFoodMesh);
   dishes.clear();
   surfaces.clear();scene.remove(root);
   root.traverse(o=>{if(o.isMesh&&!o.userData.slots&&!o.userData.shared58){o.geometry.dispose();if(!o.material.userData.baseColor)o.material.map?.dispose();o.material.dispose()}});
   for(const b of books){b.userData.releasePrint?.();b.geometry.dispose();b.material.map?.dispose();b.material.dispose();b.dispose()}
   books=[];localSigns=[];root=active=target=null;
 }
 function decorate(o){
   if(!o.isMesh)return;
   const m=o.material;
   if(m.name.startsWith('Gallery glass')){m.transparent=true;m.opacity=.12;m.depthWrite=false}
   else{m.side=T.DoubleSide;finish(m)}
 }
 async function visit(f,u,id,point){
   const ticket=++request;
   try{
     await load();if(ticket!==request)return;
     const l=db.levels[f],h=(floors.indexOf(f)-4)*5.6;
     u??=l.units.find(s=>s.style)||l.units[0];
     const start=point|| (u?arrival(l,u):l.links.find(([a,b])=>!blocked(l,a,b))?.slice(0,2));
     if(!start)return flash('ยังหาทางเข้าที่เดินได้ไม่พบ');
     if(active!==l){
       flash('กำลังเปิดผัง '+f+' …');
       const [g,racks]=await Promise.all([loader.loadAsync('./district/'+f+'.glb?v='+(f==='L6'?55:50)),f==='L6'?prepareBooks(l.units.filter(o=>o.style),h):[],prepareDishes(l.units.map(u=>db.shops[u.ids[0]]).filter(r=>r?.[1]===7).map(r=>r[0]))]);
       if(ticket!==request){
         g.scene.traverse(o=>{o.geometry?.dispose?.();[].concat(o.material||[]).forEach(m=>{m?.map?.dispose?.();m?.dispose?.()})});
         for(const m of racks){m.userData?.releasePrint?.();m.geometry?.dispose?.();[].concat(m.material||[]).forEach(mat=>mat?.dispose?.())}
         return;
       }
       clear();
       root=g.scene;root.position.set(BASE,h,0);root.traverse(decorate);books=racks;
       root.traverse(o=>{
         if(o.isMesh&&/oak|Ivory stone|Marble tile/i.test(o.material.name)){
           projectScan(o);o.material.userData.baseColor=o.material.color.clone();surfaces.add(o.material);
         }
       });
       for(const m of racks)root.add(m);
       for(const v of l.units){
         if(v.classics)dressHall(root,v);
         const [x,y]=v.door;
         localSigns.push({x,y,t:v.name,w:v.style?7:Math.min(5.8,Math.max(v.width,2.15)),a:v.angle});
       }
       for(const [x,y,e,to] of l.links)localSigns.push({x,y,t:(e?'↕  ':'LIFT  ')+to.join(' '),w:2.25,a:0,link:true});
       const targetRoot=root;
       loadFrame58(loader,'lintel',finish).then(frame=>{
         if(targetRoot===root)targetRoot.userData.frame58=frame;
       }).catch(console.warn);
       active=l;l.f=f;scene.add(root);root.updateMatrixWorld(true);
     }
     target=id;locate(BASE+start[0],start[1],h,start[2]??0);
     flash(f+' · '+(id!=null?db.shops[id][0]:'centralwOrld'));
   }catch(e){console.error(e);flash('เปิดชั้นไม่ได้ กรุณาลองใหม่อีกครั้ง')}
 }
 function update(camera,now,aniso){
   if(!active)return;
   const x=camera.position.x-BASE,y=-camera.position.z;
   if(active.units.some(u=>dist(x-u.center[0],y-u.center[1])<25+u.radius)){
     for(const mat of surfaces)if(!(mat.userData.retry>performance.now()))scan(mat);
   }
   for(const u of active.units){
     const id=u.ids[0];
     if(id==null||db.shops[id][1]!==7)continue;
     const [a,b]=u.center,d=dist(a-x,b-y);
     if(d>12&&dishes.has(u)){
       dishes.get(u).forEach(disposeFoodMesh);dishes.delete(u);
     }else if(d<9&&!dishes.has(u)){
       const w=Math.min(3.2,u.radius*1.2),items=[];
       for(const j of w>1.24?[-1,0,1]:[0]){
         const g=sample(db.shops[id][0],w>1.24?j+1:0);
         if(!g)continue;
         g.position.set(a-Math.sin(u.angle)*j*w*.29,g.name.endsWith('drink')?1.105:1.051,-b-Math.cos(u.angle)*j*w*.29);
         root.add(g);items.push(g);
       }
       dishes.set(u,items);
     }
   }
   for(const o of localSigns){
     const d=dist(o.x-x,o.y-y);
     if(d<34&&!o.mesh){
       const m=o.mesh=label(o.t,o.w);
       m.position.set(o.x-.235*Math.cos(o.a),o.link?2.64:3.99,-o.y+.235*Math.sin(o.a));
       m.rotation.y=o.a-Math.PI/2;root.add(m);
     }
     if(!o.link&&o.mesh&&d<18&&root.userData.frame58&&!o.arch){
       o.arch=mount58(root.userData.frame58,root,o.mesh.position.x,0,o.mesh.position.z,Math.min(.86,o.w/8),.92,o.a-Math.PI/2);
     }
     if(o.arch)o.arch.visible=d<19;
     if(o.mesh){o.mesh.visible=d<37;if(o.link)o.mesh.quaternion.copy(camera.quaternion)}
   }
   for(const m of books){
     const d=dist(x-m.userData.cx,y-m.userData.cy);m.visible=d<22;
     m.userData.updatePrint(now,d<9,aniso);
   }
 }
 function pick(ray){
   if(!active||!books.length)return null;
   const h=ray.intersectObjects(books.filter(m=>m.visible),false)[0];
   return h?{mesh:h.object,i:h.instanceId,slot:h.object.userData.slots[h.instanceId]}:null;
 }
 function context(wx,y){
   if(!active)return null;
   const x=wx-BASE;
   let u=active.units.find(v=>inside(v.ring,x,y));
   if(!u)u=active.units.find(v=>dist(v.door[0]-x,v.door[1]-y)<1.25);
   locationName=u?.name||'centralwOrld';
   const link=active.links.find(([a,b])=>dist(a-x,b-y)<1.55);
   if(!u&&link)return {k:'district',link,t:(link[2]?'บันไดเลื่อน':'ลิฟต์')+' · เลือกชั้น'};
   if(u?.ids.length)return {k:'district',u,t:'เลือกสินค้า · '+(target!=null&&u.ids.includes(target)?db.shops[target][0].split('|')[0]:u.name)};
   return {k:'district',t:'ผังร้าน · '+active.f};
 }
 function act(ctx){
   if(ctx.link)return menu(ctx.link[3],ctx.link);
   if(!ctx.u)return menu();
   const u=ctx.u;
   if(target!=null&&u.ids.includes(target))return transact(db.shops[target],target,u);
   if(u.ids.length===1)return transact(db.shops[u.ids[0]],u.ids[0],u);
   menu(null,null,u);
 }
 async function directory(panel,dialog,allowed,origin,unit){
   panel.textContent='กำลังเปิดรายชื่อ…';
   try{await load()}catch{panel.textContent='โหลดรายชื่อไม่สำเร็จ';return}
   panel.replaceChildren();
   const heading=document.createElement('h3');heading.textContent=unit?unit.name:'centralwOrld · ผังอ้างอิง B2–L8';panel.append(heading);
   const btn=(p,t,fn)=>{const b=document.createElement('button');b.textContent=t;b.type='button';b.onclick=fn;p.append(b);return b};
   const nav=document.createElement('div');nav.className='floor-nav';panel.append(nav);
   const enter=(f,u,id,p)=>{dialog.close();visit(f,u,id,p)};
   let filter='';
   if(!unit)for(const f of allowed||floors){
     const b=btn(nav,f,()=>{
       if(origin){
         const q=db.levels[f].links.filter(x=>x[3].includes(active.f)&&!blocked(db.levels[f],x[0],x[1])).sort((a,b)=>dist(a[0]-origin[0],a[1]-origin[1])-dist(b[0]-origin[0],b[1]-origin[1]))[0];
         return enter(f,null,null,q?.slice(0,2));
       }
       filter=filter===f?'':f;input.value='';for(const c of nav.children)c.classList.toggle('active',c.textContent===filter);render()
     });
   }
   if(allowed)return;
   if(!unit){
     btn(panel,'L6 · ร้านหนังสือใหญ่',()=>enter('L6',db.levels.L6.units.find(u=>u.style==='kino')));
     btn(panel,'L6 · ร้านหนังสืออีกฝั่ง',()=>enter('L6',db.levels.L6.units.find(u=>u.style==='ab')));
     const info=document.createElement('small');info.textContent='อ้างอิงพิกัดร้านจากผังศูนย์ฯ · ทางเข้าประมาณ · สินค้าและราคาในโลกจำลอง';panel.append(info)
   }
   const input=document.createElement('input');input.id='district-search';input.placeholder='ค้นหาชื่อร้าน / แบรนด์ ทุกชั้น';
   const results=document.createElement('div');results.id='district-results';panel.append(input,results);
   const ids=unit?unit.ids:[...db.listed].sort((a,b)=>db.shops[a][0].localeCompare(db.shops[b][0]));
   function render(){
     results.replaceChildren();
     if(filter)btn(results,'เดินชมชั้น '+filter,()=>enter(filter));
     const q=input.value.toLowerCase().trim();
     let page=0;
     const matches=ids.filter(i=>db.shops[i][0].toLowerCase().includes(q)&&(!filter||db.index.get(i)?.some(u=>u.f===filter)));
     function more(){
       for(const id of matches.slice(page,page+40)){
         const row=document.createElement('div');row.className='store-row';
         const title=document.createElement('span');title.textContent=db.shops[id][0];row.append(title);
         if(unit||!db.index.has(id))btn(row,unit?'เลือกซื้อ':'ไม่มีพิกัด · รายการ',()=>{dialog.close();transact(db.shops[id],id,unit)});
         else for(const u of db.index.get(id))if(!filter||u.f===filter)btn(row,u.f,()=>enter(u.f,u,id));
         results.append(row);
       }
       page+=40;
       if(page<matches.length){const next=btn(results,'เพิ่มเติม · '+matches.length+' รายการ',()=>{next.remove();more()})}
     }
     more();if(!matches.length&&!filter)results.textContent='ไม่พบร้าน';
   }
   input.oninput=render;render();
 }
 function draw(g,wx,y,yaw){
  g.fillStyle='#14272b';g.fillRect(0,0,420,300);
  if(!active)return;
  g.save();g.translate(210,150);g.scale(2,-2);g.translate(BASE-wx,-y);
  for(const u of active.units){
    g.beginPath();for(const [a,b] of u.ring)g.lineTo(a,b);g.closePath();g.fillStyle=u.style?'#fbd081':u.ids.includes(target)?'#f39d91':'#78938e';g.fill();g.strokeStyle='#14272b';g.stroke();
    g.fillStyle='white';g.fillRect(u.door[0]-1,u.door[1]-1,2,2)
  }
  g.fillStyle='#6ec6ff';for(const [a,b] of active.links)g.fillRect(a-1,b-1,2,2);
  g.restore();g.save();g.translate(210,150);g.rotate(-yaw);g.beginPath();g.moveTo(0,-9);g.lineTo(6,6);g.lineTo(-6,6);g.fillStyle='#ff593c';g.fill();g.restore()
 }
 function serve(ray){
   for(const [u,items] of dishes){
     if(ray.intersectObjects(items,true).length){act({u});return true}
   }
   return false;
 }
 return {serve,visit,clear,update,context,act,pick,directory,draw,decorate,load,get active(){return active},get zone(){return active?active.f+' · '+locationName:locationName},blocked:(x,y)=>active?blocked(active,x-BASE,y):false};
}
export {prepare,arrival,blocked};

export function lendingShelf(u,titles){
 const [x,y]=u.classics;
 return Object.entries(titles).map(([id,t],j)=>{
   const [title,url,price,image]=editions[id];
   const map=new T.TextureLoader().load('./reading/'+id+'.jpg');
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({map,roughness:.54}),1);
   const dims=[.276,.414,.062],mx=new T.Matrix4().makeScale(...dims).setPosition(x+(j%10-4.5)*.323,j<10?1.604:1.094,-y+.32);
   m.setMatrixAt(0,mx);
   const sp=[44,66,64],isbn=url.split('/').pop();
   const it={n:-1,c:-1,z:'kino_gallery',t,v:title,i:isbn,p:price,u:url,im:[image],sp,bd:sp,classic:id,
     book:{key:'p'+(300000+Number(id)),title,price,image,url,isbn}};
   Object.assign(m.userData,{cx:x,cy:y,slots:[{it,dims,m:mx,fo:true}],updatePrint(){}});
   return m;
 });
}
function dressHall(root,u){
 const [a,b]=u.classics;
 const title=label('WORLD CLASSICS   /   อ่านฟรีทุกหน้า',3.32);
 title.scale.y=.38;title.position.set(a,2.075,-b+.14);root.add(title);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 ctx.shadowBlur=13;ctx.shadowColor='#160900';ctx.fillStyle='#29170c';
 ctx.fillRect(32,96,448,320);
 const map=new T.CanvasTexture(canvas);
 for(const [x,y,w,h] of [...u.racks.map(p=>[...p,9.85,1.95]),...u.benches.map(p=>[...p,4.26,2.1]),[a,b,4,1.34]]){
   const shade=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,opacity:.46,depthWrite:false}));
   shade.rotation.x=-Math.PI/2;shade.position.set(x,.019,-y);root.add(shade);
 }
}


export function projectScan(o){
 const geo=o.geometry,{position:p,normal:n}=geo.attributes;
 if(!n)return;
 const wood=/oak/i.test(o.material.name);
 const uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
 for(let i=0;i<p.count;i++){
   const h=Math.abs(n.getY(i))>.6,side=Math.abs(n.getX(i))>.6;
   const a=side?p.getZ(i):p.getX(i),b=h?p.getZ(i):p.getY(i);
   if(wood)uv.setXY(i,b/1.28,a/2.4);
   else uv.setXY(i,a/3.2,b/3.2);
 }
 geo.setAttribute('uv',uv);
}

