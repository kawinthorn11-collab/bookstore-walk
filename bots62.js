// bots62.js — 20 AI customers living in the bookstore.
// Each customer has a name, job, backstory, taste profile, budget and mood. They walk the real floor plan
// (grid A* over the store's own collision map), browse shelves, pick books, queue at the till, pay, carry
// the shop's bag, chat with each other, eat at the food court and eventually leave while a new guest arrives.
// Their decisions and conversations are "thought" by a lightweight LLM served through 9router
// (OpenAI-compatible, default http://localhost:20128/v1, model nvidia/nvidia/nemotron-3.5-lightning-30b-a3b)
// with an offline persona-simulation brain as automatic fallback, so the store never freezes or goes empty.
import * as THREE from 'three';
import { guest } from './guest57.js?v=68';

/* ------------------------------------------------------------------ small utils */
const $ = id => document.getElementById(id);
export const rand = (() => { let s = (Date.now() >>> 0) || 62; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
const pick = a => a[Math.floor(rand() * a.length)];
const rnd = (a, b) => a + rand() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ZONE_TH = {
  thai_fiction: 'นิยายไทย', english_fiction: 'นิยายภาษาอังกฤษ', thai_nonfiction: 'สารคดีไทย', self_psych: 'พัฒนาตนเอง/จิตวิทยา',
  mystery_fantasy: 'ลึกลับ/แฟนตาซี', children: 'หนังสือเด็ก', science_history: 'วิทยาศาสตร์/ประวัติศาสตร์', languages: 'ภาษา',
  art_design: 'ศิลปะ/ออกแบบ', food_travel: 'อาหาร/ท่องเที่ยว', japanese: 'ภาษาญี่ปุ่น', chinese: 'ภาษาจีน', manga_th: 'การ์ตูนไทย',
  business: 'บริหารธุรกิจ', stationery: 'เครื่องเขียน', manga_jp: 'การ์ตูนญี่ปุ่น', manga_en: 'การ์ตูนอังกฤษ', light_novel: 'ไลท์โนเวล',
  toys: 'ของเล่น/โมเดล', jump_shop: 'สินค้าคาแรกเตอร์', gifts: 'ของขวัญ', thai_novels: 'นิยายไทย', thai_more: 'หนังสือไทยอื่น ๆ',
  young_adult: 'วัยรุ่น/Young Adult', literature: 'วรรณกรรม', arts_media: 'ศิลปะ/สื่อ', society: 'สังคม/การเมือง', hobbies: 'งานอดิเรก',
  jp_bunko: 'พ็อกเก็ตบุ๊กญี่ปุ่น', jp_general: 'หนังสือญี่ปุ่น', cn_more: 'หนังสือจีน', kids_more: 'หนังสือเด็กเพิ่มเติม',
};
const STALL_TH = { fc0: 'ข้าวมันไก่', fc1: 'ก๋วยเตี๋ยวเรือ', fc2: 'ผัดไทย · หอยทอด', fc3: 'ข้าวขาหมู', fc4: 'ส้มตำ · ไก่ย่าง', fc5: 'ราเมงญี่ปุ่น', fc6: 'ข้าวแกง', fc7: 'เครื่องดื่ม · ขนมหวาน', cafe: 'คาเฟ่ BEAN & LEAF' };

/* ------------------------------------------------------------------ 20 personas */
// likes: zone ids or '@food' / '@cafe' / shop ids. style: how they talk. budget: what they'll happily spend per visit.
const PERSONAS = [
  { id: 'namfon', name: 'น้ำฝน', age: 26, job: 'บรรณาธิการสำนักพิมพ์', style: 'สุภาพ เรียบร้อย พูดเพราะ', traits: ['ช่างสังเกต', 'ใจเย็น', 'ขี้อาย'], mood: 'ตื่นเต้นที่ได้มาเดินร้านครั้งแรก',
    story: 'เพิ่งย้ายงานจากเชียงใหม่มาทำงานที่สำนักพิมพ์ในย่านนี้ วันหยุดเลยถือโอกาสมาเดินดูชั้นหนังสือเองสักครั้ง ตั้งใจจะหานิยายลึกลับเล่มใหม่ให้ได้',
    likes: ['mystery_fantasy', 'food_travel', '@cafe'], budget: 1200, speed: 1.05,
    smalltalk: ['ชั้นนี้หนังสือหลากหลายจังเลยนะ', 'เธอว่าปกเล่มไหนสวยที่สุด?', 'กำลังหาเรื่องอ่านอยู่พอดีเลย', 'ร้านนี้บรรยากาศดีนะ เงียบกำลังดี'] },
  { id: 'tonnam', name: 'ต้นน้ำ', age: 31, job: 'วิศวกรซอฟต์แวร์', style: 'เป็นกันเอง พูดเร็ว ชอบอธิบายเป็นระบบ', traits: ['เนิร์ด', 'มีเหตุผล', 'ตลกแห้ง'], mood: 'ผ่อนคลายหลังปล่อยโค้ดเสร็จ',
    story: 'ทำงานเทคโนโลยีบริษัทใกล้ห้าง พักเที่ยงชอบแวะมาดูการ์ตูนญี่ปุ่นกับหนังสือวิทยาศาสตร์ บางทีก็ซื้อเล่มใหม่ไปอ่านก่อนนอน',
    likes: ['manga_jp', 'science_history', 'japanese'], budget: 900, speed: 1.2,
    smalltalk: ['เล่มนี้ปกสวย เหมือนอนิเมะที่ดูอยู่เลย', 'ถ้าซื้อการ์ตูนครบเซ็ตจะคุ้มไหมนะ', 'วิทยาศาสตร์นี่สนุกกว่าที่คิดอีก', 'ว่าแต่พี่ทำงานอะไรอยู่เหรอ?'] },
  { id: 'pen', name: 'ป้าเพ็ญ', age: 58, job: 'เจ้าของร้านขนมไทย', style: 'อบอุ่น ช่างคุย เหมือนป้าข้างบ้าน', traits: ['ใจดี', 'ช่างคุย', 'ขี้สงสาร'], mood: 'อารมณ์ดี ร้านขนมขายดี',
    story: 'ขายขนมไทยอยู่หน้าปากซอยมาสองสิบกว่าปี วันนี้อยากได้หนังสือสูตรขนมเล่มใหม่กับนิยายไทยสักเล่มไว้เปิดอ่านตอนบ่าย',
    likes: ['thai_novels', 'food_travel', 'thai_fiction', '@food'], budget: 800, speed: .85,
    smalltalk: ['ป้าเดินมาหาอ่านเล่น ๆ นี่แหละลูก', 'หนังสือสมัยนี้ปกสวยกันจัง', 'อยากกินของหวานกันไหมลูก แถวนี้มีร้านอะไรบ้างนะ', 'หนูทำงานที่ไหนเหรอจ๊ะ'] },
  { id: 'arm', name: 'อาร์ม', age: 22, job: 'นักศึกษาปี 3', style: 'วัยรุ่นกันเอง ใช้คำสั้น ๆ', traits: ['ขี้เล่น', 'เพื่อนเยอะ', 'ชอบลองของใหม่'], mood: 'ว่างระหว่างคาบเรียน',
    story: 'เรียนอยู่แถวนี้ วันนี้ไม่มีเรียนบ่ายเลยแวะมาดูการ์ตูนกับไลท์โนเวลชุดใหม่ งบนักศึกษามีไม่เยอะเลยต้องเลือกให้คุ้ม',
    likes: ['manga_en', 'light_novel', 'manga_th'], budget: 450, speed: 1.35,
    smalltalk: ['เรื่องนี้ดังมากพี่ เห็นคนพูดถึงเยอะ', 'งบเดือนนี้จะพอไหมเนี่ย', 'เล่มจบยังไม่ซื้อเลย รอให้ครบก่อน', 'ว่าไงบ้างพี่ ชอบแนวไหน?'] },
  { id: 'joy', name: 'พี่จอย', age: 35, job: 'ช่างภาพอิสระ', style: 'มั่นใจ เป็นมิตร ชอบแชร์ไอเดีย', traits: ['ครีเอทีฟ', 'เป็นมิตร', 'ช่างสังเกต'], mood: 'กำลังหาหนังสือสร้างแรงบันดาลใจ',
    story: 'รับงานถ่ายภาพอยู่ทั่วไป วันนี้ตั้งใจมาดูหนังสือศิลปะกับของขวัญ อยากได้แรงบันดาลใจใหม่ ๆ ให้งานถ่ายภาพคน',
    likes: ['art_design', 'arts_media', 'stationery', '@cafe'], budget: 1800, speed: 1.1,
    smalltalk: ['หนังสือเล่มนี้มุมภาพสวยมากเลย', 'ชอบที่ร้านมีมุมให้ยืนดูหนังสือด้วย', 'อยากได้สมุดปกสวยไว้จดไอเดียจัง', 'บรรยากาศที่นี่ถ่ายรูปสวยมากเลย'] },
  { id: 'fai', name: 'ฝ้าย', age: 19, job: 'นักศึกษาแฟชั่น', style: 'สดใส พูดจาสนุกสนาน', traits: ['แฟชั่นนิสต้า', 'ชอบของสวย ๆ', 'ใจเร็ว'], mood: 'มาเดินเล่นหาอะไรน่ารัก ๆ',
    story: 'เรียนออกแบบแฟชั่นปี 1 ชอบการ์ตูนไทยกับเครื่องเขียนน่ารัก ๆ กำลังหาสมุดเล่มใหม่ไว้จดแรงบันดาลใจกับของขวัญให้เพื่อน',
    likes: ['manga_th', 'gifts', 'stationery', 'toys'], budget: 700, speed: 1.3,
    smalltalk: ['อันนี้น่ารักจังเลย อยากได้', 'ปกสีสวยมาก เหมือนโปสการ์ดเลย', 'เพื่อนเราชอบแนวนี้เลยแหละ', 'พี่คิดว่าสีไหนสวยกว่ากัน?'] },
  { id: 'somboon', name: 'ลุงสมบัติ', age: 63, job: 'ข้าราชการบำนาญ', style: 'สุขุม พูดช้า ๆ มีหลักการ', traits: ['สุขุม', 'ชอบประวัติศาสตร์', 'ดื้อนิด ๆ'], mood: 'สบายใจ มาหาความรู้เพิ่ม',
    story: 'เกษียณมาได้ 3 ปี แต่ยังอ่านหนังสือทุกวัน ชอบประวัติศาสตร์กับการเมืองเป็นพิเศษ วันนี้จะมาหาหนังสือเกี่ยวกับประวัติศาสตร์เอเชียตะวันออกเฉียงใต้',
    likes: ['science_history', 'society', 'thai_nonfiction'], budget: 1500, speed: .85,
    smalltalk: ['หนังสือประวัติศาสตร์เล่มนี้เขียนละเอียดดี', 'คนรุ่นหลังควรอ่านเรื่องพวกนี้', 'ชั้นนี้จัดหมวดได้เป็นระเบียบดี', 'หนูสนใจประวัติศาสตร์บ้างไหม?'] },
  { id: 'meen', name: 'มีน', age: 28, job: 'พยาบาล', style: 'อ่อนโยน ใส่ใจ พูดเพราะ', traits: ['อ่อนโยน', 'ขี้เกรงใจ', 'รักเด็ก'], mood: 'เหนื่อยจากเวรเช้า มาเติมพลัง',
    story: 'เพิ่งออกเวรเช้าเสร็จ อยากได้หนังสือพัฒนาตนเองสักเล่มกับหนังสือเด็กไว้ฝากหลานชายวัย 6 ขวบ',
    likes: ['self_psych', 'children', 'food_travel'], budget: 900, speed: 1.1,
    smalltalk: ['หนังสือเด็กสมัยนี้ภาพสวยมาก', 'นี่ก็เป็นกำลังใจให้ตัวเองเหมือนกัน', 'หลานคงชอบเล่มนี้แน่เลย', 'วันนี้ได้พักบ้างหรือยัง?'] },
  { id: 'kao', name: 'เก้า', age: 24, job: 'บาริสต้า', style: 'ชิล ๆ เป็นกันเอง', traits: ['ใจดี', 'ชอบกาแฟ', 'ง่วงง่าย'], mood: 'อยากได้กาแฟก่อนเลย',
    story: 'ทำงานร้านกาแฟย่านนี้เอง ชอบการ์ตูนญี่ปุ่นกับเครื่องเขียน วันหยุดเลยมาเดินร้านหนังสือแล้วก็แวะหาอะไรหวาน ๆ กินต่อ',
    likes: ['manga_jp', '@cafe', 'stationery'], budget: 700, speed: 1.15,
    smalltalk: ['ร้านนี้มีมุมอ่านหนังสือด้วยแหละ', 'อยากได้เล่มใหม่ไปอ่านก่อนนอน', 'คาเฟ่ชั้นนี้หอมมากเลย ได้กลิ่นตั้งแต่หน้าประตู', 'วันนี้จะดื่มอะไรดีนะ'] },
  { id: 'prang', name: 'ปราง', age: 33, job: 'ครูประถม', style: 'ใจดี ชัดถ้อยชัดคำเหมือนคุณครู', traits: ['ใจดี', 'รับผิดชอบ', 'รักการอ่าน'], mood: 'มาหาหนังสือให้เด็ก ๆ',
    story: 'เป็นครูประถมอยู่โรงเรียนใกล้ ๆ วันนี้มาเลือกหนังสือเด็กกับสื่อการสอนไว้เติมมุมอ่านของห้องเรียน',
    likes: ['children', 'kids_more', 'stationery', 'thai_fiction'], budget: 1200, speed: 1.1,
    smalltalk: ['หนังสือภาพเล่มนี้เหมาะกับเด็ก ป.2 เลย', 'มุมนี้มีหนังสือให้เลือกเยอะมาก', 'เด็ก ๆ ชอบอ่านนิทานก่อนนอน', 'คุณก็รักการอ่านเหมือนกันใช่ไหม?'] },
  { id: 'chin', name: 'ชิน', age: 37, job: 'นักวิเคราะห์การลงทุน', style: 'สุภาพ มีระเบียบ ชอบพูดเรื่องตัวเลข', traits: ['จริงจัง', 'มีวินัย', 'ขี้กังวล'], mood: 'กำลังมองหาแรงบันดาลใจ',
    story: 'ทำงานการเงินในย่านนี้ พักกลางวันชอบมาดูหนังสือธุรกิจกับนิยายอังกฤษ ตั้งใจจะหาหนังสือเกี่ยวกับการลงทุนระยะยาวสักเล่ม',
    likes: ['business', 'english_fiction', '@cafe'], budget: 2000, speed: 1.2,
    smalltalk: ['หนังสือธุรกิจเล่มนี้ขายดีใช่ไหม', 'การลงทุนคือการอ่านข้อมูลให้เยอะที่สุด', 'ราคาเท่านี้ถือว่าคุ้มมากเลยนะ', 'คุณทำงานสายไหนเหรอครับ?'] },
  { id: 'muay', name: 'เจ๊หมวย', age: 45, job: 'แม่ค้าออนไลน์', style: 'เสียงดัง กระฉับกระเฉง', traits: ['คล่องแคล่ว', 'ขายเก่ง', 'ใจถึง'], mood: 'ไฟแรงหลังปิดยอดวันนี้',
    story: 'ขายของออนไลน์เก่งมาก วันนี้ว่างเลยมาเดินดูนิยายไทยกับของขวัญสำหรับลูกค้าที่เป็นแฟนคลับ',
    likes: ['thai_fiction', 'gifts', 'thai_more'], budget: 1000, speed: 1.3,
    smalltalk: ['อันนี้ถ่ายรูปขึ้นฟีดสวยเลย', 'เจ๊ว่าปกสวยไม่พอ ต้องราคาถูกด้วย', 'เล่มนี้ขายดีไหมหนู', 'ของขวัญร้านนี้มีให้เลือกเยอะนะ'] },
  { id: 'poom', name: 'ภูมิ', age: 29, job: 'สถาปนิก', style: 'ใจเย็น พูดน้อย แต่คิดลึก', traits: ['เงียบ', 'จับรายละเอียด', 'ชอบดีไซน์'], mood: 'สงบ ๆ หลังส่งงาน',
    story: 'ทำงานออกแบบอาคารในเมือง ชอบหนังสือศิลปะการออกแบบกับวรรณกรรมญี่ปุ่น วันนี้อยากได้หนังสือเกี่ยวกับงานออกแบบภายใน',
    likes: ['art_design', 'japanese', 'literature'], budget: 1600, speed: 1.0,
    smalltalk: ['หนังสือเล่มนี้จัดหน้าได้สวยดีนะ', 'ชั้นวางแบบนี้ช่วยให้เดินดูง่าย', 'สถาปัตยกรรมกับหนังสือเหมือนกันตรงที่ต้องมีจังหวะ', 'คุณชอบดีไซน์แนวไหน?'] },
  { id: 'nani', name: 'นานิ', age: 52, job: 'มัคคุเทศก์', style: 'ร่าเริง เล่าประสบการณ์เก่ง', traits: ['เป็นมิตร', 'ชอบเล่าเรื่อง', 'ใจกว้าง'], mood: 'ตื่นเต้นกับทริปใหม่',
    story: 'เป็นไกด์พาคนเที่ยวมาหลายประเทศ เดือนหน้าจะพาคณะไปญี่ปุ่น เลยมาหาหนังสือท่องเที่ยวกับหนังสือภาษาไว้เตรียมตัว',
    likes: ['food_travel', 'languages', 'japanese'], budget: 1400, speed: 1.15,
    smalltalk: ['หนังสือท่องเที่ยวเล่มนี้มีแผนที่ละเอียดดี', 'ไปญี่ปุ่นต้องหัดศัพท์ง่าย ๆ ไว้', 'ต่างประเทศก็มีร้านหนังสือสวย ๆ เยอะนะ', 'คุณเคยไปเที่ยวที่ไหนมาแล้วบ้าง?'] },
  { id: 'vee', name: 'วี', age: 21, job: 'เกมเมอร์/ครีเอเตอร์', style: 'คึกคัก ใช้ศัพท์วัยรุ่น', traits: ['คึกคัก', 'ตัวตลก', 'ชอบช้อปไม่ยั้ง'], mood: 'อยากได้ของสะสมใหม่',
    story: 'ทำช่องรีวิวเกมและการ์ตูนอยู่ที่บ้าน วันนี้มาเดินดูการ์ตูนญี่ปุ่นกับของเล่นโมเดล ตั้งใจจะหาของชิ้นใหม่ถ่ายรีวิว',
    likes: ['manga_jp', 'toys', 'jump_shop'], budget: 1300, speed: 1.45,
    smalltalk: ['ตัวนี้เท่เกินปุ๊บ ต้องซื้อปั๊บ', 'ร้านนี้มีของให้รีวิวเยอะมาก', 'ใครชอบแนวเดียวกันบ้างเนี่ย', 'พี่ดูการ์ตูนเรื่องไหนอยู่เหรอ?'] },
  { id: 'orn', name: 'คุณหญิงอร', age: 60, job: 'ข้าราชการเกษียณ', style: 'สุภาพ ทางการนิด ๆ แต่ใจดี', traits: ['สุขุม', 'มีรสนิยม', 'ขี้เหงา'], mood: 'แวะมาหาความสงบ',
    story: 'หลังเกษียณชอบปลูกต้นไม้กับอ่านนิยายไทย วันนี้ได้ยินว่ามีมุมหนังสือใหม่เลยแวะเข้ามาดู',
    likes: ['thai_fiction', 'hobbies', '@cafe'], budget: 1500, speed: .8,
    smalltalk: ['ที่นี่ตกแต่งสวยสมกับเป็นห้างหนังสือ', 'หนังสือเล่มนี้หน้าปกน่าอ่านดี', 'เด็กสมัยนี้ยังอ่านหนังสือกันบ้างไหมนะ', 'คุณมีหนังสือเล่มโปรดหรือยัง?'] },
  { id: 'toon', name: 'ตูน', age: 27, job: 'กราฟิกดีไซเนอร์', style: 'สายฮา พูดตรง', traits: ['ขี้เล่น', 'จริงใจ', 'ชอบอธิบาย'], mood: 'กำลังหาไฟใหม่ ๆ',
    story: 'ทำงานกราฟิกอยู่เอเจนซี่ในเมือง ชอบหนังสือจิตวิทยากับการ์ตูนไทย วันนี้อยากได้เล่มที่ช่วยให้ใจเย็นลงบ้าง',
    likes: ['self_psych', 'manga_th', 'arts_media'], budget: 800, speed: 1.15,
    smalltalk: ['เล่มนี้สีสันสะดุดตาดี', 'งานเยอะจนต้องหาหนังสือจิตวิทยาอ่าน', 'การ์ตูนไทยสมัยนี้สนุกไม่แพ้ต่างประเทศ', 'พี่เป็นสายไหน อ่านหรือดู?'] },
  { id: 'beer', name: 'เบียร์', age: 25, job: 'พนักงานโรงแรม', style: 'สุภาพ ร่าเริง ใส่ใจคน', traits: ['ขยัน', 'เป็นมิตร', 'ชอบกิน'], mood: 'หิวข้าวเที่ยง',
    story: 'ทำงานโรงแรมใกล้ห้าง เป็นคนชอบอ่านนิยายอังกฤษกับหนังสืออาหาร วันนี้มาหาอะไรอ่านเล่นแล้วก็จะแวะหาอะไรกินที่ศูนย์อาหาร',
    likes: ['english_fiction', 'food_travel', '@food'], budget: 700, speed: 1.25,
    smalltalk: ['นิยายอังกฤษเล่มนี้เพื่อนแนะนำมา', 'ศูนย์อาหารชั้นนี้มีให้เลือกเยอะมาก', 'อยากกินข้าวมันไก่ตอนนี้เลย', 'คุณหิวไหม เดี๋ยวไปกินด้วยกัน?'] },
  { id: 'boon', name: 'อากงบุญ', age: 71, job: 'ข้าราชการเกษียณ', style: 'พูดช้า ๆ น้ำเสียงอบอุ่นแบบผู้ใหญ่', traits: ['สุขุม', 'ขี้เล่าเรื่อง', 'ใจดี'], mood: 'เดินช้า ๆ ชื่นชมร้าน',
    story: 'อายุ 71 แล้วแต่ยังเดินตลาดและร้านหนังสือทุกสัปดาห์ ชอบอ่านประวัติศาสตร์กับสังคม และชอบจิบชาที่คาเฟ่',
    likes: ['science_history', 'society', '@cafe'], budget: 800, speed: .72,
    smalltalk: ['ร้านแบบนี้เมื่อก่อนมีเยอะนะลูก', 'หนังสือเล่มนี้ดีมาก ต้องลองอ่าน', 'เดินดูหนังสือไปเรื่อย ๆ ก็เพลินดี', 'คนรุ่นใหม่ยังรักการอ่านก็ดีใจแล้ว'] },
  { id: 'maprang', name: 'มะปราง', age: 18, job: 'นักเรียน ม.ปลาย', style: 'ขี้อาย พูดเสียงเบา แต่ซ่อนความมั่นใจ', traits: ['ขี้อาย', 'ตั้งใจเรียน', 'ชอบวาดรูป'], mood: 'กังวลเรื่องสอบนิดหน่อย',
    story: 'นักเรียน ม.ปลาย กำลังเตรียมสอบเข้ามหาวิทยาลัย วันนี้แวะมาซื้อสมุดกับหนังสือ YA เล่มใหม่ที่เพื่อนแนะนำ',
    likes: ['young_adult', 'manga_en', 'stationery'], budget: 400, speed: 1.1,
    smalltalk: ['หนังสือ YA เล่มนี้เพื่อนแนะนำมาเลย', 'สมุดเล่มนี้จดสวยดี', 'อ่านหนังสือแล้วรู้สึกผ่อนคลายขึ้นเยอะ', 'พี่อ่านเล่มนี้หรือยัง?'] },
];

/* ------------------------------------------------------------------ LLM brain via 9router */
// 9router / OpenAI proxies sometimes append an SSE terminator ("data: [DONE]") to non-stream JSON replies,
// and reasoning models can return prose around JSON. Parse tolerantly instead of trusting JSON.parse.
function parseChatJSON(text) {
  let t = String(text || '').trim();
  if (!t) return null;
  try { return JSON.parse(t); } catch {}
  t = t.replace(/data:\s*\[DONE\]\s*$/i, '').trim();
  try { return JSON.parse(t); } catch {}
  const s = t.indexOf('{'); if (s < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = s; i < t.length; i++) {
    const c = t[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; }
    else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { try { return JSON.parse(t.slice(s, i + 1)); } catch { break; } }
  }
  return null;
}

// Remote 9router deployments gate "remote API access" behind a key; its OPTIONS preflight only passes when
// the key is also in the query string (?key=), so build every gateway URL with the key carried both ways.
function apiUrl(endpoint, path, key) {
  const raw = String(endpoint || '');
  const i = raw.indexOf('?');
  const base = (i < 0 ? raw : raw.slice(0, i)).replace(/\/+$/, '');
  const q = new URLSearchParams(i < 0 ? '' : raw.slice(i + 1));
  if (key && !q.has('key')) q.set('key', key);
  const qs = q.toString();
  return base + path + (qs ? '?' + qs : '');
}

const AI_KEY = 'bots62.ai';
// phones / iOS Safari: 20 fully skinned 206-bone avatars at once can exhaust the tab's memory and make Safari reload it.
// On touch devices the 3D bodies are created lazily for the few customers actually around you (logic still 20 bots).
const MOBILE_LITE = (() => { try { return matchMedia('(any-pointer: coarse)').matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') || new URLSearchParams(location.search).has('mlite'); } catch { return false; } })();
const MAX_LIVE_AVATARS = MOBILE_LITE ? 8 : 99;
let liveAvatars = 0;
const AI_DEFAULTS = { endpoint: 'https://yellow-edward-alerts-murphy.trycloudflare.com/v1', key: '', model: 'nvidia/nvidia/nemotron-3.5-lightning-30b-a3b', enabled: true };
const AI = {
  cfg: null, status: 'idle', lastError: '', lastLatency: 0, okCount: 0, failCount: 0, queue: [], busy: false, cooldownUntil: 0, listeners: new Set(),
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(AI_KEY) || 'null'); } catch {}
    this.cfg = { ...AI_DEFAULTS, ...(s || {}) };
    if (!this.cfg.enabled) this.status = 'disabled';
    return this.cfg;
  },
  save(patch) {
    this.cfg = { ...this.cfg, ...patch }; try { localStorage.setItem(AI_KEY, JSON.stringify(this.cfg)); } catch {}
    this.cooldownUntil = 0; this.status = this.cfg.enabled ? 'idle' : 'disabled'; this.emit();
  },
  emit() { const d = this.snapshot(); for (const f of this.listeners) { try { f(d); } catch {} } window.dispatchEvent(new CustomEvent('bots62:ai', { detail: d })); },
  snapshot() { return { status: this.status, enabled: this.cfg?.enabled, endpoint: this.cfg?.endpoint, model: this.cfg?.model, hasKey: !!this.cfg?.key, ok: this.okCount, fail: this.failCount, lastError: this.lastError, lastLatency: this.lastLatency, queued: this.queue.length }; },
  onChange(f) { this.listeners.add(f); return () => this.listeners.delete(f); },
  // queue one chat request; resolves to text or null (never throws)
  ask(messages, { maxTokens = 160, temperature = .85, timeout = 14000, priority = 0 } = {}) {
    if (!this.cfg?.enabled || !this.cfg?.key && this.cfg?.endpoint?.includes('20128')) { /* still allow endpoints without key for testing */ }
    if (!this.cfg?.enabled) { this.status = 'disabled'; return Promise.resolve(null); }
    return new Promise(resolve => {
      if (this.queue.length > 10) return resolve(null);   // shed load, fallback brain takes over
      this.queue.push({ messages, maxTokens, temperature, timeout, priority, resolve });
      this.queue.sort((a, b) => b.priority - a.priority);
      this.pump();
    });
  },
  async pump() {
    if (this.busy) return; const job = this.queue.shift(); if (!job) return;
    this.busy = true;
    if (this.status !== 'online') { this.status = 'checking'; this.emit(); }
    const t0 = performance.now(); const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), job.timeout);
    try {
      const url = apiUrl(this.cfg.endpoint, '/chat/completions', this.cfg.key);
      const headers = { 'Content-Type': 'application/json' }; if (this.cfg.key) headers.Authorization = 'Bearer ' + this.cfg.key;
      const thinking = /nemotron/i.test(this.cfg.model) ? { chat_template_kwargs: { thinking: false } } : {};
      const payload = { model: this.cfg.model, messages: job.messages, max_tokens: job.maxTokens, temperature: job.temperature, stream: false, ...thinking };
      let res = await fetch(url, { method: 'POST', headers, signal: ctrl.signal, body: JSON.stringify(payload) });
      let text = await res.text(); let data = parseChatJSON(text);
      // a provider that rejects chat_template_kwargs gets one clean retry without it
      if (!res.ok && thinking.chat_template_kwargs && (res.status === 400 || res.status === 422)) {
        delete payload.chat_template_kwargs;
        res = await fetch(url, { method: 'POST', headers, signal: ctrl.signal, body: JSON.stringify(payload) });
        text = await res.text(); data = parseChatJSON(text);
      }
      if (!res.ok) throw new Error((data?.error?.message || text || ('HTTP ' + res.status)).slice(0, 140));
      const msg = data?.choices?.[0]?.message || {};
      let out = msg.content;
      // reasoning-capable models may put the answer in reasoning_content when content is empty: take its last non-empty line
      if (!out && msg.reasoning_content) { const lines = String(msg.reasoning_content).split(/\n+/).map(x => x.trim()).filter(Boolean); out = lines[lines.length - 1]; }
      if (!out) throw new Error('empty reply');
      this.lastLatency = Math.round(performance.now() - t0); this.okCount++; this.status = 'online'; this.lastError = '';
      job.resolve(String(out).trim());
    } catch (e) {
      this.failCount++; this.lastError = (e?.name === 'AbortError' ? 'timeout' : (e?.message || String(e))).slice(0, 140);
      this.status = 'fallback'; this.cooldownUntil = Date.now() + 25000;   // don't hammer a missing gateway
      job.resolve(null);
    } finally {
      clearTimeout(timer); this.busy = false; this.emit(); setTimeout(() => this.pump(), 60);
    }
  },
  async test() {
    this.status = 'checking'; this.emit();
    try {
      const headers = this.cfg.key ? { Authorization: 'Bearer ' + this.cfg.key } : {};
      const r = await fetch(apiUrl(this.cfg.endpoint, '/models', this.cfg.key), { headers, signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('models HTTP ' + r.status);
      const out = await this.ask([{ role: 'user', content: 'ตอบแค่คำว่า พร้อม' }], { maxTokens: 40, timeout: 25000, priority: 9 });
      return out ? { ok: true, reply: out } : { ok: false, error: this.lastError || 'chat failed (key หรือผู้ให้บริการ?))' };
    } catch (e) { this.status = 'fallback'; this.lastError = e.message || String(e); this.emit(); return { ok: false, error: this.lastError }; }
  },
};

/* ------------------------------------------------------------------ navigation grid over the store's own collision map */
const NAV = { X0: -35.4, X1: 59.4, Y0: -25.4, Y1: 39.4, C: .55, cols: 0, rows: 0, ok: null, ready: false };
const cellIx = (x, y) => { const cx = Math.floor((x - NAV.X0) / NAV.C), cy = Math.floor((y - NAV.Y0) / NAV.C); return (cx < 0 || cy < 0 || cx >= NAV.cols || cy >= NAV.rows) ? -1 : cy * NAV.cols + cx; };
const cellX = ix => NAV.X0 + ((ix % NAV.cols) + .5) * NAV.C;
const cellY = ix => NAV.Y0 + (Math.floor(ix / NAV.cols) + .5) * NAV.C;
const free = (x, y) => { const i = cellIx(x, y); return i >= 0 && NAV.ok[i] === 1; };

function buildNav(blocked, seats = []) {
  const cols = Math.ceil((NAV.X1 - NAV.X0) / NAV.C), rows = Math.ceil((NAV.Y1 - NAV.Y0) / NAV.C);
  const ok = new Uint8Array(cols * rows); let n = 0;
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const x = NAV.X0 + (cx + .5) * NAV.C, y = NAV.Y0 + (cy + .5) * NAV.C;
    let pass = !blocked(x, y) && !blocked(x + .27, y) && !blocked(x - .27, y) && !blocked(x, y + .27) && !blocked(x, y - .27);
    if (pass) for (const s of seats) { const [sx, sy] = s; if (Math.abs(sx - x) < .62 && Math.abs(sy - y) < .62) { pass = false; break; } }
    if (pass) { ok[cy * cols + cx] = 1; n++; }
  }
  Object.assign(NAV, { cols, rows, ok, ready: true, freeCount: n });
  // compute connected component from the central aisle so bots never spawn in sealed pockets
  const seen = new Uint8Array(cols * rows); const start = cellIx(0, 20) >= 0 && ok[cellIx(0, 20)] ? cellIx(0, 20) : ok.indexOf(1);
  const st = [start]; seen[start] = 1; let count = 0;
  while (st.length) { const i = st.pop(); count++; const cx = i % cols, cy = (i / cols) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue; const ni = ny * cols + nx; if (ok[ni] && !seen[ni]) { seen[ni] = 1; st.push(ni); } } }
  NAV.comp = seen; NAV.compCount = count; NAV.total = n;
  return NAV;
}
const reachable = i => i >= 0 && NAV.ok[i] === 1 && NAV.comp[i] === 1;

function nearestFree(x, y, maxR = 14) {
  const c = NAV.C; const cx = Math.floor((x - NAV.X0) / c), cy = Math.floor((y - NAV.Y0) / c);
  for (let r = 0; r <= maxR; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= NAV.cols || ny >= NAV.rows) continue;
    if (reachable(ny * NAV.cols + nx)) return { x: NAV.X0 + (nx + .5) * c, y: NAV.Y0 + (ny + .5) * c };
  }
  return null;
}

// A* with binary heap (8-neighbour)
function findPath(from, to) {
  const cols = NAV.cols, rows = NAV.rows, total = cols * rows;
  let s = cellIx(from.x, from.y), g = cellIx(to.x, to.y);
  if (s < 0 || g < 0) return null;
  if (!reachable(s)) { const f = nearestFree(from.x, from.y, 6); if (!f) return null; s = cellIx(f.x, f.y); }
  if (!reachable(g)) { const f = nearestFree(to.x, to.y, 10); if (!f) return null; g = cellIx(f.x, f.y); }
  if (s === g) return [{ x: to.x, y: to.y }];
  const gScore = new Float32Array(total).fill(Infinity), came = new Int32Array(total).fill(-1), closed = new Uint8Array(total);
  const heap = []; const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = k * 2 + 1, r = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const gx = g % cols, gy = (g / cols) | 0;
  const h = i => { const dx = Math.abs((i % cols) - gx), dy = Math.abs(((i / cols) | 0) - gy); return Math.max(dx, dy) + .4142 * Math.min(dx, dy); };
  gScore[s] = 0; push(h(s), s);
  while (heap.length) {
    const [, cur] = pop(); if (cur === g) break; if (closed[cur]) continue; closed[cur] = 1;
    const cx = cur % cols, cy = (cur / cols) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx; if (!reachable(ni) || closed[ni]) continue;
      if (dx && dy && (!reachable(cy * cols + nx) || !reachable(ny * cols + cx))) continue;   // no corner cutting
      const step = dx && dy ? 1.4142 : 1; const ng = gScore[cur] + step;
      if (ng < gScore[ni]) { gScore[ni] = ng; came[ni] = cur; push(ng + h(ni), ni); }
    }
  }
  if (came[g] < 0 && s !== g) return null;
  const pts = []; for (let i = g; i >= 0; i = came[i]) { pts.push({ x: cellX(i), y: cellY(i) }); if (i === s) break; }
  pts.reverse(); pts.push({ x: to.x, y: to.y });
  // string-pull smoothing with line of sight
  const lineFree = (a, b) => { const n = Math.ceil(dist2(a.x, a.y, b.x, b.y) / .28); for (let k = 1; k < n; k++) { const t = k / n; if (!free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; } return true; };
  const out = []; let anchor = pts[0], k = 0;
  while (k < pts.length - 1) { let j = Math.min(pts.length - 1, k + 1); for (let q = pts.length - 1; q > k + 1; q--) { if (lineFree(pts[k], pts[q])) { j = q; break; } } out.push(pts[j]); k = j; }
  return out;
}

/* ------------------------------------------------------------------ tiny canvas sprites */
function makeTag(name, color = '#ffcf70') {
  const c = document.createElement('canvas'); c.width = 320; c.height = 72; const g = c.getContext('2d');
  g.font = '600 30px "Leelawadee UI","Segoe UI",sans-serif'; const w = Math.min(300, g.measureText(name).width + 48);
  g.fillStyle = 'rgba(16,12,8,.66)'; g.beginPath(); g.roundRect((320 - w) / 2, 8, w, 52, 26); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = color; g.beginPath(); g.arc((320 - w) / 2 + 24, 34, 7, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(name, (320 - w) / 2 + 40, 36, w - 52);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, opacity: .95 }));
  sp.material.map.colorSpace = THREE.SRGBColorSpace; sp.scale.set(.82, .82 * 72 / 320, 1); sp.position.y = 2.02; sp.renderOrder = 29; return sp;
}
function makeBubble(text, opts = {}) {
  const W = 640, H = 190; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const font = '600 28px "Leelawadee UI","Segoe UI",sans-serif'; g.font = font;
  // wrap Thai text by measured width
  const maxW = W - 64; const lines = []; let line = '';
  for (const ch of String(text)) { if (g.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch; }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3); if (lines.length > 3) shown[2] = shown[2].slice(0, -1) + '…';
  const lh = 36, bh = Math.max(64, shown.length * lh + 28), by = 6;
  const isBot = opts.from === 'bot';
  g.fillStyle = isBot ? 'rgba(28,22,16,.92)' : 'rgba(247,240,226,.96)';
  g.beginPath(); g.roundRect(8, by, W - 16, bh, 24); g.fill();
  g.strokeStyle = isBot ? 'rgba(255,207,112,.5)' : 'rgba(120,96,64,.35)'; g.lineWidth = 2; g.stroke();
  // tail
  g.beginPath(); g.moveTo(W / 2 - 14, by + bh - 1); g.lineTo(W / 2, by + bh + 16); g.lineTo(W / 2 + 14, by + bh - 1); g.closePath(); g.fill();
  g.fillStyle = isBot ? '#ffe7b8' : '#2a1d14'; g.textAlign = 'center'; g.textBaseline = 'middle';
  shown.forEach((l, i) => g.fillText(l, W / 2, by + 20 + i * lh + lh / 2 - 4, maxW));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const sc = 1.6 / (W / bh); sp.scale.set(1.6, bh / W * 1.6, 1); sp.position.y = 2.36 + (bh / H) * .4; sp.renderOrder = 31; return sp;
}

/* ------------------------------------------------------------------ hotspots */
function buildHotspots({ blocked, layout, fixtures }) {
  const byZone = new Map();
  for (const f of fixtures) { if (!f.zone || f.x == null) continue; if (f.x < -34.5 || f.x > 58.5 || f.y < -25 || f.y > 38.5) continue; if (f.zone.startsWith('ab_')) continue;
    const z = byZone.get(f.zone) || { zone: f.zone, xs: 0, ys: 0, n: 0 }; z.xs += f.x; z.ys += f.y; z.n++; byZone.set(f.zone, z); }
  const out = [];
  for (const z of byZone.values()) {
    const cx = z.xs / z.n, cy = z.ys / z.n; const p = nearestFree(cx + rnd(-1.5, 1.5), cy + rnd(-1.5, 1.5), 10); if (!p) continue;
    out.push({ id: z.zone, kind: 'zone', zone: z.zone, x: p.x, y: p.y, label: ZONE_TH[z.zone] || z.zone });
  }
  for (const st of layout.stalls || []) {
    const x = (st.x0 + st.x1) / 2, y = (st.y0 + st.y1) / 2 + 1.7; const p = nearestFree(x, y + 1.2, 8); if (!p) continue;
    out.push({ id: st.name, kind: st.name === 'cafe' ? 'cafe' : 'food', x: p.x, y: p.y, label: STALL_TH[st.name] || st.name });
  }
  return out;
}

/* ------------------------------------------------------------------ main factory */
export function startBots62(opts) {
  const { scene, camera, counters = [], shops = {}, blocked, fixtures = [], stalls = [], layout = {}, B, flash = () => {}, bubble = null, shopBagMesh = null, floorZ = () => 0 } = opts;
  AI.load();
  const seats = layout.seats || [];
  buildNav(blocked, seats);
  // hotspot list (zones + food stalls); widen with walkable jitter around each centroid
  let hotspots = buildHotspots({ blocked, layout, fixtures });
  if (!hotspots.length) hotspots = [{ id: 'books', kind: 'zone', zone: 'thai_fiction', x: 0, y: 20, label: 'นิยายไทย' }];

  const catalogCache = new Map();
  async function catalog(zone) {
    if (catalogCache.has(zone)) return catalogCache.get(zone);
    const p = fetch(`./info/${zone}.json`).then(r => r.ok ? r.json() : []).then(rows => rows
      .map(r => ({ t: r[0], a: r[1], p: Math.max(20, Math.round(+r[2] || 250)), key: r[5] || '' }))
      .filter(r => r.t && !/ตัวอย่าง|sample|^\*\*\*|測試|test title/i.test(String(r.t)))).catch(() => []);
    catalogCache.set(zone, p); return p;
  }
  const shopOfZone = z => z.startsWith('ab_') ? 'annexab' : 'stationery' === z ? 'paper' : (z === 'toys' || z === 'jump_shop') ? 'toy' : z === 'gifts' ? 'gift' : 'books';
  const markers = {};
  const getMarker = (kind, x, y) => { const k = kind + Math.round(x) + '_' + Math.round(y); if (!markers[k]) markers[k] = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .04, 16), new THREE.MeshBasicMaterial({ color: 0xffcf70, transparent: true, opacity: .55 })); markers[k].position.set(x, .03, -y); scene.add(markers[k]); return markers[k]; };

  const bots = []; let speakerBot = null; let sales = { sales: [] };
  try { sales = JSON.parse(localStorage.getItem('bots62.ledger.v1') || 'null') || { sales: [] }; } catch {}
  const saveSales = () => { try { localStorage.setItem('bots62.ledger.v1', JSON.stringify(sales)); } catch {} };
  const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('bots62') : null;
  if (bc) bc.onmessage = ev => {
    const m = ev.data || {};
    if (m.t === 'config' && m.cfg) { AI.save(m.cfg); if (ui) { ui.renderAI(); ui.renderHud(); } }
    if (m.t === 'ping') { if (bc) try { bc.postMessage({ t: 'state', at: Date.now(), bots: snapshotBots(), totals: totals(), ai: AI.snapshot() }); } catch {} }
  };

  // container for DOM UI; created once
  let ui = null;

  class Bot {
    constructor(persona, idx) {
      this.p = persona; this.id = persona.id + '_' + idx; this.idx = idx; this.name = persona.name;
      this.pos = { x: 0, y: 0 }; this.yaw = 0; this.path = null; this.pathI = 0; this.state = 'idle'; this.tState = 0; this.timer = 0;
      this.goal = null; this.activity = 'เพิ่งเข้าประตูมา'; this.plan = null; this.chatWith = null; this.chatTimer = 0; this.chatNext = 0;
      this.bag = null; this.book = null; this.bookData = null; this.spend = 0; this.visits = 0; this.bought = []; this.history = []; this.memory = [];
      this.budgetLeft = persona.budget; this.thinkAt = 0; this.look = this.makeLook(); this.alive = true; this.life = rnd(9, 22) * 60000; this.born = performance.now();
      this.sayT = 0; this.sayObj = null; this.llmCooldown = 0; this.chatted = 0; this.lastActAt = 0;

      this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
      this.person = null; this.holding = false; this.bagShop = null;
      if (!MOBILE_LITE) this.ensureAvatar();   // desktop keeps all 20 ready; phones add bodies only when nearby
      this.tag = makeTag(persona.name); this.root.add(this.tag);
      // spawn near an entrance / random spot in the front of the store
      const sp = this.spawnPoint(); this.pos.x = sp.x; this.pos.y = sp.y; this.yaw = rnd(-Math.PI, Math.PI);
      this.root.position.set(this.pos.x, 0, -this.pos.y);
      this.walkTo(pick(hotspots));
      this.setState('walk');
    }
    ensureAvatar(force = false) {
      if (this.person || !this.alive) return;
      if (!force && liveAvatars >= MAX_LIVE_AVATARS) return;
      const p = guest(); try { p.ready?.catch?.(() => {}); } catch {}
      p.dress(this.look); this.root.add(p.root); this.person = p; liveAvatars++;
      if (this.holding && this.bookData) { const bd = this.bookData; this.bookData = null; this.attachBook(bd); }
      if (this.bagShop) this.attachBag(this.bagShop);
    }
    dropAvatar() {
      if (!this.person) return;
      const wasHolding = this.holding;
      this.detachBook(); this.detachBag(); this.holding = wasHolding;
      try { this.root.remove(this.person.root); this.person.release?.(); } catch {}
      this.person = null; liveAvatars = Math.max(0, liveAvatars - 1);
    }
    makeLook() {
      const palettes = [[0x3f7a70, 0x2a3d5c, 0xf2ece2], [0x8c3b45, 0x2f2a3a, 0x2f2a2a], [0xc9a24a, 0x34465a, 0xf5efe6], [0x5b6f8a, 0x2a2a32, 0xe8e0d2], [0x7c5a8c, 0x3b4a5a, 0xf0e8dc], [0x2f6a58, 0x6b5a44, 0xe6ddd0], [0xb25d3c, 0x2c3b4c, 0xf0ece4], [0x46708a, 0x4a3f3a, 0xe9e2d6], [0x9a7b4f, 0x33475e, 0xf4eee4], [0x6b7b3a, 0x3a3a46, 0xefe9df]];
      const pal = pick(palettes); const r = rand;
      return [Math.floor(r() * 120), Math.floor(r() * 100), Math.floor(r() * 5), pal[0], pal[1], pal[2]];
    }
    spawnPoint() {
      // start beside a real shelf/stall so the store feels alive within seconds of loading
      for (let k = 0; k < 14; k++) { const hs = pick(hotspots); const p = nearestFree(hs.x + rnd(-2.4, 2.4), hs.y + rnd(-2.4, 2.4), 6); if (p) return p; }
      const pts = [[0, 36.5], [2, 20], [20, 15], [40, 10], [-20, 25], [10, -14], [44, -12], [-28, 10], [55, 30]];
      for (let k = 0; k < 20; k++) { const [x, y] = pick(pts); const p = nearestFree(x + rnd(-3, 3), y + rnd(-3, 3), 8); if (p) return p; }
      return { x: 0, y: 20 };
    }
    setState(s) { this.state = s; this.tState = 0; }
    look3() { return { x: this.pos.x, z: -this.pos.y }; }
    distanceTo(x, z) { return Math.hypot(this.pos.x - x, this.pos.y + z); }
    faceTo(tx, ty, dt) { const want = Math.atan2(-(tx - this.pos.x), -(-ty - (-this.pos.y))); const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * Math.min(1, dt * 6); }
    walkTo(hs) {
      this.goal = hs; const from = { x: this.pos.x, y: this.pos.y };
      const tgt = nearestFree(hs.x + rnd(-.8, .8), hs.y + rnd(-.8, .8), 6) || { x: hs.x, y: hs.y };
      this.targetPos = tgt; this.path = findPath(from, tgt); this.pathI = 0;
      if (!this.path) { this.path = [{ x: tgt.x, y: tgt.y }]; this.pathI = 0; }
      this.activity = 'เดินไป' + (hs.kind === 'zone' ? (ZONE_TH[hs.zone] || hs.label) : hs.label);
      return !!this.path;
    }
    attachBook(item) {
      this.detachBook(); this.bookData = item; this.holding = true;
      if (!this.person) return;
      const g = new THREE.Group();
      const col = new THREE.Color().setHSL((item.key || item.t).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7) / 360, .5, .42);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .7 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(.17, .24, .035), mat); b.position.y = .12; g.add(b);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(.17, .03, .037), new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: .5 })); stripe.position.y = .09; g.add(stripe);
      g.position.set(.21, .88, -.16); g.rotation.set(-.55, .25, .1);
      this.person.root.add(g); this.book = g; this.bookData = item;
    }
    detachBook() { this.holding = false; if (this.book && this.person) { this.person.root.remove(this.book); this.book.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.book = null; } }
    attachBag(shopId) {
      this.bagShop = shopId;
      if (!this.person) return;
      this.detachBag();
      if (!shopBagMesh || !shops[shopId]) return;
      try { const bag = shopBagMesh(shopId, .7); bag.position.set(.27, .55, .0); bag.rotation.y = .2; this.person.root.add(bag); this.bag = bag; } catch {}
    }
    detachBag() { if (this.bag && this.person) { this.person.root.remove(this.bag); this.bag = null; } }
    say(text, sec = 4.2) {
      if (!text) return;
      if (this.sayObj) { this.root.remove(this.sayObj); this.sayObj.material.map?.dispose(); this.sayObj.material.dispose(); }
      this.sayObj = makeBubble(text, { from: 'bot' }); this.root.add(this.sayObj); this.sayT = sec; this.lastLine = text;
      if (speakerBot && speakerBot !== this) { /* keep multiple */ }
    }
    activityLabel() { return this.activity; }
    update(dt, now, tSec) {
      this.tState += dt;
      // speech bubble lifetime
      if (this.sayObj && (this.sayT -= dt) <= 0) { this.root.remove(this.sayObj); this.sayObj.material.map?.dispose(); this.sayObj.material.dispose(); this.sayObj = null; }
      // visibility / LOD (phones: create the skinned avatar only near the player, release it when they walk away)
      const px = camera.position.x, pz = camera.position.z; const d = Math.hypot(this.pos.x - px, this.pos.y + pz);
      const sameFloor = Math.abs(floorZ()) < .5;
      if (MOBILE_LITE) {
        const inTalk = !!(chatState.open && chatState.bot === this);
        const started = document.getElementById('start')?.style.display === 'none';
        const near = sameFloor && (d < 19 || inTalk) && (started || inTalk);
        if (near && !this.person) this.ensureAvatar(inTalk);
        else if (this.person && !inTalk && (!sameFloor || d > 21)) this.dropAvatar();
      }
      const vis = !!this.person && sameFloor && d < (MOBILE_LITE ? 19 : 30); this.root.visible = vis;
      if (vis) { this.person.walk(tSec + this.idx * .37, this.moving ? this.speedNow : 0, this.state === 'browse' && this.book); }
      // death/rotation
      if (now - this.born > this.life && this.state !== 'leaving') this.leave();
      switch (this.state) {
        case 'walk': this.doWalk(dt); break;
        case 'browse': this.doBrowse(dt, now); break;
        case 'toTill': this.doToTill(dt); break;
        case 'pay': this.doPay(dt, now); break;
        case 'eat': this.doEat(dt, now); break;
        case 'chat': this.doChat(dt, now); break;
        case 'leaving': this.doLeave(dt); break;
      }
      if (vis) { this.root.position.set(this.pos.x, 0, -this.pos.y); this.root.rotation.y = this.yaw; }
    }
    get moving() { return this.state === 'walk' || this.state === 'toTill' || this.state === 'leaving'; }
    doWalk(dt) {
      this.speedNow = this.p.speed || 1.1; this.faceTo(this.targetPos.x, this.targetPos.y, dt);
      if (this.follow(dt)) {
        // arrived at hotspot
        if (this.goal?.kind === 'food' || this.goal?.kind === 'cafe') { this.setState('eat'); this.timer = rnd(8, 16); this.activity = 'นั่งกิน' + (this.goal.kind === 'cafe' ? 'กาแฟที่คาเฟ่' : 'ที่ศูนย์อาหาร'); this.maybeSay(this.goal.kind === 'cafe' ? pick(['กาแฟแก้วนี้อร่อยจัง', 'บรรยากาศร้านนี้ดีนะ']) : pick(['หิวจริง ๆ ข้าวนี้ใช่เลย', 'มื้อนี้คุ้มมาก'])); }
        else { this.setState('browse'); this.timer = rnd(5, 11); this.activity = 'กำลังเลือก' + (this.goal?.label || 'หนังสือ') + 'อยู่'; this.visitZone = this.goal; }
      }
    }
    follow(dt) {
      if (!this.path || this.pathI >= this.path.length) return true;
      const tgt = this.path[this.pathI]; const dx = tgt.x - this.pos.x, dy = tgt.y - this.pos.y; const d = Math.hypot(dx, dy);
      const step = Math.min(d, this.speedNow * dt * (this.state === 'browse' ? 0 : 1));
      if (d > .02) { this.pos.x += dx / d * step; this.pos.y += dy / d * step; }
      if (d < (this.pathI === this.path.length - 1 ? .35 : .5)) this.pathI++;
      return this.pathI >= this.path.length;
    }
    maybeSay(text, sec) { if (rand() < .55 || this.chatted < 2) { this.say(text, sec); this.chatted++; } }
    doBrowse(dt, now) {
      // look at shelf (slight sway) then decide: pick a book / ask LLM / move on
      if (this.timer > 0) { this.timer -= dt; if (rand() < dt * .5) this.faceTo(this.pos.x + rnd(-2, 2), this.pos.y + (rand() < .5 ? 2 : -2), dt); return; }
      const hs = this.goal; const zone = hs?.zone; const wantsBuy = rand() < .62 && this.budgetLeft > 150;
      if (wantsBuy && zone) {
        if (this.thinkAt < now && AI.cfg.enabled && Date.now() > AI.cooldownUntil && now > this.llmCooldown) {
          this.thinkAt = now + 60000; this.llmCooldown = now + 45000;
          this.llmChoose(hs).then(ok => { if (ok === false) this._localPickAndGo(hs); });
          this.activity = 'กำลังคิดว่าอยากได้เล่มไหน…'; this.timer = 3.5; return;
        }
        this._localPickAndGo(hs); return;
      }
      // no purchase: wander to next hotspot or chat if another bot is near
      const mate = bots.find(b => b !== this && b.state === 'browse' && b.distanceTo(this.root.position.x, this.root.position.z) < 2.4 && !b.chatWith);
      if (mate && rand() < .45 && this.chatted < 4) return this.startChat(mate);
      this.nextGoal(null);
    }
    _localPickAndGo(hs) {
      // heuristic choice: persona likes gets priority; else pick random zone from likes
      this.pickBookFrom(hs).then(item => {
        if (!item) { this.nextGoal(null); return; }
        this.attachBook(item); this.bookData = item;
        const shopId = shopOfZone(hs.zone); const C = nearestCounter(shopId);
        this.till = C; this.activity = `ถือ “${item.t.slice(0, 26)}” ไปจ่ายเงิน`; this.say(`เล่มนี้แหละ “${item.t.slice(0, 24)}”`, 4.2);
        this.llmCooldown = 0;
        this.setState('toTill');
        if (C) this.walkToPoint({ x: C.x, y: C.y }, 'toTill'); else this.goPayNow();
      });
    }
    walkToPoint(pt, state) {
      const from = { x: this.pos.x, y: this.pos.y }; const tgt = nearestFree(pt.x, pt.y, 8) || pt;
      this.targetPos = tgt; this.path = findPath(from, tgt) || [{ x: tgt.x, y: tgt.y }]; this.pathI = 0;
    }
    async pickBookFrom(hs) {
      const zone = hs.zone; const rows = await catalog(zone); if (!rows.length) return null;
      // filter by budget & persona affinity
      const affordable = rows.filter(r => r.p <= Math.max(120, this.budgetLeft)).slice(0, 400);
      let pool = affordable.length ? affordable : rows.slice(0, 100);
      // titles with a real key or sensible price
      return pick(pool);
    }
    async llmChoose(hs) {
      const zone = hs.zone; const rows = await catalog(zone); const sample = rows.length ? [...rows].sort(() => rand() - .5).slice(0, 6) : [];
      const options = sample.map((r, i) => `${String.fromCharCode(65 + i)}. “${r.t.slice(0, 42)}” (${r.a?.slice(0, 20) || 'ไม่ทราบผู้แต่ง'} · ฿${r.p})`);
      const prompt = `คุณคือ "${this.p.name}" อายุ ${this.p.age} อาชีพ ${this.p.job} บุคลิก: ${this.p.traits.join(', ')} พูดสไตล์: ${this.p.style}\nประวัติ: ${this.p.story}\nตอนนี้คุณยืนเลือกหนังสือ/สินค้าในโซน “${ZONE_TH[zone] || zone}” งบที่เหลือ ฿${Math.round(this.budgetLeft)}\nตัวเลือกที่มี:\n${options.join('\n')}\nเลือก 1 ตัวเลือกที่คุณอยากหยิบมากที่สุด (ต้องเข้ากับตัวตนและงบ) แล้วตอบเป็น JSON เท่านั้น: {"pick":"A","line":"ประโยคสั้น ๆ ที่คุณพูดกับตัวเองหรือคนข้าง ๆ 1 ประโยค"}`;
      const out = await AI.ask([{ role: 'system', content: 'คุณเป็นลูกค้าร้านหนังสือที่สมจริง ตอบ JSON เท่านั้น ห้ามอธิบายเพิ่ม' }, { role: 'user', content: prompt }], { maxTokens: 90, temperature: .7, priority: 1 });
      if (!out) { this._localPickAndGo(hs); return; }
      try {
        const m = /"pick"\s*:\s*"([A-F])"/.exec(out); const idx = m ? m[1].charCodeAt(0) - 65 : Math.floor(rand() * sample.length);
        const item = sample[idx] || pick(sample); if (!item) { this._localPickAndGo(hs); return; }
        const line = (/"line"\s*:\s*"([^"]{2,90})"/.exec(out) || [])[1];
        this.attachBook(item); this.bookData = item;
        const shopId = shopOfZone(zone); const C = nearestCounter(shopId); this.till = C;
        this.activity = `ถือ “${item.t.slice(0, 26)}” ไปจ่ายเงิน`; this.say(line || `เล่มนี้แหละ “${item.t.slice(0, 24)}”`, 4.5);
        this.setState('toTill'); if (C) this.walkToPoint({ x: C.x, y: C.y }, 'toTill'); else this.goPayNow();
      } catch { this._localPickAndGo(hs); }
    }
    doToTill(dt) {
      this.speedNow = (this.p.speed || 1.1) * 1.08; this.faceTo(this.targetPos.x, this.targetPos.y, dt);
      if (this.follow(dt)) this.goPayNow();
    }
    goPayNow() { this.setState('pay'); this.timer = rnd(2.4, 3.6); this.activity = 'กำลังจ่ายเงินที่เคาน์เตอร์'; }
    doPay(dt, now) {
      if ((this.timer -= dt) > 0) return;
      const item = this.bookData; const shopId = this.till?.shop || 'books';
      if (item) {
        const price = item.p; this.spend += price; this.budgetLeft -= price; this.bought.push({ t: item.t, p: price, shop: shopId });
        sales.sales.push({ t: Date.now(), bot: this.name, item: item.t, price, shop: shopId, zone: this.goal?.zone || '' });
        if (sales.sales.length > 500) sales.sales.splice(0, sales.sales.length - 500); saveSales();
        window.dispatchEvent(new CustomEvent('bots62:sale', { detail: sales.sales[sales.sales.length - 1] }));
        const S = shops[shopId];
        this.say(pick(['ขอบคุณครับ', 'ขอบคุณค่ะ', 'จ่ายเรียบร้อยแล้วค่ะ', 'ได้เล่มนี้แล้ว!']), 3.2);
        this.attachBag(shopId);
      }
      this.detachBook();
      this.activity = 'ได้ของแล้ว กำลังเดินดูต่อ'; this.chatted = Math.min(this.chatted, 1);
      this.nextGoal(null);
    }
    nextGoal(text) {
      // weighted choice: persona.likes ↑, current area ↓ to encourage wandering
      const likes = new Set(this.p.likes.map(l => l.replace(/^@/, ''))); const cand = [];
      for (const h of hotspots) { let w = 1; const key = h.kind === 'zone' ? h.zone : (h.kind === 'cafe' ? 'cafe' : h.kind); if (likes.has(key)) w += 5; if (this.goal && h.id === this.goal.id) w = .15; if (h.kind === 'food' && this.spend > 0 && rand() < .15) w += 3; if (w > 0) for (let k = 0; k < w; k++) cand.push(h); }
      const hs = pick(cand.length ? cand : hotspots);
      this.walkTo(hs); this.setState('walk');
      this.maybeSay(text || (hs.kind === 'zone' ? pick([`ไปดู${ZONE_TH[hs.zone] || hs.label}ต่อดีกว่า`, `แวะโซน${ZONE_TH[hs.zone] || hs.label}ก่อนนะ`]) : pick([`หิวแล้ว ไปหาอะไรกินดีกว่า`, `ไปดูร้าน${hs.label}หน่อย`])), 3);
    }
    doEat(dt, now) {
      if ((this.timer -= dt) > 0) return;
      this.activity = 'อิ่มแล้ว เดินย่อยต่อ'; this.nextGoal(pick(['อิ่มแล้วค่อยเดินต่อ', 'ข้าวอร่อยมากเลย']));
    }
    startChat(mate) {
      this.chatWith = mate; mate.chatWith = this; this.chatTimer = rnd(7, 13); mate.chatTimer = this.chatTimer; this.chatNext = 0; mate.chatNext = 1.2;
      this.setState('chat'); mate.setState('chat'); this.activity = 'ยืนคุยกับ ' + mate.name; mate.activity = 'ยืนคุยกับ ' + this.name;
    }
    doChat(dt, now) {
      const m = this.chatWith; if (!m) { this.setState('walk'); return; }
      this.faceTo(m.pos.x, m.pos.y, dt); m.faceTo(this.pos.x, this.pos.y, dt);
      this.chatTimer -= dt;
      if (now / 1000 >= this.chatNext) {
        this.chatNext = now / 1000 + rnd(2.8, 4.6);
        this.say(pick(this.p.smalltalk), 3.8);
      }
      if (this.chatTimer <= 0 || m.chatWith !== this) { if (m.chatWith === this) { m.chatWith = null; m.nextGoal(); } this.chatWith = null; this.nextGoal('คุยเพลินเลย ไปเดินต่อก่อนนะ'); }
    }
    leave() {
      if (this.state === 'leaving') return; this.chatWith?.leave?.(); this.chatWith = null;
      this.detachBook(); this.setState('leaving'); this.activity = 'กำลังเดินออกจากร้าน';
      const exitPts = [{ x: -1, y: -24 }, { x: 28, y: -24 }, { x: -33, y: -12 }, { x: 57, y: 20 }, { x: 0, y: 38.5 }];
      let best = exitPts[0], bd = 1e9; for (const p of exitPts) { const q = nearestFree(p.x, p.y, 12); if (!q) continue; const d = dist2(q.x, q.y, this.pos.x, this.pos.y); if (d < bd) { bd = d; best = q; } }
      this.walkToPoint(best, 'leaving');
      const g = getMarker('exit', best.x, best.y);
    }
    doLeave(dt) {
      this.speedNow = (this.p.speed || 1) * 1.25; this.faceTo(this.targetPos.x, this.targetPos.y, dt);
      if (this.follow(dt)) { this.alive = false; this.root.visible = false; removeBot(this); }
    }
  }

  function nearestCounter(shopId) {
    let best = null, bd = 1e9;
    for (const C of counters) {
      if (C.fz !== 0) continue;
      const okShop = C.shop === shopId || (shopId === 'books' && C.shop === 'books') || (shopId === 'annexab' && C.shop === 'annexab');
      if (!okShop) continue;
      if (C.avenue) continue;   // avenue counters live on another street plan
      const cx = C.x - (C.s?.[0] || 0) * .95, cy = C.y - (C.s?.[1] || 0) * .95;
      const d = dist2(cx, cy, 0, 0); if (d < bd) { bd = d; best = { x: cx, y: cy, shop: C.shop, ref: C, len: C.len }; }
    }
    if (!best) for (const C of counters) if (C.fz === 0 && !C.avenue) { const cx = C.x - (C.s?.[0] || 0) * .95, cy = C.y - (C.s?.[1] || 0) * .95; return { x: cx, y: cy, shop: C.shop, ref: C }; }
    return best;
  }

  let running = true;
  function removeBot(b) {
    const i = bots.indexOf(b); if (i >= 0) bots.splice(i, 1);
    try { b.dropAvatar?.(); b.root.removeFromParent(); } catch {}
    // hire a fresh customer after a short pause, keep the store at 20
    if (running) setTimeout(() => spawnNext(), rnd(4000, 12000));
  }
  let personaPool = [...PERSONAS].sort(() => rand() - .5);
  let spawnCount = 0;
  function spawnNext() {
    if (bots.length >= 20 || !running) return;
    if (!personaPool.length) personaPool = [...PERSONAS].sort(() => rand() - .5);
    let p = personaPool.shift();
    // avoid two bots with the same persona alive at once
    let guard = 0; while (bots.some(b => b.p.id === p.id) && guard++ < 30) { personaPool.push(p); p = personaPool.shift() || p; }
    const b = new Bot(p, spawnCount++); bots.push(b); return b;
  }
  for (let i = 0; i < 20; i++) spawnNext();

  /* ------------------------------------------------------------------ in-world chat with the visitor */
  const chatState = { bot: null, open: false, busy: false };
  function botById(id) { return bots.find(b => b.id === id); }
  function nearestBot(maxD = 3.4) {
    if (Math.abs(floorZ()) > .5) return null; let best = null, bd = maxD;
    for (const b of bots) { if (!b.alive) continue; const d = b.distanceTo(camera.position.x, camera.position.z); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  function openChat(b) {
    if (!b || !ui) return; chatEpoch++; chatState.bot = b; chatState.open = true; chatState.busy = false; b.ensureAvatar?.(true); ui.openChat(b); syncDialog();
    b.faceTo(camera.position.x, -camera.position.z, 1);
  }
  function closeChat() { chatState.open = false; chatState.bot = null; ui?.closeChat(); syncDialog(); }
  // dialogs need the free cursor & frozen walking; release the pointer lock on open and restore it on close
  let modalOn = false, chatEpoch = 0;
  function syncDialog() {
    const anyOpen = !!(ui && (chatState.open || !ui.panel.hidden || !document.getElementById('b62-ai').hidden));
    if (anyOpen && !modalOn) { modalOn = true; try { window.__storeUi?.suspend?.(); } catch {} setTimeout(() => { if (chatState.open) { try { document.getElementById('b62-input')?.focus({ preventScroll: true }); } catch {} } }, 60); }
    else if (!anyOpen && modalOn) { modalOn = false; try { window.__storeUi?.resume?.(); } catch {} }
  }
  function closeAi() { document.getElementById('b62-ai').hidden = true; syncDialog(); }
  function closePanel() { if (ui) ui.panel.hidden = true; syncDialog(); }
  function openPanel() { if (!ui) return; ui.closePanels('panel'); ui.panel.hidden = false; ui.renderList(); syncDialog(); }
  function openAi() { if (!ui) return; ui.closePanels('ai'); document.getElementById('b62-ai').hidden = false; ui.renderAI(); syncDialog(); }

  function cleanReply(text) {
    let t = String(text || '').replace(/\*/g, '').trim();
    t = t.replace(/^ในฐานะ[^\n]{0,90}\n*/, '').trim();
    t = t.replace(/\s*\n+\s*/g, ' ');
    if (t.length > 240) {
      const cut = t.slice(0, 240); const m = cut.match(/^.*[.!?…。！？]/);
      t = m ? m[0].trim() : cut.slice(0, 210).trim() + '…';
    }
    return t;
  }
  async function replyAs(b, userText) {
    // local fallback first? No: try LLM, fall back on null.
    const sys = `สำคัญมาก: คุณคือมนุษย์ชื่อ "${b.p.name}" อายุ ${b.p.age} อาชีพ ${b.p.job} บุคลิก: ${b.p.traits.join(', ')} สไตล์การพูด: ${b.p.style}\nประวัติส่วนตัว: ${b.p.story}\nตอนนี้คุณอยู่ในร้านหนังสือ Sky Avenue กำลัง: ${b.activity}. งบที่เหลือ ฿${Math.round(b.budgetLeft)} ของที่ซื้อวันนี้: ${b.bought.map(x => x.t.slice(0, 20)).join(', ') || 'ยังไม่ได้ซื้อ'}\nกฎ: ตอบเป็นภาษาไทยสั้นมาก 1-2 ประโยค ไม่เกิน 180 ตัวอักษร ในบุคลิกของคุณเท่านั้น ห้ามเอ่ยถึงคำว่า AI, โมเดล, Nemotron, NVIDIA หรือระบบใด ๆ เด็ดขาด ห้ามใช้เครื่องหมาย * ห้ามตอบภาษาอื่นนอกจากไทย (ยกเว้นชื่อหนังสือ/ชื่อเฉพาะ) ห้ามขึ้นต้นว่า "ในฐานะ"`;

    if (AI.cfg.enabled && Date.now() > AI.cooldownUntil) {
      const hist = (b.history || []).slice(-6).map(m => ({ role: m.role, content: m.content }));
      const out = await AI.ask([{ role: 'system', content: sys }, ...hist, { role: 'user', content: userText }], { maxTokens: 120, temperature: .65, priority: 6, timeout: 12000 });
      if (out) { const txt = cleanReply(out); b.history.push({ role: 'user', content: userText }, { role: 'assistant', content: txt }); b.history = b.history.slice(-12); return txt; }
    }
    return localReply(b, userText);
  }
  function localReply(b, text) {
    const t = text.toLowerCase();
    const rec = b.bookData?.t || b.bought[b.bought.length - 1]?.t || null;
    if (/ชื่อ|ใคร|เป็นใคร/.test(text)) return `ฉันชื่อ${b.p.name}ค่ะ/ครับ ทำงานเป็น${b.p.job}`.replace('ค่ะ/ครับ', b.p.name === 'ต้นน้ำ' || b.p.name === 'อาร์ม' || b.p.name === 'ชิน' || b.p.name === 'ภูมิ' || b.p.name === 'วี' || b.p.name === 'ตูน' || b.p.name === 'เบียร์' || b.p.name === 'อากงบุญ' ? 'ครับ' : 'ค่ะ') + ` ตอนนี้${b.activity}`;
    if (/แนะนำ|หนังสือ|ซื้อ|เล่ม/.test(text)) return rec ? `ฉันกำลังสนใจ “${rec.slice(0, 40)}” อยู่ อยากได้เล่มนี้${rand() < .5 ? '' : 'มาก'}` : `ฉันชอบ${ZONE_TH[b.p.likes[0]] || 'หนังสือ'} เลย แถวนี้มีให้เลือกเยอะดี`;
    if (/กิน|อาหาร|กาแฟ|หิว/.test(text)) return b.p.likes.includes('@food') || b.p.likes.includes('@cafe') ? 'แถวนี้มีร้านกาแฟกับศูนย์อาหารด้วยนะ ฉันว่าจะไปหาอะไรกินหลังเดินเสร็จ' : 'ยังไม่หิวเลย แต่ได้กลิ่นอาหารน่าจะอร่อย';
    if (/ทำงาน|อาชีพ|เรียน/.test(text)) return `ฉันเป็น${b.p.job}${b.p.age ? ` อายุ ${b.p.age}` : ''}`;
    if (/ราคา|แพง|ถูก|บาท/.test(text)) return `วันนี้ฉันตั้งงบไว้ประมาณ ฿${b.p.budget} ${b.bought.length ? `ใช้ไปแล้ว ฿${b.spend}` : 'ยังไม่ได้ใช้เลย'}`;
    if (/สวัสดี|หวัดดี|hello|hi/.test(t)) return `สวัสดี${rand() < .5 ? '' : 'ค่ะ'} มาหาหนังสือเหมือนกันเหรอ`;
    if (/ขอบคุณ|thanks/.test(t)) return 'ยินดีเลย ฉันก็เพลินที่ได้คุย';
    const generic = [`ฉันเพิ่งเห็น${ZONE_TH[b.p.likes.find(l => !l.startsWith('@'))] || 'หนังสือ'}น่าสนใจหลายเล่มเลย`, `ที่ร้านนี้บรรยากาศดีนะ ${rand() < .5 ? 'เดินเพลินมาก' : 'หนังสือเต็มไปหมด'}`, `จริงเหรอ? เล่าให้ฟังหน่อยสิ`, `ฉันเองก็กำลังจะไปดูโซน${ZONE_TH[b.p.likes[0]] || 'หนังสือ'}ต่อพอดี`];
    return pick(generic);
  }

  /* ------------------------------------------------------------------ UI */
  function buildUI() {
    if ($('bots62-root')) return ui;
    const el = document.createElement('div'); el.id = 'bots62-root';
    el.innerHTML = `
      <button id="b62-hud" title="ลูกค้าในร้าน (L)">
        <span class="b62-dot"></span><span id="b62-hud-txt">ลูกค้า 20 · AI</span>
      </button>
      <button id="b62-talk" hidden><span class="b62-ava"></span><span></span><kbd>T</kbd></button>
      <aside id="b62-panel" hidden aria-label="ลูกค้าในร้าน">
        <header><div><b>ลูกค้าในร้าน</b><small id="b62-sub">20 คน · อัปเดตสด</small></div><button class="b62-x" data-close="panel" aria-label="ปิด">✕</button></header>
        <div class="b62-tools"><button id="b62-ai-btn">⚙ ตั้งค่า AI (9router)</button><button id="b62-ai-state" disabled></button></div>
        <div id="b62-list"></div>
      </aside>
      <section id="b62-chat" hidden role="dialog" aria-label="คุยกับลูกค้า">
        <header><span class="b62-ava big"></span><div><b id="b62-chat-name"></b><small id="b62-chat-sub"></small></div><button class="b62-x" data-close="chat" aria-label="ปิด">✕</button></header>
        <details id="b62-story"><summary>เรื่องราวของลูกค้าคนนี้</summary><p></p></details>
        <div id="b62-msgs"></div>
        <div id="b62-chips"></div>
        <form id="b62-form"><input id="b62-input" maxlength="140" autocomplete="off" placeholder="พิมพ์ข้อความคุยกับลูกค้า…"><button type="submit">ส่ง</button></form>
        <small class="b62-note">คุยได้เมื่อยืนอยู่ใกล้ลูกค้า · ลูกค้าใช้สมอง AI ผ่าน 9router (มีโหมดจำลองอัตโนมัติเมื่อออฟไลน์)</small>
      </section>
      <section id="b62-ai" hidden role="dialog" aria-label="ตั้งค่า AI">
        <header><b>สมองลูกค้า · 9router</b><button class="b62-x" data-close="ai" aria-label="ปิด">✕</button></header>
        <p class="b62-note">ลูกค้าแต่ละคนจะใช้โมเดลภาษา (Nemotron) ผ่าน 9router (OpenAI-compatible) เพื่อคิดว่าจะซื้ออะไร ทำอะไรต่อ และคุยกับคุณ — ถ้าเชื่อมต่อไม่ได้จะใช้สมองจำลองตามบุคลิกแทนอัตโนมัติ</p>
        <label>Endpoint <input id="b62-ai-end" placeholder="http://localhost:20128/v1"></label>
        <label>API Key <input id="b62-ai-key" type="password" placeholder="คีย์จาก Dashboard → API Keys"></label>
        <label>Model <input id="b62-ai-model" placeholder="nvidia/nvidia/nemotron-3.5-lightning-30b-a3b"></label>
        <label class="b62-row"><input id="b62-ai-en" type="checkbox"> เปิดใช้ AI คิดและคุย</label>
        <div class="b62-row"><button id="b62-ai-save" class="gold">บันทึก</button><button id="b62-ai-test">ทดสอบเชื่อมต่อ</button><span id="b62-ai-res"></span></div>
      </section>`;
    document.body.append(el);
    ui = {
      el, hud: $('b62-hud'), talk: $('b62-talk'), panel: $('b62-panel'), list: $('b62-list'), chat: $('b62-chat'),
      openChat(b) {
        $('b62-chat-name').textContent = b.p.name; $('b62-chat-sub').textContent = `${b.p.age} ปี · ${b.p.job}`;
        $('b62-story').querySelector('p').textContent = b.p.story + ' (ชอบ: ' + b.p.likes.map(l => l.startsWith('@') ? (l === '@food' ? 'ศูนย์อาหาร' : 'คาเฟ่') : (ZONE_TH[l] || l)).join(', ') + ')';
        $('b62-msgs').replaceChildren(); typingEl = null; chatState.bot = b; addMsg('bot', pick([`สวัสดี ฉัน${b.p.name}เอง`, `หวัดดี เพิ่งมาเดินร้านนี้เหมือนกัน`]), false);
        this.chat.hidden = false; this.renderChips(b); this.closePanels('chat');
        setSending(false);
        setTimeout(() => { try { $('b62-input').focus({ preventScroll: true }); } catch {} }, 60);
      },
      closeChat() { this.chat.hidden = true; chatState.open = false; chatState.bot = null; addTyping(false); setSending(false); },
      closePanels(except) {
        if (except !== 'panel') this.panel.hidden = true; if (except !== 'chat') this.chat.hidden = true; if (except !== 'ai') $('b62-ai').hidden = true;
      },
      renderChips(b) {
        const hints = ['เธอชื่ออะไร?', 'กำลังหาอะไรอยู่?', 'มีหนังสือแนะนำไหม?', 'ทำงานอะไรเหรอ?'];
        $('b62-chips').innerHTML = hints.map(h => `<button type="button" data-chip="${h}">${h}</button>`).join('');
      },
      renderList() {
        if (this.panel.hidden) return;
        const px = camera.position.x, pz = camera.position.z;
        let sig = '', rows = '';
        for (const b of bots) {
          const d = b.distanceTo(px, pz), near = d < 3.5;
          sig += b.id + '|' + b.state + '|' + b.activity + '|' + b.spend + '|' + b.bought.length + (near ? 'N' : '') + ';';
          rows += `<button type="button" class="b62-row" data-bot="${b.id}">
            <span class="b62-ava" style="background:${b.look[3] ? '#' + b.look[3].toString(16).padStart(6, '0') : '#888'}"></span>
            <span class="b62-info"><b>${b.p.name} <i>${b.p.age}</i></b><small>${b.p.job}</small><em>${b.activity}</em></span>
            <span class="b62-right">${near ? '<u>คุยได้</u>' : '฿' + b.spend}</span></button>`;
        }
        const sub = `${bots.length} คนในร้าน · ซื้อแล้ว ${bots.reduce((a, b) => a + b.bought.length, 0)} เล่ม · จ่ายรวม ฿${bots.reduce((a, b) => a + b.spend, 0).toLocaleString()}`;
        sig += '|' + sub;
        if (sig === this._listSig) return;
        this._listSig = sig;
        this.list.innerHTML = rows;
        $('b62-sub').textContent = sub;
      },
      renderAI() {
        const s = AI.snapshot();
        const label = { online: '🟢 9router ออนไลน์', checking: '🟡 กำลังทดสอบ…', fallback: '🟠 โหมดจำลอง', disabled: '⚪ ปิด AI', idle: '⚪ ยังไม่เชื่อม' }[s.status] || s.status;
        $('b62-ai-state').textContent = label; $('b62-ai-state').dataset.s = s.status;
        $('b62-ai-end').value = AI.cfg.endpoint; $('b62-ai-key').value = AI.cfg.key; $('b62-ai-model').value = AI.cfg.model; $('b62-ai-en').checked = !!AI.cfg.enabled;
        $('b62-ai-state').title = s.lastError ? `ล่าสุด: ${s.lastError} (สำเร็จ ${s.ok} / ล้มเหลว ${s.fail})` : `สำเร็จ ${s.ok} ครั้ง · ${s.lastLatency || '-'} ms`;
      },
      renderHud() {
        const s = AI.snapshot(); const dot = { online: '#5be08f', checking: '#ffd76a', fallback: '#ff9f5a', disabled: '#8b8478', idle: '#8b8478' }[s.status] || '#8b8478';
        const txt = `ลูกค้า ${bots.length} · ${s.status === 'online' ? 'AI 9router' : s.status === 'fallback' ? 'สมองจำลอง' : s.status === 'disabled' ? 'AI ปิด' : 'AI…'}`;
        if (this._dot === dot && this._hudTxt === txt) return;
        this._dot = dot; this._hudTxt = txt;
        $('b62-hud').querySelector('.b62-dot').style.background = dot;
        $('b62-hud-txt').textContent = txt;
      },
    };
    // events — dialog clicks are handled on the dialog itself (the guard stops them from bubbling past it)
    const dialogClick = e => {
      const close = e.target.closest?.('[data-close]')?.dataset.close;
      if (close) { if (close === 'chat') closeChat(); else if (close === 'ai') closeAi(); else if (close === 'panel') closePanel(); e.stopPropagation(); return; }
      const chip = e.target.closest?.('[data-chip]'); if (chip) { $('b62-input').value = chip.dataset.chip; sendChat(); e.stopPropagation(); return; }
      const row = e.target.closest?.('[data-bot]'); if (row) { const b = botById(row.dataset.bot); if (b) openChat(b); e.stopPropagation(); return; }
      e.stopPropagation();
    };
    for (const id of ['b62-chat', 'b62-ai', 'b62-panel']) {
      const n = $(id);
      for (const ev of ['keydown', 'keyup', 'keypress', 'click', 'mousedown', 'mouseup', 'mousemove', 'wheel', 'touchstart', 'pointerdown', 'pointerup', 'contextmenu']) {
        n.addEventListener(ev, ev === 'click' ? dialogClick : (e => e.stopPropagation()), (ev === 'touchstart' || ev === 'pointerdown') ? { passive: true } : false);
      }
    }
    $('b62-hud').addEventListener('click', e => { e.stopPropagation(); if (ui.panel.hidden) openPanel(); else closePanel(); });
    $('b62-talk').addEventListener('click', e => { e.stopPropagation(); const b = nearestBot(3.4); if (b) openChat(b); });
    $('b62-ai-btn').addEventListener('click', () => { openAi(); });
    $('b62-ai-save').addEventListener('click', () => { AI.save({ endpoint: $('b62-ai-end').value.trim() || AI_DEFAULTS.endpoint, key: $('b62-ai-key').value.trim(), model: $('b62-ai-model').value.trim() || AI_DEFAULTS.model, enabled: $('b62-ai-en').checked }); $('b62-ai-res').textContent = 'บันทึกแล้ว'; ui.renderAI(); ui.renderHud(); });
    $('b62-ai-test').addEventListener('click', async () => { const save = $('b62-ai-save'); save.click(); $('b62-ai-res').textContent = 'กำลังทดสอบ…'; const r = await AI.test(); $('b62-ai-res').textContent = r.ok ? '✓ เชื่อมต่อได้: ' + r.reply : '✗ ' + (r.error || 'เชื่อมต่อไม่ได้'); ui.renderAI(); ui.renderHud(); });
    $('b62-form').addEventListener('submit', e => { e.preventDefault(); sendChat(); });
    let typingEl = null;
    function addTyping(on) {
      if (!on) { try { typingEl?.remove(); } catch {} typingEl = null; return; }
      if (typingEl) return;
      typingEl = document.createElement('div'); typingEl.className = 'b62-msg bot b62-typing'; typingEl.textContent = '…กำลังพิมพ์';
      const box = $('b62-msgs'); box.append(typingEl); box.scrollTop = box.scrollHeight;
    }
    function setSending(on) {
      const btn = document.querySelector('#b62-form button');
      if (btn) { btn.disabled = !!on; btn.textContent = on ? '…' : 'ส่ง'; }
      const box = $('b62-msgs');
      if (box) addTyping(!!on && chatState.open);
    }
    async function sendChat() {
      const b = chatState.bot; const input = $('b62-input'); if (!b || chatState.busy) return;
      const txt = input.value.trim(); if (!txt) return;
      const epoch = chatEpoch;
      input.value = ''; addMsg('me', txt); chatState.busy = true; setSending(true);
      let out = null;
      try { out = await Promise.race([replyAs(b, txt), new Promise(r => setTimeout(() => r(null), 24000))]); } catch { out = null; }
      chatState.busy = false;
      if (chatState.open && chatState.bot === b && epoch === chatEpoch) {
        addTyping(false); setSending(false);
        addMsg('bot', out || localReply(b, txt), true);
        if (ui) ui.renderList();
        setTimeout(() => { try { $('b62-input').focus({ preventScroll: true }); } catch {} }, 30);
      } else { addTyping(false); setSending(false); }
    }
    function addMsg(who, text, record) {
      const box = $('b62-msgs'); const m = document.createElement('div'); m.className = 'b62-msg ' + who; m.textContent = text; box.append(m); box.scrollTop = box.scrollHeight;
    }
    return ui;
  }

  /* ------------------------------------------------------------------ public hooks & map/admin feed */
  function snapshotBots() {
    return bots.map(b => ({ id: b.id, name: b.p.name, age: b.p.age, job: b.p.job, story: b.p.story, traits: b.p.traits, mood: b.p.mood, likes: b.p.likes, state: b.state, activity: b.activity, x: +b.pos.x.toFixed(2), y: +b.pos.y.toFixed(2), spend: b.spend, bought: b.bought.map(x => x.t), lastLine: b.lastLine || '', color: '#' + (b.look[3] || 0x3f7a70).toString(16).padStart(6, '0') }));
  }
  function totals() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const s = sales.sales; const recent = s.filter(x => x.t >= today.getTime());
    const all = s.reduce((a, x) => a + x.price, 0);
    return { count: s.length, revenue: all, todayCount: recent.length, todayRevenue: recent.reduce((a, x) => a + x.price, 0), ledger: s.slice(-200) };
  }
  window.__bots62 = {
    list: snapshotBots, mapPoints: () => bots.map(b => ({ x: b.pos.x, y: b.pos.y, name: b.p.name, state: b.state, col: '#' + (b.look[3] || 0x3f7a70).toString(16).padStart(6, '0') })),
    talk: id => openChat(botById(id)), closeChat, totals, ai: AI, rebuildNav: () => buildNav(blocked, seats), hotspots: () => hotspots,
    addCustomer: (persona) => { const b = new Bot(persona || pick(PERSONAS), spawnCount++); bots.push(b); return b.id; }, botCount: () => bots.length,
    debug: { NAV, findPath, nearestFree, sales, raw: () => bots },
  };
  let lastBc = 0, lastHud = 0, lastList = 0, lastPrompt = 0, hiddenPrompt = null;
  function publish(now) {
    if (now - lastBc > 1500) { lastBc = now; const msg = { t: 'state', at: Date.now(), bots: snapshotBots(), totals: totals(), ai: AI.snapshot() }; if (bc) try { bc.postMessage(msg); } catch {} }
    if (now - lastHud > 1000) { lastHud = now; ui.renderHud(); if (!ui.panel.hidden) ui.renderList(); }
    if (now - lastPrompt > 220) {
      lastPrompt = now;
      const near = nearestBot(3.3);
      if (near && !chatState.open) {
        if (hiddenPrompt !== near) { hiddenPrompt = near; const btn = ui.talk; btn.hidden = false; btn.querySelector('span:nth-child(2)').textContent = `คุยกับ ${near.p.name}`; }
      } else if (hiddenPrompt) { hiddenPrompt = null; ui.talk.hidden = true; }
    }
  }
  addEventListener('keydown', e => {
    if (e.repeat) return;
    const t = e.target; const typing = !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
    if (chatState.open) {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeChat(); }
      else if (e.code === 'KeyT' && !typing) { e.preventDefault(); e.stopPropagation(); closeChat(); }
      return;
    }
    if (!ui) return;
    if (!document.getElementById('b62-ai').hidden) {
      if (e.code === 'Escape' || (e.code === 'KeyL' && !typing)) { e.preventDefault(); e.stopPropagation(); closeAi(); }
      return;
    }
    if (!ui.panel.hidden && e.code === 'Escape') { e.preventDefault(); closePanel(); return; }
    if (typing) return;
    if (e.code === 'KeyT') { const b = nearestBot(3.4); if (b) { e.stopPropagation(); openChat(b); } }
    if (e.code === 'KeyL') { e.stopPropagation(); if (ui.panel.hidden) openPanel(); else closePanel(); }
  }, true);

  /* ------------------------------------------------------------------ boot */
  let lastT = performance.now(), started = false;
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    if (document.hidden) { lastT = now; return; }
    const dt = Math.min((now - lastT) / 1000 || .016, .08); lastT = now;
    if (!started) { started = true; ui = buildUI(); AI.onChange(() => { if (ui) { ui.renderAI(); ui.renderHud(); } }); }
    const tSec = now / 1000;
    // update bots in round-robin batches (physics at 20 Hz, pathing already computed)
    for (const b of bots) { try { b.update(dt, now, tSec); } catch (err) { console.error('bot update', err); } }
    // remove out-of-date partner refs
    for (const b of bots) if (b.chatWith && !b.chatWith.alive) { b.chatWith = null; if (b.state === 'chat') { b.setState('walk'); } }
    try { publish(now); } catch (err) { console.error('bots62 publish', err); }
  }
  // chat history sprite is owned by the bot; tab close cleanup
  addEventListener('pagehide', () => { running = false; try { bc?.close(); } catch {} });

  // periodic "someone drops a line" ambience: a browsing bot occasionally comments aloud
  setInterval(() => {
    if (document.hidden) return; const browsing = bots.filter(b => b.state === 'browse' && !b.book); if (!browsing.length) return;
    const b = pick(browsing); if (b.distanceTo(camera.position.x, camera.position.z) > 16) return;
    if (rand() < .5) b.say(pick(b.p.smalltalk), 3.6);
    else b.say(`แถวนี้มีหนังสือ “${ZONE_TH[b.p.likes.find(l => !l.startsWith('@'))] || 'น่าสนใจ'}” เยอะเลย`, 3.6);
  }, 9000);

  // start once the store marked itself ready (window.__life57 exists) — we were called after that anyway
  requestAnimationFrame(frame);
  return { bots, openChat, closeChat, AI };
}