// One destination per brand, even if the source lists multiple department floors.
// Prefer the furnished book rooms, then a standalone entrance over a shared hall.
export function uniqueUnits(data){
 const key=i=>data.shops[i][0].split('|')[0].normalize('NFKC').toLowerCase().replace(/[\p{Z}\p{P}\p{S}\s]+/gu,'')||'id'+i;
 const units=Object.values(data.levels).flatMap(l=>l.units);
 const seen=new Set(),listed=[];
 const priority=u=>u.style?-1:u.ids.length;
 for(const u of [...units].sort((a,b)=>priority(a)-priority(b))){
   u.ids=u.ids.filter(i=>{
     const k=key(i);
     if(seen.has(k))return false;
     seen.add(k);listed.push(i);return true
   });
 }
 data.shops.forEach((_,i)=>{if(!seen.has(key(i))){listed.push(i);seen.add(key(i))}});
 return listed;
}
