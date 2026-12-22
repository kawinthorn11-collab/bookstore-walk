import plan60 from './stock60.js';
import {omit60,assignBooks,refill61,counter60,brand60,vendor60} from './unique60.js?v=61';
import {frame as loadFrame58,mount as mount58} from './conservatory.js';
import {photo as localPhoto57} from './retail57.js';
import {life} from './life57.js?v=60';
import {startBots62} from './bots62.js?v=105';
import {createFloorLighting,softenHighlights} from './lighting56.js';
import {createAvenue} from './avenue55.js?v=60';
import {extendFood,remapFood,bazaar,arcadeLighting} from './promenade.js?v=105';
import {tickets} from './stock-tickets.js?v=53';
import {edition,readComplete,titles,shelfTitles} from './reading.js?v=57';
import {createDistrict,lendingShelf,projectScan} from './district.js?v=60';
import {collectors} from './collectibles.js';
import {library,rollingStacks,arcadeBooks,readingRooms} from './library.js?v=60';
import {createGallery} from './gallery.js?v=58';
import * as atelier from './atelier.js?v=62';
// main.js: walk through the two-hall bookstore, pick up any real book or product, turn it over, flip through its
// photos and open a sample (Google Books preview, where one exists).
// Data: layout.json (fixtures, collisions, downlight grids; Blender coords X right, Y into the store, Z up),
// shelves.json (every title once, in shelf order), info/<zone>.json (titles, prices, links; loaded per zone), atlas/*.ktx2, room.glb.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Music } from './music.js?v=41';
import { createMarket } from './market.js?v=57';
import { PENDING, commitMarketJournal, recoverMarketJournal, reservedFunds } from './market-ledger.js';
import { finishSurface, setSurfaceQuality, bakeContacts, floorFinish } from './surfaces.js?v=56';
import { coverSheet, coverCell, galleryBookcase } from './bookstore-shelves.js?v=61';
import { courtProductPhoto, getCourtProduct, isCourtConsumable, loadCourtProducts, resolveCourtProduct } from './court-products.js?v=57';
import { buildProductDisplay, inShopRect, shopCoordinates } from './court-interior.js?v=60';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);   // Blender -> three
const round3 = n => Math.round(n * 1000) / 1000;
const $ = id => document.getElementById(id);
const status = s => { $('load').textContent = s; };

// ---------- data ----------
status('กำลังโหลดข้อมูลร้าน…');
// shelves.json: every item on display in shelf order, zone by zone (atlas cell, cover cell, aspect, colours); its title, price,
// photos and shop link are in info/<zone>.json, loaded when you come near that zone. ?count: measure how many items each zone's shelves hold.
const COUNT = new URLSearchParams(location.search).has('count');
const [LAY, DATA, WING, COURT_CATALOGUE, layouts55, bookPlan, CIRCLE] = await Promise.all([
  fetch('./layout.json').then(r => r.json()),
  COUNT ? null : fetch('./shelves.json').then(r => r.json()),
  fetch('./west-wing.json').then(r => r.json()),
  fetch('./court-shops.json').then(r => r.json()),
  fetch('./atelier/units55.json').then(r=>r.json()),
  fetch('./bookstore-extension55.json').then(r => r.json()),
  fetch('./circle-mall.json?v=105').then(r => r.json())
]);
// V97: keep 100% of the ORIGINAL bookstore fixtures/shelves/books untouched, and wrap ALL real food stalls/tables/chairs around it in a giant circle!
LAY.stalls = CIRCLE.stalls;
LAY.seats = CIRCLE.seats;
LAY.bounds = CIRCLE.bounds;
LAY.floors = [LAY.floors[0]];
LAY.outside = [];
// Drop solids from deleted old rectangular food court / restroom / side shops (y < -0.5); keep ALL bookstore interior solids!
LAY.solids = (LAY.solids || []).filter(([a, b, c, d]) => {
  if (d < -0.5) return false;
  // Open front doorway wall at y=-6 and west/east corridor ends so walking straight into the giant circular food ring is seamless
  if (Math.abs(b - (-6.1)) < 0.3 && Math.abs(d - (-5.9)) < 0.3) return false;
  if (b < -0.3 && d <= 0.25 && (a < -35 || c > 59)) return false;
  // Drop front wall solid segments where front glass/doors were removed
  if (Math.abs(b - (-0.1)) < 0.25 && Math.abs(d - 0.1) < 0.25) return false;
  return true;
});
LAY.halls = (LAY.halls || []).filter(h => !/^(court|restroom|shop:(?!BEAN))/.test(h.name || '') && h.name !== 'food');
// V103: carry ALL mall product display spots (4,678) onto the transformed retail halls on the giant circle!
const _hallAtXY = (x, y, z) => (CIRCLE.halls || []).find(h => x >= h.src_x0 && x <= h.src_x1 && y >= h.src_y0 && y <= h.src_y1 && z >= h.src_z0 && z <= h.src_z1);
LAY.prods = (LAY.prods || []).map(p => {
  const h = _hallAtXY(p[2], p[3], p[4]);
  if (!h) return p;
  const cs = Math.cos(h.rz), sn = Math.sin(h.rz);
  return [p[0], p[1],
    Math.round((h.dst_cx + (p[2] - h.src_cx) * cs - (p[3] - h.src_cy) * sn) * 1000) / 1000,
    Math.round((h.dst_cy + (p[2] - h.src_cx) * sn + (p[3] - h.src_cy) * cs) * 1000) / 1000,
    p[4], h.rz, p[6], p[7]];
});
// Add clear destination bounds for every retail hall so HUD / bots / hit testing know their zones!
for (const h of CIRCLE.halls || []) {
  const cs = Math.cos(h.rz), sn = Math.sin(h.rz);
  const pts = [[-h.w / 2, -h.d / 2], [h.w / 2, -h.d / 2], [h.w / 2, h.d / 2], [-h.w / 2, h.d / 2]]
    .map(([dx, dy]) => [h.dst_cx + dx * cs - dy * sn, h.dst_cy + dx * sn + dy * cs]);
  LAY.halls.push({ name: 'hall_' + h.id, th: h.label, fz: 0,
    x0: Math.min(...pts.map(q => q[0])), x1: Math.max(...pts.map(q => q[0])),
    y0: Math.min(...pts.map(q => q[1])), y1: Math.max(...pts.map(q => q[1])) });
}
LAY.navBounds = { X0: Math.floor(CIRCLE.bounds[0]) + 1, X1: Math.ceil(CIRCLE.bounds[2]) - 1, Y0: Math.floor(CIRCLE.bounds[1]) + 1, Y1: Math.ceil(CIRCLE.bounds[3]) - 1, C: 1.0 };
window.__bwCircle = CIRCLE;
const [west, south, east, north] = WING.rect, [entrySouth, entryNorth] = WING.door;
const marketEntrance = B(...WING.marketRoute.arrival);
const COURT = WING.court, [courtX, courtY] = COURT.center;
const [linkX0, linkY0, linkX1, linkY1] = COURT.connector;
const courtRadius = (x, y) => Math.hypot(x - courtX, y - courtY);
const liftLobby = B(...COURT.liftLobby, 0);
const eastCourt = B(linkX0 - 0.55, courtY, 1.1);
const courtPoint = (angle, radius, z) => B(courtX + Math.cos(angle) * radius, courtY + Math.sin(angle) * radius, z);
const courtKind = { books: 'หนังสือและของสะสม', fashion: 'แฟชั่น', sport: 'กีฬา', home: 'ของใช้และของแต่งบ้าน', food: 'อาหารกลับบ้าน', drink: 'เครื่องดื่มและขนม' };
const annexes = bookPlan.shops.map(a => ({
  ...a, stands: a.stands.map(([dx,dy,turn]) => ({
    x:a.center+dx, y:(a.y0+a.y1)/2+dy, turn
  })), x0: Math.min(a.oldX, a.roomX), x1: Math.max(a.oldX, a.roomX), halls: [],
  visit: B(a.oldX + Math.sign(a.roomX - a.oldX) * 1.2, (a.door[0] + a.door[1]) / 2, 1.1)
}));
function annexAt(x, y) {
  return annexes.find(a => x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1);
}
const courtShops = COURT_CATALOGUE.levels.map((rows, floor) => rows.map(([id, name, kind, color], i) => {
  const angle = COURT_CATALOGUE.angles[i], z = WING.levels[floor].z;
  return { id, name, kind, color, floor, angle, z, visit: courtPoint(angle, 9.95, z + 1.1) };
}));
// The historic rotunda is a set of curated displays. The multilevel gallery
// uses the retailer names on its permanent signs and its own stock and tills.
const galleryShops=courtShops.map(floor=>floor.map(({id,name,floor,z,color,kind})=>({id,name,floor,z,color,kind})));
const collections60=[
 ['Editors’ Books','Discover Nonfiction','Manga Library','Tea Bar','Chicken Kitchen','Thai Plates','Seafood Table','Cinnamon Rolls'],
 ['Quiet Lounge','Court Shoes','Active Essentials','Hoop Culture','Distance Lab','Road Runners','Track Selection','Tea Break'],
 ['City Looks','Daily Layers','Street Style','Denim Select','Seasonal Edit','Living Room','Home Textiles','Thai Kitchen']
];
courtShops.forEach((floor,f)=>floor.forEach((shop,i)=>{shop.name=collections60[f][i]}));
let courtLayout, courtRetryAt = 0;
const courtFloors = [];
const courtRay = new THREE.Raycaster();
courtRay.far = 3.2;

function loadCourtLayout() {
  return courtLayout ??= bookJSON('./court-interiors.json').then(({ floors }) => {
    for (const [index, floor] of floors.entries()) {
      courtFloors[index] = floor;
      for (const shop of courtShops[index]) {
        const room = floor.shops.find(r => r.id === shop.id);
        if (!room) continue;
        shop.room = room;
        shop.angle = room.angle;
        shop.visit.copy(B(...room.entry, shop.z + 1.1));
        const tangent = (room.door[1] + room.door[3]) / 2;
        const radial = room.door[0] - .7;
        shop.approach = B(courtX + Math.cos(shop.angle) * radial - Math.sin(shop.angle) * tangent,
          courtY + Math.sin(shop.angle) * radial + Math.cos(shop.angle) * tangent, shop.visit.y);
        if (room.seat) SEATS.push(room.seat);
        showcase.add(courtStoreSign(shop));
      }
    }
    bakeContacts(FLOORS,COURT,courtShops);
  }).catch(error => {
    courtLayout = null;
    throw error;
  });
}

function loadCourtFloor(index) {
  const floor = courtFloors[index];
  return floor.pending ??= new GLTFLoader().loadAsync('./' + floor.model).then(({ scene: room }) => {
    room.traverse(object => {
      if (!object.isMesh) return;
      const materials = [].concat(object.material);
      const solid = materials.every(material => !material.transparent && !/strip|diffuser|glow/i.test(material.name));
      object.layers.set(solid ? 0 : 1);
      object.castShadow = solid;
      object.receiveShadow = solid;
      for (const material of materials) finishSurface(material);
    });
    showcase.add(room);
    floor.scene = room;
  }).catch(error => {
    floor.pending = null;
    throw error;
  });
}

function updateCourt(p) {
  if (!showcase) return;
  const nearby = false;
  updateRetailLight(nearby && courtRoomAt(p.x, -p.z));
  for (const shop of courtShops.flat()) {
    if (shop.display && (shop.floor !== fl || !nearby || shop.visit.distanceToSquared(p) > 100)) {
      shop.display.removeFromParent();
      shop.display.traverse(mesh => {
        mesh.geometry?.dispose();
        for (const mat of [].concat(mesh.material || [])) {
          mat?.map?.dispose();
          mat?.dispose();
        }
      });
      shop.display = null;
    }
  }
  for (const [index, floor] of courtFloors.entries()) {
    if (floor?.scene) floor.scene.visible = nearby && index === fl;
  }
  const now = performance.now();
  if (!nearby || now < courtRetryAt) return;
  const retry = error => { courtRetryAt = performance.now() + 4500; console.warn(error); };
  if (!courtFloors[fl]) { loadCourtLayout().catch(retry); return; }
  const floor = courtFloors[fl];
  if (!floor.scene) { loadCourtFloor(fl).catch(retry); return; }
  for (const shop of courtShops[fl]) {
    if (!shop.room) continue;
    if (shop.visit.distanceToSquared(p) > 43 || shop.display || shop.displayLoad || now < (shop.displayRetry || 0)) continue;
    shop.displayLoad = buildProductDisplay(shop.room).then(display => {
      shop.display = display;
      display.layers.set(1);
      showcase.add(display);
    }).catch(error => {
      shop.displayRetry = performance.now() + 10000;
      console.warn(error);
    }).finally(() => { shop.displayLoad = null; });
  }
}

function courtRoomAt(x, y, floor = fl) {
  return courtFloors[floor]?.scene && courtShops[floor].find(shop => shop.room &&
    inShopRect(shop.room.bounds, ...shopCoordinates(COURT.center, shop.angle, x, y)));
}

function courtAtCounter(shop, p = camera.position) {
  if(shop.island)return !district.active&&!fl&&Math.abs(p.x-shop.x)<5.5&&Math.abs(p.z-shop.z)<4;
  if(shop.side&&shop.id>=400)return gallery.active(p.x)&&gallery.level===3-shop.floor&&Math.abs(p.x+85)<3.1&&Math.abs(p.z-3+shop.side*16)<2.6;
  if(shop.district)return shop.remote||!!district.active;
  if(gallery.active(p.x)&&gallery.level===6)return false;
  if(gallery.active(p.x))return gallery.store(p.x,-p.z)===shop && Math.abs(3-p.z)>21.4;
  return shop.floor === fl && courtRoomAt(p.x, -p.z) === shop &&
    Math.hypot(p.x - shop.room.counter[0], -p.z - shop.room.counter[1]) < 2.05;
}

function aimedCourtProduct(ndc = { x: 0, y: 0 }) {
  if(gallery.active(camera.position.x)){
    courtRay.layers.set(0);courtRay.setFromCamera(ndc,camera);
    return tickets51.pick(courtRay);
  }
  if(!fl&&!district.active&&camera.position.z>4){
    courtRay.layers.set(0);courtRay.setFromCamera(ndc,camera);
    const h=arcade53.pick(courtRay);if(h)return h;
  }
  const shop = courtRoomAt(camera.position.x, -camera.position.z);
  if (!shop?.display) return null;
  courtRay.layers.set(1);
  courtRay.setFromCamera(ndc, camera);
  const [hit] = courtRay.intersectObject(shop.display, false);
  const item = hit && shop.display.userData.items[Math.floor(hit.faceIndex / 2)];
  return item ? { shop, item } : null;
}

function pickCourtProduct(ndc) {
  const selection = aimedCourtProduct(ndc);
  if (!selection) return false;
  openCourtShop(selection.shop, selection.item);
  return true;
}
const marketWaypoints = WING.marketRoute.waypoints.map(({ untilX, belowY = Infinity, point }) => ({ untilX, belowY, point: B(...point) }));
const { cdn: CDN, S, SW, SH, CW, CH } = DATA || { S: 4096, SW: 16, SH: 96, CW: 48, CH: 72 };
const items = [];
const hex = (h, i) => [parseInt(h.substr(i * 6, 2), 16), parseInt(h.substr(i * 6 + 2, 2), 16), parseInt(h.substr(i * 6 + 4, 2), 16)];
if (DATA) { let n = 0; for (const [z, cnt] of DATA.zones) for (let k = 0; k < cnt; k++, n++) items.push({ n, z, a: DATA.a[n] / 1000, sp: hex(DATA.sp, n), bd: hex(DATA.bd, n), c: DATA.c[n], k: +DATA.k[n] }); }
else for (const f of LAY.fixtures) if (!items.some(it => it.z === f.zone)) for (let k = 0; k < 40000; k++)   // count mode: plenty of stand-in items per zone
  items.push({ n: items.length, z: f.zone, sp: [120, 100, 80], bd: [120, 100, 80], c: 0, ...(/toys|jump_shop|stationery|gifts/.test(f.zone) ? { k: 1, a: 0.5 + Math.random() } : { k: 0, a: 0.62 + Math.random() * 0.12 }) });
for (const [i, z] of Object.entries(DATA?.fix || {})) Object.assign(LAY.fixtures[i], { zone: z, moved: true });   // shelves handed to a neighbouring zone that has more titles
const infoP = {};   // zone -> promise of its titles, prices, photos and links, merged into the items
const ensureInfo = z => infoP[z] ||= fetch(`./info/${z}.json`).then(r => r.json()).then(rows => {
  const p = items.findIndex(it => it.z === z); rows.forEach(([t, v, pr, i, im, h, u], k) => Object.assign(items[p + k], { t, v, p: pr, i, im, h, u }));
}).catch(() => { delete infoP[z]; });
// phones/tablets: touch controls, half-size shelf atlases (atlas/m/) and shorter view distance
const TOUCH = matchMedia('(any-pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /iPad|Macintosh/.test(navigator.userAgent)) || new URLSearchParams(location.search).has('touch');
// graphics: low (phones, older PCs) / medium / high (strong PCs: sharper picture, further view, real full-size covers on nearby books)
const GFX = {
  veryLow: { th: 'ต่ำมาก', pr: .65, far: [10, 6], half: true, covers: 0, coverR: 0, coverWidth: 128, aniso: 1, surface: 0 },
  low: { th: 'ต่ำ', pr: 0.85, far: [14, 8], half: true, covers: 8, coverR: 2.2, coverWidth: 200, aniso: 4, surface: .65 },
  medium: { th: 'กลาง', pr: 1.25, far: [22, 12], half: false, covers: 18, coverR: 3.4, coverWidth: 400, aniso: 8 },
  high: { th: 'สูง', pr: 2, far: [30, 16], half: false, covers: 36, coverR: 4.7, coverWidth: 650, aniso: 16, ao: true },
  veryHigh: { th: 'สูงมาก', pr: 2, far: [34, 19], half: false, covers: 44, coverR: 5.3, coverWidth: 800, aniso: 16, ao: true, surface: 1.35 },
  ultra: { th: 'สูงขั้นสุด', pr: 2.25, far: [38, 22], half: false, covers: 52, coverR: 6, coverWidth: 1024, aniso: 16, ao: true, surface: 2 }
};
const gfxLevels = Object.keys(GFX);
const gfxShadows = name => name !== 'low' && name !== 'veryLow';
// phones: medium/high keep the half-size atlases, a lower render scale and no AO; full-size textures run an iPhone out of memory (Safari kills the tab)
if (TOUCH) { Object.assign(GFX.medium, { pr: 1.0, half: true, covers: 8, aniso: 4 }); Object.assign(GFX.high, { pr: 1.25, half: true, covers: 20, aniso: 8, ao: false }); }
if (TOUCH) {
  Object.assign(GFX.veryHigh, { pr: 1.35, half: true, covers: 22, coverWidth: 512, ao: false });
  Object.assign(GFX.ultra, { pr: 1.45, half: true, covers: 24, coverWidth: 650, ao: false });
}
// crash guard: 'gfxRun' + 'bwAlive' are cleared only on a clean exit (pagehide / leaving the store). If they are still
// here at boot the last visit was killed (iOS Safari jetsam) -> step down: 1 crash = low, 2 crashes on a phone = SAFE_MODE.
// one-time migration per release: clear old crash counters and degradations from earlier versions (boost/veryLow) so a fresh default applies
try {
  const BWVER = 'v105';
  if (localStorage.getItem('bwVer') !== BWVER) {
    localStorage.setItem('bwVer', BWVER);
    localStorage.removeItem('bwCrashN'); localStorage.removeItem('gfxFell'); localStorage.removeItem('gfxRun'); localStorage.removeItem('bwAlive');
    const sg = localStorage.getItem('gfx');
    if (sg && !['medium', 'high', 'veryHigh', 'ultra'].includes(sg)) localStorage.removeItem('gfx');
  }
} catch {}
let prevCrash = false, prevAliveAt = 0; try { prevCrash = !!(localStorage.getItem('gfxRun') || localStorage.getItem('bwAlive')); prevAliveAt = +(JSON.parse(localStorage.getItem('bwAlive') || 'null')?.at || 0); } catch {}
let crashN = 0; try { crashN = +(localStorage.getItem('bwCrashN') || 0); } catch {}
// count a kill only if the previous heartbeat is fresh (<10 min) and the page never hid cleanly
if (prevCrash && Date.now() - prevAliveAt < 600000) { crashN++; try { localStorage.setItem('bwCrashN', String(crashN)); } catch {} }
else if (prevCrash) crashN = Math.min(crashN, 1);
const SAFE_MODE = TOUCH && (crashN >= 2 || new URLSearchParams(location.search).has('safe'));
if (prevCrash && TOUCH) { try { localStorage.setItem('gfxFell', SAFE_MODE ? '2' : '1'); } catch {} }
try { localStorage.setItem('gfxRun', '1'); localStorage.setItem('bwAlive', JSON.stringify({ at: Date.now(), safe: SAFE_MODE })); } catch {}
addEventListener('pagehide', e => { try { bwJournal('pagehide', { persisted: !!e.persisted }); } catch {} if (document.visibilityState === 'visible' && !e.persisted) { try { localStorage.removeItem('gfxRun'); localStorage.removeItem('bwAlive'); } catch {} } });
document.addEventListener('visibilitychange', () => { try { bwJournal(document.hidden ? 'hidden' : 'visible'); } catch {} if (!document.hidden) { try { localStorage.setItem('gfxRun', '1'); localStorage.setItem('bwAlive', JSON.stringify({ at: Date.now(), safe: SAFE_MODE })); } catch {} } });
let storedGfx = null; let gfxQ = null; try { gfxQ = new URLSearchParams(location.search); storedGfx = localStorage.getItem('gfx'); } catch {}
if (gfxQ && gfxQ.has('gfx')) storedGfx = gfxQ.get('gfx');
if (TOUCH && !(gfxQ && gfxQ.has('gfx'))) {   // phones: sharp 'medium' by default (pr 1.0, crisp CSS pixels); 'boost' removed
  const keep = ['medium', 'high', 'veryHigh', 'ultra'].includes(storedGfx);
  let want = SAFE_MODE ? 'veryLow' : crashN >= 1 ? 'low' : 'medium';
  if (keep && !SAFE_MODE) want = storedGfx;
  storedGfx = want;
  try { localStorage.setItem('gfx', storedGfx); } catch {}
} else if (prevCrash && gfxLevels.indexOf(storedGfx) > 1) { storedGfx = 'low'; try { localStorage.setItem('gfx', 'low'); localStorage.setItem('gfxFell', '1'); } catch {} }
window.__bwSafe = SAFE_MODE;
let gfxName = gfxLevels.includes(storedGfx) ? storedGfx : TOUCH ? 'medium' : 'medium', Q = GFX[gfxName];
window.__bwBoost = false;
setSurfaceQuality(Q.surface ?? 1);
const TEXK = Q.half ? 0.5 : 1;   // the atlas size is fixed for the session (shader constants); switching to/from low reloads the page
document.body.classList.toggle('touch', TOUCH);
const ZONE_TH = { manga_en: 'การ์ตูนภาษาอังกฤษ', manga_th: 'การ์ตูนไทย', manga_jp: 'การ์ตูนญี่ปุ่น', light_novel: 'ไลท์โนเวล', jump_shop: 'สินค้าคาแรกเตอร์',
  kino_gallery: 'Kinokuniya · หนังสือเพิ่มเติม', ab_gallery: 'Asia Books · หนังสือเพิ่มเติม',
  toys: 'ของเล่น · ของสะสม', thai_fiction: 'วรรณกรรม', thai_nonfiction: 'หนังสือไทยทั่วไป', english_fiction: 'นิยายต่างประเทศ', mystery_fantasy: 'สืบสวน · แฟนตาซี',
  business: 'ธุรกิจ · การลงทุน', self_psych: 'พัฒนาตนเอง · จิตวิทยา', science_history: 'วิทยาศาสตร์ · ประวัติศาสตร์', art_design: 'ศิลปะ · การออกแบบ',
  food_travel: 'อาหาร · ท่องเที่ยว', children: 'หนังสือเด็ก', japanese: 'หนังสือญี่ปุ่น', chinese: 'หนังสือจีน', languages: 'ภาษา · เตรียมสอบ', stationery: 'เครื่องเขียน · อุปกรณ์ศิลปะ',
  young_adult: 'วรรณกรรมเยาวชน', literature: 'วรรณกรรมต่างประเทศ', arts_media: 'ดนตรี · ภาพยนตร์ · ศิลปะ', society: 'สังคม · ศาสนา · ครอบครัว', hobbies: 'งานอดิเรก · กีฬา',
  jp_bunko: 'บุนโกะญี่ปุ่น', jp_general: 'หนังสือญี่ปุ่นทั่วไป', cn_more: 'วรรณกรรมจีน', thai_novels: 'นิยายไทย · นิยายแปล', thai_more: 'หนังสือไทยความรู้',
  kids_more: 'นิทาน · หนังสือเด็ก', gifts: 'ของขวัญ · เครื่องเขียน',
  ab_fiction: 'นิยายภาษาอังกฤษ', ab_nonfiction: 'สารคดี', ab_children: "Children's Books", ab_arts: 'ศิลปะ · ออกแบบ', ab_business: 'ธุรกิจ',
  ab_lifestyle: 'ไลฟ์สไตล์', ab_thailand: 'ไทย · อาเซียน', ab_travel: 'ท่องเที่ยว · แผนที่', ab_languages: 'พจนานุกรม · ภาษา', ab_thai_fic: 'นิยาย · วรรณกรรมไทย',
  ab_thai_non: 'หนังสือไทยความรู้', ab_thai_kids: 'หนังสือเด็กภาษาไทย', ab_magazines: 'นิตยสาร', ab_gifts: 'ของขวัญ · Asia Books' };
const ZONE_H = { manga_en: [0.18, 0.2], manga_th: [0.17, 0.19], manga_jp: [0.17, 0.19], light_novel: [0.15, 0.19], japanese: [0.15, 0.21], chinese: [0.2, 0.23],
  art_design: [0.24, 0.29], children: [0.19, 0.28], food_travel: [0.22, 0.27],
  jp_bunko: [0.15, 0.16], jp_general: [0.18, 0.21], cn_more: [0.2, 0.23], thai_novels: [0.19, 0.21], kids_more: [0.19, 0.28], young_adult: [0.2, 0.23], arts_media: [0.23, 0.29],
  ab_children: [0.19, 0.28], ab_thai_kids: [0.19, 0.26], ab_arts: [0.24, 0.29], ab_travel: [0.19, 0.23], ab_magazines: [0.27, 0.29], ab_thai_fic: [0.19, 0.21] };
const THIN = new Set(['manga_en', 'manga_th', 'manga_jp', 'light_novel', 'jp_bunko']);
const GOODS = new Set(['toys', 'jump_shop', 'stationery', 'gifts', 'ab_gifts']);
// which hall a point (Blender x, y) is in; book chunks never straddle halls so a whole hall can be skipped from outside
let curFZ = 0;   // level of the mall floor you are on: 0 (books, food), -5.6 (sports, fashion), -11.2 (fashion, event court)
const hallAt = (x, y, fz = curFZ) => LAY.halls.findIndex(h => (h.fz || 0) === fz &&
  (h.name === 'round-court' ? courtRadius(x, y) < COURT.outer : x >= h.x0 && x < h.x1 && y >= h.y0 && y < h.y1));

// ---------- renderer & stability guards ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !SAFE_MODE, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); renderer.setSize(innerWidth, innerHeight);
let contextLost = false, lastLoopErrAt = 0;
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  contextLost = true;
  const t = $('toast');
  if (t) { t.textContent = 'การแสดงผล 3D ถูกพักชั่วคราว กำลังกู้คืน…'; t.style.opacity = 1; }
}, false);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  contextLost = false;
  if (TOUCH && window.__bwCpuReleasedCount > 0) {
    try { savePoseNow(); } catch {}
    const t = $('toast');
    if (t) { t.textContent = 'กู้คืนภาพ 3D กำลังโหลดใหม่จากจุดเดิม…'; t.style.opacity = 1; }
    setTimeout(() => location.reload(), 250);
    return;
  }
  resizeView59();
  const t = $('toast');
  if (t) { t.textContent = 'กู้คืนการแสดงผล 3D สำเร็จ'; t.style.opacity = 1; setTimeout(() => { t.style.opacity = 0; }, 2200); }
}, false);
addEventListener('unhandledrejection', e => { console.warn('Unhandled rejection:', e.reason); });
addEventListener('pagehide', () => { try { savePoseNow(); } catch {} });
addEventListener('error', e => { if (e.error) console.warn('Runtime error:', e.error); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && typeof dropSheets === 'function' && typeof clock !== 'undefined') {
    dropSheets(clock.elapsedTime + (TOUCH || gfxName === 'low' ? 35 : 15));
  }
  if (document.hidden) { try { savePoseNow(); } catch {} }
});
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.11;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
// V92 mobile RAM architecture (NO blur, NO post-load canvas spike, NO Metal VBO churn):
// 1. Decode GLB images 3-at-a-time and cap BEFORE first GPU upload (color 768px = 2x phone canvas width, PBR maps 512px = 4x less VRAM).
// 2. Release CPU Canvas/IOSurface backing stores right after gl.texImage2D (onUpdate) so iOS Safari stops keeping duplicate CPU+GPU copies.
// 3. Do NOT run post-boot shrinkTexturesStep (caused +113MB heap spike at +8s) or geometry.dispose() thrashing behind the camera.
let _rapidBoots = false; try { const rb = JSON.parse(localStorage.getItem('bwBoots.v1') || '[]').filter(x => Date.now() - x.t < 120000); _rapidBoots = rb.length >= 3; } catch {}
window.__bwRapid = _rapidBoots;
const TEXCAP = TOUCH ? (_rapidBoots ? 512 : 768) : 0;
const TEXCAP_PBR = TOUCH ? (_rapidBoots ? 384 : 512) : 0;
const TEXCAP_MALL = TOUCH ? (_rapidBoots ? 1024 : 1280) : 0;
window.__bwTexCap = TEXCAP;
window.__bwTexCapPbr = TEXCAP_PBR;
window.__bwCpuReleasedCount = 0;
const _releasedCanvas = new WeakSet();
function releaseCPUAfterUpload(tex) {
  if (!TOUCH || !tex || tex.isCompressedTexture || tex.isDataTexture || tex.isRenderTargetTexture || tex.isDepthTexture) return tex;
  const img = tex.image;
  if (img && img.width && img.height && !tex.userData.memW) { tex.userData.memW = img.width; tex.userData.memH = img.height; }
  const prev = tex.onUpdate;
  tex.onUpdate = t => {
    try { if (prev) prev(t); } catch {}
    t.onUpdate = null;
    try {
      const im = t.image;
      if (!im || _releasedCanvas.has(im)) return;
      _releasedCanvas.add(im);
      if (im.width && im.height && !t.userData.memW) { t.userData.memW = im.width; t.userData.memH = im.height; }
      if (typeof im.close === 'function') { try { im.close(); } catch {} }
      else if (typeof HTMLCanvasElement !== 'undefined' && im instanceof HTMLCanvasElement) {
        im.width = 0; im.height = 0;
      }
      t.userData.cpuReleased = true;
      window.__bwCpuReleasedCount++;
    } catch {}
  };
  return tex;
}
window.__bwReleaseCPU = releaseCPUAfterUpload;
function loadCappedTex(url, cap, srgb = true) {
  return new Promise((resolve, reject) => {
    if (!TOUCH || !cap) {
      texLoader.load(url, tx => { if (srgb) tx.colorSpace = THREE.SRGBColorSpace; resolve(tx); }, undefined, reject);
      return;
    }
    const im = new Image();
    im.decoding = 'async';
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height;
        const sc = (w0 > cap || h0 > cap) ? cap / Math.max(w0, h0) : 1;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w0 * sc));
        c.height = Math.max(1, Math.round(h0 * sc));
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(im, 0, 0, c.width, c.height);
        im.onload = im.onerror = null; im.src = '';
        const tx = new THREE.Texture(c);
        tx.userData.memW = c.width; tx.userData.memH = c.height;
        if (srgb) tx.colorSpace = THREE.SRGBColorSpace;
        tx.needsUpdate = true;
        releaseCPUAfterUpload(tx);
        resolve(tx);
      } catch (e) { reject(e); }
    };
    im.onerror = err => { im.onload = im.onerror = null; reject(err); };
    im.src = url;
  });
}
function installGltfRamCap(parser) {
  if (!TOUCH || !parser?.loadImageSource) return;
  const json = parser.json || {};
  const colorSources = new Set();
  const texList = json.textures || [];
  const mark = td => { const ti = td?.index; if (ti != null && texList[ti]?.source != null) colorSources.add(texList[ti].source); };
  for (const m of (json.materials || [])) {
    mark(m.pbrMetallicRoughness?.baseColorTexture);
    mark(m.emissiveTexture);
  }
  let inFlight = 0; const q = [];
  const runSlot = fn => new Promise((res, rej) => {
    const go = () => {
      inFlight++;
      Promise.resolve().then(fn).then(res, rej).finally(() => { inFlight--; const nx = q.shift(); if (nx) nx(); });
    };
    if (inFlight < 3) go(); else q.push(go);
  });
  const origLoad = parser.loadImageSource.bind(parser);
  parser.loadImageSource = function (sourceIndex) {
    const isColor = colorSources.has(sourceIndex);
    const cap = isColor ? TEXCAP : TEXCAP_PBR;
    const cappedLoader = {
      load(url, onLoad, _onProgress, onError) {
        runSlot(() => new Promise((res, rej) => {
          const im = new Image();
          im.decoding = 'async';
          im.onload = () => {
            try {
              const w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height;
              const sc = (w0 > cap || h0 > cap) ? cap / Math.max(w0, h0) : 1;
              const c = document.createElement('canvas');
              c.width = Math.max(1, Math.round(w0 * sc));
              c.height = Math.max(1, Math.round(h0 * sc));
              const g = c.getContext('2d');
              g.imageSmoothingEnabled = true;
              g.imageSmoothingQuality = 'high';
              g.drawImage(im, 0, 0, c.width, c.height);
              im.onload = im.onerror = null; im.src = '';
              const tex = new THREE.Texture(c);
              tex.userData.memW = c.width; tex.userData.memH = c.height;
              tex.needsUpdate = true;
              releaseCPUAfterUpload(tex);
              onLoad(tex);
              res();
            } catch (e) { rej(e); }
          };
          im.onerror = err => { im.onload = im.onerror = null; onError?.(err); rej(err); };
          im.src = url;
        })).catch(err => { try { onError?.(err); } catch {} });
      }
    };
    return origLoad(sourceIndex, cappedLoader);
  };
}
function shrinkTexturesStep() {}
function streamResidency() {}
// 120-boost: skip the heaviest decorative meshes (3D sign lettering, food-court chairs/plants, shelf labels, ceiling glow)
let _boostHide = null;
function applyBoostLite() {
  if (!window.__bwBoost) return;
  if (!_boostHide) {
    _boostHide = [];
    const HIDE = /^(sign_text|sign_ink|down_glow|dining_chair|potted_plant|label_white|Bar Chair|Warm ivory lettering)/i;
    scene.traverse(o => {
      if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const nm = ((m && m.name) || '') + ' ' + (o.name || '');
      if (HIDE.test(nm)) _boostHide.push(o);
    });
    window.__bwBoostHidden = _boostHide.length;
  }
  for (const o of _boostHide) o.visible = false;
}
{ const _pmrem = new THREE.PMREMGenerator(renderer); const _re = new RoomEnvironment(); scene.environment = _pmrem.fromScene(_re, 0.04).texture; _re.dispose(); _pmrem.dispose(); } scene.environmentIntensity = 0.36;
scene.add(new THREE.HemisphereLight(0xfff4e5, 0x40372e, 0.38));
const retailKey = new THREE.SpotLight(0xffe4c4, 0, 8, .88, .72, 2);
retailKey.shadow.mapSize.set(1024, 1024);
retailKey.shadow.bias = -.00025;
retailKey.shadow.normalBias = .022;
retailKey.shadow.camera.near = .2;
retailKey.shadow.camera.far = 8;
let litRetail = null;
function updateRetailLight(shop) {
  const shadow = !!shop && !TOUCH && !!Q.ao;
  if (shop === litRetail && retailKey.castShadow === shadow) return;
  litRetail = shop;
  if (!shop) {
    retailKey.removeFromParent();
    retailKey.target.removeFromParent();
    retailKey.castShadow = false;
    return;
  }
  const [x, y] = shop.room.entry;
  const a = shop.angle;
  retailKey.position.copy(B(x + 2.65 * Math.cos(a) - .8 * Math.sin(a),
    y + 2.65 * Math.sin(a) + .8 * Math.cos(a), shop.z + 3.76));
  retailKey.target.position.copy(B(x + 3.55 * Math.cos(a), y + 3.55 * Math.sin(a), shop.z + .75));
  retailKey.intensity = 45;
  retailKey.castShadow = shadow;
  scene.add(retailKey, retailKey.target);
}
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.08, TOUCH ? 120 : 155);
camera.position.copy(B(...LAY.spawn).setY(1.6)); camera.lookAt(B(0, 10, 1.4));
// Touch WebKit can keep presenting a blank surface after reallocating the
// WebGL buffer on orientation changes. Fit with CSS and the camera instead.
const stableSurface59=TOUCH && /AppleWebKit/.test(navigator.userAgent) && !/(Chrome|Chromium|Edg)\//.test(navigator.userAgent);
function resizeView59(){
  const width=renderer.domElement.clientWidth || innerWidth,height=renderer.domElement.clientHeight || innerHeight;
  if(!width||!height)return;
  camera.aspect=width/height;camera.updateProjectionMatrix();
  if(!stableSurface59)renderer.setSize(width,height,false);
}
addEventListener('resize',resizeView59);
if('ResizeObserver' in window)new ResizeObserver(resizeView59).observe(renderer.domElement);

// ---------- ceiling downlights and reflected light ----------
// Each grid is regular, so a surface only sums its nearest 3x3 lights: no real-time light objects, steady 60 fps.
function lightZone(id, G) {
  const uniforms = {
    uGrid: { value: G.map(g => new THREE.Vector4(g.x0, g.dx, g.y0, g.dy)) },
    uGridN: { value: G.map(g => new THREE.Vector3(g.nx, g.ny, g.z)) },
    uLightColor: { value: G.map(g => new THREE.Vector4(...(g.tint || [1, .88, .73]), g.cove || 0)) },
    uLightBounds: { value: G.map(({ bounds: h }) => h
      ? new THREE.Vector4(h.x0, h.y0, h.x1, h.y1)
      : new THREE.Vector4(-1000, -1000, 1000, 1000)) }
  };
  const glsl = `
  uniform vec4 uGrid[${G.length}]; uniform vec3 uGridN[${G.length}];
  uniform vec4 uLightColor[${G.length}];
  uniform vec4 uLightBounds[${G.length}];
  vec3 downlights(vec3 wp, vec3 n) {
    ${id === 'gallery' ? 'vec3 galleryTotal = vec3(0.0);' : ''}
    vec3 acc = vec3(0.0); vec2 bp = vec2(wp.x, -wp.z);
    for (int g = 0; g < ${G.length}; g++) {
      vec4 G4 = uGrid[g]; vec3 N = uGridN[g];
      vec4 limits = uLightBounds[g];
      if (any(lessThan(bp, limits.xy)) || any(greaterThan(bp, limits.zw))) continue;
      vec2 f = (bp - G4.xz) / G4.yw;
      if (f.x < -1.0 || f.y < -1.0 || f.x > N.x || f.y > N.y || wp.y > N.z + 0.1 || wp.y < N.z - 5.5) continue;   // grids of other floors stack above and below
      vec4 light = uLightColor[g];
      vec2 c = clamp(floor(f + 0.5), vec2(0.0), N.xy - 1.0);
      float direct = 0.0;
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
        vec2 ij = c + vec2(i, j);
        if (any(lessThan(ij, vec2(0.0))) || any(greaterThanEqual(ij, N.xy))) continue;
        vec3 lp = vec3(G4.x + ij.x * G4.y, N.z - 0.05, -(G4.z + ij.y * G4.w));
        vec3 L = lp - wp; float d2 = dot(L, L); vec3 l = L * inversesqrt(max(d2, 0.001));
        float cone = smoothstep(0.54, 0.91, l.y);
        direct += cone * max(dot(n, l), 0.0) / (0.6 + d2);
      }
      acc = direct * light.rgb;
      if (light.w > 0.0) {
        float edge = min(bp.x - limits.x, limits.z - bp.x);
        float drop = N.z - wp.y;
        float bounce = 0.09 / (1.0 + 0.18 * drop * drop);
        float cove = light.w * exp(-1.1 * edge - 1.2 * abs(drop - 0.12));
        acc += (bounce + cove * (0.60 - 0.40 * n.y)) * vec3(1.0, 0.80, 0.57);
      }
      ${id === 'gallery' ? `
      // Crossfade stacked lighting grids instead of drawing a hard band at each tier.
      vec3 contribution = acc * (1.0-smoothstep(N.z-.7,N.z+.1,wp.y)) *
        smoothstep(N.z-5.5,N.z-3.6,wp.y);
      galleryTotal += contribution;` : 'break;'}
    }
    return ${id === 'gallery' ? 'galleryTotal' : 'acc'};
  }`;
  return { id, uniforms, glsl };
}
const bookHalls = LAY.halls.filter(h => ['books', 'manga', 'hallC', 'asia'].includes(h.name));
const baseLights = lightZone('base', LAY.lights.map(g => {
  const hall = bookHalls.find(h => g.x0 >= h.x0 && g.x0 < h.x1 && g.y0 >= h.y0 && g.y0 < h.y1 && g.z > 3);
  if (hall?.name === 'books' || hall?.name === 'hallC') return { ...g, bounds: hall, tint: [1.06, .96, .82], cove: .70 };
  if (hall) return { ...g, bounds: hall, tint: [1.03, 1, .94] };
  if (g.y0 < 0 && g.nx === 48) return { ...g, tint: [.95, .98, 1] };
  return g;
}));
const wingLights = lightZone('west', WING.levels.map(({ z }) => ({ x0: -52.5, dx: 4, nx: 5, y0: -9, dy: 4, ny: 4, z: z + 4.22 })));
const courtLights = lightZone('court', WING.levels.map(({ z }, i) => ({
  x0: courtX - 10, dx: 4, nx: 6, y0: courtY - 10, dy: 4, ny: 6, z: z + 4.24,
  tint: i === 0 ? [.85, .96, 1.2] : [1.18, .94, .72]
})));
const annexLights = lightZone('gallery', annexes.flatMap(a => Array.from({length:bookPlan.tiers}, (_,tier) => ({
  x0: a.x0 + 2, dx: 4, nx: Math.round((a.x1-a.x0)/4), y0: a.y0+2, dy: 4, ny: 10, z: 3.54 + tier * bookPlan.tierHeight,
  bounds: a,
  tint: a.id === 'kino' ? [1.08, .99, .86] : [1.07, 1.06, .99],
  cove: a.id === 'kino' ? .66 : .53
}))));
function lit(mat, extra, perVertex = false, lighting = baseLights) {   // add the downlight term to a standard material (and run an optional extra patch)
  // perVertex: evaluate the lights once per corner instead of per pixel (books are small boxes; saves most of the cost)
  if (mat.userData.lit) return mat; mat.userData.lit = true;   // several merged groups can share one material
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    Object.assign(sh.uniforms, lighting.uniforms);
    const wp = `vec4 wpp = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wpp = instanceMatrix * wpp; wn = mat3(instanceMatrix) * wn;
        #endif
        wpp = modelMatrix * wpp; wn = normalize(mat3(modelMatrix) * wn);`;
    if (perVertex) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${lighting.glsl}
varying vec3 vDL;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
${wp}
 vDL = downlights(wpp.xyz, wn);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDL;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse += 3.2 * vDL * BRDF_Lambert(material.diffuseColor);`);
    } else {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWP;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
${wp}
 vWP = wpp.xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;
${lighting.glsl}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse += 3.2 * downlights(vWP, normalize(inverseTransformDirection(normal, viewMatrix))) * BRDF_Lambert(material.diffuseColor);`);
    }
    if (extra) extra(sh);
    if (prev) prev(sh, r);
  };
  mat.customProgramCacheKey = () => 'lit' + lighting.id + (perVertex ? 'v' : 'p') + (extra ? extra.name : '');
  return mat;
}

// ---------- shelf atlases ----------
// Spine and cover sheets (4096² KTX2, half size on phones) are grouped by zone and loaded only while shelves that use them are in view;
// until a sheet arrives, its books show their own spine/cover colour.
const texLoader = new THREE.TextureLoader();
const ktx = new KTX2Loader().setTranscoderPath('./vendor/three/examples/jsm/libs/basis/').detectSupport(renderer);
const SPL = Math.floor(S / SW) * Math.floor(S / SH), CPL = Math.floor(S / CW) * Math.floor(S / CH);
const cellS = n => { const l = Math.floor(n / SPL), k = n % SPL, cols = Math.floor(S / SW); return [l, (k % cols) * SW / S, 1 - (Math.floor(k / cols) * SH + SH) / S]; };
const cellC = c => { if (c < 0) return [-1, 0, 0]; const l = Math.floor(c / CPL), k = c % CPL, cols = Math.floor(S / CW); return [l, (k % cols) * CW / S, 1 - (Math.floor(k / cols) * CH + CH) / S]; };
const BLANK = new THREE.DataTexture(new Uint8Array([128, 110, 90, 255]), 1, 1); BLANK.needsUpdate = true;
const sheets = new Map();   // 'spine3' / 'cover1' -> { tex, busy, seen }
const sheetMats = new Map();   // 'spine sheet,cover sheet' -> material
let sheetLoads = 0;
function wantSheet(name, now) {
  let sh = sheets.get(name); if (!sh) sheets.set(name, sh = { tex: null, busy: false, seen: now }); sh.seen = now;
  if (sh.tex || sh.busy || sheetLoads >= 2) return;
  sh.busy = true; sheetLoads++;
  ktx.loadAsync(`./atlas/${Q.half ? 'm/' : ''}${name}.ktx2`).then(t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy()); t.minFilter = THREE.LinearMipmapLinearFilter;
    sh.tex = t; for (const m of sheetMats.values()) m.userData.bind();
  }).catch(() => {}).finally(() => { sh.busy = false; sheetLoads--; });
}
function dropSheets(now) {   // free idle sheets and enforce an LRU cap to keep GPU/RAM bounded
  const ttl = SAFE_MODE ? 14 : TOUCH || gfxName === 'low' ? 28 : 55;
  const maxSheets = SAFE_MODE ? 4 : TOUCH ? (_rapidBoots ? 5 : 7) : gfxName === 'low' ? 14 : 28;
  let changed = false;
  const active = [];
  for (const [, sh] of sheets) {
    if (!sh.tex) continue;
    if (now - sh.seen > ttl) { sh.tex.dispose(); sh.tex = null; changed = true; }
    else active.push(sh);
  }
  if (active.length > maxSheets) {
    active.sort((a, b) => a.seen - b.seen);
    for (let i = 0; i < active.length - maxSheets; i++) {
      active[i].tex.dispose(); active[i].tex = null; changed = true;
    }
  }
  if (changed) for (const m of sheetMats.values()) m.userData.bind();
}
function sheetMat(ls, lc) {
  const key = ls + ',' + lc; if (sheetMats.has(key)) return sheetMats.get(key);
  const u = { tS: { value: BLANK }, tC: { value: BLANK }, uRS: { value: 0 }, uRC: { value: 0 } };
  function bookPatch(sh) { Object.assign(sh.uniforms, u); bookShader(sh); }
  const m = lit(new THREE.MeshStandardMaterial({ roughness: 0.6 }), bookPatch, true);
  m.userData.sheets = ['spine' + ls, lc >= 0 ? 'cover' + lc : null];
  m.userData.bind = () => {
    const ts = sheets.get('spine' + ls)?.tex, tc = lc >= 0 ? sheets.get('cover' + lc)?.tex : null;
    u.tS.value = ts || BLANK; u.uRS.value = ts ? 1 : 0; u.tC.value = tc || BLANK; u.uRC.value = tc ? 1 : 0;
  };
  sheetMats.set(key, m); return m;
}
function bookShader(sh) {   // pick the face in the shader: +Z front cover, -Z back, -X spine, other faces page edges (books) or packaging (goods)
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
    attribute vec3 aS; attribute vec3 aC; attribute vec3 aCol; attribute vec3 aBody; attribute float aKind;
    varying vec3 vLoc; varying vec3 vLN; varying vec3 vS; varying vec3 vC; varying vec3 vCol; varying vec3 vBody; varying float vKind;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    vLoc = position; vLN = normal; vS = aS; vC = aC; vCol = aCol; vBody = aBody; vKind = aKind;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D tS, tC; uniform float uRS, uRC;
    varying vec3 vLoc; varying vec3 vLN; varying vec3 vS; varying vec3 vC; varying vec3 vCol; varying vec3 vBody; varying float vKind;
    vec3 cover(vec2 f) { vec2 cs = vec2(${(CW / S).toFixed(7)}, ${(CH / S).toFixed(7)}), p = vec2(0.6 / ${(S * TEXK).toFixed(1)});
      vec2 uv = vC.yz + p + f * (cs - 2.0 * p); return mix(vBody, texture2D(tC, uv).rgb, uRC); }
    vec3 spine(vec2 f) { vec2 cs = vec2(${(SW / S).toFixed(7)}, ${(SH / S).toFixed(7)}), p = vec2(0.6 / ${(S * TEXK).toFixed(1)});
      vec2 uv = vS.yz + p + f * (cs - 2.0 * p); return mix(vCol, texture2D(tS, uv).rgb, uRS); }`)
    .replace('#include <map_fragment>', `
    // anti-shimmer: once an atlas cell covers fewer pixels than texels, titles and neighbouring cells alias while walking,
    // so fade to the item's own average colour (derivatives taken outside the face branches)
    vec2 fwL = fwidth(vLoc.xy), fwZ = fwidth(vLoc.zy);
    float fadeS = smoothstep(1.0, 2.6, max(fwZ.x * ${(SW * TEXK).toFixed(1)}, fwZ.y * ${(SH * TEXK).toFixed(1)}));
    float fadeC = smoothstep(0.9, 2.2, max(fwL.x * ${(CW * TEXK).toFixed(1)}, fwL.y * ${(CH * TEXK).toFixed(1)}));
    vec3 c; bool hasC = vC.x > -0.5; vec2 fy = vec2(0.0, vLoc.y + 0.5);
    if (vLN.z > 0.5) c = hasC ? mix(cover(vec2(vLoc.x + 0.5, fy.y)), vBody, fadeC) : vBody;
    else if (vLN.z < -0.5) c = (vKind > 0.5 && hasC) ? mix(cover(vec2(0.5 - vLoc.x, fy.y)), vBody, fadeC) : vBody * 0.82;
    else if (vLN.x < -0.5) c = vKind > 0.5 ? vBody : mix(spine(vec2(vLoc.z + 0.5, fy.y)), vCol, fadeS);
    else c = vKind > 0.5 ? vBody * 0.9 : vec3(0.74, 0.70, 0.62);
    // spines seen almost edge-on are 1-2 px wide each: soften colour steps between neighbours toward the shelf tone
    float ob = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    c = mix(c, vec3(0.40, 0.34, 0.28), 0.6 * smoothstep(0.80, 0.97, ob));
    diffuseColor.rgb *= c;`);
}

// ---------- placement ----------
let seed = 11; const R = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
// Every title has one place in its store, like a real shop: a zone is a queue in shelf order (series together, volumes 1, 2, 3…),
// prepared by catalog/build_shelves.mjs with as many titles as the zone's shelves hold, so shelves are full and nothing repeats.
// Face-out spots take the zone's next title that has a cover picture (mostly the first volume of a series).
const byZone = {}, faceQ = {}, cur = {}, fcur = {}, used = new Set(), demand = {}, faceDemand = {}, fixDemand = new Map(); let curFix = null;
for (const it of items) if(!omit60.has(it.n)) (byZone[it.z] ||= []).push(it);
for (const z in byZone) faceQ[z] = byZone[z].filter(it => it.c >= 0);
const take = (z, it) => { if (it) { used.add(it.n); demand[z] = (demand[z] || 0) + 1; fixDemand.set(curFix, (fixDemand.get(curFix) || 0) + 1); } return it; };
const back = {};   // titles that didn't fit at the end of a shelf go on the next one
const giveBack = it => { if (!it) return; used.delete(it.n); demand[it.z]--; (back[it.z] ||= []).push(it); };
const nextItem = z => {
  const p = byZone[z]; if (!p) return null;
  while(back[z]?.length){const it=back[z].pop();if(!used.has(it.n))return take(z,it)}
  let i = cur[z] || 0; while (i < p.length && used.has(p[i].n)) i++; cur[z] = i + 1;
  return take(z,p[i]);
};
const nextFace = z => {
  faceDemand[z] = (faceDemand[z] || 0) + 1; const q = faceQ[z] || [];
  let i = fcur[z] || 0; while (i < q.length && used.has(q[i].n)) i++; fcur[z] = i + 1;
  return q[i] ? take(z, q[i]) : nextItem(z);
};
const UP = new THREE.Vector3(0, 0, 1), V = (x, y, z) => new THREE.Vector3(x, y, z);
const rot = (rz, x, y) => V(Math.cos(rz) * x - Math.sin(rz) * y, Math.sin(rz) * x + Math.cos(rz) * y, 0);
const CHUNK = 7, chunks = new Map(), placed = new Set(), bookHall = new Map();
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
function put(it, c, X, Y, Z, w, h, t, full = false, fo = false) {   // fo: its +Z face (the cover) is in view   // Blender-space centre and basis (X x Y = Z), size w x h x t; full: all six faces (table stacks, boxed goods)
  if(placed.has(it.n))throw Error('Duplicate display '+it.n);
  _m.makeBasis(B(X.x, X.y, X.z), B(Y.x, Y.y, Y.z), B(Z.x, Z.y, Z.z)).scale(_s.set(w, h, t)).setPosition(B(c.x, c.y, c.z));
  const hall = hallAt(c.x, c.y);
  const key = hall + ',' + Math.floor(c.x / CHUNK) + ',' + Math.floor(c.y / CHUNK) + (full ? ',f' : '');
  if (!chunks.has(key)) chunks.set(key, []);
  chunks.get(key).push({ m: _m.clone(), it, dims: [w, h, t], fo }); placed.add(it.n);
  if (!bookHall.has(it.n)) bookHall.set(it.n, hall);
}
const isBox = it => it.k === 1;
const flatStationery = new Set(bookPlan.flatStationery);
function bookSize(it, maxH, maxW = 0.29) {
  const [h0, h1] = ZONE_H[it.z] || [0.2, 0.25];
  let h = Math.min(maxH, h0 + R() * (h1 - h0)), w = h * (it.a || 0.68);
  if (w > maxW) { w = maxW; h = w / it.a; }
  const t = THIN.has(it.z) ? 0.011 + R() * 0.008 : it.z === 'children' && R() < .4 ? 0.008 + R() * 0.006 : 0.015 + R() * 0.03;
  return [w, Math.max(0.08, h), t];
}
function standing(it, base, n, maxH, depthAvail, lean, room = 9) {   // face-out book or a product box, front toward n; returns width used (0 = no room)
  let hh, w, d;
  if (isBox(it)) { hh = Math.min(maxH, 0.09 + R() * 0.18); w = hh * it.a; if (w > 0.32) { w = 0.32; hh = w / it.a; } d = Math.min(depthAvail - 0.02, Math.max(0.03, w * (0.3 + R() * 0.6))); }
  else { [w, hh] = bookSize(it, maxH); d = 0.022; }
  if (w > room) return 0;
  if (typeof base === 'function') base = base(w);
  const a = isBox(it) ? 0 : lean;
  const Y = UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, -Math.sin(a)), Z = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)), X = Y.clone().cross(Z);
  const flat = flatStationery.has(it.n);
  if (flat) d = .012;
  put(it,base.clone().addScaledVector(n,-d/2).addScaledVector(Y,hh/2),X,Y,Z,w,hh,d,isBox(it),true);
  return w;
}
function shelf(zone, ox, oy, rz, x0, x1, s, D, z, maxH, faceOut) {
  const n = rot(rz, 0, s), at = (lx, ly, lz) => { const p = rot(rz, lx, ly); return V(ox + p.x, oy + p.y, lz); };
  let x = x0 + R() * 0.02;
  const spineEnd = x0 + (x1 - x0) * (0.6 + R() * 0.2);   // spines fill most of the run, the rest shows a cover or two: room to breathe, not packed solid
  while (x < x1 - 0.03) {
    const goods = GOODS.has(zone);
    if (!faceOut && !goods && x > spineEnd) faceOut = true;
    if (faceOut || goods) {
      const it = goods ? nextItem(zone) : nextFace(zone);
      if (!it) break;
      if (isBox(it) || (faceOut && it.c >= 0)) {
        const w = standing(it, (wd) => at(x + wd / 2, s * (D - 0.02), z), n, maxH, D - 0.04, 0.2, x1 - x);
        if (!w) { giveBack(it); break; }
        x += w + 0.025 + R() * 0.03; continue;
      }
      // books in goods zones fall through to spine-out
      placeSpine(it); continue;
    }
    if (R() < 0.03) { x += 0.04 + R() * 0.05; continue; }
    placeSpine(nextItem(zone));
    function placeSpine(it) {
      if (!it) { x = x1; return; }
      const [w, h, t] = bookSize(it, maxH), copies = 1;
      if (x + t >= x1) { giveBack(it); x = x1; return; }
      for (let c = 0; c < copies && x + t < x1; c++) {
        const X = n.clone().negate(), Y = UP.clone(), Z = X.clone().cross(Y);
        put(it, at(x + t / 2, s * (D - 0.012 - w / 2), z + h / 2), X, Y, Z, w, h, t); x += t + 0.004;
      }
      if (copies && x + t >= x1) x = x1;
    }
  }
}
function stack(top, px, py, z0, n, a, zone) {   // a pile of n different titles of the zone, the face-out one on top
  const pile = [...Array.from({ length: n - 1 }, () => nextItem(zone)).filter(Boolean), top];
  for (const it of pile) {
    const [w, h, t] = bookSize(it, 0.3), b = a + (R() - .5) * .06, Y = V(-Math.sin(b), Math.cos(b), 0), Z = UP.clone(), X = Y.clone().cross(Z);
    put(it, V(px + (R() - .5) * .02, py + (R() - .5) * .02, z0 + t / 2), X, Y, Z, w, h, t, true, it === top); z0 += t;
  }
}
function fill() {
for (const f of LAY.fixtures) {
  curFix = f;
  if (f.t === 'gondola') {
    const lv = []; for (let i = 0; i < 12; i++) { const z = 0.13 + i * 0.33; if (z < f.H - 0.25) lv.push(z); }
    for (const s of f.sides) for (let b = 0; b < f.bays; b++) [...lv.entries()].reverse().forEach(([li, z]) =>
      shelf(f.zone, f.x, f.y, f.rz, b * 0.9 + 0.02, (b + 1) * 0.9 - 0.02, s, 0.34, z + (f.z0 || 0), 0.3, li >= 2 && li <= 3 + (f.H > 2 ? 1 : 0) && R() < f.face));
  } else if (f.t === 'endcap') {
    for (const z of [0.13, 0.5, 0.87, 1.24]) shelf(f.zone, f.x - Math.cos(f.rz) * 0.15, f.y - Math.sin(f.rz) * 0.15, f.rz + Math.PI / 2, -0.34, 0.34, 1, 0.15, z, 0.33, true);
  } else if (f.t === 'case') {
    for (const z of f.levels) for (const s of [-1, 1]) shelf(f.zone, f.x - 0.72, f.y, 0, 0, 1.44, s, 0.25, z, 0.34, true);
  } else if (f.t === 'table') {
    const goods = GOODS.has(f.zone);
    const nx = Math.max(2, Math.round((f.w - 0.3) / 0.36)), top = f.h;
    for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) {
      const px = f.x - f.w / 2 + 0.2 + i * (f.w - 0.4) / (nx - 1), py = f.y + (j - 0.5) * f.d * 0.45;
      const it = goods ? nextItem(f.zone) : nextFace(f.zone);
      if (!it) continue;
      if (isBox(it)) { standing(it, V(px, py + (j ? 0.12 : -0.12) * 0, top), V(0, -1, 0), 0.25, 0.3, 0); continue; }
      stack(it, px, py, top, 2 + (R() * 4 | 0), (R() - .5) * .08, f.zone);
    }
    if (!goods) for (let i = 0; i < 3; i++) {   // lower shelf stacks
      const it = nextFace(f.zone); if (it) stack(it, f.x - 0.45 + i * 0.45, f.y, 0.195, 3 + (R() * 4 | 0), 0, f.zone);
    }
  }
}
}
fill();
if (COUNT) {   // ?count: report each zone's shelf space (all items, face-out spots) and each fixture's share, for catalog/build_shelves.mjs
  window.__count = { demand, faceDemand, fix: LAY.fixtures.map(f => [f.zone, fixDemand.get(f) || 0]) };
  throw new Error('count done');
}
console.log('on display', used.size, 'of', items.length, JSON.stringify(Object.fromEntries(Object.keys(byZone).map(z => [z, [byZone[z].length, demand[z] || 0]]))));

// ---------- instanced chunks ----------
const box = new THREE.BoxGeometry(1, 1, 1), bookMeshes = [];
const lin = (rgb, out, o) => { const c = new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace); out[o] = c.r; out[o + 1] = c.g; out[o + 2] = c.b; };
let total = 0;
const groupBy = (a, f) => { const o = {}; for (const x of a) (o[f(x)] ||= []).push(x); return Object.entries(o); };
// shelf books never show their underside or the edge facing into the shelf: draw only spine, top and both covers
const SHELF_IDX = [1, 2, 4, 5].flatMap(f => Array.from(box.index.array.slice(f * 6, f * 6 + 6)));
for (const [ck, all] of chunks) for (const [mk, list] of groupBy(all, s => Math.floor(s.it.n / SPL) + ',' + (s.it.c >= 0 ? Math.floor(s.it.c / CPL) : -1))) {
  const key = ck, g = box.clone(), n = list.length; total += n;   // one mesh per chunk and atlas-sheet pair: each sheet loads on its own
  if (!key.endsWith(',f')) g.setIndex(SHELF_IDX);
  const aS = new Float32Array(n * 3), aC = new Float32Array(n * 3), aCol = new Float32Array(n * 3), aBody = new Float32Array(n * 3), aKind = new Float32Array(n);
  const mesh = new THREE.InstancedMesh(g, sheetMat(...mk.split(',').map(Number)), n);
  list.forEach((s, i) => {
    mesh.setMatrixAt(i, s.m); aS.set(cellS(s.it.n), i * 3); aC.set(cellC(s.it.c), i * 3); aKind[i] = s.it.k;
    lin(s.it.sp, aCol, i * 3); lin(s.it.bd, aBody, i * 3);
  });
  for (const [k, a, sz] of [['aS', aS, 3], ['aC', aC, 3], ['aCol', aCol, 3], ['aBody', aBody, 3], ['aKind', aKind, 1]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, sz));
  mesh.userData.slots = list; mesh.userData.fo = list.flatMap((s, i) => s.fo ? [i] : []); mesh.userData.zones = [...new Set(list.map(s => s.it.z))]; mesh.userData.hall = +key.split(',')[0]; mesh.computeBoundingSphere(); mesh.computeBoundingBox(); scene.add(mesh); bookMeshes.push(mesh);
}
console.log('placed', total, 'copies;', placed.size, 'of', items.length, 'real items on display;', bookMeshes.length, 'chunks');

// ---------- mall products (floors 1 and 2): real shoes, jerseys, balls and clothes on shelves, pegboards, frames and light boxes ----------
// mall.json lists every product once; layout.json holds the display spots. Each zone fills its spots in order (no repeats);
// light boxes in the corridors show a random product. Atlas sheets: 20x20 cells; shoes and gear sit on white, which the shader cuts away.
const MALL = await fetch('./mall.json').then(r => r.json()).catch(() => null), prodMeshes = []; // V103: all real retail products restored on every shop
atelier.arrangement(MALL,LAY);
const editionBoxes = MALL && atelier.stock(scene,prodMeshes,lit);
if (MALL && LAY.prods) {
  const NC = MALL.n, perSheet = NC * NC, bySheet = new Map(), sites = {};
  for(const site of LAY.prods){
    const zone=site[0].replace(/^rnd:/,'');
    if(plan60.retail.base[zone])(sites[zone]??=[]).push(site);
  }
  // The reserve slots may carry unique overflow, never a second copy or a random ad.
  for(const [zone,spaces] of Object.entries(sites)){
    const ids=plan60.retail.base[zone];
    for(const [i,idx] of ids.slice(0,spaces.length).entries()){
      const [,kind,x,y,z,a,w,h]=spaces[Math.floor((i+.5)*spaces.length/Math.min(ids.length,spaces.length))];
      const sh = Math.floor(idx / perSheet); if (!bySheet.has(sh)) bySheet.set(sh, []);
      bySheet.get(sh).push({ idx, kind, ad:false, x, y, z, a, w, h });
    }
  }
  const geo = new THREE.PlaneGeometry(1, 1), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
  function prodPatch(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell; varying vec2 vKey;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
 vMapUv = aCell.xy + uv * ${(1 / NC).toFixed(6)};
#endif
 vKey = aCell.zw;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vKey;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
        if (vKey.x > 0.5) { float lo = min(min(sampledDiffuseColor.r, sampledDiffuseColor.g), sampledDiffuseColor.b); if (lo > 0.82) discard; }
        #endif`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.85 * vKey.y;');
  }
  for (const [sh, list] of bySheet) {
    const mat = lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }), prodPatch);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length), cell = new Float32Array(list.length * 4);
    list.forEach((o, i) => {
      _q.setFromEuler(_e.set(0, Math.atan2(Math.cos(o.a), -Math.sin(o.a)), 0)); _m.compose(B(o.x, o.y, o.z), _q, _s.set(o.w, o.h, 1)); mesh.setMatrixAt(i, _m);
      const k = o.idx % perSheet; cell.set([(k % NC) / NC, 1 - (Math.floor(k / NC) + 1) / NC, o.kind === 0 ? 1 : 0, o.ad ? 1 : 0], i * 4);
    });
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4)); mesh.geometry = geo.clone(); geo.deleteAttribute('aCell');
    mesh.userData.list = list; mesh.visible = false; mesh.computeBoundingSphere(); scene.add(mesh); prodMeshes.push(mesh);
    mesh.userData.load = () => { mesh.userData.load = null;   // sheets load when you head down to floor 1/2 (staggered on phones to avoid RAM spike)
      const go = () => loadCappedTex(`./mall/${Q.half ? 'm/' : ''}p${sh}.jpg`, TEXCAP_MALL, true).then(tx => { tx.anisotropy = Q.aniso; mat.map = tx; mat.needsUpdate = true; mesh.visible = true; }).catch(() => {});
      if (TOUCH) setTimeout(go, sh * 650); else go(); };
  }
}
const prodOf = h => { const o = h.object.userData.list[h.instanceId], it = MALL.items[o.idx]; return { o, it }; };
function prodAimed(ndc = { x: 0, y: 0 }) {
  ray.setFromCamera(ndc,camera);
  if(!district.active&&!fl&&camera.position.x>=560)return cityLife.sky.pick(ray);
  if(!district.active&&!fl&&camera.position.x>60)return avenue.pick(ray,false);
  if(!prodMeshes.length)return null;
  const h = ray.intersectObjects(prodMeshes.filter(m => m.visible), false)[0]; return h ? prodOf(h) : null;
}
let prodSel = null;   // the product whose card is open: { it, at }
const gacha = { open: false, zone: null, price: 0, t: null };   // the blind box being opened (see buyBox)
// Fallback uses the same photographed SKU from the shelf, never a substitute.
document.addEventListener('error',e=>{
  const img=e.target;
  if(!(img instanceof HTMLImageElement)||!img.src.startsWith('https://cdn.shopify.com/'))return;
  const id=MALL?.items.findIndex(row=>row[2]?.split('?')[0]===img.src.split('?')[0]);
  if(!(id>=0&&id<2117))return;
  const fallback=document.createElement('div');fallback.className='photo57';fallback.role='img';
  fallback.setAttribute('aria-label',MALL.items[id][0]);localPhoto57(fallback,id);img.replaceWith(fallback)
},true);
function showProd(P) {
  const [t, pr, img, url] = P.it; prodSel = { it: P.it, idx: P.o.idx, avenue:P.avenue, at: camera.position.clone() };
  const zn = zoneOfIdx(P.o.idx);
  const series = atelier.collectionOf(zn);
  if (series) {
    const [brand,name,,price,variants] = series;
    prodSel.zone=zn; prodSel.price=price;
    const mystery = true;
    $('info').innerHTML='<b>'+esc(brand)+' · '+esc(name)+'</b><img src="'+esc(img)+'" style="max-width:100%;max-height:30vh"><small>กล่องสุ่ม<br>'+variants.map(esc).join(' · ')+'</small><button class="bbbuy" data-g="buy">ซื้อกล่อง ฿'+price+' · เปิดหลังชำระ</button><small>ธรรมดาและหายากอย่างละ 49.31% · ซีเคร็ต 1/72</small><a href="'+esc(url)+'" target="_blank" rel="noopener">ดูสินค้าต้นฉบับ</a>';
    prodSel.mystery=mystery;
    $('info').style.display='block';return;
  }
  if (BB_TH[zn]) {   // blind-box store: buy a box with play money and open it
    const bp = boxPrice(pr); prodSel.zone = zn; prodSel.price = bp;
    $('info').innerHTML = `<img src="${esc(img)}?width=500" style="width:100%;max-height:38vh;object-fit:contain;background:#fff;border-radius:8px">
      <b>${esc(t)}</b><span class="bbtag">กล่องสุ่ม ${esc(BB_TH[zn] || '')} · ฿${bp.toLocaleString()}</span>
      <button class="bbbuy" data-g="buy">🧺 หยิบกล่องไปจ่ายที่เคาน์เตอร์ ฿${bp.toLocaleString()}${touchOn ? '' : ' (B)'}</button>
      <small>ในกล่องมีได้ทุกตัวในซีรีส์นี้ (${MALL.zones[zn][1]} แบบ) · ธรรมดา 80% · หายาก ★ 17% · ซีเคร็ต ★★★ 3% · เงินในเกมมี ฿${wallet.toLocaleString()}
      · <a href="${esc(safeURL(url))}" target="_blank" rel="noopener" style="display:inline;margin:0">ดูของจริงที่ร้าน</a> · ${touchOn ? '' : 'I '}คอลเลกชันของฉัน · ${touchOn ? 'แตะที่อื่นเพื่อปิด' : 'คลิกหรือ E ปิด'}</small>`;
    $('info').style.display = 'block'; return;
  }
  $('info').innerHTML = `<img src="${esc(img)}?width=500" style="width:100%;max-height:42vh;object-fit:contain;background:#fff;border-radius:8px">
    <b>${esc(t)}</b>${pr ? ` · ฿${Number(pr).toLocaleString()}` : ''}
    ${pr ? `<button class="bbbuy" data-g="pbuy">🧺 หยิบไปจ่ายที่เคาน์เตอร์ ฿${Number(pr).toLocaleString()}${touchOn ? '' : ' (P)'}</button>` : ''}
    <a href="${esc(safeURL(url))}" target="_blank" rel="noopener">🛒 ดู / สั่งซื้อที่ร้านจริง${touchOn ? '' : ' (กด B)'}</a><small>${touchOn ? 'แตะอีกครั้งเพื่อปิด' : 'คลิกหรือ E เพื่อปิด'}</small>`;
  $('info').style.display = 'block';
}
function closeProd() { if (prodSel) { prodSel = null; $('info').style.display = 'none'; } }

// ---------- room: direct GLB loading and material batches ----------
status('กำลังโหลดตัวร้าน…');
const roomLoader = new GLTFLoader();
roomLoader.register(parser => {
  parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
  installGltfRamCap(parser);
  return { name: 'RoomImageDecoder' };
});
const [gltf, extension, promenade] = await Promise.all([
  roomLoader.loadAsync('./room-circle.glb?v=105', e => {
    const loaded = (e.loaded / 1e6).toFixed(1);
    status(e.lengthComputable && e.loaded >= e.total ? 'กำลังเตรียมฉากร้าน…' : `กำลังโหลดห้างวงกลม (ร้านหนังสือเดิม + ศูนย์อาหาร)… ${loaded} MB`);
  }),
  Promise.resolve(null),
  Promise.resolve(null)
]);
status('กำลังจัดฉากร้าน…');
await new Promise(resolve => setTimeout(resolve, 0));
// Use the same measured UVs as the packed Blender materials. Load only near a gallery.
const galleryMats = new Map(), scanCache = new Map();
function galleryMap(asset, channel) {
  const name = asset + '_' + channel;
  if (!scanCache.has(name)) {
    const request = loadCappedTex('./gallery-materials/'+name+'.jpg', channel === 'Diffuse' ? TEXCAP : TEXCAP_PBR, channel === 'Diffuse').then(tex => {
      tex.flipY = false;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    }).catch(error => {
      scanCache.delete(name);
      throw error;
    });
    scanCache.set(name,request);
  }
  return scanCache.get(name);
}
function streamGallery(a) {
  if (a.finish === gfxName || performance.now() < (a.nextFinish || 0)) return;
  const mode = a.finish = gfxName;
  const kino = a.id === 'kino';
  const detail = ['high','veryHigh','ultra'].includes(mode);
  const sets = [
    [kino ? 'Smoked oak' : 'Light oak', kino ? 'american_walnut_veneer' : 'oak_veneer_01',
     kino ? [1,.61,.36] : [1,1,1], .88],
    [kino ? 'Limestone terrazzo' : 'Ivory terrazzo','marble_01',
     kino ? [1,1,1] : [.95,1.12,1.36], .64]
  ];
  for (const [name,asset,tint,rough] of sets) {
    const mat = galleryMats.get(name);
    if (!mat) continue;
    const channels = mode === 'veryLow' ? [] : detail ? ['Diffuse','nor_gl','Rough'] : ['Diffuse'];
    Promise.all(channels.map(channel => galleryMap(asset,channel))).then(textures => {
      if (a.finish !== mode) return;
      for (const tex of textures) {
        tex.anisotropy = Q.aniso;
        tex.needsUpdate = true;
      }
      [mat.map=null, mat.normalMap=null, mat.roughnessMap=null] = textures;
      mat.normalScale.setScalar(1.55);
      if (mat.map) mat.color.setRGB(...tint);
      else mat.color.copy(mat.userData.originalTint);
      mat.roughness = mat.roughnessMap ? rough : mat.userData.originalRoughness;
      mat.needsUpdate = true;
    }).catch(() => {
      if (a.finish === mode) { a.finish = null; a.nextFinish = performance.now()+30000; }
    });
  }
}
function galleryJoinery(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
    float level = mod(vWP.y,3.12);
    float wash = exp(-abs(level-2.61)*3.0);
    float top = smoothstep(8.6,11.,vWP.y);
    outgoingLight *= (.64+.29*smoothstep(0.,.95,vWP.y)-.26*top)
                  * (vec3(1.)+vec3(.38,.26,.12)*wash);
    #include <opaque_fragment>`);
}
if (extension) {
  extension.scene.traverse(o => {
    if (!o.isMesh) return;
    const mat = o.material;
    const extra = /terrazzo|diffuser|lettering/i.test(mat.name) ? undefined : galleryJoinery;
    lit(mat, extra, false, annexLights);
    finishSurface(mat, mat.name === 'Light oak' ? 'wood' : undefined);
    if (o.geometry.attributes.uv) {
      galleryMats.set(mat.name,mat);
      mat.userData.originalTint = mat.color.clone();
      mat.userData.originalRoughness = mat.roughness;
    }
    o.receiveShadow = true;
  });
  scene.add(extension.scene);
  for (const a of annexes) LAY.halls.push({ name: 'annex:' + a.id, th: a.title, fz: 0, x0: a.x0, x1: a.x1, y0: a.y0, y1: a.y1 });
}
const bookWallNames = new Set(extension ? annexes.map(a => a.wall.replace('.', '')) : []);
const portalNames = new Set(WING.levels.flatMap(level => level.walls).map(name => name.replace('.', '')));
const portalWalls = [], roomMeshes = [], materials = new Set(), roomBatches = new Map();
let showcase = null, wingRequest = null, wingRetryAt = 0;
gltf.scene.updateMatrixWorld(true);
gltf.scene.traverse(mesh => {
  if (!mesh.isMesh) return;
  // room-circle.glb already placed all real food stalls/tables/chairs into the giant circle
  let portal = false;
  for (let node = mesh; node; node = node.parent) {
    const name = node.name.replace('.', '');
    if (/^(XmasWall|XSwag|XWreath|XOrn)/.test(name)||/^Wall(004|005|008|009|013|014|034|035)$/.test(name))return;
    if (bookWallNames.has(name) || (MALL && atelier.replaced(name))) return;
    if (portalNames.has(name)) portal = true;
  }
  const { material, geometry, matrixWorld } = mesh;
  // The original tile strips crossed just 0.2 mm apart. Give the upper
  // inlays a stable order even in the depth-only occlusion pass.
  if(/^(Walkway|WalkC|WalkD|CafeFloor)$/.test(mesh.name)){
    const pos=geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const h=pos.getY(i);
      const top=mesh.name==='CafeFloor'?.012:h>.0021?.008:.004;
      pos.setY(i,h>.001?top:-.003);
    }
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
  }
  const key = portal + ':' + material.id + ':' + geometry.id;
  if (!roomBatches.has(key)) roomBatches.set(key, { material, geometry, portal, transforms: [] });
  roomBatches.get(key).transforms.push(matrixWorld);
});
const singleBatches = new Map();
function addRoomMesh(mesh, portal) {
  if (portal) portalWalls.push(mesh);
  mesh.receiveShadow = !mesh.material.transparent;
  roomMeshes.push(mesh);
  materials.add(mesh.material);
  scene.add(mesh);
}
for (const { material, geometry, portal, transforms } of roomBatches.values()) {
  // Preserve existing linked meshes without copying their vertex buffers.
  if (transforms.length > 1 && !material.transparent && transforms.every(matrix => matrix.determinant() > 0)) {
    const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    addRoomMesh(mesh, portal);
    continue;
  }
  const attributes = ['position', 'normal', 'uv'].filter(name => geometry.hasAttribute(name));
  const key = [portal, material.id, !!geometry.index, attributes.join(',')].join(':');
  if (!singleBatches.has(key)) singleBatches.set(key, { material, portal, geometries: [] });
  for (const matrix of transforms) {
    const copy = geometry.clone();
    for (const name of Object.keys(copy.attributes)) if (!attributes.includes(name)) copy.deleteAttribute(name);
    copy.applyMatrix4(matrix);
    singleBatches.get(key).geometries.push(copy);
  }
}
for (const { material, portal, geometries } of singleBatches.values()) {
  if (geometries.length === 1) addRoomMesh(new THREE.Mesh(geometries[0], material), portal);
  else {
    const merged = mergeGeometries(geometries);
    if (merged) addRoomMesh(new THREE.Mesh(merged, material), portal);
    else for (const geometry of geometries) addRoomMesh(new THREE.Mesh(geometry, material), portal);
  }
}
roomBatches.clear();
singleBatches.clear();
for (const m of materials) {
  if (m.name.startsWith('american_walnut')) m.color.setRGB(1, .90, .79);
  if (m.name === 'japanese_cedar_planks') { m.emissive = new THREE.Color(0x584130); m.emissiveIntensity = 1; if (m.map) m.emissiveMap = m.map; }
  if (m.name === 'rib_cream') { m.emissive = new THREE.Color(0x44382b); }
  if (m.name === 'ceiling_white') { m.emissive = new THREE.Color(0x57554f); }
  if (m.name === 'sign_board') { m.color.setRGB(.055, .049, .042); m.roughness = .72; }
  if (m.name === 'sign_text') { m.emissive.set(0xffe7bb); m.emissiveIntensity = .72; }
  if (m.name === 'ab_orange') m.color.setRGB(.47, .066, .058);
  if (m.name === 'down_glow') m.emissiveIntensity = 6;
  if (['marble_01', 'floor_tiles_08'].includes(m.name)) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }   // walkway/café floor sit on the main floor: no z-fighting
  if (m.name === 'leaf_ceiling') { m.emissive = new THREE.Color(0x6a665e); if (m.map) m.emissiveMap = m.map; }   // pale, softly lit leaf print
  if (m.name === 'void_black') m.color.setRGB(0.09, 0.05, 0.028);   // dark cedar behind the slats: black gaps shimmered while walking
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; }
  if (/^potted_plant.*(leaves|_04$)/.test(m.name)) { m.normalMap = null; m.roughnessMap = null; m.map = null; m.roughness = 0.85; m.color.setRGB(0.10, 0.20, 0.07); }   // veined leaf textures + normals sparkled while walking
  if (m.name === 'acrylic') { m.transparent = true; m.opacity = 0.16; m.depthWrite = false; }
  if (m.name === 'sign_text' || m.name === 'sign_ink') {   // glyph meshes alias once letters are a few pixels tall: blend into the board colour by pixel footprint
    const board = [...materials].find(mat => mat.name === (m.name === 'sign_text' ? 'sign_board' : 'sign_white'))?.color.clone() ?? new THREE.Color(0.5, 0.5, 0.5);
    lit(m, function signFade(sh) {
      sh.uniforms.uBoard = { value: board };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uBoard;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
 float sFade = 0.92 * smoothstep(0.0025, 0.009, length(fwidth(vWP)));
 diffuseColor.rgb = mix(diffuseColor.rgb, uBoard, sFade);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 totalEmissiveRadiance *= 1.0 - sFade;`);
    });
  } else lit(m);
  finishSurface(m);

}

// Load the Blender fit-out outside the entrance critical path.
const arcade53=bazaar(scene,async id=>counter60(await loadCourtProducts(id),id,'island'),CIRCLE.islands);
const tickets51=tickets(scene,async id=>counter60(await loadCourtProducts(id),id,'tickets'),galleryShops);
const collectibles=collectors(scene,roomLoader);
const skyBooks=library(scene),arcade=arcadeBooks(scene);
const stacks=rollingStacks({scene,stock:async id=>(await getBooks55(id,72)).slice(72,84),makeCase:(id,rack,x,y,turn)=>galleryBookcase({...rack,x,y,turn,shop:annexes.find(a=>a.id===id),plan:bookPlan,geo:box,loader:texLoader,decorate:(mat,patch)=>lit(mat,patch,true)})});
const gallery=createGallery({scan:districtScan,loader:roomLoader,scene,shops:galleryShops,finish:finishSurface});
const mist55=new THREE.Fog(0xe8e0d2,45,TOUCH?125:155);
scene.background = new THREE.Color(0xeae3d7); // warm daylight atrium skylight — no black void above circular food ring
const night55 = scene.background.clone();
// Clean bright interior skylight ceiling above the giant circular food ring (0 extra textures, 1 draw call!)
{
  const [cx, cy] = CIRCLE.center;
  const skyRoof = new THREE.Mesh(
    new THREE.RingGeometry(53.0, CIRCLE.rOuter + 1.2, 72),
    new THREE.MeshBasicMaterial({ color: 0xf1ece2, side: THREE.DoubleSide })
  );
  skyRoof.rotation.x = Math.PI / 2;
  skyRoof.position.set(cx, 5.22, -cy);
  scene.add(skyRoof);
  // Subtle warm ceiling light cove ring running all 360 degrees above the food stalls
  const cove = new THREE.Mesh(
    new THREE.RingGeometry(CIRCLE.rStall - 3.0, CIRCLE.rStall - 2.3, 72),
    new THREE.MeshBasicMaterial({ color: 0xfff3da, side: THREE.DoubleSide })
  );
  cove.rotation.x = Math.PI / 2;
  cove.position.set(cx, 5.18, -cy);
  scene.add(cove);
  // Inner architectural trim band marking the circular food promenade ring on the floor
  const floorBand = new THREE.Mesh(
    new THREE.RingGeometry(54.2, 54.8, 72),
    new THREE.MeshBasicMaterial({ color: 0xc9a87a, side: THREE.DoubleSide })
  );
  floorBand.rotation.x = -Math.PI / 2;
  floorBand.position.set(cx, 0.008, -cy);
  scene.add(floorBand);
  // Bright soft hemisphere fill so the entire circular food promenade matches the warm bookstore lighting
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x8a755d, 0.72));
}
const sets55={};
async function getBooks55(id,start=0){
  const [base,batch]=await Promise.all([coreBooks55(id),
    bookJSON('./refill61/'+id+'-'+start+'.json').catch(err=>{console.warn('Additional books unavailable',err);return []})]);
  return refill61(base,start,batch,norm);
}
async function coreBooks55(id){
  return sets55[id]??=Promise.all([bookJSON('./supplement-'+id+'.json'),bookJSON('./store-covers/'+id+'.json')])
    .then(([rows,prints])=>assignBooks(id,rows,prints,norm)).catch(e=>{delete sets55[id];throw e})
}
const westRooms=readingRooms(scene,async({id,level,plan})=>{
  const cases=await getBooks55(id,level===3?52:56);
  return plan.map(([x,y,turn],i)=>{
    const number=(level===3?52:56)+i;
    const mesh=galleryBookcase({...cases[number],x,y,turn,plan:bookPlan,geo:box,
      loader:texLoader,shop:{id},decorate:(mat,print)=>lit(mat,print,true)});
    mesh.userData.checkout=id==='ab'?'annexab':'books';
    return mesh
  })
});
const avenue=createAvenue({scene,loader:roomLoader,layouts:layouts55,stock:MALL,lit,finish:finishSurface,scan:districtScan,quality:()=>Q,
  async makeCase(u){
    const cases=await getBooks55(u.book,28+u.number*2);
    return [[-5.25,20.46,0],[5.25,20.46,0],[0,10.22,0],[0,10.78,2]].map(([x,y,turn],i)=>{
      const number=28+u.number*2+i;
      const mesh=galleryBookcase({...cases[number],x,y,turn,plan:bookPlan,geo:box,
        loader:texLoader,shop:{id:u.book},decorate:(mat,print)=>lit(mat,print,true)});
      mesh.userData.checkout=u.id;return mesh
    })
  }});
let travel=0;
async function travelTo(n,shopIndex=-1){
  if(sit||ladder||held){flash('กรุณาลุก ลงบันได หรือคืนของก่อน');return;}
  const ticket=++travel;
  if(n){
    flash('กำลังเปิดโถงกลาง…');
    try{await gallery.load();await gallery.interior(n)}catch{flash('โหลดโถงไม่สำเร็จ ลองใหม่ได้จากรายชื่อร้าน');return;}
    if(ticket!==travel)return;
  }
  district.clear();endGuide();vel.set(0,0,0);lvl=0;
  fl=n?Math.max(0,3-n):0;
  curFZ=floorZ=n?(n-3)*5.6:0;
  gallery.level=n||1;
  const side=shopIndex<4?1:-1;
  camera.position.copy(n?(shopIndex<0?B(-102,-3,floorZ+curEye):B(-101.5+11*(shopIndex%4),-3+side*9,floorZ+curEye)):B(...LAY.spawn).setY(curEye));
  face(!n?Math.PI/2:shopIndex<0?0:side*Math.PI/2,shopIndex<0&&n===1?.23:0);
  if(!district.active&&camera.position.x< -33)gallery.load().catch(console.warn);
  gallery.update(district.active?0:camera.position.x,-camera.position.z,fl);
  if(district.active)district.update(camera,clock.elapsedTime,Q.aniso);
  flash(n?'ชั้น '+n+' · '+gallery.floors[n-1]:'โซนร้านหนังสือ');showCtx();
}
function directoryGroup59(parent,label){
  const g=document.createElement('details'),h=document.createElement('summary');
  h.textContent=label;g.append(h);parent.append(g);g.name='area59';
  return g;
}
function galleryMenu(dialog,root){
  const central=directoryGroup59(root,'centralwOrld · ค้นหาร้าน B2–L8');
  const list=directoryGroup59(root,'โถงกลาง 7 ชั้นและกล่องสุ่ม');
  const boulevard=document.createElement('details'),header=document.createElement('summary'),buttons=document.createElement('div');
  header.textContent='3F · ถนนหนังสือ 500 ม. / ร้านแบรนด์';buttons.className='volume-list';
  boulevard.append(header,buttons);root.append(boulevard);boulevard.name='area59';
  for(const u of avenue.shops){
    if(u.book&&u.number!==0)continue;
    const b=document.createElement('button');b.textContent=u.name+'  ·  '+(u.x-60)+' ม.';
    b.onclick=async()=>{
      if(sit||held||ladder)return;
      dialog.close();await travelTo(0);const t=travel;
      await avenue.shell();if(t!==travel||!avenue.ready)return;
      camera.position.set(u.x,curEye,3-u.side*2.5);face(u.side*Math.PI/2);showCtx();
    };buttons.append(b)
  }
  const panel=document.createElement('section');central.append(panel);
  if(!held&&!sit&&!ladder)district.directory(panel,dialog);else panel.textContent='กรุณาลุก ลงบันได หรือคืนของที่ถือก่อนเดินทาง';
  const library=document.createElement('details'),heading2=document.createElement('summary'),all=document.createElement('div');
  heading2.textContent='อ่านเต็มเล่ม · วรรณกรรม 32 เรื่อง';all.className='volume-list';
  for(const [id,title] of Object.entries(titles)){
    const button=document.createElement('button');button.textContent=title;button.onclick=()=>{dialog.close();openFull(id)};all.append(button)
  }
  library.append(heading2,all);root.append(library);library.name='area59';
  const heading=document.createElement('h3');
  heading.textContent='โถงกลาง · แบบจำลอง 7 ชั้น · ผังโดยประมาณ';
  list.append(heading);
  for(let n=1;n<=7;n++){
    const b=document.createElement('button');
    b.type='button';b.textContent=n+'F · '+gallery.floors[n-1];
    b.onclick=()=>{dialog.close();travelTo(n)};
    list.append(b);
  }
  const toy=document.createElement('button');
  toy.textContent='2F · กล่องสุ่ม POP MART · 6 ซีรีส์';
  toy.onclick=async()=>{
    dialog.close();
    if(sit||held||ladder){flash('กรุณาลุกหรือคืนของก่อน');return;}
    await travelTo(0);
    fl=1;curFZ=floorZ=FLOORS[1].z;
    camera.position.copy(B(-4,-10.15,floorZ+curEye));
    face(-Math.PI/2,-.25);showCtx();
  };
  list.append(toy);
  if(district.active||gallery.active(camera.position.x)){
    const back=document.createElement('button');
    back.textContent='กลับโซนเดิม · หนังสือ / กล่องสุ่ม';
    back.onclick=()=>{dialog.close();travelTo(0)};list.append(back);
  }
}
if($('avenue55-entry'))$('avenue55-entry').onclick=async()=>{
  if(sit||ladder||held)return;
  $('start').dispatchEvent(new MouseEvent('click',{bubbles:true}));
  await travelTo(0);const t=travel;
  camera.position.set(57,curEye,3);face(0,.04);showCtx();
  await avenue.shell();if(t===travel&&!avenue.ready)flash('กำลังเชื่อมต่อโถงใหม่อีกครั้ง')
};
if($('promenade-entry'))$('promenade-entry').onclick=()=>{
  $('start').dispatchEvent(new MouseEvent('click',{bubbles:true}));
  if(sit||ladder||held)return;
  travelTo(0);
  camera.position.set(-6,curEye,2.45);face(-.19,.045);showCtx();
};
if($('gallery-entry'))$('gallery-entry').onclick=async()=>{
  $('start').dispatchEvent(new MouseEvent('click',{bubbles:true}));
  if(sit||ladder||held)return;
  const ticket=++travel;
  try{
    const [ok]=await Promise.all([loadWing(),gallery.load()]);
    if(ticket!==travel)return;
    if(ok===false)throw Error();
    district.clear();endGuide();vel.set(0,0,0);lvl=0;
    fl=1;curFZ=floorZ=FLOORS[1].z;gallery.level=2;
    camera.position.set(-32,-4,3);face(Math.PI);
    flash('เดินตรงข้ามโถงไปลิฟต์ C แล้วเลือกชั้น 6');
  }catch{flash('โหลดทางเชื่อมไม่สำเร็จ ลองอีกครั้งจากรายชื่อร้าน')}
};

async function districtShelves(units){
  const result=[];
  for(const u of units){
    const shop=annexes.find(a=>a.id===u.style);
    const cases=await getBooks55(u.style,60);
    const checkout=u.style==='ab'?'annexab':'books';
    const classics=lendingShelf(u,Object.fromEntries(Object.entries(shelfTitles).filter((_,i)=>i%2===(u.style==='ab'?1:0))));
    for(const m of classics){
      m.userData.checkout=checkout;
      if(u.style==='ab'){
        const it=m.userData.slots[0].it;
        it.arcadeShop='annexab';it.lookup=true;it.z='ab_gallery';
      }
    }
    result.push(...classics);
    u.halls=[];
    for(let i=0;i<12;i++){
      const [x,y]=u.racks[Math.floor(i/2)];
      const m=galleryBookcase({...cases[60+i],x,y:y+(i%2?.28:-.28),turn:i%2?2:0,plan:bookPlan,geo:box,loader:texLoader,shop,
        decorate:(mat,patch)=>lit(mat,patch,true)});
      m.userData.cx=x;m.userData.cy=y;m.userData.checkout=checkout;u.halls.push(m);
      result.push(m);
    }
  }
  return result;
}
function districtScan(mat){
  const wood=/oak/i.test(mat.name),asset=wood?'american_walnut_veneer':'marble_01';
  const mode=gfxName;
  if(mat.userData.mode===mode)return;
  mat.userData.mode=mode;
  const maps=mode==='veryLow'?[]:[galleryMap(asset+(mode==='ultra'?'_4k':''),'Diffuse')];
  if(['high','veryHigh','ultra'].includes(mode))maps.push(galleryMap(asset,'nor_gl'),galleryMap(asset,'Rough'));
  Promise.all(maps).then(textures=>{
    if(mat.userData.mode!==mode)return;
    for(const tx of textures)tx.anisotropy=Q.aniso;
    [mat.map=null,mat.normalMap=null,mat.roughnessMap=null]=textures;
    mat.normalScale.setScalar(wood?.7:.43);
    mat.color.copy(mat.userData.baseColor);
    if(mat.map)mat.color.setRGB(...(wood?(mat.name.includes('Caramel')?[1.65,1.4,1.16]:[1.1,.83,.64]):[1.06,1.02,.96]));
    mat.needsUpdate=true;
  }).catch(()=>{mat.userData.mode=null;mat.userData.retry=performance.now()+60000});
}
const district=createDistrict({
  async prepareDishes(names){
    const ids=new Set(names.map(name=>vendor60[brand60(name)]).filter(Boolean));
    await Promise.allSettled([...ids].map(async id=>districtDishes.set(id,counter60(await loadCourtProducts(id),id,'district'))));
  },scan:districtScan,scene,loader:roomLoader,finish:finishSurface,prepareBooks:districtShelves,disposeFoodMesh,
  sample(name,index){
    const id=vendor60[brand60(name)];
    const item=districtDishes.get(id)?.[index];
    return item?foodMesh('court',item.key):null;
  },
  locate(x,y,h,a){
    ++travel;endGuide();vel.set(0,0,0);lvl=0;fl=0;floorZ=curFZ=h;
    camera.position.copy(B(x,y,h+curEye));face(a,-.06);showCtx();
  },flash,transact:districtShop,menu:districtMenu});
function districtMenu(allowed,origin,unit){
  const dialog=$('directory'),rows=$('directory-rows');
  rows.replaceChildren();showStoreDialog(dialog);
  district.directory(rows,dialog,allowed,origin,unit);
}
if($('district-entry'))$('district-entry').onclick=()=>{
  $('start').dispatchEvent(new MouseEvent('click',{bubbles:true}));
  if(!held&&!sit&&!ladder)district.visit('L6');
};
function openFull(id){
  readerOpen=true;controls.isLocked && controls.unlock();resetTouch();$('reader').style.display='grid';
  readComplete(id,$('gb'),$('rtitle'));
}
const districtDishes=new Map();
function photoProducts(brand){
 return (MALL&&plan60.retail.district[brand]||[]).map(i=>{
   const [name,price,image,source]=MALL.items[i];
   return {key:'p'+i,name,price,image,source,atlas:i}
 })
}
function districtShop([name],id,u){
  if(u?.style){
    const a=annexes.find(a=>a.id===u.style);
    if(u.halls?.length)openAnnex({id:a.id,title:a.title,bay:true,halls:u.halls});else flash('กำลังจัดชั้นหนังสือ');return;
  }
  if(name.toUpperCase()==='POP MART'){
    const d=$('court-shop'),rows=$('court-shop-items');rows.replaceChildren();
    $('court-shop-title').textContent=name;$('court-shop-balance').textContent='เลือกรุ่นหรือสุ่ม · เงินจำลอง';
    for(const [key,title] of Object.entries(atelier.collections)){
      const b=document.createElement('button'),img=new Image();img.src=atelier.cover(Number(key.slice(7))*8);img.width=94;img.alt=title;
      b.append(img,title);b.onclick=()=>{d.close();const idx=MALL.zones[key][0];showProd({o:{idx},it:MALL.items[idx]})};rows.append(b)
    }
    showStoreDialog(d);return;
  }
  const brand=brand60(name),vendor=vendor60[brand];
  if(vendor)return openCourtShop({id:vendor,name,district:true,remote:!u});
  const products=photoProducts(brand);
  if(products.length)return openCourtShop({name,district:true,products,remote:!u});
  openCourtShop({name,district:true,products:[],remote:!u});
}
const atriumParts = [],atriumScans=new Set();
async function installAtrium() {
  attachFit((await roomLoader.loadAsync('./atelier/atrium53.glb')).scene);
}
function attachFit(fit){
  fit.traverse(o=>{
    if(!o.isMesh) return;
    const level=Number(o.name[1]);
    o.userData.level=level;
    o.visible=level===fl;
    o.receiveShadow=true;
    lit(o.material,fit===promenade.scene?arcadeLighting:null);
    if(o.material.name==='Gallery glazing'){o.material.transparent=true;o.material.opacity=.22;o.material.depthWrite=false}
    finishSurface(o.material);
    if(/oak|limestone/i.test(o.material.name)&&!o.material.map){
      projectScan(o);o.material.userData.baseColor=o.material.color.clone();atriumScans.add(o.material);
    }
    atriumParts.push(o);
  });
  scene.add(fit);
}
const nearShowcase = (x, y) => showcase && Math.abs(floorZ) < 0.4 && x > west && x < east && y > south && y < north;
const displayLights = [];
const liftCabin = [];
function attachWing(model) {
  showcase = model;
  const specialMaterials = new Map();
  const oldAnnex = [];
  showcase.traverse(o => {
    if (!o.isMesh) return;
    if (o.name.startsWith('Annex')) { oldAnnex.push(o); return; }
    if (o.name.startsWith('Court')) { oldAnnex.push(o);return; }
    const lighting = o.name.startsWith('Court') ? courtLights : wingLights;
    if (lighting !== wingLights) {
      const key = lighting.id + o.material.uuid;
      if (!specialMaterials.has(key)) {
        const mat = o.material.clone();
        delete mat.userData.lit;
        specialMaterials.set(key, mat);
      }
      o.material = specialMaterials.get(key);
    }
    lit(o.material, undefined, false, lighting);
    if (o.material.map) o.material.map.anisotropy = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());
    if (o.material.name === 'Court glass') {
      o.material.transparent = true;
      o.material.opacity = 0.24;
      o.material.transmission = 0;
      o.material.depthWrite = false;
      o.layers.set(1);
    }
    finishSurface(o.material);
    o.castShadow = !o.material.transparent;
    o.receiveShadow = true;
  });
  for (const part of oldAnnex) part.removeFromParent();
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 560; signCanvas.height = 100;
  const g = signCanvas.getContext('2d');
  g.fillStyle = '#173e35'; g.fillRect(0, 0, 560, 100);
  g.strokeStyle = '#c9aa71'; g.lineWidth = 3; g.strokeRect(6, 6, 548, 88);
  g.fillStyle = '#fff3d4'; g.font = '600 49px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('ร้านผู้เล่น', 280, 52);
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 0.56), new THREE.MeshBasicMaterial({ map: signTexture }));
  sign.position.copy(B(-35.87, -3, 3.85));
  sign.rotation.y = Math.PI / 2;
  sign.layers.set(1);
  showcase.add(sign);
  for (const baySign of baySigns) showcase.add(baySign.mesh);
  showcase.add(...displayCards);
  paintShowcase(latestShowcaseRows);
  scene.add(showcase);
  for (const level of WING.levels) {
    LAY.halls.push({ name: 'west-wing', th: level.name, fz: level.z, x0: west, x1: east, y0: south, y1: north });
    LAY.halls.push({ name: 'round-court', th: 'โถง 7 ชั้น', fz: level.z });
  }
  for (const wall of portalWalls) wall.removeFromParent();
  addWingCollisions();
  bakeContacts(FLOORS,COURT,courtShops);
  WING.bays.forEach(({ x, y, face }, index) => {
    if (TOUCH && index % 2 !== 0) return;
    const light = new THREE.SpotLight(0xffefda, 49, 7, 0.61, 0.45);
    light.position.copy(B(x, y + face * 1.75, 3.96));
    light.target.position.copy(B(x, y, 0.82));
    light.shadow.mapSize.set(512, 512);
    light.shadow.camera.near = 0.3;
    light.shadow.camera.far = 6;
    light.shadow.normalBias = 0.018;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    light.userData.shadowOn = index % 2 === 0;
    light.castShadow = gfxShadows(gfxName) && light.userData.shadowOn;
    light.visible = false;
    scene.add(light, light.target);
    displayLights.push(light);
  });
}
function loadWing() {
  if (showcase) return Promise.resolve(true);
  if (wingRequest) return wingRequest;
  const loader = new GLTFLoader().register(parser => {
    parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
    installGltfRamCap(parser);
    return { name: 'WingImageDecoder' };
  });
  return wingRequest = loader.loadAsync('./' + WING.model).then(({ scene: model }) => {
    attachWing(model);
    return true;
  }, err => {
    wingRetryAt = performance.now() + 10_000;
    console.error('Could not load west wing', err);
    return false;
  }).finally(() => { wingRequest = null; });
}
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.enabled = gfxShadows(gfxName);
console.log('room draw calls', roomMeshes.length);

// ---------- walking + collisions ----------
const controls = new PointerLockControls(camera, document.body);
const FLOORS = LAY.floors || [{ z: 0, name: '3' }], BD = LAY.bounds, RAD = 0.25;
FLOORS[0].solids = LAY.solids.concat(LAY.outside); FLOORS[0].bounds = BD;
if (extension) for (const a of annexes) {
  const [lo, hi] = a.door;
  const x = a.oldX;
  const solids = FLOORS[0].solids;
  const wall = solids.findIndex(([x0,y0,x1,y1]) => Math.abs((x0 + x1) / 2 - x) < .001 && x1-x0 < .35 && y0 === 0 && y1 === 40);
  if (wall >= 0) solids.splice(wall, 1, [x-.15, 0, x+.15, lo+.04], [x-.15, hi-.04, x+.15, 40]);
  solids.push(...(a.id==='ab'?[[60,0,73.5,.19],[82.5,0,96,.19]]:[[a.x0,a.y0,a.x1,a.y0+.19]]), [a.x0, a.y1-.19, a.x1, a.y1],
    [a.roomX-.12, a.y0, a.roomX+.12, a.y1]);
  for (const {x,y,turn} of a.stands) {
    const span = bookPlan.shelfWidth/2 + .04;
    const w = turn % 2 ? .31 : span, d = turn % 2 ? span : .31;
    solids.push([x-w,y-d,x+w,y+d]);
  }
  for (const {x,y,turn} of a.stands.slice(0,8)) for (const sign of [-1,1]) {
    const cx = x+(turn%2 ? 0 : sign*4.36), cy = y+(turn%2 ? sign*4.36 : 0);
    solids.push([cx-.33,cy-.33,cx+.33,cy+.33]);
  }
  if (a.y1>40) solids.push([x-.12,40,x+.12,a.y1]);
}
let fl = 0;   // index into FLOORS
function addWingCollisions() { FLOORS.forEach((floor, index) => {
  floor.solids = floor.solids.filter(([a, b, c, d]) => !(a < -36 && c > -36 && b === entrySouth && d === entryNorth));
  floor.solids.push(
    [west, south, east, south + 0.20], [west, north - 0.20, east, north],
    [west, south, west + 0.22, linkY0], [west, linkY1, west + 0.22, north],
    [-36.15, south, east, entrySouth], [-36.15, entryNorth, east, north]
  );
  for (const y of [-5.25, -0.6]) floor.solids.push([-54.2, y - 0.29, -52.6, y + 0.29]);
  for (const x of [-51.7, -40.3]) for (const y of [-6.3, 0.3])
    floor.solids.push([x - 0.13, y - 0.13, x + 0.13, y + 0.13]);
  const [lx, ly] = COURT.lift;
  floor.solids.push([lx - 1.05, ly - 1.01, lx + 1.05, ly + 1.01]);
  if (index) for (const y of [courtY - 11.3, courtY + 11.3]) {
    floor.solids.push([courtX - 0.73, y - 0.36, courtX + 0.73, y + 0.36],
      [courtX + 1.22, y - 0.23, courtX + 1.68, y + 0.23]);
  }
  if (index === 0) {
    for (const { x, y, face } of WING.bays) {
      const back = y - face * 0.95;
      floor.solids.push([x - 2.76, back - 0.08, x + 2.76, back + 0.08]);
      for (const dx of [-1.65, 0, 1.65]) floor.solids.push([x + dx - 0.75, y - 0.47, x + dx + 0.75, y + 0.47]);
    }
  } else for (const y of [-8.6, 2.7]) for (const x of [-50.3, -43.7])
    floor.solids.push([x - 2.33, y - 0.73, x + 2.33, y + 0.73]);
}); }
const [CIRCLE_CX, CIRCLE_CY] = CIRCLE.center;
const blockedOn = (k, x, y) => {
  // Exact giant circular outer perimeter wall around original bookstore
  if (Math.hypot(x - CIRCLE_CX, y - CIRCLE_CY) > CIRCLE.rWalk) return true;
  // Exact oriented-box solids for moved real food stalls & dining tables
  for (const s of CIRCLE.solids) {
    const dx = x - s.cx, dy = y - s.cy;
    if (Math.abs(dx) > 4.5 || Math.abs(dy) > 4.5) continue;
    const cs = Math.cos(-s.ang), sn = Math.sin(-s.ang);
    const lx = dx * cs - dy * sn, ly = dx * sn + dy * cs;
    if (Math.abs(lx) < s.w * 0.5 + RAD && Math.abs(ly) < s.d * 0.5 + RAD) return true;
  }
  // Exact original bookstore walls, shelves & tables
  return FLOORS[0].solids.some(([a, b, c, d]) => x > a - RAD && x < c + RAD && y > b - RAD && y < d + RAD);
};
const blocked = (x, y) => blockedOn(fl, x, y);
const floorAt = z => FLOORS.findIndex(f => Math.abs(f.z - z) < 0.4);
const keys = {};
const clearKeys = () => { for (const k in keys) keys[k] = false; };
addEventListener('keydown', e => {
  if (window.__uiBusy || readerOpen || storeDialogOpen() || $('start').style.display !== 'none') return;
  if (e.repeat) { if (e.code === 'Space') return; keys[e.code] = true; return; }
  if (payC) { if (e.code === 'KeyC' || e.code === 'Enter') { if ($('pay').querySelector('[data-g=paynow]')) payNow(); else if (!$('pay').querySelector('.done[hidden]')) closePay(); } else if (['KeyE', 'Escape'].includes(e.code)) closePay(); return; }
  if (gacha.open) { if (e.code === 'KeyB') openNextBox(gacha.zone) || openNextBox(); else if (['KeyE', 'KeyC', 'Escape'].includes(e.code)) closeGacha(); return; }
  if (e.code === 'Escape') {
    clearKeys();
    if ($('marks').style.display === 'block') { $('marks').style.display = 'none'; return; }
    if ($('bbcol').style.display === 'block') { $('bbcol').style.display = 'none'; return; }
    if (menuOpen) { closeMenu(); return; }
    if ($('map').style.display === 'block') { $('map').style.display = 'none'; return; }
    if ($('search').style.display === 'block') { closeSearch(); return; }
    if (prodSel) { closeProd(); return; }
    if (held) { putBack(); return; }
    if (mouseMode) leaveStore();
    return;
  }
  keys[e.code] = true;
  if (e.code === 'Space') jump();
  if (e.code === 'KeyC') doCtx();
  if (e.code === 'KeyX') duck();
  if (e.code === 'Tab') { e.preventDefault(); toggleMouse(); }
  if (e.code === 'KeyN') music.toggle();
  if (menuOpen && /^Digit\d$/.test(e.code)) order((+e.code.slice(5) + 9) % 10);   // 1-9, then 0 for the 10th dish
  if (e.code === 'KeyK') { if (held && !held.carry) toggleMark(); else toggleMarks(); }
  if (e.code === 'KeyQ' && held) carry(!held.carry);
  if (e.code === 'KeyM') $('map').style.display = $('map').style.display === 'block' ? 'none' : 'block';
  if (e.code === 'KeyI') toggleCollection();
  if (e.code === 'KeyH' && courtMeal) toggleCourtMeal(courtMeal.key).catch(showCourtError);
  else if (e.code === 'KeyH' && (showing || carrying)) { carrying = null; setShowing(null); flash('เก็บของเข้ากระเป๋าแล้ว'); }
  if (e.code === 'KeyP') { if (prodSel) buyProd(!!prodSel.mystery); else if (held && !held.carry) buyBook(); }
  if (prodSel && e.code === 'KeyB') { if (prodSel.zone) buyProd(); else window.open(safeURL(prodSel.it[3]), '_blank', 'noopener'); }
  if (prodSel && e.code === 'KeyE') closeProd();
  if (!held) return;
  if (e.code === 'KeyE') putBack();
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') showImage(held.img + (e.code === 'ArrowRight' ? 1 : -1));
  if (e.code === 'KeyR') openReader();
  if (e.code === 'KeyB') openBuy();
  if (e.code==='BracketLeft'||e.code==='BracketRight')browseShelf55(e.code==='BracketLeft'?-1:1);
});
addEventListener('keyup', e => { keys[e.code] = false; });
// full screen: button on the start screen, F key, or the corner button; pointer lock follows so you can walk straight away
// full screen and pointer lock are both requested inside the same click/key gesture (a later .then() loses the gesture);
// Esc leaves both in Chrome, so resuming from the start screen goes back to full screen if the visitor chose it
let wantFull = false, fsSwitchT = 0;
function enterWithMouse() {
  setMouse(true);
  $('start').style.display = 'none';
}
document.addEventListener('pointerlockerror', () => {
  if (!TOUCH && !readerOpen && $('start').style.display !== 'none') enterWithMouse();
});
function lockForEntry() {
  try {
    if (!document.body.requestPointerLock) return enterWithMouse();
    document.body.requestPointerLock()?.catch(enterWithMouse);
  } catch {
    enterWithMouse();
  }
}
// requestFullscreen uses up the click's activation, so pointer lock is requested first, in the same click
const enterFull = lockAfter => {
  if (!document.fullscreenEnabled) { if (lockAfter) lockForEntry(); return; }
  wantFull = true; fsSwitchT = performance.now();
  if (lockAfter && !readerOpen) lockForEntry();
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => navigator.keyboard?.lock?.(['Escape']).catch(() => {}))
    .catch(err => status('เข้าเต็มจอไม่ได้: ' + err.message + ' — ลองกด F11'));
};
const toggleFull = lock => { if (document.fullscreenElement) { wantFull = false; document.exitFullscreen(); } else enterFull(lock); };
$('full').addEventListener('click', e => { e.stopPropagation(); toggleFull(false); });
$('fullbtn').addEventListener('click', e => { e.stopPropagation(); toggleFull(false); });
addEventListener('keydown', e => {
  if (window.__uiBusy || readerOpen || storeDialogOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFull(false);
});
document.addEventListener('fullscreenchange', () => { fsSwitchT = performance.now(); $('fullbtn').textContent = document.fullscreenElement ? '⤡ ออกจากเต็มจอ' : '⛶ เต็มจอ'; });
$('start').addEventListener('click', e => {
  if (e.target !== $('start') || e.isTrusted) return;
  document.body.classList.add('entered59');
  $('skyEntry57').innerHTML='เดินต่อจากจุดเดิม <span aria-hidden="true">→</span>';
  if (TOUCH) startTouch();
  else if (wantFull && !document.fullscreenElement) enterFull(true);
  else lockForEntry();
  music.start();
});
controls.addEventListener('lock', () => { $('start').style.display = 'none'; setMouse(false); });
// mouse mode (Tab / 🖱): the cursor is free, click things where it points, drag to look; WASD still walks
let mouseMode = false, mNdc = { x: 0, y: 0 }, mDrag = null;
function setMouse(on) { mouseMode = on; document.body.classList.toggle('mouse', on); $('mousebtn').textContent = on ? '🚶 กลับโหมดเดิน (Tab)' : '🖱 ใช้เมาส์ (Tab)'; }
function safeLock() {
  try {
    const p = renderer.domElement.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => { if ($('start').style.display === 'none') enterWithMouse(); });
    else if (!renderer.domElement.requestPointerLock) enterWithMouse();
  } catch { if ($('start').style.display === 'none') enterWithMouse(); }
}
function toggleMouse() {
  if (touchOn || readerOpen) return;
  if (mouseMode) { safeLock(); return; }
  setMouse(true); $('start').style.display = 'none'; if (controls.isLocked) controls.unlock(); flash('โหมดเมาส์: คลิกของได้เลย · ลากเมาส์เพื่อหันมอง · Tab กลับโหมดเดิน');
}
function leaveStore() {
  clearKeys();
  $('map').style.display = 'none'; $('marks').style.display = 'none'; $('bbcol').style.display = 'none';
  if (menuOpen) closeMenu();
  if ($('search').style.display === 'block') closeSearch();
  try { localStorage.setItem('bwUserLeft', '1'); localStorage.removeItem('bwPose'); localStorage.removeItem('bwAlive'); localStorage.removeItem('gfxRun'); localStorage.removeItem('bwCrashN'); } catch {}
  setMouse(false); if (held) putBack(); if (controls.isLocked) controls.unlock();
  if (document.fullscreenElement) { wantFull = false; document.exitFullscreen(); }
  $('start').style.display = 'grid'; status('คลิกเพื่อเดินต่อ');
  try { bwJournal('left'); } catch {}
}
$('mousebtn').addEventListener('click', e => { e.stopPropagation(); toggleMouse(); });
$('exitbtn').addEventListener('click', e => { e.stopPropagation(); leaveStore(); });
renderer.domElement.addEventListener('mousedown', e => { if (!window.__uiBusy && mouseMode && e.button === 0) mDrag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; });
addEventListener('mousemove', e => {
  mNdc = { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 };
  if (window.__uiBusy || !mouseMode || !mDrag) return;
  const dx = e.clientX - mDrag.x, dy = e.clientY - mDrag.y; mDrag.x = e.clientX; mDrag.y = e.clientY;
  if (held && !held.carry) { if (held.dir > 0) { held.ry += dx * 0.01; held.rx += dy * 0.01; } return; }
  eul.setFromQuaternion(camera.quaternion); eul.y -= dx * 0.004; eul.x = Math.max(-1.45, Math.min(1.45, eul.x - dy * 0.004)); camera.quaternion.setFromEuler(eul); camQ.copy(camera.quaternion);
});
addEventListener('mouseup', e => { if (window.__uiBusy || !mouseMode || !mDrag) return; const d = mDrag; mDrag = null; if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) tapPick(mNdc); });
// bridge for in-page dialogs (customer chat / AI settings / roster): free the pointer & freeze walking while open
let uiWasLocked = false; window.__uiBusy = false;
window.__storeUi = {
  suspend() {
    if (window.__uiBusy) return;
    window.__uiBusy = true; uiWasLocked = !!(controls.isLocked && !mouseMode);
    for (const k in keys) keys[k] = false;
    try { if (controls.isLocked) controls.unlock(); } catch {}
    try { resetTouch?.(); } catch {}
  },
  resume() {
    const relock = uiWasLocked; window.__uiBusy = false; uiWasLocked = false;
    try { resetTouch?.(); } catch {}
    if (TOUCH || document.hidden) return;
    if (relock && !mouseMode && $('start').style.display === 'none') { safeLock(); }
    // whichever way the browser answers the lock request, never leave the visitor unable to walk
    setTimeout(() => {
      if (window.__uiBusy || controls.isLocked || mouseMode) return;
      if ($('start').style.display === 'none') { try { setMouse(true); } catch {} }
    }, 420);
  },
};
controls.addEventListener('unlock', () => {
  if (window.__uiBusy || readerOpen || mouseMode) return;
  if (held?.carry) carry(false);
  // the browser drops pointer lock while it switches to/from full screen: that is not the visitor leaving, so re-lock on the next click
  if (performance.now() - fsSwitchT < 800 && document.fullscreenElement) { status('คลิกเพื่อเดินต่อ'); $('start').style.display = 'grid'; return; }
  if (held) putBack(); $('start').style.display = 'grid'; status('คลิกเพื่อเดินต่อ');
});

// ---------- pick up / inspect ----------
const ray = new THREE.Raycaster(); ray.far = 2.8; ray.layers.enableAll();   // high graphics moves products to layer 1 (kept out of the AO pass): still clickable
const _box = new THREE.Box3();
function aimed(ndc = { x: 0, y: 0 }) {
  ray.setFromCamera(ndc, camera);
  if(district.active)return district.pick(ray);
  if(!fl&&camera.position.x>96.1)return avenue.pick(ray,true);
  if(!fl&&annexAt(camera.position.x,-camera.position.z))return annexHit(ray);
  if(gallery.active(camera.position.x))return westRooms.pick(ray)||(gallery.level===3?arcade.pick(ray):stacks.pick(ray)||skyBooks.pick(ray));
  const near = bookMeshes.filter(m => ray.ray.intersectsBox(_box.copy(m.boundingBox)) && m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + 3);
  const h = ray.intersectObjects(near, false)[0];
  return h ? { mesh: h.object, i: h.instanceId, slot: h.object.userData.slots[h.instanceId] } : null;
}
const imgURL = (it, k, w = 1000) => it.im[k].startsWith('http') ? it.im[k] : CDN + it.im[k] + '?width=' + w;
// Asia Books' image server sends no CORS header: its photos can be shown as <img> but not used as WebGL textures
const noCors = it => it.im[0]?.startsWith('https://media.asiabooks.com');
const shopName = it => it.arcadeShop==='annexab'||it.z?.startsWith('ab_')||(!it.local&&it.u?.includes('asiabooks.com/')) ? 'Asia Books' : 'Kinokuniya';
const buyURL = it => it.local||it.lookup ? (shopName(it)==='Asia Books'?'https://www.asiabooks.com/search.html?query=':'https://kinokuniya.co.th/search?q=') + encodeURIComponent(it.t) :
  it.u || 'https://kinokuniya.co.th/products/' + it.h;
let nextSlot55=null;
function browseShelf55(delta){
  if(!held||held.dir<0||held.carry||readerOpen)return;
  const {mesh,i}=held;
  if(!mesh.userData.slots||mesh.count<2)return;
  const j=(i+delta+mesh.count)%mesh.count;
  nextSlot55={mesh,i:j,slot:mesh.userData.slots[j]};
  putBack();
}
function openBuy() { if (held) window.open(safeURL(buyURL(held.it)), '_blank', 'noopener'); }
const pageMat = finishSurface(new THREE.MeshStandardMaterial({ color: 0xd8cdb6, roughness: 0.9 }), 'paper');
function spineTex(it) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 448; const g = c.getContext('2d');
  g.fillStyle = `rgb(${it.sp})`; g.fillRect(0, 0, 80, 448);
  const light = it.sp[0] * .3 + it.sp[1] * .59 + it.sp[2] * .11 > 140; g.fillStyle = light ? '#1a1410' : '#f6efe2';
  g.save(); g.translate(40, 20); g.rotate(Math.PI / 2); g.textBaseline = 'middle';
  const F = '"Leelawadee UI","Yu Gothic","Microsoft YaHei",sans-serif'; let fs = 40; g.font = `600 ${fs}px ${F}`;
  const t = it.t.replace(/\s*[:(（\[【].*$/, '') || it.t; while (g.measureText(t).width > 320 && fs > 18) { fs--; g.font = `600 ${fs}px ${F}`; }
  g.fillText(t, 0, 0, 330); g.font = `20px ${F}`; g.fillText((it.v || '').slice(0, 16), 340, 0, 80); g.restore();
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
const coverWin = c => {   // a window onto one cover in its (loaded) atlas sheet
  const [l, u0, v0] = cellC(c), src = sheets.get('cover' + l)?.tex; if (!src) return null;
  const tx = src.clone(); tx.repeat.set(CW / S, CH / S); tx.offset.set(u0, v0); tx.needsUpdate = true; return tx; };
const coverTex = n => { const it = items[n]; return it && it.c >= 0 ? coverWin(it.c) : null; };
let held = null, readerOpen = false;
async function pickUp(hit) {
  if (!hit.slot.it.t) { await ensureInfo(hit.slot.it.z); if (held || !hit.slot.it.t) return; }   // its title and photos are still on the way
  const { slot, mesh, i } = hit, it = slot.it, [w, h, t] = slot.dims;
  const body = new THREE.Color().setRGB(it.bd[0] / 255, it.bd[1] / 255, it.bd[2] / 255, THREE.SRGBColorSpace);
  const frontMat = finishSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .42 }), 'paper');
  const backMat = finishSurface(new THREE.MeshStandardMaterial({ color: body.clone().multiplyScalar(.85), roughness: .5 }), 'paper');
  const side = it.k ? finishSurface(new THREE.MeshStandardMaterial({ color: body.clone().multiplyScalar(.9), roughness: .5 }), 'paper') : null;
  const mats = [side || pageMat, side || new THREE.MeshStandardMaterial({ map: spineTex(it), roughness: .55 }), side || pageMat, side || pageMat, frontMat, backMat];
  const obj = new THREE.Mesh(box, mats); obj.scale.set(w, h, t);
  const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(); m.decompose(p, q, new THREE.Vector3());
  if(mesh.parent!==scene){mesh.updateWorldMatrix(true,false);p.applyMatrix4(mesh.matrixWorld);q.premultiply(mesh.getWorldQuaternion(new THREE.Quaternion()))}
  obj.position.copy(p); obj.quaternion.copy(q); scene.add(obj);
  mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); mesh.instanceMatrix.needsUpdate = true;
  const dist = Math.max(0.4, Math.max(w, h) * 1.55);
  held = { mesh, i, m, obj, it, from: { p, q }, t: 0, dir: 1, rx: 0, ry: 0, dist, img: 0, frontMat, backMat, tex: [], sharedMap: null };
  // full-size images straight from the store's CDN: image 0 on the front; for books the 2nd image (usually the back cover) on the back
  const loadImg = (k, mat) => texLoader.load(it.local||imgURL(it, k), tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; if (held?.obj === obj) { held.tex.push(tx); mat.map = tx; mat.color.set(0xffffff); mat.needsUpdate = true; } else tx.dispose(); });
  const fallback = it.c >= 0 ? coverWin(it.c) : null;
  if (fallback) { held.tex.push(fallback); frontMat.map = fallback; }
  else frontMat.color.copy(body);
  if(it.spineOnly&&noCors(it)){frontMat.map=labelTex(it.t);held.tex.push(frontMat.map)}
  else if(it.classic){held.sharedMap=mesh.material.map;frontMat.map=mesh.material.map;frontMat.color.set(0xffffff)}
  else if (!noCors(it)) { loadImg(0, frontMat); if (it.im.length > 1) loadImg(1, backMat); }
  else {
    const photo = it.photo || originalCoverIndex?.get(it.n);
    if(!photo){frontMat.map=labelTex(it.t);frontMat.color.set(0xffffff);held.tex.push(frontMat.map)}
    if (photo) photo.page.load(clock.elapsedTime, Q.aniso).then(source => {
      if (!source || held?.obj !== obj) return;
      const texture = coverCell(source, photo.page.rows, photo.index);
      held.tex.push(texture); frontMat.map = texture; frontMat.color.set(0xffffff); frontMat.needsUpdate = true;
    });
  }
  infoPanel();
}
function infoPanel() {
  const it = held.it, n = it.im.length;
  const extras = [n > 1 ? `ภาพ ${held.img + 1}/${n} (← →)` : null, edition(it.t)?'R อ่านเต็มเล่ม':it.i ? 'R ลองเปิดตัวอย่างเนื้อหา' : null, 'Q ถือเดินไปนั่งอ่าน',
    it.n >= 0 ? `K ${isMarked(it.n) ? 'เลิกมาร์ค' : 'มาร์คไว้'}` : null].filter(Boolean).join(' · ');
  $('info').innerHTML = `<b>${esc(it.t)}</b>${esc(it.v || '')}${it.p ? ` · ฿${Number(it.p).toLocaleString()}` : ''}${it.i ? ` · ISBN ${esc(it.i)}` : ''}
    ${noCors(it) ? `<img src="${esc(imgURL(it, held.img))}" alt="${esc(it.t)}" referrerpolicy="no-referrer">` : ''}
    ${it.book?.stock === 'OUT_OF_STOCK' ? '<small>เว็บร้านระบุว่าสินค้าหมด · ซื้อจำลองในเกมได้</small>' : ''}
    ${edition(it.t)?'<button class="bbbuy" data-a="read">อ่านเต็มเล่ม · ฉบับสาธารณสมบัติ / PDF</button>':''}
    <button class="bbbuy" data-g="bookbuy">🧺 หยิบไปจ่ายที่เคาน์เตอร์ ฿${Math.round(+it.p || 299).toLocaleString()}${touchOn ? '' : ' (P)'}</button>
    <a href="${esc(safeURL(buyURL(it)))}" target="_blank" rel="noopener">🛒 ${it.local||it.lookup?'ค้นชื่อที่':'ดู / สั่งซื้อที่'} ${shopName(it)}${touchOn ? '' : ' (กด B)'}</a>
    ${it.local?`<a href="${esc(safeURL(it.u))}" target="_blank" rel="noopener">Standard Ebooks</a>`:''}
    ${held.mesh.count>1?`<div class="tbar"><button data-a="adjacent" data-dir="-1">‹ เล่มก่อนหน้า [</button><button data-a="adjacent" data-dir="1">] เล่มถัดไป ›</button></div>`:''}
    ${touchOn ? `<div class="tbar">${n > 1 ? '<button data-a="prev">◀</button><button data-a="next">▶</button>' : ''}${!edition(it.t)&&it.i ? '<button data-a="read">📖 ตัวอย่าง</button>' : ''}<button data-a="carry">🚶 ถือเดิน</button>${it.n >= 0 ? `<button data-a="mark">${isMarked(it.n) ? '★ เลิกมาร์ค' : '⭐ มาร์ค'}</button>` : ''}<button data-a="back">วางคืน</button></div>
    <small>โซน ${esc(ZONE_TH[it.z] || it.z)} · ${n > 1 ? `ภาพ ${held.img + 1}/${n} · ` : ''}ลากนิ้วหมุนดูรอบ</small>`
    : `<small>โซน ${esc(ZONE_TH[it.z] || it.z)} · ${extras} · ขยับเมาส์หมุนดูรอบ · คลิก/E วางคืน</small>`}`;
  $('info').style.display = 'block'; $('tPick').textContent = 'วาง';
}
function showImage(k) {
  const it = held.it, n = it.im.length; if (n < 2) return;
  held.img = (k + n) % n; infoPanel(); if (noCors(it)) return;
  texLoader.load(imgURL(it, held.img), tx => { tx.colorSpace = THREE.SRGBColorSpace; if (!held) return tx.dispose(); held.tex.push(tx); held.frontMat.map = tx; held.frontMat.needsUpdate = true; held.ry = 0; held.rx = 0; });
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeURL = u => /^\.\/open-editions\/[a-f0-9]{15}\.jpg$/.test(u) || /^\.\/atelier\/(Fox|ToyCar)\.jpg$/.test(u) || atelier.isCover(u) || /^https:\/\//i.test(u) ? u : '#';   // links and photos only ever point at https shop/CDN pages
function putBack() { if (held) { held.dir = -1; held.carry = false; } $('info').style.display = 'none'; $('tPick').textContent = 'หยิบ'; }
document.addEventListener('mousedown', e => {
  if (!controls.isLocked || e.button !== 0) return;
  if (gacha.open) { closeGacha(); return; }
  const hideHand = !!(held && !held.carry);
  if (courtMeal) courtMeal.g.visible = !hideHand;
  hand.visible = !!hand.userData.on && !hideHand;
  if (handBag) handBag.visible = !hideHand;
  if (held) { if (held.carry) carry(false); else if (held.dir > 0) putBack(); return; }
  if (prodSel) { closeProd(); return; }
  if (pickModel() || serveAtCounter() || pickCourtProduct()) return;
  const hit = aimed(); if (hit) pickUp(hit); else { const P = prodAimed(); if (P) showProd(P); }
});
document.addEventListener('mousemove', e => { if (held && held.dir > 0 && !held.carry && controls.isLocked) { held.ry += e.movementX * 0.007; held.rx += e.movementY * 0.007; } });
const camQ = new THREE.Quaternion();
controls.addEventListener('change', () => { if (held && !held.carry) camera.quaternion.copy(camQ); });

// ---------- touch: Roblox-style thumbstick wherever the left thumb lands, drag elsewhere to look, tap to pick up ----------
let touchOn = false, jumpT = -1;
const joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, look = { id: null }, eul = new THREE.Euler(0, 0, 0, 'YXZ'), JR = 56;
const jump = () => { if(ladder)return; if (crouch) return duck(); if (jumpT < 0 && !held) jumpT = 0; };
function startTouch() {
  touchOn = true; $('start').style.display = 'none'; $('touch').style.display = 'block';
}
function stopTouch() { resetTouch(); touchOn = false; putBack(); $('touch').style.display = 'none'; $('start').style.display = 'grid'; status('แตะเพื่อเดินต่อ'); }
function pickModel(ndc={x:0,y:0}){
  if(fl!==1||district.active)return false;
  ray.setFromCamera(ndc,camera);
  const r=collectibles.pick(ray);
  if(!r)return false;
  const img='./atelier/'+r.id+'.jpg',url='https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/'+r.id;
  prodSel={at:camera.position.clone(),model:r,it:[r.title,150,img,url]};
  $('info').innerHTML='<b>'+r.title+'</b><small>โมเดลดิจิทัลสาธิต · ไม่ใช่สินค้า POP MART<br>'+r.credit+'</small><button class="bbbuy" data-g="direct">รับรุ่นนี้ ฿150 ในเกม · ไม่สุ่ม</button><a href="'+url+'" target="_blank" rel="noopener">ต้นฉบับและสิทธิ์</a>';
  $('info').style.display='block';return true;
}
function serveAtCounter(ndc={x:0,y:0}){
  if(!district.active || food || courtMeal || menuOpen)return false;
  ray.setFromCamera(ndc,camera);
  return district.serve(ray);
}
function tapPick(ndc) { if (held) { if (held.carry) carry(false); else if (held.dir > 0) putBack(); return; } if (prodSel) { closeProd(); return; } if (pickModel(ndc) || serveAtCounter(ndc) || pickCourtProduct(ndc)) return; const hit = aimed(ndc); if (hit) pickUp(hit); else { const P = prodAimed(ndc); if (P) showProd(P); } }
const joyAt = (x, y) => { $('joy').style.left = x - JR + 'px'; $('joy').style.top = y - JR + 'px'; };
function resetJoy() {
  joy.id = null; joy.x = joy.y = 0;
  $('knob').style.transform = ''; $('joy').classList.remove('on');
  joyAt(75, innerHeight - 87);
}
function resetTouch() { resetJoy(); look.id = null; }
const touchPanels = ['search', 'pay', 'menu', 'marks', 'bbcol', 'gacha', 'reader'].map($);
const storeDialogOpen = () => $('phone57').open || $('market').open || $('directory').open || $('court-lift').open || $('court-shop').open || $('annex-books').open || $('places59')?.open || $('manual59')?.open;
const touchPanelOpen = () => storeDialogOpen() || touchPanels.some(el => ['block', 'grid'].includes(el.style.display));
renderer.domElement.addEventListener('pointerdown', e => {
  if (window.__uiBusy) return;
  if (!touchOn || e.button !== 0 || touchPanelOpen()) return;
  if (e.clientX < innerWidth * 0.42 && joy.id === null) {
    Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY, t: performance.now(), dragged: false });
    joyAt(e.clientX, e.clientY); $('joy').classList.add('on');
  } else if (look.id === null) {
    Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t: performance.now(), dragged: false });
  } else return;
  renderer.domElement.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) {
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy);
    if (l < 12 && !joy.dragged) return;
    joy.dragged = true;
    if (l > JR) { dx *= JR / l; dy *= JR / l; }
    joy.x = dx / JR; joy.y = dy / JR; $('knob').style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id) {
    if (!look.dragged && Math.hypot(e.clientX - look.ox, e.clientY - look.oy) < 12) return;
    look.dragged = true;
    const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY;
    if (held && !held.carry) { if (held.dir > 0) { held.ry += dx * 0.012; held.rx += dy * 0.012; } return; }
    eul.setFromQuaternion(camera.quaternion); eul.y -= dx * 0.006; eul.x = Math.max(-1.45, Math.min(1.45, eul.x - dy * 0.006)); camera.quaternion.setFromEuler(eul);
  }
});
const endPointer = tap => e => {
  const gesture = e.pointerId === joy.id ? joy : e.pointerId === look.id ? look : null;
  if (!gesture) return;
  if (gesture === joy) resetJoy(); else look.id = null;
  if (tap && !gesture.dragged && Math.hypot(e.clientX - gesture.ox, e.clientY - gesture.oy) < 12 && performance.now() - gesture.t < 350)
    tapPick({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 });
};
addEventListener('pointerup', endPointer(true)); addEventListener('pointercancel', endPointer(false));
renderer.domElement.addEventListener('lostpointercapture', endPointer(false));
resetJoy(); addEventListener('resize', resetTouch); addEventListener('blur', () => { resetTouch(); clearKeys(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { resetTouch(); clearKeys(); } });
$('tBag').onclick = () => toggleCollection(); $('tPick').onclick = () => tapPick(); $('tAct').onclick = () => doCtx(); $('tMarks').onclick = () => toggleMarks(); $('tMus').onclick = () => music.toggle(); $('tJump').onclick = jump; $('tDuck').onclick = duck; $('tMenu').onclick = stopTouch;
$('tMap').onclick = () => { $('map').style.display = $('map').style.display === 'block' ? 'none' : 'block'; };
$('info').addEventListener('click', e => {
  const a = e.target.dataset?.a; if (!a || !held) return;
  if (a==='adjacent')return browseShelf55(Number(e.target.dataset.dir));
  if (a === 'back') putBack(); else if (a === 'carry') carry(true); else if (a === 'mark') toggleMark(); else if (a === 'read') openReader(); else showImage(held.img + (a === 'next' ? 1 : -1));
});
if (TOUCH && !document.fullscreenEnabled) $('fullbtn').hidden = true;

// ---------- sample pages: Google Books embedded viewer (only books Google offers a preview for) ----------
let gbReady = null;
function loadGB() {
  if (gbReady) return gbReady;
  gbReady = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://www.google.com/books/jsapi.js';
    const fail = err => { gbReady = null; try { s.remove(); } catch {} rej(err || new Error('Google Books unavailable')); };
    s.onload = () => {
      if (!window.google?.books?.load) return fail();
      try { google.books.load(); } catch (e) { return fail(e); }
      const t0 = Date.now(), poll = setInterval(() => {   // the load callback is unreliable; wait for the viewer class
        if (window.google?.books?.DefaultViewer) { clearInterval(poll); res(); }
        else if (Date.now() - t0 > 15000) { clearInterval(poll); fail(); }
      }, 100);
    };
    s.onerror = () => fail(); document.head.appendChild(s);
  });
  return gbReady;
}
async function openReader() {
  const it = held?.it; if(!it)return;const id=edition(it.t);if(id)return openFull(id);if(!it.i)return;
  readerOpen = true; controls.isLocked && controls.unlock(); $('reader').style.display = 'grid'; $('rtitle').textContent = it.t + ' — กำลังหาตัวอย่าง…'; $('gb').innerHTML = '';
  try {
    await loadGB();
    const viewer = new google.books.DefaultViewer($('gb'));
    viewer.load('ISBN:' + it.i, () => { $('rtitle').textContent = it.t + ' — สำนักพิมพ์ไม่ได้เปิดตัวอย่างเล่มนี้ให้อ่านออนไลน์'; $('gb').innerHTML = ''; }, () => { $('rtitle').textContent = it.t + ' — ตัวอย่างเนื้อหา (Google Books)'; });
  } catch { $('rtitle').textContent = 'โหลดตัวอ่านตัวอย่างไม่ได้'; }
}
function closeReader() { readerOpen = false; setMouse(false); $('reader').style.display = 'none'; $('gb').innerHTML = ''; if(TOUCH)startTouch();else enterWithMouse(); }
$('rclose').onclick = closeReader; addEventListener('keydown', e => { if (e.code === 'Escape' && readerOpen) closeReader(); });

// ---------- map + zone label ----------
let mapWest = BD[0], mapEast = BD[2], mapNorth = BD[3];
const mctx = $('map').getContext('2d'), MX = v => 10 + (v - mapWest) / (mapEast - mapWest) * 400, MY = v => 290 - (v - BD[1]) / (mapNorth - BD[1]) * 280;
function drawMap(px, py, yaw) {
  if(district.active)return district.draw(mctx,px,py,yaw);
  if(!fl&&px>=560&&!district.active)return cityLife.sky.map(mctx,px,py,yaw);
  if(!fl&&px>=60&&(!annexAt(px,py)))return avenue.draw(mctx,px,py,yaw);
  if(gallery.active(px)||px< -55&&Math.abs(py+3)<2.8)return gallery.draw(mctx,px,py,yaw);
  const expanded = extension && fl === 0 ? annexes : [];
  mapWest = Math.min(showcase ? -64 : BD[0], ...expanded.map(a => a.x0));
  mapEast = Math.max(BD[2], ...expanded.map(a => a.x1));
  mapNorth = Math.max(BD[3], ...expanded.map(a => a.y1));
  mctx.clearRect(0, 0, 420, 300); mctx.fillStyle = '#2a2018';
  for (const h of LAY.halls) if ((h.fz || 0) === curFZ && h.name !== 'round-court') mctx.fillRect(MX(h.x0), MY(h.y1), MX(h.x1) - MX(h.x0), MY(h.y0) - MY(h.y1));
  if (showcase) {
    mctx.fillRect(MX(-63),MY(-.15),MX(-55)-MX(-63),MY(-5.85)-MY(-.15));
    mctx.fillStyle='#d6b880';mctx.fillText('1-7F',MX(-63),MY(-3));
    mctx.fillStyle='#2a2018';
  }
  if(!fl){
    mctx.fillStyle='#ceb792';mctx.fillRect(MX(60),MY(0),MX(96)-MX(60),MY(-6)-MY(0));
    mctx.fillStyle='#ffedc9';mctx.font='bold 11px Tahoma';mctx.fillText('500 m →',MX(72),MY(-8));
    mctx.fillStyle='#2a2018'
  }
  if(!fl)mctx.fillRect(MX(-10),MY(-6),MX(30)-MX(-10),MY(-20)-MY(-6));
  mctx.fillRect(MX(-36), MY(0), MX(60) - MX(-36), MY(-6) - MY(0));
  mctx.fillStyle = '#ffcf70'; mctx.font = '600 13px "Leelawadee UI",sans-serif'; mctx.textAlign = 'left'; mctx.fillText('ชั้น ' + FLOORS[fl].name, 14, 18);
  mctx.fillStyle = '#6b5240'; for (const [a, b, c, d] of FLOORS[fl].solids) mctx.fillRect(MX(a), MY(d), Math.max(1, MX(c) - MX(a)), Math.max(1, MY(b) - MY(d)));
  const star = (x, y, col) => { mctx.fillStyle = col; mctx.font = '13px sans-serif'; mctx.textAlign = 'center'; mctx.fillText('★', MX(x), MY(y) + 5); };
  for (const m of marks) star(m.p[0], -m.p[2], '#ffcf40');
  if (guide && guide.f === fl) { mctx.fillStyle = '#4ef'; mctx.beginPath(); mctx.arc(MX(guide.p.x), MY(-guide.p.z), 5 + 2 * Math.sin(performance.now() / 200), 0, 7); mctx.fill(); }   // search target
  for (const f of window.__mpPeers?.() || []) {   // friends: coloured dot + name, their marks as stars in their colour
    for (const m of f.marks) star(m[1], -m[3], f.col);
    mctx.fillStyle = f.col; mctx.beginPath(); mctx.arc(MX(f.x), MY(f.y), 4.5, 0, 7); mctx.fill();
    mctx.fillStyle = '#fff'; mctx.font = '600 11px "Leelawadee UI",sans-serif'; mctx.textAlign = 'center'; mctx.fillText(f.name + (f.fy < -8 ? ' (ชั้น 1)' : f.fy < -3 ? ' (ชั้น 2)' : f.up ? ' (ชั้นลอย)' : ''), MX(f.x), MY(f.y) - 8);
  }
  // AI customers: soft mint dots, bright when they stop to browse; names only for the nearest few
  const npcs = fl === 0 ? (window.__bots62?.mapPoints?.() || []) : [];
  if (npcs.length) {
    let shown = 0;
    for (const nb of npcs) {
      const bd = Math.hypot(nb.x - px, nb.y - py);
      mctx.fillStyle = nb.col || '#7be0c8'; mctx.globalAlpha = nb.state === 'walk' || nb.state === 'toTill' ? .85 : .55;
      mctx.beginPath(); mctx.arc(MX(nb.x), MY(nb.y), nb.state === 'browse' || nb.state === 'chat' || nb.state === 'pay' ? 3.4 : 2.6, 0, 7); mctx.fill();
      mctx.globalAlpha = 1;
      if (bd < 14 && shown < 5) { mctx.fillStyle = '#b9f3e4'; mctx.font = '600 10px "Leelawadee UI",sans-serif'; mctx.textAlign = 'center'; mctx.fillText(nb.name, MX(nb.x), MY(nb.y) - 6); shown++; }
    }
    mctx.fillStyle = '#7be0c8'; mctx.font = '600 11px "Leelawadee UI",sans-serif'; mctx.textAlign = 'right';
    mctx.fillText('● ลูกค้า ' + npcs.length, 420 - 12, 300 - 10);
  }
  mctx.fillStyle = '#ffcf70'; mctx.beginPath(); mctx.arc(MX(px), MY(py), 4, 0, 7); mctx.fill();
  mctx.strokeStyle = '#ffcf70'; mctx.beginPath(); mctx.moveTo(MX(px), MY(py)); mctx.lineTo(MX(px) + Math.sin(yaw) * -12, MY(py) - Math.cos(yaw) * 12); mctx.stroke();
}
const zoneOf = (x, y) => { let best = null, bd = 9; for (const f of LAY.fixtures) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f.zone; } } return best; };

// ---------- floors: stairs up to the glass mezzanine ----------
const ST = LAY.stairs, MZ = LAY.mezz, SEATS = LAY.seats || [], STALLS = LAY.stalls || [], LADDERS = LAY.ladders || [];
let crouch = false;   // X: crouch to see the bottom shelf
let lvl = 0, floorZ = 0, eyeH = 1.6, curEye = 1.6, sit = null, ladder = null, food = null, ctx = null, menuOpen = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inStair = (x, y) => !!ST && x > ST.x0 && x < ST.x1 && y > ST.y0 && y < ST.y1 + 0.3;
const stairZ = y => clamp((y - ST.y0 - 0.1) / (ST.y1 - ST.y0), 0, 1) * ST.z1;
// escalators: each lane is a ramp (flat at both ends, 30 degrees between) that carries you towards its far end; enter only at an end
const ESC = LAY.esc || [];
const laneAt = (x, y) => ESC.find(L => x >= L.x0 && x <= L.x1 && y >= L.y0 && y <= L.y1);
const laneZ = (L, x) => { const s = (x - L.xt) * L.sg; return s <= L.fl ? L.zt : s >= L.fl + L.run ? L.zb : L.zt - (s - L.fl) / 1.732; };
function canGo(x, y, fx, fy) {   // ground floor: the usual collision boxes; on the mezzanine: its deck; stairs only from the bottom or the top
  const L = laneAt(x, y), from = laneAt(fx, fy);
  if (L) return y > L.y0 + 0.2 && y < L.y1 - 0.2 && (from === L || Math.abs(laneZ(L, x) - floorZ) < 0.35);
  if (from) { const k = floorAt(floorZ); return k >= 0 && ((y > from.y0 + 0.2 && y < from.y1 - 0.2 && x > from.x0 - 0.4 && x < from.x1 + 0.4) || !blockedOn(k, x, y)); }   // stepping off at the top or the bottom
  if (ESC.some(L => y > L.y0 + 0.2 && y < L.y1 - 0.2 && x > L.x0 - 0.4 && x < L.x1 + 0.4 && Math.abs(laneZ(L, clamp(x, L.x0, L.x1)) - floorZ) < 0.35)) return true;   // the step onto an escalator, right at the void's edge
  if (fl) return !blocked(x, y);
  if (inStair(x, y)) return x > ST.x0 + RAD && x < ST.x1 - RAD && (inStair(fx, fy) || (lvl ? y > ST.y1 - 0.2 : y < ST.y0 + 0.4));
  if (lvl) return x > MZ.x0 + RAD && x < MZ.x1 - RAD && y > MZ.y0 + 0.25 && y < MZ.y1;
  return !blocked(x, y);
}
const face = (a, pitch = 0) => { eul.set(pitch, a - Math.PI / 2, 0); camera.quaternion.setFromEuler(eul); camQ.copy(camera.quaternion); };   // Blender heading -> camera

// ---------- rolling ladder at the double-height walls ----------
const woodMat = finishSurface(lit(new THREE.MeshStandardMaterial({ color: 0x9a6a3e, roughness: 0.5 })), 'wood');
const ladderMesh = new THREE.Group(); ladderMesh.visible = false; scene.add(ladderMesh);
for (const s of [-0.24, 0.24]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.4, 0.05), woodMat); r.position.set(0, 2.2, s); ladderMesh.add(r); }
for (let k = 0; k < 14; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.48), woodMat); r.position.set(0, 0.3 + k * 0.3, 0); ladderMesh.add(r); }

// The roller and its climb path share a shelf-local coordinate frame.
const railMat=new THREE.MeshStandardMaterial({color:0xb38850,metalness:.46,roughness:.35});
for(const a of annexes){
  a.rails=a.stands.slice(0,8).map(({x,y,turn})=>{
    const r=turn*Math.PI/2,c=Math.round(Math.cos(r)),s=Math.round(Math.sin(r));
    const m=new THREE.InstancedMesh(box,railMat,34);
    for(let j=0;j<34;j++){
      const f=j<2;
      m.setMatrixAt(j,new THREE.Matrix4().makeScale(f?.044:.538,f?9.25:.036,f?.054:.095)
        .setPosition(f?(j-.5)*.548:0,f?4.625:.205+.285*(j-2),0));
    }
    m.rotation.y=r;m.visible=false;scene.add(m);
    const L={high:true,x,y,s,c,r,m,place(t){m.position.set(x+c*t+s*.66,0,-y-s*t+c*.66)}};
    L.place(-4.04);return L
  })
}
function railContext(a,x,y){
  for(const L of a.rails){
    const t=(x-L.x)*L.c+(y-L.y)*L.s,depth=(x-L.x)*L.s-(y-L.y)*L.c;
    if(depth>.38&&depth<2.35&&Math.abs(t)<4.24)
      return {k:'highRail',L,t:'ขึ้นบันไดราง',offset:clamp(t,-4.03,4.03)}
  }
}
function rollHigh(L,t){
  ladder.offset=clamp(t,-4.03,4.03);
  const p=camera.position;
  p.x=L.x+L.c*ladder.offset+L.s*1.32;p.z=-L.y-L.s*ladder.offset+L.c*1.32;
  L.place(ladder.offset);
}
// ---------- seats ----------
function doSit(i) { const [x, y, a] = SEATS[i], p = camera.position; sit = { i, from: [p.x, p.z] }; p.x = x; p.z = -y; eyeH = 1.12; vel.set(0, 0, 0); face(a, -0.45); }
function standUp() { const p = camera.position; [p.x, p.z] = sit.from; sit = null; eyeH = crouch ? 0.85 : 1.6; }
function duck() { if (sit || ladder) return; crouch = !crouch; eyeH = crouch ? 0.85 : 1.6; $('tDuck').textContent = crouch ? 'ยืน' : 'ย่อ'; }

// ---------- food court and café: order, carry the plate, sit down and eat (play money, not real payments) ----------
const FOOD = await fetch('./food.json').then(r => r.json()).catch(() => ({}));
for(const [stall,menu] of Object.entries(FOOD))menu.forEach((row,i)=>{row.img='./editions53/food/'+stall+'-'+i+'.jpg'});
const safeSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const safeWallet = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1000; };
try { recoverMarketJournal(localStorage); } catch (e) { console.warn('recoverMarketJournal failed:', e); }
let wallet = safeWallet(localStorage.getItem('wallet')), reserved = 0;
try { reserved = reservedFunds(localStorage); } catch {}
const availableWallet = () => wallet - reserved;
// play money is earned by browsing: looking at a shelf up close or holding a book pays 20 baht a minute (1 baht every 3 s)
let browseT = 0;
const showWallet = (earning) => { $('wal').dataset.balance='฿'+availableWallet().toLocaleString(); $('wal').textContent = `💰 ฿${wallet.toLocaleString()} (เงินในเกม)${reserved ? ' · ใช้ได้ ฿' + availableWallet().toLocaleString() + ' · กันไว้ ฿' + reserved.toLocaleString() : ''}${earning ? ' · กำลังเลือกดู +20฿/นาที' : ''}`; $('wal').classList.toggle('on', !!earning); };
function earn(dt, browsing) {
  if (browsing) { browseT += dt; if (browseT >= 3) { browseT -= 3; const stored = localStorage.getItem('wallet'); wallet = (stored == null ? wallet : safeWallet(stored)) + 1; safeSet('wallet', wallet); if (wallet % 20 === 0) flash('+20 ฿ จากการเลือกดูสินค้า'); } }
  showWallet(browsing);
}
showWallet(false);
// money added from the admin page in another tab of this browser: take the new amount instead of overwriting it
addEventListener('storage', e => {
  if (e.key === 'wallet' && e.newValue != null) { wallet = safeWallet(e.newValue); showWallet(false); }
  if (e.key === PENDING) updateReserved();
  if (e.key === 'bag' && e.newValue !== null) {
    const fresh = loadJSON('bag', {});
    for (const k of Object.keys(bag)) if (!Object.hasOwn(fresh, k)) delete bag[k];
    Object.assign(bag, fresh);
    market.inventoryChanged();
  }
});
function updateReserved() { reserved = reservedFunds(localStorage); showWallet(false); }
// ---------- blind boxes: buy one with play money, shake it, open it: a random figure of that series ----------
const BB_TH = { ...atelier.collections, bb_chiikawa: 'ชิอิคาวะ', bb_bleach: 'บลีช', bb_eva: 'อีวานเกเลียน', bb_pokemon: 'โปเกมอน', bb_sanrio: 'ซานริโอ', bb_jump: 'อนิเมะโชเน็น', bb_more: 'อนิเมะอื่น ๆ' };
function zoneOfIdx(i) { for (const [z, [a, n]] of Object.entries(MALL?.zones || {})) if (i >= a && i < a + n) return z; return null; }
function boxPrice(p) { return Math.max(390, Math.round(+p * 1.25 / 10) * 10 - 1); }   // a little above the shop's price, as asked
const loadJSON = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const bbCol = () => loadJSON('bbcol', {});
function pull(zone) {   // 3% secret (the dearest few of the series), 17% rare, else any of the rest
  if (atelier.collectionOf(zone)) return atelier.drawEdition(zone);
  const [a, n] = MALL.zones[zone], ids = [...Array(n).keys()].map(k => a + k).sort((x, y) => MALL.items[y][1] - MALL.items[x][1]);
  const ns = Math.max(1, Math.round(n * 0.05)), nr = Math.max(1, Math.round(n * 0.2)), r = Math.random();
  const [tier, pool] = r < 0.03 ? ['secret', ids.slice(0, ns)] : r < 0.2 ? ['rare', ids.slice(ns, ns + nr)] : ['normal', ids.slice(ns + nr)];
  const p = pool.length ? pool : ids; return { idx: p[Math.floor(Math.random() * p.length)], tier };
}
function buyBox(zone) {
  const key='x'+zone, price=0;
  if (!MALL?.zones[zone] || !BB_TH[zone] || !(bag[key]?.[0]>0)) return false;
  const got=pull(zone), reward=MALL.items[got.idx], col=bbCol();
  const k='p'+got.idx, next={...bag}, isEdition=atelier.collectionOf(zone);
  if (bag[key][0]===1) delete next[key];
  else next[key]=[bag[key][0]-1,...bag[key].slice(1)];
  col[got.idx]=(col[got.idx]||0)+1;
  next[k]=[(next[k]?.[0]||0)+1,reward[0]+(isEdition?' · '+atelier.tierTitle(got.idx):''),
    isEdition?(atelier.photo(got.idx)||''):reward[2]+'?width=300',reward[1]];
  try { commitMarketJournal(localStorage,{bag:next,bbcol:col}); }
  catch { flash('บันทึกไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบกระเป๋า'); return false; }
  delete bag[key]; Object.assign(bag,next); window.__market?.inventoryChanged(); closeProd();
  Object.assign(gacha, { open: true, zone, price }); clearTimeout(gacha.t);
  const it = MALL.items[got.idx], el = $('gacha'), TIER = { normal: ['ธรรมดา', ''], rare: ['หายาก ★', 'rare'], secret: ['ซีเคร็ต ★★★', 'secret'] }[got.tier];
  el.innerHTML = `<div class="gbox shake"><div class="glid"></div><b>?</b><span>${esc(BB_TH[zone] || '')}</span></div>
    <div class="gwin ${TIER[1]}"><div class="gtier">${TIER[0]}</div>${next[k][2]?'<img src="'+esc(next[k][2])+'" alt="">':''}<b>${esc(it[0])}</b>
    <small>${col[got.idx] > 1 ? `ได้ตัวนี้ซ้ำ (มี ${col[got.idx]} ตัว)` : 'ตัวใหม่! เก็บเข้ากระเป๋าแล้ว'} · เหลือเงิน ฿${wallet.toLocaleString()}</small>
    <div class="gbtn">${boxesLeft() ? `<button data-g="again">🎁 เปิดกล่องถัดไป (เหลือ ${boxesLeft()})${touchOn ? '' : ' (B)'}</button>` : ''}<button data-g="col">🎒 กระเป๋า${touchOn ? '' : ' (I)'}</button><button data-g="close">✓ ปิด${touchOn ? '' : ' (E)'}</button></div></div>`;
  el.style.display = 'grid'; el.classList.remove('opened');
  gacha.t = setTimeout(() => el.classList.add('opened'), 1500); return true;   // shake, then the lid flies off
}
function closeGacha() { gacha.open = false; clearTimeout(gacha.t); $('gacha').style.display = 'none'; }
// ---------- bag: everything bought with play money (books, shop goods, blind-box figures); one thing can be held up to show ----------
// bag: { 'b<item n>' | 'p<mall idx>': [count, title, image url, price] }
const bag = loadJSON('bag', null) || Object.fromEntries(Object.entries(bbCol()).filter(([i]) => MALL?.items?.[i]).map(([i, c]) => ['p' + i, [c, MALL.items[i][0], MALL.items[i][2], MALL.items[i][1]]]));
const saveBag = () => safeSet('bag', JSON.stringify(bag));
function addToBag(key, t, img, pr) { bag[key] = [(bag[key]?.[0] || 0) + 1, String(t).slice(0, 120), img, pr]; saveBag(); window.__market?.inventoryChanged(); }
// ---------- shops, cashiers and staff: carry what you want to the shop's counter, pay, the staff bag it in the shop's bag ----------
// bag: paper or plastic, in the shop's colours; img: the front of the brand's real paper bag (photo, cropped), printed on the 3D bag
const SHOPS = {
  books: { th: 'ร้านหนังสือ', en: 'Kinokuniya', col: '#7a1f1f', ink: '#fff', bag: 'paper', paper: '#c79a64' },
  toy: { th: 'ของเล่น · ของสะสม', en: 'TOY PLANET', col: '#1d4f9a', ink: '#fff', bag: 'plastic' },
  paper: { th: 'เครื่องเขียน · สมุด', en: 'PAPER & INK', col: '#1f5e3a', ink: '#fff', bag: 'paper', paper: '#f3efe6' },
  char: { th: 'สินค้าคาแรกเตอร์', en: 'CHARACTER LAND', col: '#b3261e', ink: '#fff', bag: 'plastic' },
  gift: { th: 'ของขวัญ · ของตกแต่ง', en: 'GIFT GALLERY', col: '#c8961a', ink: '#3a2400', bag: 'paper', paper: '#fbf6ea' },
  home: { th: 'ของขวัญ · ของใช้ในบ้าน', en: 'HOME & GIFTS', col: '#2f6b45', ink: '#fff', bag: 'paper', paper: '#c79a64' },
  sport: { th: 'กีฬา · บาสเกตบอล · วิ่ง', en: 'SPORTS', col: '#c0221b', ink: '#fff', bag: 'plastic' , img: './bags/sport.jpg', aspect: 1.72, side: '#a38060', handle: '#8a6a44' },
  denim: { th: 'ยีนส์ · เสื้อผ้าลำลอง', en: 'DENIM', col: '#1d3a6b', ink: '#fff', bag: 'paper', paper: '#c79a64' , img: './bags/denim.jpg', aspect: 1.135, side: '#a3928b', handle: '#e8e2d6' },
  western: { th: 'ยีนส์ · เวสเทิร์น', en: 'WESTERN WEAR', col: '#5a3a22', ink: '#f3e3c8', bag: 'paper', paper: '#d8b98c' , img: './bags/western.jpg', aspect: 1.354, side: '#9e8261', handle: '#8f7352' },
  casual: { th: 'เสื้อผ้าแฟชั่น', en: 'CASUAL', col: '#1f6b4a', ink: '#fff', bag: 'paper', paper: '#f4f1ea' , img: './bags/casual.jpg', aspect: 1.675, side: '#e6e6e4', handle: '#111111' },
  lifestyle: { th: 'แฟชั่น · ไลฟ์สไตล์', en: 'LIFESTYLE', col: '#222', ink: '#fff', bag: 'paper', paper: '#f4f1ea' , img: './bags/lifestyle.jpg', aspect: 1.615, side: '#e8e4de', handle: '#f2f2f2' },
  blindbox: { th: 'ตุ๊กตา · กล่องสุ่ม', en: 'PLUSH ATELIER', col: '#155452', ink: '#fff', bag: 'plastic' },
};
for (const shop of courtShops.flat()) {
  SHOPS['court' + shop.id] = { en: shop.name, th: courtKind[shop.kind], col: shop.color, ink: '#fff9ee', bag: 'paper', paper: '#f1e7d7', handle: '#605040' };
}
for (const a of annexes) SHOPS['annex' + a.id] = { en: a.title.split(' · ')[0], th: 'หนังสือและของสะสม', col: a.color, ink: '#fff9ee', bag: 'paper', paper: a.paper };
SHOPS.resale = { en: 'PLAYER MARKET', th: 'ร้านผู้เล่น', col: '#174c44', ink: '#fff9ee', bag: 'paper', paper: '#e9e0ca' };
const SHOP_IDS = Object.keys(SHOPS);
for(const u of avenue.shops){
  SHOPS[u.id]={en:u.name,th:u.book?'หนังสือ':'ร้านค้า ชั้น 3',col:u.style%2?'#642e2b':'#123c37',ink:'#fff',paper:'#f5e7cd',bag:'paper'};
  SHOP_IDS.push(u.id);
}
SHOPS.sky57={...SHOPS.resale,en:'Sky Avenue',th:'ชำระที่ร้านบนถนนลอยฟ้า'};SHOP_IDS.push('sky57');
const HALL_SHOP = { books: 'books', manga: 'books', hallC: 'books', asia: 'annexab', 'annex:ab': 'annexab', 'shop:TOY PLANET': 'toy', 'shop:PAPER & INK': 'paper', 'shop:CHARACTER LAND': 'char',
  'shop:GIFT GALLERY': 'gift', 'shop:HOME & GIFTS': 'home', sport: 'sport', 'fashion:denim': 'denim', 'fashion:western': 'western', 'fashion:casual': 'casual', 'fashion:lifestyle': 'lifestyle', blindbox: 'blindbox' };
const ZONE_SHOP = { bb_shoes: 'sport', bb_gear: 'sport', run_shoes: 'sport', football: 'sport', racket: 'sport', denim: 'denim', western: 'western', casual: 'casual', lifestyle: 'lifestyle' };
const shopOfZone = z => BB_TH[z] ? 'blindbox' : ZONE_SHOP[z] || 'sport';
// counters (Blender x, y, floor z): along = the counter's long axis, s = which way the staff stand from it (they face the other way)
const F2Z = FLOORS[1]?.z ?? -5.6, F1Z = FLOORS[2]?.z ?? -11.2;
const COUNTERS = [
  // every till stands on open floor (checked against shelves, pillars, seats and walls), never in an aisle
  { shop: 'books', x: 27, y: 28.25, fz: 0, len: 2.4, along: 'y', s: [-1, 0], build: true },
  { shop: 'books', x: -18.75, y: 36.75, fz: 0, len: 2.4, along: 'x', s: [0, -1], build: true },
  { shop: 'annexab', x: 46, y: 3, fz: 0, len: 2.4, along: 'y', s: [1, 0], build: true },
  { shop: 'sport', x: 9.0, y: 9.4, fz: F2Z, len: 2.4, along: 'x', s: [0, 1] },
  { shop: 'blindbox', x: -6.5, y: -8.0, fz: F2Z, len: 3.0, along: 'x', s: [0, 1] },
  ...[['denim', 15, F2Z], ['western', 39, F2Z], ['casual', -33, F1Z], ['lifestyle', -3, F1Z]].map(([shop, x, fz]) => ({ shop, x, y: 1.75, fz, len: 2.4, along: 'x', s: [0, -1], build: true })),
  // the small shops have no free floor: a cashier with a handheld card machine stands tucked behind the right door pier, no counter
  ...[['toy', -30.9], ['paper', -24.55], ['char', -18.0], ['gift', -11.55], ['home', 57.9]].map(([shop, x]) => ({ shop, x, y: -6.45, fz: 0, len: 1.0, along: 'x', s: [0, 1], off: 0, mini: true })),
  ...avenue.shops.map(u=>u.counter)
];
// the shop's bag, drawn: kraft or white paper with a printed band, or a glossy plastic carrier
const bagCanvas = {};
function drawBag(id, handles = true) {
  const k = id + handles; if (bagCanvas[k]) return bagCanvas[k];
  const S_ = SHOPS[id], c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'), top = handles ? 60 : 0;
  if (handles) { g.strokeStyle = S_.bag === 'paper' ? '#8a6a44' : S_.col; g.lineWidth = 9; for (const x of [78, 178]) { g.beginPath(); g.arc(x, top + 4, 34, Math.PI, 0); g.stroke(); } }
  if (S_.bag === 'paper') { g.fillStyle = S_.paper; g.fillRect(14, top, 228, 320 - top); g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = top; y < 320; y += 7) g.fillRect(14, y, 228, 1); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(14, top, 228, 10); }
  else { const gr = g.createLinearGradient(14, 0, 242, 0); gr.addColorStop(0, '#e9e9e6'); gr.addColorStop(0.45, '#ffffff'); gr.addColorStop(1, '#dcdcd8'); g.fillStyle = gr; g.fillRect(14, top, 228, 320 - top);
    g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(30 + i * 37, top + 10); g.lineTo(20 + i * 40, 316); g.stroke(); } }
  const mid = top + (320 - top) * 0.48;
  g.fillStyle = S_.col; g.fillRect(14, mid - 46, 228, 92);
  g.fillStyle = S_.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 34; g.font = `800 ${fs}px "Segoe UI",sans-serif`; while (g.measureText(S_.en).width > 210 && fs > 14) { fs -= 2; g.font = `800 ${fs}px "Segoe UI",sans-serif`; }
  g.fillText(S_.en, 128, mid - 10); g.font = '600 16px "Leelawadee UI",sans-serif'; g.fillText(S_.th, 128, mid + 24, 210);
  g.fillStyle = S_.bag === 'paper' ? 'rgba(60,40,20,.55)' : S_.col; g.font = '600 13px "Segoe UI",sans-serif'; g.fillText('THANK YOU · ขอบคุณที่อุดหนุน', 128, 300);
  return (bagCanvas[k] = c);
}
const bagTex = {};
function shopBagMesh(id, scale = 1) {   // a 3D carrier bag: body with the printed sides, handles
  const S_ = SHOPS[id];
  if (!bagTex[id]) { bagTex[id] = S_.img ? texLoader.load(S_.img) : new THREE.CanvasTexture(drawBag(id, false)); bagTex[id].colorSpace = THREE.SRGBColorSpace; }
  const surface = S_.bag === 'paper' ? 'paper' : 'enamel';
  const side = finishSurface(new THREE.MeshStandardMaterial({ color: S_.side || (S_.bag === 'paper' ? S_.paper : '#efefec'), roughness: S_.bag === 'paper' ? 0.9 : 0.35 }), surface);
  const face = finishSurface(new THREE.MeshStandardMaterial({ map: bagTex[id], roughness: S_.bag === 'paper' ? 0.9 : 0.3 }), surface);
  const bw = S_.img ? 0.36 : 0.3, bh = S_.img ? Math.min(0.36, bw / S_.aspect) : 0.34;
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.12), [side, side, side, side, face, face]);
  body.position.y = bh / 2; g.add(body);
  const hm = finishSurface(new THREE.MeshStandardMaterial({ color: S_.handle || (S_.bag === 'paper' ? '#8a6a44' : S_.col) }), S_.bag === 'paper' ? 'cloth' : 'enamel');
  for (const z of [-0.05, 0.05]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 16, Math.PI), hm); h.position.set(0, bh, z); g.add(h); }
  g.scale.setScalar(scale); return g;
}
// staff: a figure in the shop's colour with an apron and name badge; they turn to you, greet you, and talk at the till
import {guest as staff57} from './guest57.js?v=105';
function staffFigure(col,k){
  const group=new THREE.Group();
  group.userData.appear=()=>{
    const person=staff57();
    person.dress([k*7%120,k*3%40,k%3,new THREE.Color(col).getHex(),0x24303b,0x413632]);
    group.add(person.root);
    person.ready.catch(()=>{group.remove(person.root)});
    group.userData.appear=null;
    group.userData.pack=active=>person.walk(0,0,active);
  };
  return group;
}
function bubble(text) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 84; const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.roundRect(4, 4, 376, 62, 18); g.fill(); g.beginPath(); g.moveTo(180, 66); g.lineTo(192, 82); g.lineTo(204, 66); g.fill();
  g.fillStyle = '#2a1d14'; g.font = '600 24px "Leelawadee UI","Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 36, 360);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.material.map.colorSpace = THREE.SRGBColorSpace;
  sp.scale.set(0.95, 0.21, 1); sp.renderOrder = 31; return sp;
}
COUNTERS.push({x:595,y:16.95,s:[0,1],len:4,fz:0,along:'x',shop:'sky57',avenue:true});
COUNTERS.forEach((C, k) => {
  const S_ = SHOPS[C.shop], ax = C.along === 'x', fi = FLOORS.findIndex(f => Math.abs(f.z - C.fz) < 0.5);
  if (C.build) {   // shops that had no till: a counter in the shop's colour, with a card machine and a stack of the shop's bags
    const w = ax ? C.len : 0.6, d = ax ? 0.6 : C.len, body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), new THREE.MeshStandardMaterial({ color: S_.col, roughness: 0.6 }));
    const topM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.04, d + 0.08), new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.3 }));
    finishSurface(body.material, 'enamel'); finishSurface(topM.material, 'stone');
    body.position.copy(B(C.x, C.y, C.fz + 0.5)); topM.position.copy(B(C.x, C.y, C.fz + 1.02)); scene.add(body, topM);
    if (fi >= 0) FLOORS[fi].solids.push([C.x - w / 2 - 0.05, C.y - d / 2 - 0.05, C.x + w / 2 + 0.05, C.y + d / 2 + 0.05]);
  }
  const off = C.off ?? 0.75, sx = C.x + C.s[0] * off, sy = C.y + C.s[1] * off;
  const fig = staffFigure(S_.col, k); fig.position.copy(B(sx, sy, C.fz)); fig.userData.face0 = Math.atan2(C.s[0], -C.s[1]); fig.rotation.y = fig.userData.face0;   // facing away from the wall, toward customers
  scene.add(fig); Object.assign(C, { fig, sx, sy, greet: 0, say: null, sayT: 0, male: k % 3 === 1 });
  if(C.avenue)return;
  if (C.mini) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); h.position.set(0.22, 1.0, -0.28); fig.add(h); return; }   // handheld card machine
  const pos = B(C.x + (ax ? C.len * 0.25 : 0), C.y + (ax ? 0 : C.len * 0.2), C.fz + 1.04);
  const pos2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.16), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); pos2.position.copy(pos); scene.add(pos2);
  const stack = shopBagMesh(C.shop, 0.7); stack.position.copy(B(C.x - (ax ? C.len * 0.3 : 0), C.y - (ax ? 0 : C.len * 0.25), C.fz + 1.04)); stack.rotation.y = ax ? 0 : Math.PI / 2; scene.add(stack);
});
const pol = C => C.male ? 'ครับ' : 'ค่ะ';
function say(C, text, sec = 3) { if (C.say) { C.fig.remove(C.say); C.say.material.map.dispose(); C.say.material.dispose(); } C.say = bubble(text); C.say.position.y = 2.05; C.fig.add(C.say); C.sayT = sec; }
const nearestCounter = (shop, x, y) => { let best = null, bd = 1e9; for (const C of COUNTERS) if (C.shop === shop) { const d = Math.hypot(C.x - x, C.y - y) + Math.abs(C.fz - curFZ) * 20; if (d < bd) { bd = d; best = C; } } return best; };
const atCounter = (x, y) => COUNTERS.find(C => (!C.avenue||!district.active)&&Math.abs(C.fz - curFZ) < 0.5 && Math.hypot(C.x - x, C.y - y) < (C.len > 2 ? 2.4 : 1.9));
// cart: what you are carrying to the till (not paid yet)
const cart = [];   // { key, t, img, pr, shop, zone (blind box) }
const cartTotal = shop => cart.filter(i => !shop || i.shop === shop).reduce((a, i) => a + i.pr, 0);
function toCart(item) {
  carrying = null;
  cart.push(item); const C = nearestCounter(item.shop, camera.position.x, -camera.position.z), S_ = SHOPS[item.shop];
  if (item.shop!=="sky57"&&C&&!gallery.active(camera.position.x)&&!district.active) guideToPoint(`จ่ายที่เคาน์เตอร์ ${S_.en}`, B(C.x, C.y, C.fz + 1.1), FLOORS.findIndex(f => Math.abs(f.z - C.fz) < 0.5), 'till');
  if (C && guide && fl === 0 && annexAt(camera.position.x, -camera.position.z)) guide.bookRoute = true;
  flash(`🧺 ถือไว้ ${cart.length} ชิ้น — เดินตามลูกศรไปจ่ายที่เคาน์เตอร์ ${S_.en} แล้วกด ${touchOn ? 'ปุ่มจ่ายเงิน' : 'C'}`); updateHand(); showCart();
}
function showCart() {
  const el = $('cart'); if (!cart.length) { el.style.display = 'none'; return; }
  const shops = [...new Set(cart.map(i => i.shop))];
  el.innerHTML = `🧺 ถือไว้ ${cart.length} ชิ้น · ฿${cartTotal().toLocaleString()} <small>ยังไม่จ่าย · จ่ายที่ ${shops.map(s => esc(SHOPS[s].en)).join(', ')}</small><button data-g="cartx" title="วางคืนทั้งหมด">✕</button>`;
  el.style.display = 'flex';
}
const buyBook = () => { if (!held) return; const it = held.it, h = LAY.halls[hallAt(held.from.p.x, -held.from.p.z, 0)];
  toCart({ key: it.book?.key || 'b' + it.n, t: it.t, img: it.local||imgURL(it, 0, 300), pr: Math.max(1, Math.round(+it.p || 299)), shop: held.mesh.userData.checkout||(gallery.active(camera.position.x)?(it.arcadeShop||(camera.position.z>3?'annexab':'books')):HALL_SHOP[h?.name] || 'books') }); putBack(); };
const buyProd = (direct=false) => { if (!prodSel) return; const [t, pr, img] = prodSel.it;
  if(prodSel.model)toCart({key:prodSel.model.key,t,img,pr,shop:'blindbox'});
  else if (prodSel.zone) toCart({ key: 'x' + prodSel.zone, t: 'กล่องสุ่ม ' + (BB_TH[prodSel.zone] || ''), img: prodSel.mystery?img:img + '?width=300', pr: prodSel.price, shop: 'blindbox', zone: prodSel.zone });
  else toCart({ key: 'p' + prodSel.idx, t, img: img + '?width=300', pr: Math.max(1, Math.round(+pr || 299)), shop: prodSel.avenue||shopOfZone(zoneOfIdx(prodSel.idx)) });
  closeProd(); };
// at the till
let payC = null;
function openPay(C) {
  const due = cart.filter(i => i.shop === C.shop), S_ = SHOPS[C.shop]; if (!due.length) return;
  if (controls.isLocked) toggleMouse();
  payC = C;
  say(C, `ทั้งหมด ${due.length} ชิ้น ฿${cartTotal(C.shop).toLocaleString()} ${pol(C)}`, 5);
  $('pay').innerHTML = `<div class="pbox"><div class="phead" style="background:${esc(S_.col)};color:${esc(S_.ink)}"><b>${esc(S_.en)}</b> ${esc(S_.th)} · เคาน์เตอร์ชำระเงิน</div>
    <p class="staff">🧑‍💼 พนักงาน: “รับ ${due.length} ชิ้นนะ${pol(C)} ทั้งหมด ฿${cartTotal(C.shop).toLocaleString()} ${pol(C)}”</p>
    <div class="plist">${due.map(i => `<div>${i.img?`<img src="${esc(safeURL(i.img))}" alt="" referrerpolicy="no-referrer">`:''}<span>${esc(i.t.slice(0, 60))}</span><em>฿${i.pr.toLocaleString()}</em></div>`).join('')}</div>
    <p class="ptot">รวม <b>฿${cartTotal(C.shop).toLocaleString()}</b> · เงินในเกมมี ฿${wallet.toLocaleString()}</p>
    <div class="pbtn"><button data-g="paynow">💳 จ่ายเงิน${touchOn ? '' : ' (C)'}</button><button data-g="payx" class="ghost">ยังก่อน${touchOn ? '' : ' (E)'}</button></div></div>`;
  $('pay').style.display = 'grid';
}
function closePay() { payC = null; $('pay').style.display = 'none'; }
let checkoutBox = null;
function payNow() {
  const C = payC; if (!C) return; const due = cart.filter(i => i.shop === C.shop), total = cartTotal(C.shop), S_ = SHOPS[C.shop];
  if (!due.length) return;
  if (availableWallet() < total) { say(C, `เงินไม่พอ${pol(C)}`, 4); $('pay').querySelector('.staff').textContent = `เงินในเกมที่ใช้ได้ไม่พอ ขาดอีก ฿${(total - availableWallet()).toLocaleString()}`; return; }
  const nextBag = { ...bag }, nextWallet = wallet - total;
  for (const i of due) nextBag[i.key] = [(nextBag[i.key]?.[0] || 0) + 1, String(i.t).slice(0, 120), i.img, i.pr];
  try {
    commitMarketJournal(localStorage, { wallet: nextWallet, bag: nextBag, bbspent: +(localStorage.getItem('bbspent') || 0) + total });
  } catch {
    $('pay').querySelector('.staff').textContent = 'บันทึกการชำระเงินไม่ได้ โหลดหน้าใหม่เพื่อตรวจสอบ';
    $('pay').querySelector('[data-g=paynow]').disabled = true;
    return;
  }
  wallet = nextWallet; Object.assign(bag, nextBag); showWallet(false);
  for (const i of due) cart.splice(cart.indexOf(i), 1);
  window.__market?.inventoryChanged();
  const boxes = due.filter(i => i.zone).length;
  checkoutBox = due.find(i => i.zone)?.zone ?? null;
  carrying = C.shop; if (guide?.till) endGuide(); updateHand(); showCart(); showCtx();
  const bagImg = S_.img || drawBag(C.shop).toDataURL();
  say(C, `ห่อใส่ถุงให้นะ${pol(C)}`, 2.5); C.wrapT = 1.6;
  $('pay').innerHTML = `<div class="pbox"><div class="phead" style="background:${esc(S_.col)};color:${esc(S_.ink)}"><b>${esc(S_.en)}</b> ${esc(S_.th)}</div>
    <p class="staff">🧑‍💼 พนักงานกำลังห่อของใส่${S_.bag === 'paper' ? 'ถุงกระดาษ' : 'ถุงพลาสติก'}ของร้าน…</p>
    <div class="wrap"><div class="fly">${due.filter(i=>i.img).slice(0, 8).map((i, k) => `<img src="${esc(safeURL(i.img))}" alt="" referrerpolicy="no-referrer" style="animation-delay:${k * 0.18}s">`).join('')}</div><img class="sbag" src="${esc(bagImg)}" alt="ถุงของร้าน"></div>
    <p class="ptot done" hidden>✓ จ่ายแล้ว ฿${total.toLocaleString()} · เหลือ ฿${wallet.toLocaleString()} · ของ${due.length} ชิ้นอยู่ในกระเป๋า 🎒 · ถือถุงของร้านออกไปได้เลย${pol(C)}</p>
    <div class="pbtn done" hidden>${boxes ? `<button data-g="openbox">🎁 เปิดกล่องสุ่มเลย (${boxes} กล่อง)</button>` : ''}<button data-g="payx">✓ ขอบคุณ${touchOn ? '' : ' (E)'}</button></div></div>`;
  setTimeout(() => { if (payC !== C) return; $('pay').querySelectorAll('.done').forEach(e => { e.hidden = false; }); $('pay').querySelector('.staff').textContent = `🧑‍💼 พนักงาน: “ขอบคุณที่อุดหนุนนะ${pol(C)} 🙏”`; say(C, `ขอบคุณที่อุดหนุน${pol(C)} 🙏`, 4); }, 1900);
}
// blind boxes are opened after paying (at the till, or later from the bag)
function openNextBox(zone) {
  const k = zone ? 'x' + zone : Object.keys(bag).find(k => k[0] === 'x'); if (!k || !bag[k]) return false;
  return buyBox(k.slice(1));
}
const boxesLeft = () => Object.keys(bag).filter(k => k[0] === 'x').reduce((a, k) => a + bag[k][0], 0);
// what is in my hand: the thing I am taking to the till, else the shop bag I just paid for, else what I chose to show from my bag
let showing = localStorage.getItem('showing'); if (showing && !bag[showing]) showing = null;
let carrying = null;   // shop id of the bag I walk out with
let courtMeal = null;
const COURT_PORTION = 'court.portion';
scene.add(camera);
const handMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.01), handMat);
hand.position.set(0.17, -0.13, -0.42); hand.rotation.set(0.15, -0.35, 0); hand.visible = false; hand.renderOrder = 50; camera.add(hand);
let handBag = null;
function labelTex(t) { const c = document.createElement('canvas'); c.width = 256; c.height = 352; const g = c.getContext('2d'); g.fillStyle = '#6b3f2a'; g.fillRect(0, 0, 256, 352);
  g.fillStyle = '#fff'; g.font = '600 24px "Leelawadee UI",sans-serif'; g.textAlign = 'center'; const w = String(t).split(' '); let line = '', y = 60;
  for (const x of w) { if (g.measureText(line + x).width > 220) { g.fillText(line, 128, y); y += 32; line = ''; } line += x + ' '; } g.fillText(line, 128, y); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }
let handKey = null;
const handWant = () => courtMeal ? null : carrying ? 'g' + SHOP_IDS.indexOf(carrying) : cart.length ? cart[cart.length - 1].key : showing;
function updateHand() {
  const key = handWant(); if (key === handKey) return; handKey = key;
  if (handMat.map && handMat.map !== hand.userData.atlas) handMat.map.dispose(); handMat.map = null; hand.userData.atlas = null; hand.visible = false; hand.userData.on = false;
  if (handBag) { camera.remove(handBag); handBag.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); }); handBag = null; }
  if (!key) return;
  if (key[0] === 'g') { handBag = shopBagMesh(carrying, 0.55); handBag.position.set(0.2, -0.31, -0.5); handBag.rotation.set(0.1, -0.5, 0); handBag.traverse(o => { if (o.material) { o.renderOrder = 50; [].concat(o.material).forEach(m => { m.depthTest = false; }); } }); camera.add(handBag); return; }
  const src = cart.find(i => i.key === key) || (bag[key] && { t: bag[key][1], img: bag[key][2] }); if (!src) return;
  if(/^c1[0-9]{6}$/.test(key))src.img=courtProductPhoto(key);
  const n = +key.slice(1); hand.userData.on = true; hand.visible = !(held && !held.carry);
  if (key[0] === 'b') { const tx = coverTex(n); hand.userData.atlas = tx; handMat.map = tx || labelTex(src.t); hand.scale.set(1, 1, 1); }
  else { hand.scale.set(1.3, 0.93, 1); handMat.map = labelTex(src.t); if (src.img) texLoader.load(src.img, tx => { if (handKey !== key) return tx.dispose(); handMat.map.dispose(); tx.colorSpace = THREE.SRGBColorSpace; handMat.map = tx; handMat.needsUpdate = true; }); }
  handMat.needsUpdate = true;
}
function setShowing(key) { showing = key && bag[key] ? key : null; showing ? localStorage.setItem('showing', showing) : localStorage.removeItem('showing'); if (showing) carrying = null; updateHand(); }
updateHand();
function toggleCollection() {   // the bag (I / 🎒)
  const el = $('bbcol'); if (el.style.display === 'block') { el.style.display = 'none'; return; }
  if (controls.isLocked) toggleMouse();
  const keys = Object.keys(bag), total = keys.reduce((a, k) => a + bag[k][0], 0);
  const portion = loadJSON(COURT_PORTION, null);
  el.innerHTML = `<header><b>กระเป๋าของฉัน</b><span>${total} ชิ้น</span><button aria-label="ปิดกระเป๋า" data-g="colx">✕</button></header>
    <div class="funds59">คงเหลือ ฿${availableWallet().toLocaleString()} · ใช้ไป ฿${(+localStorage.getItem('bbspent') || 0).toLocaleString()}</div>
    ${keys.length > 6 ? '<input class="bag-filter62" type="search" placeholder="กรองของในกระเป๋า…" aria-label="กรองของในกระเป๋า">' : ''}
    ${portion ? `<p>${esc(portion.name || 'อาหารที่เปิดแล้ว')} · เหลือ ${portion.bites}/5 <button data-g="courtmeal:${esc(portion.key)}">${courtMeal ? 'เก็บไว้กินต่อ' : 'หยิบมากินต่อ'}</button></p>` : ''}
    <div class="cgrid">${keys.length ? keys.map(k => { const [c, t, img] = bag[k]; const photo = /^c1[0-9]{6}$/.test(k)?courtProductPhoto(k):(img && safeURL(img)); return `<div data-name="${esc(t.toLowerCase())}" title="${esc(t)}">${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<div class="bag-item-placeholder" aria-hidden="true">🛍</div>'}${c > 1 ? `<i>×${c}</i>` : ''}<span>${k[0] === 'b' ? '📖 ' : k[0] === 'x' ? '🎁 ' : ''}${esc(t.slice(0, 40))}</span>${cityLife.wearable(k)?'<button data-g="wear:'+esc(k)+'">ลองสวม</button>':''}${k[0] === 'x'
        ? `<button class="hold" data-g="open:${esc(k.slice(1))}">🎁 เปิดกล่อง</button>` : isCourtConsumable(k)
          ? `<button class="hold" data-g="courtmeal:${esc(k)}">🥡 หยิบกิน/ดื่ม</button>`
          : `<button class="hold${showing === k ? ' on' : ''}" data-g="show:${esc(k)}">${showing === k ? '✓ ถืออยู่ (กดเพื่อเก็บ)' : '✋ ถือโชว์'}</button>`}</div>`; }).join('')
      : '<p class="empty59"><strong>ยังไม่มีของในกระเป๋า</strong>เลือกหนังสือหรือสินค้าแล้วชำระเงินที่เคาน์เตอร์<br>ของที่ซื้อจะมาอยู่ที่นี่</p>'}</div>
    <small>${total ? 'เพื่อนในห้องเห็นของที่ถือ'+(touchOn ? '' : ' · H เพื่อเก็บ') : ''}</small>`;
  const filterInput = el.querySelector('.bag-filter62');
  if (filterInput) {
    filterInput.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') toggleCollection(); });
    filterInput.addEventListener('input', () => {
      const q = filterInput.value.trim().toLowerCase();
      for (const card of el.querySelectorAll('.cgrid > div')) {
        card.style.display = !q || (card.dataset.name || '').includes(q) ? '' : 'none';
      }
    });
  }
  el.style.display = 'block';
}
// staff: face the shop, turn to a visitor who comes close, say hello once in a while; hidden on other floors
const _sv = new THREE.Vector3();
let staffLast = 0;
(function staffLoop(t) {
  requestAnimationFrame(staffLoop);
  if (document.hidden || contextLost) { staffLast = t; return; }
  const p = camera.position, dt = Math.min((t - staffLast) / 1000 || 0.016, 0.05); staffLast = t;
  for (const C of COUNTERS) {
    if(C.shop==='sky57'&&p.x>=560){
      const bay=cityLife.sky.bay(p.x);
      if(bay<3||bay>=cityLife.sky.names.length||district.active){C.fig.visible=false;continue}
      C.sx=C.x=cityLife.sky.center(bay);C.fig.position.x=C.sx;
    }
    const same = (!C.avenue||!district.active)&&Math.abs(C.fz - curFZ) < 0.5, d = Math.hypot(C.sx - p.x, C.sy + p.z); C.fig.visible = same && d < 18; if (!C.fig.visible) continue;
    let want = C.fig.userData.face0;
    if (d < 5) { want = Math.atan2(-(p.x - C.sx), -(p.z + C.sy)); if (d < 3.2 && t - C.greet > 45000) { C.greet = t; say(C, `สวัสดี${pol(C)} ยินดีต้อนรับ${cart.some(i => i.shop === C.shop) ? ' · จ่ายเงินที่นี่ได้เลย' : ''}`); } }
    let dy = want - C.fig.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); C.fig.rotation.y += dy * (1 - Math.exp(-dt * 5));
    C.fig.userData.appear?.();
    if(C.wrapT>0){C.wrapT-=dt;C.fig.userData.pack(C.wrapT>0)}
    if (C.say && (C.sayT -= dt) <= 0) { C.fig.remove(C.say); C.say.material.map.dispose(); C.say.material.dispose(); C.say = null; }
  }
})(0);
document.addEventListener('click', e => {
  const g = e.target.closest?.('[data-g]')?.dataset.g; if (!g) return; e.stopPropagation();
  if (g === 'direct' && prodSel?.model) buyProd(true);
  else if (g === 'buy' && prodSel?.zone) buyProd();
  else if (g === 'again') openNextBox(gacha.zone) || openNextBox();
  else if (g === 'close') closeGacha();
  else if (g === 'col') { closeGacha(); toggleCollection(); }
  else if (g === 'colx') toggleCollection();
  else if (g === 'paynow') payNow();
  else if (g === 'payx') closePay();
  else if (g === 'openbox') { closePay(); if (checkoutBox) openNextBox(checkoutBox); }
  else if (g === 'cartx') { cart.length = 0; if (guide?.till) endGuide(); updateHand(); showCart(); flash('วางของคืนชั้นแล้ว'); }
  else if (g.startsWith('open:')) { toggleCollection(); openNextBox(g.slice(5)); }
  else if (g === 'bookbuy') buyBook();
  else if(g.startsWith('wear:')&&bag[g.slice(5)]&&cityLife.wearable(g.slice(5))){toggleCollection();cityLife.wear(g.slice(5))}
  else if (g === 'pbuy') buyProd();
  else if (g.startsWith('courtmeal:')) toggleCourtMeal(g.slice(10)).catch(showCourtError);
  else if (g.startsWith('show:')) {
    const k = g.slice(5);
    if (courtMeal) toggleCourtMeal(courtMeal.key).catch(showCourtError);
    setShowing(showing === k ? null : k); toggleCollection(); toggleCollection();
  }
}, true);
// the visitor's own local time, like the clock above a mall corridor
const tickClock = () => { const d = new Date(); $('clock').textContent = '🕒 ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น. · ' + d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' }); };
tickClock(); setInterval(tickClock, 5000);
const STALL_TH = { fc0: 'ข้าวมันไก่', fc1: 'ก๋วยเตี๋ยวเรือ', fc2: 'ผัดไทย · หอยทอด', fc3: 'ข้าวขาหมู', fc4: 'ส้มตำ · ไก่ย่าง', fc5: 'ราเมงญี่ปุ่น', fc6: 'ข้าวแกง', fc7: 'เครื่องดื่ม · ขนมหวาน', cafe: 'คาเฟ่ BEAN & LEAF' };
// backlit menu boards over each food-court stall: every dish with its photo and price (drawn once into a canvas)
async function menuBoard(st) {
  const list = (plan60.food[st.name]||[]).map(i=>FOOD[st.name]?.[i]).filter(Boolean);
  const kM = TOUCH ? 0.5 : 1;
  const rotY = (st.rot != null ? st.rot : 0) - Math.PI; // faces inward toward bookstore center
  const title=document.createElement('canvas');title.width=1024*kM;title.height=128*kM;
  const pen=title.getContext('2d'); pen.scale(kM, kM);
  pen.fillStyle='#17322c';pen.fillRect(0,0,1024,128);
  pen.fillStyle='#ffe4ad';pen.textAlign='center';pen.font='bold 64px Tahoma';
  const hdrTxt = st.name === 'cafe' ? '☕  BEAN & LEAF คาเฟ่' : '0'+(+st.name.slice(-1)+1)+'   /   '+(STALL_TH[st.name]||st.label||st.name);
  pen.fillText(hdrTxt,512,84,940);
  const heading=new THREE.CanvasTexture(title);heading.colorSpace=THREE.SRGBColorSpace;
  releaseCPUAfterUpload(heading);
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(4.14,.515),new THREE.MeshBasicMaterial({map:heading,side:THREE.DoubleSide}));
  panel.position.copy(B(st.hdr_x ?? ((st.x0+st.x1)/2), st.hdr_y ?? -37.065, st.hdr_z ?? 3.45));panel.rotation.y=rotY;scene.add(panel);
  if (!list.length || st.name === 'cafe') return;
  const W = 2048, H = 486, c = document.createElement('canvas'); c.width = Math.round(W * kM); c.height = Math.round(H * kM); const g = c.getContext('2d'); g.scale(kM, kM);
  const F = '"Leelawadee UI","Segoe UI",sans-serif';
  g.fillStyle = '#fbf4e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#7a2a16'; g.fillRect(0, 0, W, 64);
  g.fillStyle = '#fff6e0'; g.font = `700 40px ${F}`; g.textBaseline = 'middle'; g.fillText(st.tenant?esc(st.tenant)+' · เมนูจำลอง':STALL_TH[st.name] || st.name, 24, 34);
  g.font = `500 24px ${F}`; g.textAlign = 'right'; g.fillText('สั่งที่เคาน์เตอร์ · กด C', W - 24, 34); g.textAlign = 'left';
  const imgs = await Promise.all(list.slice(0, 10).map(d => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = d.img; })));
  list.slice(0, 10).forEach((d, i) => {
    const cw = W / 5, ch = (H - 64) / 2, x = (i % 5) * cw, y = 64 + Math.floor(i / 5) * ch, pw = 190, ph = ch - 24;
    g.fillStyle = i % 2 ? '#f3e7d0' : '#f8eedb'; g.fillRect(x + 6, y + 6, cw - 12, ch - 12);
    const im = imgs[i];
    if (im) { const s = Math.max(pw / im.naturalWidth, ph / im.naturalHeight), sw = pw / s, sh = ph / s; g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x + 12, y + 12, pw, ph); im.onload = im.onerror = null; }
    g.fillStyle = '#2b1a10'; g.font = `600 30px ${F}`;
    const words = d.n.split(' '); let line = '', ly = y + 44;
    for (const w of [...words]) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > cw - pw - 36 && line) { g.fillText(line, x + pw + 22, ly, cw - pw - 36); ly += 36; line = w; } else line = t; }
    g.fillText(line, x + pw + 22, ly, cw - pw - 36);
    g.fillStyle = '#b5401b'; g.font = `700 38px ${F}`; g.fillText('฿' + d.p, x + pw + 22, y + ch - 40);
    g.fillStyle = '#7a2a16'; g.font = `600 22px ${F}`; g.fillText(String((i + 1) % 10), x + cw - 34, y + 30);
  });
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = Math.min(8, Q.aniso || 4);
  releaseCPUAfterUpload(tx);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.95), new THREE.MeshBasicMaterial({ map: tx, color: 0xe8e2d8, side: THREE.DoubleSide }));
  board.position.copy(B(st.board_x ?? ((st.x0+st.x1)/2), st.board_y ?? -37, st.board_z ?? 2.55)); board.rotation.y = rotY; scene.add(board);
}
let _menuBoardsBuilt = !TOUCH;
if (!TOUCH) for (const st of STALLS) menuBoard(st);
// end caps handed to another zone still carry the old header baked into room.glb: cover it with the new zone's name
for (const f of LAY.fixtures) if (f.moved && f.t === 'endcap') {
  const eK = TOUCH ? 0.75 : 1;
  const c = document.createElement('canvas'); c.width = Math.round(512 * eK); c.height = Math.round(290 * eK); const g = c.getContext('2d'), th = ZONE_TH[f.zone] || f.zone; g.scale(eK, eK);
  g.fillStyle = '#170d07'; g.fillRect(0, 0, 512, 290); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${th.length < 12 ? 76 : 54}px "Leelawadee UI","Segoe UI",sans-serif`; g.fillText(th, 256, 145, 480);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = Math.min(8, Q.aniso || 4);
  releaseCPUAfterUpload(tx);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.425), new THREE.MeshBasicMaterial({ map: tx, color: 0xdddddd }));
  const cx = Math.cos(f.rz), cy = Math.sin(f.rz);
  m.position.copy(B(f.x - cx * 0.14, f.y - cy * 0.14, 2.02 + (f.z0 || 0))); m.rotation.y = Math.atan2(-cx, cy); scene.add(m);
}
function openMenu(st) {
  if (controls.isLocked) toggleMouse();
  menuOpen = st; const list = (plan60.food[st.name]||[]).map(i=>FOOD[st.name]?.[i]).filter(Boolean);
  $('menu').innerHTML = `<b>${st.tenant?esc(st.tenant)+' · \u0e40\u0e21\u0e19\u0e39\u0e08\u0e33\u0e25\u0e2d\u0e07':STALL_TH[st.name] || st.name}</b> <span class="wal">เงินในเกม ฿${wallet} (เงินสมมุติ)</span>
    <div class="cards">${list.map((d, i) => `<button class="card" data-o="${i}"><img src="${esc(d.img)}" alt="" referrerpolicy="no-referrer"><span>${touchOn ? '' : `<kbd>${(i + 1) % 10}</kbd> `}${esc(d.n)}</span><em>฿${d.p}</em></button>`).join('')}</div>
    <small>${touchOn ? 'แตะเมนูเพื่อสั่ง' : 'กดเลขเพื่อสั่ง · C ปิด'} · ภาพ: Wikimedia Commons (${[...new Set(list.map(d => d.lic).filter(Boolean))].join(', ')})</small><button class="close" data-o="x">✕</button>`;
  $('menu').style.display = 'block';
}
function closeMenu() { menuOpen = null; $('menu').style.display = 'none'; }
$('menu').addEventListener('click', e => { const o = e.target.closest('[data-o]')?.dataset.o; if (o === 'x') closeMenu(); else if (o != null) order(+o); });
const plateMat = finishSurface(lit(new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.25 })), 'stone');
function foodMenuItem(stall, index) {
  if (stall === 'court' && isCourtConsumable(index)) {
    const item = getCourtProduct(index);
    return item ? { n: item.name, p: item.price, img: item.image, d: item.kind === 'drink' } : undefined;
  }
  return typeof stall === 'string' && Object.hasOwn(FOOD, stall) && Number.isInteger(index) ? FOOD[stall][index] : undefined;
}
function foodTablePosition(i) {
  if (!Number.isInteger(i) || !SEATS[i]) return null;
  const [x, y, a, z = 0] = SEATS[i];
  return B(x + Math.cos(a) * 0.42, y + Math.sin(a) * 0.42, z + 0.775);
}
function foodMesh(stall, index) {
  const dish = foodMenuItem(stall, index);
  if (!dish) return null;
  const g = new THREE.Group();
  g.name = dish.d ? 'Food court drink' : 'Food court plate';
  const top = new THREE.MeshStandardMaterial({ color: dish.d ? 0x815a3c : 0xc39862, roughness: 0.63 });
  if (dish.d) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.034, 0.133, 20), plateMat);
    g.add(cup);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.003, 7, 24), plateMat);
    rim.rotation.x = -Math.PI / 2; rim.position.y = 0.066; g.add(rim);
  } else {
    const profile = [[0, 0], [.105, 0], [.127, .008], [.150, .027], [.147, .033], [.126, .023], [.100, .013], [0, .013]]
      .map(([r, h]) => new THREE.Vector2(r, h - .014));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 32), plateMat));
  }
  const portion = new THREE.Mesh(new THREE.CircleGeometry(dish.d ? .043 : .111, 28), top);
  portion.rotation.x = -Math.PI / 2;
  portion.position.y = dish.d ? .063 : .014;
  g.add(portion);
  g.userData.portion = portion;
  if(dish.img)texLoader.load(dish.img, tx => {
    if (g.userData.disposed) return tx.dispose();
    tx.colorSpace = THREE.SRGBColorSpace;
    top.color.set(0xffffff); top.map = tx; top.needsUpdate = true;
  }, undefined, () => {});
  return g;
}
function foodPortion(g, bites) {
  g.userData.portion.scale.setScalar(.35 + .65 * bites / 5);
}
function disposeFoodMesh(g) {
  g.removeFromParent();
  g.userData.disposed = true;
  g.traverse(o => {
    o.geometry?.dispose();
    if (o.material && o.material !== plateMat) { o.material.map?.dispose(); o.material.dispose(); }
  });
}
function order(i) {
  const stall = menuOpen?.name;i=plan60.food[stall]?.[i];const d=foodMenuItem(stall,i); if (!d) return;
  if (availableWallet() < d.p) { flash('เงินในเกมที่ใช้ได้ไม่พอ'); return; }
  const nextWallet = wallet - d.p;
  if (!safeSet('wallet', nextWallet)) { flash('บันทึกยอดเงินไม่สำเร็จ'); return; }
  wallet = nextWallet; showWallet(false); closeMenu();
  if (food) dropFood();
  if (courtMeal) toggleCourtMeal(courtMeal.key).catch(showCourtError);
  const g = foodMesh(stall, i);
  scene.add(g); food = { stall, index: i, name: d.n, bites: 5, g };
  flash(`ได้ ${d.n} แล้ว · กด ${touchOn ? '😋' : 'C'} เพื่อกิน`);
}
function dropFood() { disposeFoodMesh(food.g); food = null; }
function eat() { if (--food.bites <= 0) { flash(`อร่อย! ${food.name} หมดแล้ว 😋`); dropFood(); } else foodPortion(food.g, food.bites); }
const withRetailLedger = task => navigator.locks ? navigator.locks.request('bookstore-market-ledger', task) : Promise.resolve().then(task);
const showCourtError = error => { console.warn(error); flash('โหลดหรือบันทึกสินค้าไม่สำเร็จ ลองอีกครั้ง'); };

function setCourtMeal(portion) {
  if (courtMeal) disposeFoodMesh(courtMeal.g);
  courtMeal = null;
  if (portion?.equipped) {
    if (food) dropFood();
    const g = foodMesh('court', portion.key);
    if (g) {
      g.position.set(-0.17, -0.23, -0.43);
      foodPortion(g, portion.bites);
      camera.add(g);
      courtMeal = { ...portion, g };
    }
  }
  updateHand();
}

async function toggleCourtMeal(key) {
  if (!isCourtConsumable(key)) return;
  const product = await resolveCourtProduct(key);
  if(!product)return;
  await withRetailLedger(() => {
    recoverMarketJournal(localStorage);
    const saved = loadJSON(COURT_PORTION, null);
    if (saved && saved.key !== key) return flash('กินหรือดื่มรายการที่เปิดไว้ให้หมดก่อน');
    const portion = saved ? { ...saved, equipped: !saved.equipped } :
      { key, name: product.name, bites: 5, equipped: true };
    if (!settleMarket({ change: 0, key: saved ? undefined : key, changes: { [COURT_PORTION]: portion } })) return;
    setCourtMeal(portion);
    if ($('bbcol').style.display === 'block') toggleCollection();
    flash(portion.equipped ? 'ถือแล้ว · กดปุ่มกินหรือดื่ม' : 'เก็บไว้กินต่อแล้ว');
  });
}

function eatCourtMeal() {
  const key = courtMeal?.key;
  withRetailLedger(() => {
    recoverMarketJournal(localStorage);
    const saved = loadJSON(COURT_PORTION, null);
    if (!saved?.equipped || saved.key !== key) return;
    const portion = saved.bites > 1 ? { ...saved, bites: saved.bites - 1 } : null;
    commitMarketJournal(localStorage, { [COURT_PORTION]: portion });
    if (portion && courtMeal?.key === key) {
      courtMeal.bites = portion.bites;
      courtMeal.sipAt = performance.now();
      foodPortion(courtMeal.g, portion.bites);
    } else {
      setCourtMeal(null);
      flash(saved.name + ' หมดแล้ว');
    }
  }).catch(showCourtError);
}
let flashT; function flash(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(flashT); flashT = setTimeout(() => { el.style.opacity = 0; }, 3200); }

// ---------- marks: star a product; stars show over the shelf, on the map and in a list (friends see them too) ----------
const marks = loadJSON('marks7', []);   // [{ n, p: [x, y, z] three.js position of the item }]
const isMarked = n => marks.some(m => m.n === n);
function pinTex(col) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = col; g.strokeStyle = '#1c140d'; g.lineWidth = 4; g.beginPath();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 12 : 28, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePin(col) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTex(col), depthTest: false, transparent: true })); sp.renderOrder = 20; sp.scale.set(0.14, 0.14, 1); return sp; }
const myPins = new Map();
function syncPins() {
  for (const [n, sp] of myPins) if (!isMarked(n)) { scene.remove(sp); sp.material.map.dispose(); sp.material.dispose(); myPins.delete(n); }
  for (const m of marks) if (!myPins.has(m.n)) { const sp = makePin('#ffcf40'); sp.position.set(m.p[0], m.p[1] + 0.2, m.p[2]); scene.add(sp); myPins.set(m.n, sp); }
  safeSet('marks7', JSON.stringify(marks));
}
function toggleMark() {
  if (!held || held.it.n < 0) return; const n = held.it.n, i = marks.findIndex(m => m.n === n);
  if (i >= 0) marks.splice(i, 1); else marks.push({ n, p: held.from.p.toArray().map(v => +v.toFixed(2)) });
  syncPins(); infoPanel(); flash(i >= 0 ? 'เลิกมาร์คแล้ว' : '⭐ มาร์คไว้แล้ว — ดูรายการได้ที่ 🔖 / K');
}
async function toggleMarks() {
  const el = $('marks'); if (el.style.display === 'block') { el.style.display = 'none'; return; }
  await Promise.all(marks.map(m => ensureInfo(items[m.n]?.z)));
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px"><b>🔖 สินค้าที่มาร์คไว้ (${marks.length})</b><button type="button" data-close-marks="1" aria-label="ปิด">✕</button></div>` + (marks.length ? marks.map(m => { const it = items[m.n] || {};
    return `<div class="mk"><span>${esc((it.t || '').slice(0, 60))}</span><a href="${esc(safeURL(buyURL(it)))}" target="_blank" rel="noopener">🛒</a><button type="button" data-u="${m.n}">✕</button></div>`; }).join('') : '<p>ยังไม่มี — หยิบสินค้าแล้วกด ⭐ มาร์ค</p>')
    + `<small>ดาวสีทองบนแผนที่ (M) คือของที่มาร์ค · ดาวสีอื่นคือของที่เพื่อนมาร์ค</small>`;
  el.style.display = 'block';
}
$('marks').addEventListener('click', e => {
  if (e.target.dataset?.closeMarks) { $('marks').style.display = 'none'; return; }
  const u = e.target.dataset?.u; if (u == null) return;
  const idx = marks.findIndex(m => m.n === +u); if (idx < 0) return;
  marks.splice(idx, 1); syncPins(); $('marks').style.display = 'none'; toggleMarks();
});
syncPins();

// ---------- carry a book around (to a seat, to a friend) ----------
function carry(on) {
  if (!held || held.dir < 0) return; held.carry = on;
  $('info').style.display = on ? 'none' : 'block'; $('tPick').textContent = on ? '📖 ดู' : 'วาง';
  if (on) flash(`ถือ "${held.it.t.slice(0, 40)}" เดินได้แล้ว · ${touchOn ? 'แตะ 📖 ดู' : 'คลิก'} เพื่อเปิดดู`); else { camQ.copy(camera.quaternion); held.rx = held.ry = 0; }
}

// ---------- context action: sit / stand / climb / order / eat (C or the round button) ----------
function findCtx(x, y) {
  if(!fl&&!district.active&&x>=560)return cityLife.context(x,y);
  if (menuOpen) return { k: 'close', t: '✕ ปิดเมนู' };
  const mealAction = courtMeal && { k: 'court-eat', t: `😋 ${foodMenuItem('court', courtMeal.key)?.d ? 'ดื่ม' : 'กิน'} (${courtMeal.bites})` };
  if (sit && mealAction) return mealAction;
  if (sit) return food ? { k: 'eat', t: `😋 กิน (${food.bites})` } : { k: 'stand', t: '⬆ ลุก' };
  if (ladder) return { k: 'down', t: '⬇ ลงบันได' };
  const C = cart.length && atCounter(x, y); if (C) { const n = cart.filter(i => i.shop === C.shop).length; if (n) return { k: 'pay', C, t: `💳 จ่ายเงิน ${n} ชิ้น ฿${cartTotal(C.shop).toLocaleString()}` }; }
  if (lvl || inStair(x, y) || laneAt(x, y)) return null;
  if(food)return {k:'eat',t:'😋 '+food.name+' · กิน ('+food.bites+')'};
  if(mealAction)return mealAction;
  if(district.active){
    if(cart.length)return {k:'pay',C:COUNTERS.find(c=>c.shop===cart[0].shop),t:'ชำระสินค้าที่ถือ · '+cart.length+' ชิ้น'};
    return district.context(x,y);
  }
  if(!fl&&y< -5&&y> -21){
    const near=arcade53.shops.find(a=>Math.abs(x-a.x)<2.47&&Math.abs(y+a.z)<2.1);
    if(near?.products?.length)return {k:'court-shop',shop:near,t:near.name+' / 3F'};
  }
  if(gallery.active(x)){
    if(Math.abs(y+3)<3.25&&x< -102)return {k:'skyLift',t:'ลิฟต์ · เลือกชั้น'};
    const place=gallery.level>=4?tickets51.store(gallery.level,y):gallery.store(x,y);
    if((place?.id===101||place?.id===102)&&courtAtCounter(place)){
      const shop=place.id===101?'books':'annexab';
      if(cart.some(i=>i.shop===shop))return {k:'pay',C:COUNTERS.find(c=>c.shop===shop),t:'ชำระค่าหนังสือ'};
    }
    if(place&&courtAtCounter(place))return {k:'court-shop',shop:place,t:'เลือกซื้อ · '+place.name};
    if(gallery.level===6){
      const till=y< -3?'annexab':'books';
      if(cart.some(i=>i.shop===till)&&Math.abs(Math.abs(y+3)-22)<2&&Math.abs(Math.abs(x+85)-16)<3)
        return {k:'pay',C:COUNTERS.find(c=>c.shop===till),t:'ชำระเงิน'};
      if(Math.abs(y+3)>22.9&&Math.abs(x+85)<10.3)return {k:'rail',t:'ขึ้นบันไดราง · เลื่อนซ้ายขวาได้',s:Math.sign(y+3)};
    }
    return mealAction||null;
  }
  const annex = extension && fl === 0 && annexAt(x, y);
  if (!fl&&x>110){
    const bay=avenue.store(x,y);
    if(bay?.book&&bay.shelves)return {k:'books-annex',annex:{id:bay.book,title:bay.name,halls:bay.shelves,bay:true},t:'ค้นและหยิบทุกเล่มในโซนนี้'};
  }
  if (annex) return railContext(annex,x,y)||{ k: 'books-annex', annex, t: 'ดูแค็ตตาล็อกของร้าน' };
  if (showcase && Math.abs(floorZ - FLOORS[fl].z) < 0.4 && Math.hypot(x - liftLobby.x, y + liftLobby.z) < 1.42)
    return { k: 'lift', t: 'ขึ้นลิฟต์แก้ว' };
  const shop = showcase && courtRoomAt(x, y);
  if (shop && courtAtCounter(shop)) return { k: 'court-shop', shop, t: 'เคาน์เตอร์ · ' + shop.name };
  if (nearShowcase(x, y)) return { k: 'showcase', t: '🛍 เข้าร้านผู้เล่น' };
  const st = fl ? null : STALLS.find(s => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1); if (st && FOOD[st.name]) return { k: 'order', st, t: st.name === 'cafe' ? '☕ สั่ง' : '🍜 สั่ง' };
  let bi = -1, bd = 1.0; SEATS.forEach(([sx, sy, , sz = 0], i) => { const d = Math.hypot(sx - x, sy - y); if (sz === curFZ && d < bd) { bd = d; bi = i; } });
  if (bi >= 0) return { k: 'sit', i: bi, t: '🪑 นั่ง' };
  const L = !fl && LADDERS.find(L => Math.abs(x - L.x) < 0.7 && y > L.y0 && y < L.y1); if (L) return { k: 'climb', L, t: '🪜 ปีน' };
  return null;
}
function showCtx() {
  const p = camera.position; ctx = findCtx(p.x, -p.z);
  $('tAct').style.display = ctx ? 'block' : 'none'; if (ctx) $('tAct').textContent = ctx.t;
  $('ctx').textContent = ctx && !touchOn ? `C · ${ctx.t}` : '';
}
function doCtx() {
  showCtx(); if (!ctx) return; const p = camera.position;
  if(ctx.k==='life'){cityLife.show(ctx.page);return}
  if(ctx.k==='checkout57'){
    if(cart.some(i=>i.shop==='sky57'))openPay(COUNTERS.find(c=>c.shop==='sky57'));
    else flash('เลือกสินค้าที่ชั้นด้านข้างก่อน');
    return;
  }
  if (ctx.k === 'close') closeMenu();
  else if (ctx.k === 'eat') eat(); else if (ctx.k === 'stand') standUp(); else if (ctx.k === 'sit') doSit(ctx.i);
  else if (ctx.k === 'order') openMenu(ctx.st);
  else if (ctx.k === 'pay') openPay(ctx.C);
  else if (ctx.k === 'showcase') $('market-button').click();
  else if(ctx.k==='highRail'){
    ladder={L:ctx.L,h:1.6};vel.set(0,0,0);jumpT=-1;
    rollHigh(ctx.L,ctx.offset);face(ctx.L.r+Math.PI/2);
    flash('เดินหน้า/ถอยหลัง ขึ้นลง · ซ้าย/ขวา เลื่อนราง · แตะเล่มเพื่อหยิบ')
  }
  else if(ctx.k==='district')district.act(ctx);
  else if(ctx.k==='directory')openDirectory();
  else if(ctx.k==='skyLift'){
    const dialog=$('court-lift'),list=$('lift-floors');list.replaceChildren();
    gallery.floors.forEach((title,i)=>{
      const b=document.createElement('button');b.textContent=(i+1)+'F · '+title;b.disabled=gallery.level===i+1;
      b.onclick=async()=>{b.disabled=true;await gallery.interior(i+1);b.disabled=false;if(!dialog.open)return;dialog.close();gallery.level=i+1;fl=Math.max(0,2-i);floorZ=curFZ=(i-2)*5.6;
        vel.set(0,0,0);camera.position.set(-102.84,floorZ+curEye,3);face(0);showCtx()};
      list.append(b)
    });
    showStoreDialog(dialog);
  }
  else if(ctx.k==='rail'){
    ladder={L:{rail:true,s:ctx.s},h:1.6};vel.set(0,0,0);face(ctx.s*Math.PI/2);
    p.z=3-ctx.s*24.33;ladderMesh.visible=true;ladderMesh.rotation.set(0,ctx.s*Math.PI/2,0);
  }
  else if (ctx.k === 'lift') openCourtLift();
  else if (ctx.k === 'court-shop') openCourtShop(ctx.shop);
  else if (ctx.k === 'court-eat') eatCourtMeal();
  else if (ctx.k === 'books-annex') openAnnex(ctx.annex);
  else if (ctx.k === 'climb') { ladder = { L: ctx.L, h: 1.6 }; p.x = ctx.L.x; face(ctx.L.nx < 0 ? Math.PI : 0); ladderMesh.visible = true; ladderMesh.rotation.set(0,0,-ctx.L.nx*.08); flash('เดินหน้า/ถอยหลัง = ขึ้น/ลง · ซ้าย/ขวา = เลื่อนบันได'); }
  else if (ctx.k === 'down') { if(ladder.L.high)ladder.L.place(-4.04); ladder = null; eyeH = crouch ? 0.85 : 1.6; ladderMesh.visible = false; }
  showCtx();
}

const hallTitles = {
  books: 'ร้านหนังสือหลัก', manga: 'ร้านมังงะและการ์ตูน', hallC: 'ร้านหนังสือและมุมอ่าน',
  asia: 'Asia Books', food: 'ศูนย์อาหาร', restroom: 'ห้องน้ำ',
  sport: 'ร้านกีฬา', blindbox: 'ร้านกล่องสุ่ม', court: 'ลานคริสต์มาส', 'round-court': 'โถง 7 ชั้น'
};
function hallTitle(h) {
  return h.th || hallTitles[h.name] || h.name.replace(/^shop:|^fashion:/, '');
}

function showStoreDialog(dialog) {
  if (controls.isLocked) toggleMouse();
  resetTouch();
  vel.set(0, 0, 0);
  for (const k of Object.keys(keys)) keys[k] = false;
  dialog.showModal();
}

function courtStoreSign(shop) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 88;
  const g = canvas.getContext('2d');
  g.fillStyle = shop.color; g.fillRect(0, 0, 512, 88);
  g.fillStyle = '#fff8e9'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '600 43px sans-serif';
  g.fillText(shop.name, 256, 46, 460);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(shop.room.sign.width, 0.49), new THREE.MeshBasicMaterial({ map: tex }));
  mesh.position.copy(B(...shop.room.sign.position));
  mesh.rotation.y = shop.angle - Math.PI / 2;
  mesh.layers.set(1);
  return mesh;
}

async function openCourtShop(shop, selected) {
  const dialog = $('court-shop'), rows = $('court-shop-items'), balance = $('court-shop-balance');
  const setBalance = message => {
    balance.textContent = message + ' · เงินที่ใช้ได้ ฿' + availableWallet().toLocaleString();
  };
  $('court-shop-title').textContent = shop.name;
  rows.replaceChildren();
  setBalance('กำลังโหลดสินค้า');
  showStoreDialog(dialog);
  try {
    const products = selected ? [selected] : shop.products || counter60(await loadCourtProducts(shop.id),shop.id,shop.district?'district':gallery.active(camera.position.x)?'tickets':'circle');
    if (!dialog.open || $('court-shop-title').textContent !== shop.name) return;
    if(!products.length){setBalance('ยังไม่มีรูปสินค้าจริงสำหรับร้านนี้');return}
    const atCounter = courtAtCounter(shop);
    setBalance(atCounter ? 'ชำระด้วยเงินในเกม' : 'ชำระที่เคาน์เตอร์ในร้าน');
    const items = !selected && shop.selectedSku ? [...products].sort((a, b) =>
      Number(b.key === shop.selectedSku) - Number(a.key === shop.selectedSku)) : products;
    for (const item of items) {
      const line = document.createElement('div'), label = document.createElement('span');
      const photo = document.createElement(item.atlas!=null?'div':'img'), source = document.createElement('a');
      const buy = document.createElement('button'), meta = document.createElement('small');
      line.className = 'store-row court-product';
      if(item.atlas!=null){photo.style.width='78px';localPhoto57(photo,item.atlas);photo.style.aspectRatio='1';photo.style.height='auto'}
      else if(item.display||item.image&&!gallery.active(camera.position.x))photo.src=item.display||item.image;
      else photo.hidden=true; photo.alt = ''; photo.loading = 'lazy';
      label.textContent = [item.name, item.vendor || item.counter].filter(Boolean).join(' · ');
      meta.textContent = (item.verifiedPrice ? 'ราคาอ้างอิงที่ตรวจพบ' : 'ราคาในเกมโดยประมาณ') +
        (item.imageGenerated || item.imageIllustrative ? ' · ภาพประกอบ' : '');
      if(shop.id===901)meta.textContent='ราคาเริ่มต้น Apple ไทย · ยังไม่ยืนยันสต็อกสาขา';
      if(item.dishPhoto||shop.id>=902&&shop.id<=912)meta.textContent='ราคาในโลกจำลอง · ภาพถ่ายเมนูนี้จากแหล่งอื่น ยังไม่ยืนยันจานของสาขา';
      if(item.atlas!=null)meta.textContent='ภาพจากแค็ตตาล็อก • ยังไม่ยืนยันสต็อกสาขา';
      source.href = item.source; source.target = '_blank'; source.rel = 'noopener'; source.textContent = 'แหล่งข้อมูล';
      buy.type = 'button';
      buy.textContent = (atCounter ? 'ซื้อ ฿' : 'เลือก ฿') + item.price.toLocaleString();
      buy.onclick = async () => {
        if (!atCounter) {
          shop.selectedSku = item.key;
          dialog.close();
          if(gallery.active(camera.position.x)){flash('เดินต่อไปที่เคาน์เตอร์ด้านในร้าน');return}
          guideToPoint(shop.name + ' · เคาน์เตอร์', B(...shop.room.counter, shop.z + 1.1), fl, 'courtCheckout');
          flash('เลือกรายการแล้ว · ไปชำระที่เคาน์เตอร์ในร้าน');
          return;
        }
        buy.disabled = true;
        try {
          await withRetailLedger(() => {
            if (!courtAtCounter(shop) || !dialog.open) return;
            recoverMarketJournal(localStorage);
            const current = +(localStorage.getItem('wallet') ?? wallet);
            if (current - reservedFunds(localStorage) < item.price) return setBalance('เงินในเกมที่ใช้ได้ไม่พอ');
            if (!settleMarket({ change: -item.price, key: item.key, item: [item.name, item.image, item.price] }))
              return setBalance('ชำระไม่สำเร็จ');
            if (shop.selectedSku === item.key) shop.selectedSku = null;
            if (guide?.courtCheckout) endGuide();
            window.__market?.inventoryChanged();
            setBalance('ซื้อแล้ว · เปิดกระเป๋าเพื่อหยิบใช้');
            if(isCourtConsumable(item.key)&&!courtMeal&&!food){dialog.close();setTimeout(()=>toggleCourtMeal(item.key).catch(showCourtError),0)}
          });
        } catch (error) {
          console.warn(error);
          setBalance('บันทึกรายการไม่ได้');
        } finally {
          buy.disabled = !courtAtCounter(shop);
        }
      };
      label.append(meta,source);
      if(item.credit){
        for(const [url,text] of [[item.photoSource||item.source,item.credit],[item.license,item.rights]]){
          const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=text;label.append(' · ',a)
        }
      }
      line.append(photo);
      line.append(label,buy); rows.append(line);
    }
  } catch (error) {
    console.warn(error);
    if (dialog.open) setBalance('โหลดสินค้าไม่สำเร็จ ปิดแล้วเปิดอีกครั้ง');
  }
}

function holdingShopBag(shop) {
  carrying = shop;
  updateHand();
}

async function bookJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Book data HTTP ' + response.status);
  return response.json();
}
function loadAnnex(a) {
  return a.load ??= getBooks55(a.id).then(cases=>{
    const make=({x,y,turn},index)=>galleryBookcase({...cases[index],x,y,turn,plan:bookPlan,geo:box,loader:texLoader,shop:a,
      decorate:(material,print)=>lit(material,print,true,annexLights)});
    a.halls=a.stands.map(make);
    extension.scene.add(...a.halls);
    for(const [i,shelf] of a.halls.slice(0,8).entries()){
      shelf.userData.archive=[];
      for(let tier=1;tier<bookPlan.tiers;tier++){
        const upper=make(a.stands[i],12+8*(tier-1)+i);
        upper.position.y = tier * bookPlan.tierHeight;
        upper.name = shelf.name+' archive '+tier;
        shelf.userData.archive.push(upper);
        extension.scene.add(upper);
      }
    }
    return a.books=cases.slice(0,28).flatMap(r=>r.books);
  }).catch(err => {
    a.load = null;
    a.retryAt = performance.now() + 15_000;
    throw err;
  });
}
function annexHit(ray){
  const a=annexAt(camera.position.x,-camera.position.z);
  if(!a?.books)return;
  const candidates=[];
  for(const [i,mesh] of a.halls.entries()){
    const {x,y,turn}=a.stands[i],r=turn*Math.PI/2;
    if((camera.position.x-x)*Math.sin(r)+(camera.position.z+y)*Math.cos(r)<.24)continue;
    for(const m of [mesh,...(mesh.userData.archive||[])])
      if(m.visible&&ray.ray.intersectsBox(_box.copy(m.boundingBox).translate(m.position)))candidates.push(m)
  }
  const hit=ray.intersectObjects(candidates,false)[0];
  if(hit)return {mesh:hit.object,i:hit.instanceId,slot:hit.object.userData.slots[hit.instanceId]}
}
let annexPage = 0, annexDialogStore = null;
function renderAnnex() {
  const a = annexDialogStore, results = $('annex-results'), summary = $('annex-summary'), next = $('annex-next');
  if (!a?.books) return;
  const words = norm($('annex-query').value).split(' ').filter(Boolean);
  const matches = words.length ? a.books.filter(book => words.every(word => book.query.includes(word))) : a.books;
  const last = (annexPage + 1) * 24;
  summary.textContent = matches.length ? 'พบ ' + matches.length.toLocaleString() + ' จากแค็ตตาล็อกออนไลน์ · ราคาใช้ในเกม' : 'ไม่พบรายการ';
  results.replaceChildren();
  for (const book of matches.slice(annexPage * 24, last)) {
    const line = document.createElement('div'), title = document.createElement('span'), buy = document.createElement('button'), source = document.createElement('a');
    line.className = 'store-row'; title.textContent = book.title;
    const img = new Image(); img.src = book.image; img.alt = '';
    img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.style.cssText = 'width:38px;height:48px;object-fit:contain';
    line.append(img);
    source.href = safeURL(book.url); source.target = '_blank'; source.rel = 'noopener noreferrer';
    source.textContent = 'เว็บร้าน'; source.style.display = 'block'; title.append(source);
    if (book.stock === 'OUT_OF_STOCK') {
      const note = document.createElement('small');
      note.textContent = 'เว็บร้านระบุว่าสินค้าหมด · ซื้อจำลองในเกมได้';
      title.append(note);
    }
    const take=document.createElement('button');take.textContent='หยิบดู';
    take.onclick=()=>{
      for(const mesh of a.halls.flatMap(m=>[m,...(m.userData.archive||[])])){
        const i=mesh.userData.slots.findIndex(v=>v.it.book===book);
        if(i<0)continue;
        $('annex-books').close();
        pickUp({mesh,i,slot:mesh.userData.slots[i]});return;
      }
    };
    title.append(take);
    if(a.bay){line.append(title);results.append(line);continue}
    buy.type = 'button'; buy.textContent = 'ซื้อ ฿' + book.price.toLocaleString();
    buy.onclick = () => {
      if (availableWallet() < book.price) return flash('เงินในเกมที่ใช้ได้ไม่พอ');
      try {
        if (!settleMarket({ change: -book.price, key: book.key, item: [book.title, book.image, book.price] })) return;
        holdingShopBag('annex' + a.id); window.__market?.inventoryChanged();
        summary.textContent = 'ซื้อแล้ว · ถือถุงของร้าน · เงินที่ใช้ได้ ฿' + availableWallet().toLocaleString();
      } catch { summary.textContent = 'บันทึกไม่สำเร็จ กรุณาโหลดใหม่เพื่อตรวจสอบ'; }
    };
    line.append(title, buy); results.append(line);
  }
  next.hidden = last >= matches.length;
  if (annexPage && next.hidden) {
    next.hidden = false; next.textContent = 'กลับหน้าแรก';
    next.onclick = () => { annexPage = 0; renderAnnex(); };
  } else {
    next.textContent = 'ดูรายการถัดไป';
    next.onclick = () => { annexPage++; renderAnnex(); };
  }
}
$('annex-query').addEventListener('input', () => { annexPage = 0; renderAnnex(); });
function openAnnex(a) {
  const dialog = $('annex-books');
  annexDialogStore = a; annexPage = 0;
  $('annex-title').textContent = a.title;
  $('annex-query').value = '';
  $('annex-summary').textContent = 'กำลังโหลดแค็ตตาล็อก…';
  $('annex-results').replaceChildren();
  $('annex-next').hidden = true;
  showStoreDialog(dialog);
  if(a.bay){a.books=a.halls.flatMap(m=>m.userData.slots.map(s=>s.it.book));renderAnnex();return}
  loadAnnex(a).then(() => { if (annexDialogStore === a && dialog.open) renderAnnex(); }, () => {
    if (annexDialogStore === a && dialog.open) $('annex-summary').textContent = 'โหลดแค็ตตาล็อกไม่สำเร็จ ปิดและเปิดใหม่เพื่อลองอีกครั้ง';
  });
}

function visitAnnex(a) {
  guideToPoint(a.title, a.visit, 0, 'bookAnnex');
  guide.bookRoute = true;
}

function openCourtLift() {
  const dialog = $('court-lift'), list = $('lift-floors');
  list.replaceChildren();
  FLOORS.forEach((floor, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'ชั้น ' + floor.name + (i === fl ? ' · ชั้นนี้' : ' · ' + WING.levels[i].name);
    b.disabled = i === fl;
    b.onclick = () => {
      dialog.close();
      fl = i;
      floorZ = curFZ = floor.z;
      for (const part of liftCabin) part.position.y = floorZ - FLOORS.at(-1).z;
      lvl = 0;
      camera.position.set(liftLobby.x, floorZ + curEye, liftLobby.z);
      camera.lookAt(courtX, camera.position.y, -courtY);
      camQ.copy(camera.quaternion);
      if (guide?.court) endGuide();
      flash('ถึงชั้น ' + floor.name);
      showCtx();
    };
    list.append(b);
  });
  showStoreDialog(dialog);
}

function directToService(h, i) {
  const floor = FLOORS[i];
  if (h.name === 'round-court') {
    travelTo(3-i);
    return;
  }
  if (h.name === 'food' || h.name === 'shop:BEAN & LEAF') {
    const stall = STALLS.find(s => s.name === (h.name === 'food' ? 'fc4' : 'cafe'));
    if (stall) {
      const x = (stall.x0 + stall.x1) / 2, y = (stall.y0 + stall.y1) / 2;
      if (fl === i && Math.hypot(camera.position.x - x, camera.position.z + y) < 2.3) openMenu(stall);
      else guideToPoint(hallTitle(h), B(x, y, floor.z + 1.1), i, 'service');
      return;
    }
  }
  const x = (h.x0 + h.x1) / 2, y = (h.y0 + h.y1) / 2;
  let closest;
  for (let dx = -3; dx <= 3; dx += 0.5) for (let dy = -3; dy <= 3; dy += 0.5) {
    const d = dx * dx + dy * dy;
    if ((!closest || d < closest.d) && !blockedOn(i, x + dx, y + dy)) closest = { d, x: x + dx, y: y + dy };
  }
  if (closest) guideToPoint(hallTitle(h), B(closest.x, closest.y, floor.z + 1.1), i, 'service');
}

function openDirectory() {
  const dialog = $('directory'), root = $('directory-rows');
  root.replaceChildren();
  galleryMenu(dialog,root);
  FLOORS.forEach((floor, i) => {
    const rows=directoryGroup59(root,'ชั้น '+floor.name+' · '+['หนังสือและศูนย์อาหาร','กีฬา แฟชั่น และกล่องสุ่ม','แฟชั่นและลานกิจกรรม'][i]);
    if (i === 0 && extension) for (const a of annexes) {
      const row = document.createElement('div'), title = document.createElement('span'), button = document.createElement('button');
      row.className = 'store-row'; title.textContent = a.title;
      button.type = 'button'; button.textContent = 'ไปส่วนขยาย';
      button.onclick = () => {
        dialog.close();
        if (fl === 0 && annexAt(camera.position.x, -camera.position.z) === a) openAnnex(a);
        else visitAnnex(a);
      };
      row.append(title, button); rows.append(row);
    }
    const entries = LAY.halls.map((h, id) => ({ h, id })).filter(({ h }) => (h.fz || 0) === floor.z &&
      !['west-wing', 'round-court'].includes(h.name) && !h.name.startsWith('annex:'));
    entries.push({ h: { name: 'round-court' } });
    if (i === 0) entries.push({ h: { name: 'market', th: 'ร้านผู้เล่น' } });
    for (const { h, id } of entries) {
      const retail = !['food', 'restroom', 'court', 'round-court', 'market', 'shop:BEAN & LEAF'].includes(h.name);
      const row = document.createElement('div'), title = document.createElement('span'), detail = document.createElement('small');
      row.className = 'store-row';
      title.textContent = hallTitle(h);
      detail.textContent = h.name === 'market' ? 'ตั้งร้าน ซื้อขายและต่อราคา' : h.name === 'round-court' ? 'ระเบียงรอบโถงและลิฟต์แก้ว' :
        h.name === 'food' || h.name === 'shop:BEAN & LEAF' ? 'ดูเมนูและสั่งอาหารที่เคาน์เตอร์' : h.name === 'blindbox' ? 'เลือกซื้อรายตัวหรือสุ่ม 6 ซีรีส์' :
        h.name === 'restroom' ? 'บริการผู้มาเยือน' : h.name === 'court' ? 'พื้นที่กิจกรรม' : 'ค้นหาและนำทางไปยังชั้นวางของร้านนี้';
      title.append(detail);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = retail ? 'ดูสินค้า' : 'นำทาง';
      b.onclick = () => {
        dialog.close();
        if (retail) { if ($('search').style.display === 'block') closeSearch(); openSearch(id); }
        else if (h.name === 'market') $('market-button').click();
        else directToService(h, i);
      };
      row.append(title, b);
      rows.append(row);
    }
    for (const shop of galleryShops[i]) {
      const row = document.createElement('div'), title = document.createElement('span'), detail = document.createElement('small'), b = document.createElement('button');
      row.className = 'store-row';
      title.textContent = shop.name; detail.textContent = courtKind[shop.kind] + ' · รอบโถง 7 ชั้น';
      title.append(detail); b.textContent = 'ไปที่ร้าน'; b.type = 'button';
      b.onclick = () => {
        dialog.close();
        travelTo(3-i,galleryShops[i].indexOf(shop));
      };
      row.append(title,b);rows.append(row);
    }
  });
  showStoreDialog(dialog);dialog.scrollTop=0;
}
$('directory-button').onclick = openDirectory;

// ---------- sharp covers: real full-size cover photos laid over the nearest face-out books (medium and high graphics) ----------
// The shelf atlas holds each cover at 48x72 px, which looks soft up close; these planes sit a hair in front of the cover face.
const ovGeo = new THREE.PlaneGeometry(1, 1), ovPool = [], ovTex = new Map();   // item n -> { tex, t: last used }
let originalCoverIndex, originalCoverRequest, retryOriginal = 0;
const originalCoverPages = [];
const _op = new THREE.Vector3(), _of = new THREE.Vector3(), _om = new THREE.Matrix4().makeTranslation(0, 0, 0.503);
function loadOriginalCovers(now) {
  if (originalCoverRequest || now < retryOriginal) return;
  originalCoverRequest = bookJSON('./store-covers/near.json').then(rows => {
    originalCoverIndex = new Map();
    rows.forEach((list, i) => {
      const page = coverSheet(texLoader, 'near-' + i, list.length);
      originalCoverPages.push(page);
      list.forEach(([id], index) => originalCoverIndex.set(id, { page, index }));
    });
  }).catch(() => { retryOriginal = now + 20; originalCoverRequest = null; });
}
function ovTexture(it, now) {
  let e = ovTex.get(it.n); if (e) { e.t = clock.elapsedTime; return e.tex; }
  ovTex.set(it.n, e = { tex: null, t: now });
  const accept = tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = Q.aniso; if (ovTex.get(it.n) === e) e.tex = tx; else tx.dispose(); };
  const photo = originalCoverIndex?.get(it.n);
  if (photo) photo.page.load(now, Q.aniso).then(source => {
    if (source) accept(coverCell(source, photo.page.rows, photo.index)); else ovTex.delete(it.n);
  });
  else texLoader.load(imgURL(it, 0, Q.coverWidth), accept, undefined, () => {});
  return null;
}
function updateCovers() {
  const want = [];
  const now = clock.elapsedTime;
  if (!district.active && fl === 0 && camera.position.x > 28 && -camera.position.z > -.1 && camera.position.x < 100) loadOriginalCovers(now);
  if (Q.covers) {
    camera.getWorldDirection(_of); const cp = camera.position, R2 = Q.coverR ** 2;
    for (const m of bookMeshes) {
      if (!m.visible || !m.userData.fo.length || m.boundingSphere.center.distanceTo(cp) > m.boundingSphere.radius + Q.coverR) continue;
      for (const i of m.userData.fo) {
        const s = m.userData.slots[i]; if (!s.it.im || (noCors(s.it) && !originalCoverIndex?.has(s.it.n)) || (held && held.mesh === m && held.i === i)) continue;
        _op.setFromMatrixPosition(s.m); const d2 = _op.distanceToSquared(cp); if (d2 > R2 || _op.sub(cp).dot(_of) < 0) continue;
        want.push([d2, m, i, s]);
      }
    }
    want.sort((a, b) => a[0] - b[0]); want.length = Math.min(want.length, Q.covers);
  }
  want.forEach(([, , , s], k) => {
    let o = ovPool[k]; if (!o) { o = ovPool[k] = new THREE.Mesh(ovGeo, lit(new THREE.MeshStandardMaterial({ roughness: 0.45 }))); o.matrixAutoUpdate = false; scene.add(o); }
    const tx = ovTexture(s.it, now); o.visible = !!tx; if (!tx) return;
    if (o.material.map !== tx) { o.material.map = tx; o.material.needsUpdate = true; }
    o.matrix.multiplyMatrices(s.m, _om); o.matrixWorldNeedsUpdate = true;
  });
  for (let k = want.length; k < ovPool.length; k++) ovPool[k].visible = false;
  for (const [n, e] of ovTex) if (now - e.t > 10) { e.tex?.dispose(); ovTex.delete(n); }
  for (const page of originalCoverPages) page.release(now);
}
// The graphics button and G cycle through the six presets.
// high graphics: ambient occlusion (GTAO), soft contact shadows in corners, under shelves and between books.
// Glass and the cut-out product cards are left out of its depth pass (layer 1), or they would cast shadows of their own outline.
camera.layers.enable(1);
let composer = null, aoCam = null, aoPass = null;
function renderAO() {
  if (!composer) {
    const rt = new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); aoCam = camera.clone(); aoCam.layers.set(0);
    composer.addPass(new RenderPass(scene, camera));
    aoPass = new GTAOPass(scene, aoCam, innerWidth, innerHeight);
    aoPass.updateGtaoMaterial({ radius: 0.39, distanceExponent: 1.8, thickness: 0.43, scale: 1.18, samples: 16 });
    composer.addPass(aoPass);
    const output=new OutputPass();
    softenHighlights(output.material);
    composer.addPass(output);
    for (const m of roomMeshes) if (m.material.transparent) m.layers.set(1);
    for (const m of prodMeshes) m.layers.set(1);
    addEventListener('resize', () => composer.setSize(innerWidth, innerHeight));
  }
  if (composer._pr !== renderer.getPixelRatio()) { composer._pr = renderer.getPixelRatio(); composer.setPixelRatio(composer._pr); composer.setSize(innerWidth, innerHeight); }
  aoCam.projectionMatrix.copy(camera.projectionMatrix); aoCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  aoCam.position.copy(camera.position); aoCam.quaternion.copy(camera.quaternion); aoCam.updateMatrixWorld();
  aoPass.blendIntensity = gfxName === 'ultra' ? .94 : .78;
  composer.render();
}
let gfxUserSwitch = false;
const reloadForGfx59=nq=>gfxUserSwitch && nq.half!==Q.half;
function setGfx(name) {
  const nq = GFX[name]; gfxUserSwitch = true; localStorage.setItem('gfx', name);
  if (reloadForGfx59(nq)) { location.reload(); return; }   // a different atlas size: start again with it
  gfxName = name; Q = nq; PR_MAX = Math.min(devicePixelRatio, Q.pr); pr = PR_MAX; if(!stableSurface59)renderer.setPixelRatio(pr);
  window.__bwBoost = false;
  setSurfaceQuality(Q.surface ?? 1);
  renderer.shadowMap.enabled = gfxShadows(name);
  displayLights.forEach(light => {
    light.castShadow = gfxShadows(name) && light.userData.shadowOn;
    light.shadow.needsUpdate = true;
  });
  for (const sh of sheets.values()) if (sh.tex) { sh.tex.anisotropy = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy()); sh.tex.needsUpdate = true; }
  gfxLabel(); flash(`กราฟิก: ${Q.th}`);
}
const gfxLabel = () => { $('gfx').textContent = `⚙ กราฟิก: ${Q.th}`; };
const nextGfx = () => setGfx(gfxLevels[(gfxLevels.indexOf(gfxName) + 1) % gfxLevels.length]);
$('gfx').addEventListener('click', e => { e.stopPropagation(); nextGfx(); });
addEventListener('keydown', e => { if (window.__uiBusy) return; if (e.code === 'KeyG' && !e.repeat && !readerOpen && !storeDialogOpen()) nextGfx(); });
gfxLabel();

// ---------- background music: 42 music-box pieces; each store, mall floor, the food court, sports and fashion shops have their own playlist ----------
const music = new Music();
const musicZone = hn => ['books', 'manga', 'hallC'].includes(hn) ? 'kino' : hn === 'asia' ? 'asia' : hn === 'food' ? 'food' : hn === 'restroom' ? 'quiet' : /sport/i.test(hn || '') ? 'sport' : /fashion|wear/i.test(hn || '') ? 'fashion' : fl > 1 ? 'mall3' : fl ? 'mall2' : 'mall';

// ---------- loop ----------
const clock = new THREE.Clock(), vel = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
let hoverT = 0, dropT = 0, coverT = 0, aimingT = -9, earnT = 0, frames = 0, fpsT = 0, slowT = 0, fastT = 0;
let PR_MAX = Math.min(devicePixelRatio, Q.pr), pr = PR_MAX, poseSaveT = 0, beatT = 0, runGood = 0, crashReset = SAFE_MODE, lastFrameAt = 0, fpsN = 0, fpsAt = performance.now();
const FRAME_CAP = (() => { try { return +(new URLSearchParams(location.search).get('fpscap') || 0); } catch { return 0; } })();
// measure the display refresh rate (60 / 90 / 120 / 144 Hz) so adaptive resolution targets the real cadence
(function detectHz() {
  const t0 = performance.now(); let best = 0, n = 0, last = 0, w0 = t0;
  const step = t => {
    if (last) n++;
    last = t;
    const el = t - w0;
    if (el >= 700) {
      best = Math.max(best, Math.round(n * 1000 / el));
      const q = best >= 132 ? 144 : best >= 100 ? 120 : best >= 75 ? 90 : 60;
      window.__bwDisplayHz = q; window.__bwHzRaw = best;
      n = 0; w0 = t;
      if (performance.now() - t0 > 14000) return;   // keep probing for 14 s, take the best window
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})();
// ---------- reload journal: records WHEN and on WHICH screen the page restarts (shown in the customers panel + console) ----------
function bwClock(t) { try { return new Date(t || Date.now()).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); } catch { return ''; } }
function bwScreen() {
  try {
    const st = document.getElementById('start'); if (st && st.style.display !== 'none') return 'หน้าเริ่มร้าน';
    const z = document.getElementById('zone')?.textContent || '';
    const chat = document.getElementById('b62-chat'); const inChat = chat && !chat.hidden ? ' · กำลังแชทลูกค้า' : '';
    const p = document.getElementById('b62-panel'); const inPanel = p && !p.hidden ? ' · แผงลูกค้า' : '';
    return 'ในร้าน' + (z ? ' · ' + z : '') + inChat + inPanel;
  } catch { return 'ไม่ทราบหน้า'; }
}
function bwJournal(ev, extra) {
  try {
    const j = JSON.parse(localStorage.getItem('bwJournal.v1') || '[]');
    j.push(Object.assign({ t: Date.now(), ev, scr: bwScreen() }, extra || {}));
    while (j.length > 40) j.shift();
    localStorage.setItem('bwJournal.v1', JSON.stringify(j));
  } catch {}
}
// iOS Safari can drop the tab under memory pressure and reload the page: keep a light checkpoint so we come back where you were
try {
  const nav = (performance.getEntriesByType('navigation')[0] || {}).type;
  let lastBeat = null, prevBoot = null, userLeft = false;
  try { lastBeat = JSON.parse(localStorage.getItem('bwBeat.v1') || 'null'); } catch {}
  try { const j = JSON.parse(localStorage.getItem('bwJournal.v1') || '[]'); for (let i = j.length - 1; i >= 0; i--) if (j[i].ev === 'boot' && Date.now() - j[i].t > 4000) { prevBoot = j[i]; break; } } catch {}
  try { userLeft = localStorage.getItem('bwUserLeft') === '1'; localStorage.removeItem('bwUserLeft'); } catch {}
  window.__bwLastReload = null;
  if (lastBeat && prevBoot && Date.now() - lastBeat.t < 30 * 60000 && !userLeft && (nav === 'reload' || nav === 'navigate')) {
    const lr = { at: lastBeat.t, scr: lastBeat.scr || 'ไม่ทราบหน้า', dur: Math.max(0, lastBeat.t - prevBoot.t), nav };
    window.__bwLastReload = lr;
    try { localStorage.setItem('bwReloadInfo.v1', JSON.stringify(lr)); } catch {}
    console.warn('[bw] หน้าเว็บถูกโหลดใหม่เมื่อ', bwClock(lr.at), '·', lr.scr, '· เล่นได้', Math.round(lr.dur / 1000), 'วิ');
  }
  const hist = JSON.parse(localStorage.getItem('bwBoots.v1') || '[]').filter(x => Date.now() - x.t < 600000);
  hist.push({ t: Date.now(), nav, href: location.pathname });
  localStorage.setItem('bwBoots.v1', JSON.stringify(hist.slice(-20)));
  window.__bwBoot = { reloads: hist.length, nav, rapid: hist.length >= 3 && hist.slice(-3).every(x => Date.now() - x.t < 90000), lastReload: window.__bwLastReload };
  window.__bwWhy = () => { try { return { lastReload: window.__bwLastReload, beat: JSON.parse(localStorage.getItem('bwBeat.v1') || 'null'), journal: JSON.parse(localStorage.getItem('bwJournal.v1') || '[]') }; } catch { return { lastReload: window.__bwLastReload }; } };
  if (window.__bwBoot.rapid) console.warn('[bw] page reloaded rapidly (crash/OS reload?) —', hist.length, 'times in 10 min');
  bwJournal('boot', { nav, reload: !!window.__bwLastReload });
} catch {}
function savePoseNow() {
  if (document.getElementById('start').style.display !== 'none') return;
  const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  try { localStorage.setItem('bwPose', JSON.stringify({ x: +camera.position.x.toFixed(2), z: +camera.position.z.toFixed(2), fl, fz: curFZ, lvl, yaw: +e.y.toFixed(3), pitch: +e.x.toFixed(3), at: Date.now() })); } catch {}
}
function adapt(dt) {   // quality lock: do NOT lower render resolution while walking; keep the selected preset sharp
  return;   // (was: step render scale down on slow frames — disabled to preserve texture/buffer quality)
  if(stableSurface59)return;
  const hz = Math.max(60, Math.min(144, window.__bwDisplayHz || 60));
  const tgt = 1 / hz;
  if (dt > tgt * 1.22) { slowT += dt; fastT = 0; } else if (dt < tgt * 1.02) { fastT += dt; slowT = 0; }
  const minimum = gfxName === 'boost' ? .5 : Math.min(PR_MAX, gfxShadows(gfxName) ? .95 : .55);
  if (slowT > (hz >= 100 ? 0.45 : 0.8) && pr > minimum) { pr = Math.max(minimum, pr - (pr > 1.2 ? 0.2 : 0.1)); renderer.setPixelRatio(pr); slowT = 0; }
  // never step back up: switching resolution up and down mid-walk flashes the whole picture
}
// ---------- search (/ or 🔍): books on display and mall products, with a category list; pick one and a glowing beacon shows the way ----------
const MALL_TH = { bb_shoes: 'รองเท้าบาส', bb_gear: 'อุปกรณ์บาส', run_shoes: 'รองเท้าวิ่ง', football: 'ฟุตบอล', racket: 'แบดมินตัน · เทนนิส', denim: 'ยีนส์', western: 'เวสเทิร์น', casual: 'แฟชั่นลำลอง', lifestyle: 'ไลฟ์สไตล์' };
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const grams = s => { const g = new Set(), w = s.replace(/ /g, ''); for (let i = 0; i < w.length - 1; i++) g.add(w.substr(i, 2)); return g; };
let SIDX = null;   // [{ k: 'b'|'p', n, t, v, z, s: normalised text }]
let sLoad = null, searchHall = -1;
const searchIndex = () => sLoad ||= loadIndex().catch(err => { sLoad = null; throw err; });
async function loadIndex() {
  const SIDX_ = [];
  const response = await fetch('./search.json');
  if (!response.ok) throw new Error('Search index HTTP ' + response.status);
  const B_ = await response.json();
  let n = 0; B_.n.forEach((dn, i) => { n += dn; if (placed.has(n)) SIDX_.push({ k: 'b', n, t: B_.t[i], v: B_.v[i], z: items[n].z, s: norm(B_.t[i] + ' ' + B_.v[i]) }); });
  const productRows = new Map();
  for (const m of prodMeshes) for (const o of m.userData.list) if (!o.ad) {
    const h = hallAt(o.x, o.y, FLOORS[floorOfPos(B(o.x, o.y, o.z))].z);
    const row = productRows.get(o.idx);
    if (row) row.halls.add(h);
    else {
      const it = MALL.items[o.idx];
      productRows.set(o.idx, { k: 'p', n: o.idx, t: it[0], v: it[4] || '', z: zoneOfIdx(o.idx), pr: it[1], s: norm(it[0] + ' ' + (it[4] || '')), halls: new Set([h]) });
    }
  }
  SIDX_.push(...productRows.values());
  const sel = $('scat'), zs = [...new Set(SIDX_.map(r => r.z))];
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  sel.innerHTML = opt('', 'ทุกหมวด') + opt('@b', '📚 หนังสือทั้งหมด') + opt('@p', '🛍 สินค้าห้างทั้งหมด') + opt('@bb', '🎁 กล่องสุ่มทั้งหมด')
    + `<optgroup label="หนังสือ">${zs.filter(z => ZONE_TH[z]).map(z => opt(z, ZONE_TH[z])).join('')}</optgroup>`
    + `<optgroup label="สินค้าห้าง ชั้น 1–2">${zs.filter(z => MALL_TH[z] || BB_TH[z]).map(z => opt(z, MALL_TH[z] || '🎁 ' + BB_TH[z])).join('')}</optgroup>`;
  SIDX = SIDX_; return SIDX;
}
function runSearch() {
  if (!SIDX) return;
  const q = norm($('sq').value), cat = $('scat').value, qg = grams(q), words = q.split(' ').filter(Boolean);
  const inCat = r => !cat || (cat === '@b' ? r.k === 'b' : cat === '@p' ? r.k === 'p' : cat === '@bb' ? !!BB_TH[r.z] : r.z === cat);
  const out = [];
  for (const r of SIDX) {
    if (searchHall >= 0 && (r.k === 'b' ? bookHall.get(r.n) !== searchHall : !r.halls.has(searchHall))) continue;
    if (!inCat(r)) continue;
    let sc = 0;
    if (!q) sc = 1;   // a category on its own lists what it holds
    else { const p = r.s.indexOf(q);
      if (p >= 0) sc = 200 - Math.min(p, 99);
      else if (words.every(w => r.s.includes(w))) sc = 100;
      else if (qg.size > 1) { let h = 0; for (const g of qg) if (r.s.includes(g)) h++; const d = h / qg.size; if (d >= 0.6) sc = d * 90; }   // close spelling: shares most letter pairs
    }
    if (sc) out.push([sc, r]);
  }
  if(gallery.active(camera.position.x)&&gallery.level===6&&(!cat||cat==='@b')){
    for(const shelf of skyBooks.shelves)for(const {it,m} of shelf.slots){
      const name=norm(it.t+' '+it.v);
      if(words.every(w=>name.includes(w)))out.push([250,{...it,k:'b',z:shelf.s>0?'Kinokuniya / ชั้นจัดแสดง':'Asia Books / ชั้นจัดแสดง',sky:new THREE.Vector3().setFromMatrixPosition(m)}]);
    }
    if(q)for(const [side,room] of stacks.rooms)for(const c of room.cases)for(const {it,m} of c.mesh.userData.slots){
      if(words.every(w=>norm(it.t+' '+it.v).includes(w))){
        const sky=new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(c.mesh.matrixWorld);
        out.push([220,{...it,k:'b',z:side>0?'Kinokuniya':'Asia Books',sky}]);
        if(out.length>400)break;
      }
    }
  }
  if(gallery.active(camera.position.x)&&gallery.level===3&&(!cat||cat==='@b')){
    for(const b of arcade.bays)for(const {it,m} of b.slots){
      const name=norm(it.t+' '+it.v);
      if(words.every(w=>name.includes(w)))out.push([250,{...it,k:'b',z:it.arcadeShop==='books'?'Kinokuniya':'Asia Books',sky:new THREE.Vector3().setFromMatrixPosition(m),hallFloor:3}]);
    }
  }
  out.sort((a, b) => b[0] - a[0]);
  const top = out.slice(0, 40);
  $('sres').innerHTML = top.length ? top.map(([sc, r], i) => `<button data-s="${i}"><b>${esc(r.t.slice(0, 80))}</b><span>${r.k === 'b' ? '📚 ' + esc(ZONE_TH[r.z] || r.z) : (BB_TH[r.z] ? '🎁 ' + esc(BB_TH[r.z]) : '🛍 ' + esc(MALL_TH[r.z] || r.z)) + (r.pr ? ' · ฿' + Number(r.pr).toLocaleString() : '')}${r.v ? ' · ' + esc(r.v.slice(0, 40)) : ''}${q && sc < 100 ? ' · <i>ใกล้เคียง</i>' : ''} · ชั้น ${r.sky?(r.hallFloor||6):FLOORS[floorOfPos(posOf(r))]?.name ?? '?'}</span></button>`).join('')
    + (out.length > 40 ? `<small>พบ ${out.length.toLocaleString()} รายการ แสดง 40 อันดับแรก — พิมพ์เพิ่มเพื่อให้แคบลง</small>` : '')
    : `<p>${q ? 'ไม่พบ — ลองคำสั้นลง หรือเปลี่ยนหมวด' : 'พิมพ์ชื่อหนังสือ ผู้แต่ง หรือสินค้า'}</p>`;
  sResults = top.map(x => x[1]);
}
let sResults = [], bookPos = null, prodPos = null;
function posOf(r) {   // three.js position of the result (products may stand on several shelves: the nearest)
  if (r.k === 'b') {
    if (!bookPos) { bookPos = new Map(); for (const list of chunks.values()) for (const e of list) if (!bookPos.has(e.it.n)) bookPos.set(e.it.n, new THREE.Vector3().setFromMatrixPosition(e.m)); }
    return bookPos.get(r.n);
  }
  if (!prodPos) {
    prodPos = new Map();
    for (const m of prodMeshes) for (const o of m.userData.list) {
      let arr = prodPos.get(o.idx);
      if (!arr) prodPos.set(o.idx, arr = []);
      const v = B(o.x, o.y, o.z);
      arr.push({ x: o.x, y: o.y, v, f: floorOfPos(v) });
    }
  }
  const list = prodPos.get(r.n);
  if (!list) return null;
  let best = null, bd = 1e9;
  for (const item of list) {
    if (searchHall >= 0 && hallAt(item.x, item.y, FLOORS[item.f].z) !== searchHall) continue;
    const d = item.v.distanceToSquared(camera.position); if (d < bd) { bd = d; best = item.v; }
  }
  return best;
}
const floorOfPos = v => { if (!v) return -1; let k = 0, bz = -1e9; FLOORS.forEach((f, i) => { if (f.z <= v.y + 0.3 && f.z > bz) { bz = f.z; k = i; } }); return k; };
function openSearch(hall = -1) {
  const el = $('search'); if (el.style.display === 'block') return closeSearch();
  searchHall = hall;
  if (controls.isLocked) toggleMouse();
  const q = $('sq');
  q.value = '';
  q.placeholder = hall < 0 ? 'ค้นหาหนังสือ ผู้แต่ง หรือสินค้า…' : 'ค้นหาใน ' + hallTitle(LAY.halls[hall]);
  $('scat').value = '';
  sResults = [];
  el.style.display = 'block'; q.focus(); $('sres').innerHTML = '<p>กำลังเตรียมรายการ…</p>';
  searchIndex().then(runSearch).catch(() => { $('sres').innerHTML = '<p>โหลดรายการไม่สำเร็จ ปิดแล้วเปิดค้นหาใหม่เพื่อลองอีกครั้ง</p>'; });
}
function closeSearch() { $('search').style.display = 'none'; $('sq').blur(); searchHall = -1; }
let sT;
$('sq').addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(runSearch, 120); });
$('scat').addEventListener('change', runSearch);
for (const id of ['sq', 'scat']) $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') closeSearch(); if (e.code === 'Enter' && sResults[0]) guideTo(sResults[0]); });
$('search').addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-s]'); if (b) guideTo(sResults[+b.dataset.s]); if (e.target.dataset.x != null) closeSearch(); });
$('sbtn').addEventListener('click', e => { e.stopPropagation(); openSearch(); });
addEventListener('keydown', e => { if (window.__uiBusy) return; if (e.code === 'Slash' && !e.repeat && !readerOpen && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); openSearch(); } });
// the beacon: a soft glow over the item and a light column above it, seen through shelves and walls
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(120,240,255,.9)'); gr.addColorStop(1, 'rgba(60,200,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const updateFloorLight = createFloorLighting(renderer,scene,camera,TOUCH);
const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
const bGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, depthTest: false, transparent: true, blending: THREE.AdditiveBlending }));
const bBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 3, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x66e6ff, transparent: true, opacity: 0.45, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
bGlow.renderOrder = bBeam.renderOrder = 40; bBeam.position.y = 1.6; beacon.add(bGlow, bBeam);
let guide = null;   // { r, p: Vector3, f: floor index }
function guideTo(r) {
  if(r.sky){
    guide={r,p:r.sky,f:0,sky:true};beacon.position.copy(r.sky);beacon.visible=true;
    closeSearch();$('guide').style.display='flex';flash('ชั้น '+(r.hallFloor||6)+' · '+r.z+' · เดินตามแสงที่ชั้นวาง');return;
  }
  if(gallery.active(camera.position.x))travelTo(0);
  const p = posOf(r); if (!p) { flash('หาตำแหน่งสินค้านี้ไม่เจอ'); return; }
  guide = { r, p, f: floorOfPos(p) }; beacon.position.copy(p); beacon.visible = true; closeSearch();
  if (r.k === 'b') ensureInfo(r.z);
  $('guide').style.display = 'flex'; flash('✨ ของที่ค้นหาเรืองแสงอยู่ — เดินตามลูกศรได้เลย');
}
function guideToPoint(label, p, f, kind) { if(gallery.active(camera.position.x))travelTo(0); guide = { r: { t: label }, p, f, [kind]: true }; beacon.position.copy(p); beacon.visible = true; $('guide').style.display = 'flex'; }
function endGuide() { guide = null; beacon.visible = false; $('guide').style.display = 'none'; }
$('gx').addEventListener('click', e => { e.stopPropagation(); endGuide(); });
function bookstorePath(from, to) {
  const step = .5, left = -80, bottom = -40, width = 362, height = 210;
  const px = id => left + (id % width) * step;
  const py = id => bottom + Math.floor(id / width) * step;
  const cell = (x, y) => Math.round((x-left)/step) + Math.round((y-bottom)/step) * width;
  function nearest(p) {
    const ci = cell(p.x, -p.z);
    const candidates = [ci, ci+1, ci-1, ci+width, ci-width, ci+2, ci-2, ci+2*width, ci-2*width];
    return candidates.filter(i => !blockedOn(0, px(i), py(i)))
      .sort((a,b) => Math.hypot(px(a)-p.x,py(a)+p.z)-Math.hypot(px(b)-p.x,py(b)+p.z))[0];
  }
  const start = nearest(from), goal = nearest(to);
  if (start == null || goal == null) return [];
  const parent = new Int32Array(width * height).fill(-2), queue = [start];
  parent[start] = -1;
  for (let j = 0; j < queue.length && parent[goal] === -2; j++) {
    const i = queue[j];
    for (const n of [i-1,i+1,i-width,i+width]) {
      if (n < 0 || n >= parent.length || parent[n] !== -2) continue;
      if (Math.abs(px(n)-px(i)) > step || blockedOn(0, px(n), py(n))) continue;
      parent[n] = i; queue.push(n);
    }
  }
  if (parent[goal] === -2) return [];
  const points = [];
  for (let i = goal; i !== start; i = parent[i]) points.push(B(px(i), py(i), to.y));
  return points.reverse();
}
const _gd = new THREE.Vector3(), marketEscalatorPoint = new THREE.Vector3();
function courtGuideTarget(p, destination, approach = destination) {
  const a = Math.atan2(-p.z - courtY, p.x - courtX);
  const b = Math.atan2(-approach.z - courtY, approach.x - courtX);
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  if (Math.abs(diff) > .09) {
    return marketEscalatorPoint.copy(courtPoint(a + Math.sign(diff) * Math.min(Math.abs(diff), .30), 9.85, destination.y));
  }
  return Math.abs(diff) > .035 ? approach : destination;
}
(function guideLoop(t) {
  requestAnimationFrame(guideLoop); if (!guide || document.hidden || contextLost) return;
  const p = camera.position;
  if(guide.sky&&(!gallery.active(p.x)||gallery.level!==(guide.r.hallFloor||6))){endGuide();return}
  const westRoute = guide.showcase || guide.court || guide.courtStore;
  const step = westRoute && (fl === guide.f || guide.shop) && marketWaypoints.find(({ untilX, belowY }) => p.x > untilX && -p.z < belowY);
  const ascent = westRoute && fl > guide.f && ESC.find(lane => lane.up && lane.zb === FLOORS[fl].z);
  let target = step ? step.point : guide.p;
  if (guide.shop && fl !== guide.f) {
    target = step?.point || (p.x > eastCourt.x ? eastCourt : courtGuideTarget(p, liftLobby));
  } else if (ascent) {
    const onLane = laneAt(p.x, -p.z) === ascent;
    const x = onLane ? ascent.xt - ascent.sg * 0.35 : ascent.xt + ascent.sg * (ascent.fl + ascent.run + 0.35);
    target = marketEscalatorPoint.set(x, p.y, -(ascent.y0 + ascent.y1) / 2);
  } else if (guide.bookRoute && fl === 0) {
    if (!guide.route || (guide.route[0] && guide.route[0].distanceToSquared(p) > 9 && t - guide.routeTime > 700)) {
      guide.route = bookstorePath(p, guide.p);
      guide.routeTime = t;
    }
    while (guide.route[0] && Math.hypot(guide.route[0].x-p.x, guide.route[0].z-p.z) < .35) guide.route.shift();
    target = guide.route[0] || guide.p;
  } else if (guide.courtStore && fl === guide.f && !step) {
    if (p.x > eastCourt.x) target = eastCourt;
    else {
      const here = courtRoomAt(p.x, -p.z);
      target = here === guide.shop ? guide.p : here?.approach || courtGuideTarget(p, guide.p, guide.shop?.approach);
    }
  }
  if (westRoute || guide.bookRoute) beacon.position.copy(target);
  const d = Math.hypot(target.x - p.x, target.z - p.z), s = (0.35 + 0.12 * Math.sin(t / 220)) * Math.max(1, d / 5);
  bGlow.scale.set(s, s, 1);
  bBeam.material.opacity = 0.3 + 0.2 * Math.sin(t / 300);
  bBeam.visible = d > 2.5;
  camera.getWorldDirection(_gd);
  const ang = Math.atan2(target.x - p.x, -(target.z - p.z)) - Math.atan2(_gd.x, -_gd.z);   // 0 = straight ahead
  const other = guide.f !== fl;
  $('garrow').style.transform = `rotate(${ang}rad)`;
  const remaining = Math.hypot(guide.p.x - p.x, guide.p.z - p.z);
  const arrival = guide.shop ? .7 : 1.6;
  const crossing = guide.shop ? 'ไปลิฟต์แก้วที่โถง 7 ชั้น' : 'ไปบันไดเลื่อนกลางโถง';
  $('gtxt').textContent = `${guide.r.t.slice(0, 40)} · ${ascent && !guide.shop ? 'ขึ้นบันไดเลื่อนตามลูกศร' : other ? `อยู่ชั้น ${FLOORS[guide.f].name} · ${crossing}` : step ? 'เดินข้างบันไดเลื่อน' : remaining < arrival ? 'ถึงแล้ว' : `อีก ${remaining.toFixed(0)} ม.`}`;
})(0);

renderer.setAnimationLoop(() => {
  if (!window.__life57 || contextLost || document.hidden) return;
  const frameNow = performance.now();
  if (FRAME_CAP && frameNow - lastFrameAt < 1000 / FRAME_CAP) return;   // optional ?fpscap=NN throttle; default uncapped (hits display refresh, incl. 120 Hz)
  lastFrameAt = frameNow;
  fpsN++;
  if (frameNow - fpsAt > 500) {
    const f = Math.round(fpsN * 1000 / (frameNow - fpsAt)); window.__bwFps = f; fpsN = 0; fpsAt = frameNow;
    try { const g = $('gfx'); if (g) g.textContent = `⚙ ${Q.th} · ${f} fps`; } catch {}
  }
  lastFrameAt = frameNow;
  if (!_menuBoardsBuilt && !fl && (camera.position.z > 6 || Math.hypot(camera.position.x - CIRCLE_CX, camera.position.z + CIRCLE_CY) > 40)) { _menuBoardsBuilt = true; for (const st of STALLS) menuBoard(st); }
  try {
  const dt = Math.min(clock.getDelta(), 0.05);
  if ((poseSaveT += dt) > 2.5) { poseSaveT = 0; try { savePoseNow(); } catch {} }
  if ((beatT += dt) > 3) {
    beatT = 0;
    try {
      localStorage.setItem('bwAlive', JSON.stringify({ at: Date.now(), safe: SAFE_MODE }));
      try { localStorage.setItem('bwBeat.v1', JSON.stringify({ t: Date.now(), scr: bwScreen(), fl, zone: $('zone')?.textContent || '' })); } catch {}
      if (!runGood && !document.hidden) runGood = performance.now();
      if (runGood && performance.now() - runGood > 90000 && !crashReset) { crashReset = true; localStorage.setItem('bwCrashN', '0'); try { localStorage.removeItem('bwBoots.v1'); } catch {} }
    } catch {}
  }
  // V97: non-book/non-food wings (west-wing, gallery, district, stacks) disabled
  const inReadingHall=false;
  westRooms.update(camera.position,!district.active&&gallery.active(camera.position.x)?gallery.level:0,clock.elapsedTime,Q.aniso);
  skyBooks.update(camera.position,inReadingHall);
  arcade.update(camera.position,gallery.active(camera.position.x)&&gallery.level===3);
  if(!ladder){
    ladderMesh.visible=inReadingHall&&Math.abs(camera.position.z-3)>6;
    if(ladderMesh.visible){
      const side=Math.sign(3-camera.position.z);
      ladderMesh.position.set(-94.94,16.8,3-side*24.61);ladderMesh.rotation.y=side*Math.PI/2;
    }
  }
  const inEast=!district.active&&camera.position.x> -60;
  for(const part of atriumParts) part.visible=inEast&&part.userData.level===fl;
  if(inEast)for(const m of atriumScans)if(!(m.userData.retry>performance.now()))districtScan(m);
  arcade53.update(camera.position,true);
  scene.fog=null;
  tickets51.update(camera.position,gallery.active(camera.position.x)?gallery.level:0);
  collectibles.update(camera.position,fl===1&&!district.active);
  if (editionBoxes) {
    editionBoxes.visible=fl===1&&Math.abs(camera.position.x-10)<40&&!district.active;
    if (fl===1) editionBoxes.userData.load?.();
  }
  if(extension)for(const a of annexes){
    const gap=Math.hypot(Math.max(a.x0-camera.position.x,0,camera.position.x-a.x1),
      Math.max(a.y0+camera.position.z,0,-camera.position.z-a.y1));
    // Keep both sides of the doorway resident while crossing or turning back.
    const nearby=!fl&&!district.active&&gap<(a.nearby?13:9);
    a.nearby=nearby;
    if(nearby){
      streamGallery(a);
      if(!a.load&&performance.now()>=(a.retryAt||0))loadAnnex(a).catch(console.error);
    }
    for(const L of a.rails)L.m.visible=nearby;
    for(const shelf of a.halls){
      const center=shelf.boundingSphere.center;
      const d=Math.hypot(center.x-camera.position.x,center.z-camera.position.z);
      shelf.visible=!fl&&!district.active&&(nearby||d<(TOUCH?18:25));
      for(const m of [shelf,...(shelf.userData.archive||[])]){
        m.visible=shelf.visible;
        m.userData.updatePrint(clock.elapsedTime,m.visible&&Math.hypot(d,camera.position.y-m.position.y-center.y)<(TOUCH?7.5:10.5),Q.aniso);
      }
    }
  }
  const illuminateMarket = camera.position.x < -28 && Math.abs(floorZ) < 2;
  for (const light of displayLights) light.visible = illuminateMarket;
  if (!document.hidden) adapt(clock.elapsedTime > 3 ? dt : 0.016);
  frames++; if ((fpsT += dt) > 0.5) { $('fps').textContent = Math.round(frames / fpsT) + ' fps'; frames = 0; fpsT = 0; }
  const p = camera.position;
  const ch = hallAt(p.x, -p.z);
  // Fade the streaming distance across the threshold, instead of dropping a whole
  // row on the frame the eye crosses a room boundary.
  const bookRange = LAY.halls.map((h,i)=>{
    if(i===ch)return Q.far[0];
    if(fl||h.fz||h.name==='round-court')return Q.far[1];
    const gap=Math.hypot(Math.max(0,h.x0-p.x,p.x-h.x1),Math.max(0,h.y0+p.z,-p.z-h.y1));
    return THREE.MathUtils.lerp(Q.far[0],Q.far[1],THREE.MathUtils.smoothstep(gap,0,10));
  });
  for (const m of bookMeshes) {   // same hall: up to 22 m (further shelves cost frame spikes for a few pixels); another hall (seen through a door or shop window): 12 m; 3 m bands stop blinking at the edge
    // books are all on floor 3: from inside a lower-floor shop they are behind its ceiling, so drawing them only costs frame time (and resolution drops)
    const d = m.boundingSphere.center.distanceTo(p) - m.boundingSphere.radius, far = fl && ch >= 0 ? -9 : (bookRange[m.userData.hall]??Q.far[1]);
    if (m.visible && d > far) m.visible = false; else if (!m.visible && d < far - 3) m.visible = true;
    if (d < far + 4) { for (const sh of m.material.userData.sheets) if (sh) wantSheet(sh, clock.elapsedTime); for (const z of m.userData.zones) ensureInfo(z); }   // fetch a little before it comes into view
  }
  if ((dropT += dt) > 5) { dropT = 0; dropSheets(clock.elapsedTime); }
  if ((coverT += dt) > 0.2) { coverT = 0; updateCovers(); updateCourt(p); }
  // browsing pays: a book in your hands, or a shelf right in front of you (seen in the last second), while the store is in use
  if ((earnT += dt) > 0.5) { earn(earnT, (controls.isLocked || touchOn || mouseMode) && ((held && held.dir > 0 && !held.carry) || clock.elapsedTime - aimingT < 1)); earnT = 0; }
  if (jumpT >= 0) { jumpT += dt / 0.55; if (jumpT >= 1) jumpT = -1; }
  const jumpOff = jumpT >= 0 ? 0.42 * Math.sin(Math.PI * jumpT) : 0;
  const touchPaused = cityLife.sitting || storeDialogOpen() || (touchOn && touchPanelOpen());
  if (touchPaused) {
    if (joy.id !== null || look.id !== null) resetTouch();
    vel.set(0, 0, 0);
  }
  if (!window.__uiBusy && (controls.isLocked || touchOn || mouseMode) && !touchPaused && (!held || held.carry)) {
    const sprint = keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x,joy.y)>.91;
    const sp = crouch ? .83 : sprint ? 4.35 : 1.52;
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    if (sit) { if (Math.hypot(f, r) > 0.6 && !menuOpen) standUp(); }
    else if (ladder) {   // forward/back climbs, left/right rolls the ladder along the wall
      const L = ladder.L; ladder.h = clamp(ladder.h + f * dt * (L.high?1.85:1.2), 1.6, L.high?8.71:4.0); eyeH = ladder.h;
      if(L.high)rollHigh(L,ladder.offset+r*dt*1.55);
      else if(L.rail){
        p.x=clamp(p.x+r*L.s*dt*1.6,-94.94,-75.06);
        ladderMesh.position.set(p.x,curFZ,p.z-L.s*.28);
      }else{
      const y = clamp(-p.z + r * -L.nx * 1.3 * dt, L.y0, L.y1); p.z = -y; p.x = L.x; ladderMesh.position.set(L.x + L.nx * 0.34, 0, -y);}
    } else {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); right.crossVectors(fwd, camera.up);
      const want = new THREE.Vector3().copy(fwd).multiplyScalar(f).addScaledVector(right, r); if (want.lengthSq() > 1) want.normalize();
      vel.lerp(want.multiplyScalar(sp), 1 - Math.exp(-dt * (want.lengthSq() ? 9 : 17)));   // eased start/stop
      const dx = vel.x * dt, dz = vel.z * dt;
      if (canGo(p.x + dx, -p.z, p.x, -p.z)) p.x += dx; else vel.x = 0;
      if (canGo(p.x, -(p.z + dz), p.x, -p.z)) p.z += dz; else vel.z = 0;
      const Ln = laneAt(p.x, -p.z);
      if(district.active){floorZ=curFZ}
      else if(gallery.active(p.x)){
        floorZ=gallery.advance(p,dt)??(gallery.level-3)*5.6;
        fl=Math.max(0,3-gallery.level);curFZ=5.6*(gallery.level-3);
      }
      else if (Ln) {   // ride: 0.55 m/s towards the top (up lane) or the bottom (down lane), on top of your own walking
        const cx = Ln.sg * (Ln.up ? -1 : 1) * 0.55 * dt; if (canGo(p.x + cx, -p.z, p.x, -p.z)) p.x += cx;
        floorZ = laneAt(p.x, -p.z) ? laneZ(Ln, p.x) : floorZ;
      } else if (!fl && inStair(p.x, -p.z)) { floorZ = stairZ(-p.z); lvl = floorZ > ST.z1 / 2 ? 1 : 0; }
      else { const k = floorAt(floorZ); if (k >= 0 && k !== fl) { fl = k; curFZ = FLOORS[k].z; flash('ชั้น ' + FLOORS[k].name); } floorZ = !fl && lvl ? MZ.z : FLOORS[fl].z; }
    }
    camQ.copy(camera.quaternion);
    if ((hoverT += dt) > 0.15) {
      hoverT = 0; const at = mouseMode ? mNdc : undefined;
      const retail = !held && aimedCourtProduct(at)?.item;
      const a = held || retail ? null : aimed(at);
      const P = held || retail || a || fl === 0 && p.x<60 && !laneAt(p.x, -p.z) ? null : prodAimed(at);
      $('hover').textContent = retail ? `${retail.name.slice(0, 58)} · ฿${retail.price.toLocaleString()}` : a ? (a.slot.it.t ?? '').slice(0, 70) : P ? `${P.it[0].slice(0, 60)} · ฿${Number(P.it[1]).toLocaleString()}` : '';
      if (retail || a || P) aimingT = clock.elapsedTime;
      const _onRing = Math.hypot(p.x - CIRCLE.center[0], -p.z - CIRCLE.center[1]) > 54;
      if (fl || laneAt(p.x, -p.z) || _onRing || (!TOUCH && p.x<50 && p.z > 0 && p.z < 6)) for (const m of prodMeshes) m.userData.load?.();
      if (prodSel && prodSel.at.distanceTo(p) > 3) closeProd();
      const hall = LAY.halls[ch], hn = hall?.name;
      const store = courtRoomAt(p.x, -p.z);
      const _inBook = p.x >= -36 && p.x <= 60 && -p.z >= 0 && -p.z <= 40;
      const z = _inBook ? (ZONE_TH[zoneOf(p.x, -p.z)] || 'ร้านหนังสือเดิม') : (Math.hypot(p.x - CIRCLE_CX, -p.z - CIRCLE_CY) > 52 ? '🍜 วงกลมศูนย์อาหาร & คาเฟ่' : 'ทางเดินเชื่อมร้านหนังสือ ↔ ศูนย์อาหารวงกลม');
      $('zone').textContent = district.active?district.zone:(z ? 'ชั้น ' + (gallery.active(p.x)?gallery.level:FLOORS[fl].name) + (lvl ? ' · ชั้นลอย · ' : ' · ') + z : '');
      music.zone(musicZone(hn)); showCtx();
      if ($('map').style.display === 'block') { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); drawMap(p.x, -p.z, e.y); }
    }
  }
  curEye += (eyeH - curEye) * Math.min(1, dt * 8); p.y = floorZ + curEye + jumpOff;cityLife.seated();if(cityLife.sitting)showCtx();
  if (food) {   // plate in hand while walking; on the table in front when seated
    if (sit) { food.g.position.copy(foodTablePosition(sit.i)); food.g.quaternion.identity(); }
    else { food.g.position.copy(p).add(new THREE.Vector3(-0.17, -0.3, -0.45).applyQuaternion(camera.quaternion)); food.g.rotation.set(0, 0, 0); }
  }
  const hideHand = !!(held && !held.carry);
  if (courtMeal) {
    courtMeal.g.visible = !hideHand;
    const progress = Math.min(1, (performance.now() - (courtMeal.sipAt ?? 0)) / 460);
    const motion = Math.sin(Math.PI * progress);
    courtMeal.g.position.set(-.17 + .07 * motion, -.23 + .12 * motion, -.43 + .09 * motion);
    courtMeal.g.rotation.x = .28 * motion;
  }
  hand.visible = !!hand.userData.on && !hideHand;
  if (handBag) handBag.visible = !hideHand;
  if (held) {
    $('hover').textContent = '';
    held.t = Math.min(1, Math.max(0, held.t + held.dir * dt * 2.6));
    const e = held.t * held.t * (3 - 2 * held.t);
    const tgtP = camera.position.clone().add((held.carry ? new THREE.Vector3(0.2, -0.26, -0.5) : new THREE.Vector3(0, -0.02, -held.dist)).applyQuaternion(camera.quaternion));
    const tgtQ = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(held.carry ? new THREE.Euler(-0.9, 0.35, 0) : new THREE.Euler(held.rx, held.ry, 0)));
    held.obj.position.lerpVectors(held.from.p, tgtP, e); held.obj.quaternion.slerpQuaternions(held.from.q, tgtQ, e);
    if (held.dir < 0 && held.t === 0) {
      held.mesh.setMatrixAt(held.i, held.m); held.mesh.instanceMatrix.needsUpdate = true; scene.remove(held.obj);
      held.tex.forEach(t => { if (t !== held.sharedMap) t.dispose(); }); held.obj.material.forEach(m => { if (m.map && m.map !== held.sharedMap) m.map.dispose(); if (m !== pageMat) m.dispose(); }); held = null;
      if(nextSlot55){const next=nextSlot55;nextSlot55=null;pickUp(next)}
    }
  }
  updateFloorLight(gfxName,curFZ,[camera,held?.obj,beacon,courtMeal?.g]);
  try { applyBoostLite(); } catch {}
  if (Q.ao) renderAO(); else renderer.render(scene, camera);
  } catch (err) {
    const now = performance.now();
    if (now - lastLoopErrAt > 5000) { lastLoopErrAt = now; console.error('Render loop error:', err); }
  }
});
if (window.__bwLastReload) { const lr = window.__bwLastReload; setTimeout(() => { try { flash(`หน้าร้านถูกโหลดใหม่เมื่อ ${bwClock(lr.at)} · ${lr.scr} (เล่นไป ${Math.round(lr.dur / 1000)} วิ)`); } catch {} }, 3600); }
if (localStorage.getItem('gfxFell')) { const fell = localStorage.getItem('gfxFell'); localStorage.removeItem('gfxFell'); flash(fell === '2' ? 'ตรวจพบการโหลดซ้ำหลายครั้ง · เปิดโหมดเสถียรสำหรับมือถือ (ลดโหลดพิเศษ) ให้แล้ว' : 'ครั้งก่อนหน้าเว็บปิดตัวเพราะหน่วยความจำเครื่องไม่พอ · ตั้งกราฟิกกลับเป็น ต่ำ ให้แล้ว'); }
// what friends see of me, and helpers mp.js uses to draw them
const me = () => ({ fy: +floorZ.toFixed(2), sit: sit ? 1 : 0, held: held && held.dir > 0 ? held.it.n : -1, carry: held?.carry ? 1 : 0, food: courtMeal?.name || food?.name || '',
  courtDish: courtMeal ? [courtMeal.key, courtMeal.bites] : null,
  dish: !courtMeal && food ? [food.stall, food.index, food.bites, sit?.i ?? -1] : null,
  sh: (k => k && k[0] !== 'x' ? k : '')(handWant()), marks: marks.slice(-30).map(m => [m.n, ...m.p]) });
const baySigns = WING.bays.map(({ x, y, face }) => {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 72;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 0.36), new THREE.MeshBasicMaterial({ map: texture }));
  sign.position.copy(B(x, y + face * 1.02, 3.26));
  sign.rotation.y = face > 0 ? Math.PI : 0;
  sign.layers.set(1);
  return { mesh: sign, canvas, texture, seller: null };
});
const packageDepth = finishSurface(new THREE.MeshStandardMaterial({ color: '#c2a98a', roughness: 0.66 }), 'paper');
const displayCards = WING.bays.flatMap(({ x, y, face }) => [-1.65, 0, 1.65].map(dx => {
  const front = new THREE.MeshBasicMaterial();
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.54, 0.075), [packageDepth, packageDepth, packageDepth, packageDepth, front, packageDepth]);
  card.position.copy(B(x + dx, y + face * 0.13, 1.21));
  card.rotation.y = face > 0 ? Math.PI : 0;
  card.userData.front = front;
  card.layers.set(1);
  card.visible = false;
  return card;
}));
let latestShowcaseRows = [];
function paintShowcase(rows) {
  latestShowcaseRows = rows;
  if (!showcase) return;
  baySigns.forEach((sign, i) => {
    const seller = rows[i * 3]?.seller ?? '';
    if (sign.seller === seller) return;
    sign.seller = seller;
    const g = sign.canvas.getContext('2d');
    g.fillStyle = '#173e35'; g.fillRect(0, 0, 512, 72);
    g.fillStyle = '#fff3d4'; g.font = '600 35px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(seller ? 'ร้านของ ' + seller : 'พื้นที่จัดแสดง', 256, 36, 474);
    sign.texture.needsUpdate = true;
  });
  displayCards.forEach((card, i) => {
    const front = card.userData.front;
    const row = rows[i];
    const signature = row ? JSON.stringify([row.id, row.price, row.title, row.img]) : '';
    if (card.userData.signature === signature) return;
    card.userData.signature = signature;
    front.map?.dispose();
    front.map = null;
    card.visible = !!row && !!showcase;
    if (!row) return;
    const c = document.createElement('canvas');
    c.width = 320; c.height = 400;
    const g = c.getContext('2d');
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    card.scale.set(1, row.key[0] === 'b' ? 1 : 0.80, row.key[0] === 'b' ? 0.45 : 1.55);
    const draw = img => {
      if (front.map !== texture) return;
      g.fillStyle = '#fffbef'; g.fillRect(0, 0, 320, 400);
      if (img) {
        const scale = Math.min(280 / img.width, 285 / img.height);
        const w = img.width * scale, h = img.height * scale;
        g.drawImage(img, (320 - w) / 2, (305 - h) / 2, w, h);
      } else {
        g.fillStyle = '#1e584f'; g.fillRect(24, 23, 272, 255);
        g.font = 'bold 88px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e4c89b';
        g.fillText(row.key[0] === 'b' ? '▤' : '◆', 160, 182);
      }
      g.fillStyle = '#173e35'; g.textAlign = 'center'; g.font = '24px sans-serif';
      g.fillText(row.title, 160, 328, 284);
      g.font = 'bold 28px sans-serif';
      g.fillText('฿' + row.price.toLocaleString(), 160, 374);
      texture.needsUpdate = true;
    };
    front.map = texture;
    front.needsUpdate = true;
    draw();
    if (row.img) {
      const image = new Image();
      image.crossOrigin = 'anonymous'; image.referrerPolicy = 'no-referrer';
      image.onload = () => draw(image); image.src = row.img;
    }
  });
}
function settleMarket({ change, key, item, changes = {} }) {
  recoverMarketJournal(localStorage);
  const nextWallet = +(localStorage.getItem('wallet') ?? wallet) + change;
  if (!Number.isSafeInteger(nextWallet) || nextWallet < 0) return false;
  let nextBag, nextItem;
  if (key) {
    nextBag = loadJSON('bag', null) ?? { ...bag };
    const count = nextBag[key]?.[0] || 0;
    if (!item && count === 0) return false;
    nextItem = item ? [count + 1, ...item] : count > 1 ? [count - 1, ...nextBag[key].slice(1)] : null;
    if (nextItem) nextBag[key] = nextItem; else delete nextBag[key];
    changes = { ...changes, bag: nextBag };
  }
  commitMarketJournal(localStorage, { ...changes, wallet: nextWallet });
  wallet = nextWallet;
  if (key) {
    for (const k of Object.keys(bag)) if (!Object.hasOwn(nextBag, k)) delete bag[k];
    Object.assign(bag, nextBag);
    if (!nextItem && showing === key) setShowing(null);
  }
  updateReserved();
  if (item && Object.hasOwn(changes, PENDING)) holdingShopBag('resale');
  return true;
}
const savedCourtMeal = loadJSON(COURT_PORTION, null);
if (savedCourtMeal?.equipped && isCourtConsumable(savedCourtMeal.key) &&
    Number.isInteger(savedCourtMeal.bites) && savedCourtMeal.bites >= 1 && savedCourtMeal.bites <= 5) {
  resolveCourtProduct(savedCourtMeal.key).then(() => {
    const current = loadJSON(COURT_PORTION, null);
    if (current?.key === savedCourtMeal.key && current.equipped && !courtMeal) setCourtMeal(current);
  }).catch(showCourtError);
}
const market = createMarket({
  bag, available: availableWallet, settle: settleMarket, balanceChanged: updateReserved, paint: paintShowcase,
  name: () => ($('pname').value.trim() || 'ผู้มาเยือน').slice(0, 20),
  locate() {
    if (nearShowcase(camera.position.x, -camera.position.z)) {
      if (guide?.showcase) endGuide();
      return true;
    }
    guideToPoint('ร้านผู้เล่น · ปีกบันไดเลื่อน ชั้น 3', marketEntrance, 0, 'showcase');
    if (showcase) flash('เดินตามลูกศรเข้าปีกบันไดเลื่อน แล้วเปิดร้านผู้เล่น');
    else {
      flash('กำลังโหลดปีกตะวันตก เดินตามลูกศรได้เลย');
      loadWing().then(ok => {
        if (guide?.showcase && !ok) flash('โหลดปีกตะวันตกไม่สำเร็จ กดร้านผู้เล่นเพื่อลองอีกครั้ง');
      });
    }
    return false;
  },
  open() {
    if (controls.isLocked) toggleMouse();
    if (touchOn) resetTouch();
    for (const k of Object.keys(keys)) keys[k] = false;
  }
});
window.__market = market;
const cityLife=window.__life57=life({
  scene,camera,loader:roomLoader,stock:MALL,finish:finishSurface,scan:galleryMap,quality:()=>gfxName,half:()=>Q.half,bag,flash,shops:avenue.shops,
  face,titles,readBook:openFull,canGo,settle:settleMarket,available:availableWallet,ground:()=>floorZ,
  gfx59:{levels:gfxLevels.map(k=>[k,GFX[k].th]),get:()=>gfxName,set:setGfx,restart:k=>{ gfxUserSwitch = true; setGfx(k); }},
  active:()=>!district.active&&!fl,
  escape(){if(controls.isLocked)toggleMouse();resetTouch();for(const k of Object.keys(keys))keys[k]=false},
  async travel(x,y,a,t){
    if(held||ladder||sit){flash('กรุณาวางของ ลงบันได หรือลุกก่อน');return}
    await travelTo(0);camera.position.set(x,curEye,-y);face(a,t);cityLife.update();showCtx()
  }
});
const resume59=()=>$('start').dispatchEvent(new MouseEvent('click',{bubbles:true}));
const lookAtSpot = (x, z, tx, tz, pitchRad = 0.02) => {
  camera.position.set(x, curEye, z);
  const yaw = Math.atan2(-(tx - x), -(tz - z));
  face(yaw + Math.PI / 2, pitchRad);
};
const goCircleSpot = (x, z, tx, tz, pitchRad = 0.02, ensureMenus = true) => {
  resume59();
  if (held || ladder || sit) return;
  district.clear(); endGuide(); vel.set(0, 0, 0); lvl = 0; fl = 0; curFZ = floorZ = 0;
  lookAtSpot(x, z, tx, tz, pitchRad);
  if (ensureMenus && !_menuBoardsBuilt) { _menuBoardsBuilt = true; for (const st of STALLS) menuBoard(st); }
  showCtx();
};
const hallSpot = (id, dist = 11) => {
  const h = (CIRCLE.halls || []).find(q => q.id === id);
  if (!h) return [16, 31.8, 12, 42.4];
  const a = h.ang_deg * Math.PI / 180;
  return [h.dst_cx - Math.cos(a) * dist, h.dst_cy - Math.sin(a) * dist, h.dst_cx, -h.dst_cy];
};
const stallSpot = (name, dist = 10.5) => {
  const st = CIRCLE.stalls.find(q => q.name === name);
  if (!st) return [16, 31.8, 12, 42.4];
  const a = st.ang_deg * Math.PI / 180;
  const sx = st.cx - Math.cos(a) * dist, sz = -(st.cy - Math.sin(a) * dist);
  return [sx, sz, st.cx, -st.cy];
};
// Default entry button lands RIGHT on the new giant circular food promenade facing 01 / ข้าวมันไก่ & the 360° ring!
$('skyEntry57').onclick = () => document.body.classList.contains('entered59') ? resume59() : goCircleSpot(15.5, 31.8, 12, 42.4, 0.03, true);
$('enter57').onclick = () => goCircleSpot(-6, 2.45, 0, -14, 0.045, false);
// New zone picker buttons (real working spots only, exact lookAt aim!)
if ($('spot-food'))  $('spot-food').onclick  = () => goCircleSpot(15.5, 31.8, 12, 42.4, 0.03, true);
if ($('spot-cafe'))  $('spot-cafe').onclick  = () => goCircleSpot(...stallSpot('cafe', 8.5), 0.03, true);
if ($('spot-ramen')) $('spot-ramen').onclick = () => goCircleSpot(...stallSpot('fc5', 10.5), 0.03, true);
if ($('spot-books')) $('spot-books').onclick = () => goCircleSpot(-6, 2.45, 0, -14, 0.045, false);
if ($('spot-manga')) $('spot-manga').onclick = () => goCircleSpot(20, -10, 20, -24, 0.03, false);
if ($('spot-asia'))  $('spot-asia').onclick  = () => goCircleSpot(46, -12, 46, -28, 0.03, false);
if ($('spot-sport')) $('spot-sport').onclick = () => goCircleSpot(...hallSpot('sport', 12), 0.03, false);
if ($('spot-denim')) $('spot-denim').onclick = () => goCircleSpot(...hallSpot('denim', 12), 0.03, false);
if ($('spot-blind')) $('spot-blind').onclick = () => goCircleSpot(...hallSpot('blindbox', 12), 0.03, false);
// Position the boot camera live at our new circular food promenade so the backdrop behind the entry card shows it immediately!
lookAtSpot(15.5, 31.8, 12, 42.4, 0.03);
if (TOUCH && !_menuBoardsBuilt) { _menuBoardsBuilt = true; for (const st of STALLS) menuBoard(st); }
document.body.classList.add('ready57');
window.__dbg = { westRooms,avenue,annexes,loadAnnex,annexHit,tapPick,buyURL,get held(){return held},arcade53, arcade, tickets51, pickCourtProduct, collectibles,pickModel,prodAimed,openNextBox,closePay,stacks,skyBooks,gallery,canGo,travelTo,loadWing,district,openFull,SHOPS, COUNTERS, cart, openPay, payNow, shopBagMesh, SHOP_IDS, MALL, bag, setShowing, showProd, buyBook, buyProd, hand, addMoney(a) { wallet = Math.max(reserved, Math.min(Number.MAX_SAFE_INTEGER, wallet + a)); localStorage.setItem('wallet', wallet); showWallet(false); }, placed, openSearch, guideTo, searchIndex, scene, camera, items, ensureInfo, aimed, pickUp, putBack, showImage, openReader, renderer, bookMeshes, roomMeshes, me, coverTex, makePin, lit, doCtx, carry, toggleMark, foodMenuItem, foodMesh, foodPortion, foodTablePosition, disposeFoodMesh, get state() { return { lvl, floorZ, fl, sit, ladder, food, ctx, menuOpen }; }, goFloor(k) { fl = k; curFZ = floorZ = FLOORS[k].z; }, prodMeshes, face };
status(`พร้อมแล้ว · ${placed.size.toLocaleString()} รายการ บนชั้น ${total.toLocaleString()} ชิ้น · ${TOUCH ? 'แตะ' : 'คลิก'}เพื่อเริ่มเดิน`);
window.bookstoreStartupReady?.();
// phones: if the tab was reloaded (Safari memory kill / accidental refresh) while walking, slip straight back in at the same spot
function resumeTouchRun() {
  if (!TOUCH) return;
  let s = null; try { s = JSON.parse(localStorage.getItem('bwPose') || 'null'); } catch {}
  if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.z) || Date.now() - (s.at || 0) > 300000) return;
  setTimeout(() => {
    try {
      if (document.body.classList.contains('entered59') || document.getElementById('start').style.display === 'none') return;
      document.body.classList.add('entered59');
      $('start').style.display = 'none';
      const f = Math.max(0, Math.min(FLOORS.length - 1, s.fl | 0));
      fl = f; curFZ = Number.isFinite(s.fz) ? s.fz : FLOORS[f].z; floorZ = curFZ; if (Number.isFinite(s.lvl)) lvl = s.lvl;
      camera.position.set(s.x, floorZ + (crouch ? 0.85 : 1.6), s.z);
      if (Number.isFinite(s.yaw) && Number.isFinite(s.pitch)) { camera.quaternion.setFromEuler(new THREE.Euler(s.pitch, s.yaw, 0, 'YXZ')); camQ.copy(camera.quaternion); }
      try { startTouch(); } catch {}
      try { music.start(); } catch {}
      flash?.(window.__bwSafe ? 'ยินดีต้อนรับกลับมา · เล่นต่อจากจุดเดิม (โหมดเสถียรสำหรับมือถือ)' : 'ยินดีต้อนรับกลับมา · เล่นต่อจากจุดที่เดินค้างไว้');
    } catch (err) { console.warn('resume failed', err); }
  }, 700);
}
resumeTouchRun();
addEventListener('pageshow', e => { if (e.persisted) resumeTouchRun(); });
addEventListener('visibilitychange', () => {
  if (!document.hidden && TOUCH) {
    try { const q = JSON.parse(localStorage.getItem('bwPose') || 'null'); if (q && Date.now() - (q.at || 0) < 600000) setTimeout(resumeTouchRun, 1200); } catch {}
  }
});

bakeContacts(FLOORS,COURT,courtShops);
// V97: skip non-book/non-food secondary GLBs (promenade54, bays, district/front, atrium53) to save RAM

// ---- AI customers (V62): 20 living visitors on the main floor, walking the store's own collision map.
setTimeout(() => {
  try {
    const bots = startBots62({
      scene, camera, counters: COUNTERS, shops: SHOPS, layout: LAY, fixtures: LAY.fixtures || [], stalls: STALLS,
      blocked: (x, y) => blockedOn(0, x, y), B, flash, shopBagMesh, floorZ: () => curFZ,
    });
    window.__dbg.bots62 = bots;
  } catch (err) { console.error('bots62 start failed', err); }
}, TOUCH ? 1600 : 900);
