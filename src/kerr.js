import * as T from 'three';
import traceSource from './geodesics.frag';
import emissionSource from './emission.frag';
import compositeSource from './composite.frag';
import approachSource from './approach.frag';
import flightSource from './flyover.frag';
import skySource from './sky.frag';
import lookbackSky from './lookback-sky.frag';
import starPan from './star-pan.json';
import {releasePan,reversePan} from './drift.js';
import {isco,discFlux,Tg} from './physics.js';

const spin=.94,innerEdge=isco(spin),timeLapse=10800;
const vertexShader='void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
function rotation(angle,scale=1){
 const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
 return new Float32Array([c,s,-s,c]);
}
function pass(fragmentShader,values){
 const uniforms=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]));
 const material=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false});
 return {material,uniforms};
}
export function createDiscView(renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('该场景需要 WebGL 2 浮点渲染支持。');
 const flux=new T.DataTexture(discFlux(spin,innerEdge),1024,1,T.RedFormat,T.FloatType);
 flux.needsUpdate=true;
 const lens={lensBasis:null,lensOrigin:new T.Vector2()};
 const ray=pass(traceSource,{...lens,size:new T.Vector2(),a:spin,inc:0,inner:innerEdge,stepFactor:.065,transparentDisk:false});
 const gas=pass(emissionSource,{...lens,rays:null,rearRays:null,fluxTable:flux,inclination:0,a:spin,inner:innerEdge,simTime:0,temperatureScale:0,outerFalloff:0,finalWide:false,mode:0,});
 const finish=pass(compositeSource.replace('// FLIGHT_SHADER',flightSource+'\n'+approachSource),{lightMap:null,screen:new T.Vector2(),atlas:new T.Vector2(),centre:new T.Vector2(),referenceCentre:new T.Vector2(),reframe:null,viewToReference:new T.Matrix3(),portFocal:0,finalWide:false,exposure:1,opening:1,shotProgress:0,shotSeconds:0,cloudView:0,rayMap:null,seconds:0});
 const sky=pass(skySource.replace('// LOOKBACK_SKY',lookbackSky),{screen:new T.Vector2(),seconds:0,lookTime:-1,starPan:new T.Vector2(),starTravel:new T.Vector2()});
 const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
 const mesh=new T.Mesh(tri,ray.material);mesh.frustumCulled=false;
 const layer=new T.Scene(),camera=new T.Camera();layer.add(mesh);
 function paint(p,target){mesh.material=p.material;renderer.setRenderTarget(target);renderer.render(layer,camera);}
 let rays,light,key='';
 return ({mode,t,width,height,cfg,progress,shotSeconds,viewToReference,target})=>{
  const cameraProgress=mode==='part'?releasePan(progress):mode==='reveal'?reversePan(progress):mode==='release'?T.MathUtils.smoothstep(progress,.26,.93):progress;
  const [baseX,baseY,radius,tilt,roll,exposure]=cfg.bg;
  const [panX,panY]=cfg.pan||[0,0],growth=cfg.growth||0;
  if(baseX<-10){
   const u=sky.uniforms;u.lookTime.value=mode==='depart'?progress:-1;
   if(mode==='depart'){
    const n=Math.round(progress*(starPan.length-1)),m=Math.min(n+1,starPan.length-1),k=Math.max(0,n-1);
    u.starPan.value.set(starPan[n][0],-starPan[n][1]);
    u.starTravel.value.set((starPan[m][0]-starPan[k][0])/(m-k),(starPan[k][1]-starPan[m][1])/(m-k));
   }
   sky.uniforms.screen.value.set(width,height);sky.uniforms.seconds.value=t;paint(sky,target);return;
  }
  // One overscanned geodesic map per shot. Source coordinates are fixed in
  // Boyer-Lindquist space; shot zoom and camera translation sample this same map.
  const padX=Math.ceil(height*(.035+Math.abs(panX)*.26)),padY=Math.ceil(height*(.04+.26*Math.abs(panY))+width*.008);
  const w=width+2*padX,h=height+2*padY;
  if(!rays||rays.width!==w||rays.height!==h){
   rays?.dispose();light?.dispose();
   rays=new T.WebGLRenderTarget(w,h,{count:2,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});
   light=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:false});
   key='';
  }
  const refX=baseX+panX*.5,refY=baseY+panY*.5;
  if(key!==mode){
   const inclination=Math.acos(T.MathUtils.clamp(Math.max(Math.cos(87*Math.PI/180),tilt),0,1));
   const rgPerUnit=4.9/radius,cos=Math.cos(roll),sin=Math.sin(roll);
   for(const p of [ray,gas]){
    const basis=rotation(-roll,2*rgPerUnit/height);
    const handedness=cfg.flip?-1:1;
    basis[0]*=handedness;basis[2]*=handedness;
    p.uniforms.lensBasis.value=basis;
    p.uniforms.lensOrigin.value.set(1.2*spin-handedness*rgPerUnit*(cos*refX+sin*refY),-.20-rgPerUnit*(-sin*refX+cos*refY));
   }
   ray.uniforms.size.value.set(w,h);ray.uniforms.inc.value=inclination;gas.uniforms.inclination.value=inclination;
   paint(ray,rays);key=mode;
  }
  const u=gas.uniforms;
  u.rays.value=rays.textures[0];u.rearRays.value=rays.textures[1];
  u.outerFalloff.value=['release','part','reveal'].includes(mode)?1:0;
  u.finalWide.value=mode==='escape';
  u.simTime.value=t*timeLapse/Tg;
  paint(gas,light);
  const v=finish.uniforms;
  v.lightMap.value=light.texture;v.screen.value.set(width,height);v.atlas.value.set(w,h);
  v.referenceCentre.value.set(refX,refY);v.centre.value.set(baseX+panX*cameraProgress,baseY+panY*cameraProgress);
  v.portFocal.value=0;
  v.reframe.value=rotation(0,1/(1+growth*progress));
  v.exposure.value=exposure/1.24;
  v.opening.value=mode==="eclipse"?progress:1;
  v.cloudView.value=mode==="eclipse"?1:mode==="skim"?2:mode==="distant"?3:mode==="hull"?4:0;v.seconds.value=t;
  v.finalWide.value=mode==='escape';
  v.rayMap.value=rays.textures[0];
  v.shotProgress.value=progress;v.shotSeconds.value=shotSeconds;
  paint(finish,target);
 };
}
