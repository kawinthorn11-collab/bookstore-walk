// main.js: walk through the bookstore and pick up real books.
// room.glb = shelves, rib vault, tables and signs exported from Blender (bookstore_build.py NOBOOKS=1 + export_room.py).
// Books are placed here, by zone, from ../catalog/catalog.json (real items on sale at Kinokuniya Thailand) with their
// downloaded covers (../catalog/covers/<id>.jpg). Shelf copies use one cover+spine atlas; a picked book loads its full cover.
// Layout numbers mirror bookstore_build.py (Blender: X right, Y into the store, Z up). B() converts to three.js (Y up).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
const $ = id => document.getElementById(id);
const COVERS = './covers/';

// ---------- zones (must match the signs in bookstore_build.py) ----------
const ZONE_TH = { thai_fiction: 'นิยายไทย', thai_general: 'หนังสือไทย', english_fiction: 'นิยายต่างประเทศ', mystery_fantasy: 'สืบสวน · แฟนตาซี',
  business: 'ธุรกิจ · การลงทุน', art_design: 'ศิลปะ · การออกแบบ', food_travel: 'อาหาร · ท่องเที่ยว', manga: 'การ์ตูน', japanese: 'หนังสือญี่ปุ่น',
  chinese: 'หนังสือจีน', children: 'หนังสือเด็ก', science_history: 'วิทยาศาสตร์ · ประวัติศาสตร์', toys: 'ของเล่น · ของสะสม', stationery: 'เครื่องเขียน' };
const ROW_R = ['thai_fiction', 'thai_fiction', 'thai_fiction', 'thai_general', 'thai_general', 'thai_general', 'manga', 'manga', 'manga', 'manga', 'toys', 'toys'];
const ROW_L = ['english_fiction', 'english_fiction', 'english_fiction', 'mystery_fantasy', 'mystery_fantasy', 'mystery_fantasy', 'business', 'business', 'business', 'science_history', 'science_history', 'science_history'];
// typical book height (m) per zone: tankobon manga and Japanese bunko are small, art books and picture books are big
const ZONE_H = { manga: [0.18, 0.19], japanese: [0.15, 0.19], chinese: [0.2, 0.23], art_design: [0.24, 0.29], children: [0.2, 0.28], food_travel: [0.22, 0.27] };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 60);
camera.position.copy(B(-0.6, -1.6, 1.6)); camera.lookAt(B(0, 10, 1.4));
scene.add(new THREE.HemisphereLight(0xfff0dc, 0x40291a, 0.8));
for (const x of [-4.5, 0, 4.5]) for (const y of [1.5, 9, 16.5, 24]) {   // warm downlight pools along the aisles
  const l = new THREE.PointLight(0xffd9a8, 7, 11, 1.5); l.position.copy(B(x, y, 3.9)); scene.add(l);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- load catalog + covers ----------
const catalog = await (await fetch('./catalog.json')).json();
const items = [];
for (const [zone, list] of Object.entries(catalog)) for (const p of list) items.push({ ...p, zone, idx: items.length });
const byZone = {}; for (const it of items) (byZone[it.zone] ||= []).push(it);
let loaded = 0;
await Promise.all(items.map(it => new Promise(res => {
  const im = new Image(); im.onload = () => { it.im = im; it.aspect = im.naturalWidth / im.naturalHeight; $('load').textContent = `กำลังโหลดปก ${++loaded}/${items.length}`; res(); };
  im.onerror = () => { it.aspect = 0.68; res(); }; im.src = COVERS + it.id + '.jpg';
})));

// ---------- atlas: cover (CW x CH) + spine (SW x CH) per cell ----------
const AT = 4096, CW = 128, SW = 40, CH = 192, PERROW = Math.floor(AT / (CW + SW)), PERAT = PERROW * Math.floor(AT / CH);
const atlases = [];
const tmp = document.createElement('canvas'); tmp.width = tmp.height = 8; const tg = tmp.getContext('2d', { willReadFrequently: true });
function avg(im, sx, sw) { tg.clearRect(0, 0, 8, 8); tg.drawImage(im, sx, 0, sw, im.naturalHeight, 0, 0, 8, 8); const d = tg.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } return [r / 64, g / 64, b / 64]; }
function drawSpine(g, it, x, y, w, h) {
  const [r, gg, b] = it.spineRGB; g.fillStyle = `rgb(${r},${gg},${b})`; g.fillRect(x, y, w, h);
  const light = (r * .3 + gg * .59 + b * .11) > 140; g.fillStyle = light ? '#1a1410' : '#f6efe2';
  g.save(); g.translate(x + w / 2, y + h * .06); g.rotate(Math.PI / 2); g.textBaseline = 'middle';
  const title = it.title.replace(/\s*[:(（\[].*$/, '').slice(0, 60);
  let fs = Math.round(w * .5); g.font = `600 ${fs}px "Leelawadee UI","Yu Gothic","Microsoft YaHei",sans-serif`;
  while (g.measureText(title).width > h * .7 && fs > w * .26) { fs--; g.font = `600 ${fs}px "Leelawadee UI","Yu Gothic","Microsoft YaHei",sans-serif`; }
  g.fillText(title, 0, 0, h * .7);
  g.font = `${Math.round(w * .28)}px "Leelawadee UI","Segoe UI",sans-serif`; g.globalAlpha = .8; g.fillText((it.vendor || '').slice(0, 18), h * .74, 0, h * .2);
  g.restore(); g.globalAlpha = 1;
}
for (const it of items) {
  const a = Math.floor(it.idx / PERAT), k = it.idx % PERAT, px = (k % PERROW) * (CW + SW), py = Math.floor(k / PERROW) * CH;
  if (!atlases[a]) { const c = document.createElement('canvas'); c.width = c.height = AT; atlases[a] = c; }
  const g = atlases[a].getContext('2d');
  it.spineRGB = it.im ? avg(it.im, 0, Math.max(2, it.im.naturalWidth * .06)) : [120, 90, 60];
  it.bodyRGB = it.im ? avg(it.im, 0, it.im.naturalWidth) : [120, 90, 60];
  if (it.im) g.drawImage(it.im, px, py, CW, CH); else { g.fillStyle = '#7a5a3c'; g.fillRect(px, py, CW, CH); }
  drawSpine(g, it, px + CW, py, SW, CH);
  it.atlas = a; it.cell = [px / AT, 1 - (py + CH) / AT];
}
const atlasTex = atlases.map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; });

// ---------- book material: one unit box, faces picked in the shader ----------
// local axes: X across the cover, Y up the spine, Z through the thickness. +Z front cover, -Z back, -X spine, rest = page edges.
function bookMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.atlas = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aCell; attribute vec3 aCol; attribute float aKind; varying vec3 vLoc; varying vec3 vLN; varying vec2 vCell; varying vec3 vCol; varying float vKind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLoc = position; vLN = normal; vCell = aCell; vCol = aCol; vKind = aKind;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D atlas; varying vec3 vLoc; varying vec3 vLN; varying vec2 vCell; varying vec3 vCol; varying float vKind;`)
      .replace('#include <map_fragment>', `
      vec2 cs = vec2(${(CW / AT).toFixed(6)}, ${(CH / AT).toFixed(6)}), ss = vec2(${(SW / AT).toFixed(6)}, cs.y);
      vec2 pad = vec2(1.0 / ${AT}.0);
      vec3 c;
      if (vLN.z > 0.5) c = texture2D(atlas, vCell + pad + vec2(vLoc.x + 0.5, vLoc.y + 0.5) * (cs - 2.0 * pad)).rgb;
      else if (vLN.z < -0.5) c = vKind > 0.5 ? texture2D(atlas, vCell + pad + vec2(0.5 - vLoc.x, vLoc.y + 0.5) * (cs - 2.0 * pad)).rgb : vCol * 0.85;
      else if (vLN.x < -0.5) c = vKind > 0.5 ? vCol : texture2D(atlas, vCell + vec2(cs.x, 0.0) + pad + vec2(vLoc.z + 0.5, vLoc.y + 0.5) * (ss - 2.0 * pad)).rgb;
      else c = vKind > 0.5 ? vCol : vec3(0.80, 0.76, 0.68) * (0.9 + 0.1 * sin((vLN.x > 0.5 ? vLoc.z : vLoc.z + vLoc.x) * 900.0));
      diffuseColor.rgb *= c;`);
  };
  return m;
}

// ---------- placement ----------
const slots = [[], []];   // per atlas: {m: Matrix4, it, dims, kind}
const UP = new THREE.Vector3(0, 0, 1);   // Blender up
const _m = new THREE.Matrix4();
let seed = 7; const R = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), pick = a => a[(R() * a.length) | 0];
const isBox = it => it.type === 'nonbook';
function put(it, center, X, Y, Z, w, h, t) {   // vectors in Blender coords; X×Y must equal Z
  _m.makeBasis(B(X.x, X.y, X.z), B(Y.x, Y.y, Y.z), B(Z.x, Z.y, Z.z)).scale(new THREE.Vector3(w, h, t)).setPosition(B(center.x, center.y, center.z));
  slots[it.atlas].push({ m: _m.clone(), it, dims: [w, h, t], kind: isBox(it) ? 1 : 0 });
}
function bookSize(it, maxH, maxW = 0.29) {
  const [h0, h1] = ZONE_H[it.zone] || [0.2, 0.25];
  let h = Math.min(maxH, h0 + R() * (h1 - h0)), w = h * (it.aspect || 0.68);
  if (w > maxW) { w = maxW; h = w / it.aspect; }
  const t = it.zone === 'manga' || it.zone === 'japanese' ? 0.012 + R() * 0.008 : it.zone === 'children' && R() < .5 ? 0.008 + R() * 0.006 : 0.016 + R() * 0.03;
  return [w, h, t];
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rot = (rz, x, y) => V(Math.cos(rz) * x - Math.sin(rz) * y, Math.sin(rz) * x + Math.cos(rz) * y, 0);
// one shelf: local x from x0 to x1 at depth side s (front edge s*D), height z; frame at (ox, oy) turned rz
function shelf(zone, ox, oy, rz, x0, x1, s, D, z, maxH, faceOut) {
  const L = rot(rz, 1, 0), n = rot(rz, 0, s), at = (lx, ly, lz) => { const p = rot(rz, lx, ly); return V(ox + p.x, oy + p.y, lz); };
  const pool = byZone[zone]; let x = x0 + R() * 0.02;
  while (x < x1 - 0.03) {
    const it = pick(pool);
    if (isBox(it) || faceOut) {   // toys / stationery / face-out book: front toward the aisle
      let hh = Math.min(maxH, isBox(it) ? 0.1 + R() * 0.17 : bookSize(it, maxH)[1]), w = hh * it.aspect;
      if (w > 0.3) { w = 0.3; hh = w / it.aspect; }
      const d = isBox(it) ? Math.min(0.24, Math.max(0.04, w * (0.3 + R() * 0.6))) : 0.02;
      const copies = 1 + (R() * 2 | 0);
      if (x + w > x1) break;
      const lean = isBox(it) ? 0 : 0.2, Y = UP.clone().multiplyScalar(Math.cos(lean)).addScaledVector(n, -Math.sin(lean)), Z = n.clone().multiplyScalar(Math.cos(lean)).addScaledVector(UP, Math.sin(lean)), X = Y.clone().cross(Z);
      for (let c = 0; c < copies; c++) {   // copies stacked behind the front one
        const base = at(x + w / 2, s * (D - 0.03 - d / 2 - c * (d + 0.01)), z);
        if (Math.abs(D - 0.03 - d / 2 - c * (d + 0.01)) > D) break;
        put(it, base.addScaledVector(Y, hh / 2).addScaledVector(Z, isBox(it) ? 0 : -d / 2), X, Y, Z, w, hh, d);
      }
      x += w + 0.02 + R() * 0.03; continue;
    }
    if (R() < 0.03) { x += 0.04 + R() * 0.05; continue; }
    const [w, h, t] = bookSize(it, maxH), copies = 1 + (R() * 3.2 | 0);
    for (let c = 0; c < copies && x + t < x1; c++) {   // spine out: book -X = aisle normal
      const X = n.clone().negate(), Y = UP.clone(), Z = X.clone().cross(Y);
      put(it, at(x + t / 2, s * (D - 0.012 - w / 2), z + h / 2), X, Y, Z, w, h, t); x += t + 0.0015;
    }
  }
}
function gondola(zone, ox, oy, rz, bays, H, sides) {
  const levels = []; for (let i = 0; i < 12; i++) { const z = 0.13 + i * 0.33; if (z < H - 0.25) levels.push(z); }
  for (const s of sides) for (let b = 0; b < bays; b++) levels.forEach((z, li) =>
    shelf(zone, ox, oy, rz, b * 0.9 + 0.02, (b + 1) * 0.9 - 0.02, s, 0.34, z, 0.3, (li === 2 || li === 3) && R() < 0.3));
}
function endcap(zone, ox, oy, rz) {   // four face-out shelves facing the main aisle (local -x)
  for (const z of [0.13, 0.5, 0.87, 1.24]) shelf(zone, ox - Math.cos(rz) * 0.15, oy - Math.sin(rz) * 0.15, rz + Math.PI / 2, -0.34, 0.34, 1, 0.15, z, 0.32, true);
}
function table(zone, cx, cy) {
  const pool = byZone[zone], flat = (px, py, z, n) => {
    const it = pick(pool), [w, h, t] = bookSize(it, 0.3), a = (R() - .5) * .08;
    const Y = V(-Math.sin(a), Math.cos(a), 0), Z = UP.clone(), X = Y.clone().cross(Z);
    for (let i = 0; i < n; i++) put(it, V(px, py, z + t * (i + .5)), X, Y, Z, w, h, t);
  };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) flat(cx - 0.55 + i * 0.367, cy + (j - 0.5) * 0.42, 0.74, 2 + (R() * 4 | 0));
  for (let i = 0; i < 3; i++) flat(cx - 0.45 + i * 0.45, cy, 0.195, 3 + (R() * 4 | 0));
  for (let i = 0; i < 3; i++) {   // easel books at the front edge, facing the entrance
    const it = pick(pool), [w, h] = bookSize(it, 0.26), a = 0.21, n = V(0, -1, 0);
    const Y = UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, -Math.sin(a)), Z = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)), X = Y.clone().cross(Z);
    put(it, V(cx - 0.5 + i * 0.5, cy - 0.475 + 0.11, 0.75).addScaledVector(Y, h / 2), X, Y, Z, w, h, 0.02);
  }
}
const X0 = -8.2, X1 = 8.2, Y1 = 26.5;
for (let i = 0; i < 12; i++) {
  const y = 1.6 + i * 2.0;
  gondola(ROW_R[i], 1.9, y, 0, 3, 1.75, [1, -1]); endcap(ROW_R[i], 1.9, y, 0);
  gondola(ROW_L[i], -1.9, y, Math.PI, 3, 1.75, [1, -1]); endcap(ROW_L[i], -1.9, y, Math.PI);
}
for (let i = 0; i < 7; i++) {
  const y = -1.4 + i * 3.6;
  gondola(y + 1.8 < 9 ? 'japanese' : y + 1.8 < 18 ? 'chinese' : 'stationery', X1 - 0.2, y, Math.PI / 2, 4, 2.4, [1]);
  gondola(y + 1.8 < 12 ? 'art_design' : 'food_travel', X0 + 0.2, y + 3.6, -Math.PI / 2, 4, 2.4, [1]);
}
for (let i = 0; i < 4; i++) gondola(i < 2 ? 'children' : 'toys', -3.6 + i * 3.6, Y1 - 0.2, Math.PI, 4, 2.4, [1]);
[['thai_fiction', 3.0], ['english_fiction', 7.6], ['manga', 12.2], ['children', 16.8]].forEach(([z, y]) => table(z, 0, y));

// ---------- instanced meshes ----------
const box = new THREE.BoxGeometry(1, 1, 1);
const bookMeshes = slots.map((list, a) => {
  if (!list.length) return null;
  const g = box.clone(), n = list.length;
  const cell = new Float32Array(n * 2), col = new Float32Array(n * 3), kind = new Float32Array(n);
  const mesh = new THREE.InstancedMesh(g, bookMaterial(atlasTex[a]), n);
  const lin = new THREE.Color();
  list.forEach((s, i) => {
    mesh.setMatrixAt(i, s.m); cell.set(s.it.cell, i * 2); kind[i] = s.kind;
    const rgb = s.kind ? s.it.bodyRGB : s.it.spineRGB; lin.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace); col.set([lin.r, lin.g, lin.b], i * 3);
  });
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
  mesh.userData.slots = list; mesh.computeBoundingSphere(); scene.add(mesh); return mesh;
}).filter(Boolean);
console.log('placed', slots[0].length + slots[1].length, 'books/items from', items.length, 'titles');

// ---------- room ----------
const gltf = await new GLTFLoader().loadAsync('./room.glb');
gltf.scene.traverse(o => {
  if (!o.isMesh) return;
  const m = o.material;
  if (m.name.startsWith('american_walnut')) m.color.setRGB(1.0, 0.68, 0.45);   // the veneer reads grey under warm light otherwise
  if (m.name === 'void_black') m.color.setRGB(0.02, 0.015, 0.01);
});
scene.add(gltf.scene);

// ---------- walking + collisions (Blender XY rectangles) ----------
const controls = new PointerLockControls(camera, document.body);
const solids = [];
const rect = (x0, y0, x1, y1) => solids.push([Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]);
for (let i = 0; i < 12; i++) { const y = 1.6 + i * 2; rect(1.55, y - 0.4, 4.65, y + 0.4); rect(-1.55, y - 0.4, -4.65, y + 0.4); }
[3.0, 7.6, 12.2, 16.8].forEach(y => rect(-0.8, y - 0.52, 0.8, y + 0.52));
for (const x of [-6.2, -1.6, 1.6, 6.2]) for (const y of [0.6, 8.6, 16.6, 24.6]) rect(x - 0.3, y - 0.3, x + 0.3, y + 0.3);
rect(-6.95, -1.3, -3.85, -0.5); rect(-3.4, -1.45, -2.45, -0.95);
const BOUND = [-7.5, -2.4, 7.5, 25.85], RAD = 0.25;
const blocked = (bx, by) => bx < BOUND[0] || bx > BOUND[2] || by < BOUND[1] || by > BOUND[3] ||
  solids.some(([a, b, c, d]) => bx > a - RAD && bx < c + RAD && by > b - RAD && by < d + RAD);
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyE' && held) putBack(); });
addEventListener('keyup', e => { keys[e.code] = false; });
$('start').addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => { $('start').style.display = 'none'; });
controls.addEventListener('unlock', () => { if (held) putBack(); $('start').style.display = 'grid'; $('load').textContent = 'คลิกเพื่อเดินต่อ'; });

// ---------- pick up / inspect ----------
const ray = new THREE.Raycaster(); ray.far = 2.6;
let held = null;   // {mesh, i, slot, obj, t, dir, rx, ry}
function aimed() {
  ray.setFromCamera({ x: 0, y: 0 }, camera);
  const h = ray.intersectObjects(bookMeshes, false)[0];
  return h ? { mesh: h.object, i: h.instanceId, slot: h.object.userData.slots[h.instanceId] } : null;
}
function spineTexture(it) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 384; drawSpine(c.getContext('2d'), it, 0, 0, 80, 384);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const pageMat = new THREE.MeshStandardMaterial({ color: 0xcfc3ad, roughness: 0.9 });
function pickUp(hit) {
  const { slot, mesh, i } = hit, it = slot.it, [w, h, t] = slot.dims;
  const front = new THREE.TextureLoader().load(COVERS + it.id + '.jpg'); front.colorSpace = THREE.SRGBColorSpace; front.anisotropy = 8;
  const back = front.clone(); back.repeat.x = -1; back.offset.x = 1; back.needsUpdate = true;
  const body = new THREE.Color().setRGB(...(slot.kind ? it.bodyRGB : it.spineRGB).map(v => v / 255), THREE.SRGBColorSpace);
  const side = slot.kind ? new THREE.MeshStandardMaterial({ color: body, roughness: .5 }) : null;
  const mats = [side || pageMat, side || new THREE.MeshStandardMaterial({ map: spineTexture(it), roughness: .55 }), side || pageMat, side || pageMat,
    new THREE.MeshStandardMaterial({ map: front, roughness: .45 }), slot.kind ? new THREE.MeshStandardMaterial({ map: back, roughness: .45 }) : new THREE.MeshStandardMaterial({ color: body.clone().multiplyScalar(.85), roughness: .55 })];
  const obj = new THREE.Mesh(box, mats); obj.scale.set(w, h, t);
  const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(); m.decompose(p, q, new THREE.Vector3());
  obj.position.copy(p); obj.quaternion.copy(q); scene.add(obj);
  mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); mesh.instanceMatrix.needsUpdate = true;
  held = { mesh, i, m, obj, from: { p, q }, t: 0, dir: 1, rx: 0, ry: 0 };
  const zoneName = ZONE_TH[it.zone];
  $('info').innerHTML = `<b>${esc(it.title)}</b>${esc(it.vendor || '')}${it.price ? ` · ฿${Number(it.price).toLocaleString()}` : ''}<small>โซน ${zoneName} · ขยับเมาส์หมุนเล่ม · คลิกหรือกด E วางคืน</small>`;
  $('info').style.display = 'block';
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function putBack() { if (held) held.dir = -1; $('info').style.display = 'none'; }
document.addEventListener('mousedown', () => {
  if (!controls.isLocked) return;
  if (held) { if (held.dir > 0) putBack(); return; }
  const hit = aimed(); if (hit) pickUp(hit);
});
document.addEventListener('mousemove', e => { if (held && held.dir > 0 && controls.isLocked) { held.ry += e.movementX * 0.006; held.rx += e.movementY * 0.006; } });
// while holding, the camera must not turn: undo PointerLockControls' rotation
const camQ = new THREE.Quaternion();
controls.addEventListener('change', () => { if (held) camera.quaternion.copy(camQ); });

// ---------- loop ----------
const clock = new THREE.Clock(), vel = new THREE.Vector3();
let hoverT = 0;
function zoneAt(bx, by) {
  const row = Math.max(0, Math.min(11, Math.round((by - 1.6) / 2)));
  if (bx > 6.5) return by < 7.4 ? 'japanese' : by < 16.4 ? 'chinese' : 'stationery';
  if (bx < -6.5) return by < 12 ? 'art_design' : 'food_travel';
  if (by > 24.2) return bx < 0 ? 'children' : 'toys';
  if (bx > 1) return ROW_R[row]; if (bx < -1) return ROW_L[row]; return null;
}
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (controls.isLocked && !held) {
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 3.2 : 1.6) * dt;
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, camera.up);
    vel.copy(fwd).multiplyScalar(f).addScaledVector(right, r); if (vel.lengthSq() > 1) vel.normalize(); vel.multiplyScalar(sp);
    const p = camera.position;   // Blender x = p.x, y = -p.z; slide along walls by moving one axis at a time
    if (!blocked(p.x + vel.x, -p.z)) p.x += vel.x;
    if (!blocked(p.x, -(p.z + vel.z))) p.z += vel.z;
    camQ.copy(camera.quaternion);
    if ((hoverT += dt) > 0.12) {
      hoverT = 0; const a = aimed(); $('hover').textContent = a ? a.slot.it.title.slice(0, 70) : '';
      const z = zoneAt(p.x, -p.z); $('zone').textContent = z ? 'โซน ' + ZONE_TH[z] : '';
    }
  }
  if (held) {
    $('hover').textContent = '';
    held.t = Math.min(1, Math.max(0, held.t + held.dir * dt * 2.6));
    const e = held.t * held.t * (3 - 2 * held.t);
    const tgtP = camera.position.clone().add(new THREE.Vector3(0, -0.02, -0.42).applyQuaternion(camera.quaternion));
    const tgtQ = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(held.rx, held.ry, 0)));
    held.obj.position.lerpVectors(held.from.p, tgtP, e); held.obj.quaternion.slerpQuaternions(held.from.q, tgtQ, e);
    if (held.dir < 0 && held.t === 0) {
      held.mesh.setMatrixAt(held.i, held.m); held.mesh.instanceMatrix.needsUpdate = true;
      scene.remove(held.obj); held.obj.material.forEach(m => { m.map?.dispose(); m !== pageMat && m.dispose(); }); held = null;
    }
  }
  renderer.render(scene, camera);
});
$('load').textContent = 'คลิกเพื่อเริ่มเดิน';
window.__dbg = { scene, camera, items, slots, controls, aimed, pickUp, putBack };
