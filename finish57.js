import * as T from 'three';
// Room-local UVs use metres. Repeated rooms share the same material, maps and geometry.
export function fitRoom(g,kind,finish,scan,quality){
 g.updateMatrixWorld(true);
 const p=new T.Vector3(),n=new T.Vector3(),basis=new T.Matrix3();
 g.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,name=m.name;
  if(/Sky|Cove/.test(name))return;
  if(/Fern|Leaf/.test(name)){m.side=T.DoubleSide;m.roughness=.64}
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
  finish(m,stone?'terrazzo':timber?'wood':/Velvet|Cloud/.test(name)?'cloth':undefined);
  // Soft skylight shadows, warm wall washes and contact gradients for the 100 m modules.
  const base=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-57-'+kind;
  m.onBeforeCompile=(sh,r)=>{
    base.call(m,sh,r);
    if(!sh.fragmentShader.includes('varying vec3 vSurfaceWorld'))return;
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 q=vec3(vSurfaceWorld.x-560.,vSurfaceWorld.y,3.-vSurfaceWorld.z);
      float dx=mod(q.x,10.)-5.;
      float side=abs(q.z);
      float h=max(0.,q.y);
      vec3 warm=vec3(1.,.805,.58);
      vec3 gain=vec3(.61,.58,.56);
      if(q.z<9.){
        float daylight=1.-smoothstep(3.,6.8,abs(q.z+.9));
        float shadow=1.-smoothstep(.075,.36,abs(mod(q.x+.3*h+.76,4.)-2.));
        float grid=1.-smoothstep(.025,.21,abs(mod(q.z-.13*h+.24,1.6)-.8));
        gain+=daylight*vec3(.76,.84,.99)*(1.-.48*max(shadow,grid));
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
        `:''}
        ${kind==='shop'?`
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
