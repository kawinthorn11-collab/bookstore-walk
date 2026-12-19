import fs from 'node:fs';
for(const s of ['kino','ab']){
let success=0;
for(let start of [0,28,32,36,40,44,48,52,56,60,72]){
 const book=JSON.parse(fs.readFileSync('refill61/'+s+'-'+start+'.json'))[0][0];
 for(let k of [3,4]){
 try{const r=await fetch(book[k],{signal:AbortSignal.timeout(13000)});
 const type=r.headers.get('content-type')||'';
 if(r.ok&&type.includes(k===3?'image/':'text/html'))success++;
 else console.log(s,start,r.status,book[k]);
 await r.body?.cancel()}catch(e){console.log(s,start,e.message)}
 }
 await new Promise(r=>setTimeout(r,500));
}
console.log(s,success,'/22')
}
