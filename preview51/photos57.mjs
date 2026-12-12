import {execFileSync} from 'node:child_process';
import {relative,sep} from 'node:path';
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadCourtProducts,courtProductPhoto} from '../court-products.js';
import {catalog} from '../retail57.js';
import wardrobe from '../life57/wardrobe.js';
import assert from 'node:assert/strict';
globalThis.fetch=async url=>new Response(readFileSync(url));
const tracked=new Set(execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:25000000}).split('\0'));
const read=name=>JSON.parse(readFileSync(name,'utf8'));
const mall=read('mall.json'),ids=catalog(mall),images=new Set(),table=[];
for(const i of ids){
 const row=mall.items[i];assert.ok(!images.has(row[2]));images.add(row[2]);
 assert.ok(existsSync('mall/m/p'+Math.floor(i/400)+'.jpg'));
}
const shops=read('court-shops.json').levels.flat().map(([n,name])=>[n,name]);
for(const [id,name] of [...shops,[401,'PISEN LAB'],[402,'TECH GALLERY'],[501,'GINGER FARM KITCHEN'],[502,'CHIN BO DANG'],[701,'NARA'],[702,'foodwOrld'],...Array.from({length:12},(_,i)=>[901+i])]){
 const rows=await loadCourtProducts(id),hashes=new Set();
 for(const item of rows){
   assert(!item.imageGenerated&&!item.imageIllustrative&&item.display&&item.source,item.key);
   assert(!/design[0-9]|fashion[0-9]|dining[0-9]|metmuseum/i.test(item.image+item.source));
   const file=fileURLToPath(courtProductPhoto(item.key));
   assert.equal(file,fileURLToPath(new URL(item.image, new URL('../',import.meta.url))),item.key);
   const path=relative(process.cwd(),file).split(sep).join('/');
   assert(tracked.has(path),path);
   const hash=createHash('sha256').update(readFileSync(file)).digest('hex');
   hashes.add(hash)
 }
 table.push([id,name||rows[0]?.vendor||'Ros Niyom',rows.length,hashes.size,Math.max(0,100-hashes.size)]);
}
console.log(ids.length,ids.filter(i=>wardrobe[i]).length,table);
mkdirSync(new URL('v57/',import.meta.url),{recursive:true});
writeFileSync(new URL('v57/photos.csv',import.meta.url),'\uFEFFshop,location,items,unique_image_files,short_of_100\n'+table.map(r=>r.join(',')).join('\n'));
const units=['bb_shoes','run_shoes','football','denim','western','casual','lifestyle'];
const names=['Sneakers','Running','Sport','Denim','Western','Casual','Lifestyle'];
const byZone=units.map((unit,index)=>{
  const [start,count]=mall.zones[unit];
  const available=ids.filter(i=>i>=start&&i<start+count).length;
  const displayed=Math.min(120,available);
  return [names[index],available,displayed,Math.max(0,100-displayed)];
});
console.log(byZone);
writeFileSync(new URL('v57/sky.csv',import.meta.url),'\uFEFFshop,source_image_urls,displayed_per_branch,short_of_100\n'+byZone.map(r=>r.join(',')).join('\n'));
