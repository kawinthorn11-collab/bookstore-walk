import {frame as loadFrame58,mount as mount58} from './conservatory.js';
import {projectScan} from './district.js?v=60';
import {galleryLight} from './retail-light.js?v=56';
import * as THREE from 'three';
import plan from './atelier/walls55.js';
export function createGallery({loader,scene,finish,shops,scan}) {
  let request, model, level=1, ride=null;
  const shade=galleryLight(),scans=new Set();
  const floors=['แฟชั่นและของแต่งบ้าน','กีฬาและสตรีทแวร์','หนังสือและคาเฟ่',...plan.extra.map(pair=>pair.join(' · '))];
  function prepare(root){
      const mats=new Set();
      root.traverse(o=>{
        if(!o.isMesh)return;
        const m=o.material;
        if(/oak|limestone/i.test(m.name)){
          projectScan(o);m.userData.baseColor=m.color.clone();scans.add(m)
        }
        if(mats.has(m))return;
        mats.add(m);
        if(m.name.startsWith('Balustrade')){
          m.transparent=true;m.opacity=.17;m.roughness=.075;m.envMapIntensity=2.3;m.depthWrite=false;
         }else{
           if(/bronze|metal/i.test(m.name))m.envMapIntensity=1.65;
           finish(m);shade(m)
         }
      });
  }
  const rooms=new Map(),cooldown=new Map();
  function interior(n){
    if(rooms.has(n))return rooms.get(n).ready;
    if(cooldown.get(n)>performance.now())return;
    const slot={};rooms.set(n,slot);
    slot.ready=loader.loadAsync('./atelier/gallery-'+n+([3,6].includes(n)?'-55.glb':'.glb?v=52')).then(({scene:room})=>{
      if(rooms.get(n)!==slot)return;
      prepare(room);model.add(room);slot.room=room;
    }).catch(e=>{if(rooms.get(n)===slot)rooms.delete(n);cooldown.set(n,performance.now()+5000);console.warn(e)});
    return slot.ready;
  }
  function stream(){
    const next=ride?level+ride.dir:level;
    interior(level);
    if(next!==level)interior(next);
    for(const [n,slot] of rooms){
      if(!slot.room||Math.abs(n-level)<=1)continue;
      rooms.delete(n);
      slot.room?.removeFromParent();
      slot.room?.traverse(o=>{if(o.isMesh){o.geometry.dispose();scans.delete(o.material);o.material.dispose()}});
    }
  }
  function load(){
    if(!request) request=loader.loadAsync('./atelier/gallery-55.glb').then(g=>{
      model=g.scene;model.position.x=-205;prepare(model);
      loadFrame58(loader,'balcony',finish).then(g=>{
        for(let n=1;n<=7;n++)mount58(g,model,120,(n-3)*5.6,3)
      }).catch(console.warn);
      model.visible=false;
      scene.add(model);
    }).catch(e=>{request=null;model=null;throw e});
    return request;
  }
  const active=x=>x<=-63&&!!model;
  function landing(x,y){
    if(x<109.58||x>130.42)return 0;
    if(Math.abs(y-1.05)<.53&&level<7&&x>129.5)return 1;
    if(Math.abs(y+7.05)<.53&&level>1&&x<110.5)return -1;
    return 0;
  }
  function advance(p,dt){
    if(!ride){
      const dir=landing(p.x+205,-p.z);
      if(!dir || (dir===1?p.x+205>130.1:p.x+205<109.9))return;
      ride={dir,start:level};
    }
    const {start,dir}=ride;
    p.x-=dir*dt*1.05;
    p.z=dir===1?-1.05:7.05;
    const u=Math.min(1,Math.max(0,(p.x+205-115)/10));
    const h=5.6*(start-3+(dir===1?1-u:-u));
    if(p.x+205<109.46||p.x+205>130.54){level=start+dir;ride=null;}
    return h;
  }
  function blocked(x,y,n=level){
    x+=205;
    if(ride)return true;
    if(x>141.65&&n<=3&&Math.abs(y+3)<2.48)return false;
    if(landing(x,y))return false;
    if(x>109.6&&x<130.4&&Math.abs(Math.abs(y+3)-4.05)<1.1)return true;
    const west=(n===6&&x>=78.35&&x<=98.6&&Math.abs(y+3)>10.5&&Math.abs(y+3)<26.7)||
      (n===3&&x>=98.35&&x<119.65&&y>=23&&y<39.86);
    return !west&&(x<98.35||x>141.65||y< -29.36||y>23.36)||
      plan.walls[(10-n)%7].some(([a,b,c,d])=>x>a-.25&&x<c+.25&&y>b-.25&&y<d+.25);
  }
  function store(x,y){
    if(!active(x)||Math.abs(y+3)<11||level>3)return null;
    return shops[3-level][Math.floor((x+205-98)/11)+(y< -3?4:0)];
  }
  function update(x,y,floor){
    if(!model)return;
    if(x> -63&&floor!=null&&level!==3-floor){level=3-floor;ride=null}
    model.visible=x< -30;
    if(model.visible)stream();
    if(model.visible)for(const m of scans)if(!(m.userData.retry>performance.now()))scan(m);
  }
  function draw(g,x,y,yaw){
    g.fillStyle='#1a2327';g.fillRect(0,0,420,300);
    g.save();g.translate(195,level===3?161:133);g.scale(4.5,level===3?-3.4:-4.5);g.translate(-120,3);
    g.fillStyle='#e5dac1';g.fillRect(98,-30,44,54);if(level<=3)g.fillRect(142,-5.8,8,5.6);
    if(level===6)for(const s of [-1,1])g.fillRect(78,-3+10.5*s,20,16.5*s);
    if(level===3)g.fillRect(98,23,22,17.2);
    g.fillStyle='#5c4837';
    for(const [a,b,c,d] of plan.walls[(10-level)%7])g.fillRect(a,b,c-a,d-b);
    for(const peer of window.__mpPeers?.()||[]){
      if(peer.x>-55||Math.abs(peer.fy-(level-3)*5.6)>1.5)continue;
      g.fillStyle=peer.col;g.beginPath();g.arc(peer.x+205,peer.y,.61,0,2*Math.PI);g.fill();
    }
    g.translate(x+205,y);g.rotate(yaw);g.fillStyle='#ce263b';g.beginPath();g.moveTo(0,1.6);g.lineTo(-.9,-1);g.lineTo(.9,-1);g.fill();g.restore();
    g.fillStyle='#fff';g.font='14px sans-serif';g.textAlign='center';
    g.fillText(level+'F   ·   '+floors[level-1],210,294);
    g.fillText('LIFT',67,level===3?178:151);if(level<=3)g.fillText('EAST →',337,level===3?178:151);
    g.font='bold 11px sans-serif';
    if(level<=3)shops[3-level].forEach((shop,i)=>g.fillText(shop.name,121+(i%4)*49.5,i<4?12:272,48));
    else plan.extra[level-4].forEach((title,i)=>g.fillText(title,195,i?272:12));
    g.fillStyle='#152c32';
    if(level<7)g.fillText('↑ '+(level+1)+'F',249,level===3?157:127);
    if(level>1)g.fillText('↓ '+(level-1)+'F',140,level===3?183:166);
  }
  return {load,interior,update,active,advance,blocked,store,draw,floors,get level(){return level},set level(n){level=n;ride=null}};
}
