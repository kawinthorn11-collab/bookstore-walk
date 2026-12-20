import shelfTitles from './reading/titles.js';
import free from './reading/free57.js';
export {shelfTitles};
const titles={...shelfTitles,...free};
export {titles};
const clean=s=>s.toLowerCase().replace(/[’']/g,'').replace(/-/g,' ').replace(/^the /,'').replace(/\s+/g,' ').trim();
const lookup=new Map(Object.entries(titles).map(([id,t])=>[clean(t),id]));
export function edition(t=''){
  return lookup.get(clean(t.split(/\s*\(|:|, or the modern prometheus/i)[0]));
}
let seq=0;
export async function readComplete(id,area,title){
  const session=++seq;
  const key='reading-page-'+id;
  const heading=titles[id];
  title.textContent=heading;
  area.innerHTML='<section class="volume"><nav><button>‹</button><input aria-label="หน้า" type="number" min="1"><span></span><button>›</button><a target="_blank" rel="noopener">PDF</a><a target="_blank" rel="noopener">ต้นฉบับ</a></nav><article>กำลังเปิดหนังสือ…</article></section>';
  const [prev,next]=area.querySelectorAll('button'), input=area.querySelector('input'), page=area.querySelector('article');
  const [pdf,src]=area.querySelectorAll('a');
  pdf.href='./reading/'+id+'.pdf';src.href='https://www.gutenberg.org/ebooks/'+id;
  try{
    const response=await fetch('./reading/'+id+'.json');
    if(!response.ok)throw new Error('HTTP '+response.status);
    const pages=await response.json();
    if(seq!==session||!area.contains(page))return;
    input.max=pages.length;
    area.querySelector('span').textContent='/ '+pages.length;
    function jump(n){
      n=Math.max(1,Math.min(pages.length,Math.floor(+n||1)));
      input.value=n;try{localStorage.setItem(key,n)}catch{}
      prev.disabled=n===1;next.disabled=n===pages.length;
      page.textContent=pages[n-1];page.scrollTop=0;
    }
    prev.onclick=()=>jump(+input.value-1);next.onclick=()=>jump(+input.value+1);
    input.onchange=()=>jump(input.value);
    let start;
    page.ontouchstart=e=>{start=e.touches[0].clientX};
    page.ontouchend=e=>{const d=e.changedTouches[0].clientX-start;if(Math.abs(d)>70)jump(+input.value-Math.sign(d))};
    jump(localStorage.getItem(key));
  }catch{if(seq===session&&area.contains(page))page.textContent='เปิดหน้าอ่านไม่ได้ กด PDF เพื่อเปิดไฟล์ทั้งเล่มได้ครับ'}
}
