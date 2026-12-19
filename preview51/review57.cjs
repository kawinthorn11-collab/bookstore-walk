const {webkit}=require('playwright');
(async()=>{
 const b=await webkit.launch();
 try{
  const p=await b.newPage({viewport:{width:844,height:390}});
  p.on('pageerror',console.log);
  await p.goto('http://127.0.0.1:8176/preview51/v57/review.html');
  for(const btn of await p.locator("button").all()){
   await btn.click();
   console.log(await p.evaluate(async()=>{
    const imgs=Array.from(document.images);await Promise.all(imgs.map(i=>{i.loading="eager";return i.decode()}));
    return [imgs.length,imgs.every(i=>i.naturalWidth>0),document.body.scrollWidth];
   }))
  }
 }finally{await b.close()}
})()
