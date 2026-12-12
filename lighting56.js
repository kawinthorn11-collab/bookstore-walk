import * as T from 'three';
import units from './atelier/avenue55.js';

// Share one reflection and a data texture between all receivers. No depth readback.
const light = {
  uBounceMap:{value:null}, uBaked:{value:0},
  uFloorMirror:{value:null}, uReflectVP:{value:new T.Matrix4()},
  uGroundY:{value:0}, uPolish:{value:0}
};
const layout = Array(40).fill(-1);
for (const u of units) layout[u.bay+(u.side<0?20:0)] = u.style;

export function floorLight(shader,wood){
  Object.assign(shader.uniforms,light);
  shader.fragmentShader = `
    uniform sampler2D uBounceMap, uFloorMirror;
    uniform float uBaked, uGroundY, uPolish;
    uniform mat4 uReflectVP;
    float surfaceFootprint;
    vec3 floorTile(vec2 uv, vec2 size, vec2 start){
      float mip=clamp(log2(max(surfaceFootprint*14.,1.)),0.,3.);
      float pad=ceil(exp2(mip));
      vec2 coord = start + clamp(uv*size,vec2(pad),size-pad);
      return textureLod(uBounceMap,coord/vec2(1536.,1088.),mip).rgb;
    }
    vec3 lightAt(vec2 p){
      bool west=p.x>=-62.&&p.x<=-36.&&p.y>=21.&&p.y<=61.;
      bool east=p.x>=60.&&p.x<=96.&&p.y>=0.&&p.y<=40.;
      vec3 ray;
      if(west||east){
        vec2 uv=west?(p-vec2(-62.,21.))/vec2(26.,40.):(p-vec2(60.,0.))/vec2(36.,40.);
        ray=floorTile(uv,vec2(512.),vec2(west?512.:1024.,256.));
      }else if(p.x>=60.&&p.x<560.&&p.y>=-30.&&p.y<=24.){
        float b=(p.x-60.)/25.;
        float y=p.y+3.;
        if(abs(y)<=6.){
          ray=floorTile(vec2(fract(b),y/12.+.5),vec2(512.),vec2(0.,256.));
        }else{
          const int styles[40]=int[40](${layout.join(',')});
          int k=styles[int(b)+(y<0.?20:0)];
          if(k<0)return vec3(1.);
          vec2 uv=vec2(y<0.?1.-fract(b):fract(b),(abs(y)-6.)/21.);
          ray=floorTile(uv,vec2(256.),vec2(float(k)*256.,0.));
          vec2 spot=vec2(mod(uv.x*25.-.3,2.8)-1.4,mod(uv.y*21.,4.2)-2.1);
          float pool=exp(-.66*dot(spot,spot));
          return (.14+.86*ray.r*ray.r)*(vec3(.34,.345,.37)+vec3(.43,.38,.31)*ray.b+
              vec3(.93,1.05,1.2)*ray.g+vec3(.59,.46,.29)*pool*ray.b);
        }
      }else if(p.x>=-36.&&p.x<60.&&p.y<=0.&&p.y>=-20.&&(p.y>=-6.||abs(p.x-10.)<20.)){
        ray=floorTile((p-vec2(-36.,-20.))/vec2(96.,20.),vec2(1536.,320.),vec2(0.,768.));
      }else return vec3(1.);
      return (.15+.85*ray.r*ray.r)*(vec3(.28,.27,.26)+vec3(.39,.43,.52)*ray.b
           +vec3(1.47,1.29,1.06)*ray.g);
    }
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    surfaceFootprint=length(fwidth(vSurfaceWorld.xz));
    if(surfaceAxis.y>max(surfaceAxis.x,surfaceAxis.z)*8.){
      if(uBaked>.5&&abs(vSurfaceWorld.y)<.024){
        outgoingLight*=lightAt(vec2(vSurfaceWorld.x,-vSurfaceWorld.z));
      }
      if(uPolish>0.&&abs(vSurfaceWorld.y-uGroundY)<.032){
        vec4 mirrorPos=uReflectVP*vec4(vSurfaceWorld.x,uGroundY,vSurfaceWorld.z,1.);
        vec2 uv=.5+.5*mirrorPos.xy/max(.001,mirrorPos.w);
        float border=max(abs(uv.x-.5),abs(uv.y-.5));
        if(mirrorPos.w>0.&&border<.5){
          vec3 viewRay=cameraPosition-vSurfaceWorld;
          float grazing=pow(1.-abs(normalize(viewRay).y),3.);
          float blur=clamp(roughnessFactor*.95+finish.b*.21,.08,.75);
          float m=clamp(log2(float(textureSize(uFloorMirror,0).x)/480.)+blur*4.3+grazing*.65,.35,3.9);
          vec3 reflectedFloor=textureLod(uFloorMirror,uv+finish.rg*.0022,m).rgb;
          float weight=(.12+.36*grazing)*(1.-blur*.73)*${wood?'.61':'1.'};
          weight*=uPolish*(1.-smoothstep(.452,.5,border))*(1.-smoothstep(16.,37.,length(viewRay)));
          outgoingLight=mix(outgoingLight,min(reflectedFloor,vec3(5.)),weight);
        }
      }
    }
    #include <opaque_fragment>`);
}

export function createFloorLighting(renderer,scene,camera,mobile){
  const mirror=new T.PerspectiveCamera(), flip=new T.Matrix4().makeScale(-1,1,1);
  const transform=new T.Matrix4(), plane=new T.Plane(), clip=new T.Vector4(), corner=new T.Vector4();
  const lastPosition=new T.Vector3(), lastOrientation=new T.Quaternion();
  let target, previous=0, failed=false;
  new T.TextureLoader().load('./atelier/irradiance56.png',map=>{
    map.flipY=false;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;
    light.uBounceMap.value=map;
    light.uBaked.value=1;
  },undefined,()=>console.warn('Using ambient floor light'));
  return function updateFloor(mode,height,hidden){
    const w=(mobile?{high:240,veryHigh:300,ultra:360}:{medium:320,high:432,veryHigh:544,ultra:704})[mode];
    camera.updateMatrixWorld();
    if(!w||failed||camera.position.y-height<.25||-camera.matrixWorld.elements[9]>.62){
      light.uPolish.value=0;
      if(!w&&target){target.dispose();target=null;light.uFloorMirror.value=null}
      return;
    }
    const now=performance.now(), h=Math.max(100,Math.round(w/camera.aspect));
    if(target&&target.width===w&&target.height===h&&light.uPolish.value&&height===light.uGroundY.value){
      const moved=lastPosition.distanceToSquared(camera.position), turn=lastOrientation.angleTo(camera.quaternion);
      if(moved<.000001&&turn<.0001&&now-previous<350)return;
      if(moved<.16&&turn<.09&&now-previous<(mobile?84:mode==='medium'?60:30))return;
    }
    if(!target) target=new T.WebGLRenderTarget(w,h,{
      type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    });
    target.setSize(w,h);
    // Reflect the eye and the basis, preserving handedness. Clip geometry below this floor.
    transform.makeScale(1,-1,1).setPosition(0,2*height,0).multiply(camera.matrixWorld).multiply(flip);
    transform.decompose(mirror.position,mirror.quaternion,mirror.scale);
    mirror.layers.mask=camera.layers.mask;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    plane.normal.set(0,1,0);plane.constant=-height-.042;
    plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(camera.projectionMatrixInverse);
    if(clip.dot(corner)<.05){light.uPolish.value=0;return}
    clip.multiplyScalar(2/clip.dot(corner));
    const e=mirror.projectionMatrix.elements;
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const restore=renderer.getRenderTarget(), shadow=renderer.shadowMap.autoUpdate;
    const visible=hidden.filter(o=>o?.visible);
    light.uFloorMirror.value=null;light.uPolish.value=0;
    try{
      for(const obj of visible)obj.visible=false;
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(scene,mirror);
      light.uReflectVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      light.uGroundY.value=height;
      light.uFloorMirror.value=target.texture;
      light.uPolish.value=1.-T.MathUtils.smoothstep(-camera.matrixWorld.elements[9],.36,.62);
      lastPosition.copy(camera.position);lastOrientation.copy(camera.quaternion);
      previous=now;
    }catch(error){
      failed=true;
      console.warn('Reflection disabled',error);
    }finally{
      renderer.setRenderTarget(restore);
      renderer.shadowMap.autoUpdate=shadow;
      for(const obj of visible)obj.visible=true;
    }
  };
}

// Scatter only the bright HDR portion of fixtures before AgX. Reuse the
// existing output buffer instead of allocating a bloom pyramid on mobile.
export function softenHighlights(material){
  material.fragmentShader=material.fragmentShader.replace('// tone mapping',`
    vec2 radius=vUv/gl_FragCoord.xy;
    vec3 spread=vec3(0.);
    for(int i=0;i<8;i++){
      float angle=float(i)*.785398;
      vec2 dir=vec2(cos(angle),sin(angle))*radius;
      vec3 closeTap=texture2D(tDiffuse,vUv+dir*1.6).rgb;
      vec3 wideTap=texture2D(tDiffuse,vUv+dir*4.2).rgb;
      spread+=max(min(closeTap,vec3(4.))-1.12,0.)+.54*max(min(wideTap,vec3(4.))-1.12,0.);
    }
    gl_FragColor.rgb+=spread*.012;
    gl_FragColor.rgb*=mix(vec3(.91,.93,.97),vec3(1.035,1.022,1.),smoothstep(.045,.67,gl_FragColor.g));
    // tone mapping`);
}
