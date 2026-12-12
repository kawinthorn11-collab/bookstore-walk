// mp.js: everyone who opens the site walks the same store. Peer-to-peer (WebRTC via Trystero; public signalling, no server
// or account). Rooms hold up to 20 people: a full room sends newcomers on to the next one.
// Each visitor shows as a figure with a name tag (visible through shelves), on the map, with the book they hold, whether they
// sit or eat, and their starred products.
import * as THREE from 'three';
import { courtProductPhoto, courtProductShop, isCourtConsumable, resolveCourtProduct } from './court-products.js?v=52';
const $ = id => document.getElementById(id);
const SEND_HZ = 10, CAP = 20;
const localPreview = ['localhost', '127.0.0.1'].includes(location.hostname);
const APP = 'kawinthorn11-collab/bookstore-walk' + (localPreview ? '/preview-' + location.port : '');
// the shop's admin (admin.html): Trystero verifies this userId's signature, so only the holder of its key can give money, kick or ban
const ADMINS = ['J8GAmjwlW12cDS6uzSNqLw'];

let room = null, me = null, roomNo = 1;
const peers = new Map();   // userId -> { obj, tag, target, yaw, s, book, pins }
const myName = () => ($('pname').value.trim() || localStorage.getItem('pname') || 'ผู้มาเยือน').slice(0, 20);
const hue = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
const colOf = id => `hsl(${hue(id)},70%,62%)`;

function tag(text, sub) {
  const c = document.createElement('canvas'); c.width = 320; c.height = sub ? 104 : 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,14,10,.8)'; g.beginPath(); g.roundRect(4, 6, 312, c.height - 12, 22); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '600 28px "Leelawadee UI","Segoe UI",sans-serif'; g.fillText(text, 160, 32, 296);
  if (sub) { g.font = '20px "Leelawadee UI","Segoe UI",sans-serif'; g.fillStyle = '#f0d39a'; g.fillText(sub, 160, 72, 296); }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sp.material.map.colorSpace = THREE.SRGBColorSpace; sp.renderOrder = 30; sp.scale.set(0.8, 0.8 * c.height / 320, 1); sp.position.y = 2.0; return sp;
}
function figure(id) {   // body capsule, head, nose (which way they face), two arms that come forward to hold a book
  const col = new THREE.Color(colOf(id)), g = new THREE.Group(), body = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }), skin = new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.7 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.9, 6, 14), mat); torso.position.y = 0.72;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), skin); head.position.y = 1.52;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), skin); nose.position.set(0, 1.52, -0.16);
  const arms = new THREE.Group(); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.4, 4, 8), mat); a.position.set(s * 0.25, 0.95, 0); arms.add(a); }
  body.add(torso, head, nose, arms); g.add(body);
  return { obj: g, body, arms };
}
function setBook(p, n) {   // the book a friend is holding, in their hands, with its cover
  if (p.bookN === n) return; p.bookN = n;
  if (p.book) { p.body.remove(p.book); p.book.material.forEach(m => { m.map?.dispose(); m.dispose(); }); p.book = null; }
  p.arms.children.forEach(a => { a.rotation.x = 0; a.position.z = 0; });
  if (n < 0) return;
  const { items, coverTex } = window.__dbg, it = items[n]; if (!it) return;
  const body = new THREE.Color().setRGB(it.bd[0] / 255, it.bd[1] / 255, it.bd[2] / 255, THREE.SRGBColorSpace);
  const side = new THREE.MeshStandardMaterial({ color: body }), front = new THREE.MeshStandardMaterial({ color: 0xffffff, map: coverTex(n) });
  if (!front.map) front.color.copy(body);
  p.book = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.03), [side, side, side, side, side, front]);   // cover faces away from them, toward you
  p.book.position.set(0, 1.12, -0.34); p.book.rotation.set(-0.5, Math.PI, 0); p.body.add(p.book);
  p.arms.children.forEach(a => { a.rotation.x = -1.1; a.position.z = -0.16; });
}
function setShow(p, idx, g = -1) {   // a shop item or blind-box figure a friend holds up to show, or the shop bag they just paid for (g: shop number)
  const key = g >= 0 ? 'g' + g : idx; if (p.showN === key) return; p.showN = key;
  if (p.show) {
    p.body.remove(p.show);
    if (p.show.material) { p.show.geometry?.dispose(); p.show.material.map?.dispose(); p.show.material.dispose(); }
    else p.show.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); });   // shopBagMesh shares bagTex, so keep map alive
    p.show = null;
  }
  if (p.bookN < 0) p.arms.children.forEach(a => { a.rotation.x = 0; a.position.z = 0; });
  if (g >= 0) { const id = window.__dbg.SHOP_IDS?.[g]; if (!id) return; p.show = window.__dbg.shopBagMesh(id, 1); p.show.position.set(0.3, 0.45, -0.05); p.body.add(p.show); return; }
  const it = window.__dbg.MALL?.items[idx];
  const source = typeof idx === 'string' ? courtProductPhoto(idx) :
    /^https:\/\//.test(it?.[2]) ? it[2] + '?width=256' : '';
  if (!source) return;
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  new THREE.TextureLoader().load(source, tx => { if (p.showN !== key) return tx.dispose(); tx.colorSpace = THREE.SRGBColorSpace; mat.map = tx; mat.needsUpdate = true; });
  p.show = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), mat); p.show.position.set(0, 1.18, -0.36); p.show.rotation.y = Math.PI; p.body.add(p.show);
  p.arms.children.forEach(a => { a.rotation.x = -1.1; a.position.z = -0.16; });
}
function setDish(p, s) {
  const { scene, foodMesh, foodPortion, foodTablePosition, disposeFoodMesh } = window.__dbg;
  const retail = s.courtDish;
  const dish = retail ? ['court', retail[0], retail[1], -1] : s.dish;
  const key = dish ? dish[0] + ':' + dish[1] : '';
  if (p.dishKey !== key) {
    if (p.dish) disposeFoodMesh(p.dish);
    p.dishKey = key;
    p.dish = dish ? foodMesh(dish[0], dish[1]) : null;
    if (retail && !p.dish) resolveCourtProduct(retail[0]).then(() => {
      if (p.dishKey !== key || !p.obj.parent || p.dish) return;
      p.dish = foodMesh('court', retail[0]);
      if (p.dish && setDish(p, p.s)) {
        setBook(p, -1);
        setShow(p, -1);
        holdDishPose(p);
        p.holdingFood = true;
      }
    }).catch(() => {});
  }
  if (!p.dish) return false;
  foodPortion(p.dish, dish[2]);
  const table = s.sit ? foodTablePosition(dish[3]) : null;
  if (table && Math.abs(table.y - .775 - s.fy) < .6 && Math.hypot(table.x - s.x, table.z - s.z) < 1.1) {
    if (p.dish.parent !== scene) scene.add(p.dish);
    p.dish.position.copy(table);
    return false;
  }
  if (p.dish.parent !== p.obj) p.obj.add(p.dish);
  p.dish.position.set(-0.11, retail && s.sit ? .60 : 1.02, -0.39);
  return true;
}
function holdDishPose(p) {
  p.arms.children.forEach(a => { a.rotation.x = -.93; a.position.z = -.15; });
}
function setPins(p, marks) {   // their starred products, in their colour
  const key = JSON.stringify(marks); if (key === p.pinKey) return; p.pinKey = key;
  for (const sp of p.pins) { window.__dbg.scene.remove(sp); sp.material.map.dispose(); sp.material.dispose(); }
  p.pins = marks.map(([, x, y, z]) => { const sp = window.__dbg.makePin(p.col); sp.position.set(x, y + 0.26, z); window.__dbg.scene.add(sp); return sp; });
}
// peer state comes from strangers: keep only the fields we use, as numbers/strings of sane size
const num = (v, lo, hi, d = 0) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
const str = (v, n) => (typeof v === 'string' ? v : '').replace(/[\x00-\x1f‪-‮⁦-⁩]/g, '').slice(0, n);
function clean(s) {
  s = s && typeof s === 'object' ? s : {};
  const nItems = window.__dbg.items.length;
  const d = s.dish;
  const [sku, bites] = Array.isArray(s.courtDish) ? s.courtDish : [];
  const courtDish = isCourtConsumable(sku) && Number.isInteger(bites) && bites >= 1 && bites <= 5 ? [sku, bites] : null;
  const showCourt = courtProductShop(s.sh) && !isCourtConsumable(s.sh);
  const menuItem = Array.isArray(d) && window.__dbg.foodMenuItem(d[0], d[1]);
  const dish = menuItem && Number.isInteger(d[2]) && d[2] >= 1 && d[2] <= 5
    ? [d[0], d[1], d[2], Number.isInteger(d[3]) ? d[3] : -1] : null;
  return { x: num(s.x, -200, 730), z: num(s.z, -320, 200), yaw: num(s.yaw, -7, 7), fy: num(s.fy, -20, 32), name: str(s.name, 20).trim() || 'ผู้มาเยือน',
    held: Number.isInteger(s.held) && s.held >= 0 && s.held < nItems ? s.held : -1, food: str(dish ? menuItem.n : s.food, 30), dish, courtDish, sh: showCourt || /^[bpg]\d{1,6}$/.test(s.sh) ? s.sh : '', sit: !!s.sit, carry: !!s.carry,
    marks: (Array.isArray(s.marks) ? s.marks : []).slice(0, 30).filter(m => Array.isArray(m)).map(m => [0, num(m[1], -200, 200), num(m[2], -20, 20), num(m[3], -200, 200)]) };
}
function upsert(id, s) {
  const { scene } = window.__dbg; s = clean(s);
  if (!peers.has(id) && peers.size >= CAP + 5) return;   // ignore a flood of fake peers
  let p = peers.get(id);
  if (!p) { p = { ...figure(id), target: new THREE.Vector3(s.x, s.fy || 0, s.z), yaw: s.yaw, pins: [], col: colOf(id), bookN: -1 }; p.obj.position.copy(p.target); scene.add(p.obj); peers.set(id, p); toast(`${s.name} เข้ามาในร้านแล้ว`); }
  const shownCourt = s.sh[0] === 'c' ? s.sh : null;
  const hi = window.__dbg.items[s.held]; if (hi && !hi.t) window.__dbg.ensureInfo(hi.z);
  const shB = s.sh[0] === 'b' ? +s.sh.slice(1) : -1, shP = s.sh[0] === 'p' ? +s.sh.slice(1) : -1, shG = s.sh[0] === 'g' ? +s.sh.slice(1) : -1, shIt = window.__dbg.items[shB];
  if (shIt && !shIt.t) window.__dbg.ensureInfo(shIt.z);
  const sub = s.food ? `🍽 ${s.food}` : shG >= 0 ? `🛍 ช้อปที่ ${window.__dbg.SHOP_IDS?.[shG] ? (window.__dbg.SHOPS?.[window.__dbg.SHOP_IDS[shG]]?.en || '') : ''}` : shP >= 0 ? `✋ ${(window.__dbg.MALL?.items[shP]?.[0] || '').slice(0, 26)}` : shB >= 0 ? `✋ ${(shIt?.t || '').slice(0, 26)}` : s.held >= 0 ? `📖 ${(hi?.t || '').slice(0, 26)}` : '';
  if (s.name !== p.name || sub !== p.sub) { if (p.tag) { p.obj.remove(p.tag); p.tag.material.map.dispose(); } p.tag = tag(s.name, sub); p.obj.add(p.tag); p.name = s.name; p.sub = sub; }
  p.target.set(s.x, s.fy || 0, s.z); p.yaw = s.yaw; p.s = s;
  p.body.position.y = s.sit ? -0.42 : 0; p.tag.position.y = s.sit ? 1.6 : 2.0;   // seated: lower, so friends at a table see each other across it
  const holdingFood = setDish(p, s), wasHoldingFood = p.holdingFood;
  if (wasHoldingFood && !holdingFood) p.arms.children.forEach(a => { a.rotation.x = 0; a.position.z = 0; });
  setBook(p, holdingFood ? -1 : shB >= 0 ? shB : s.carry ? -1 : s.held);
  const handsBusy = holdingFood || shB >= 0 || s.held >= 0;
  setShow(p, handsBusy ? -1 : shownCourt ?? shP, handsBusy ? -1 : shG);
  if (holdingFood) holdDishPose(p);
  p.holdingFood = holdingFood;
  setPins(p, s.marks || []);
  count();
}
function remove(id) {
  const p = peers.get(id); if (!p) return;
  if (p.dish) window.__dbg.disposeFoodMesh(p.dish);
  setPins(p, []); setShow(p, -1, -1); window.__dbg.scene.remove(p.obj); p.obj.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); });
  peers.delete(id); toast(`${p.name} ออกไปแล้ว`); count();
}
function leaveAll() { const old = room; room = null; window.__market?.disconnect(); for (const id of [...peers.keys()]) remove(id); old?.leave(); count(); }
const count = () => { $('mp').textContent = room ? `👥 ออนไลน์ ${peers.size + 1} คน${roomNo > 1 ? ` (ห้อง ${roomNo})` : ''}${peers.size ? ' · ' + [...peers.values()].map(p => p.name).join(', ') : ''}` : ''; };
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { el.style.opacity = 0; }, 3500); }
// for the map: friends' positions (Blender x/y), colour, name, floor, marks
window.__mpPeers = () => [...peers.values()].map(p => ({ x: p.obj.position.x, y: -p.obj.position.z, col: p.col, name: p.name, up: (p.s?.fy || 0) > 1, fy: p.s?.fy || 0, marks: p.s?.marks || [] }));

let joinRoom = null, roles = null;
async function join(n) {
  if(typeof RTCPeerConnection!=='function'){toast('อุปกรณ์นี้ไม่รองรับการเชื่อมต่อผู้เล่นอื่น · เดินคนเดียวได้');return}
  if (!joinRoom) ({ joinRoom, roles } = await import('./vendor/rtc-0.27.0.js'));
  const kicked = +localStorage.getItem('kickedUntil') || 0;
  if (kicked > Date.now()) { toast('แอดมินเชิญออกจากห้องออนไลน์ชั่วคราว — เดินเล่นคนเดียวได้ตามปกติ'); return; }
  roomNo = n; room = joinRoom({ appId: APP, use: [roles({ admins: ADMINS })] }, 'lobby-' + n);
  window.__market?.connect(room);
  const isAdmin = id => room.getRoles?.(id)?.includes('admin');
  const adm = room.makeAction('adm', { roles: ['admin'] });
  adm.onMessage((d, { userId }) => {   // only verified admins get through (checked again here)
    if (!isAdmin(userId) || !d || typeof d !== 'object') return;
    if (d.t === 'give') { const a = Math.round(num(d.amt, -1e12, 1e12)); window.__dbg.addMoney(a); toast(`💰 แอดมิน${a >= 0 ? 'ให้' : 'หัก'}เงินในเกม ฿${Math.abs(a).toLocaleString()}${d.msg ? ' — ' + str(d.msg, 60) : ''}`); }
    if (d.t === 'kick') { localStorage.setItem('kickedUntil', Date.now() + num(d.min, 1, 1440, 10) * 60000); leaveAll(); toast('แอดมินเชิญคุณออกจากห้องออนไลน์' + (d.msg ? ' — ' + str(d.msg, 60) : '')); }
    if (d.t === 'say') toast('📢 แอดมิน: ' + str(d.msg, 120));
  });
  room.onError?.(e => { if (e?.code === 'banned') { leaveAll(); toast('บัญชีนี้ถูกแอดมินแบนจากห้องออนไลน์'); } });
  me = room.makeUserState('pos', { x: 0, z: 0, yaw: 0, name: myName(), fy: 0 });
  me.onChange((s, { userId, self, removed }) => { if (self || isAdmin(userId)) return;   // the admin console watches unseen
    removed ? remove(userId) : upsert(userId, s); });
  count();
  // a full room (20 already there) sends us on to the next one
  setTimeout(() => { if (peers.size >= CAP && room) { leaveAll(); join(n + 1); } }, 4000);
}
let last = 0; const e = new THREE.Euler();
(function loop(t) {   // send my state ~10x a second; ease everyone else toward theirs every frame
  requestAnimationFrame(loop);
  if (!room || !window.__dbg) return;
  const { camera } = window.__dbg;
  if (t - last > 1000 / SEND_HZ) {
    last = t; e.setFromQuaternion(camera.quaternion, 'YXZ');
    me.set({ x: +camera.position.x.toFixed(2), z: +camera.position.z.toFixed(2), yaw: +e.y.toFixed(2), name: myName(), wal: +(localStorage.getItem('wallet') ?? 1000), ...window.__dbg.me() });
  }
  for (const p of peers.values()) {
    p.obj.position.lerp(p.target, 0.18);
    let d = p.yaw - p.obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.obj.rotation.y += d * 0.2;
  }
})(0);

$('pname').value = localStorage.getItem('pname') || '';
$('pname').addEventListener('click', e => e.stopPropagation());
$('pname').addEventListener('keydown', e => e.stopPropagation());
$('pname').addEventListener('change', () => localStorage.setItem('pname', $('pname').value.trim()));
// join as soon as the store has loaded (the store itself keeps working if signalling is unreachable)
const wait = () => window.__dbg ? join(1).catch(err => toast('เชื่อมต่อออนไลน์ไม่ได้: ' + err.message)) : setTimeout(wait, 300);
wait();
