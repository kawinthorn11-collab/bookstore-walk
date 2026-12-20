// Twin pocket worlds. Coordinates and terrain are deterministic across visits.
export function pocket(host,city){
 const c=document.createElement('canvas');c.width=640;c.height=336;c.className='game57';host.append(c);
 const ctx=c.getContext('2d'),help=document.createElement('p');host.append(help);
 let savedTiles=[];try{const parsed=JSON.parse(localStorage.getItem('tiles57')||'[]');if(Array.isArray(parsed))savedTiles=parsed}catch{}
 const blocks=new Map(savedTiles);
 let x=0,y=0,dx=1,dy=0,score=0,goal=[4,3],action='วาง',active=true;
 const key=(a,b)=>a+','+b;
 const hash=(i,j)=>Math.abs(Math.floor(Math.sin(i*41+j*79)*48317));
 function frame(){
   ctx.font='bold 17px Arial';
   const size=32;
   for(let i=-10;i<=10;i++)for(let j=-5;j<=5;j++){
     const a=x+i,b=y+j,X=304+size*i,Y=152+size*j,k=hash(a,b);
     if(city){
       ctx.fillStyle='#233644';ctx.fillRect(X,Y,32,32);
       if(a%3&&b%3){
         ctx.fillStyle=['#65949b','#9d6d69','#598270','#956f58'][k%4];ctx.fillRect(X,Y,31,31);
         ctx.fillStyle='#172d39';ctx.fillRect(X+6,Y+5,19,21);ctx.fillStyle='#f8d694';ctx.fillRect(X+8,Y+7,15,2)
       }else{
         ctx.fillStyle='#f5d284';ctx.fillRect(X+2,Y+2,3,3);
       }
     }else{
       const n=blocks.get(key(a,b))??0;
       ctx.fillStyle=['#568856','#659c61','#83af65','#659c61'][k%4];ctx.fillRect(X,Y,32,32);
       if(n){
         ctx.fillStyle='#814535';ctx.fillRect(X,Y,31,31);
         ctx.fillStyle=['','#d7aa5c','#cf774a','#85c8d5','#bcc2d6'][n];ctx.fillRect(X,Y-n*2,31,25);
         ctx.fillStyle='#1e3544';ctx.fillText(n,X+10,Y+13)
       }
     }
   }
   ctx.font='bold 17px Arial';ctx.fillStyle='#ffcf52';
   if(city){
     ctx.fillRect(310+(goal[0]-x)*32,158+(goal[1]-y)*32,20,20);
     ctx.save();ctx.translate(320,168);ctx.rotate(Math.atan2(dy,dx));ctx.fillStyle='#fcf2d7';ctx.fillRect(-15,-9,30,18);ctx.fillStyle='#237296';ctx.fillRect(4,-8,6,16);ctx.restore()
   }else{ctx.fillRect(310,158,20,20);ctx.strokeStyle='white';ctx.strokeRect(304+dx*32,152+dy*32,31,31)}
   help.textContent=city?'ขับส่งพัสดุไปช่องสีทอง · ส่งแล้ว '+score+' · เป้าหมาย '+(goal[0]-x)+' แนวนอน / '+(goal[1]-y)+' แนวตั้ง':'เลือกทิศแล้ววางบล็อกได้ 4 ชั้น · พิกัด '+x+', '+y;
 }
 function step(k){
   if(!active)return;
   const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[k];
   if(move){
     [dx,dy]=move;
     if(city?(!((x+dx)%3)||!((y+dy)%3)):!blocks.has(key(x+dx,y+dy))){x+=dx;y+=dy}
     if(city&&x===goal[0]&&y===goal[1]){score++;goal=[x+(score%2?-5:4),Math.round(y/3)*3+(score%3?3:-3)]}
   }else if(!city){
     const id=key(x+dx,y+dy),n= Math.min(4,(blocks.get(id)||0)+(k==='Space'?1:-1));
     if(n>0)blocks.set(id,n);else blocks.delete(id);
     try{localStorage.setItem('tiles57',JSON.stringify([...blocks]))}catch{}
   }
   frame()
 }
 for(const [k,label] of Object.entries({ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',...city?{}:{Space:action,Backspace:'ขุด'}})){
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>step(k);host.append(b)
 }
 const press=e=>{if(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Space','Backspace'].includes(e.code)){e.preventDefault();step(e.code)}};
 host.tabIndex=-1;host.focus();host.addEventListener('keydown',press);frame();
 return ()=>{active=false;host.removeEventListener('keydown',press)}
}
export function ride(host,spin){
 const c=document.createElement('canvas');c.width=640;c.height=320;c.className='game57';host.append(c);
 const ctx=c.getContext('2d'),b=document.createElement('button');host.append(b);
 let time=0,score=0,turns=0,raf,angle=0;
 const start=performance.now();
 function draw(now){
   time=(now-start)/1000;angle=time*(spin?2.3:3.2);ctx.fillStyle='#0e2b41';ctx.fillRect(0,0,640,320);
   ctx.strokeStyle='#ffc55b';ctx.lineWidth=5;ctx.beginPath();ctx.arc(320,160,118,0,7);ctx.stroke();
   for(let j=0;j<8;j++){
     let t=angle+j*Math.PI/4;
     ctx.fillStyle=j?'#fb9472':'#ffdc61';ctx.beginPath();ctx.arc(320+118*Math.sin(t),160-118*Math.cos(t),j?12:17,0,7);ctx.fill()
   }
   ctx.fillStyle='white';ctx.fillRect(305,10,30,9);ctx.font='bold 32px Tahoma';ctx.textAlign='center';ctx.fillText(score+' / '+turns,320,170);
   if(turns<10)raf=requestAnimationFrame(draw);else b.textContent='เล่นอีกครั้ง'
 }
 b.textContent='กดเมื่อกระเช้าสีทองอยู่ด้านบน';
 b.onclick=()=>{if(turns===10){turns=score=0;b.textContent='กดเมื่อกระเช้าสีทองอยู่ด้านบน';raf=requestAnimationFrame(draw);return}turns++;if(Math.cos(angle)>.94)score++};
 raf=requestAnimationFrame(draw);return ()=>cancelAnimationFrame(raf)
}
