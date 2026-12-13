// Run from repository root to verify physical inventory including all room additions.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadCourtProducts} from '../court-products.js';
import {uniqueUnits} from '../destinations60.js';
import {refill61,assignBooks,counter60,omit60} from '../unique60.js';
import plan from '../stock60.js';
import titles from '../reading/titles.js';
import editions from '../reading/editions.js';
const json=file=>JSON.parse(readFileSync(file+'.json'));
const keys=new Map(),rows={};
function one(kind,key,where){
 if(!key)return;
 const k=kind+':'+key;
 if(keys.has(k))throw Error(k+' at '+where+' already in '+keys.get(k));
 keys.set(k,where);
}
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\p{Z}\p{C}\s]/gu,'');
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
function item(title,where,url,image,isbn,key){
 one('title',norm(title),where);one('sku',key,where);
 one('photo',image?.split('?')[0],where);
 one('url',url?.split('?')[0],where);
 one('isbn',String(isbn||url||'').replace(/-/g,'').match(/97[89]\d{10}/)?.[0],where);
 rows[where]=(rows[where]||0)+1;
}
for(const id of Object.keys(titles)){
 const [t,url,,im]=editions[id];item(t,'classics',url,im);
}
for(const f of ['catalog','gallery']){
 assert.equal(plan[f].length,0);
 for(const [t,,url,,file] of json('open-editions/'+f))item(t,f,url,digest('open-editions/'+file));
}
let n=0;
for(const [zone] of json('shelves').zones)for(const [t,,,isbn,im,h,u] of json('info/'+zone)){
 if(!omit60.has(n++))item(t,'base',u||(h?'https://kinokuniya.co.th/products/'+h:null),im.flat()[0],isbn);
}
for(const id of ['kino','ab']){
 const data=json('supplement-'+id),pages=json('store-covers/'+id);
 let racks=assignBooks(id,data,pages,norm);
 assert.equal(racks.length,84);
 assert.equal(racks.flatMap(r=>r.books).length,data.length-plan[id].length);
 const starts=[0,28,32,36,40,44,48,52,56,60,72,84];
 const original=racks;
 let added=0;
 for(const [i,start] of starts.slice(0,-1).entries()){
   const batch=json('refill61/'+id+'-'+start);
   assert.equal(batch.length,starts[i+1]-start);
   for(const rows of batch){
     assert(rows.length);
     added+=rows.length;
     for(const [, ,price,cover,url,,, ,isbn] of rows){
       assert(price>0&&/^97[89][0-9]{10}$/.test(isbn));
       assert.equal(new URL(cover).hostname,id==='kino'?'cdn.shopify.com':'media.asiabooks.com');
       assert.equal(new URL(url).hostname,id==='kino'?'kinokuniya.co.th':'www.asiabooks.com');
     }
   }
   racks=refill61(racks,start,batch,norm);
   assert.equal(original.flatMap(r=>r.books).length,data.length-plan[id].length);
 }
 assert.equal(added,Object.values(json('refill61/counts')[id]).reduce((a,b)=>a+b,0));
 for(const [i,r] of racks.entries()){
   assert(r.books.length>original[i].books.length);
   assert(original[i].books.every((b,j)=>b===r.books[j]));
   assert(r.books.length>0&&r.books.length<=1679);
   for(const [key,,,tile] of r.printed){
     assert.equal(pages[r.number][tile][0],key);
     assert(r.books.some(b=>b.key===key));
   }
   const where=id+' '+(i<12?'ground':i<28?'upper':i<52?'boulevard':i<60?'reading':i<72?'L6':'stacks');
   for(const b of r.books)item(b.title,where,b.url,b.image,b.isbn,b.key);
 }
}
const mall=json('mall'),retail=plan.retail;
assert.equal(new Set(retail.names.map(norm)).size,26);
const physical=[...Object.values(retail.base).flat(),...retail.sky,...retail.avenue.flat(),...Object.values(retail.district).flat()];
assert.deepEqual(new Set(physical.filter(n=>n<2117)),new Set(retail.all));
for(const id of physical){
 const [title,,image,url]=mall.items[id];item(title,'mall',url,image,null,'p'+id);
}
const food=json('food');
for(const [k,list] of Object.entries(plan.food))for(const i of list)item(food[k][i].n,'food',null,digest('editions53/food/'+k+'-'+i+'.jpg'));
globalThis.fetch=async url=>({ok:true,json:()=>JSON.parse(readFileSync(url))});
for(const id of Object.keys(plan.court).map(Number)){
 const raw=await loadCourtProducts(id);
 for(const area of (id<400?['circle','tickets','district']:['upper','district'])){
  for(const r of counter60(raw,id,area)){
   item(r.name,'court',r.kind==='durable'&&/products?\/|asiabooks\.com\//i.test(r.source)?r.source:null,digest(r.image.startsWith('file:')?new URL(r.image):r.image),null,r.key);
  }
 }
}
const db=json('district/world'),list=uniqueUnits(db);
const mapped=Object.values(db.levels).flatMap(l=>l.units.flatMap(u=>u.ids));
for(const i of list)one('brand',norm(db.shops[i][0].split('|')[0]),i);
assert.equal(new Set(mapped).size,mapped.length);
console.log(rows,'directory',list.length,'mapped',mapped.length,'OK');
