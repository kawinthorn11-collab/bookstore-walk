// main.js: walk through the two-hall bookstore, pick up any real book or product, turn it over, flip through its
// photos and open a sample (Google Books preview, where one exists).
// Data: layout.json (fixtures, collisions, downlight grids; Blender coords X right, Y into the store, Z up),
// items.json (real items, shelf atlas cells, image paths on the Kinokuniya Thailand CDN), atlas/*.jpg, room.glb.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Music } from './music.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);   // Blender -> three
const $ = id => document.getElementById(id);
const status = s => { $('load').textContent = s; };

// ---------- data ----------
status('กำลังโหลดข้อมูลร้าน…');
const [LAY, DATA] = await Promise.all([fetch('./layout.json').then(r => r.json()), fetch('./items.json').then(r => r.json())]);
const { cdn: CDN, S, SW, SH, CW, CH, items } = DATA;
// phones/tablets: touch controls, half-size shelf atlases (atlas/m/) and shorter view distance
const TOUCH = matchMedia('(pointer: coarse)').matches, TEXK = TOUCH ? 0.5 : 1;
document.body.classList.toggle('touch', TOUCH);
const ZONE_TH = { manga_en: 'การ์ตูนภาษาอังกฤษ', manga_th: 'การ์ตูนไทย', manga_jp: 'การ์ตูนญี่ปุ่น', light_novel: 'ไลท์โนเวล', jump_shop: 'สินค้าคาแรกเตอร์',
  toys: 'ของเล่น · ของสะสม', thai_fiction: 'วรรณกรรม', thai_nonfiction: 'หนังสือไทยทั่วไป', english_fiction: 'นิยายต่างประเทศ', mystery_fantasy: 'สืบสวน · แฟนตาซี',
  business: 'ธุรกิจ · การลงทุน', self_psych: 'พัฒนาตนเอง · จิตวิทยา', science_history: 'วิทยาศาสตร์ · ประวัติศาสตร์', art_design: 'ศิลปะ · การออกแบบ',
  food_travel: 'อาหาร · ท่องเที่ยว', children: 'หนังสือเด็ก', japanese: 'หนังสือญี่ปุ่น', chinese: 'หนังสือจีน', languages: 'ภาษา · เตรียมสอบ', stationery: 'เครื่องเขียน · อุปกรณ์ศิลปะ',
  young_adult: 'วรรณกรรมเยาวชน', literature: 'วรรณกรรมต่างประเทศ', arts_media: 'ดนตรี · ภาพยนตร์ · ศิลปะ', society: 'สังคม · ศาสนา · ครอบครัว', hobbies: 'งานอดิเรก · กีฬา',
  jp_bunko: 'บุนโกะญี่ปุ่น', jp_general: 'หนังสือญี่ปุ่นทั่วไป', cn_more: 'วรรณกรรมจีน', thai_novels: 'นิยายไทย · นิยายแปล', thai_more: 'หนังสือไทยความรู้',
  kids_more: 'นิทาน · หนังสือเด็ก', gifts: 'ของขวัญ · เครื่องเขียน',
  ab_fiction: 'นิยายภาษาอังกฤษ', ab_nonfiction: 'สารคดี', ab_children: "Children's Books", ab_arts: 'ศิลปะ · ออกแบบ', ab_business: 'ธุรกิจ',
  ab_lifestyle: 'ไลฟ์สไตล์', ab_thailand: 'ไทย · อาเซียน', ab_travel: 'ท่องเที่ยว · แผนที่', ab_languages: 'พจนานุกรม · ภาษา', ab_thai_fic: 'นิยาย · วรรณกรรมไทย',
  ab_thai_non: 'หนังสือไทยความรู้', ab_thai_kids: 'หนังสือเด็กภาษาไทย', ab_magazines: 'นิตยสาร', ab_gifts: 'ของขวัญ · เครื่องเขียน' };
const ZONE_H = { manga_en: [0.18, 0.2], manga_th: [0.17, 0.19], manga_jp: [0.17, 0.19], light_novel: [0.15, 0.19], japanese: [0.15, 0.21], chinese: [0.2, 0.23],
  art_design: [0.24, 0.29], children: [0.19, 0.28], food_travel: [0.22, 0.27],
  jp_bunko: [0.15, 0.16], jp_general: [0.18, 0.21], cn_more: [0.2, 0.23], thai_novels: [0.19, 0.21], kids_more: [0.19, 0.28], young_adult: [0.2, 0.23], arts_media: [0.23, 0.29],
  ab_children: [0.19, 0.28], ab_thai_kids: [0.19, 0.26], ab_arts: [0.24, 0.29], ab_travel: [0.19, 0.23], ab_magazines: [0.27, 0.29], ab_thai_fic: [0.19, 0.21] };
const THIN = new Set(['manga_en', 'manga_th', 'manga_jp', 'light_novel', 'jp_bunko']);
const GOODS = new Set(['toys', 'jump_shop', 'stationery', 'gifts', 'ab_gifts']);
// which hall a point (Blender x, y) is in; book chunks never straddle halls so a whole hall can be skipped from outside
const hallAt = (x, y) => LAY.halls.findIndex(h => x >= h.x0 && x < h.x1 && y >= h.y0 && y < h.y1);
items.forEach((it, i) => { it.n = i; });

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.18;
scene.add(new THREE.HemisphereLight(0xffe9cf, 0x3a2617, 0.55));
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.08, 70);
camera.position.copy(B(...LAY.spawn).setY(1.6)); camera.lookAt(B(0, 10, 1.4));
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- Kinokuniya-style light: warm downlight pools from the ceiling grids, evaluated per pixel ----------
// Each grid is regular, so a surface only sums its nearest 3x3 lights: no real-time light objects, steady 60 fps.
const G = LAY.lights;
const lightUniforms = { uGrid: { value: G.map(g => new THREE.Vector4(g.x0, g.dx, g.y0, g.dy)) }, uGridN: { value: G.map(g => new THREE.Vector3(g.nx, g.ny, g.z)) } };
const LIGHT_GLSL = `
  uniform vec4 uGrid[${G.length}]; uniform vec3 uGridN[${G.length}];
  vec3 downlights(vec3 wp, vec3 n) {
    vec3 acc = vec3(0.0); vec2 bp = vec2(wp.x, -wp.z);
    for (int g = 0; g < ${G.length}; g++) {
      vec4 G4 = uGrid[g]; vec3 N = uGridN[g];
      vec2 f = (bp - G4.xz) / G4.yw;
      if (f.x < -1.0 || f.y < -1.0 || f.x > N.x || f.y > N.y) continue;
      vec2 c = floor(f + 0.5);
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
        vec2 ij = clamp(c + vec2(i, j), vec2(0.0), N.xy - 1.0);
        vec3 lp = vec3(G4.x + ij.x * G4.y, N.z - 0.05, -(G4.z + ij.y * G4.w));
        vec3 L = lp - wp; float d2 = dot(L, L); vec3 l = L * inversesqrt(d2);
        float cone = smoothstep(0.62, 0.93, l.y);                       // ~60 degree beam, soft edge
        acc += cone * max(dot(n, l), 0.0) / (0.6 + d2);
      }
      break;   // grids don't overlap: only the hall we're in
    }
    return acc * vec3(1.0, 0.8, 0.58);
  }`;
function lit(mat, extra, perVertex = false) {   // add the downlight term to a standard material (and run an optional extra patch)
  // perVertex: evaluate the lights once per corner instead of per pixel (books are small boxes; saves most of the cost)
  if (mat.userData.lit) return mat; mat.userData.lit = true;   // several merged groups can share one material
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    Object.assign(sh.uniforms, lightUniforms);
    const wp = `vec4 wpp = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wpp = instanceMatrix * wpp; wn = mat3(instanceMatrix) * wn;
        #endif
        wpp = modelMatrix * wpp; wn = normalize(mat3(modelMatrix) * wn);`;
    if (perVertex) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${LIGHT_GLSL}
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
${LIGHT_GLSL}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse += 3.2 * downlights(vWP, normalize(inverseTransformDirection(normal, viewMatrix))) * BRDF_Lambert(material.diffuseColor);`);
    }
    if (extra) extra(sh);
    if (prev) prev(sh, r);
  };
  mat.customProgramCacheKey = () => 'lit' + (perVertex ? 'v' : 'p') + (extra ? extra.name : '');
  return mat;
}

// ---------- shelf atlases ----------
status('กำลังโหลดภาพสันหนังสือและปก…');
const texLoader = new THREE.TextureLoader();
const loadTex = url => new Promise(res => texLoader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.flipY = true; res(t); }, undefined, () => res(null)));
const NSP = Math.ceil(items.length / (Math.floor(S / SW) * Math.floor(S / SH)));   // spine sheets in the atlas (at most 5)
const [cv0, cv1, ...SP] = await Promise.all(['cover0', 'cover1', ...Array.from({ length: NSP }, (_, k) => 'spine' + k)].map(n => loadTex(`./atlas/${TOUCH ? 'm/' : ''}${n}.jpg`)));
const SPL = Math.floor(S / SW) * Math.floor(S / SH), CPL = Math.floor(S / CW) * Math.floor(S / CH);
const cellS = n => { const l = Math.floor(n / SPL), k = n % SPL, cols = Math.floor(S / SW); return [l, (k % cols) * SW / S, 1 - (Math.floor(k / cols) * SH + SH) / S]; };
const cellC = c => { if (c < 0) return [-1, 0, 0]; const l = Math.floor(c / CPL), k = c % CPL, cols = Math.floor(S / CW); return [l, (k % cols) * CW / S, 1 - (Math.floor(k / cols) * CH + CH) / S]; };

function bookPatch(sh) {   // pick the face in the shader: +Z front cover, -Z back, -X spine, other faces page edges (books) or packaging (goods)
  Object.assign(sh.uniforms, { tS0: { value: SP[0] }, tS1: { value: SP[1] ?? SP[0] }, tS2: { value: SP[2] ?? SP[0] }, tS3: { value: SP[3] ?? SP[0] }, tS4: { value: SP[4] ?? SP[0] }, tC0: { value: cv0 }, tC1: { value: cv1 } });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
    attribute vec3 aS; attribute vec3 aC; attribute vec3 aCol; attribute vec3 aBody; attribute float aKind;
    varying vec3 vLoc; varying vec3 vLN; varying vec3 vS; varying vec3 vC; varying vec3 vCol; varying vec3 vBody; varying float vKind;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    vLoc = position; vLN = normal; vS = aS; vC = aC; vCol = aCol; vBody = aBody; vKind = aKind;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D tS0, tS1, tS2, tS3, tS4, tC0, tC1;
    varying vec3 vLoc; varying vec3 vLN; varying vec3 vS; varying vec3 vC; varying vec3 vCol; varying vec3 vBody; varying float vKind;
    vec3 cover(vec2 f) { vec2 cs = vec2(${(CW / S).toFixed(7)}, ${(CH / S).toFixed(7)}), p = vec2(0.6 / ${(S * TEXK).toFixed(1)});
      vec2 uv = vC.yz + p + f * (cs - 2.0 * p); return vC.x < 0.5 ? texture2D(tC0, uv).rgb : texture2D(tC1, uv).rgb; }
    vec3 spine(vec2 f) { vec2 cs = vec2(${(SW / S).toFixed(7)}, ${(SH / S).toFixed(7)}), p = vec2(0.6 / ${(S * TEXK).toFixed(1)});
      vec2 uv = vS.yz + p + f * (cs - 2.0 * p); return vS.x < 0.5 ? texture2D(tS0, uv).rgb : vS.x < 1.5 ? texture2D(tS1, uv).rgb : vS.x < 2.5 ? texture2D(tS2, uv).rgb : vS.x < 3.5 ? texture2D(tS3, uv).rgb : texture2D(tS4, uv).rgb; }`)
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
const bookMat = lit(new THREE.MeshStandardMaterial({ roughness: 0.6 }), bookPatch, true);

// ---------- placement ----------
let seed = 11; const R = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
// Every title has one place in the store, like a real shop: a zone is a queue in shelf order (series together, volumes 1, 2, 3…),
// and when a zone has more shelf than titles each title gets 2-3 copies side by side instead of turning up again elsewhere.
const clamp01 = (v, a, b) => Math.max(a, Math.min(b, v));
const normT = t => t.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, ' ').trim();
function seriesOf(t) {   // -> [series key, volume]
  t = t.replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0));   // Japanese titles use full-width digits
  let j = /^(.*?)\s*[<＜](\d+(?:\.\d+)?)[>＞]/.exec(t) || /^(.*?\D)\s+(\d{1,3})\s+[ー−\-]/.exec(t); if (j) return [normT(j[1]), +j[2]];
  let m = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(t); if (m) return [normT(m[2].replace(/\(.*?\)/g, '')), +m[1]];
  m = /^(.*?)[\s,:\-–]*(?:vol\.?|volume|book|เล่ม|#|第)\s*(\d+(?:\.\d+)?)/i.exec(t); if (m && m[1]) return [normT(m[1]), +m[2]];
  m = /^(.*?\D)\s*(\d{1,3}(?:\.\d)?)\s*(?:巻|卷)?\s*(?:[(（\[].*)?$/.exec(t); if (m && m[1].trim().length > 1) return [normT(m[1]), +m[2]];
  return [normT(t), 0];
}
const byZone = {}, seenT = new Set();
for (const it of items) {
  const k = normT(it.t) + '|' + (it.v || ''); if (seenT.has(k)) continue; seenT.add(k);   // the same title listed twice (two editions, both stores) shows once
  [it.sk, it.vol] = seriesOf(it.t); (byZone[it.z] ||= []).push(it);
}
for (const z in byZone) {   // series in a shuffled order, each series in volume order
  const order = new Map(); for (const it of byZone[z]) if (!order.has(it.sk)) order.set(it.sk, R());
  byZone[z].sort((a, b) => order.get(a.sk) - order.get(b.sk) || a.vol - b.vol || (a.t < b.t ? -1 : 1));
}
const cursor = {}, demand = {}, REP = {}, FILL = {}, fixDemand = new Map(); let curFix = null;
let counting = true;
const nextItem = z => {   // first pass only counts how many items each zone's shelves take
  demand[z] = (demand[z] || 0) + 1; fixDemand.set(curFix, (fixDemand.get(curFix) || 0) + 1); const p = byZone[z];
  if (counting) return p[demand[z] % p.length];
  const k = Math.floor((demand[z] - 1) / REP[z]); return GOODS.has(z) ? p[k % p.length] : p[k] || null;
};
const nextFace = nextItem;
const UP = new THREE.Vector3(0, 0, 1), V = (x, y, z) => new THREE.Vector3(x, y, z);
const rot = (rz, x, y) => V(Math.cos(rz) * x - Math.sin(rz) * y, Math.sin(rz) * x + Math.cos(rz) * y, 0);
const CHUNK = 7, chunks = new Map(), placed = new Set();
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
function put(it, c, X, Y, Z, w, h, t, full = false) {   // Blender-space centre and basis (X x Y = Z), size w x h x t; full: all six faces (table stacks, boxed goods)
  _m.makeBasis(B(X.x, X.y, X.z), B(Y.x, Y.y, Y.z), B(Z.x, Z.y, Z.z)).scale(_s.set(w, h, t)).setPosition(B(c.x, c.y, c.z));
  const key = hallAt(c.x, c.y) + ',' + Math.floor(c.x / CHUNK) + ',' + Math.floor(c.y / CHUNK) + (full ? ',f' : '');
  if (!chunks.has(key)) chunks.set(key, []);
  chunks.get(key).push({ m: _m.clone(), it, dims: [w, h, t] }); placed.add(it.n);
}
const isBox = it => it.k === 1;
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
  const copies = isBox(it) ? Math.max(1, Math.min(3, Math.floor(depthAvail / (d + 0.01)))) : 1;   // a face-out book hides any copies behind it
  for (let k = 0; k < copies; k++) put(it, base.clone().addScaledVector(n, -(d / 2 + k * (d + 0.01))).addScaledVector(Y, hh / 2), X, Y, Z, w, hh, d, isBox(it));
  return w;
}
function shelf(zone, ox, oy, rz, x0, x1, s, D, z, maxH, faceOut) {
  const n = rot(rz, 0, s), at = (lx, ly, lz) => { const p = rot(rz, lx, ly); return V(ox + p.x, oy + p.y, lz); };
  let x = x0 + R() * 0.02;
  if (!counting) x1 = x0 + (x1 - x0) * (FILL[zone] ?? 1);   // zones short of titles leave shelf space free rather than repeat a title many times
  const spineEnd = x0 + (x1 - x0) * (0.6 + R() * 0.2);   // spines fill most of the run, the rest shows a cover or two: room to breathe, not packed solid
  while (x < x1 - 0.03) {
    const goods = GOODS.has(zone);
    if (!faceOut && !goods && x > spineEnd) faceOut = true;
    if (faceOut || goods) {
      const it = goods ? nextItem(zone) : nextFace(zone);
      if (!it) break;
      if (isBox(it) || (faceOut && it.c >= 0)) {
        const w = standing(it, (wd) => at(x + wd / 2, s * (D - 0.02), z), n, maxH, D - 0.04, 0.2, x1 - x);
        if (!w) break;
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
      for (let c = 0; c < copies && x + t < x1; c++) {
        const X = n.clone().negate(), Y = UP.clone(), Z = X.clone().cross(Y);
        put(it, at(x + t / 2, s * (D - 0.012 - w / 2), z + h / 2), X, Y, Z, w, h, t); x += t + 0.004;
      }
      if (copies && x + t >= x1) x = x1;
    }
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
      const [w, h, t] = bookSize(it, 0.3), a = (R() - .5) * .08, Y = V(-Math.sin(a), Math.cos(a), 0), Z = UP.clone(), X = Y.clone().cross(Z);
      const n = 2 + (R() * 4 | 0); for (let k = 0; k < n; k++) put(it, V(px, py, top + t * (k + .5)), X, Y, Z, w, h, t, true);
    }
    if (!goods) for (let i = 0; i < 3; i++) {   // lower shelf stacks
      const it = nextFace(f.zone); if (!it) continue;
      const [w, h, t] = bookSize(it, 0.3), Y = V(0, 1, 0), Z = UP.clone(), X = Y.clone().cross(Z);
      const n = 3 + (R() * 4 | 0); for (let k = 0; k < n; k++) put(it, V(f.x - 0.45 + i * 0.45, f.y, 0.195 + t * (k + .5)), X, Y, Z, w, h, t, true);
    }
  }
}
}
const restart = () => { seed = 11; chunks.clear(); placed.clear(); fixDemand.clear(); for (const z in demand) demand[z] = 0; };
fill();   // pass 1: count shelf demand per zone and per fixture
// the manga hall: share its shelves among Thai / English / Japanese manga and light novels in proportion to how many titles each has
const MANGA = ['manga_en', 'manga_th', 'manga_jp', 'light_novel'];
{
  const P = z => byZone[z]?.length || 1, tot = MANGA.reduce((a, z) => a + (demand[z] || 0), 0), ptot = MANGA.reduce((a, z) => a + P(z), 0);
  const want = Object.fromEntries(MANGA.map(z => [z, tot * P(z) / ptot])), have = Object.fromEntries(MANGA.map(z => [z, demand[z] || 0]));
  const movable = LAY.fixtures.filter(f => MANGA.includes(f.zone) && f.t === 'gondola').sort((a, b) => (fixDemand.get(a) || 0) - (fixDemand.get(b) || 0));
  for (const f of movable) {
    const d = fixDemand.get(f) || 0, from = f.zone; if (have[from] - d < want[from]) continue;
    const to = MANGA.reduce((b, z) => (want[z] - have[z] > want[b] - have[b] ? z : b)); if (to === from || want[to] - have[to] < d / 2) continue;
    f.zone = to; have[from] -= d; have[to] += d;
  }
  restart(); fill();   // count again with the new split
}
for (const z in byZone) {   // at most ~3 copies of a title side by side; shelves stay at least 60% full
  const P = byZone[z].length, D = demand[z] || 0;
  FILL[z] = GOODS.has(z) ? 1 : clamp01(P * 3 / Math.max(1, D), 0.6, 1); REP[z] = Math.max(1, Math.ceil(D * FILL[z] / P));
}
console.log('copies per title', JSON.stringify(Object.fromEntries(Object.keys(byZone).map(z => [z, [byZone[z].length, demand[z] || 0, REP[z], +FILL[z].toFixed(2)]]))));
counting = false; restart();
fill();

// ---------- instanced chunks ----------
const box = new THREE.BoxGeometry(1, 1, 1), bookMeshes = [];
const lin = (rgb, out, o) => { const c = new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace); out[o] = c.r; out[o + 1] = c.g; out[o + 2] = c.b; };
let total = 0;
// shelf books never show their underside or the edge facing into the shelf: draw only spine, top and both covers
const SHELF_IDX = [1, 2, 4, 5].flatMap(f => Array.from(box.index.array.slice(f * 6, f * 6 + 6)));
for (const [key, list] of chunks) {
  const g = box.clone(), n = list.length; total += n;
  if (!key.endsWith(',f')) g.setIndex(SHELF_IDX);
  const aS = new Float32Array(n * 3), aC = new Float32Array(n * 3), aCol = new Float32Array(n * 3), aBody = new Float32Array(n * 3), aKind = new Float32Array(n);
  const mesh = new THREE.InstancedMesh(g, bookMat, n);
  list.forEach((s, i) => {
    mesh.setMatrixAt(i, s.m); aS.set(cellS(s.it.n), i * 3); aC.set(cellC(s.it.c), i * 3); aKind[i] = s.it.k;
    lin(s.it.sp, aCol, i * 3); lin(s.it.bd, aBody, i * 3);
  });
  for (const [k, a, sz] of [['aS', aS, 3], ['aC', aC, 3], ['aCol', aCol, 3], ['aBody', aBody, 3], ['aKind', aKind, 1]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, sz));
  mesh.userData.slots = list; mesh.userData.hall = +key.split(',')[0]; mesh.computeBoundingSphere(); mesh.computeBoundingBox(); scene.add(mesh); bookMeshes.push(mesh);
}
console.log('placed', total, 'copies;', placed.size, 'of', items.length, 'real items on display;', bookMeshes.length, 'chunks');

// ---------- room: merge static meshes per material so the whole store is a few dozen draw calls ----------
status('กำลังโหลดตัวร้าน…');
const gltf = await new GLTFLoader().loadAsync('./room.glb');
gltf.scene.updateMatrixWorld(true);
const groups = new Map();
gltf.scene.traverse(o => {
  if (!o.isMesh) return;
  const m = o.material, key = m.uuid + '|' + Object.keys(o.geometry.attributes).sort().join(',');
  const g = o.geometry.index ? o.geometry.clone() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const kk = m.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 1 : 0);
  if (!groups.has(kk)) groups.set(kk, { m, gs: [] }); groups.get(kk).gs.push(g);
});
const roomMeshes = [];
for (const { m, gs } of groups.values()) {
  if (m.name.startsWith('american_walnut')) m.color.setRGB(1.0, 0.7, 0.5);
  if (m.name === 'japanese_cedar_planks') { m.emissive = new THREE.Color(0x3a1e0c); m.emissiveIntensity = 1; if (m.map) m.emissiveMap = m.map; }   // uplit cedar
  if (m.name === 'rib_cream') { m.emissive = new THREE.Color(0x2a2118); }
  if (m.name === 'ceiling_white') { m.emissive = new THREE.Color(0x4a4440); }   // bounce light on the manga hall ceiling
  if (['marble_01', 'floor_tiles_08'].includes(m.name)) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }   // walkway/café floor sit on the main floor: no z-fighting
  if (m.name === 'leaf_ceiling') { m.emissive = new THREE.Color(0x6a665e); if (m.map) m.emissiveMap = m.map; }   // pale, softly lit leaf print
  if (m.name === 'void_black') m.color.setRGB(0.09, 0.05, 0.028);   // dark cedar behind the slats: black gaps shimmered while walking
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; }
  if (/^potted_plant.*(leaves|_04$)/.test(m.name)) { m.normalMap = null; m.roughnessMap = null; m.map = null; m.roughness = 0.85; m.color.setRGB(0.10, 0.20, 0.07); }   // veined leaf textures + normals sparkled while walking
  if (m.name === 'acrylic') { m.transparent = true; m.opacity = 0.16; m.depthWrite = false; }
  if (m.name === 'sign_text' || m.name === 'sign_ink') {   // glyph meshes alias once letters are a few pixels tall: blend into the board colour by pixel footprint
    const board = [...groups.values()].find(g => g.m.name === (m.name === 'sign_text' ? 'sign_board' : 'sign_white'))?.m.color.clone() ?? new THREE.Color(0.5, 0.5, 0.5);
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
  const geo = gs.length > 1 ? mergeGeometries(gs, false) : gs[0];
  if (!geo) { console.warn('merge failed', m.name); continue; }
  const mesh = new THREE.Mesh(geo, m); mesh.matrixAutoUpdate = false; scene.add(mesh); roomMeshes.push(mesh);
}
console.log('room draw calls', roomMeshes.length);

// ---------- walking + collisions ----------
const controls = new PointerLockControls(camera, document.body);
const solids = LAY.solids.concat(LAY.outside), BD = LAY.bounds, RAD = 0.25;
const blocked = (x, y) => x < BD[0] || x > BD[2] || y < BD[1] || y > BD[3] || solids.some(([a, b, c, d]) => x > a - RAD && x < c + RAD && y > b - RAD && y < d + RAD);
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space' && !e.repeat) jump();
  if (e.repeat) return;
  if (e.code === 'KeyC') doCtx();
  if (e.code === 'KeyN') music.toggle();
  if (menuOpen && /^Digit[1-9]$/.test(e.code)) order(+e.code.slice(5) - 1);
  if (e.code === 'KeyK') { if (held && !held.carry) toggleMark(); else toggleMarks(); }
  if (e.code === 'KeyQ' && held) carry(!held.carry);
  if (e.code === 'KeyM') $('map').style.display = $('map').style.display === 'block' ? 'none' : 'block';
  if (!held) return;
  if (e.code === 'KeyE') putBack();
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') showImage(held.img + (e.code === 'ArrowRight' ? 1 : -1));
  if (e.code === 'KeyR') openReader();
  if (e.code === 'KeyB') openBuy();
});
addEventListener('keyup', e => { keys[e.code] = false; });
// full screen: button on the start screen, F key, or the corner button; pointer lock follows so you can walk straight away
// full screen and pointer lock are both requested inside the same click/key gesture (a later .then() loses the gesture);
// Esc leaves both in Chrome, so resuming from the start screen goes back to full screen if the visitor chose it
let wantFull = false, fsSwitchT = 0;
// requestFullscreen uses up the click's activation, so pointer lock is requested first, in the same click
const enterFull = lockAfter => {
  if (!document.fullscreenEnabled) { status('เบราว์เซอร์นี้/หน้าที่ฝังอยู่ไม่อนุญาตเต็มจอ — เปิดลิงก์ในแท็บ Chrome/Edge ปกติ หรือกด F11'); if (lockAfter) controls.lock(); return; }
  wantFull = true; fsSwitchT = performance.now();
  if (lockAfter && !readerOpen) controls.lock();
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => navigator.keyboard?.lock?.(['Escape']).catch(() => {}))
    .catch(err => status('เข้าเต็มจอไม่ได้: ' + err.message + ' — ลองกด F11'));
};
const toggleFull = lock => { if (document.fullscreenElement) { wantFull = false; document.exitFullscreen(); } else enterFull(lock); };
$('full').addEventListener('click', e => { e.stopPropagation(); toggleFull(true); });
$('fullbtn').addEventListener('click', e => { e.stopPropagation(); toggleFull(false); });
addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !readerOpen) toggleFull(false); });
document.addEventListener('fullscreenchange', () => { fsSwitchT = performance.now(); $('fullbtn').textContent = document.fullscreenElement ? '⤡ ออกจากเต็มจอ' : '⛶ เต็มจอ'; });
$('start').addEventListener('click', () => { music.start(); if (TOUCH) startTouch(); else if (wantFull && !document.fullscreenElement) enterFull(true); else controls.lock(); });
controls.addEventListener('lock', () => { $('start').style.display = 'none'; });
controls.addEventListener('unlock', () => {
  if (readerOpen) return;
  if (held?.carry) carry(false);
  // the browser drops pointer lock while it switches to/from full screen: that is not the visitor leaving, so re-lock on the next click
  if (performance.now() - fsSwitchT < 800 && document.fullscreenElement) { status('คลิกเพื่อเดินต่อ'); $('start').style.display = 'grid'; return; }
  if (held) putBack(); $('start').style.display = 'grid'; status('คลิกเพื่อเดินต่อ');
});

// ---------- pick up / inspect ----------
const ray = new THREE.Raycaster(); ray.far = 2.8;
const _box = new THREE.Box3();
function aimed(ndc = { x: 0, y: 0 }) {
  ray.setFromCamera(ndc, camera);
  const near = bookMeshes.filter(m => ray.ray.intersectsBox(_box.copy(m.boundingBox)) && m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + 3);
  const h = ray.intersectObjects(near, false)[0];
  return h ? { mesh: h.object, i: h.instanceId, slot: h.object.userData.slots[h.instanceId] } : null;
}
const imgURL = (it, k, w = 1000) => it.im[k].startsWith('http') ? it.im[k] : CDN + it.im[k] + '?width=' + w;
// Asia Books' image server sends no CORS header: its photos can be shown as <img> but not used as WebGL textures
const noCors = it => it.im[0]?.startsWith('https://media.asiabooks.com');
const buyURL = it => it.u || 'https://kinokuniya.co.th/products/' + it.h;
const shopName = it => it.u ? 'Asia Books' : 'Kinokuniya';
function openBuy() { if (held) window.open(buyURL(held.it), '_blank', 'noopener'); }
const pageMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb6, roughness: 0.9 });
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
let held = null, readerOpen = false;
function pickUp(hit) {
  const { slot, mesh, i } = hit, it = slot.it, [w, h, t] = slot.dims;
  const body = new THREE.Color().setRGB(it.bd[0] / 255, it.bd[1] / 255, it.bd[2] / 255, THREE.SRGBColorSpace);
  const frontMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .42 });
  const backMat = new THREE.MeshStandardMaterial({ color: body.clone().multiplyScalar(.85), roughness: .5 });
  const side = it.k ? new THREE.MeshStandardMaterial({ color: body.clone().multiplyScalar(.9), roughness: .5 }) : null;
  const mats = [side || pageMat, side || new THREE.MeshStandardMaterial({ map: spineTex(it), roughness: .55 }), side || pageMat, side || pageMat, frontMat, backMat];
  const obj = new THREE.Mesh(box, mats); obj.scale.set(w, h, t);
  const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(); m.decompose(p, q, new THREE.Vector3());
  obj.position.copy(p); obj.quaternion.copy(q); scene.add(obj);
  mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); mesh.instanceMatrix.needsUpdate = true;
  const dist = Math.max(0.4, Math.max(w, h) * 1.55);
  held = { mesh, i, m, obj, it, from: { p, q }, t: 0, dir: 1, rx: 0, ry: 0, dist, img: 0, frontMat, backMat, tex: [] };
  // full-size images straight from the store's CDN: image 0 on the front; for books the 2nd image (usually the back cover) on the back
  const loadImg = (k, mat) => texLoader.load(imgURL(it, k), tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; if (held?.obj === obj) { held.tex.push(tx); mat.map = tx; mat.color.set(0xffffff); mat.needsUpdate = true; } else tx.dispose(); });
  if (!noCors(it)) { loadImg(0, frontMat); if (it.im.length > 1) loadImg(1, backMat); }
  else if (it.c >= 0) {   // low-res cover from the shelf atlas (same GPU texture, just a window onto it)
    const [l, u0, v0] = cellC(it.c), tx = (l ? cv1 : cv0).clone(); tx.repeat.set(CW / S, CH / S); tx.offset.set(u0, v0); tx.needsUpdate = true;
    held.tex.push(tx); frontMat.map = tx; }
  else frontMat.color.copy(body);
  infoPanel();
}
function infoPanel() {
  const it = held.it, n = it.im.length;
  const extras = [n > 1 ? `ภาพ ${held.img + 1}/${n} (← →)` : 'มีภาพเดียว', it.i ? 'R ลองเปิดตัวอย่างเนื้อหา' : null, 'Q ถือเดินไปนั่งอ่าน', `K ${isMarked(it.n) ? 'เลิกมาร์ค' : 'มาร์คไว้'}`].filter(Boolean).join(' · ');
  $('info').innerHTML = `<b>${esc(it.t)}</b>${esc(it.v || '')}${it.p ? ` · ฿${Number(it.p).toLocaleString()}` : ''}${it.i ? ` · ISBN ${it.i}` : ''}
    ${noCors(it) ? `<img src="${esc(imgURL(it, held.img))}" alt="" referrerpolicy="no-referrer">` : ''}
    <a href="${esc(buyURL(it))}" target="_blank" rel="noopener">🛒 ดู / สั่งซื้อที่ ${shopName(it)}${touchOn ? '' : ' (กด B)'}</a>
    ${touchOn ? `<div class="tbar">${n > 1 ? '<button data-a="prev">◀</button><button data-a="next">▶</button>' : ''}${it.i ? '<button data-a="read">📖 ตัวอย่าง</button>' : ''}<button data-a="carry">🚶 ถือเดิน</button><button data-a="mark">${isMarked(it.n) ? '★ เลิกมาร์ค' : '⭐ มาร์ค'}</button><button data-a="back">↩ วางคืน</button></div>
    <small>โซน ${ZONE_TH[it.z] || it.z} · ${n > 1 ? `ภาพ ${held.img + 1}/${n} · ` : ''}ลากนิ้วหมุนดูรอบ</small>`
    : `<small>โซน ${ZONE_TH[it.z] || it.z} · ${extras} · ขยับเมาส์หมุนดูรอบ · คลิก/E วางคืน</small>`}`;
  $('info').style.display = 'block'; $('tPick').textContent = '↩ วาง';
}
function showImage(k) {
  const it = held.it, n = it.im.length; if (n < 2) return;
  held.img = (k + n) % n; infoPanel(); if (noCors(it)) return;
  texLoader.load(imgURL(it, held.img), tx => { tx.colorSpace = THREE.SRGBColorSpace; if (!held) return tx.dispose(); held.tex.push(tx); held.frontMat.map = tx; held.frontMat.needsUpdate = true; held.ry = 0; held.rx = 0; });
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function putBack() { if (held) { held.dir = -1; held.carry = false; } $('info').style.display = 'none'; $('tPick').textContent = '✋ หยิบ'; }
document.addEventListener('mousedown', e => {
  if (!controls.isLocked || e.button !== 0) return;
  if (held) { if (held.carry) carry(false); else if (held.dir > 0) putBack(); return; }
  const hit = aimed(); if (hit) pickUp(hit);
});
document.addEventListener('mousemove', e => { if (held && held.dir > 0 && !held.carry && controls.isLocked) { held.ry += e.movementX * 0.007; held.rx += e.movementY * 0.007; } });
const camQ = new THREE.Quaternion();
controls.addEventListener('change', () => { if (held && !held.carry) camera.quaternion.copy(camQ); });

// ---------- touch: Roblox-style thumbstick wherever the left thumb lands, drag elsewhere to look, tap to pick up ----------
let touchOn = false, jumpT = -1;
const joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, look = { id: null }, eul = new THREE.Euler(0, 0, 0, 'YXZ'), JR = 56;
const jump = () => { if (jumpT < 0 && !held) jumpT = 0; };
function startTouch() {
  music.start(); touchOn = true; $('start').style.display = 'none'; $('touch').style.display = 'block';
  if (document.fullscreenEnabled && !document.fullscreenElement)
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
function stopTouch() { touchOn = false; putBack(); $('touch').style.display = 'none'; $('start').style.display = 'grid'; status('แตะเพื่อเดินต่อ'); }
function tapPick(ndc) { if (held) { if (held.carry) carry(false); else if (held.dir > 0) putBack(); return; } const hit = aimed(ndc); if (hit) pickUp(hit); }
const joyAt = (x, y) => { $('joy').style.left = x - JR + 'px'; $('joy').style.top = y - JR + 'px'; };
renderer.domElement.addEventListener('pointerdown', e => {
  if (!touchOn || e.pointerType === 'mouse') return;
  if (e.clientX < innerWidth * 0.42 && joy.id === null) { Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); joyAt(e.clientX, e.clientY); $('joy').classList.add('on'); }
  else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
});
addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) {
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy); if (l > JR) { dx *= JR / l; dy *= JR / l; }
    joy.x = dx / JR; joy.y = dy / JR; $('knob').style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id) {
    const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY;
    if (held && !held.carry) { if (held.dir > 0) { held.ry += dx * 0.012; held.rx += dy * 0.012; } return; }
    eul.setFromQuaternion(camera.quaternion); eul.y -= dx * 0.006; eul.x = Math.max(-1.45, Math.min(1.45, eul.x - dy * 0.006)); camera.quaternion.setFromEuler(eul);
  }
});
const endPointer = tap => e => {
  if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('knob').style.transform = ''; $('joy').classList.remove('on'); joyAt(90, innerHeight - 110); }
  else if (e.pointerId === look.id) {
    look.id = null;   // a quick tap without dragging picks up what is under the finger (or puts the held item back)
    if (tap && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) < 12 && performance.now() - look.t < 350) tapPick({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 });
  }
};
addEventListener('pointerup', endPointer(true)); addEventListener('pointercancel', endPointer(false));
joyAt(90, innerHeight - 110); addEventListener('resize', () => { if (joy.id === null) joyAt(90, innerHeight - 110); });
$('tPick').onclick = () => tapPick(); $('tAct').onclick = () => doCtx(); $('tMarks').onclick = () => toggleMarks(); $('tMus').onclick = () => music.toggle(); $('tJump').onclick = jump; $('tMenu').onclick = stopTouch;
$('tMap').onclick = () => { $('map').style.display = $('map').style.display === 'block' ? 'none' : 'block'; };
$('info').addEventListener('click', e => {
  const a = e.target.dataset?.a; if (!a || !held) return;
  if (a === 'back') putBack(); else if (a === 'carry') carry(true); else if (a === 'mark') toggleMark(); else if (a === 'read') openReader(); else showImage(held.img + (a === 'next' ? 1 : -1));
});
if (TOUCH && !document.fullscreenEnabled) $('fullbtn').hidden = true;

// ---------- sample pages: Google Books embedded viewer (only books Google offers a preview for) ----------
let gbReady = null;
function loadGB() {
  return gbReady ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://www.google.com/books/jsapi.js';
    s.onload = () => { google.books.load(); const t0 = Date.now(), poll = setInterval(() => {   // the load callback is unreliable; wait for the viewer class
      if (google.books.DefaultViewer) { clearInterval(poll); res(); } else if (Date.now() - t0 > 15000) { clearInterval(poll); rej(); } }, 100); };
    s.onerror = rej; document.head.appendChild(s);
  });
}
async function openReader() {
  const it = held?.it; if (!it?.i) return;
  readerOpen = true; controls.unlock(); $('reader').style.display = 'grid'; $('rtitle').textContent = it.t + ' — กำลังหาตัวอย่าง…'; $('gb').innerHTML = '';
  try {
    await loadGB();
    const viewer = new google.books.DefaultViewer($('gb'));
    viewer.load('ISBN:' + it.i, () => { $('rtitle').textContent = it.t + ' — สำนักพิมพ์ไม่ได้เปิดตัวอย่างเล่มนี้ให้อ่านออนไลน์'; $('gb').innerHTML = ''; }, () => { $('rtitle').textContent = it.t + ' — ตัวอย่างเนื้อหา (Google Books)'; });
  } catch { $('rtitle').textContent = 'โหลดตัวอ่านตัวอย่างไม่ได้'; }
}
function closeReader() { readerOpen = false; touchOn = false; $('touch').style.display = 'none'; $('reader').style.display = 'none'; $('gb').innerHTML = ''; putBack(); $('start').style.display = 'grid'; status('คลิกเพื่อเดินต่อ'); }
$('rclose').onclick = closeReader; addEventListener('keydown', e => { if (e.code === 'Escape' && readerOpen) closeReader(); });

// ---------- map + zone label ----------
const mctx = $('map').getContext('2d'), MX = v => 10 + (v - BD[0]) / (BD[2] - BD[0]) * 400, MY = v => 290 - (v - BD[1]) / (BD[3] - BD[1]) * 280;
function drawMap(px, py, yaw) {
  mctx.clearRect(0, 0, 420, 300); mctx.fillStyle = '#2a2018';
  for (const h of LAY.halls) mctx.fillRect(MX(h.x0), MY(h.y1), MX(h.x1) - MX(h.x0), MY(h.y0) - MY(h.y1));
  mctx.fillStyle = '#6b5240'; for (const [a, b, c, d] of LAY.solids) mctx.fillRect(MX(a), MY(d), Math.max(1, MX(c) - MX(a)), Math.max(1, MY(b) - MY(d)));
  const star = (x, y, col) => { mctx.fillStyle = col; mctx.font = '13px sans-serif'; mctx.textAlign = 'center'; mctx.fillText('★', MX(x), MY(y) + 5); };
  for (const m of marks) star(m.p[0], -m.p[2], '#ffcf40');
  for (const f of window.__mpPeers?.() || []) {   // friends: coloured dot + name, their marks as stars in their colour
    for (const m of f.marks) star(m[1], -m[3], f.col);
    mctx.fillStyle = f.col; mctx.beginPath(); mctx.arc(MX(f.x), MY(f.y), 4.5, 0, 7); mctx.fill();
    mctx.fillStyle = '#fff'; mctx.font = '600 11px "Leelawadee UI",sans-serif'; mctx.textAlign = 'center'; mctx.fillText(f.name + (f.up ? ' (ชั้นลอย)' : ''), MX(f.x), MY(f.y) - 8);
  }
  mctx.fillStyle = '#ffcf70'; mctx.beginPath(); mctx.arc(MX(px), MY(py), 4, 0, 7); mctx.fill();
  mctx.strokeStyle = '#ffcf70'; mctx.beginPath(); mctx.moveTo(MX(px), MY(py)); mctx.lineTo(MX(px) + Math.sin(yaw) * -12, MY(py) - Math.cos(yaw) * 12); mctx.stroke();
}
const zoneOf = (x, y) => { let best = null, bd = 9; for (const f of LAY.fixtures) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f.zone; } } return best; };

// ---------- floors: stairs up to the glass mezzanine ----------
const ST = LAY.stairs, MZ = LAY.mezz, SEATS = LAY.seats || [], STALLS = LAY.stalls || [], LADDERS = LAY.ladders || [];
let lvl = 0, floorZ = 0, eyeH = 1.6, curEye = 1.6, sit = null, ladder = null, food = null, ctx = null, menuOpen = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inStair = (x, y) => !!ST && x > ST.x0 && x < ST.x1 && y > ST.y0 && y < ST.y1 + 0.3;
const stairZ = y => clamp((y - ST.y0 - 0.1) / (ST.y1 - ST.y0), 0, 1) * ST.z1;
function canGo(x, y, fx, fy) {   // ground floor: the usual collision boxes; on the mezzanine: its deck; stairs only from the bottom or the top
  if (inStair(x, y)) return x > ST.x0 + RAD && x < ST.x1 - RAD && (inStair(fx, fy) || (lvl ? y > ST.y1 - 0.2 : y < ST.y0 + 0.4));
  if (lvl) return x > MZ.x0 + RAD && x < MZ.x1 - RAD && y > MZ.y0 + 0.25 && y < MZ.y1;
  return !blocked(x, y);
}
const face = (a, pitch = 0) => { eul.set(pitch, a - Math.PI / 2, 0); camera.quaternion.setFromEuler(eul); camQ.copy(camera.quaternion); };   // Blender heading -> camera

// ---------- rolling ladder at the double-height walls ----------
const woodMat = lit(new THREE.MeshStandardMaterial({ color: 0x9a6a3e, roughness: 0.5 }));
const ladderMesh = new THREE.Group(); ladderMesh.visible = false; scene.add(ladderMesh);
for (const s of [-0.24, 0.24]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.4, 0.05), woodMat); r.position.set(0, 2.2, s); ladderMesh.add(r); }
for (let k = 0; k < 14; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.48), woodMat); r.position.set(0, 0.3 + k * 0.3, 0); ladderMesh.add(r); }

// ---------- seats ----------
function doSit(i) { const [x, y, a] = SEATS[i], p = camera.position; sit = { i, from: [p.x, p.z] }; p.x = x; p.z = -y; eyeH = 1.12; vel.set(0, 0, 0); face(a, -0.45); }
function standUp() { const p = camera.position; [p.x, p.z] = sit.from; sit = null; eyeH = 1.6; }

// ---------- food court and café: order, carry the plate, sit down and eat (play money, not real payments) ----------
const FOOD = await fetch('./food.json').then(r => r.json()).catch(() => ({}));
let wallet = +(localStorage.getItem('wallet') ?? 1000);
const STALL_TH = { fc0: 'ข้าวมันไก่', fc1: 'ก๋วยเตี๋ยวเรือ', fc2: 'ผัดไทย · หอยทอด', fc3: 'ข้าวขาหมู', fc4: 'ส้มตำ · ไก่ย่าง', fc5: 'ราเมงญี่ปุ่น', fc6: 'ข้าวแกง', fc7: 'เครื่องดื่ม · ขนมหวาน', cafe: 'คาเฟ่ BEAN & LEAF' };
function openMenu(st) {
  menuOpen = st; const list = FOOD[st.name] || [];
  $('menu').innerHTML = `<b>${STALL_TH[st.name] || st.name}</b> <span class="wal">เงินในเกม ฿${wallet} (เงินสมมุติ)</span>
    <div class="cards">${list.map((d, i) => `<button class="card" data-o="${i}"><img src="${esc(d.img)}" alt="" referrerpolicy="no-referrer"><span>${touchOn ? '' : `<kbd>${i + 1}</kbd> `}${esc(d.n)}</span><em>฿${d.p}</em></button>`).join('')}</div>
    <small>${touchOn ? 'แตะเมนูเพื่อสั่ง' : 'กดเลขเพื่อสั่ง · C ปิด'} · ภาพ: Wikimedia Commons (${[...new Set(list.map(d => d.lic).filter(Boolean))].join(', ')})</small><button class="close" data-o="x">✕</button>`;
  $('menu').style.display = 'block';
}
function closeMenu() { menuOpen = null; $('menu').style.display = 'none'; }
$('menu').addEventListener('click', e => { const o = e.target.closest('[data-o]')?.dataset.o; if (o === 'x') closeMenu(); else if (o != null) order(+o); });
const plateMat = lit(new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.25 }));
function order(i) {
  const d = (FOOD[menuOpen?.name] || [])[i]; if (!d) return;
  if (wallet < d.p) { flash('เงินในเกมไม่พอ'); return; }
  wallet -= d.p; localStorage.setItem('wallet', wallet); closeMenu();
  if (food) dropFood();
  const g = new THREE.Group(), top = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  if (d.d) { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.13, 20), plateMat)); const t = new THREE.Mesh(new THREE.CircleGeometry(0.042, 20), top); t.rotation.x = -Math.PI / 2; t.position.y = 0.066; g.add(t); }
  else { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.025, 28), plateMat); g.add(pl); const t = new THREE.Mesh(new THREE.CircleGeometry(0.11, 28), top); t.rotation.x = -Math.PI / 2; t.position.y = 0.014; g.add(t); }
  texLoader.load(d.img, tx => { tx.colorSpace = THREE.SRGBColorSpace; top.map = tx; top.needsUpdate = true; });
  scene.add(g); food = { name: d.n, bites: 5, g, top: g.children[1] };
  flash(`ได้ ${d.n} แล้ว · หาที่นั่งแล้วกด ${touchOn ? '😋' : 'C'} เพื่อกิน`);
}
function dropFood() { scene.remove(food.g); food.g.traverse(o => { o.geometry?.dispose(); if (o.material !== plateMat) { o.material?.map?.dispose(); o.material?.dispose(); } }); food = null; }
function eat() { food.bites--; food.top.scale.setScalar(0.35 + 0.65 * food.bites / 5); if (food.bites <= 0) { flash(`อร่อย! ${food.name} หมดแล้ว 😋`); dropFood(); } }
let flashT; function flash(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(flashT); flashT = setTimeout(() => { el.style.opacity = 0; }, 3200); }

// ---------- marks: star a product; stars show over the shelf, on the map and in a list (friends see them too) ----------
const marks = JSON.parse(localStorage.getItem('marks') || '[]');   // [{ n, p: [x, y, z] three.js position of the item }]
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
  localStorage.setItem('marks', JSON.stringify(marks));
}
function toggleMark() {
  if (!held) return; const n = held.it.n, i = marks.findIndex(m => m.n === n);
  if (i >= 0) marks.splice(i, 1); else marks.push({ n, p: held.from.p.toArray().map(v => +v.toFixed(2)) });
  syncPins(); infoPanel(); flash(i >= 0 ? 'เลิกมาร์คแล้ว' : '⭐ มาร์คไว้แล้ว — ดูรายการได้ที่ 🔖 / K');
}
function toggleMarks() {
  const el = $('marks'); if (el.style.display === 'block') { el.style.display = 'none'; return; }
  el.innerHTML = `<b>🔖 สินค้าที่มาร์คไว้ (${marks.length})</b>` + (marks.length ? marks.map(m => { const it = items[m.n];
    return `<div class="mk"><span>${esc(it.t.slice(0, 60))}</span><a href="${esc(buyURL(it))}" target="_blank" rel="noopener">🛒</a><button data-u="${m.n}">✕</button></div>`; }).join('') : '<p>ยังไม่มี — หยิบสินค้าแล้วกด ⭐ มาร์ค</p>')
    + `<small>ดาวสีทองบนแผนที่ (M) คือของที่มาร์ค · ดาวสีอื่นคือของที่เพื่อนมาร์ค</small>`;
  el.style.display = 'block';
}
$('marks').addEventListener('click', e => { const u = e.target.dataset?.u; if (u == null) return; marks.splice(marks.findIndex(m => m.n === +u), 1); syncPins(); toggleMarks(); toggleMarks(); });
syncPins();

// ---------- carry a book around (to a seat, to a friend) ----------
function carry(on) {
  if (!held || held.dir < 0) return; held.carry = on;
  $('info').style.display = on ? 'none' : 'block'; $('tPick').textContent = on ? '📖 ดู' : '↩ วาง';
  if (on) flash(`ถือ "${held.it.t.slice(0, 40)}" เดินได้แล้ว · ${touchOn ? 'แตะ 📖 ดู' : 'คลิก'} เพื่อเปิดดู`); else { camQ.copy(camera.quaternion); held.rx = held.ry = 0; }
}

// ---------- context action: sit / stand / climb / order / eat (C or the round button) ----------
function findCtx(x, y) {
  if (menuOpen) return { k: 'close', t: '✕ ปิดเมนู' };
  if (sit) return food ? { k: 'eat', t: `😋 กิน (${food.bites})` } : { k: 'stand', t: '⬆ ลุก' };
  if (ladder) return { k: 'down', t: '⬇ ลงบันได' };
  if (lvl || inStair(x, y)) return null;
  const st = STALLS.find(s => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1); if (st && FOOD[st.name]) return { k: 'order', st, t: st.name === 'cafe' ? '☕ สั่ง' : '🍜 สั่ง' };
  let bi = -1, bd = 1.0; SEATS.forEach(([sx, sy], i) => { const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; bi = i; } });
  if (bi >= 0) return { k: 'sit', i: bi, t: '🪑 นั่ง' };
  const L = LADDERS.find(L => Math.abs(x - L.x) < 0.7 && y > L.y0 && y < L.y1); if (L) return { k: 'climb', L, t: '🪜 ปีน' };
  return null;
}
function showCtx() {
  const p = camera.position; ctx = findCtx(p.x, -p.z);
  $('tAct').style.display = ctx ? 'block' : 'none'; if (ctx) $('tAct').textContent = ctx.t;
  $('ctx').textContent = ctx && !touchOn ? `C · ${ctx.t}` : '';
}
function doCtx() {
  showCtx(); if (!ctx) return; const p = camera.position;
  if (ctx.k === 'close') closeMenu();
  else if (ctx.k === 'eat') eat(); else if (ctx.k === 'stand') standUp(); else if (ctx.k === 'sit') doSit(ctx.i);
  else if (ctx.k === 'order') openMenu(ctx.st);
  else if (ctx.k === 'climb') { ladder = { L: ctx.L, h: 1.6 }; p.x = ctx.L.x; face(ctx.L.nx < 0 ? Math.PI : 0); ladderMesh.visible = true; ladderMesh.rotation.z = -ctx.L.nx * 0.08; flash('เดินหน้า/ถอยหลัง = ขึ้น/ลง · ซ้าย/ขวา = เลื่อนบันได'); }
  else if (ctx.k === 'down') { ladder = null; eyeH = 1.6; ladderMesh.visible = false; p.x -= ctx.L ? 0 : 0; }
  showCtx();
}

// ---------- background music: 12 calm music-box pieces, 5 in each bookstore and 2 for the mall, food court and restrooms ----------
const music = new Music();
const musicZone = hn => ['books', 'manga', 'hallC'].includes(hn) ? 'kino' : hn === 'asia' ? 'asia' : 'mall';

// ---------- loop ----------
const clock = new THREE.Clock(), vel = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
let hoverT = 0, frames = 0, fpsT = 0, slowT = 0, fastT = 0;
const PR_MAX = Math.min(devicePixelRatio, 1.25); let pr = PR_MAX;
function adapt(dt) {   // smoothness first: drop render scale when frames run long, restore it when there's headroom
  if (dt > 0.0185) { slowT += dt; fastT = 0; } else if (dt < 0.0175) { fastT += dt; slowT = 0; }
  if (slowT > 1.0 && pr > 0.6) { pr = Math.max(0.6, pr - 0.1); renderer.setPixelRatio(pr); slowT = 0; }
  // never step back up: switching resolution up and down mid-walk flashes the whole picture
}
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!document.hidden) adapt(clock.elapsedTime > 3 ? dt : 0.016);
  frames++; if ((fpsT += dt) > 0.5) { $('fps').textContent = Math.round(frames / fpsT) + ' fps'; frames = 0; fpsT = 0; }
  const p = camera.position;
  const ch = hallAt(p.x, -p.z);
  for (const m of bookMeshes) {   // same hall: up to 22 m (further shelves cost frame spikes for a few pixels); another hall (seen through a door or shop window): 12 m; 3 m bands stop blinking at the edge
    const d = m.boundingSphere.center.distanceTo(p) - m.boundingSphere.radius, far = m.userData.hall === ch ? (TOUCH ? 14 : 22) : (TOUCH ? 8 : 12);
    if (m.visible && d > far) m.visible = false; else if (!m.visible && d < far - 3) m.visible = true;
  }
  if (jumpT >= 0) { jumpT += dt / 0.55; if (jumpT >= 1) jumpT = -1; }
  const jumpOff = jumpT >= 0 ? 0.42 * Math.sin(Math.PI * jumpT) : 0;
  if ((controls.isLocked || touchOn) && (!held || held.carry)) {
    const sp = (keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > 0.92 ? 3.4 : 1.7);
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    if (sit) { if (Math.hypot(f, r) > 0.6 && !menuOpen) standUp(); }
    else if (ladder) {   // forward/back climbs, left/right rolls the ladder along the wall
      const L = ladder.L; ladder.h = clamp(ladder.h + f * dt * 1.2, 1.6, 4.0); eyeH = ladder.h;
      const y = clamp(-p.z + r * -L.nx * 1.3 * dt, L.y0, L.y1); p.z = -y; p.x = L.x; ladderMesh.position.set(L.x + L.nx * 0.34, 0, -y);
    } else {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); right.crossVectors(fwd, camera.up);
      const want = new THREE.Vector3().copy(fwd).multiplyScalar(f).addScaledVector(right, r); if (want.lengthSq() > 1) want.normalize();
      vel.lerp(want.multiplyScalar(sp), 1 - Math.exp(-dt * 12));   // eased start/stop
      const dx = vel.x * dt, dz = vel.z * dt;
      if (canGo(p.x + dx, -p.z, p.x, -p.z)) p.x += dx; else vel.x = 0;
      if (canGo(p.x, -(p.z + dz), p.x, -p.z)) p.z += dz; else vel.z = 0;
      if (inStair(p.x, -p.z)) { floorZ = stairZ(-p.z); lvl = floorZ > ST.z1 / 2 ? 1 : 0; } else floorZ = lvl ? MZ.z : 0;
    }
    camQ.copy(camera.quaternion);
    if ((hoverT += dt) > 0.15) {
      hoverT = 0; const a = held ? null : aimed(); $('hover').textContent = a ? a.slot.it.t.slice(0, 70) : '';
      const hn = LAY.halls[ch]?.name, z = hn === 'food' ? 'ศูนย์อาหาร' : hn === 'restroom' ? 'ห้องน้ำ' : hn?.startsWith('shop:') ? 'ร้าน ' + hn.slice(5) : ch < 0 ? 'ทางเดินห้าง' : ZONE_TH[zoneOf(p.x, -p.z)];
      $('zone').textContent = (z ? (lvl ? 'ชั้นลอย · ' : 'โซน ') + z : '') + (music.label ? '\n♪ ' + music.label : '');
      music.zone(musicZone(hn)); showCtx();
      if ($('map').style.display === 'block') { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); drawMap(p.x, -p.z, e.y); }
    }
  }
  curEye += (eyeH - curEye) * Math.min(1, dt * 8); p.y = floorZ + curEye + jumpOff;
  if (food) {   // plate in hand while walking; on the table in front when seated
    if (sit) { const [x, y, a] = SEATS[sit.i]; food.g.position.set(x + Math.cos(a) * 0.42, 0.775, -(y + Math.sin(a) * 0.42)); food.g.quaternion.identity(); }
    else { food.g.position.copy(p).add(new THREE.Vector3(-0.17, -0.3, -0.45).applyQuaternion(camera.quaternion)); food.g.rotation.set(0, 0, 0); }
  }
  if (held) {
    $('hover').textContent = '';
    held.t = Math.min(1, Math.max(0, held.t + held.dir * dt * 2.6));
    const e = held.t * held.t * (3 - 2 * held.t);
    const tgtP = camera.position.clone().add((held.carry ? new THREE.Vector3(0.2, -0.26, -0.5) : new THREE.Vector3(0, -0.02, -held.dist)).applyQuaternion(camera.quaternion));
    const tgtQ = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(held.carry ? new THREE.Euler(-0.9, 0.35, 0) : new THREE.Euler(held.rx, held.ry, 0)));
    held.obj.position.lerpVectors(held.from.p, tgtP, e); held.obj.quaternion.slerpQuaternions(held.from.q, tgtQ, e);
    if (held.dir < 0 && held.t === 0) {
      held.mesh.setMatrixAt(held.i, held.m); held.mesh.instanceMatrix.needsUpdate = true; scene.remove(held.obj);
      held.tex.forEach(t => t.dispose()); held.obj.material.forEach(m => { m.map?.dispose(); if (m !== pageMat) m.dispose(); }); held = null;
    }
  }
  renderer.render(scene, camera);
});
status(`พร้อมแล้ว · ${placed.size.toLocaleString()} รายการจริง บนชั้น ${total.toLocaleString()} ชิ้น · ${TOUCH ? 'แตะ' : 'คลิก'}เพื่อเริ่มเดิน`);
// what friends see of me, and helpers mp.js uses to draw them
const coverTex = n => { const it = items[n]; if (!it || it.c < 0) return null; const [l, u0, v0] = cellC(it.c), tx = (l ? cv1 : cv0).clone(); tx.repeat.set(CW / S, CH / S); tx.offset.set(u0, v0); tx.needsUpdate = true; return tx; };
const me = () => ({ fy: +floorZ.toFixed(2), sit: sit ? 1 : 0, held: held && held.dir > 0 ? held.it.n : -1, carry: held?.carry ? 1 : 0, food: food?.name || '', marks: marks.slice(-30).map(m => [m.n, ...m.p]) });
window.__dbg = { scene, camera, items, aimed, pickUp, putBack, showImage, openReader, renderer, bookMeshes, roomMeshes, me, coverTex, makePin, lit, doCtx, carry, toggleMark, get state() { return { lvl, floorZ, sit, ladder, food, ctx, menuOpen }; } };
