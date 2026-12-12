import photos from './atelier/photos.js';
import * as THREE from 'three';
import plan from './atelier/plan.js?v=48';

const first = 6000;
export const collections = {};
const seriesKey = i => 'atelier' + i;
const tiers = ['ธรรมดา','หายาก','ซีเคร็ต'];
export function collectionOf(zone) {
  return /^atelier[0-5]$/.test(zone) ? plan.series[+zone.slice(7)] : null;
}
export const tierOf = idx => Math.min(2, Math.floor(((idx-first)%8)/3));
export const tierTitle = idx => tiers[tierOf(idx)];
export const cover = code => './atelier/'+plan.series[Math.floor(code/8)][2]+(code%8===7?'-set':'')+'.jpg';
export const isCover = url => /^\.\/atelier\/(?:1372|675|3424|1476|1402|1079)(?:-set)?\.jpg(?:\?width=\d+)?$/.test(url);
export function photo(idx) {
  const [, ,id,,names]=plan.series[Math.floor((idx-first)/8)];
  const key=Object.keys(photos[id]).find(k=>k.split('(')[0].trim().toLowerCase()===names[(idx-first)%8].toLowerCase());
  return photos[id][key];
}
export function drawEdition(zone, rng=Math.random) {
  const id = +zone.slice(7);
  const n = rng()<1/72 ? 6 : Math.floor(rng()*6);
  return {idx:first+8*id+n, tier:['normal','rare','secret'][Math.floor(n/3)]};
}
export function arrangement(mall,layout) {
  if (!mall) return;
  layout.prods = layout.prods.filter(([,kind,x,y,z])=>!(y<-6&&y>-26&&z>-5.6&&z<-1.4&&x>-10&&x<30));
  const hall=layout.halls.find(h=>h.name==='blindbox');
  hall.th='PLUSH ATELIER · ตุ๊กตาและกล่องสุ่ม';
  const floor=layout.floors[1];
  floor.solids=floor.solids.filter(([x,y,r,t])=>!(x>-9.8&&r<29.8&&t<-6.2&&y>-25.8 &&
    ((y+t)/2 < -9 && Math.abs(t-y-.7)<.01 || x===25&&y===-17.5)));
  for(const [x,y] of plan.tables)floor.solids.push([x-2.27,y-.91,x+2.27,y+.91]);
  for(const [x,y] of plan.giants)floor.solids.push([x-1.5,y-1.5,x+1.5,y+1.5]);
  floor.solids.push([-10,-26,30,-25.32]);
  plan.series.forEach(([brand,name,id,price,variants],i)=>{
    const key=seriesKey(i);
    collections[key]=name;
    mall.zones[key]=[first+i*8,7];
    variants.forEach((title,j)=>{
      const code=8*i+j, idx=first+code;
      mall.items[idx]=[name+' · '+title, Math.round(price*[.85,1.25,3][tierOf(idx)]),
        cover(code),'https://www.popmart.com/us/products/'+id,brand+' ตุ๊กตา กล่องสุ่ม '+tierTitle(idx)];
    });
  });
}
// Keep the perimeter shell, counter, seating and glazing from the original room.
export function replaced(name) {
  const [,part,num] = /^(\D+)(\d*)$/.exec(name)||[];
  return ['BBBand','BBRug','BBWallArt','Gacha'].includes(part) ||
    part==='ShelfWall'&&+num>=21&&+num<=98 || part==='Hang'&&+num>=21&&+num<=32 ||
    part==='Txt'&&+num>=284&&+num<=316 || part==='XTree'&&+num===9 ||
    part==='XOrn'&&+num>=191&&+num<=211;
}

export function stock(scene,products,lit) {
  const units=[];
  function add(code,x,y,z,w,h,d,front) {
    const selected=Math.floor(code/8)*8;
    units.push({idx:first+selected,code,x,y,z,w,h,d,a:front?Math.PI/2:-Math.PI/2});
  }
  plan.tables.forEach(([x,y],i)=>{
    for(let j=0;j<8;j++)add(8*i+j,x+(j%4-1.5)*1.05,y+(j<4?.425:-.425),-4.33,.492,.615,.381,j<4);
  });

  const [x,y,count,dx,base,dy]=plan.wall;
  for(let k=0;k<6;k++)for(let j=0;j<count;j++)
    add(Math.floor(j*6/count)*8+(j+k)%7,x+j*dx,y-.095,-5.6+base+dy*k+.151,.24,.30,.19,true);
  const canvas=document.createElement('canvas');
  canvas.width=1536; canvas.height=1440;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#195953';ctx.fillRect(0,0,1536,1440);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const geometry=new THREE.BoxGeometry(), offsets=new Float32Array(units.length*2);
  const material=lit(new THREE.MeshStandardMaterial({map,roughness:.42}),function atelierUV(sh){
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aEdition;')
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        vec2 panel=abs(normal.z)>.5 ? uv : vec2(.065+.023*uv.x,.41+.2*uv.y);
        vMapUv=aEdition+(.012+.976*panel)/vec2(8.,6.);`);
  });
  const boxes=new THREE.InstancedMesh(geometry,material,units.length);
  boxes.name='Atelier Editions';
  units.forEach(({code,x,y,z,w,h,d,a},i)=>{
    boxes.setMatrixAt(i,new THREE.Matrix4().makeRotationY(a>0?Math.PI:0)
      .scale(new THREE.Vector3(w,h,d)).setPosition(x,z,-y));
    offsets.set([code%8/8,1-(Math.floor(code/8)+1)/6],i*2);
  });
  geometry.setAttribute('aEdition',new THREE.InstancedBufferAttribute(offsets,2));
  boxes.userData.list=units;
  boxes.userData.load=()=>{
    boxes.userData.load=null;
    plan.series.forEach(([brand,name,id,price,names,colors],i)=>{
      const artwork=new Image();
      artwork.onload=()=>{
        for(let j=0;j<8;j++){
          const x=j*192,y=i*240;
          ctx.drawImage(artwork,x+9,y+9,174,174);
          ctx.fillStyle='#112320';ctx.fillRect(x+9,y+176,174,55);
          ctx.textAlign='center';ctx.fillStyle='#f9d692';ctx.font='bold 18px Arial';ctx.fillText(name,x+96,y+199,164);
          ctx.fillStyle='#fdf3d8';ctx.font='12px Arial';ctx.fillText('BLIND BOX   /   0'+(i+1),x+96,y+220);
        }
        map.needsUpdate=true;
      };
      artwork.src='./editions52/design'+(i+3)+'.webp';
      for(let j=0;j<8;j++){
        const x=j*192,y=i*240;
        ctx.fillStyle='#'+colors[0];ctx.fillRect(x,y,192,240);
        ctx.fillStyle='#102a2c';ctx.fillRect(x+9,y+9,174,222);
        ctx.fillStyle='#ffda99';ctx.textAlign='center';ctx.font='bold 17px Arial';
        ctx.fillText('SERIES 0'+(i+1),x+96,y+40);
        ctx.font='bold 70px Georgia';ctx.fillText('?',x+96,y+120);
        ctx.font='bold 19px Arial';ctx.fillStyle='#fff';ctx.fillText(name,x+96,y+165,165);
        ctx.font='15px Arial';ctx.fillText('BLIND BOX',x+96,y+204);
      }
      map.needsUpdate=true;
    });
  };
  boxes.receiveShadow=true;
  scene.add(boxes);products.push(boxes);
  return boxes;
}
