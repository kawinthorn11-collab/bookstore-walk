// node build_refill61.mjs <previous catalog/db> <recent exports>
import {reserve,seen} from './build_unique60.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const [archive,recent]=process.argv.slice(2);
const starts=[0,28,32,36,40,44,48,52,56,60,72,84];
const stats={};
fs.mkdirSync('refill61',{recursive:true});
function code(s){return String(s||'').replace(/-/g,'').match(/97[89]\d{10}/)?.[0]}
for(const shop of ['kino','ab']){
 for(const [,,,im,url,,, ,isbn] of JSON.parse(fs.readFileSync('supplement-'+shop+'.json'))){
  for(const id of [isbn,im,url].map(code))if(id)seen.add('1:'+id);
 }
}
// Avoid alternate bindings of an existing title even if the ISBN differs.
const work=t=>t.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\p{Z}\p{C}\s]/gu,'')
 .replace(/(paperback|hardback|hardcover|softcover|massmarketpaperback|boardbook|\u0e1b\u0e01\u0e41\u0e02\u0e47\u0e07|\u0e1b\u0e01\u0e2d\u0e48\u0e2d\u0e19)$/,'');
const titles=new Set(Array.from(seen).filter(k=>k.startsWith('0:')).map(k=>work(k.slice(2))));
for(const shop of ['ab','kino']){
 const kino=shop==='kino', books=[];
 const counts=stats[shop]={};
 for(const file of [...(kino?[]:[recent+'/front61.ndjson']),recent+'/'+(kino?'kino61':'asia61')+'.ndjson',archive+'/'+shop+'.ndjson']){
  let added=0;
  for await(const line of createInterface({input:fs.createReadStream(file)})){
   if(!line||books.length>=113400)break;
   let r;try{r=JSON.parse(line)}catch{continue}
   if(kino?r.type!=='book'&&!r.cat?.startsWith('BOOKS'):!r.sku?.startsWith('BOO'))continue;
   const title=(r.title||r.name||'').trim(), slug=r.handle||r.url_key;
   const image=kino?r.imgs?.[0]?.[0]:r.image?.url||r.imgs?.[0];
   const price=Math.round(r.price??r.price_range?.minimum_price?.final_price?.value);
   if(!title||!slug||!(price>0)||!/^(https:\/\/cdn\.shopify\.com\/|https:\/\/media\.asiabooks\.com\/).+\.(jpg|png|jpeg|webp)(\?|$)/i.test(image)||/placeholder|noimage|no-image/i.test(image))continue;
   const isbn=code(r.isbn)||code(slug)||code(image);
   if(!isbn||code(image)&&code(image)!==isbn)continue;
   const url=kino?'https://kinokuniya.co.th/products/'+encodeURIComponent(slug):r.url||'https://www.asiabooks.com/'+slug+(r.url_suffix??'.html');
   const key='a'+createHash('sha256').update(shop+':'+slug.toLowerCase()).digest('hex').slice(0,12);
   if(isbn.split('').reduce((a,x,i)=>a+x*(i%2?3:1),0)%10!==0)continue;
   const name=work(title);
   if(!name||titles.has(name)||!reserve(title,isbn,image,url,key))continue;
   titles.add(name);
   books.push([title,r.vendor||'',price,image,url,kino?(r.cat||'Books').split(' > ').slice(0,3).join(' · '):'Books',key,r.stock_status||r.stock||'',isbn]);
   added++;
  }
  counts[file.split('/').pop()]=added;
 }
 assert(books.length>=84);
 books.sort((a,b)=>a[5].localeCompare(b[5],'en')||a[0].localeCompare(b[0],'en'));
 const racks=Array.from({length:84},()=>[]);
 books.forEach((row,i)=>racks[Math.floor(i*84/books.length)].push(row));
 for(let j=0;j<starts.length-1;j++){
  const from=starts[j];
  fs.writeFileSync('refill61/'+shop+'-'+from+'.json',JSON.stringify(racks.slice(from,starts[j+1])));
 }
 console.log(shop,books.length,counts);
}
fs.writeFileSync('refill61/counts.json',JSON.stringify(stats));
