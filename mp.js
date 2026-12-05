// mp.js: walk the store together. Peer-to-peer (WebRTC via Trystero; public signalling, no server or account).
// A room lives in the URL hash (#room=xxxx): whoever opens the link joins. Everyone sees the others as a figure with a name tag.
import * as THREE from 'three';
const $ = id => document.getElementById(id);
const SEND_HZ = 12;

let room = null, me = null;
const peers = new Map();   // userId -> { obj, tag, target: Vector3, yaw }
const roomFromHash = () => (/(?:^|[#&])room=([\w-]{4,40})/.exec(location.hash) || [])[1];
const myName = () => ($('pname').value.trim() || localStorage.getItem('pname') || 'ผู้มาเยือน').slice(0, 20);
const hue = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;

function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,14,10,.78)'; g.beginPath(); g.roundRect(4, 8, 248, 48, 22); g.fill();
  g.fillStyle = '#fff'; g.font = '600 28px "Leelawadee UI","Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33, 236);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: true, transparent: true }));
  sp.material.map.colorSpace = THREE.SRGBColorSpace; sp.scale.set(0.8, 0.2, 1); sp.position.y = 1.95; return sp;
}
function figure(id, name) {   // simple person: body capsule, head, a nose so you can tell which way they face
  const col = new THREE.Color().setHSL(hue(id) / 360, 0.55, 0.5);
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.9, 6, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })); body.position.y = 0.72;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.7 })); head.position.y = 1.52;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), head.material); nose.position.set(0, 1.52, -0.16);
  g.add(body, head, nose); const tag = nameTag(name); g.add(tag);
  return { obj: g, tag, name };
}
function upsert(id, s) {
  const { scene } = window.__dbg;
  let p = peers.get(id);
  if (!p) { p = figure(id, s.name); p.target = new THREE.Vector3(s.x, 0, s.z); p.yaw = s.yaw; p.obj.position.copy(p.target); scene.add(p.obj); peers.set(id, p); toast(`${s.name} เข้ามาในร้านแล้ว`); }
  if (s.name !== p.name) { p.obj.remove(p.tag); p.tag = nameTag(s.name); p.obj.add(p.tag); p.name = s.name; }
  p.target.set(s.x, 0, s.z); p.yaw = s.yaw; p.zone = s.zone;
  count();
}
function remove(id) {
  const p = peers.get(id); if (!p) return;
  window.__dbg.scene.remove(p.obj); p.obj.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  peers.delete(id); toast(`${p.name} ออกไปแล้ว`); count();
}
const count = () => { $('mp').textContent = room ? `👥 ในห้อง ${peers.size + 1} คน${peers.size ? ' · ' + [...peers.values()].map(p => p.name).join(', ') : ' · รอเพื่อน…'}` : ''; };
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { el.style.opacity = 0; }, 3500); }

async function join(id) {
  if (room) return;
  const { joinRoom } = await import('https://esm.run/trystero@0.27.0');
  room = joinRoom({ appId: 'kawinthorn11-collab/bookstore-walk' }, 'store-' + id);
  me = room.makeUserState('pos', { x: 0, z: 0, yaw: 0, name: myName(), zone: '' });
  me.onChange((s, { userId, self, removed }) => { if (self) return; removed ? remove(userId) : upsert(userId, s); });
  for (const [uid, s] of Object.entries(me.getAll?.() || {})) if (s && uid !== room.selfId) upsert(uid, s);
  count();
  let last = 0; const e = new THREE.Euler();
  (function loop(t) {   // send my position ~12x a second; ease everyone else toward theirs every frame
    requestAnimationFrame(loop);
    const { camera } = window.__dbg;
    if (t - last > 1000 / SEND_HZ) {
      last = t; e.setFromQuaternion(camera.quaternion, 'YXZ');
      me.set({ x: +camera.position.x.toFixed(2), z: +camera.position.z.toFixed(2), yaw: +e.y.toFixed(2), name: myName(), zone: $('zone').textContent });
    }
    for (const p of peers.values()) {
      p.obj.position.lerp(p.target, 0.18);
      let d = p.yaw - p.obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.obj.rotation.y += d * 0.2;
    }
  })(0);
}

async function invite(e) {
  e?.stopPropagation();
  let id = roomFromHash();
  if (!id) { id = Math.random().toString(36).slice(2, 8); history.replaceState(null, '', '#room=' + id); }
  const link = location.href;
  try { await navigator.clipboard.writeText(link); toast('คัดลอกลิงก์ห้องแล้ว ส่งให้เพื่อนเปิดได้เลย'); } catch { prompt('ส่งลิงก์นี้ให้เพื่อน', link); }
  join(id).catch(err => toast('เชื่อมต่อห้องไม่ได้: ' + err.message));
}

$('pname').value = localStorage.getItem('pname') || '';
$('pname').addEventListener('click', e => e.stopPropagation());
$('pname').addEventListener('keydown', e => e.stopPropagation());
$('pname').addEventListener('change', () => localStorage.setItem('pname', $('pname').value.trim()));
$('invite').addEventListener('click', invite);
// opened from a friend's link: join straight away (the store itself keeps working if signalling is unreachable)
const wait = () => window.__dbg ? (roomFromHash() && join(roomFromHash()).catch(err => toast('เชื่อมต่อห้องไม่ได้: ' + err.message))) : setTimeout(wait, 300);
wait();
