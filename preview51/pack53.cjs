// Run against the local project server. Pack the product cards for mobile streaming.
const {chromium}=require("playwright"),fs=require("fs");
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
 const p=await b.newPage();
 await p.goto("http://127.0.0.1:8176/editions53/credits.md");
 const rows=JSON.parse(fs.readFileSync("editions53/collection.js","utf8").replace("export default ","").trim().slice(0,-1));
 rows[811].push(...rows[402].slice(0,30-rows[811].length));
 rows[812]=[501,502,701,702].flatMap(n=>rows[n]).slice(0,30);
 for(let n=801;n<=812;n++){
 const list=rows[n];if(list.length!==30)throw Error('incomplete '+n);
 const url=await p.evaluate(async list=>{
 const c=document.createElement('canvas');c.width=1600;c.height=1536;const ctx=c.getContext('2d');
 await Promise.all(list.map(async(item,k)=>{
     const im=new Image();im.src='../'+item.image;await im.decode();
     const j=k%15,x=(j%5)*320,y=Math.floor(k/5)*256;
     ctx.fillStyle='#342c22';ctx.fillRect(x,y,320,256);
     ctx.fillStyle='#d9bc82';ctx.fillRect(x+3,y+3,314,250);
     ctx.fillStyle='#fff9ec';ctx.fillRect(x+5,y+5,310,246);
     ctx.fillStyle='#2e2a24';ctx.fillRect(x+5,y+215,310,36);
     let f=Math.min(303/im.width,207/im.height);
     ctx.drawImage(im,x+160-im.width*f/2,y+110-im.height*f/2,im.width*f,im.height*f);
     ctx.font='bold 18px Tahoma';ctx.fillStyle='#ffe6af';ctx.fillText(item.name,x+9,y+240,219);
     ctx.fillStyle='white';ctx.fillText('฿'+item.price,x+240,y+240,72);
 }));
 return c.toDataURL('image/webp',.91)
 },list);
 fs.writeFileSync('editions53/stand'+n+'.webp',Buffer.from(url.split(',')[1],'base64'))
 }
 }finally{await b.close()}
})()
