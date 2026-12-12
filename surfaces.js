import {floorLight} from './lighting56.js';
import galleryPlan from './atelier/walls.js?v=52';
import * as THREE from 'three';

const finishes = {
  stone:   { size: 1.40, tone: .43, relief: .00135, rough: .24 },
  terrazzo:{ size: 1.75, tone: .65, relief: .00064, rough: .24 },
  wood:    { size:  .82, tone: .31, relief: .00058, rough: .20 },
  plaster: { size:  .70, tone: .24, relief: .00072, rough: .22 },
  enamel:  { size:  .65, tone: .13, relief: .00018, rough: .17 },
  metal:   { size:  .42, tone: .24, relief: .00013, rough: .31 },
  cloth:   { size:  .24, tone: .36, relief: .00064, rough: .17 },
  leather: { size:  .47, tone: .31, relief: .00077, rough: .20 },
  paper:   { size:  .28, tone: .18, relief: .00036, rough: .17 },
  plant:   { size:  .32, tone: .29, relief: .00026, rough: .24 }
};
const textures = new Map();
const surfaceQuality = { value: 1 };
export function setSurfaceQuality(level) {
  surfaceQuality.value = level;
}
const size = 128, tau = Math.PI * 2;
function makeTexture(kind) {
  if (textures.has(kind)) return textures.get(kind);
  const pixels = new Uint8Array(size * size * 4);
  let seed = 14217;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const chips = Array.from({ length: 490 }, () => [random(), random(), .007 + random() ** 2 * .024, random()]);
  const byte = v => Math.round(255 * Math.max(0, Math.min(1, v)));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, n = random() - .5;
    let tone = .50, height = .50, gloss = .50;
    if (kind === 'stone' || kind === 'terrazzo') {
      const flow = Math.sin(tau * (3 * u + v + .25 * Math.sin(v * tau * 3)));
      tone += flow * .06 + .10 * n;
      for (const [x, y, r, grain] of chips) {
        const dx = Math.min(Math.abs(u - x), 1 - Math.abs(u - x));
        const dy = Math.min(Math.abs(v - y), 1 - Math.abs(v - y));
        if (Math.abs(dx) + Math.abs(dy) * 1.25 < r) {
          tone += (grain - .54) * (kind === 'terrazzo' ? .88 : .62);
          height += (grain - .50) * .22;
          gloss -= (grain - .45) * .40;
          break;
        }
      }
    } else if (kind === 'wood') {
      const curve = .055 * Math.sin(tau * v) + .018 * Math.sin(tau * (2 * v + u));
      const vein = Math.sin(tau * (17 * (u + curve))) ** 3;
      const fiber = Math.sin(tau * (52 * (u + .30 * curve)));
      tone += .20 * vein + .07 * fiber + .05 * n;
      height += .15 * vein + .09 * fiber;
      gloss += .12 * vein;
    } else if (kind === 'cloth') {
      const warp = Math.sin(tau * u * 25), weft = Math.sin(tau * v * 25);
      tone += .12 * warp * weft + .10 * n;
      height += .21 * Math.max(warp, weft) + .18 * n;
      gloss += .13 * warp;
    } else if (kind === 'metal') {
      const brush = Math.sin(tau * v * 41) + .42 * Math.sin(tau * (v * 29 + u));
      tone += .12 * brush + .06 * n;
      height += .11 * brush;
      gloss += .23 * brush;
    } else {
      const p = Math.sin(tau * (u * 14 + .23 * Math.sin(tau * v * 9))) * Math.sin(tau * v * 17);
      const blotch = Math.sin(tau * (u * 3 + v)) * Math.sin(tau * (v * 4 - u));
      tone += .17 * n + .11 * p + .11 * blotch;
      height += .25 * n + .13 * p;
      gloss += .15 * p + .19 * n;
    }
    const at = (j * size + i) * 4;
    pixels.set([byte(tone), byte(height), byte(gloss), 255], at);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.name = 'Finish detail · ' + kind;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  textures.set(kind, map);
  return map;
}

export function materialFinish(name) {
  const n = name.toLowerCase();
  if (/glass|acrylic|capsule_dome|mirror/.test(n)) return 'glass';
  if (/glow|light|diffuser|bulb|fairy|sign_(text|ink)|menu_glow/.test(n)) return 'fixture';
  if (/oak|wood|cedar|veneer|walnut|laminate|slat_dark|stage/.test(n)) return 'wood';
  if (/metal|steel|bronze|brushed|gold|rail|rim|silver/.test(n)) return 'metal';
  if (/terrazzo|floor_tiles|mall_pattern/.test(n)) return 'terrazzo';
  if (/floor|tile|marble|stone|porcelain|counter_top|table_top|cup_white/.test(n)) return 'stone';
  if (/leather|ball/.test(n)) return 'leather';
  if (/textile|cloth|felt|cushion|ribbon|shade|string/.test(n)) return 'cloth';
  if (/label|sign_(board|white)/.test(n)) return 'paper';
  if (/leaves|foliage|pine|tree_green/.test(n)) return 'plant';
  if (/plaster|wall_paint|ceiling|soil|planting|snow/.test(n)) return 'plaster';
  return 'enamel';
}

const applied = new WeakSet();
export function finishSurface(mat, kind = materialFinish(mat.name)) {
  if (!mat.isMeshStandardMaterial || applied.has(mat)) return mat;
  applied.add(mat);
  mat.userData.surfaceFinish = kind;
  if (kind === 'glass') {
    if (!/mirror/i.test(mat.name)) {
      mat.metalness = 0;
      mat.roughness = Math.max(.09, mat.roughness);
      mat.envMapIntensity = .9;
      if (mat.transparent) mat.depthWrite = false;
    }
    return mat;
  }
  if (kind === 'fixture') return mat;
  const f = finishes[kind];
  if (kind === 'metal') {
    mat.metalness = Math.max(mat.metalness, /black|powder/i.test(mat.name) ? .25 : .68);
    mat.roughness = Math.max(.25, mat.roughness);
  }
  if (kind === 'terrazzo' || /marble_01|porcelain counters/i.test(mat.name)) {
    mat.roughness = Math.min(mat.roughness, .30);
    mat.envMapIntensity = 1.18;
  }
  const tiled = /floor|tile|terrazzo|marble|mall_pattern|pearl limestone|ivory stone/i.test(mat.name);
  const textured = !!mat.map;
  const uniform = { value: new THREE.Vector4(f.size, f.tone * (textured ? .64 : 1), f.relief * (mat.normalMap ? .24 : 1), f.rough) };
  const previous = mat.onBeforeCompile, previousKey = mat.customProgramCacheKey();
  const smokedOak = !mat.map && /^smoked oak(?:\.\d+)?$/i.test(mat.name);
  mat.customProgramCacheKey = () => previousKey + '|surface-v56-' + kind + (smokedOak ? '-oak' : '') + (tiled ? '-contact' : '');
  mat.onBeforeCompile = (shader, renderer) => {
    previous.call(mat, shader, renderer);
    if (tiled) {
      shader.uniforms.uFootprints=contactMap;
      shader.uniforms.uStoneScan=stoneScan;
    }
    shader.uniforms.uSurfaceMap = { value: makeTexture(kind) };
    shader.uniforms.uSurfaceFinish = uniform;
    shader.uniforms.uSurfaceQuality = surfaceQuality;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurfaceWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 surfacePosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          surfacePosition = instanceMatrix * surfacePosition;
        #endif
        vSurfaceWorld = (modelMatrix * surfacePosition).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSurfaceWorld;
      ${tiled ? 'uniform sampler2D uFootprints, uStoneScan;' : ''}
      uniform sampler2D uSurfaceMap;
      uniform float uSurfaceQuality;
      uniform vec4 uSurfaceFinish;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 surfaceAxis = abs(cross(dFdx(vSurfaceWorld), dFdy(vSurfaceWorld)));
        vec2 surfaceUV = surfaceAxis.y >= max(surfaceAxis.x, surfaceAxis.z) ? vSurfaceWorld.xz :
            (surfaceAxis.x > surfaceAxis.z ? vSurfaceWorld.zy : vSurfaceWorld.xy);
        vec2 grainUV = surfaceUV / uSurfaceFinish.x;
        ${kind === 'wood' ? 'grainUV.y *= 0.23;' : ''}
        vec3 finish = vec3(0.0);
        if (uSurfaceQuality > 0.0) {
          finish = texture2D(uSurfaceMap, grainUV).rgb - vec3(0.5);
          finish *= min(uSurfaceQuality, 1.35);
        }
        if (uSurfaceQuality > 1.5) {
          vec2 fineUV = mat2(0.96, 0.28, -0.28, 0.96) * grainUV * 3.7;
          ${kind === 'wood' ? 'fineUV = grainUV * vec2(3.7, 1.4);' : ''}
          vec3 fine = texture2D(uSurfaceMap, fineUV + vec2(0.31, 0.73)).rgb - vec3(0.5);
          finish += fine * vec3(0.72, 0.52, 0.75);
          #ifndef USE_MAP
          ${smokedOak ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .083, .039), .78);' : ''}
          #endif
          ${kind === 'stone' ? 'float vein = abs(fract(dot(grainUV, vec2(.52, .29)) + .085 * sin(grainUV.y * 4.9)) - .5); finish.rb -= (1.0 - smoothstep(.008, .043 + fwidth(vein), vein)) * vec2(.11, .10);' : ''}
        }
        ${tiled ? `
        vec2 floorP = vec2(vSurfaceWorld.x,-vSurfaceWorld.z);
        float storey = clamp(floor(.5-vSurfaceWorld.y/5.6),(floorP.x>98.||floorP.x< -62.)?-4.:0.,2.);
        float floorH = abs(vSurfaceWorld.y+storey*5.6);
        if(floorH<.11 && surfaceAxis.y>max(surfaceAxis.x,surfaceAxis.z)){
          vec2 address=(floorP+vec2(96.,30.+80.*storey))/vec2(256.,240.);
          if(storey!=0. && floorP.x>98. && floorP.x<160.){
            address=(vec2(1792.,135.+270.*(storey+4.))+6.*vec2(floorP.x-120.,floorP.y+3.))/vec2(2048.,1920.);
            vec2 p=abs(floorP-vec2(120.,-3.));
            float sky=1.-smoothstep(0.,10.,length(max(p-vec2(10.,5.),0.)));
            float shop=exp(-.36*pow(abs(p.y-11.),2.));
            diffuseColor.rgb *= vec3(.48,.44,.4)+sky*vec3(.74,.84,1.)+shop*vec3(.92,.71,.46);
          }
          float contact=((storey==0.&&floorP.x>=60.)||floorP.y< -29.9||floorP.x< -62.||floorP.x>160.)?1.:texture2D(uFootprints,address).r;
          diffuseColor.rgb *= mix(.93,1.,contact)*contact;
          if(uSurfaceQuality>.0){
            vec2 tile=floorP/1.6;
            vec2 line=abs(fract(tile+.5)-.5);
            vec2 footprint=max(fwidth(tile),vec2(.002));
            vec2 seam=(1.-smoothstep(vec2(0.),footprint+.003,line))*.003/footprint;
            float joint=clamp(max(seam.x,seam.y),0.,1.);
            float stone=texture2D(uStoneScan,floorP/4.8).r;
            diffuseColor.rgb *= (1.-.31*joint)*(.82+.40*stone);
            finish.b+=.35*joint;
            float lane=1.-smoothstep(2.1,3.,abs(floorP.y+3.));
            if(storey==0.&&floorP.y < -6. && floorP.y > -20. && abs(floorP.x-10.)<20.){
              vec2 delta=vec2(mod(floorP.x-2.5,15.)-7.5,floorP.y+13.);
              float halo=length(delta*vec2(.685,1.));
              diffuseColor.rgb*=vec3(.82,.78,.73)+vec3(.44,.38,.31)*exp(-.21*halo*halo)+vec3(.13,.12,.1)*exp(-5.*abs(halo-2.4));
            }
            // Project the actual suspended rings onto polished stone along the mirror ray.
            if(storey==0. && abs(floorP.x-10.)<20. && floorP.y<0. && floorP.y> -20.){
              vec2 viewSlope=(floorP-vec2(cameraPosition.x,-cameraPosition.z))/max(.35,cameraPosition.y);
              float fade=1.-smoothstep(3.,9.,length(viewSlope));
              vec2 skyHit=floorP+viewSlope*4.24;
              float skyRadius=length(vec2((mod(skyHit.x+2.,8.)-4.)/1.75,skyHit.y+3.));
              float glow=exp(-4.2*abs(skyRadius-2.01))*(1.-smoothstep(19.,20.,abs(skyHit.x-10.)));
              for(int layer=0;layer<3;layer++){
                float h=float(layer);
                vec2 hit=floorP+viewSlope*(4.74-.42*h);
                float r=length(vec2((mod(hit.x-2.5,15.)-7.5)/1.46,hit.y+13.));
                glow+=exp(-4.8*abs(r-2.505+.62*h))*(1.-smoothstep(19.,20.,abs(hit.x-10.)));
              }
              diffuseColor.rgb+=vec3(.28,.225,.16)*glow*fade*contact*(1.-uPolish);
              // Contact under the curved plinth, warm skirting and diffused sign reflections.
              vec2 kiosk=abs(vec2(mod(floorP.x-10.,6.68)-3.34,abs(floorP.y+13.)-4.35));
              float edgeDist=length(max(kiosk-vec2(1.82,.36),vec2(0.)))-.19;
              diffuseColor.rgb*=.48+.52*smoothstep(-.04,.5,edgeDist);
              float spill=exp(-2.7*abs(edgeDist-.19))*smoothstep(.015,.19,edgeDist);
              vec2 reflected=floorP+viewSlope*2.66;
              vec2 ds=abs(vec2(mod(reflected.x-10.,6.68)-3.34,abs(reflected.y+13.)-4.35));
              float strip=exp(-3.2*ds.y)*(1.-smoothstep(1.5,2.25,ds.x));
              diffuseColor.rgb+=vec3(.26,.156,.064)*(spill+.86*strip*fade*(1.-uPolish))*contact;
            }
            float pool=exp(-.22*pow(length(vec2(mod(floorP.x,12.)-6.,floorP.y+3.)),2.));
            diffuseColor.rgb *= mix(vec3(.97),vec3(.96,1.,1.07)+vec3(.48,.38,.22)*pool,lane);
          }
        }` : ''}
        float surfaceNear = 1.0 - smoothstep(7.0, 24.0, length(vViewPosition));
        diffuseColor.rgb *= 1.0 + finish.r * uSurfaceFinish.y;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + finish.b * uSurfaceFinish.w, 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 surfaceDX = dFdx(-vViewPosition), surfaceDY = dFdy(-vViewPosition);
        vec3 surfaceU = cross(surfaceDY, normal), surfaceV = cross(normal, surfaceDX);
        float surfaceDet = dot(surfaceDX, surfaceU);
        float surfaceHeight = finish.g * uSurfaceFinish.z * surfaceNear;
        vec3 surfaceGrad = sign(surfaceDet) * (dFdx(surfaceHeight) * surfaceU + dFdy(surfaceHeight) * surfaceV);
        normal = normalize(max(abs(surfaceDet), 1.e-8) * normal - surfaceGrad);`);
    if(tiled || kind==='wood' || kind==='stone')floorLight(shader,kind==='wood');
  };
  return mat;
}

// One shared contact map for all three floors. Rotate each boutique's local
// footprints into mall coordinates before painting the penumbra.
const contactMap = { value:null };
export function bakeContacts(floors, court, shops) {
  const canvas = contactMap.value?.image || document.createElement('canvas');
  canvas.width=2048; canvas.height=1920;
  const g=canvas.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,2048,1920);
  function shadow([x,y,r,t]) {
    if (Math.min(r-x,t-y)>4) return;
    for(const [spread,alpha] of [[.65,.045],[.39,.08],[.2,.15],[.08,.24],[0,.32]]){
      g.fillStyle='rgba(0,0,0,'+alpha+')';
      g.beginPath();
      (g.roundRect||g.rect).call(g,x-spread,y-spread,r-x+2*spread,t-y+2*spread,spread);
      g.fill();
    }
  }
  floors.forEach(({solids},i)=>{
    g.setTransform(8,0,0,8,768,240+640*i);
    solids.forEach(shadow);
    for(const shop of shops[i]){
      if (!shop.room) continue;
      g.save();g.translate(...court.center);g.rotate(shop.angle);
      shop.room.solids.forEach(shadow);g.restore();
    }
  });
  for(let level=-4;level<=2;level++){
    g.setTransform(6,0,0,6,1792-720,153+270*(level+4));
    galleryPlan.walls[(level+7)%7].forEach(shadow);
  }
  if (!contactMap.value) {
    contactMap.value=new THREE.CanvasTexture(canvas);
    contactMap.value.flipY=false;
  }
  contactMap.value.needsUpdate=true;
}
const stoneScan = { value:null };
export function floorFinish(map) {stoneScan.value=map;}
