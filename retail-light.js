import * as T from 'three';
import plan from './atelier/walls55.js';

// Each storey gets a 512 px tile covering the same 64 m square as the collision map.
function contacts(){
 const c=document.createElement('canvas');c.width=2048;c.height=1024;
 const g=c.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
 for(let floor=0;floor<7;floor++){
   g.save();g.translate((floor%4)*512+256,Math.floor(floor/4)*512+256);g.scale(8,8);
   for(const [a,b,x,y] of plan.walls[(9-floor)%7]){
     if(x-a>17&&y-b>8)continue;
     for(const [blur,alpha] of [[12,.52],[3,.67]]){
       g.shadowColor='rgba(25,13,5,'+alpha+')';g.shadowBlur=blur;
       g.fillStyle='#715942';g.fillRect(a-120,b+3,x-a,y-b);
     }
   }
   g.restore();
 }
 const t=new T.CanvasTexture(c);t.flipY=false;return t;
}
export function galleryLight(){
 let texture;
 return mat=>{
   if(/diffuser|clerestory|glass/i.test(mat.name))return;
   texture??=contacts();
   const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'|arcade51';
   mat.onBeforeCompile=(sh,r)=>{
     original.call(mat,sh,r);
     sh.uniforms.mallAO={value:texture};
     sh.vertexShader='varying vec3 arcade;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
       arcade=(modelMatrix*vec4(transformed,1.)).xyz;`);
     sh.fragmentShader='varying vec3 arcade; uniform sampler2D mallAO;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
       {vec2 a=vec2(arcade.x+85.,3.-arcade.z);
       float storey=clamp(floor(arcade.y/5.6+2.045),0.,6.);
       float height=arcade.y-(storey-2.)*5.6;
       vec2 addr=(a/64.+.5+vec2(mod(storey,4.),floor(storey/4.)))/vec2(4.,2.);
       float occ=max(abs(a.x),abs(a.y))<31.95?texture2D(mallAO,addr).r:1.;
       float atrium=1.-smoothstep(4.,12.,abs(a.y));
       vec2 cell=vec2(mod(a.x+2.,4.)-2.,mod(abs(a.y)+2.25,4.)-2.);
       float pool=exp(-.57*dot(cell,cell));
       float wash=exp(-.56*pow(abs(abs(a.y)-11.),2.));
       vec3 cool=vec3(.89,.99,1.18)*(.46+.82*atrium);
       vec3 warm=vec3(1.,.77,.52)*(.12+.82*pool+.49*wash);
       float corridor=1.-smoothstep(9.,12.,abs(a.y));
       float windows=abs(fract((a.x+.36*a.y+.09*height)/3.8)-.5);
       float skylight=smoothstep(.028,.09,windows)*smoothstep(2.,6.,abs(a.y))*(1.-smoothstep(7.,14.,abs(a.y)));
       float shelf=1.-smoothstep(.0,.62,abs(mod(a.x+.72,11.)-.72));
       float track=exp(-1.6*pow(abs(abs(mod(a.x,11.)-5.5)-3.89),2.))*exp(-1.3*pow(abs(mod(abs(a.y)-12.62,1.56)-.78),2.));
       vec3 bounce=vec3(1.,.87,.68)*(.28*skylight+.29*track+.11*shelf)*mix(.8,1.27,storey/6.);
       outgoingLight*= (cool+warm+bounce)*mix(max(.16,occ*occ),1.,smoothstep(-.08,.46,height));
       if(height<.04 && height>-.04){
         vec3 eye=normalize(arcade-cameraPosition);
         vec2 reflected=a+vec2(eye.x,-eye.z)*(4.4/max(.1,-eye.y));
         vec2 ring=vec2(mod(abs(reflected.x)-2.3+1.5,3.)-1.5,mod(abs(reflected.y)-13.55+1.975,3.95)-1.975);
         float gloss=exp(-12.*pow(abs(length(ring)-1.29),2.));
         vec2 oval=vec2(reflected.x/.69,ring.y);
         gloss+=exp(-22.*pow(abs(length(oval)-1.46),2.));
         float downlight=exp(-32.*pow(abs(abs(reflected.y)-8.7),2.))*exp(-6.*pow(abs(mod(reflected.x,2.)-1.),2.));
         float strip=exp(-12.*pow(abs(abs(reflected.y)-5.12),2.));
         float edge=pow(1.-abs(eye.y),3.);
         float led=step(11.5,abs(reflected.y))*step(abs(reflected.y),23.)*step(abs(reflected.x),11.)*step(abs(storey-5.),.1);
         outgoingLight+=occ*vec3(1.,.82,.58)*(.05+edge*.24)*(strip+led*gloss+.82*downlight);
       }
       }
       #include <opaque_fragment>`);
   };
 };
}
