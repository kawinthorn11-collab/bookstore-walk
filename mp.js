// mp.js: everyone who opens the site walks the same store. Peer-to-peer (WebRTC via Trystero; public signalling, no server
// or account). Rooms hold up to 20 people: a full room sends newcomers on to the next one.
// Each visitor shows as a figure with a name tag (visible through shelves), on the map, with the book they hold, whether they
// sit or eat, and their starred products.
import * as THREE from 'three';
const $ = id => document.getElementById(id);
const SEND_HZ = 10, CAP = 20, APP = 'kawinthorn11-collab/bookstore-walk';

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
function setPins(p, marks) {   // their starred products, in their colour
  const key = JSON.stringify(marks); if (key === p.pinKey) return; p.pinKey = key;
  for (const sp of p.pins) { window.__dbg.scene.remove(sp); sp.material.map.dispose(); sp.material.dispose(); }
  p.pins = marks.map(([, x, y, z]) => { const sp = window.__dbg.makePin(p.col); sp.position.set(x, y + 0.26, z); window.__dbg.scene.add(sp); return sp; });
}
function upsert(id, s) {
  const { scene } = window.__dbg;
  let p = peers.get(id);
  if (!p) { p = { ...figure(id), target: new THREE.Vector3(s.x, s.fy || 0, s.z), yaw: s.yaw, pins: [], col: colOf(id), bookN: -1 }; p.obj.position.copy(p.target); scene.add(p.obj); peers.set(id, p); toast(`${s.name} เข้ามาในร้านแล้ว`); }
  const hi = window.__dbg.items[s.held]; if (hi && !hi.t) window.__dbg.ensureInfo(hi.z);
  const sub = s.food ? `🍽 ${s.food}` : s.held >= 0 ? `📖 ${(hi?.t || '').slice(0, 26)}` : '';
  if (s.name !== p.name || sub !== p.sub) { if (p.tag) { p.obj.remove(p.tag); p.tag.material.map.dispose(); } p.tag = tag(s.name, sub); p.obj.add(p.tag); p.name = s.name; p.sub = sub; }
  p.target.set(s.x, s.fy || 0, s.z); p.yaw = s.yaw; p.s = s;
  p.body.position.y = s.sit ? -0.42 : 0; p.tag.position.y = s.sit ? 1.6 : 2.0;   // seated: lower, so friends at a table see each other across it
  setBook(p, s.carry ? -1 : s.held); setPins(p, s.marks || []);
  count();
}
function remove(id) {
  const p = peers.get(id); if (!p) return;
  setPins(p, []); window.__dbg.scene.remove(p.obj); p.obj.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); });
  peers.delete(id); toast(`${p.name} ออกไปแล้ว`); count();
}
const count = () => { $('mp').textContent = room ? `👥 ออนไลน์ ${peers.size + 1} คน${roomNo > 1 ? ` (ห้อง ${roomNo})` : ''}${peers.size ? ' · ' + [...peers.values()].map(p => p.name).join(', ') : ''}` : ''; };
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { el.style.opacity = 0; }, 3500); }
// for the map: friends' positions (Blender x/y), colour, name, floor, marks
window.__mpPeers = () => [...peers.values()].map(p => ({ x: p.obj.position.x, y: -p.obj.position.z, col: p.col, name: p.name, up: (p.s?.fy || 0) > 1, fy: p.s?.fy || 0, marks: p.s?.marks || [] }));

let joinRoom = null;
async function join(n) {
  joinRoom ||= (await import('https://esm.run/trystero@0.27.0')).joinRoom;
  roomNo = n; room = joinRoom({ appId: APP }, 'lobby-' + n);
  me = room.makeUserState('pos', { x: 0, z: 0, yaw: 0, name: myName(), fy: 0 });
  me.onChange((s, { userId, self, removed }) => { if (self) return; removed ? remove(userId) : upsert(userId, s); });
  count();
  // a full room (20 already there) sends us on to the next one
  setTimeout(() => { if (peers.size >= CAP && room) { const old = room; room = null; for (const id of [...peers.keys()]) remove(id); old.leave(); join(n + 1); } }, 4000);
}
let last = 0; const e = new THREE.Euler();
(function loop(t) {   // send my state ~10x a second; ease everyone else toward theirs every frame
  requestAnimationFrame(loop);
  if (!room || !window.__dbg) return;
  const { camera } = window.__dbg;
  if (t - last > 1000 / SEND_HZ) {
    last = t; e.setFromQuaternion(camera.quaternion, 'YXZ');
    me.set({ x: +camera.position.x.toFixed(2), z: +camera.position.z.toFixed(2), yaw: +e.y.toFixed(2), name: myName(), ...window.__dbg.me() });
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
