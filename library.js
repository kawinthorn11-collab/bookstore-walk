import * as T from 'three';
export function library(scene) {
  const group=new T.Group(),shelves=[],loader=new T.TextureLoader();
  let catalog,task,serial=0;
  scene.add(group);
  function sign(text,x,y,facing){
    const c=document.createElement('canvas');c.width=1024;c.height=96;
    const g=c.getContext('2d');g.fillStyle='#113634';g.fillRect(0,0,1024,96);
    g.font='bold 50px sans-serif';g.textAlign='center';g.fillStyle='#fff1c7';g.fillText(text,512,64,980);
    const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
    const m=new T.Mesh(new T.PlaneGeometry(4,.37),new T.MeshBasicMaterial({map:tx}));
    m.position.set(x,21.39,-y);m.rotation.y=facing;group.add(m);
  }
  function build(rows){
    catalog=rows;
    for(const s of [1,-1]){
      const start=s>0?0:120,angle=s===1?0:Math.PI;
      for(let j=0;j<5;j++){
        const x=-93+4*j,entries=rows.slice(start,start+120).sort((a,b)=>a[0].localeCompare(b[0],'en')).slice(j*24,(j+1)*24);
        const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1536;
        const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
        ctx.fillStyle='#e7daca';ctx.fillRect(0,0,1024,1536);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
        const geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({map,roughness:.46});
        mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>',`#include <uv_vertex>
          vMapUv=cell+vec2(.002)+((normal.z>.9)?uv:vec2(.1,.4))*vec2(.1626,.246);`)};
        const mesh=new T.InstancedMesh(geo,mat,24),slots=[],cells=[];
        entries.forEach(([t,v,u,img,name],i)=>{
          const col=i%6,row=Math.floor(i/6),height=[1,3,6,9][row];
          const dims=[.218,.327,.047],sp=[72,60,54];
          const mx=new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(...dims)).setPosition(x+(col-2.5)*.58,16.8+.442+height*.393,3-s*25.53);
          const it={n:-1,z:'library',t,v,u,p:99,im:[img],c:-1,bd:sp,sp,local:'./open-editions/'+name,arcadeShop:s>0?'books':'annexab',book:{key:'p'+(400000+rows.indexOf(entries[i])),title:t,image:img,url:u}};
          slots.push({it,dims,m:mx,fo:true});mesh.setMatrixAt(i,mx);cells.push(col/6,1-(row+1)/4);
        });
        geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(cells),2));
        mesh.userData.slots=slots;group.add(mesh);
        shelves.push({x,s,mesh,map,ctx,slots,loaded:false});
        sign('วรรณกรรม  /  '+entries[0][0].slice(0,4)+' – '+entries.at(-1)[0].slice(0,4),x,-3+s*25.54,angle);
      }
    }
  }
  function update(p,active){
    group.visible=active;
    if(active&&!catalog&&!task)task=fetch('./open-editions/catalog.json').then(r=>r.json()).then(build).catch(e=>{task=null;console.warn(e)});
    for(const b of shelves){
      const d=Math.hypot(p.x-b.x,p.z-3+25.53*b.s);
      b.mesh.visible=active&&d<20;
      if(!active||d>20){
        if(b.loaded){b.map.dispose();b.loaded=false;b.token=++serial}
      }else if(!b.loaded&&d<19){
        b.loaded=true;const token=b.token=++serial;
        b.slots.forEach(({it},i)=>{
          const img=new Image();
          img.onload=()=>{if(token!==b.token)return;b.ctx.drawImage(img,i%6*1024/6,Math.floor(i/6)*384,1024/6,384);b.map.needsUpdate=true};
          img.src=it.local;
        });
      }
    }
  }
  function pick(ray){
    if(!group.visible)return;
    const h=ray.intersectObjects(shelves.filter(b=>b.mesh.visible).map(b=>b.mesh),false)[0];
    return h&&{mesh:h.object,i:h.instanceId,slot:h.object.userData.slots[h.instanceId]};
  }
  return {update,pick,shelves};
}

export function rollingStacks({scene,stock,makeCase}){
 const rooms=new Map();
 function board(text,x,y,back){
   const c=document.createElement('canvas');c.width=1024;c.height=112;
   const g=c.getContext('2d');g.fillStyle='#153b35';g.fillRect(0,0,1024,112);
   g.fillStyle='#f8d391';g.fillRect(12,99,1000,3);
   g.textAlign='center';g.font='bold 61px sans-serif';g.fillStyle='#fff8ec';g.fillText(text,512,77,976);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   const m=new T.Mesh(new T.PlaneGeometry(4.75,.51),new T.MeshBasicMaterial({map}));
   m.position.set(x,3.21,-y);m.rotation.y=back?Math.PI:0;return m;
 }
 async function load(s,room){
   const id=s>0?'kino':'ab',rows=await stock('./supplement-'+id+'.json');
   if(!rooms.has(s)||room!==rooms.get(s))return;
   const books=rows.map(([title,publisher,price,image,url,category,key,availability,isbn])=>({title,publisher,price,image,url,category,key,stock:availability,isbn}));
   const cat=b=>b.category.split(' · ').pop();
   books.sort((a,b)=>cat(a).localeCompare(cat(b))||a.title.localeCompare(b.title));
   for(let i=0;i<12;i++){
     const batch=books.slice(Math.floor(i*books.length/12),Math.floor((i+1)*books.length/12));
     const x=-85+(i%4<2?-6.8:6.8),y=-3+s*(13.55+3.95*Math.floor(i/4));
     const back=i%2;
     const mesh=makeCase(id,batch,i,x,y+(back?.28:-.28),back?2:0);
     const first=batch[0],last=batch.at(-1);
     const names=s===1?[...new Set(batch.map(cat))].slice(0,2).join(' / '):first.title.slice(0,4)+' – '+last.title.slice(0,4);
     room.group.add(mesh,board(String(i+1).padStart(2,'0')+'   '+names,x,y+(back?.52:-.52),back));
     room.cases.push({x,y,mesh,back});
     await new Promise(requestAnimationFrame);
     if(room!==rooms.get(s))break;
   }
 }
 function release(s,r){
   rooms.delete(s);scene.remove(r.group);
   for(const m of r.group.children){m.userData.releasePrint?.();m.material.map?.dispose();m.geometry.dispose();m.material.dispose();m.dispose?.()}
 }
 function update(p,active,now,aniso){
   for(const s of [-1,1]){
     const r=rooms.get(s),dy=(3-p.z)*s;
     if(active&&dy>3&&!r){
       const room={group:new T.Group(),cases:[]};
       room.group.position.y=16.8;scene.add(room.group);rooms.set(s,room);
       load(s,room).catch(e=>{release(s,room);console.warn(e)});
     }
     if(!r)continue;
     if(!active||dy< -3){release(s,r);continue}
     for(const {mesh,x,y,back} of r.cases){
       const d=Math.hypot(x-p.x,y+p.z);
       mesh.visible=d<20;
       mesh.userData.updatePrint(now,d<6.4&&((y+p.z<0)===!!back),aniso);
     }
   }
 }
 function pick(ray){
   for(const r of rooms.values()){
     const h=ray.intersectObjects(r.cases.filter(({x,y})=>Math.abs(x-ray.ray.origin.x)<7&&Math.abs(y+ray.ray.origin.z)<3.5).map(c=>c.mesh),false)[0];
     if(h)return {mesh:h.object,i:h.instanceId,slot:h.object.userData.slots[h.instanceId]};
   }
 }
 return {update,pick,rooms};
}

export function arcadeBooks(scene){
  const group=new T.Group(),bays=[];
  scene.add(group);
  let pending;
  function assemble(rows){
    for(let shop=0;shop<2;shop++)for(const side of [-1,1]){
      const x=-101.5+11*shop+side*4.84;
      const start=shop*120+(side===1?60:0);
      const slots=[],uv=[],geo=new T.BoxGeometry();
      const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=960;
      const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const mat=new T.MeshStandardMaterial({map,roughness:.54});
      mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>',`#include <uv_vertex>
        vMapUv=cell+vec2(.001)+((normal.z>.9)?uv:vec2(.1,.4))*vec2(.08133,.198);`)};
      const mesh=new T.InstancedMesh(geo,mat,60);
      rows.slice(start,start+60).forEach(([t,v,u,img,file],i)=>{
        const row=Math.floor(i/12),col=i%12,sp=[80,63,47],dims=[.226,.34,.05];
        const m=new T.Matrix4().makeRotationY(-side*Math.PI/2).scale(new T.Vector3(...dims)).setPosition(x,.466+row*.42,-18.04+side*(col-5.5)*.356);
        const it={n:-1,z:'library',t,v,u,p:99,im:[img],c:-1,bd:sp,sp,local:'./open-editions/'+file,arcadeShop:shop?'annexab':'books',book:{key:'p'+(401000+start+i),title:t,image:img,url:u}};
        slots.push({it,dims,m,fo:true});mesh.setMatrixAt(i,m);uv.push(col/12,1-(row+1)/5);
      });
      geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(uv),2));
      mesh.userData.slots=slots;group.add(mesh);bays.push({mesh,x,ctx,map,slots});
    }
  }
  function update(p,on){
    group.visible=on;
    if(on&&!pending)pending=fetch('./open-editions/gallery.json').then(r=>r.json()).then(assemble).catch(e=>{pending=null;console.warn(e)});
    for(const b of bays){
      const d=Math.hypot(p.x-b.x,p.z+18);
      b.mesh.visible=on&&d<11;
      if(!on||d>13){
        if(b.loaded){b.loaded=false;b.map.dispose();b.token=null}
      }else if(!b.loaded&&d<11){
        const token=b.token={};b.loaded=true;
        b.slots.forEach(({it},i)=>{
          const img=new Image();
          img.onload=()=>{if(b.token!==token)return;b.ctx.drawImage(img,i%12*128,Math.floor(i/12)*192,128,192);b.map.needsUpdate=true};
          img.src=it.local;
        });
      }
    }
  }
  function pick(ray){
    if(!group.visible)return;
    const h=ray.intersectObjects(bays.filter(b=>b.mesh.visible).map(b=>b.mesh),false)[0];
    return h&&{mesh:h.object,i:h.instanceId,slot:h.object.userData.slots[h.instanceId]};
  }
  return {pick,update,bays};
}

// West reading rooms. Local coordinates match reading_stack() in gallery.py.
export function readingRooms(scene,make){
  const wings=[];
  for(const k of [0,1]){
    const id=k?'ab':'kino',s=k?-1:1;
    for(const level of [3,6]){
      const group=new T.Group();scene.add(group);
      const x=level===3?-101.5+11*k:-117,y=level===3?32:-3+s*18.7;
      group.position.set(x,level===6?16.8:0,-y);
      const plan=[];
      for(const side of [-1,1])for(const front of [-1,1]){
        plan.push(level===3?[2.79*side+front*.28,0,front]:[0,3.5*side+front*.28,front>0?2:0]);
      }
      wings.push({level,group,id,x,y,plan});
    }
  }
  function update(p,level,time,aniso){
    for(const w of wings){
      const d=level===w.level?Math.hypot(w.x-p.x,w.y+p.z):Infinity;
      w.group.visible=d<28;
      if(d<21&&!w.ready&&!w.busy&&!(w.retry>time)){
        w.busy=true;
        make(w).then(shelves=>{w.group.add(...shelves);w.ready=true})
          .catch(error=>{w.retry=time+10;console.warn(error)}).finally(()=>{w.busy=false});
      }
      if(d>32&&w.ready){
        for(const m of w.group.children){
          m.userData.releasePrint();m.material.dispose();m.geometry.dispose();m.dispose()
        }
        w.group.clear();w.ready=false;
      }
      for(const m of w.group.children)m.userData.updatePrint(time,d<10,aniso);
    }
  }
  function pick(ray){
    for(const w of wings){
      if(!w.group.visible||!w.ready)continue;
      const h=ray.intersectObjects(w.group.children,false)[0];
      if(h)return {mesh:h.object,i:h.instanceId,slot:h.object.userData.slots[h.instanceId]}
    }
  }
  return {update,pick,wings};
}
