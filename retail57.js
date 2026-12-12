// Preserve original indices across shelves, receipts, the wardrobe and the product atlas.
export function catalog(stock){
 const seen=new Set(),ids=[];
 const identical=new Set([498,551,552,1302,1311,1318]);
 for(const [i,[name,price,image,url]] of (stock?.items||[]).entries()){
   if(i>=2117)break;
   if(!name||/^SCL|^PC9|Color$/i.test(name)||!price||identical.has(i)||seen.has(image))continue;
   if(!/^https:\/\/cdn\.shopify\.com\/s\/files\//.test(image))continue;
   if(!/^https:\/\/www\.(supersports\.co\.th|levi\.co\.th|wrangler\.co\.th|greyhound\.co\.th|jaspal\.com)\/products\//.test(url))continue;
   seen.add(image);ids.push(i)
 }
 return ids
}
export function photo(node,id){
 node.style.backgroundImage='url(./mall/m/p'+Math.floor(id/400)+'.jpg)';
 node.style.backgroundSize='2000% 2000%';
 node.style.backgroundPosition=(id%20)*100/19+'% '+Math.floor(id%400/20)*100/19+'%';
}
