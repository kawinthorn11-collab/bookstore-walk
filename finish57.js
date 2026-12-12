import * as T from 'three';
// Room-local UVs use metres. Repeated rooms share the same material, maps and geometry.
let sun;
export function fitRoom(g,kind,finish,scan,quality){
 g.updateMatrixWorld(true);
 const p=new T.Vector3(),n=new T.Vector3(),basis=new T.Matrix3();
 g.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,name=m.name;
  if(name==='Cove')return;
  if(name==='Sky'){
    m.side=T.DoubleSide;
    m.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 dome58;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n dome58=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader='varying vec3 dome58;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 skyDir=normalize(dome58-cameraPosition);
        float da=max(0.,dot(skyDir,normalize(vec3(.41,1.,.35))));
        float cloud=sin(dome58.x*.49+cos(dome58.z*.83))+sin(.56*dome58.z+sin(dome58.x*.97));
        outgoingLight=mix(vec3(.62,1.06,1.24),vec3(1.74,2.08,2.05),.5+.24*cloud)+vec3(4.,2.95,1.9)*pow(da,22.);
        #include <opaque_fragment>`)
    };return
  }
  if(kind==='arcade'&&!sun){
    sun=new T.TextureLoader().load('./conservatory/morning.png');sun.wrapS=T.RepeatWrapping;sun.anisotropy=4;
  }
  if(/Bronze|Iron|Bright|Verdigris/.test(name))m.envMapIntensity=1.55;
  if(/Fern|Leaf|Lime/.test(name)){m.side=T.DoubleSide;m.roughness=.64}
  if(/Velvet|Cloud|Pearl/.test(name))m.roughness=.86;
  const stone=name==='Floor',timber=name==='Oak';
  if(stone||timber){
    const geometry=o.geometry,attr=geometry.attributes,uv=new Float32Array(attr.position.count*2);
    basis.getNormalMatrix(o.matrixWorld);
    for(let j=0;j<attr.position.count;j++){
      p.fromBufferAttribute(attr.position,j).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(attr.normal,j).applyMatrix3(basis);
      const x=Math.abs(n.x),z=Math.abs(n.z),up=Math.abs(n.y)>Math.max(x,z);
      uv[2*j]=(up||x<z?p.x:p.z)/(stone?3.9:1.6);
      uv[2*j+1]=(up?p.z:p.y)/(stone?3.9:2.45)
    }
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    const mode=quality(),asset=stone?'marble_01':kind==='arcade'?'american_walnut_veneer':'oak_veneer_01';
    if(mode!=='veryLow'){
      const maps=[scan(asset+(mode==='ultra'&&asset!=='oak_veneer_01'?'_4k':''),'Diffuse')];
      if(['high','veryHigh','ultra'].includes(mode))maps.push(scan(asset,'nor_gl'),scan(asset,'Rough'));
      Promise.all(maps).then(([color,normal,rough])=>{
        m.color.setHex(stone?0xfbf8ed:0xf5dcc3);m.map=color;
        if(normal){m.normalMap=normal;m.normalScale.setScalar(stone?.23:.42);m.roughnessMap=rough;m.roughness=stone?.46:.73}
        m.needsUpdate=true
      }).catch(e=>console.warn('Surface scan',e));
    }
  }
  finish(m,stone?'terrazzo':timber?'wood':/Iron|Verdigris|Frost|Terra/.test(name)?'plaster':/Velvet|Cloud/.test(name)?'cloth':undefined);
  // Soft skylight shadows, warm wall washes and contact gradients for the 100 m modules.
  const base=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-58-'+kind+'-'+name;
  m.onBeforeCompile=(sh,r)=>{
    base.call(m,sh,r);
    if(!sh.fragmentShader.includes('varying vec3 vSurfaceWorld'))return;
    if(kind==='arcade'&&stone){sh.uniforms.window58={value:sun};sh.fragmentShader='uniform sampler2D window58;\n'+sh.fragmentShader}
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 q=vec3(vSurfaceWorld.x-560.,vSurfaceWorld.y,3.-vSurfaceWorld.z);
      float dx=mod(q.x,10.)-5.;
      float side=abs(q.z);
      float h=max(0.,q.y);
      vec3 warm=vec3(1.,.805,.58);
      vec3 gain=vec3(.61,.58,.56);
      if(q.z<9.){
        float daylight=1.-smoothstep(3.,8.8,side);
        gain=vec3(.49,.62,.68)+vec3(.26,.34,.37)*daylight;
        ${kind==='arcade'&&stone?`
          float sunDisk=texture2D(window58,vec2(q.x/20.,q.z/18.+.5)).r;
          vec2 joint=abs(fract(vec2(q.x,q.z)/1.25+.5)-.5);
          float seam=1.-smoothstep(.0006,.0017+fwidth(q.x+q.z)*.32,min(joint.x,joint.y));
          gain+=sunDisk*vec3(1.52,1.23,.82)*smoothstep(-8.5,-4.9,q.z);
          gain*=1.-.34*seam;
        `:`
          gain+=vec3(.68,.53,.35)*smoothstep(1.,7.,h);
        `}
        ${/Iron|Verdigris|Frost|Bronze/.test(name)?`
          vec2 a58=vec2(q.x+q.z,h)*1.2;
          float patina=sin(a58.x*4.24+sin(6.45*a58.y))*sin(4.8*a58.y+sin(3.7*a58.x))+sin(a58.x*17.8+cos(a58.y*21.4))*.41;
          gain*=1.+.19*patina;
        `:''}
        ${/Leaf|Fern|Lime/.test(name)?`
          gain*=.71+.49*sin(q.x*5.+q.z*7.+h*8.)+.19*h;
        `:''}
        vec2 fixture=vec2(mod(q.x,2.5)-1.25,side-6.28);
        gain+=warm*(.96*exp(-.68*dot(fixture,fixture))+.21*exp(-1.3*abs(side-8.4)));
        float s=mod(q.x,20.)-10.;
        vec2 r=vec2(s+1.8,side-4.38);
        vec2 seat=max(abs(vec2(s-.3,r.y))-vec2(1.5,.45),vec2(0.));
        float contact=max(exp(-1.55*dot(r,r)),exp(-2.25*dot(seat,seat)));
        gain*=1.-.68*contact*(1.-smoothstep(.02,.33,h));
        gain+=warm*exp(-.55*dx*dx-.15*pow(abs(h-3.),2.))*smoothstep(7.,8.8,side);
        gain+=warm*.95*exp(-1.65*pow(abs(abs(dx)-4.95),2.)-.5*(h-2.)*(h-2.))*smoothstep(7.,8.8,side);
        gain*=1.-.4*exp(-3.2*abs(side-8.9)-3.*h);
      }else{
        float depth=q.z-9.;
        float wall=abs(dx);
        float lamp=mod(depth,3.)-1.5;
        gain+=vec3(.41,.46,.51)*exp(-.28*depth);
        gain+=warm*(.6*exp(-.7*lamp*lamp)*smoothstep(1.,4.8,wall)+.48*exp(-1.2*abs(h-4.4)));
        gain*=1.-.6*exp(-2.*max(4.85-wall,0.)-2.*h);
        ${kind==='suite'?`
        vec2 bed=max(abs(vec2(dx+2.9,depth-7.))-vec2(1.61,2.),vec2(0.));
        float lightD=length(vec3(dx+4.,abs(depth-7.)-2.56,h-1.36));
        gain+=warm*2.6/(1.+1.85*lightD*lightD)+vec3(.52,.56,.65)*smoothstep(8.,13.,depth);
        gain*=1.-.77*exp(-2.1*length(bed)-3.3*h);
        vec2 sofa=max(abs(vec2(dx-2.8,depth-10.9))-vec2(1.58,.68),vec2(0.));
        gain*=1.-.69*exp(-2.4*length(sofa)-3.3*h);
        gain*=.76+.36*exp(-.35*lamp*lamp);
        float curtain=mod(dx+.32*h+.72,1.45)-.725;
        gain+=vec3(1.34,1.52,1.67)*exp(-.29*abs(12.8-depth))*(.28+.72*smoothstep(.018,.129,abs(curtain)));
        `:''}
        ${kind==='shop'?`
        float arrange58=mod(floor(mod(q.x,100.)/10.),3.);
        vec2 bench=max(abs(vec2(wall-1.68,depth-4.75-sign(dx)*arrange58*1.27))-vec2(.39,.966),vec2(0.));
        gain*=1.-.74*exp(-3.5*length(bench)-4.*h);
        gain+=warm*.62*exp(-.27*pow(abs(depth-10.7),2.)-.4*pow(abs(wall-1.36),2.));
        float band=mod(h-.4,.68);
        gain+=warm*.66*exp(-4.*(.68-band))*smoothstep(3.,4.1,wall);
        gain*=1.-.64*exp(-3.*h-2.*max(0.,3.96-wall));`:''}
        ${kind==='play'?`
        gain*=1.-.55*exp(-3.*h)*max(smoothstep(2.3,3.6,wall),1.-smoothstep(1.6,2.6,length(vec2(dx,depth-7.))));`:''}
      }
      outgoingLight*=gain;
      #include <opaque_fragment>`);
  }
 })
}
