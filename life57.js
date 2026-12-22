import plan60 from './stock60.js';
import {navigation} from './ui59.js?v=102';
import {photo} from './retail57.js';
import {guest,normalizeLook,wardrobePreview} from './guest57.js?v=102';
import {currentCall} from './call57.js';
import {pocket,ride} from './pocket57.js';
import wardrobe from './life57/wardrobe.js';
import {skyline} from './sky57.js?v=60';
import * as T from 'three';

const $=id=>document.getElementById(id);
const read=(key,d)=>{try{return JSON.parse(localStorage.getItem(key))??d}catch{return d}};
const price=row=>Math.max(1,Math.round(Number(row[1])||299));
export function life(options){
 const {scene,camera,stock,bag,flash,travel,escape,settle,available,titles,readBook,canGo}=options;
 const retail=stock?plan60.retail.all:[],sky=skyline({...options,retail:plan60.retail.sky});
 const phone=$('phone57'),host=$('apps57'),status=$('notify57');
 let cleanup,screen='',courier,order,orderTimer,turn=0;
 const dirScratch=new T.Vector3();
 let look=normalizeLook(read('look57',null));
 function node(tag,text,parent=host){
   const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n
 }
 function button(text,click,parent){const b=node('button',text,parent);b.onclick=click;return b}
 function clear(){cleanup?.();cleanup=null;host.replaceChildren()}
 function show(page='home'){
   if(!phone.open){escape();phone.showModal()}
   clear();screen=page;host.scrollTop=0;nav.title(page);
   const action={home,closet,store,calls,library,city:()=>pocket(host,true),blocks:()=>pocket(host,false),play,studio,suite,travel:destinations,spin:()=>ride(host,true),wheel:()=>ride(host,false)}[page];
   cleanup=action?.();
 }
 const nav=navigation({phone,host,node,button,show,gfx:options.gfx59,available});
 function home(){
   nav.home();
   if(order)node('p','กำลังจัดส่ง '+stock.items[order.id][0]);
 }
 function go(x,y=-3,a=0,t=0){
   dismount();phone.close();travel(x,y,a,t)
 }
 function destinations(){
   node('h3','โถงและทางเดิน');
   button('โถงเรือนกระจก',()=>go(562,-3,.116,.124));
   button('กลับโถงหนังสือ',()=>go(-5,-2));
   button('ถนนหนังสือ',()=>go(57));
   const distance=node('details');node('summary','เลือกหลักกิโลเมตร',distance);
   for(let i=0;i<=10;i++)button(i+' กม.',()=>go(560+i*1000+(i===10?-2:1),-3,i===10?Math.PI:0),distance);
   node('h3','ร้านและสถานที่ช่วง 100 เมตรแรก');
   sky.names.forEach((n,i)=>button(n,()=>visit(i)))
 }
 function visit(i){
   go(sky.center(i),3.6,Math.PI/2)
 }
 function library(){
   const input=node('input');input.type='search';input.placeholder='ค้นหนังสืออ่านฟรี '+Object.keys(titles).length+' เรื่อง';input.setAttribute('aria-label','ค้นหนังสืออ่านฟรี');
   const list=node('div');list.className='library59';
   input.oninput=()=>{
     list.replaceChildren();
     for(const [id,t] of Object.entries(titles))if(t.toLowerCase().includes(input.value.trim().toLowerCase()))button(t,()=>{phone.close();readBook(id)},list);
     if(!list.childElementCount)node('p','ไม่พบหนังสือที่ค้นหา',list)
   };
   input.oninput();
 }
 function calls(){
   const api=currentCall(),s=api?.state;
   node('h2',s?s.name:'โทรหาเพื่อน');
   if(!api){node('p','รอเชื่อมต่อห้องออนไลน์');button('เชื่อมต่ออีกครั้ง',()=>show('calls'));return}
   if(s){
     node('p',({incoming:'สายเข้า',connecting:'กำลังเปิดเสียง',ringing:'กำลังเรียก',live:'กำลังสนทนา'})[s.phase]);
     if(s.phase==='incoming')button('รับสายและเปิดไมค์',()=>api.accept());
     if(s.phase==='live')button('เปิดเสียง',()=>api.play());
     button('วางสาย',()=>api.end());
   }else{
     node('p','โทรแบบตัวต่อตัว ใช้ไมโครโฟนเมื่ออีกฝ่ายรับสายเท่านั้น');
     for(const [id,p] of api.peers)button('โทร • '+p.name,()=>api.dial(id));
     if(!api.peers.size)node('p','ยังไม่มีเพื่อนในห้อง');
     button('อัปเดตรายชื่อ',()=>show('calls'))
   }
 }
 function notify(){
   const s=currentCall()?.state;
   status.hidden=!s&&!order;
   status.textContent=s?(s.phase==='incoming'?'สายเข้า • ':'โทร • ')+s.name:order?'ส่งของ • '+Math.ceil(Math.max(0,order.at-Date.now())/1000)+' วิ':'';
   status.onclick=()=>show(s?'calls':'store');
   if(phone.open&&screen==='calls')show('calls');
 }
 window.addEventListener('phone57',notify);
 function closet(){
   const wrap=node('div');wrap.className='fitting57';
   const viewer=node('div',null,wrap),form=node('div',null,wrap);
   const model=wardrobePreview(viewer);let zoom=true;
   function draw(){model.draw(look,zoom,turn);localStorage.setItem('look57',JSON.stringify(look))}
   node('h2','ห้องแต่งตัว',form);
   button('ใบหน้า / เต็มตัว',()=>{zoom=!zoom;draw()},form);
   button('หมุน',()=>{turn+=Math.PI/4;draw()},form);
   for(const [i,label,total] of [[0,'รูปหน้า',120],[1,'ทรงและสีผม',100],[2,'สีผิว',5]]){
     const line=node('p',null,form),caption=node('span',null,line);
     const inp=node('input',null,line);inp.type='range';inp.min=1;inp.max=total;inp.value=look[i]+1;
     const update=()=>{caption.textContent=label+' '+inp.value+' / '+total;look[i]=Number(inp.value)-1};
     inp.oninput=()=>{update();draw()};update()
   }
   node('small','สีเสื้อ กางเกง และรองเท้าจากสินค้าที่ซื้อ',form);
   for(const k of Object.keys(bag))if(k.startsWith('p')&&wardrobe[k.slice(1)]&&bag[k][0]>0){
     const [slot,tone]=wardrobe[k.slice(1)];
     const wear=button('ใส่ • '+bag[k][1],()=>{look[slot]=tone;zoom=false;turn=0;draw()},form);
     const thumb=document.createElement('span');thumb.className='sample57';photo(thumb,+k.slice(1));wear.prepend(thumb)
   }
   button('ชุดเริ่มต้น',()=>{look.splice(3,3,...normalizeLook([]).slice(3));zoom=false;draw()},form);
   button('ซื้อเสื้อผ้า',()=>show('store'),form);draw();return model.stop
 }
 function eta(id){
   const unit=options.shops.find(u=>u.indices?.includes(id));
   const distance=Math.hypot(camera.position.x-(unit?.x||15),camera.position.z+(unit?.y||0),camera.position.y*3);
   return Math.min(60,Math.ceil(6+distance/5))
 }
 function store(){
   if(!stock){node('p','โหลดข้อมูลร้านไม่สำเร็จ');return}
   node('h2','Delivery • ฿'+available().toLocaleString());
   if(order){node('p','รอรับ '+stock.items[order.id][0]+' • หักเงินเมื่อส่งถึง');button('ยกเลิกคำสั่งซื้อ',()=>{order=null;notify();show('store')});return}
   node('p','ส่งถึงตัว • หักเงินจำลองเมื่อส่งถึง • เปลี่ยนหน้าเว็บจะยกเลิก');
   const q=node('input');q.placeholder='ค้นหาชื่อหรือแบรนด์';q.type='search';
   const picker=node('select');
   for(const [v,t] of [['0','สินค้าทั้งหมด'],['3','เสื้อ'],['4','ท่อนล่าง'],['5','รองเท้า']])node('option',t,picker).value=v;
   const list=node('div');list.className='grid57';let page=0;
   function fill(){
     list.replaceChildren();
     const ids=[];
     retail.forEach(i=>{const [t,p]=stock.items[i];if(p>0&&(!+picker.value||wardrobe[i]?.[0]===+picker.value)&&t.toLowerCase().includes(q.value.trim().toLowerCase()))ids.push(i)});
     for(const id of ids.slice(page*12,page*12+12)){
       const row=stock.items[id],card=node('div',null,list);
       const image=node('div',null,card);image.className='photo57';
       photo(image,id);node('p',row[0],card);
       const a=node('a','ดูที่ร้านต้นทาง ↗',card);a.href=row[3];a.target='_blank';a.rel='noopener';
       const b=button('สั่ง ฿'+price(row)+' • '+eta(id)+' วิ',()=>{
         if(order)return;
         if(price(row)>available()){b.textContent='เงินไม่พอ';return}
         order={id,at:Date.now()+eta(id)*1000};notify();phone.close()
       },card)
     }
     if(page)button('ย้อนกลับ',()=>{page--;fill()},list);
     if(ids.length>(page+1)*12)button('ถัดไป',()=>{page++;fill()},list);
     if(!ids.length)node('p','ไม่พบสินค้า',list);host.scrollTop=0
   }
   picker.onchange=q.oninput=()=>{page=0;fill()};fill()
 }
 function arrive(){
   const {id}=order,row=stock.items[id];order=null;notify();
   if(price(row)>available()||!settle({change:-price(row),key:'p'+id,item:[row[0],row[2],price(row)]})){flash('เงินไม่พอ • ยกเลิกการส่ง');return}
   window.__market?.inventoryChanged();flash('ได้รับ '+row[0]+(wardrobe[id]?' • เปิดห้องแต่งตัว':' • เปิดกระเป๋า'));
   if(phone.open&&screen==='store')show('store')
 }
 function deliver(){
   if(courier)courier.root.visible=false;
   if(!order)return;
   const left=(order.at-Date.now())/1000;
   if(left<=0){arrive();return}
   if(left>6||!options.active()){if(courier)courier.root.visible=false;return}
   if(!courier){
     courier=guest();courier.dress([21,53,1,0xf05c24,0x202631,0xffffff]);scene.add(courier.root);
     courier.ready.catch(()=>{});
     const parcel=new T.Mesh(new T.BoxGeometry(.39,.27,.3),new T.MeshStandardMaterial({color:0xc49b65}));
     parcel.position.set(0,1.05,-.31);courier.root.add(parcel);
   }
   const p=camera.position;
   const f=camera.getWorldDirection(dirScratch);f.y=0;f.normalize();
   let r=.2;
   for(;r<1.28+left*1.26;r+=.15)if(!canGo(p.x+f.x*r,-p.z-f.z*r,p.x+f.x*(r-.15),-p.z-f.z*(r-.15)))break;
   courier.root.visible=r>.98;
   courier.root.position.copy(p).addScaledVector(f,r-.16);courier.root.position.y=options.ground();
   courier.root.rotation.y=Math.atan2(f.x,f.z);courier.walk(performance.now()*.001,2,true)
 }
 function play(){
   node('h2','Harborland • ลานสนุก');
   if(seat)button('ลงจากเครื่องเล่น',()=>{dismount();phone.close()});
   else if(options.active()&&sky.room(camera.position.x,-camera.position.z)===0)button('ขึ้นม้าหมุน 18 วินาที',()=>sit('ride'));
   else button('ไปที่โซน',()=>visit(0));
   button('ชิงช้าจังหวะทอง',()=>show('wheel'));button('วงล้อความเร็ว',()=>show('spin'));
   button('สวนบล็อก',()=>show('blocks'));button('ขับรถส่งของ',()=>show('city'))
 }
 function studio(){
   node('h2','Studio Live • คาราโอเกะ');button('ไปที่ห้อง',()=>visit(2));
   const q=node('input');q.placeholder='ชื่อเพลง / ลิงก์ YouTube';q.type='search';
   const tv=node('div');
   function watch(id){
     if(!/^[\w-]{11}$/.test(id))return;
     tv.replaceChildren();const frame=node('iframe',null,tv);
     frame.allow='autoplay; encrypted-media; fullscreen';frame.allowFullscreen=true;
     frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1';frame.title='YouTube';
   }
   function search(){
     const t=q.value.trim();if(!t)return;
     const id=t.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/)?.[1];
     if(id||/^[\w-]{11}$/.test(t))watch(id||t);
     else window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(t+' karaoke'),'_blank','noopener')
   }
   button('ค้นหา / เปิดคลิป',search);
   q.onkeydown=e=>{if(e.key==='Enter')search()};
   node('small','ค้นเพลงบน YouTube แล้ววางลิงก์เพื่อดูบนจอใหญ่ • บางคลิปไม่อนุญาตให้ฝัง')
 }
 function suite(){
   node('h2','Centara • Skyline Suite');
   node('p','ห้องพักจำลองพร้อมวิวกรุงเทพฯ');button('ไปที่หน้าห้อง',()=>visit(1));
   if(options.active()&&sky.room(camera.position.x,-camera.position.z)===1)
     button('พักบนเตียง • มองวิว',()=>{sit('rest');options.face(1.2,-.07)});
   if(seat?.mode==='rest')button('ลุกจากเตียง',()=>go(sky.center(1),13,Math.PI/2))
 }
 phone.onclose=()=>{if(!phone.open){clear();screen=''}};
 phone.onkeydown=e=>{
   if(e.code==='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select')){
     e.preventDefault();phone.close();
   }
   e.stopPropagation();
 };phone.onpointerdown=e=>e.stopPropagation();
 $('home57').onclick=()=>show();$('off57').onclick=()=>phone.close();
 $('launch57').onclick=()=>show();
 window.addEventListener('keydown',e=>{
   if(e.code==='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!window.__uiBusy&&!e.target.closest('input,textarea,dialog')&&$('start').style.display==='none'&&$('reader').style.display!=='grid'){
     if(phone.open)phone.close();else show();
   }
 });
 function context(x,y){
   const i=sky.room(x,y);
   if(i<0||!options.active())return;
   if(i<3)return {k:'life',page:['play','suite','studio'][i],t:sky.names[i]};
   if(y>13.6&&y<18.8&&Math.abs(x-sky.center(sky.bay(x)))<3)return {k:'checkout57',t:'ชำระเงิน'}
 }
 let last=0,seat=null;
 function sit(mode){
   const i=sky.bay(camera.position.x);
   if(mode==='ride'&&!sky.hasRide(i)){flash('รอเครื่องเล่นสักครู่');return}
   const angle=sky.angle();
   if(mode==='ride')options.face(angle+Math.PI/2,-.09);
   $('hover').textContent='';
   $('zone').textContent='ชั้น 3 · '+sky.names[i];
   seat={mode,i,angle,until:performance.now()+(mode==='ride'?18500:90000)};
   phone.close()
 }
 function dismount(){
   if(!seat)return;
   const {i,mode}=seat;seat=null;
   if(options.active()&&sky.bay(camera.position.x)===i)camera.position.set(sky.center(i),1.6,mode==='ride'?-9.5:-13)
 }
 function seated(){
   if(!seat)return;
   const {mode,i}=seat;
   if(performance.now()>seat.until||!options.active()||sky.bay(camera.position.x)!==i){dismount();return}
   const a=sky.angle();
   if(mode==='ride'){
     camera.rotateOnWorldAxis(T.Object3D.DEFAULT_UP,a-seat.angle);
     seat.angle=a;
     camera.position.set(sky.center(i)+1.26*Math.cos(a),1.67,-13-1.26*Math.sin(a));
   }else camera.position.set(sky.center(i)-2.35,1.59,-13)
 }
 return {sky,seated,get sitting(){return !!seat},wearable:k=>k.startsWith("p")&&!!wardrobe[k.slice(1)],wear(k){const [slot,tone]=wardrobe[k.slice(1)];look[slot]=tone;show("closet");host.querySelector(".fitting57 button").click()},get look(){return look},show,context,update(){
   sky.update(options.active());deliver();
   if(order&&performance.now()-last>500){last=performance.now();notify()}
 }}
}
