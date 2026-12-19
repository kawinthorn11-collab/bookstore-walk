import fs from 'node:fs';
for(let page=1;page<=20;page++){
const r=await fetch('https://kinokuniya.co.th/collections/english-books/products.json?limit=250&page='+page);
if(!r.ok)break;
const {products}=await r.json();
for(const {title,handle,variants,images,vendor,product_type} of products){
let v=variants[0];if(!v||!images.length)continue;
fs.appendFileSync('preview51/kino61.ndjson',JSON.stringify({title,handle,type:product_type,vendor,price:v.price,imgs:[[images[0].src]],isbn:handle,cat:'BOOKS > English Books',stock:v.available?'IN_STOCK':'OUT_OF_STOCK'})+'\n')}
console.log(page,products.length);if(products.length<250)break;await new Promise(r=>setTimeout(r,900))
}
