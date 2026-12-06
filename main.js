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
import { Music } from './music.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);   // Blender -> three
const $ = id => document.getElementById(id);
const status = s => { $('load').textContent = s; };

// ---------- data ----------
status('กำลังโหลดข้อมูลร้าน…');
// shelves.json: every item on display in shelf order, zone by zone (atlas cell, cover cell, aspect, colours); its title, price,
// photos and shop link are in info/<zone>.json, loaded when you come near that zone. ?count: measure how many items each zone's shelves hold.
const COUNT = new URLSearchParams(location.search).has('count');
const [LAY, DATA] = await Promise.all([fetch('./layout.json').then(r => r.json()), COUNT ? null : fetch('./shelves.json').then(r => r.json())]);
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
const TOUCH = matchMedia('(pointer: coarse)').matches;
// graphics: low (phones, older PCs) / medium / high (strong PCs: sharper picture, further view, real full-size covers on nearby books)
const GFX = { low: { th: 'ต่ำ', pr: 0.85, far: [14, 8], half: true, covers: 0, coverR: 0, aniso: 4 },
  medium: { th: 'กลาง', pr: 1.25, far: [22, 12], half: false, covers: 16, coverR: 2.6, aniso: 8 },
  high: { th: 'สูง', pr: 2, far: [30, 16], half: false, covers: 60, coverR: 4.5, aniso: 16, ao: true } };
// phones: medium/high keep the half-size atlases, a lower render scale and no AO; full-size textures run an iPhone out of memory (Safari kills the tab)
if (TOUCH) { Object.assign(GFX.medium, { pr: 1.0, half: true, covers: 8, aniso: 4 }); Object.assign(GFX.high, { pr: 1.25, half: true, covers: 20, aniso: 8, ao: false }); }
// crash guard: 'gfxRun' is cleared whenever the page is left normally; still set at start = the last visit died (out of memory) -> back to low
if (localStorage.getItem('gfxRun') && localStorage.getItem('gfx') && localStorage.getItem('gfx') !== 'low') { localStorage.setItem('gfx', 'low'); localStorage.setItem('gfxFell', '1'); }
localStorage.setItem('gfxRun', '1');
addEventListener('pagehide', () => localStorage.removeItem('gfxRun'));
document.addEventListener('visibilitychange', () => { if (document.hidden) localStorage.removeItem('gfxRun'); else localStorage.setItem('gfxRun', '1'); });
let gfxName = GFX[localStorage.getItem('gfx')] ? localStorage.getItem('gfx') : TOUCH ? 'low' : 'medium', Q = GFX[gfxName];
const TEXK = Q.half ? 0.5 : 1;   // the atlas size is fixed for the session (shader constants); switching to/from low reloads the page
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
let curFZ = 0;   // level of the mall floor you are on: 0 (books, food), -5.6 (sports, fashion), -11.2 (fashion, event court)
const hallAt = (x, y, fz = curFZ) => LAY.halls.findIndex(h => (h.fz || 0) === fz && x >= h.x0 && x < h.x1 && y >= h.y0 && y < h.y1);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); renderer.setSize(innerWidth, innerHeight);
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
      if (f.x < -1.0 || f.y < -1.0 || f.x > N.x || f.y > N.y || wp.y > N.z + 0.1 || wp.y < N.z - 5.5) continue;   // grids of other floors stack above and below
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
// Spine and cover sheets (4096² KTX2, half size on phones) are grouped by zone and loaded only while shelves that use them are in view;
// until a sheet arrives, its books show their own spine/cover colour.
const texLoader = new THREE.TextureLoader();
const ktx = new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/').detectSupport(renderer);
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
function dropSheets(now) {   // free sheets nobody has looked at for a minute
  for (const [name, sh] of sheets) if (sh.tex && now - sh.seen > 60) { sh.tex.dispose(); sh.tex = null; for (const m of sheetMats.values()) m.userData.bind(); }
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
for (const it of items) (byZone[it.z] ||= []).push(it);
for (const z in byZone) faceQ[z] = byZone[z].filter(it => it.c >= 0);
const take = (z, it) => { if (it) { used.add(it.n); demand[z] = (demand[z] || 0) + 1; fixDemand.set(curFix, (fixDemand.get(curFix) || 0) + 1); } return it; };
const back = {};   // titles that didn't fit at the end of a shelf go on the next one
const giveBack = it => { if (!it) return; used.delete(it.n); demand[it.z]--; (back[it.z] ||= []).push(it); };
const nextItem = z => {
  const p = byZone[z]; if (!p) return null;
  if (back[z]?.length) return take(z, back[z].pop());
  let i = cur[z] || 0; while (i < p.length && used.has(p[i].n)) i++; cur[z] = i + 1;
  return take(z, p[i] || (GOODS.has(z) ? p[(demand[z] || 0) % p.length] : null));   // a toy shop short of products restocks the same ones
};
const nextFace = z => {
  faceDemand[z] = (faceDemand[z] || 0) + 1; const q = faceQ[z] || [];
  let i = fcur[z] || 0; while (i < q.length && used.has(q[i].n)) i++; fcur[z] = i + 1;
  return q[i] ? take(z, q[i]) : nextItem(z);
};
const UP = new THREE.Vector3(0, 0, 1), V = (x, y, z) => new THREE.Vector3(x, y, z);
const rot = (rz, x, y) => V(Math.cos(rz) * x - Math.sin(rz) * y, Math.sin(rz) * x + Math.cos(rz) * y, 0);
const CHUNK = 7, chunks = new Map(), placed = new Set();
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
function put(it, c, X, Y, Z, w, h, t, full = false, fo = false) {   // fo: its +Z face (the cover) is in view   // Blender-space centre and basis (X x Y = Z), size w x h x t; full: all six faces (table stacks, boxed goods)
  _m.makeBasis(B(X.x, X.y, X.z), B(Y.x, Y.y, Y.z), B(Z.x, Z.y, Z.z)).scale(_s.set(w, h, t)).setPosition(B(c.x, c.y, c.z));
  const key = hallAt(c.x, c.y) + ',' + Math.floor(c.x / CHUNK) + ',' + Math.floor(c.y / CHUNK) + (full ? ',f' : '');
  if (!chunks.has(key)) chunks.set(key, []);
  chunks.get(key).push({ m: _m.clone(), it, dims: [w, h, t], fo }); placed.add(it.n);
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
  for (let k = 0; k < copies; k++) put(it, base.clone().addScaledVector(n, -(d / 2 + k * (d + 0.01))).addScaledVector(Y, hh / 2), X, Y, Z, w, hh, d, isBox(it), k === 0);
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
const MALL = await fetch('./mall.json').then(r => r.json()).catch(() => null), prodMeshes = [];
if (MALL && LAY.prods) {
  const NC = MALL.n, perSheet = NC * NC, bySheet = new Map(), next = {}, ADZ = ['bb_shoes', 'run_shoes', 'denim', 'bb_gear', 'casual', 'football', 'lifestyle', 'western', 'racket'];
  let adK = 0;
  for (const [zone, kind, x, y, z, a, w, h] of LAY.prods) {
    let idx;
    if (zone.startsWith('rnd:')) { const [s0, n] = MALL.zones[zone.slice(4)] || [0, 0]; if (!n) continue; next[zone] ??= Math.floor(n / 2); idx = s0 + next[zone]++ % n; }   // 'rnd:<zone>': restocked shelves (the same boxes again, in turn)
    else if (zone.startsWith('ad')) { const [s0, n] = MALL.zones[zone.slice(3) || ADZ[adK++ % ADZ.length]]; idx = s0 + Math.floor(Math.random() * n); }   // 'ad' or 'ad:<zone>': a random product
    else { const [s0, n] = MALL.zones[zone] || [0, 0]; next[zone] ??= 0; if (next[zone] >= n) continue; idx = s0 + next[zone]++; }
    const sh = Math.floor(idx / perSheet); if (!bySheet.has(sh)) bySheet.set(sh, []);
    bySheet.get(sh).push({ idx, kind, ad: zone.startsWith('ad'), x, y, z, a, w, h });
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
    mesh.userData.load = () => { mesh.userData.load = null;   // sheets load the first time you head down (or look down the atrium)
      texLoader.load(`./mall/${Q.half ? 'm/' : ''}p${sh}.jpg`, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = Q.aniso; mat.map = tx; mat.needsUpdate = true; mesh.visible = true; }); };
  }
}
const prodOf = h => { const o = h.object.userData.list[h.instanceId], it = MALL.items[o.idx]; return { o, it }; };
function prodAimed(ndc = { x: 0, y: 0 }) {
  if (!prodMeshes.length) return null; ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(prodMeshes.filter(m => m.visible), false)[0]; return h ? prodOf(h) : null;
}
let prodSel = null;   // the product whose card is open: { it, at }
const gacha = { open: false, zone: null, price: 0, t: null };   // the blind box being opened (see buyBox)
function showProd(P) {
  const [t, pr, img, url] = P.it; prodSel = { it: P.it, idx: P.o.idx, at: camera.position.clone() };
  const zn = zoneOfIdx(P.o.idx);
  if (BB_TH[zn]) {   // blind-box store: buy a box with play money and open it
    const bp = boxPrice(pr); prodSel.zone = zn; prodSel.price = bp;
    $('info').innerHTML = `<img src="${esc(img)}?width=500" style="width:100%;max-height:38vh;object-fit:contain;background:#fff;border-radius:8px">
      <b>${esc(t)}</b><span class="bbtag">กล่องสุ่ม ${esc(BB_TH[zn] || '')} · ฿${bp.toLocaleString()}</span>
      <button class="bbbuy" data-g="buy">🎁 ซื้อกล่องสุ่ม ฿${bp.toLocaleString()} แล้วเปิดลุ้น${touchOn ? '' : ' (กด B)'}</button>
      <small>ในกล่องมีได้ทุกตัวในซีรีส์นี้ (${MALL.zones[zn][1]} แบบ) · ธรรมดา 80% · หายาก ★ 17% · ซีเคร็ต ★★★ 3% · เงินในเกมมี ฿${wallet.toLocaleString()}
      · <a href="${esc(safeURL(url))}" target="_blank" rel="noopener" style="display:inline;margin:0">ดูของจริงที่ร้าน</a> · ${touchOn ? '' : 'I '}คอลเลกชันของฉัน · ${touchOn ? 'แตะที่อื่นเพื่อปิด' : 'คลิกหรือ E ปิด'}</small>`;
    $('info').style.display = 'block'; return;
  }
  $('info').innerHTML = `<img src="${esc(img)}?width=500" style="width:100%;max-height:42vh;object-fit:contain;background:#fff;border-radius:8px">
    <b>${esc(t)}</b>${pr ? ` · ฿${Number(pr).toLocaleString()}` : ''}
    ${pr ? `<button class="bbbuy" data-g="pbuy">💳 ซื้อด้วยเงินในเกม ฿${Number(pr).toLocaleString()}${touchOn ? '' : ' (P)'}</button>` : ''}
    <a href="${esc(safeURL(url))}" target="_blank" rel="noopener">🛒 ดู / สั่งซื้อที่ร้านจริง${touchOn ? '' : ' (กด B)'}</a><small>${touchOn ? 'แตะอีกครั้งเพื่อปิด' : 'คลิกหรือ E เพื่อปิด'}</small>`;
  $('info').style.display = 'block';
}
function closeProd() { if (prodSel) { prodSel = null; $('info').style.display = 'none'; } }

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
const FLOORS = LAY.floors || [{ z: 0, name: '3' }], BD = LAY.bounds, RAD = 0.25;
FLOORS[0].solids = LAY.solids.concat(LAY.outside); FLOORS[0].bounds = BD;
let fl = 0;   // index into FLOORS
const blockedOn = (k, x, y) => { const D = FLOORS[k].bounds; return x < D[0] || x > D[2] || y < D[1] || y > D[3] || FLOORS[k].solids.some(([a, b, c, d]) => x > a - RAD && x < c + RAD && y > b - RAD && y < d + RAD); };
const blocked = (x, y) => blockedOn(fl, x, y);
const floorAt = z => FLOORS.findIndex(f => Math.abs(f.z - z) < 0.4);
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space' && !e.repeat) jump();
  if (e.repeat) return;
  if (e.code === 'KeyC') doCtx();
  if (e.code === 'KeyX') duck();
  if (e.code === 'Tab') { e.preventDefault(); toggleMouse(); }
  if (e.code === 'Escape' && mouseMode) leaveStore();
  if (e.code === 'KeyN') music.toggle();
  if (menuOpen && /^Digit\d$/.test(e.code)) order((+e.code.slice(5) + 9) % 10);   // 1-9, then 0 for the 10th dish
  if (e.code === 'KeyK') { if (held && !held.carry) toggleMark(); else toggleMarks(); }
  if (e.code === 'KeyQ' && held) carry(!held.carry);
  if (e.code === 'KeyM') $('map').style.display = $('map').style.display === 'block' ? 'none' : 'block';
  if (gacha.open) { if (e.code === 'KeyB') buyBox(gacha.zone, gacha.price); else if (['KeyE', 'KeyC', 'Escape'].includes(e.code)) closeGacha(); return; }
  if (e.code === 'KeyI') toggleCollection();
  if (e.code === 'KeyH' && showing) { setShowing(null); flash('เก็บของเข้ากระเป๋าแล้ว'); }
  if (e.code === 'KeyP') { if (prodSel && !prodSel.zone) buyProd(); else if (held && !held.carry) buyBook(); }
  if (prodSel && e.code === 'KeyB') { if (prodSel.zone) buyBox(prodSel.zone, prodSel.price); else window.open(safeURL(prodSel.it[3]), '_blank', 'noopener'); }
  if (prodSel && e.code === 'KeyE') closeProd();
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
controls.addEventListener('lock', () => { $('start').style.display = 'none'; setMouse(false); });
// mouse mode (Tab / 🖱): the cursor is free, click things where it points, drag to look; WASD still walks
let mouseMode = false, mNdc = { x: 0, y: 0 }, mDrag = null;
function setMouse(on) { mouseMode = on; document.body.classList.toggle('mouse', on); $('mousebtn').textContent = on ? '🚶 กลับโหมดเดิน (Tab)' : '🖱 ใช้เมาส์ (Tab)'; }
function toggleMouse() {
  if (touchOn || readerOpen) return;
  if (mouseMode) { controls.lock(); return; }
  setMouse(true); $('start').style.display = 'none'; if (controls.isLocked) controls.unlock(); flash('โหมดเมาส์: คลิกของได้เลย · ลากเมาส์เพื่อหันมอง · Tab กลับโหมดเดิน');
}
function leaveStore() { setMouse(false); if (held) putBack(); if (controls.isLocked) controls.unlock(); if (document.fullscreenElement) { wantFull = false; document.exitFullscreen(); } $('start').style.display = 'grid'; status('คลิกเพื่อเดินต่อ'); }
$('mousebtn').addEventListener('click', e => { e.stopPropagation(); toggleMouse(); });
$('exitbtn').addEventListener('click', e => { e.stopPropagation(); leaveStore(); });
renderer.domElement.addEventListener('mousedown', e => { if (mouseMode && e.button === 0) mDrag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; });
addEventListener('mousemove', e => {
  mNdc = { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 };
  if (!mouseMode || !mDrag) return;
  const dx = e.clientX - mDrag.x, dy = e.clientY - mDrag.y; mDrag.x = e.clientX; mDrag.y = e.clientY;
  if (held && !held.carry) { if (held.dir > 0) { held.ry += dx * 0.01; held.rx += dy * 0.01; } return; }
  eul.setFromQuaternion(camera.quaternion); eul.y -= dx * 0.004; eul.x = Math.max(-1.45, Math.min(1.45, eul.x - dy * 0.004)); camera.quaternion.setFromEuler(eul); camQ.copy(camera.quaternion);
});
addEventListener('mouseup', e => { if (!mouseMode || !mDrag) return; const d = mDrag; mDrag = null; if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) tapPick(mNdc); });
controls.addEventListener('unlock', () => {
  if (readerOpen || mouseMode) return;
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
  const near = bookMeshes.filter(m => ray.ray.intersectsBox(_box.copy(m.boundingBox)) && m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + 3);
  const h = ray.intersectObjects(near, false)[0];
  return h ? { mesh: h.object, i: h.instanceId, slot: h.object.userData.slots[h.instanceId] } : null;
}
const imgURL = (it, k, w = 1000) => it.im[k].startsWith('http') ? it.im[k] : CDN + it.im[k] + '?width=' + w;
// Asia Books' image server sends no CORS header: its photos can be shown as <img> but not used as WebGL textures
const noCors = it => it.im[0]?.startsWith('https://media.asiabooks.com');
const buyURL = it => it.u || 'https://kinokuniya.co.th/products/' + it.h;
const shopName = it => it.u ? 'Asia Books' : 'Kinokuniya';
function openBuy() { if (held) window.open(safeURL(buyURL(held.it)), '_blank', 'noopener'); }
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
const coverWin = c => {   // a window onto one cover in its (loaded) atlas sheet
  const [l, u0, v0] = cellC(c), src = sheets.get('cover' + l)?.tex; if (!src) return null;
  const tx = src.clone(); tx.repeat.set(CW / S, CH / S); tx.offset.set(u0, v0); tx.needsUpdate = true; return tx; };
let held = null, readerOpen = false;
async function pickUp(hit) {
  if (!hit.slot.it.t) { await ensureInfo(hit.slot.it.z); if (held || !hit.slot.it.t) return; }   // its title and photos are still on the way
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
    const tx = coverWin(it.c); if (tx) { held.tex.push(tx); frontMat.map = tx; } else frontMat.color.copy(body); }
  else frontMat.color.copy(body);
  infoPanel();
}
function infoPanel() {
  const it = held.it, n = it.im.length;
  const extras = [n > 1 ? `ภาพ ${held.img + 1}/${n} (← →)` : 'มีภาพเดียว', it.i ? 'R ลองเปิดตัวอย่างเนื้อหา' : null, 'Q ถือเดินไปนั่งอ่าน', `K ${isMarked(it.n) ? 'เลิกมาร์ค' : 'มาร์คไว้'}`].filter(Boolean).join(' · ');
  $('info').innerHTML = `<b>${esc(it.t)}</b>${esc(it.v || '')}${it.p ? ` · ฿${Number(it.p).toLocaleString()}` : ''}${it.i ? ` · ISBN ${esc(it.i)}` : ''}
    ${noCors(it) ? `<img src="${esc(imgURL(it, held.img))}" alt="" referrerpolicy="no-referrer">` : ''}
    <button class="bbbuy" data-g="bookbuy">💳 ซื้อด้วยเงินในเกม ฿${Math.round(+it.p || 299).toLocaleString()}${touchOn ? '' : ' (P)'}</button>
    <a href="${esc(safeURL(buyURL(it)))}" target="_blank" rel="noopener">🛒 ดู / สั่งซื้อที่ ${shopName(it)}${touchOn ? '' : ' (กด B)'}</a>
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
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeURL = u => /^https:\/\//i.test(u) ? u : '#';   // links and photos only ever point at https shop/CDN pages
function putBack() { if (held) { held.dir = -1; held.carry = false; } $('info').style.display = 'none'; $('tPick').textContent = '✋ หยิบ'; }
document.addEventListener('mousedown', e => {
  if (!controls.isLocked || e.button !== 0) return;
  if (gacha.open) { closeGacha(); return; }
  if (held) { if (held.carry) carry(false); else if (held.dir > 0) putBack(); return; }
  if (prodSel) { closeProd(); return; }
  const hit = aimed(); if (hit) pickUp(hit); else { const P = prodAimed(); if (P) showProd(P); }
});
document.addEventListener('mousemove', e => { if (held && held.dir > 0 && !held.carry && controls.isLocked) { held.ry += e.movementX * 0.007; held.rx += e.movementY * 0.007; } });
const camQ = new THREE.Quaternion();
controls.addEventListener('change', () => { if (held && !held.carry) camera.quaternion.copy(camQ); });

// ---------- touch: Roblox-style thumbstick wherever the left thumb lands, drag elsewhere to look, tap to pick up ----------
let touchOn = false, jumpT = -1;
const joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, look = { id: null }, eul = new THREE.Euler(0, 0, 0, 'YXZ'), JR = 56;
const jump = () => { if (crouch) return duck(); if (jumpT < 0 && !held) jumpT = 0; };
function startTouch() {
  music.start(); touchOn = true; $('start').style.display = 'none'; $('touch').style.display = 'block';
  if (document.fullscreenEnabled && !document.fullscreenElement)
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
function stopTouch() { touchOn = false; putBack(); $('touch').style.display = 'none'; $('start').style.display = 'grid'; status('แตะเพื่อเดินต่อ'); }
function tapPick(ndc) { if (held) { if (held.carry) carry(false); else if (held.dir > 0) putBack(); return; } if (prodSel) { closeProd(); return; } const hit = aimed(ndc); if (hit) pickUp(hit); else { const P = prodAimed(ndc); if (P) showProd(P); } }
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
$('tBag').onclick = () => toggleCollection(); $('tPick').onclick = () => tapPick(); $('tAct').onclick = () => doCtx(); $('tMarks').onclick = () => toggleMarks(); $('tMus').onclick = () => music.toggle(); $('tJump').onclick = jump; $('tDuck').onclick = duck; $('tMenu').onclick = stopTouch;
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
  for (const h of LAY.halls) if ((h.fz || 0) === curFZ) mctx.fillRect(MX(h.x0), MY(h.y1), MX(h.x1) - MX(h.x0), MY(h.y0) - MY(h.y1));
  if (fl) mctx.fillRect(MX(-36), MY(0), MX(60) - MX(-36), MY(-6) - MY(0));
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
const woodMat = lit(new THREE.MeshStandardMaterial({ color: 0x9a6a3e, roughness: 0.5 }));
const ladderMesh = new THREE.Group(); ladderMesh.visible = false; scene.add(ladderMesh);
for (const s of [-0.24, 0.24]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.4, 0.05), woodMat); r.position.set(0, 2.2, s); ladderMesh.add(r); }
for (let k = 0; k < 14; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.48), woodMat); r.position.set(0, 0.3 + k * 0.3, 0); ladderMesh.add(r); }

// ---------- seats ----------
function doSit(i) { const [x, y, a] = SEATS[i], p = camera.position; sit = { i, from: [p.x, p.z] }; p.x = x; p.z = -y; eyeH = 1.12; vel.set(0, 0, 0); face(a, -0.45); }
function standUp() { const p = camera.position; [p.x, p.z] = sit.from; sit = null; eyeH = crouch ? 0.85 : 1.6; }
function duck() { if (sit || ladder) return; crouch = !crouch; eyeH = crouch ? 0.85 : 1.6; $('tDuck').textContent = crouch ? '⬆ ยืน' : '⬇ ย่อ'; }

// ---------- food court and café: order, carry the plate, sit down and eat (play money, not real payments) ----------
const FOOD = await fetch('./food.json').then(r => r.json()).catch(() => ({}));
let wallet = +(localStorage.getItem('wallet') ?? 1000);
// play money is earned by browsing: looking at a shelf up close or holding a book pays 20 baht a minute (1 baht every 3 s)
let browseT = 0;
const showWallet = (earning) => { $('wal').textContent = `💰 ฿${wallet.toLocaleString()} (เงินในเกม)${earning ? ' · กำลังเลือกดู +20฿/นาที' : ''}`; $('wal').classList.toggle('on', !!earning); };
function earn(dt, browsing) {
  if (browsing) { browseT += dt; if (browseT >= 3) { browseT -= 3; wallet += 1; localStorage.setItem('wallet', wallet); if (wallet % 20 === 0) flash('+20 ฿ จากการเลือกดูสินค้า'); } }
  showWallet(browsing);
}
showWallet(false);
// money added from the admin page in another tab of this browser: take the new amount instead of overwriting it
addEventListener('storage', e => { if (e.key === 'wallet' && e.newValue != null) { wallet = +e.newValue || 0; showWallet(false); } });
// ---------- blind boxes: buy one with play money, shake it, open it: a random figure of that series ----------
const BB_TH = { bb_chiikawa: 'ชิอิคาวะ', bb_bleach: 'บลีช', bb_eva: 'อีวานเกเลียน', bb_pokemon: 'โปเกมอน', bb_sanrio: 'ซานริโอ', bb_jump: 'อนิเมะโชเน็น', bb_more: 'อนิเมะอื่น ๆ' };
function zoneOfIdx(i) { for (const [z, [a, n]] of Object.entries(MALL?.zones || {})) if (i >= a && i < a + n) return z; return null; }
function boxPrice(p) { return Math.max(390, Math.round(+p * 1.25 / 10) * 10 - 1); }   // a little above the shop's price, as asked
const bbCol = () => JSON.parse(localStorage.getItem('bbcol') || '{}');
function pull(zone) {   // 3% secret (the dearest few of the series), 17% rare, else any of the rest
  const [a, n] = MALL.zones[zone], ids = [...Array(n).keys()].map(k => a + k).sort((x, y) => MALL.items[y][1] - MALL.items[x][1]);
  const ns = Math.max(1, Math.round(n * 0.05)), nr = Math.max(1, Math.round(n * 0.2)), r = Math.random();
  const [tier, pool] = r < 0.03 ? ['secret', ids.slice(0, ns)] : r < 0.2 ? ['rare', ids.slice(ns, ns + nr)] : ['normal', ids.slice(ns + nr)];
  const p = pool.length ? pool : ids; return { idx: p[Math.floor(Math.random() * p.length)], tier };
}
function buyBox(zone, price) {
  if (wallet < price) { flash(`เงินในเกมไม่พอ: กล่องละ ฿${price.toLocaleString()} มี ฿${wallet.toLocaleString()} · เดินเลือกดูสินค้าเพื่อสะสมเงิน`); return; }
  wallet -= price; localStorage.setItem('wallet', wallet); showWallet(false); closeProd();
  const got = pull(zone), col = bbCol(); col[got.idx] = (col[got.idx] || 0) + 1; localStorage.setItem('bbcol', JSON.stringify(col)); addToBag('p' + got.idx, MALL.items[got.idx][0], MALL.items[got.idx][2] + '?width=300', MALL.items[got.idx][1]);
  localStorage.setItem('bbspent', +(localStorage.getItem('bbspent') || 0) + price);
  Object.assign(gacha, { open: true, zone, price }); clearTimeout(gacha.t);
  const it = MALL.items[got.idx], el = $('gacha'), TIER = { normal: ['ธรรมดา', ''], rare: ['หายาก ★', 'rare'], secret: ['ซีเคร็ต ★★★', 'secret'] }[got.tier];
  el.innerHTML = `<div class="gbox shake"><div class="glid"></div><b>?</b><span>${esc(BB_TH[zone] || '')}</span></div>
    <div class="gwin ${TIER[1]}"><div class="gtier">${TIER[0]}</div><img src="${esc(it[2])}?width=500" alt=""><b>${esc(it[0])}</b>
    <small>${col[got.idx] > 1 ? `ได้ตัวนี้ซ้ำ (มี ${col[got.idx]} ตัว)` : 'ตัวใหม่! เก็บเข้ากระเป๋าแล้ว'} · เหลือเงิน ฿${wallet.toLocaleString()}</small>
    <div class="gbtn"><button data-g="again">🎁 เปิดอีกกล่อง ฿${price.toLocaleString()}${touchOn ? '' : ' (B)'}</button><button data-g="col">🎒 กระเป๋า${touchOn ? '' : ' (I)'}</button><button data-g="close">✓ ปิด${touchOn ? '' : ' (E)'}</button></div></div>`;
  el.style.display = 'grid'; el.classList.remove('opened');
  gacha.t = setTimeout(() => el.classList.add('opened'), 1500);   // shake, then the lid flies off
}
function closeGacha() { gacha.open = false; clearTimeout(gacha.t); $('gacha').style.display = 'none'; }
// ---------- bag: everything bought with play money (books, shop goods, blind-box figures); one thing can be held up to show ----------
// bag: { 'b<item n>' | 'p<mall idx>': [count, title, image url, price] }
const bag = JSON.parse(localStorage.getItem('bag') || 'null') || Object.fromEntries(Object.entries(bbCol()).map(([i, c]) => ['p' + i, [c, MALL.items[i][0], MALL.items[i][2], MALL.items[i][1]]]));
const saveBag = () => localStorage.setItem('bag', JSON.stringify(bag));
function addToBag(key, t, img, pr) { bag[key] = [(bag[key]?.[0] || 0) + 1, String(t).slice(0, 120), img, pr]; saveBag(); }
function buyItem(key, t, img, pr) {   // the shop's own price (from its website), paid in play money
  pr = Math.max(1, Math.round(+pr || 299));
  if (wallet < pr) { flash(`เงินในเกมไม่พอ: ราคา ฿${pr.toLocaleString()} มี ฿${wallet.toLocaleString()} · เดินเลือกดูสินค้าเพื่อสะสมเงิน`); return false; }
  wallet -= pr; localStorage.setItem('wallet', wallet); showWallet(false);
  localStorage.setItem('bbspent', +(localStorage.getItem('bbspent') || 0) + pr);
  addToBag(key, t, img, pr); flash(`🎒 ซื้อแล้ว ฿${pr.toLocaleString()} — เก็บเข้ากระเป๋า (${touchOn ? 'ปุ่ม 🎒' : 'กด I'}) · เหลือ ฿${wallet.toLocaleString()}`); return true;
}
const buyBook = () => { if (!held) return; const it = held.it; if (buyItem('b' + it.n, it.t, imgURL(it, 0, 300), it.p)) { putBack(); } };
const buyProd = () => { if (!prodSel || prodSel.zone) return; const [t, pr, img] = prodSel.it; if (buyItem('p' + prodSel.idx, t, img + '?width=300', pr)) closeProd(); };
let showing = localStorage.getItem('showing');   // bag key held up in my hand (friends see it too)
if (showing && !bag[showing]) showing = null;
scene.add(camera);
const handMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.01), handMat);
hand.position.set(0.17, -0.13, -0.42); hand.rotation.set(0.15, -0.35, 0); hand.visible = false; hand.renderOrder = 50; camera.add(hand);
function labelTex(t) { const c = document.createElement('canvas'); c.width = 256; c.height = 352; const g = c.getContext('2d'); g.fillStyle = '#6b3f2a'; g.fillRect(0, 0, 256, 352);
  g.fillStyle = '#fff'; g.font = '600 24px "Leelawadee UI",sans-serif'; g.textAlign = 'center'; const w = String(t).split(' '); let line = '', y = 60;
  for (const x of w) { if (g.measureText(line + x).width > 220) { g.fillText(line, 128, y); y += 32; line = ''; } line += x + ' '; } g.fillText(line, 128, y); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }
function setShowing(key) {
  showing = key && bag[key] ? key : null; showing ? localStorage.setItem('showing', showing) : localStorage.removeItem('showing');
  if (handMat.map && handMat.map !== hand.userData.atlas) handMat.map.dispose(); handMat.map = null; handMat.needsUpdate = true; hand.visible = !!showing;
  if (!showing) return;
  const [, t, img] = bag[showing], n = +showing.slice(1);
  if (showing[0] === 'b') { const tx = coverTex(n); hand.userData.atlas = tx; handMat.map = tx || labelTex(t); hand.scale.set(1, 1, 1); }
  else { hand.scale.set(1.3, 0.93, 1); handMat.map = labelTex(t); texLoader.load(img, tx => { if (showing !== 'p' + n) return tx.dispose(); tx.colorSpace = THREE.SRGBColorSpace; handMat.map = tx; handMat.needsUpdate = true; }); }
  handMat.needsUpdate = true;
}
setShowing(showing);
function toggleCollection() {   // the bag (I / 🎒)
  const el = $('bbcol'); if (el.style.display === 'block') { el.style.display = 'none'; return; }
  const keys = Object.keys(bag), total = keys.reduce((a, k) => a + bag[k][0], 0);
  el.innerHTML = `<b>🎒 กระเป๋าของฉัน</b> · ${keys.length} แบบ ${total} ชิ้น · ใช้ไป ฿${(+localStorage.getItem('bbspent') || 0).toLocaleString()} · เงินเหลือ ฿${wallet.toLocaleString()} <button data-g="colx">✕</button>
    <div class="cgrid">${keys.length ? keys.map(k => { const [c, t, img] = bag[k]; return `<div title="${esc(t)}"><img src="${esc(safeURL(img))}" alt="" loading="lazy" referrerpolicy="no-referrer">${c > 1 ? `<i>×${c}</i>` : ''}<span>${k[0] === 'b' ? '📖 ' : ''}${esc(t.slice(0, 40))}</span><button class="hold${showing === k ? ' on' : ''}" data-g="show:${esc(k)}">${showing === k ? '✓ ถืออยู่ (กดเพื่อเก็บ)' : '✋ ถือโชว์'}</button></div>`; }).join('')
      : '<p>ยังว่าง · หยิบหนังสือหรือคลิกสินค้าแล้วกด 💳 ซื้อ หรือไปเปิดกล่องสุ่มที่ชั้น 2</p>'}</div>
    <small>ซื้อด้วยเงินในเกม (เงินสมมุติ) ตามราคาจริงจากเว็บร้าน · ของที่ถือโชว์ เพื่อนในห้องเห็นด้วย${touchOn ? '' : ' · H เก็บของที่ถือ'}</small>`;
  el.style.display = 'block';
}
document.addEventListener('click', e => {
  const g = e.target.closest?.('[data-g]')?.dataset.g; if (!g) return; e.stopPropagation();
  if (g === 'buy' && prodSel?.zone) buyBox(prodSel.zone, prodSel.price);
  else if (g === 'again') buyBox(gacha.zone, gacha.price);
  else if (g === 'close') closeGacha();
  else if (g === 'col') { closeGacha(); toggleCollection(); }
  else if (g === 'colx') toggleCollection();
  else if (g === 'bookbuy') buyBook();
  else if (g === 'pbuy') buyProd();
  else if (g.startsWith('show:')) { const k = g.slice(5); setShowing(showing === k ? null : k); toggleCollection(); toggleCollection(); }
}, true);
// the visitor's own local time, like the clock above a mall corridor
const tickClock = () => { const d = new Date(); $('clock').textContent = '🕒 ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น. · ' + d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' }); };
tickClock(); setInterval(tickClock, 5000);
const STALL_TH = { fc0: 'ข้าวมันไก่', fc1: 'ก๋วยเตี๋ยวเรือ', fc2: 'ผัดไทย · หอยทอด', fc3: 'ข้าวขาหมู', fc4: 'ส้มตำ · ไก่ย่าง', fc5: 'ราเมงญี่ปุ่น', fc6: 'ข้าวแกง', fc7: 'เครื่องดื่ม · ขนมหวาน', cafe: 'คาเฟ่ BEAN & LEAF' };
// backlit menu boards over each food-court stall: every dish with its photo and price (drawn once into a canvas)
async function menuBoard(st) {
  const list = FOOD[st.name] || []; if (!list.length || st.name === 'cafe') return;
  const W = 2048, H = 486, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = '"Leelawadee UI","Segoe UI",sans-serif';
  g.fillStyle = '#fbf4e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#7a2a16'; g.fillRect(0, 0, W, 64);
  g.fillStyle = '#fff6e0'; g.font = `700 40px ${F}`; g.textBaseline = 'middle'; g.fillText(STALL_TH[st.name] || st.name, 24, 34);
  g.font = `500 24px ${F}`; g.textAlign = 'right'; g.fillText('สั่งที่เคาน์เตอร์ · กด C', W - 24, 34); g.textAlign = 'left';
  const imgs = await Promise.all(list.slice(0, 10).map(d => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = d.img; })));
  list.slice(0, 10).forEach((d, i) => {
    const cw = W / 5, ch = (H - 64) / 2, x = (i % 5) * cw, y = 64 + Math.floor(i / 5) * ch, pw = 190, ph = ch - 24;
    g.fillStyle = i % 2 ? '#f3e7d0' : '#f8eedb'; g.fillRect(x + 6, y + 6, cw - 12, ch - 12);
    const im = imgs[i];
    if (im) { const s = Math.max(pw / im.naturalWidth, ph / im.naturalHeight), sw = pw / s, sh = ph / s; g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x + 12, y + 12, pw, ph); }
    g.fillStyle = '#2b1a10'; g.font = `600 30px ${F}`;
    const words = d.n.split(' '); let line = '', ly = y + 44;   // dish name, wrapped onto up to 2 lines
    for (const w of [...words]) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > cw - pw - 36 && line) { g.fillText(line, x + pw + 22, ly, cw - pw - 36); ly += 36; line = w; } else line = t; }
    g.fillText(line, x + pw + 22, ly, cw - pw - 36);
    g.fillStyle = '#b5401b'; g.font = `700 38px ${F}`; g.fillText('฿' + d.p, x + pw + 22, y + ch - 40);
    g.fillStyle = '#7a2a16'; g.font = `600 22px ${F}`; g.fillText(String((i + 1) % 10), x + cw - 34, y + 30);
  });
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.95), new THREE.MeshBasicMaterial({ map: tx, color: 0xe8e2d8 }));   // a lightbox: lit from behind
  board.position.copy(B((st.x0 + st.x1) / 2, LAY.halls.find(h => h.name === 'food').y0 + 0.215, 2.55)); board.rotation.y = Math.PI; scene.add(board);
}
for (const st of STALLS) menuBoard(st);
// end caps handed to another zone still carry the old header baked into room.glb: cover it with the new zone's name
for (const f of LAY.fixtures) if (f.moved && f.t === 'endcap') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 290; const g = c.getContext('2d'), th = ZONE_TH[f.zone] || f.zone;
  g.fillStyle = '#170d07'; g.fillRect(0, 0, 512, 290); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${th.length < 12 ? 76 : 54}px "Leelawadee UI","Segoe UI",sans-serif`; g.fillText(th, 256, 145, 480);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.425), new THREE.MeshBasicMaterial({ map: tx, color: 0xdddddd }));
  const cx = Math.cos(f.rz), cy = Math.sin(f.rz);
  m.position.copy(B(f.x - cx * 0.14, f.y - cy * 0.14, 2.02 + (f.z0 || 0))); m.rotation.y = Math.atan2(-cx, cy); scene.add(m);
}
function openMenu(st) {
  menuOpen = st; const list = FOOD[st.name] || [];
  $('menu').innerHTML = `<b>${STALL_TH[st.name] || st.name}</b> <span class="wal">เงินในเกม ฿${wallet} (เงินสมมุติ)</span>
    <div class="cards">${list.map((d, i) => `<button class="card" data-o="${i}"><img src="${esc(d.img)}" alt="" referrerpolicy="no-referrer"><span>${touchOn ? '' : `<kbd>${(i + 1) % 10}</kbd> `}${esc(d.n)}</span><em>฿${d.p}</em></button>`).join('')}</div>
    <small>${touchOn ? 'แตะเมนูเพื่อสั่ง' : 'กดเลขเพื่อสั่ง · C ปิด'} · ภาพ: Wikimedia Commons (${[...new Set(list.map(d => d.lic).filter(Boolean))].join(', ')})</small><button class="close" data-o="x">✕</button>`;
  $('menu').style.display = 'block';
}
function closeMenu() { menuOpen = null; $('menu').style.display = 'none'; }
$('menu').addEventListener('click', e => { const o = e.target.closest('[data-o]')?.dataset.o; if (o === 'x') closeMenu(); else if (o != null) order(+o); });
const plateMat = lit(new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.25 }));
function order(i) {
  const d = (FOOD[menuOpen?.name] || [])[i]; if (!d) return;
  if (wallet < d.p) { flash('เงินในเกมไม่พอ'); return; }
  wallet -= d.p; localStorage.setItem('wallet', wallet); showWallet(false); closeMenu();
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
const marks = JSON.parse(localStorage.getItem('marks7') || '[]');   // [{ n, p: [x, y, z] three.js position of the item }]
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
  localStorage.setItem('marks7', JSON.stringify(marks));
}
function toggleMark() {
  if (!held) return; const n = held.it.n, i = marks.findIndex(m => m.n === n);
  if (i >= 0) marks.splice(i, 1); else marks.push({ n, p: held.from.p.toArray().map(v => +v.toFixed(2)) });
  syncPins(); infoPanel(); flash(i >= 0 ? 'เลิกมาร์คแล้ว' : '⭐ มาร์คไว้แล้ว — ดูรายการได้ที่ 🔖 / K');
}
async function toggleMarks() {
  const el = $('marks'); if (el.style.display === 'block') { el.style.display = 'none'; return; }
  await Promise.all(marks.map(m => ensureInfo(items[m.n]?.z)));
  el.innerHTML = `<b>🔖 สินค้าที่มาร์คไว้ (${marks.length})</b>` + (marks.length ? marks.map(m => { const it = items[m.n] || {};
    return `<div class="mk"><span>${esc((it.t || '').slice(0, 60))}</span><a href="${esc(safeURL(buyURL(it)))}" target="_blank" rel="noopener">🛒</a><button data-u="${m.n}">✕</button></div>`; }).join('') : '<p>ยังไม่มี — หยิบสินค้าแล้วกด ⭐ มาร์ค</p>')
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
  if (lvl || inStair(x, y) || laneAt(x, y)) return null;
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
  if (ctx.k === 'close') closeMenu();
  else if (ctx.k === 'eat') eat(); else if (ctx.k === 'stand') standUp(); else if (ctx.k === 'sit') doSit(ctx.i);
  else if (ctx.k === 'order') openMenu(ctx.st);
  else if (ctx.k === 'climb') { ladder = { L: ctx.L, h: 1.6 }; p.x = ctx.L.x; face(ctx.L.nx < 0 ? Math.PI : 0); ladderMesh.visible = true; ladderMesh.rotation.z = -ctx.L.nx * 0.08; flash('เดินหน้า/ถอยหลัง = ขึ้น/ลง · ซ้าย/ขวา = เลื่อนบันได'); }
  else if (ctx.k === 'down') { ladder = null; eyeH = 1.6; ladderMesh.visible = false; p.x -= ctx.L ? 0 : 0; }
  showCtx();
}

// ---------- sharp covers: real full-size cover photos laid over the nearest face-out books (medium and high graphics) ----------
// The shelf atlas holds each cover at 48x72 px, which looks soft up close; these planes sit a hair in front of the cover face.
const ovGeo = new THREE.PlaneGeometry(1, 1), ovPool = [], ovTex = new Map();   // item n -> { tex, t: last used }
const _op = new THREE.Vector3(), _of = new THREE.Vector3(), _om = new THREE.Matrix4().makeTranslation(0, 0, 0.503);
function ovTexture(it) {
  let e = ovTex.get(it.n); if (e) { e.t = clock.elapsedTime; return e.tex; }
  ovTex.set(it.n, e = { tex: null, t: clock.elapsedTime });
  texLoader.load(imgURL(it, 0, gfxName === 'high' ? 600 : 360), tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = Q.aniso; if (ovTex.get(it.n) === e) e.tex = tx; else tx.dispose(); }, undefined, () => {});
  return null;
}
function updateCovers() {
  const want = [];
  if (Q.covers) {
    camera.getWorldDirection(_of); const cp = camera.position, R2 = Q.coverR ** 2;
    for (const m of bookMeshes) {
      if (!m.visible || !m.userData.fo.length || m.boundingSphere.center.distanceTo(cp) > m.boundingSphere.radius + Q.coverR) continue;
      for (const i of m.userData.fo) {
        const s = m.userData.slots[i]; if (!s.it.im || noCors(s.it) || (held && held.mesh === m && held.i === i)) continue;
        _op.setFromMatrixPosition(s.m); const d2 = _op.distanceToSquared(cp); if (d2 > R2 || _op.sub(cp).dot(_of) < 0) continue;
        want.push([d2, m, i, s]);
      }
    }
    want.sort((a, b) => a[0] - b[0]); want.length = Math.min(want.length, Q.covers);
  }
  want.forEach(([, , , s], k) => {
    let o = ovPool[k]; if (!o) { o = ovPool[k] = new THREE.Mesh(ovGeo, lit(new THREE.MeshStandardMaterial({ roughness: 0.45 }))); o.matrixAutoUpdate = false; scene.add(o); }
    const tx = ovTexture(s.it); o.visible = !!tx; if (!tx) return;
    if (o.material.map !== tx) { o.material.map = tx; o.material.needsUpdate = true; }
    o.matrix.multiplyMatrices(s.m, _om); o.matrixWorldNeedsUpdate = true;
  });
  for (let k = want.length; k < ovPool.length; k++) ovPool[k].visible = false;
  for (const [n, e] of ovTex) if (clock.elapsedTime - e.t > 30) { e.tex?.dispose(); ovTex.delete(n); }   // covers you walked away from
}
// graphics setting: the ⚙ button or G cycles low -> medium -> high
// high graphics: ambient occlusion (GTAO), soft contact shadows in corners, under shelves and between books.
// Glass and the cut-out product cards are left out of its depth pass (layer 1), or they would cast shadows of their own outline.
camera.layers.enable(1);
let composer = null, aoCam = null;
function renderAO() {
  if (!composer) {
    const rt = new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); aoCam = camera.clone(); aoCam.layers.set(0);
    composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, aoCam, innerWidth, innerHeight); ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1, scale: 1.25, samples: 12 }); ao.blendIntensity = 0.85;
    composer.addPass(ao); composer.addPass(new OutputPass());
    for (const m of roomMeshes) if (m.material.transparent) m.layers.set(1);
    for (const m of prodMeshes) m.layers.set(1);
    addEventListener('resize', () => composer.setSize(innerWidth, innerHeight));
  }
  if (composer._pr !== renderer.getPixelRatio()) { composer._pr = renderer.getPixelRatio(); composer.setPixelRatio(composer._pr); composer.setSize(innerWidth, innerHeight); }
  aoCam.position.copy(camera.position); aoCam.quaternion.copy(camera.quaternion); aoCam.updateMatrixWorld();
  composer.render();
}
function setGfx(name) {
  const nq = GFX[name]; localStorage.setItem('gfx', name);
  if (nq.half !== Q.half) { location.reload(); return; }   // a different atlas size: start again with it
  gfxName = name; Q = nq; PR_MAX = Math.min(devicePixelRatio, Q.pr); pr = PR_MAX; renderer.setPixelRatio(pr);
  for (const sh of sheets.values()) if (sh.tex) { sh.tex.anisotropy = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy()); sh.tex.needsUpdate = true; }
  gfxLabel(); flash(`กราฟิก: ${Q.th}`);
}
const gfxLabel = () => { $('gfx').textContent = `⚙ กราฟิก: ${Q.th}`; };
const nextGfx = () => setGfx({ low: 'medium', medium: 'high', high: 'low' }[gfxName]);
$('gfx').addEventListener('click', e => { e.stopPropagation(); nextGfx(); });
addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && !readerOpen) nextGfx(); });
gfxLabel();

// ---------- background music: 42 music-box pieces; each store, mall floor, the food court, sports and fashion shops have their own playlist ----------
const music = new Music();
const musicZone = hn => ['books', 'manga', 'hallC'].includes(hn) ? 'kino' : hn === 'asia' ? 'asia' : hn === 'food' ? 'food' : hn === 'restroom' ? 'quiet' : /sport/i.test(hn || '') ? 'sport' : /fashion|wear/i.test(hn || '') ? 'fashion' : fl > 1 ? 'mall3' : fl ? 'mall2' : 'mall';

// ---------- loop ----------
const clock = new THREE.Clock(), vel = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
let hoverT = 0, dropT = 0, coverT = 0, aimingT = -9, earnT = 0, frames = 0, fpsT = 0, slowT = 0, fastT = 0;
let PR_MAX = Math.min(devicePixelRatio, Q.pr), pr = PR_MAX;
function adapt(dt) {   // smoothness first: drop render scale when frames run long, restore it when there's headroom
  if (dt > 0.0185) { slowT += dt; fastT = 0; } else if (dt < 0.0175) { fastT += dt; slowT = 0; }
  if (slowT > 1.0 && pr > 0.6) { pr = Math.max(0.6, pr - (pr > 1.3 ? 0.25 : 0.1)); renderer.setPixelRatio(pr); slowT = 0; }
  // never step back up: switching resolution up and down mid-walk flashes the whole picture
}
// ---------- search (/ or 🔍): books on display and mall products, with a category list; pick one and a glowing beacon shows the way ----------
const MALL_TH = { bb_shoes: 'รองเท้าบาส', bb_gear: 'อุปกรณ์บาส', run_shoes: 'รองเท้าวิ่ง', football: 'ฟุตบอล', racket: 'แบดมินตัน · เทนนิส', denim: 'ยีนส์', western: 'เวสเทิร์น', casual: 'แฟชั่นลำลอง', lifestyle: 'ไลฟ์สไตล์' };
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const grams = s => { const g = new Set(), w = s.replace(/ /g, ''); for (let i = 0; i < w.length - 1; i++) g.add(w.substr(i, 2)); return g; };
let SIDX = null;   // [{ k: 'b'|'p', n, t, v, z, s: normalised text }]
let sLoad = null;
const searchIndex = () => sLoad ||= loadIndex();   // one load, however many callers
async function loadIndex() {
  const SIDX_ = [];
  const B_ = await fetch('./search.json').then(r => r.json()).catch(() => null);
  let n = 0; if (B_) B_.n.forEach((dn, i) => { n += dn; if (placed.has(n)) SIDX_.push({ k: 'b', n, t: B_.t[i], v: B_.v[i], z: items[n].z, s: norm(B_.t[i] + ' ' + B_.v[i]) }); });
  const seen = new Set();
  for (const m of prodMeshes) for (const o of m.userData.list) if (!o.ad && !seen.has(o.idx)) { seen.add(o.idx); const it = MALL.items[o.idx]; SIDX_.push({ k: 'p', n: o.idx, t: it[0], v: it[4] || '', z: zoneOfIdx(o.idx), pr: it[1], s: norm(it[0] + ' ' + (it[4] || '')) }); }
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
  out.sort((a, b) => b[0] - a[0]);
  const top = out.slice(0, 40);
  $('sres').innerHTML = top.length ? top.map(([sc, r], i) => `<button data-s="${i}"><b>${esc(r.t.slice(0, 80))}</b><span>${r.k === 'b' ? '📚 ' + esc(ZONE_TH[r.z] || r.z) : (BB_TH[r.z] ? '🎁 ' + esc(BB_TH[r.z]) : '🛍 ' + esc(MALL_TH[r.z] || r.z)) + (r.pr ? ' · ฿' + Number(r.pr).toLocaleString() : '')}${r.v ? ' · ' + esc(r.v.slice(0, 40)) : ''}${q && sc < 100 ? ' · <i>ใกล้เคียง</i>' : ''} · ชั้น ${FLOORS[floorOfPos(posOf(r))]?.name ?? '?'}</span></button>`).join('')
    + (out.length > 40 ? `<small>พบ ${out.length.toLocaleString()} รายการ แสดง 40 อันดับแรก — พิมพ์เพิ่มเพื่อให้แคบลง</small>` : '')
    : `<p>${q ? 'ไม่พบ — ลองคำสั้นลง หรือเปลี่ยนหมวด' : 'พิมพ์ชื่อหนังสือ ผู้แต่ง หรือสินค้า'}</p>`;
  sResults = top.map(x => x[1]);
}
let sResults = [], bookPos = null;
function posOf(r) {   // three.js position of the result (products may stand on several shelves: the nearest)
  if (r.k === 'b') {
    if (!bookPos) { bookPos = new Map(); for (const list of chunks.values()) for (const e of list) if (!bookPos.has(e.it.n)) bookPos.set(e.it.n, new THREE.Vector3().setFromMatrixPosition(e.m)); }
    return bookPos.get(r.n);
  }
  let best = null, bd = 1e9;
  for (const m of prodMeshes) for (const o of m.userData.list) if (o.idx === r.n) { const v = B(o.x, o.y, o.z), d = v.distanceToSquared(camera.position); if (d < bd) { bd = d; best = v; } }
  return best;
}
const floorOfPos = v => { if (!v) return -1; let k = 0, bz = -1e9; FLOORS.forEach((f, i) => { if (f.z <= v.y + 0.3 && f.z > bz) { bz = f.z; k = i; } }); return k; };
function openSearch() {
  const el = $('search'); if (el.style.display === 'block') return closeSearch();
  if (controls.isLocked) toggleMouse();
  el.style.display = 'block'; $('sq').focus(); $('sres').innerHTML = '<p>กำลังเตรียมรายการ…</p>';
  searchIndex().then(runSearch);
}
function closeSearch() { $('search').style.display = 'none'; $('sq').blur(); }
let sT;
$('sq').addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(runSearch, 120); });
$('scat').addEventListener('change', runSearch);
for (const id of ['sq', 'scat']) $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') closeSearch(); if (e.code === 'Enter' && sResults[0]) guideTo(sResults[0]); });
$('search').addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-s]'); if (b) guideTo(sResults[+b.dataset.s]); if (e.target.dataset.x != null) closeSearch(); });
$('sbtn').addEventListener('click', e => { e.stopPropagation(); openSearch(); });
addEventListener('keydown', e => { if (e.code === 'Slash' && !e.repeat && !readerOpen && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); openSearch(); } });
// the beacon: a soft glow over the item and a light column above it, seen through shelves and walls
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(120,240,255,.9)'); gr.addColorStop(1, 'rgba(60,200,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
const bGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, depthTest: false, transparent: true, blending: THREE.AdditiveBlending }));
const bBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 3, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x66e6ff, transparent: true, opacity: 0.45, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
bGlow.renderOrder = bBeam.renderOrder = 40; bBeam.position.y = 1.6; beacon.add(bGlow, bBeam);
let guide = null;   // { r, p: Vector3, f: floor index }
function guideTo(r) {
  const p = posOf(r); if (!p) { flash('หาตำแหน่งสินค้านี้ไม่เจอ'); return; }
  guide = { r, p, f: floorOfPos(p) }; beacon.position.copy(p); beacon.visible = true; closeSearch();
  if (r.k === 'b') ensureInfo(r.z);
  $('guide').style.display = 'flex'; flash('✨ ของที่ค้นหาเรืองแสงอยู่ — เดินตามลูกศรได้เลย');
}
function endGuide() { guide = null; beacon.visible = false; $('guide').style.display = 'none'; }
$('gx').addEventListener('click', e => { e.stopPropagation(); endGuide(); });
const _gd = new THREE.Vector3();
(function guideLoop(t) {
  requestAnimationFrame(guideLoop); if (!guide) return;
  const p = camera.position, d = Math.hypot(guide.p.x - p.x, guide.p.z - p.z), s = (0.35 + 0.12 * Math.sin(t / 220)) * Math.max(1, d / 5); bGlow.scale.set(s, s, 1);   // grows with distance so it stays easy to spot bBeam.material.opacity = 0.3 + 0.2 * Math.sin(t / 300); bBeam.visible = d > 2.5;   // up close the column would hide the shelf
  camera.getWorldDirection(_gd);
  const ang = Math.atan2(guide.p.x - p.x, -(guide.p.z - p.z)) - Math.atan2(_gd.x, -_gd.z);   // 0 = straight ahead
  const other = guide.f !== fl;
  $('garrow').style.transform = `rotate(${ang}rad)`;
  $('gtxt').textContent = `${guide.r.t.slice(0, 40)} · ${other ? `อยู่ชั้น ${FLOORS[guide.f].name} — ไปบันไดเลื่อนกลางโถง` : d < 1.6 ? 'ถึงแล้ว! ของที่เรืองแสงอยู่ตรงนี้' : `อีก ${d.toFixed(0)} ม.`}`;
})(0);

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!document.hidden) adapt(clock.elapsedTime > 3 ? dt : 0.016);
  frames++; if ((fpsT += dt) > 0.5) { $('fps').textContent = Math.round(frames / fpsT) + ' fps'; frames = 0; fpsT = 0; }
  const p = camera.position;
  const ch = hallAt(p.x, -p.z);
  for (const m of bookMeshes) {   // same hall: up to 22 m (further shelves cost frame spikes for a few pixels); another hall (seen through a door or shop window): 12 m; 3 m bands stop blinking at the edge
    // books are all on floor 3: from inside a lower-floor shop they are behind its ceiling, so drawing them only costs frame time (and resolution drops)
    const d = m.boundingSphere.center.distanceTo(p) - m.boundingSphere.radius, far = fl && ch >= 0 ? -9 : Q.far[m.userData.hall === ch ? 0 : 1];
    if (m.visible && d > far) m.visible = false; else if (!m.visible && d < far - 3) m.visible = true;
    if (d < far + 4) { for (const sh of m.material.userData.sheets) if (sh) wantSheet(sh, clock.elapsedTime); for (const z of m.userData.zones) ensureInfo(z); }   // fetch a little before it comes into view
  }
  if ((dropT += dt) > 5) { dropT = 0; dropSheets(clock.elapsedTime); }
  if ((coverT += dt) > 0.2) { coverT = 0; updateCovers(); }
  // browsing pays: a book in your hands, or a shelf right in front of you (seen in the last second), while the store is in use
  if ((earnT += dt) > 0.5) { earn(earnT, (controls.isLocked || touchOn || mouseMode) && ((held && held.dir > 0 && !held.carry) || clock.elapsedTime - aimingT < 1)); earnT = 0; }
  if (jumpT >= 0) { jumpT += dt / 0.55; if (jumpT >= 1) jumpT = -1; }
  const jumpOff = jumpT >= 0 ? 0.42 * Math.sin(Math.PI * jumpT) : 0;
  if ((controls.isLocked || touchOn || mouseMode) && (!held || held.carry)) {
    const sp = crouch ? 0.9 : (keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > 0.92 ? 3.4 : 1.7);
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
      const Ln = laneAt(p.x, -p.z);
      if (Ln) {   // ride: 0.55 m/s towards the top (up lane) or the bottom (down lane), on top of your own walking
        const cx = Ln.sg * (Ln.up ? -1 : 1) * 0.55 * dt; if (canGo(p.x + cx, -p.z, p.x, -p.z)) p.x += cx;
        floorZ = laneAt(p.x, -p.z) ? laneZ(Ln, p.x) : floorZ;
      } else if (!fl && inStair(p.x, -p.z)) { floorZ = stairZ(-p.z); lvl = floorZ > ST.z1 / 2 ? 1 : 0; }
      else { const k = floorAt(floorZ); if (k >= 0 && k !== fl) { fl = k; curFZ = FLOORS[k].z; flash('ชั้น ' + FLOORS[k].name); } floorZ = !fl && lvl ? MZ.z : FLOORS[fl].z; }
    }
    camQ.copy(camera.quaternion);
    if ((hoverT += dt) > 0.15) {
      hoverT = 0; const at = mouseMode ? mNdc : undefined, a = held ? null : aimed(at), P = held || a || fl === 0 && !laneAt(p.x, -p.z) ? null : prodAimed(at);
      $('hover').textContent = a ? (a.slot.it.t ?? '').slice(0, 70) : P ? `${P.it[0].slice(0, 60)} · ฿${Number(P.it[1]).toLocaleString()}` : ''; aimingT = a || P ? clock.elapsedTime : aimingT;
      if (fl || laneAt(p.x, -p.z) || (p.z > 0 && p.z < 6)) for (const m of prodMeshes) m.userData.load?.();
      if (prodSel && prodSel.at.distanceTo(p) > 3) closeProd();
      const hn = LAY.halls[ch]?.name, z = hn === 'food' ? 'ศูนย์อาหาร' : hn === 'restroom' ? 'ห้องน้ำ' : hn?.startsWith('shop:') ? 'ร้าน ' + hn.slice(5) : LAY.halls[ch]?.th ? 'ร้าน ' + LAY.halls[ch].th : ch < 0 ? 'ทางเดินห้าง' : ZONE_TH[zoneOf(p.x, -p.z)];
      $('zone').textContent = (z ? 'ชั้น ' + FLOORS[fl].name + (lvl ? ' · ชั้นลอย · ' : ' · ') + z : '') + (music.label ? '\n♪ ' + music.label : '');
      music.zone(musicZone(hn)); showCtx();
      if ($('map').style.display === 'block') { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); drawMap(p.x, -p.z, e.y); }
    }
  }
  curEye += (eyeH - curEye) * Math.min(1, dt * 8); p.y = floorZ + curEye + jumpOff;
  if (food) {   // plate in hand while walking; on the table in front when seated
    if (sit) { const [x, y, a] = SEATS[sit.i]; food.g.position.set(x + Math.cos(a) * 0.42, floorZ + 0.775, -(y + Math.sin(a) * 0.42)); food.g.quaternion.identity(); }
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
  if (Q.ao) renderAO(); else renderer.render(scene, camera);
});
if (localStorage.getItem('gfxFell')) { localStorage.removeItem('gfxFell'); flash('ครั้งก่อนหน้าเว็บปิดตัวเพราะหน่วยความจำเครื่องไม่พอ · ตั้งกราฟิกกลับเป็น ต่ำ ให้แล้ว'); }
status(`พร้อมแล้ว · ${placed.size.toLocaleString()} รายการจริง บนชั้น ${total.toLocaleString()} ชิ้น · ${TOUCH ? 'แตะ' : 'คลิก'}เพื่อเริ่มเดิน`);
// what friends see of me, and helpers mp.js uses to draw them
const coverTex = n => { const it = items[n]; return it && it.c >= 0 ? coverWin(it.c) : null; };
const me = () => ({ fy: +floorZ.toFixed(2), sit: sit ? 1 : 0, held: held && held.dir > 0 ? held.it.n : -1, carry: held?.carry ? 1 : 0, food: food?.name || '', sh: showing || '', marks: marks.slice(-30).map(m => [m.n, ...m.p]) });
window.__dbg = { MALL, bag, setShowing, showProd, buyBook, buyProd, hand, addMoney(a) { wallet = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, wallet + a)); localStorage.setItem('wallet', wallet); showWallet(false); }, placed, openSearch, guideTo, searchIndex, scene, camera, items, ensureInfo, aimed, pickUp, putBack, showImage, openReader, renderer, bookMeshes, roomMeshes, me, coverTex, makePin, lit, doCtx, carry, toggleMark, get state() { return { lvl, floorZ, fl, sit, ladder, food, ctx, menuOpen }; }, goFloor(k) { fl = k; curFZ = floorZ = FLOORS[k].z; }, prodMeshes, face };
