import * as T from 'three';
export function tickets(scene,load,shops){
 const active=new Map();
 const upper=new Map();
 for(const [id,name] of [[401,'PISEN LAB'],[402,'TECH GALLERY'],[501,'GINGER FARM KITCHEN'],[502,'CHIN BO DANG'],[701,'NARA THAI CUISINE'],[702,'foodwOrld']]){
   const level=Math.floor(id/100),floor=3-level;
   upper.set(id,{id,name,floor,z:-floor*5.6,side:id%2?1:-1,color:id%2?'#14332e':'#642b20',kind:id===402?'tech':'food'});
 }
 function store(level,y){return upper.get(level*100+(y> -3?1:2))}
 function clear(shop,g){
   scene.remove(g);active.delete(shop);
   for(const m of g.children){m.geometry.dispose();m.material.map.dispose();m.material.dispose()}
 }
 async function build(shop,i,group){
   const rows=await load(shop.id);
   if(active.get(shop)!==group)return;
   const sign=i<4?1:-1,base=-101.5+11*(i%4);
   const items=[...rows].sort((a,b)=>Number(!!b.credit)-Number(!!a.credit)||Number(!!b.display)-Number(!!a.display));
   for(const [j,item] of items.entries()){
     if(j>=(shop.id>=500?12:shop.id===402?26:24))break;
     const side=j<12?-1:1,slot=j%3;
     const c=document.createElement('canvas');c.width=384;c.height=320;
     const g=c.getContext('2d');g.fillStyle='#28241e';g.fillRect(0,0,384,320);
     g.fillStyle=shop.color;g.fillRect(7,7,370,306);
     g.fillStyle='#fff8e9';g.fillRect(12,230,360,78);
     g.fillStyle='#292922';g.font='bold 19px sans-serif';g.fillText(item.name.slice(0,37),21,253,340);
     g.font='16px sans-serif';g.fillText(item.name.slice(37,80),21,275,340);
     g.font='bold 18px sans-serif';g.fillText('฿'+item.price.toLocaleString()+'   ·   ดูรายละเอียด',21,298,340);
     const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
     if(item.display){
       const im=new Image();
       im.crossOrigin='anonymous';
       im.onload=()=>{
         if(active.get(shop)!==group||!im.width||!im.height)return;
         const w=im.width,h=im.height,f=Math.min(352/w,208/h);
         g.drawImage(im,192-w*f/2,119-h*f/2,w*f,h*f);
         map.needsUpdate=true
       };
       im.onerror=()=>{
         if(active.get(shop)!==group)return;
         g.fillStyle='#fff3dc';g.font='bold 24px sans-serif';g.textAlign='center';
         g.fillText(shop.name,192,126,320);map.needsUpdate=true;
       };
       im.src=item.display;
     }else{
       g.fillStyle='#fff3dc';g.font='bold 28px sans-serif';g.textAlign='center';
       g.fillText(shop.name,192,113,320);g.font='22px sans-serif';g.fillText('Nº '+String(item.id).padStart(2,'0'),192,158);
     }
     const m=new T.Mesh(new T.BoxGeometry(.69,.575,.148),new T.MeshStandardMaterial({map,roughness:.51}));
     m.position.set(base+side*4.78,shop.z+.833+Math.floor((j%12)/3)*.69,3-sign*(14.33+1.53*slot));
     m.rotation.y=-side*Math.PI/2;
     if(shop.id>=500&&j>=4){
       const k=j-4;
       m.position.set([-101,-93,-77,-69][k>>1]+(k%2?2:-2),shop.z+1.17,3-shop.side*14.7);
       m.rotation.y=shop.side===1?0:Math.PI;
     }else if(shop.id>=500){
       m.position.set(-85+(j-1.5)*1.05,shop.z+1.415,3-shop.side*15.65);
       m.rotation.y=shop.side===1?0:Math.PI;
     }else if(shop.id===401||shop.id===402){
       const x=j>=16?118.4+((j-16)%5)*.8:shop.id===401?118.8+j*1.2:[104,112,128,136][Math.floor(j/4)]+(j%4<2?-2:2)+(j%2?1:-1)*.54;
       const center=j>=16||shop.id===401;
       m.position.set(x-205,center?6.96+(j>=21?.47:0):6.77,3-(center?16:14.7)*shop.side);m.rotation.y=shop.side===1?0:Math.PI;
       m.scale.setScalar(.8);
     }
     m.userData.choice={shop,item};group.add(m);
   }
 }
 function update(p,level){
   for(const [shop,g] of active){
     if(shop.floor!==3-level||Math.abs(g.userData.x-p.x)>(shop.side?24:11)||Math.abs(g.userData.z-p.z)>13)clear(shop,g);
   }
   const now=performance.now();
   for(const [i,shop] of (level>=4?[...upper.values()].filter(s=>s.floor===3-level):shops[3-level]||[]).entries()){
     const x=shop.side?-85:-101.5+11*(i%4),z=shop.side?3-shop.side*16:3-(i<4?16:-16);
     if(Math.abs(x-p.x)>(shop.side?23:7)||Math.abs(z-p.z)>10||active.has(shop)||(shop._retryAt||0)>now)continue;
     const g=new T.Group();Object.assign(g.userData,{x,z});active.set(shop,g);scene.add(g);
     build(shop,i,g).catch(e=>{shop._retryAt=performance.now()+5000;if(active.get(shop)===g)clear(shop,g);console.warn(e)});
   }
 }
 function pick(ray){
   const hit=ray.intersectObjects([...active.values()],true)[0];return hit?.object.userData.choice;
 }
 return {update,pick,store};
}
