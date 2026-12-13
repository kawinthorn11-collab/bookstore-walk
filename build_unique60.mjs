// node build_unique60.mjs — preserve IDs for atlas UVs, checkout and old saves.
// Reserve scarce face-out prints first. Stream order must never decide ownership.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import editions from './reading/editions.js';
import titles from './reading/titles.js';
const read=f=>JSON.parse(fs.readFileSync(f+'.json','utf8'));
const seen=new Set(), norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\p{Z}\p{C}\s]/gu,'');
function reserve(title,id,image,url,key,hash){
 const isbn=String(id||url||'').replace(/-/g,'').match(/97[89]\d{10}/)?.[0];
 const file=String(image||'').split('?')[0].split('/').pop().toLowerCase().replace(/_[0-9a-f-]{36}(?=\.)/,'');
 const keys=[norm(title),isbn,hash?null:file,url?.split('?')[0],key,hash].map((v,i)=>v&&i+':'+v).filter(Boolean);
 if(!keys.length||keys.some(k=>seen.has(k)))return false;
 keys.forEach(k=>seen.add(k));return true;
}
const skip={catalog:[],gallery:[],base:[],ab:[],kino:[]};
for(const id of Object.keys(titles)){
 const [t,u,,im]=editions[id];assert(reserve(t,null,im,u));
 seen.add('0:'+norm(titles[id]));
}
for(const f of ['catalog','gallery'])read('open-editions/'+f).forEach(([t,,u,im,,hash],i)=>{
 if(!reserve(t,null,im,u,null,hash))skip[f].push(i);
});
const shops=['kino','ab'], stock={},faces={};
for(const id of shops){
 stock[id]=read('supplement-'+id);
 faces[id]=new Set(read('store-covers/'+id).flat().map(row=>row[0]));
}
function supplements(printed){
 for(const id of shops)stock[id].forEach(([t,,,im,u,,key,,isbn],i)=>{
  if(faces[id].has(key)===printed&&!reserve(t,isbn,im,u,key))skip[id].push(i);
 });
}
supplements(true);
import {createHash} from 'node:crypto';
import {loadCourtProducts} from './court-products.js';
globalThis.fetch=async url=>({ok:true,json:()=>JSON.parse(fs.readFileSync(url))});
const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
// Keep the original IDs in storage for previously purchased goods.
const inventory=[];
for(const base of [100,200,300,400,500,700,900]){
 for(let n=1;n<=(base===900?12:base>=400?2:8);n++){
  const id=base+n,rows=await loadCourtProducts(id);
  inventory.push([id,rows]);
 }
}
skip.court={};
const reserveItems=(id,rows)=>{
 skip.court[id]=[];
 for(const item of rows){
  const url=item.kind==='durable'&&/products?\/|asiabooks\.com\//i.test(item.source)?item.source:null;
  const file=item.image.startsWith('file:')?new URL(item.image):item.image;
  if(!reserve(item.name,null,null,url,item.key,digest(file)))skip.court[id].push(item.id);
 }
};
inventory.sort((a,b)=>a[1].length-b[1].length);
for(const [id,rows] of inventory)if(id<200||id>207&&id!==304&&id!==305)reserveItems(id,rows);

skip.food={};
for(const [stall,dishes] of Object.entries(read('food'))){
 skip.food[stall]=[];
 dishes.forEach(({n},i)=>{
  if(reserve(n,null,null,null,null,digest('editions53/food/'+stall+'-'+i+'.jpg')))skip.food[stall].push(i);
 });
}
console.log('unique stall menus',Object.values(skip.food).map(a=>a.length));
assert(!skip.gallery.length&&!skip.catalog.length,'Check duplicates in open editions');
let n=0;
for(const [zone,count] of read('shelves').zones){
 const info=read('info/'+zone); assert.equal(info.length,count,zone);
 for(const [t,,,isbn,im,handle,url] of info){
  if(!reserve(t,isbn,im?.flat?.()[0],url||(handle?'https://kinokuniya.co.th/products/'+handle:null)))skip.base.push(n);
  n++;
 }
}
supplements(false);
console.log('omissions',Object.fromEntries(Object.entries(skip).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length])),n);
for(const id of shops)skip[id].sort((a,b)=>a-b);


import {uniqueUnits} from './destinations60.js';
const world=read('district/world');
const listed=uniqueUnits(world);
const mapped=new Set(Object.values(world.levels).flatMap(l=>l.units.flatMap(u=>u.ids)));
const brands=new Set(listed.filter(i=>mapped.has(i)).map(i=>world.shops[i][0].split('|')[0].toUpperCase().replace(/[^A-Z0-9]/g,'')));
console.log('Directory',listed.length,'mapped',mapped.size);
import units from './atelier/avenue55.js';
import {catalog} from './retail57.js';
const mall=read('mall'),eligible=new Set(catalog(mall));
const skyZones=['bb_shoes','run_shoes','football','denim','western','casual','lifestyle'];
const owner=new Map();
units.forEach((u,i)=>u.indices?.forEach(n=>owner.set(n,i)));
const district={},base={},sky=[],avenue=units.map(()=>[]),all=[];
const extras=['HOKA','SPIKE','ENERGETICS','PRO TOUCH','CROCS','WARRIX','YONEX'];
const replace=[11,12,13,16,17,19,20];
for(const [zone,[start,count]] of Object.entries(mall.zones)){
 const home=base[zone]=[];
 let cursor=0;
 for(let n=start;n<start+count;n++){
  const [name,,image,url,maker]=mall.items[n];
  if(n<2117&&!eligible.has(n)||!reserve(name,null,image,url))continue;
  if(n<2117)all.push(n);
  const more=extras.indexOf(maker?.toUpperCase());
  const bay=more<0?owner.get(n):replace[more];
  const rank=cursor++%10;
  const label=n>=1897?'JASPAL':n>=1740?'GREYHOUNDORIGINAL':n>=1581?'WRANGLER':n>=1331?'LEVIS':maker?.toUpperCase().replace(/[^A-Z0-9]/g,'');
  const vendor=brands.has(label)?label:n<1331&&brands.has('SUPERSPORTS')?'SUPERSPORTS':null;
  if(more>=0)avenue[bay].push(n);
  else if(zone==='run_shoes'&&rank===0)avenue[22].push(n);
  else if(skyZones.includes(zone)&&rank>=7&&rank<=9)sky.push(n);
  else if(n<2117&&rank===1&&vendor)(district[vendor]??=[]).push(n);
  else if(bay==null||replace.includes(bay)||rank<2)home.push(n);
  else avenue[bay].push(n);
 }
}
const names=units.map(u=>u.name.split(' /')[0]);
replace.forEach((n,i)=>names[n]=extras[i]);
console.log(avenue.slice(0,26).map((a,i)=>names[i]+' '+a.length).join(', '));
console.log('sky',sky.length,'base',Object.values(base).flat().length,'verified retail',all.length);
for(const [id,rows] of inventory)if(!skip.court[id])reserveItems(id,rows);
console.log('court',inventory.map(([id,rows])=>id+':'+(rows.length-skip.court[id].length)).join(' '));
const numbered=units.slice(0,26).map((_,i)=>names[i]);
assert.equal(new Set(numbered).size,26);
assert(avenue.slice(0,26).every(a=>a.length));
const physical=[...Object.values(base).flat(),...avenue.flat(),...sky,...Object.values(district).flat()];
assert.equal(new Set(physical).size,physical.length);
skip.retail={district,base,sky,avenue,names:numbered,all};

export {reserve,seen};
if(process.argv[1]===fileURLToPath(import.meta.url))fs.writeFileSync('stock60.js','// Generated by build_unique60.mjs. Original indices, never renumbered.\nexport default '+JSON.stringify(skip)+';\n');
