// Sky Circle — Ultra-light Circular Rotunda Mall (ONLY Bookstore + Food Hall & Cafe)
// Built from rotunda.glb (Blender 5.3, ~1.8 MB, ~30k tris, 4x512px shared textures -> ~5.3 MB VRAM)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { startBots62 } from './bots62.js?v=95';

window.__bwRotunda = true;
const $ = id => document.getElementById(id);
const B = (x, y, z) => new THREE.Vector3(x, z, -y); // Blender Z-up -> Three Y-up
const TOUCH = matchMedia('(any-pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /iPad|Macintosh/.test(navigator.userAgent)) || new URLSearchParams(location.search).has('touch');
document.body.classList.toggle('touch', TOUCH);

// ---------------- Free CPU canvas backing stores right after GPU upload ----------------
const _relSet = new WeakSet();
window.__bwCpuReleasedCount = 0;
function releaseCPU(tex) {
  if (!tex || tex.isCompressedTexture || tex.isDataTexture) return tex;
  const prev = tex.onUpdate;
  tex.onUpdate = t => {
    try { if (prev) prev(t); } catch {}
    t.onUpdate = null;
    try {
      const im = t.image;
      if (!im || _relSet.has(im)) return;
      _relSet.add(im);
      if (im.width && im.height && !t.userData.memW) { t.userData.memW = im.width; t.userData.memH = im.height; }
      if (typeof HTMLCanvasElement !== 'undefined' && im instanceof HTMLCanvasElement) {
        im.width = 0; im.height = 0;
      } else if (typeof im.close === 'function') {
        try { im.close(); } catch {}
      }
      t.userData.cpuReleased = true;
      window.__bwCpuReleasedCount++;
    } catch {}
  };
  return tex;
}
window.__bwReleaseCPU = releaseCPU;

function toast(msg, ms = 2600) {
  const el = $('rc-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('on'), ms);
}

// ---------------- Display refresh detector (for #b62-hz panel + HUD) ----------------
(function detectHz() {
  const t0 = performance.now(); let best = 0, n = 0, last = 0, w0 = t0;
  const step = t => {
    if (last) n++;
    last = t;
    const el = t - w0;
    if (el >= 700) {
      best = Math.max(best, Math.round(n * 1000 / el));
      window.__bwDisplayHz = best >= 132 ? 144 : best >= 100 ? 120 : best >= 75 ? 90 : 60;
      window.__bwHzRaw = best;
      n = 0; w0 = t;
      if (performance.now() - t0 > 12000) return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})();

// ---------------- Load compact data + Blender rotunda.glb ----------------
const setLoad = s => { const el = $('rc-load'); if (el) el.textContent = s; };
setLoad('กำลังโหลดห้างวงกลม…');
const [LAY, FOOD, gltf] = await Promise.all([
  fetch('./rotunda-layout.json?v=95').then(r => r.json()),
  fetch('./food.json').then(r => r.json()).catch(() => ({})),
  new GLTFLoader().loadAsync('./rotunda.glb?v=95'),
]);
setLoad('กำลังจัดชั้นหนังสือและเมนูอาหาร…');

// ---------------- Renderer (full crisp Retina up to 2.0 — scene is only ~30k tris!) ----------------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
const PR = Math.min(devicePixelRatio || 1, 2.0);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = false; // clean baked/architectural lighting -> blazing fast & crisp

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161d26);
scene.fog = new THREE.Fog(0x1a2028, 28, 52);

{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const re = new RoomEnvironment();
  scene.environment = pmrem.fromScene(re, 0.04).texture;
  scene.environmentIntensity = 0.42;
  re.dispose();
  pmrem.dispose();
}

// Balanced daylight-skylight + warm interior fill
scene.add(new THREE.HemisphereLight(0xf6f8fc, 0x5c4632, 0.85));
const keySun = new THREE.DirectionalLight(0xfff1d8, 0.95);
keySun.position.set(4, 14, -3);
scene.add(keySun);
const pNorth = new THREE.PointLight(0xffdfae, 16, 26, 1.5); pNorth.position.set(0, 4.6, -10.5); scene.add(pNorth);
const pSouth = new THREE.PointLight(0xffd7a0, 18, 26, 1.5); pSouth.position.set(0, 4.6, 10.5); scene.add(pSouth);

// Tune exported PBR materials for crispness & low overhead
const maxAniso = Math.min(TOUCH ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
gltf.scene.traverse(o => {
  if (!o.isMesh) return;
  const ms = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of ms) {
    if (!m) continue;
    if (m.map) { m.map.anisotropy = maxAniso; m.map.colorSpace = THREE.SRGBColorSpace; }
    if (m.name === 'EntryGlass') { m.transparent = true; m.opacity = 0.28; m.depthWrite = false; }
  }
});
scene.add(gltf.scene);

// ---------------- Crisp Sign & Menu Canvas Helpers ----------------
function makeSignTex(text, bg, fg, w = 512, h = 84, fontSize = 36) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(228,186,114,.65)'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${fontSize}px "Leelawadee UI","Segoe UI",Tahoma,sans-serif`;
  g.fillText(text, w / 2, h / 2 + 1, w - 28);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = maxAniso;
  releaseCPU(tx);
  return tx;
}

const interactables = []; // { type:'stall'|'zone'|'counter', id, label, pos:Vector3, dist }

// Zone & counter signs (crisp Thai labels)
for (const sg of LAY.signAnchors) {
  const isCounter = sg.kind === 'counter';
  const tx = makeSignTex(sg.label, isCounter ? '#173832' : '#241a14', '#ffe7b3', 512, 80, isCounter ? 32 : 34);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sg.w, sg.h), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }));
  mesh.position.copy(B(sg.x, sg.y, sg.z));
  mesh.rotation.y = sg.rot + Math.PI / 2;
  scene.add(mesh);
  if (isCounter) {
    interactables.push({ type: 'counter', id: sg.id, label: 'ชำระเงินหนังสือ (คลิก/E)', pos: B(sg.x, sg.y, 1.2) });
  }
}

// ---------------- Real Instanced Books (ONE single draw call!) ----------------
const bookPalette = [
  0x9a3b2e, 0x2c564f, 0x2b4560, 0xc79a44, 0x6b4b38, 0x475e42, 0x7f3d58, 0x3b4252,
  0xc97b42, 0xe8dfd0, 0x5c3d63, 0x2e646e, 0xb84a39, 0x7a6a4a, 0x334d3e, 0xd4b27a,
];
const bookPlacements = [];
const dummy = new THREE.Object3D();
const tmpCol = new THREE.Color();
let rngS = 1337; const rnd = () => ((rngS = (rngS * 1664525 + 1013904223) >>> 0) / 4294967296);

for (const sh of LAY.shelfAnchors) {
  const sides = sh.double ? [-1, 1] : [1];
  for (const side of sides) {
    for (const lz of sh.levels) {
      let cursor = -sh.w * 0.46;
      const end = sh.w * 0.46;
      while (cursor < end) {
        const thk = 0.032 + rnd() * 0.028;
        const hgt = 0.21 + rnd() * 0.095;
        const dep = 0.17 + rnd() * 0.04;
        if (rnd() < 0.06) { cursor += 0.07; continue; } // small breathing gap
        const a = sh.rot; // direction facing inward toward plaza
        const nx = Math.cos(a), ny = Math.sin(a);
        const tx = -ny, ty = nx;
        const depthOff = sh.double ? side * 0.15 : 0.08;
        const bx = sh.x + tx * (cursor + thk * 0.5) + nx * depthOff;
        const by = sh.y + ty * (cursor + thk * 0.5) + ny * depthOff;
        const bz = lz + hgt * 0.5;
        bookPlacements.push({ bx, by, bz, thk, hgt, dep, rot: a, col: bookPalette[Math.floor(rnd() * bookPalette.length)] });
        cursor += thk + 0.004;
      }
    }
  }
  interactables.push({
    type: 'zone', id: sh.zone, label: `📚 ${sh.label}`,
    pos: B(sh.x, sh.y, 1.3),
  });
}

const bookGeo = new THREE.BoxGeometry(1, 1, 1);
const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.0 });
const bookMesh = new THREE.InstancedMesh(bookGeo, bookMat, bookPlacements.length);
bookPlacements.forEach((p, i) => {
  dummy.position.copy(B(p.bx, p.by, p.bz));
  dummy.rotation.set(0, p.rot - Math.PI / 2, 0);
  dummy.scale.set(p.thk, p.hgt, p.dep);
  dummy.updateMatrix();
  bookMesh.setMatrixAt(i, dummy.matrix);
  tmpCol.setHex(p.col).offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.08);
  bookMesh.setColorAt(i, tmpCol);
});
bookMesh.instanceMatrix.needsUpdate = true;
if (bookMesh.instanceColor) bookMesh.instanceColor.needsUpdate = true;
scene.add(bookMesh);
window.__rcBookCount = bookPlacements.length;

// ---------------- Food Court Stalls & Backlit Real Menu Boards (food.json) ----------------
async function buildFoodBoard(m) {
  const hdrTex = makeSignTex(m.label, 'rgba(22,18,15,.92)', '#ffe7b3', 512, 84, 38);
  const hdr = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.50), new THREE.MeshBasicMaterial({ map: hdrTex, side: THREE.DoubleSide }));
  hdr.position.copy(B(m.hdr_x, m.hdr_y, m.hdr_z));
  hdr.rotation.y = m.rot + Math.PI / 2;
  scene.add(hdr);

  const st = LAY.stalls.find(s => s.name === m.id);
  interactables.push({
    type: 'stall', id: m.id, label: `🍜 ${m.label}`,
    pos: B(st.counter_x, st.counter_y, 1.2),
  });

  const list = FOOD[m.id] || [];
  if (!list.length) return;
  const W = 1024, H = 248;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const F = '"Leelawadee UI","Segoe UI",sans-serif';
  g.fillStyle = '#faf3e4'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2018'; g.fillRect(0, 0, W, 38);
  g.fillStyle = '#ffe9bf'; g.font = `700 22px ${F}`; g.textBaseline = 'middle';
  g.fillText(m.label, 14, 19);
  g.textAlign = 'right'; g.font = `500 16px ${F}`; g.fillText('แตะเพื่อสั่งอาหาร', W - 14, 19); g.textAlign = 'left';

  const shown = list.slice(0, 8);
  // Draw text immediately so board shows right away, then paint real dish thumbnails
  const cw = W / 4, ch = (H - 38) / 2;
  const drawDish = (d, i, im) => {
    const x = (i % 4) * cw, y = 38 + Math.floor(i / 4) * ch;
    g.fillStyle = i % 2 ? '#f0e4cd' : '#f7edda'; g.fillRect(x + 3, y + 3, cw - 6, ch - 6);
    const pw = 82, ph = ch - 14;
    if (im) {
      const s = Math.max(pw / im.naturalWidth, ph / im.naturalHeight);
      const sw = pw / s, sh = ph / s;
      g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x + 7, y + 7, pw, ph);
    } else {
      g.fillStyle = '#d7c6ab'; g.fillRect(x + 7, y + 7, pw, ph);
    }
    g.fillStyle = '#2a1a10'; g.font = `600 15px ${F}`;
    const name = String(d.n || '');
    g.fillText(name.slice(0, 12), x + pw + 14, y + 28, cw - pw - 20);
    if (name.length > 12) g.fillText(name.slice(12, 24), x + pw + 14, y + 48, cw - pw - 20);
    g.fillStyle = '#b43e1b'; g.font = `700 20px ${F}`;
    g.fillText(`฿${d.p}`, x + pw + 14, y + ch - 22);
  };
  shown.forEach((d, i) => drawDish(d, i, null));
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = maxAniso;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshBasicMaterial({ map: tx, color: 0xf4eee4 }));
  { const nx = Math.cos(m.rot), ny = Math.sin(m.rot); board.position.copy(B(m.x + nx * 0.22, m.y + ny * 0.22, m.z)); }
  board.rotation.y = m.rot + Math.PI / 2;
  scene.add(board);

  // Load real thumbnails lazily without blocking boot, then release CPU canvas
  await Promise.allSettled(shown.map((d, i) => new Promise(res => {
    if (!d.img) return res();
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.referrerPolicy = 'no-referrer';
    im.onload = () => { try { drawDish(d, i, im); } catch {} im.onload = im.onerror = null; res(); };
    im.onerror = () => { im.onload = im.onerror = null; res(); };
    im.src = d.img;
  })));
  tx.needsUpdate = true;
  releaseCPU(tx);
}
// Build stall headers immediately, stagger thumbnails gently
for (const m of LAY.menuAnchors) buildFoodBoard(m);

// ---------------- Exact Circular Collision (matches rotunda.glb 1:1!) ----------------
const { circles: COL_CIR, rects: COL_RECT, stallArc, wallBookArc } = LAY.solids;
const R_MAX = LAY.rWalk;
function blockedOn(x, y) {
  const r = Math.hypot(x, y);
  if (r > R_MAX) return true;
  let adeg = Math.atan2(y, x) * 180 / Math.PI;
  if (adeg < 0) adeg += 360;
  if (r > stallArc.rIn && adeg >= stallArc.a0 && adeg <= stallArc.a1) return true;
  if (r > wallBookArc.rIn && adeg >= wallBookArc.a0 && adeg <= wallBookArc.a1) return true;
  for (const c of COL_CIR) if (Math.hypot(x - c.cx, y - c.cy) < c.r + 0.25) return true;
  for (const b of COL_RECT) {
    const dx = x - b.cx, dy = y - b.cy;
    const cs = Math.cos(-b.ang), sn = Math.sin(-b.ang);
    const lx = dx * cs - dy * sn, ly = dx * sn + dy * cs;
    if (Math.abs(lx) < b.w * 0.5 + 0.22 && Math.abs(ly) < b.d * 0.5 + 0.22) return true;
  }
  return false;
}

// ---------------- Player Camera, Movement, Sit & Wallet ----------------
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 65);
const EYE_H = 1.60;
let yaw = -1.92, pitch = -0.02, sitting = false, savedPos = null;
camera.position.copy(B(-8.6, 3.6, EYE_H));
camera.rotation.order = 'YXZ';

let wallet = 2500;
try { const w = Number(localStorage.getItem('wallet')); if (Number.isFinite(w) && w >= 0) wallet = w; } catch {}
const saveWallet = () => { try { localStorage.setItem('wallet', String(wallet)); } catch {} const el = $('rc-wallet'); if (el) el.textContent = `฿${wallet.toLocaleString()}`; };
saveWallet();

const cart = [];
const heldInfo = { label: '' };

function syncCamera() { camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
syncCamera();

// Resize handler
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------- Wallet & Modals (Food Menu / Book Shelf) ----------------
const catalogCache = new Map();
async function loadZoneBooks(zone) {
  if (catalogCache.has(zone)) return catalogCache.get(zone);
  const p = fetch(`./info/${zone}.json`).then(r => r.ok ? r.json() : []).then(rows => rows
    .slice(0, 80)
    .map(r => ({ t: String(r[0] || ''), a: String(r[1] || ''), p: Math.max(20, Math.round(+r[2] || 250)), img: Array.isArray(r[4]) ? r[4][0] : '' }))
    .filter(x => x.t)
  ).catch(() => []);
  catalogCache.set(zone, p);
  return p;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function openFoodModal(stallId) {
  const st = LAY.stalls.find(s => s.name === stallId);
  const list = FOOD[stallId] || [];
  $('rc-m-title').textContent = st ? st.label : stallId;
  $('rc-m-sub').textContent = `ศูนย์อาหาร & คาเฟ่ · เงินคงเหลือ ฿${wallet.toLocaleString()}`;
  const grid = $('rc-m-grid');
  grid.innerHTML = list.map((d, i) => `
    <button class="rc-card" data-food="${i}">
      ${d.img ? `<img src="${esc(d.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
      <span class="t">${esc(d.n)}</span>
      <span class="p">฿${Number(d.p || 0).toLocaleString()}</span>
    </button>`).join('');
  grid.onclick = e => {
    const btn = e.target.closest('[data-food]'); if (!btn) return;
    const d = list[+btn.dataset.food]; if (!d) return;
    if (wallet < d.p) { toast('เงินไม่พอสำหรับเมนูนี้ครับ'); return; }
    wallet -= d.p; saveWallet();
    heldInfo.label = d.n;
    toast(`สั่ง “${d.n}” ฿${d.p} แล้ว · นั่งทานที่โต๊ะกลางได้เลย!`);
    closeModal();
  };
  $('rc-modal').classList.add('open');
  if (document.pointerLockElement) document.exitPointerLock();
}

async function openBookModal(zoneId) {
  const z = LAY.bookZones.find(b => b.id === zoneId);
  $('rc-m-title').textContent = z ? `📚 ${z.label}` : zoneId;
  $('rc-m-sub').textContent = 'กำลังโหลดรายชื่อหนังสือ…';
  const grid = $('rc-m-grid');
  grid.innerHTML = '';
  $('rc-modal').classList.add('open');
  if (document.pointerLockElement) document.exitPointerLock();
  const rows = await loadZoneBooks(zoneId);
  $('rc-m-sub').textContent = `${rows.length} เล่มแนะนำ · เงินคงเหลือ ฿${wallet.toLocaleString()}`;
  grid.innerHTML = rows.slice(0, 48).map((b, i) => `
    <button class="rc-card" data-book="${i}">
      ${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
      <span class="t">${esc(b.t)}</span>
      <span class="p">฿${b.p.toLocaleString()}</span>
    </button>`).join('') || '<p style="color:#aaa;padding:12px">ไม่พบข้อมูลหนังสือในหมวดนี้</p>';
  grid.onclick = e => {
    const btn = e.target.closest('[data-book]'); if (!btn) return;
    const b = rows[+btn.dataset.book]; if (!b) return;
    cart.push(b);
    toast(`หยิบ “${b.t.slice(0, 32)}” ใส่ตะกร้าแล้ว (${cart.length} เล่ม · ไปจ่ายที่เคาน์เตอร์)`);
    closeModal();
  };
}

function payCart() {
  if (!cart.length) { toast('ยังไม่มีหนังสือในตะกร้าครับ · แตะชั้นหนังสือเพื่อหยิบ'); return; }
  const sum = cart.reduce((a, b) => a + b.p, 0);
  if (wallet < sum) { toast(`เงินไม่พอ (ยอด ฿${sum.toLocaleString()} / มี ฿${wallet.toLocaleString()})`); return; }
  wallet -= sum; saveWallet();
  const n = cart.length; cart.length = 0;
  toast(`ชำระเงินสำเร็จ ${n} เล่ม · รวม ฿${sum.toLocaleString()} ขอบคุณครับ!`);
}

function closeModal() { $('rc-modal').classList.remove('open'); }
$('rc-m-close').onclick = closeModal;
$('rc-modal').addEventListener('click', e => { if (e.target.id === 'rc-modal') closeModal(); });

// Quick nearest-sit toggle
function toggleSit() {
  if (sitting) {
    sitting = false;
    if (savedPos) camera.position.copy(savedPos);
    camera.position.y = EYE_H;
    toast('ลุกขึ้นแล้ว');
    return;
  }
  const px = camera.position.x, py = -camera.position.z;
  let best = null, bd = 4.2;
  for (const s of LAY.seats) {
    const d = Math.hypot(px - s[0], py - s[1]);
    if (d < bd) { bd = d; best = s; }
  }
  // Or sit on the central olive-tree curved bench!
  const dr = Math.hypot(px, py);
  if (!best && dr < 4.5) {
    const a = Math.atan2(py, px);
    best = [2.55 * Math.cos(a), 2.55 * Math.sin(a), a, 0];
  }
  if (!best) { toast('เดินเข้าใกล้โต๊ะอาหารหรือม้านั่งกลางลานเพื่อนั่ง'); return; }
  savedPos = camera.position.clone();
  sitting = true;
  camera.position.set(best[0], 1.12, -best[1]);
  toast(heldInfo.label ? `นั่งทาน “${heldInfo.label}” ที่นี่เลย · กดลุกเมื่อพร้อม` : 'นั่งพักแล้ว · กดลุกเมื่อพร้อม');
}

// ---------------- Interaction Target Detection ----------------
let activeTarget = null;
function updatePrompt() {
  const px = camera.position.x, py = -camera.position.z;
  let best = null, bestD = 3.9;
  for (const it of interactables) {
    const d = Math.hypot(px - it.pos.x, py + it.pos.z);
    if (d < bestD) { bestD = d; best = it; }
  }
  activeTarget = best;
  const pr = $('rc-prompt');
  const ab = $('rc-use');
  if (best) {
    pr.textContent = `${best.label}${TOUCH ? ' · แตะปุ่มด้านล่าง' : ' · กด E'}`;
    pr.classList.add('on');
    ab.hidden = false;
    ab.textContent = best.type === 'stall' ? 'สั่งอาหาร' : best.type === 'counter' ? 'ชำระเงิน' : 'ดูหนังสือ';
  } else {
    pr.classList.remove('on');
    ab.hidden = true;
  }
  // Update zone label
  const r = Math.hypot(px, py);
  let adeg = Math.atan2(py, px) * 180 / Math.PI; if (adeg < 0) adeg += 360;
  const zn = r < 6.2 ? 'ลานกลาง · ต้นมะกอก' : (adeg >= 18 && adeg <= 162) ? '📚 โซนร้านหนังสือ' : (adeg >= 198 && adeg <= 342) ? '🍜 ศูนย์อาหาร & คาเฟ่' : 'ทางเชื่อมวงกลม';
  const zEl = $('rc-zone'); if (zEl) zEl.textContent = zn;
}

function doInteract() {
  if (!activeTarget) return;
  if (activeTarget.type === 'stall') openFoodModal(activeTarget.id);
  else if (activeTarget.type === 'zone') openBookModal(activeTarget.id);
  else if (activeTarget.type === 'counter') payCart();
}
$('rc-use').onclick = doInteract;
$('rc-sit').onclick = toggleSit;
$('rc-food-btn').onclick = () => openFoodModal('fc0');
$('rc-book-btn').onclick = () => openBookModal('thai_fiction');

// ---------------- Input (Desktop PointerLock + Smooth Mobile Joystick & Look) ----------------
const keys = new Set();
addEventListener('keydown', e => {
  if ($('rc-modal').classList.contains('open')) { if (e.code === 'Escape') closeModal(); return; }
  if (window.__uiBusy) return;
  keys.add(e.code);
  if (e.code === 'KeyE' && !e.repeat) doInteract();
  if (e.code === 'KeyF' && !e.repeat) toggleSit();
});
addEventListener('keyup', e => keys.delete(e.code));

let locked = false;
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; });
renderer.domElement.addEventListener('click', () => {
  if (TOUCH || $('rc-start').style.display !== 'none' || $('rc-modal').classList.contains('open')) return;
  if (!locked) renderer.domElement.requestPointerLock?.();
});
addEventListener('mousemove', e => {
  if (!locked) return;
  yaw -= e.movementX * 0.0022;
  pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0022));
  syncCamera();
});

// Mobile joystick + drag-look
let joyId = null, joyX = 0, joyY = 0, lookId = null, lookLX = 0, lookLY = 0;
const joyEl = $('rc-joy'), knobEl = $('rc-knob');
if (joyEl) {
  const updJoy = t => {
    const rc = joyEl.getBoundingClientRect();
    const dx = t.clientX - (rc.left + rc.width / 2), dy = t.clientY - (rc.top + rc.height / 2);
    const maxR = rc.width * 0.38;
    const d = Math.hypot(dx, dy) || 1;
    const cl = Math.min(d, maxR);
    joyX = (dx / d) * (cl / maxR);
    joyY = (dy / d) * (cl / maxR);
    knobEl.style.transform = `translate(${joyX * maxR}px, ${joyY * maxR}px)`;
  };
  joyEl.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; joyId = t.identifier; updJoy(t); }, { passive: false });
  joyEl.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) updJoy(t); }, { passive: false });
  const endJoy = e => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; joyX = joyY = 0; knobEl.style.transform = ''; } };
  joyEl.addEventListener('touchend', endJoy); joyEl.addEventListener('touchcancel', endJoy);
}
renderer.domElement.addEventListener('touchstart', e => {
  if ($('rc-start').style.display !== 'none') return;
  for (const t of e.changedTouches) if (lookId === null && t.identifier !== joyId) { lookId = t.identifier; lookLX = t.clientX; lookLY = t.clientY; }
}, { passive: true });
renderer.domElement.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === lookId) {
    const dx = t.clientX - lookLX, dy = t.clientY - lookLY;
    lookLX = t.clientX; lookLY = t.clientY;
    yaw -= dx * 0.0046;
    pitch = Math.max(-1.15, Math.min(1.15, pitch - dy * 0.0042));
    syncCamera();
  }
}, { passive: true });
const endLook = e => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
renderer.domElement.addEventListener('touchend', endLook);
renderer.domElement.addEventListener('touchcancel', endLook);

// ---------------- Circular Minimap ----------------
const mapC = $('rc-map'), mapG = mapC?.getContext('2d');
let botsRef = null;
function drawMinimap() {
  if (!mapG) return;
  const W = mapC.width, H = mapC.height, cx = W / 2, cy = H / 2, sc = (W * 0.44) / LAY.rOuter;
  mapG.clearRect(0, 0, W, H);
  // Circle floor
  mapG.fillStyle = 'rgba(26,32,36,.85)';
  mapG.beginPath(); mapG.arc(cx, cy, LAY.rOuter * sc, 0, Math.PI * 2); mapG.fill();
  // North bookstore arc (sage green)
  mapG.strokeStyle = '#6db894'; mapG.lineWidth = 7;
  mapG.beginPath(); mapG.arc(cx, cy, 13.8 * sc, Math.PI * 1.12, Math.PI * 1.88); mapG.stroke();
  // South food arc (warm amber)
  mapG.strokeStyle = '#e5a15a'; mapG.lineWidth = 7;
  mapG.beginPath(); mapG.arc(cx, cy, 14.8 * sc, Math.PI * 0.12, Math.PI * 0.88); mapG.stroke();
  // Central tree island
  mapG.fillStyle = '#4a7a52';
  mapG.beginPath(); mapG.arc(cx, cy, 2.5 * sc, 0, Math.PI * 2); mapG.fill();
  // Bots dots
  const raw = window.__bots62?.debug?.raw?.() || [];
  mapG.fillStyle = 'rgba(255,220,150,.78)';
  for (const b of raw) {
    const bx = cx + b.pos.x * sc, by = cy - b.pos.y * sc;
    mapG.beginPath(); mapG.arc(bx, by, 2.0, 0, Math.PI * 2); mapG.fill();
  }
  // Player arrow
  const px = cx + camera.position.x * sc, py = cy + camera.position.z * sc;
  mapG.save(); mapG.translate(px, py); mapG.rotate(-yaw);
  mapG.fillStyle = '#ffffff';
  mapG.beginPath(); mapG.moveTo(0, -5.5); mapG.lineTo(4, 4); mapG.lineTo(-4, 4); mapG.closePath(); mapG.fill();
  mapG.restore();
}

// ---------------- Boot 20 AI Customers (bots62.js + guest63.glb) ----------------
const counters = [
  { x: LAY.counter.x, y: LAY.counter.y, shop: 'books', along: 'x', len: 2.2, s: [0, -1], fz: 0 },
  { x: 11.2, y: -5.6, shop: 'cafe', along: 'x', len: 2.0, s: [0, 1], fz: 0 },
];
const shops = {
  books: { name: 'SKY BOOKS', col: '#2d5c4e' },
  cafe: { name: 'BEAN & LEAF', col: '#1f4d3b' },
};
const botFixtures = LAY.shelfAnchors.map(sh => ({ zone: sh.zone, x: sh.x, y: sh.y, t: sh.kind }));
const botLayout = {
  navBounds: LAY.navBounds,
  stalls: LAY.stalls,
  seats: LAY.seats,
  fixtures: botFixtures,
};

setTimeout(() => {
  try {
    botsRef = startBots62({
      scene, camera, counters, shops, layout: botLayout, fixtures: botFixtures, stalls: LAY.stalls,
      blocked: blockedOn, B, flash: toast, floorZ: () => 0,
    });
    window.__dbg.bots62 = botsRef;
  } catch (err) { console.error('bots62 start failed', err); }
}, 400);

// ---------------- Entry button ----------------
const enterBtn = $('rc-enter');
enterBtn.disabled = false;
enterBtn.textContent = 'เข้าสู่ห้างวงกลม Sky Circle';
setLoad(`พร้อมแล้ว · ${bookPlacements.length.toLocaleString()} เล่ม · 9 ร้านอาหาร & คาเฟ่ · ลูกค้า AI 20 คน`);
function enter() {
  $('rc-start').style.display = 'none';
  if (!TOUCH) renderer.domElement.requestPointerLock?.();
  toast('เดินได้แล้ว · เหนือ = ร้านหนังสือ · ใต้ = ศูนย์อาหาร & คาเฟ่');
}
enterBtn.onclick = e => { e.stopPropagation(); enter(); };
$('rc-start').onclick = () => enter();

// Debug handle for automated QA
window.__dbg = { scene, camera, renderer, layout: LAY, blocked: blockedOn, goFloor: () => {}, bots62: null, openFoodModal, openBookModal };
window.bookstoreStartupReady?.();

// ---------------- Render Loop (Uncapped -> smooth 60/120fps!) ----------------
const clock = new THREE.Clock();
let fpsN = 0, fpsAt = performance.now(), mapT = 0, uiT = 0;
const fwd = new THREE.Vector3(), right = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  if (document.hidden) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();

  if (!sitting && $('rc-start').style.display === 'none' && !$('rc-modal').classList.contains('open')) {
    let mx = 0, mz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (joyX || joyY) { mx += joyX; mz -= joyY; }
    if (mx || mz) {
      const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
      const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 5.6 : 3.6;
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const nx = camera.position.x + (fwd.x * mz + right.x * mx) * sp * dt;
      const nz = camera.position.z + (fwd.z * mz + right.z * mx) * sp * dt;
      if (!blockedOn(nx, -camera.position.z)) camera.position.x = nx;
      if (!blockedOn(camera.position.x, -nz)) camera.position.z = nz;
    }
  }

  renderer.render(scene, camera);

  fpsN++;
  if (now - fpsAt >= 500) {
    const f = Math.round(fpsN * 1000 / (now - fpsAt));
    window.__bwFps = f; fpsN = 0; fpsAt = now;
    const sEl = $('rc-stats');
    if (sEl) sEl.textContent = `${f} fps`;
  }
  if ((uiT += dt) > 0.2) { uiT = 0; updatePrompt(); }
  if ((mapT += dt) > 0.12) { mapT = 0; drawMinimap(); }
});
