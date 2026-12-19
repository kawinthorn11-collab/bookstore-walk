import fs from 'node:fs';
import p from '../stock60.js';
import {assignBooks} from '../unique60.js';
const json=name=>JSON.parse(fs.readFileSync(name+'.json'));
const mall=json('mall'),{avenue,names,base,district,sky}=p.retail;
const cells=(rows)=>rows.map(([t,v])=>'<tr><td>'+t+'</td><td>'+v.toLocaleString('en')+'</td></tr>').join('');
const table=(title,rows)=>'<article><h2>'+title+'</h2><table>'+cells(rows)+'</table></article>';
const room=(id,name)=>{
 const cases=assignBooks(id,json('supplement-'+id),json('store-covers/'+id),t=>t);
 const rows=[['ส่วนขยาย • ระดับพื้น',0,12],['ชั้นสูง • ระดับสอง',12,20],['ชั้นสูง • ระดับสาม',20,28],['ถนนหนังสือ',28,52],['ห้องอ่าน 3F',52,56],['ห้องอ่าน 6F',56,60],['ผังห้าง L6',60,72],['ชั้นราง 6F',72,84],['รวมทั้งชุด',0,84]];
 return table(name,rows.map(([label,a,b])=>[label,cases.slice(a,b).flatMap(c=>c.books).length]));
};
let html=`<!doctype html><html lang="th"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>Bookstore Walk · V60</title><style>
body{font:16px/1.7 Tahoma,sans-serif;background:#f6f4ee;color:#143d37;max-width:1120px;margin:40px auto;padding:0 18px}h1{line-height:1.4}h2{font-size:20px;margin:0 0 12px}section{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));margin-bottom:20px}article{background:white;border-radius:16px;padding:20px}table{width:100%;border-collapse:collapse}td{border-top:1px solid #eee;padding:7px}td+td{text-align:right;font-weight:bold}img{width:100%;border-radius:12px}small{color:#876029;font-weight:bold;letter-spacing:2px}</style><small>BOOKSTORE WALK &nbsp; / &nbsp; V60</small>
<h1>ร้านและชั้นหนังสือหลังตัดรายการซ้ำ</h1><p>ภาพจากเว็บทดสอบที่ตำแหน่งเดียวกันทั้งสองรุ่น • จำนวนด้านล่างนับตามแผนจัดวางและแค็ตตาล็อกในโลกจำลอง ณ รุ่น 5ee8b70 ไม่ได้ยืนยันสต็อกหน้าสาขา</p>
<section><div><h2>ก่อนปรับ • V59</h2><img src="before-walk.jpg"><img src="before-annex.jpg"></div><div><h2>หลังปรับ • V60</h2><img src="after-walk.jpg"><img src="after-annex.jpg"></div></section>
<section>`+room('kino','Kinokuniya')+room('ab','Asia Books')+'</section><section>'+table('ถนนหนังสือ • ร้านแบรนด์',names.map((name,i)=>[name,avenue[i].length]))+'<div>'+table('Sky Avenue',['Sneakers','Running','Sport','Denim','Western','Casual','Lifestyle'].map((name,i)=>{
 const [s,n]=Object.values(mall.zones)[[0,2,3,5,6,7,8][i]];return [name,sky.filter(v=>v>=s&&v<s+n).length];
}))+'<br>'+table('แบรนด์ในผังห้าง • เมนูสินค้า',Object.entries(district).map(([k,v])=>[k,v.length]))+'</div></section><p>ชุดหนังสือเสริมนับแยกจากชั้นร้านเดิมและหนังสืออ่านฟรี ตัวเลขเมนูสินค้าเป็นจำนวนในรายการซื้อ ร้านที่ของน้อยจะมีที่ว่างบนชั้น ภาพที่ต่างไฟล์ต่างมุมอาจเป็นสินค้ารุ่นเดียวกันได้</p></html>';
import {loadCourtProducts} from '../court-products.js';
import {counter60} from '../unique60.js';
globalThis.fetch=async url=>({ok:true,json:()=>JSON.parse(fs.readFileSync(url))});
const allShops=json('court-shops').levels.flat();
const counters={401:'Pisen Lab',402:'Tech Gallery',501:'Ginger Farm Kitchen',502:'Chin Bo Dang',701:'Nara Thai Cuisine',702:'foodwOrld'};
const promenade=['Apple','Starbucks','Bonchon','Ros Niyom Snacks','S&P Bakery','Ginger Farm Kitchen','SEE FAH','NARA Thai Cuisine','Ros Prod','Hua Seng Hong','Ros Niyom Noodles','Ros Niyom Thai'];
const counts=[],others=[];
for(const id of Object.keys(p.court).map(Number)){
 const raw=await loadCourtProducts(id),count=area=>counter60(raw,id,area).length;
 const name=allShops.find(a=>a[0]===id)?.[1]||counters[id]||promenade[id-901];
 if(id<400)counts.push([name+' • '+count('circle')+' / '+count('tickets'),count('district')]);
 else others.push([name+' • '+count('upper'),count('district')]);
}
html=html.replace('</html>','<h2>รายการแยกตามจุดขาย</h2><p>ตัวเลขหลังชื่อคือจำนวนในโถงวงกลม / โถง 7 ชั้น หรือที่จุดขายย่อย ส่วนคอลัมน์ขวาคือจำนวนที่แยกไว้ให้ร้านในผังห้าง ตัวเลข 0 หมายถึงยังไม่มีสินค้าเฉพาะจุดนั้น</p><section>'+table('โถงวงกลม / โถง 7 ชั้น',counts)+'<div>'+table('จุดขายย่อย',others)+'<br>'+table('ศูนย์อาหารและคาเฟ่',Object.entries(p.food).map(([k,v])=>[k,v.length]))+'</div></section></html>');
fs.writeFileSync('preview51/v60/report.html',html);
