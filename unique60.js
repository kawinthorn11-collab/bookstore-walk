import skip from './stock60.js';
export const omit60=new Set(skip.base);
// Immutable shelf addresses, independent of which floor the visitor enters first.
export function assignBooks(id,rows,prints,norm){
  const omitted=new Set(skip[id]),remaining=new Map();
  rows.forEach(([title,publisher,price,image,url,category,key,stock,isbn],index)=>{
    if(omitted.has(index))return;
    isbn ||= url.match(/97[89][0-9]{10}/)?.[0];
    remaining.set(key,{title,publisher,price,image,url,category,key,stock,isbn,
      query:norm([title,publisher,category,isbn||''].join(' '))});
  });
  // Each of twelve real cover sheets supplies seven different racks.
  const cases=Array.from({length:84},(_,i)=>({number:Math.floor(i/7),books:[],printed:[]}));
  prints.forEach((page,p)=>page.forEach(([key,aspect,color],tile)=>{
    if(!remaining.has(key))return;
    const rack=cases[p*7+tile%7];
    rack.books.push(remaining.get(key));
    rack.printed.push([key,aspect,color,tile]);remaining.delete(key);
  }));
  const sorted=[...remaining.values()].sort((a,b)=>a.category.localeCompare(b.category,'en')||a.title.localeCompare(b.title,'en'));
  sorted.forEach((book,i)=>cases[Math.floor(i*cases.length/sorted.length)].books.push(book));
  return cases;
}

// Each counter, its 3D display and its shop dialog must agree. Leave legacy
// receipt lookups intact by filtering only display stock.
export const vendor60={APPLESTORE:901,STARBUCKSCOFFEE:902,NARATHAICUISINE:908,GINGERFARMKITCHEN:906,SEEFAH:907,
 BONCHON:105,CHAGEE:104,SOMBOONSEAFOOD:107,CINNABON:108,BEARHOUSE:208,ZARA:301,ZARAHOME:307,BERSHKA:303,PULLBEAR:302,HMHOME:306};
export const brand60=name=>name.split('|')[0].toUpperCase().replace(/[^A-Z0-9]/g,'');
const remoteIds=new Set(Object.values(vendor60));
export function counter60(rows,id,area){
 const filtered=rows.filter(r=>!skip.court[id]?.includes(r.id));
 const count=remoteIds.has(id)?Math.floor(filtered.length/3):0;
 if(area==='district')return filtered.slice(0,count);
 const local=filtered.slice(count);
 if(id>=400)return local;
 return local.filter((_,i)=>i%2===(area==='tickets'?1:0));
}

// Copy only the visited room. Reloading a room never mutates the base inventory.
export function refill61(base,start,rows,norm){
  const cases=base.slice();
  rows.forEach((batch,i)=>{
    const rack=base[start+i];
    const extra=batch.map(([title,publisher,price,image,url,category,key,stock,isbn])=>({
      title,publisher,price,image,url,category,key,stock,isbn,
      query:norm([title,publisher,category,isbn].join(' '))
    }));
    cases[start+i]={...rack,books:rack.books.concat(extra)};
  });
  return cases;
}
