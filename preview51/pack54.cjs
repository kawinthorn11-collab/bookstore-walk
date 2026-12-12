// Pack independently licensed menu photographs and artwork for each counter.
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
 const p=await b.newPage();
 await p.goto('http://127.0.0.1:8176/editions54/credits.md');
 const rows=JSON.parse(fs.readFileSync('editions54/stock.js','utf8').replace('export default ','').trim().slice(0,-1));
 for(const [id,list] of Object.entries(rows)){
 const url=await p.evaluate(async list=>{
 const c=document.createElement('canvas');c.width=2048;c.height=896;
 const ctx=c.getContext('2d');
 await Promise.all(list.map(async(item,k)=>{
     const im=new Image();im.src='../'+item.image;await im.decode();
     const x=k%4*512,y=k<4?0:448;
     ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,512,448);ctx.clip();
     ctx.fillStyle='#161919';ctx.fillRect(0,0,512,448);
     const f=Math.max(508/im.width,330/im.height);
     ctx.drawImage(im,256-im.width*f/2,166-im.height*f/2,im.width*f,im.height*f);
     const grad=ctx.createLinearGradient(0,238,0,362);
     grad.addColorStop(0,'#14181700');grad.addColorStop(1,'#141817');
     ctx.fillStyle=grad;ctx.fillRect(0,238,512,124);
     ctx.fillStyle='#141817';ctx.fillRect(0,362,512,86);
     ctx.fillStyle='#fff7e7';ctx.font='bold 31px Tahoma';ctx.fillText(item.name,19,370,475);
     ctx.font='21px Tahoma';ctx.fillStyle='#e6c591';ctx.fillText(item.vendor.toUpperCase(),19,417,295);
     ctx.font='bold 33px Tahoma';ctx.textAlign='right';ctx.fillText('฿'+item.price.toLocaleString('en-US'),488,418,163);
     ctx.restore()
 }));
 return c.toDataURL('image/webp',.93)
 },list);
 fs.writeFileSync('editions54/stand'+id+'.webp',Buffer.from(url.split(',')[1],'base64'))
 }
 }finally{await b.close()}
})()
