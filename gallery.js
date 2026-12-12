import * as THREE from 'three';
import plan from './atelier/walls.js?v=48';
export function createGallery({loader,scene,finish,shops}) {
  let request, model, level=1, ride=null;
  const displays=new Map();
  const floors=['แฟชั่นและของแต่งบ้าน','กีฬาและสตรีทแวร์','หนังสือและคาเฟ่',...plan.extra.map(pair=>pair.join(' · '))];
  function load(){
    if(!request) request=loader.loadAsync('./atelier/gallery.glb?v=48').then(g=>{
      model=g.scene;
      const mats=new Set();
      model.traverse(o=>{
        if(!o.isMesh)return;
        const m=o.material;
        if(mats.has(m))return;
        mats.add(m);
        if(m.name.startsWith('Balustrade')){
          m.transparent=true;m.opacity=.17;m.depthWrite=false;
        }else finish(m);
      });
      model.visible=false;
      scene.add(model);
    }).catch(e=>{request=null;model=null;throw e});
    return request;
  }
  const active=x=>x>=98&&!!model;
  function landing(x,y){
    if(x<109.58||x>130.42)return 0;
    if(Math.abs(y-1.05)<.53&&level<7&&x>129.5)return 1;
    if(Math.abs(y+7.05)<.53&&level>1&&x<110.5)return -1;
    return 0;
  }
  function advance(p,dt){
    if(!ride){
      const dir=landing(p.x,-p.z);
      if(!dir || (dir===1?p.x>130.1:p.x<109.9))return;
      ride={dir,start:level};
    }
    const {start,dir}=ride;
    p.x-=dir*dt*1.05;
    p.z=dir===1?-1.05:7.05;
    const u=Math.min(1,Math.max(0,(p.x-115)/10));
    const h=5.6*(start-3+(dir===1?1-u:-u));
    if(p.x<109.46||p.x>130.54){level=start+dir;ride=null;}
    return h;
  }
  function blocked(x,y,n=level){
    if(ride)return true;
    if(landing(x,y))return false;
    if(x>109.6&&x<130.4&&Math.abs(Math.abs(y+3)-4.05)<1.1)return true;
    return x<98.35||x>141.65||y< -21.4||y>15.4||
      plan.walls[(10-n)%7].some(([a,b,c,d])=>x>a-.25&&x<c+.25&&y>b-.25&&y<d+.25);
  }
  function store(x,y){
    if(!active(x)||Math.abs(y+3)<11||level>3)return null;
    return shops[3-level][Math.floor((x-98)/11)+(y< -3?4:0)];
  }
  function update(x,y){
    if(!model)return;
    model.visible=active(x);
    if(!model.visible||level>3)return;
    shops[3-level].forEach((shop,i)=>{
      const sx=103.5+11*(i%4),s=i<4?1:-1;
      if(Math.hypot(x-sx,y+3-12*s)>17||displays.has(shop))return;
      const group=new THREE.Group();
      displays.set(shop,group);model.add(group);
      for(const a of [-1,1]){
        const path='./court-products/'+shop.id+'/'+(a===1?1:2)+'.webp';
        new THREE.TextureLoader().load(path,map=>{
          map.colorSpace=THREE.SRGBColorSpace;
          const photo=new THREE.Mesh(new THREE.PlaneGeometry(1.91,1.91),new THREE.MeshBasicMaterial({map}));
          photo.position.set(sx+a*3.72,shop.z+1.71,3-12.1*s);
          if(s===-1)photo.rotation.y=Math.PI;
          group.add(photo);
        });
      }
    });
  }
  function draw(g,x,y,yaw){
    g.fillStyle='#1a2327';g.fillRect(0,0,420,300);
    g.save();g.translate(210,130);g.scale(7,-7);g.translate(-120,0);
    g.fillStyle='#e5dac1';g.fillRect(98,-22,44,38);
    g.fillStyle='#5c4837';
    for(const [a,b,c,d] of plan.walls[(10-level)%7])g.fillRect(a,b,c-a,d-b);
    for(const peer of window.__mpPeers?.()||[]){
      if(peer.x<98||Math.abs(peer.fy-(level-3)*5.6)>1.5)continue;
      g.fillStyle=peer.col;g.beginPath();g.arc(peer.x,peer.y,.61,0,2*Math.PI);g.fill();
    }
    g.translate(x,y);g.rotate(yaw);g.fillStyle='#ce263b';g.beginPath();g.moveTo(0,1.6);g.lineTo(-.9,-1);g.lineTo(.9,-1);g.fill();g.restore();
    g.fillStyle='#fff';g.font='14px sans-serif';g.textAlign='center';
    g.fillText(level+'F   ·   '+floors[level-1],210,294);
    for(const a of [64,356])g.fillText('LIFT',a,156);
  }
  return {load,update,active,advance,blocked,store,draw,floors,get level(){return level},set level(n){level=n;ride=null}};
}
