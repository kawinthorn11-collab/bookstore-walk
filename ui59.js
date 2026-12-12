const $=id=>document.getElementById(id);
const paths={
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 bag:'M5 7h14l2 14H3z M9 10V6a3 3 0 0 1 6 0v4',
 menu:'M3 6h18M3 12h18M3 18h13',
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 5 0 0 1 16 0v2',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1',
 expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 book:'M12 6q-5-4-10-2v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
 shop:'M4 11v10h16V11M2 9l3-6h14l3 6q-2 5-7 1-3 4-6 0-5 4-7-1M10 21v-6h4v6',
 call:'M3 4l4-2 4 6-3 3q1 3 5 5l3-3 6 4-2 4C13 24 0 11 3 4Z',
 star:'M12 2l3 7 7 .6-5.4 5 1.7 7L12 18l-6.3 3.6 1.7-7-5.4-5L9 9Z',
 arrow:'M4 12h16M13 5l7 7-7 7',
 music:'M8 17V5l12-2v12M8 17a3 3 0 1 1-3-3h3M20 15a3 3 0 1 1-3-3h3',
 moon:'M20 15A10 10 0 0 1 9 3a9 9 0 1 0 11 12Z'
};
function icon(el,key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.innerHTML='<path d="'+paths[key]+'"/>';svg.classList.add('icon59');el.prepend(svg)
}
export function navigation({phone,host,node,button,show,gfx,available}){
 const touch=document.body.classList.contains('touch');
 for(const el of document.querySelectorAll('[data-ico]'))icon(el,el.dataset.ico);
 $('choose59').onclick=()=>$('places59').showModal();
 $('help59').onclick=()=>$('manual59').showModal();
 $('places59').addEventListener('click',e=>{if(e.target.closest('section button'))$('places59').close()},true);
 for(const el of document.querySelectorAll('.sheet59')){
   el.onkeydown=e=>e.stopPropagation();
   el.onclick=e=>{if(e.target===el)el.close()};
 }
 $('find59').onclick=()=>$('sbtn').click();
 $('bag59').onclick=()=>$('tBag').click();
 $('tJump').textContent='กระโดด';
 $('tPick').textContent='หยิบ';
 $('tDuck').textContent='ย่อ';
 $('map').setAttribute('title','แตะเพื่อปิดแผนที่');
 $('map').onclick=()=>$('tMap').click();
 const names={home:'เมนู',travel:'จุดหมาย',closet:'แต่งตัว',calls:'โทรหาเพื่อน',store:'สั่งสินค้า',library:'ห้องสมุด',studio:'คาราโอเกะ',play:'สวนสนุก',suite:'ห้องพัก',blocks:'สวนบล็อก',city:'ขับรถส่งของ',wheel:'ชิงช้า',spin:'วงล้อ'};
 function title(key){
   $('title59').textContent=names[key]||'Sky Avenue';
   $('home57').style.visibility=key==='home'?'hidden':'visible';
   phone.dataset.page=key;
 }
 let tab=0;
 function home(){
   const detail=node('div',null);detail.className='identity59';
   node('b',$('pname').value || 'ผู้มาเยือน',detail);
   node('span','฿'+available().toLocaleString()+' พร้อมใช้',detail);
   const tabs=node('nav');tabs.className='tabs59';tabs.setAttribute('aria-label','หมวดเมนู');
   const panel=node('div');panel.className='actions59';
   const launch=id=>()=>{phone.close();$(id).click()};
   const action=(text,key,run,shortcut)=>{
     const b=button(text,run,panel);icon(b,key);
     if(shortcut&&!touch)node('kbd',shortcut,b);
     return b;
   };
   function select(i){
     tab=i;panel.replaceChildren();
     Array.from(tabs.children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
     if(i===0){
       action('ชั้นและร้านค้า','shop',launch('directory-button'));
       action('แผนที่ใกล้ฉัน','map',launch('tMap'),'M');
       action('ไปยังจุดหมาย','pin',()=>show('travel'));
       action('ค้นหาสินค้า','search',launch('sbtn'),'/');
       action('โทรหาเพื่อน','call',()=>show('calls'));
       action('สั่งของมาส่ง','bag',()=>show('store'));
     }else if(i===1){
       action('กระเป๋า','bag',launch('tBag'),'I');
       action('บันทึกไว้','star',launch('tMarks'),'K');
       action('ห้องแต่งตัว','person',()=>show('closet'));
       action('ห้องสมุด','book',()=>show('library'));
       action('ร้านผู้เล่น','shop',launch('market-button'));
       action('สั่งของมาส่ง','arrow',()=>show('store'));
     }else if(i===2){
       action('สวนสนุก','star',()=>show('play'));
       action('คาราโอเกะ','music',()=>show('studio'));
       action('โรงแรม Centara','moon',()=>show('suite'));
       action('สวนบล็อก','map',()=>show('blocks'));
       action('ขับรถส่งของ','arrow',()=>show('city'));
     }else{
       const row=node('label','กราฟิก',panel);row.className='quality59';
       const q=node('select',null,row);q.id='quality59';
       for(const [k,t] of gfx.levels)q.add(new Option(t,k));
       q.value=gfx.get();
       const save=button('ใช้',()=>{if(q.value!==gfx.get()){phone.close();gfx.set(q.value)}},row);
       q.onchange=()=>{save.disabled=q.value===gfx.get();save.textContent=gfx.restart(q.value)?'ใช้และโหลดใหม่':'ใช้'};q.onchange();
       const audio=()=>($('tMus').textContent.includes('🔇')?'เปิด':'ปิด')+'เพลง';
       const m=action(audio(),'music',()=>{$('tMus').click();m.childNodes[1].textContent=audio()},'N');
       if(!touch)action('กลับโหมดเดิน','person',launch('mousebtn'),'Tab');
       if(document.fullscreenEnabled)action(document.fullscreenElement?'ออกจากเต็มจอ':'เต็มจอ','expand',launch('fullbtn'),'F');
       action('วิธีเดินชม','help',launch('help59'));
       action('กลับหน้าแรก','arrow',launch(touch?'tMenu':'exitbtn'));
     }
     const meta=node('div',null,panel);meta.className='meta59';
     meta.textContent=[i===3?$('fps').textContent:$('mp').textContent.replace('👥',''),$('clock').textContent.replace('🕒','')].filter(Boolean).join(' · ');
     if(i===3){
       const a=node('a','เครดิตภาพและวัสดุ',meta);a.href='./life57/credits.html';a.target='_blank';a.rel='noopener';
     }
     host.scrollTop=0;
   }
   ['สำรวจ','ของฉัน','กิจกรรม','ตั้งค่า'].forEach((t,i)=>button(t,()=>select(i),tabs));
   select(tab);
 }
 return {home,title}
}
