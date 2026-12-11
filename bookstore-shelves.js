import * as THREE from 'three';

const N = 8, CW = 128, CH = 192, PAD = 3;
const SW = 12, SH = 44, SS = 1024, SC = Math.floor(SS / SW);
const dark = [0x614333, 0x703934, 0x3b4e59, 0x435748, 0x503b54, 0x735841, 0x666159, 0x827457];
const light = [0xa98664, 0xd3be98, 0xa4b5ac, 0xaca7b6, 0xc79988, 0xb9aa80];
const dummy = new THREE.DataTexture(new Uint8Array([255,255,255,255]), 1, 1);
dummy.needsUpdate = true;

export function coverSheet(loader, name, count) {
  const page = { sampler: { value: dummy }, enabled: { value: 0 }, rows: Math.ceil(count / N), last: 0 };
  page.load = (time, anisotropy) => {
    page.last = time;
    if (!page.pending) page.pending = loader.loadAsync(`./store-covers/${name}.webp`).then(texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      page.sampler.value = texture;
      page.enabled.value = 1;
      return texture;
    }).catch(() => { page.retry = time + 15; return null; });
    return page.pending;
  };
  page.release = time => {
    if (page.enabled.value && time - page.last > 28) {
      page.sampler.value.dispose(); page.sampler.value = dummy;
      page.enabled.value = 0; page.pending = null;
    } else if (page.retry && time > page.retry) { page.retry = 0; page.pending = null; }
  };
  return page;
}

export function coverCell(texture, rows, index) {
  const photo = texture.clone();
  photo.offset.set((index % N + PAD / CW) / N, 1 - (Math.floor(index / N) + 1 - PAD / CH) / rows);
  photo.repeat.set((1 - 2 * PAD / CW) / N, (1 - 2 * PAD / CH) / rows);
  photo.needsUpdate = true;
  return photo;
}

function bookPrint(material, page, spine) {
  material.uniforms.tGalleryCover = page.sampler;
  material.uniforms.uGalleryCover = page.enabled;
  material.uniforms.tGallerySpine = spine.sampler;
  material.uniforms.uGallerySpine = spine.enabled;
  material.uniforms.uCoverRows = { value: page.rows };
  material.vertexShader = material.vertexShader.replace('#include <common>', `#include <common>
    attribute float printIndex;
    varying float vPrintIndex;
    varying vec3 vBookPosition;
    varying vec3 vBookNormal;`).replace('#include <begin_vertex>', `#include <begin_vertex>
    vPrintIndex = printIndex;
    vBookPosition = position;
    vBookNormal = normal;`);
  material.fragmentShader = material.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D tGalleryCover, tGallerySpine;
    uniform float uGalleryCover, uGallerySpine, uCoverRows;
    varying float vPrintIndex;
    varying vec3 vBookPosition, vBookNormal;`).replace('#include <map_fragment>', `
    float idx = floor(vPrintIndex + 0.5);
    vec2 f = vBookPosition.xy + 0.5;
    if (idx >= 0.0 && vBookNormal.z > 0.5 && uGalleryCover > 0.5) {
      vec2 uv = vec2((mod(idx, ${N}.0) + (${PAD}.0 + f.x * ${CW-2*PAD}.0) / ${CW}.0) / ${N}.0,
        1.0 - (floor(idx / ${N}.0) + (${PAD}.0 + (1.0-f.y) * ${CH-2*PAD}.0) / ${CH}.0) / uCoverRows);
      diffuseColor.rgb = texture2D(tGalleryCover, uv).rgb;
    } else if (idx < 0.0 && vBookNormal.x < -0.5 && uGallerySpine > 0.5) {
      float i = -idx - 1.0;
      vec2 uv = vec2((mod(i, ${SC}.0) * ${SW}.0 + 0.8 + (0.5-vBookPosition.z) * ${SW-2}.0) / ${SS}.0,
        1.0 - (floor(i / ${SC}.0) * ${SH}.0 + 1.0 + (1.0-f.y) * ${SH-2}.0) / ${SS}.0);
      diffuseColor.rgb = texture2D(tGallerySpine, uv).rgb;
    } else if (abs(vBookNormal.y) > 0.5 || vBookNormal.x > 0.5) {
      diffuseColor.rgb = vec3(0.72, 0.67, 0.58);
    }
    // Rounded spine shading, shelf contact and fine page edges at close range.
    float side = abs(vBookNormal.x) > 0.5 ? abs(vBookPosition.z) : abs(vBookPosition.x);
    float edge = smoothstep(0.31,0.5,side);
    float base = smoothstep(0.0,0.16,f.y);
    diffuseColor.rgb *= (1.0 - 0.28*edge)*(0.61+0.39*base)*(1.0-0.13*smoothstep(.85,1.0,f.y));
    if (abs(vBookNormal.y) > .5 && fwidth(vBookPosition.z)<.02)
      diffuseColor.rgb *= .96+.04*cos(vBookPosition.z*198.0);
    `);
}

function writeSpineTexture(slots, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SS;
  const g = canvas.getContext('2d');
  slots.forEach(({ it }, i) => {
    const x = (i % SC) * SW, y = Math.floor(i / SC) * SH;
    g.fillStyle = `rgb(${it.sp.join(',')})`;
    g.fillRect(x, y, SW, SH);
    g.save(); g.translate(x + SW * .54, y + 2); g.rotate(Math.PI / 2);
    g.textBaseline = 'middle'; g.font = '600 8px sans-serif';
    g.fillStyle = it.sp[0] * .22 + it.sp[1] * .7 + it.sp[2] * .08 > 142 ? '#241e1a' : '#fcf4e5';
    const title = it.t.split(/\s+[:(]/)[0];
    g.fillText(title, 0, 0, SH - 5); g.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

export function galleryBookcase({ books, printed, number, x, y, turn, plan, geo, loader, decorate, shop }) {
  const byKey = new Map(books.map(book => [book.key, book]));
  const displayed = printed.map(([key, aspect, color]) => ({ book: byKey.get(key), aspect, color }));
  const faceKeys = new Set(printed.map(([key]) => key));
  const stack = books.filter(book => !faceKeys.has(book.key));
  const page = coverSheet(loader, shop.id + '-' + number, printed.length);
  const spine = { sampler: { value: dummy }, enabled: { value: 0 }, last: 0 };
  const mat = decorate(new THREE.MeshStandardMaterial({ roughness: .68 }), sh => bookPrint(sh, page, spine));
  const geometry = geo.clone(), mesh = new THREE.InstancedMesh(geometry, mat, books.length);
  mesh.name = `${shop.id} real books ${number + 1}`;
  const coords = new Float32Array(books.length), slots = [], m = new THREE.Matrix4();
  const color = new THREE.Color();
  const bayWidth = plan.shelfWidth / plan.bays, places = plan.levels * plan.bays;
  const orientation = new THREE.Matrix4().makeRotationY(turn * Math.PI/2).setPosition(x,0,-y);
  function bookAt(book, px, pz, width, height, thickness, print, body) {
    const i = slots.length;
    const r = print >= 0 ? 0 : Math.PI / 2;
    m.makeRotationY(r).scale(new THREE.Vector3(width, height, thickness)).setPosition(px-x, pz + height / 2, (print >= 0 ? .195 : .203 - width / 2));
    m.premultiply(orientation);
    mesh.setMatrixAt(i, m); mesh.setColorAt(i, color.setHex(body)); coords[i] = print >= 0 ? print : -(i + 1);
    const sp = [body >> 16, (body >> 8) & 255, body & 255];
    const it = { n: -1, c: -1, z: shop.id === 'ab' ? 'ab_gallery' : 'kino_gallery', t: book.title, v: book.publisher,
      i: book.isbn, u: book.url, im: [book.image], p: book.price, sp, bd: sp, book, gallery: shop,
      photo: print < 0 ? null : { page, index: print } };
    slots.push({ it, dims: [width,height,thickness], m: m.clone(), fo: print >= 0 });
  }
  for (let i = 0; i < places; i++) {
    const bay = i % plan.bays, z = plan.base + plan.pitch * Math.floor(i / plan.bays);
    let px = x - plan.shelfWidth / 2 + bayWidth * bay + .045;
    const face = displayed[i];
    const displayH = .27, displayW = Math.min(.27, displayH * face.aspect);
    bookAt(face.book, px + displayW / 2, z, displayW, displayH, .023, i, parseInt(face.color, 16));
    px += displayW + .06;
    const first = Math.floor(stack.length * i / places), last = Math.floor(stack.length * (i + 1) / places);
    const pitch = (bayWidth - (displayW + .145)) / (last - first);
    for (let k = first; k < last; k++) {
      const seed = parseInt(stack[k].key.slice(-5), 16) % 101;
      const palette = seed % 4 === 0 ? light : dark;
      bookAt(stack[k], px + (k - first + .5) * pitch, z, .127 + seed * .00057, .188 + seed * .00086,
        pitch * (.60 + (seed % 8) * .038), -1, palette[seed % palette.length]);
    }
  }
  geometry.setAttribute('printIndex', new THREE.InstancedBufferAttribute(coords, 1));
  mesh.userData.slots = slots;
  mesh.computeBoundingBox(); mesh.computeBoundingSphere();
  mesh.userData.updatePrint = (time, near, aniso) => {
    if (near) {
      page.load(time, aniso);
      spine.last = time;
      if (!spine.enabled.value) { spine.sampler.value = writeSpineTexture(slots, aniso); spine.enabled.value = 1; }
    } else if (spine.enabled.value && time - spine.last > 9) {
      spine.sampler.value.dispose(); spine.sampler.value = dummy; spine.enabled.value = 0;
    }
    page.release(time);
  };
  return mesh;
}
