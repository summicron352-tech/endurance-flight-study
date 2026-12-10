import * as T from 'three';
import lookbackFlare from './lookback-flare.frag';
// Gate halation on the exposed, occluded image, so light leaks across an edge
// only if a hot patch of disc or a working engine is actually in the frame.
export function createOptics(renderer){
 const camera=new T.Camera(),scene=new T.Scene();
 const vertices=new T.BufferGeometry();vertices.setAttribute('position',new T.Float32BufferAttribute(Array(9).fill(0),3));
 const vertexShader='out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}';
 const uniforms={image:{value:null},glow:{value:null},gain:{value:1},seed:{value:0},motion:{value:new T.Vector3()},overscan:{value:1},lookTime:{value:-1},macroLens:{value:0}};
 function pass(body){return new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader,fragmentShader:
  'precision highp float;in vec2 uv;out vec4 frag;uniform sampler2D image,glow;uniform float gain,seed,overscan,lookTime,macroLens;uniform vec3 motion;\n'+body,uniforms,depthTest:false,depthWrite:false});}
 const linearToDisplay='vec3 display(vec3 x){return mix(12.92*x,1.055*pow(max(x,0.),vec3(1./2.4))-.055,step(.0031308,x));}';
 const bright=pass(linearToDisplay+`void main(){vec3 c=display(texture(image,uv).rgb);float y=dot(c,vec3(.213,.715,.072));
 frag=vec4(c*pow(smoothstep(.49,.95,y),1.5),1.);}`);
 const final=pass(linearToDisplay+lookbackFlare+`void main(){
  // Reframe the complete optical image around its centre, including lens bloom.
  vec2 extent=vec2(768.,432.),offset=(uv-.5)*extent-motion.xy*vec2(1.,-1.);
  float ca=cos(motion.z),sa=sin(motion.z);
  vec2 filmUV=.5+mat2(ca,sa,-sa,ca)*offset/(extent*overscan);
  vec3 c=display(texture(image,filmUV).rgb),b=vec3(0);
  if(macroLens>.5){
   vec2 aperture=vec2(1.05,.96)/extent;vec3 film=texture(image,filmUV).rgb*.32;
   film+=(texture(image,filmUV+vec2(aperture.x,0.)).rgb+texture(image,filmUV-vec2(aperture.x,0.)).rgb+
          texture(image,filmUV+vec2(0.,aperture.y)).rgb+texture(image,filmUV-vec2(0.,aperture.y)).rgb)*.17;
   c=display(film);
  }
  for(int i=0;i<6;i++){
   float l=float(i+2);vec2 offset=exp2(l)/vec2(textureSize(glow,0))*.49;
   b+=(textureLod(glow,filmUV+vec2(offset.x,offset.y),l).rgb+textureLod(glow,filmUV+vec2(-offset.x,offset.y),l).rgb+
        textureLod(glow,filmUV+vec2(offset.x,-offset.y),l).rgb+textureLod(glow,filmUV-offset,l).rgb)*.25;
  }
  vec3 scatter=b*gain*vec3(.250,.156,.136);
  // A separate horizontal lens scatter stays local to strong backlights.
  vec3 ribbon=vec3(0);for(int j=1;j<=4;j++){
   vec2 dx=vec2(float(j)*.014,0.);ribbon+=(textureLod(glow,filmUV+dx,3.).rgb+textureLod(glow,filmUV-dx,3.).rgb)*.125;
  }
  scatter+=ribbon*vec3(.21,.11,.07)*gain;
  // Broad veiling flare and a short rose halation around a burnt-out light.
  vec3 local=textureLod(glow,filmUV,3.).rgb, veil=textureLod(glow,filmUV,6.).rgb;
  scatter+=gain*(vec3(.33,.16,.16)*local+vec3(.17,.15,.173)*veil);
  if(lookTime>=0.){
   float darkField=(1.-smoothstep(.09,.22,max(c.r,max(c.g,c.b))))*smoothstep(.04,.48,lookTime);
   scatter*=mix(vec3(1.),vec3(.32,.77,1.),darkField);
  }
  c=1.-(1.-c)*exp(-scatter);
  c=mix(c,c*vec3(1.060,.969,.967),smoothstep(.06,.32,max(c.r,c.b))*(1.-smoothstep(.60,.99,min(c.r,c.g))));
  float y=dot(c,vec3(.213,.715,.072));
  c+=vec3(.002,.019,.031)*smoothstep(.01,.19,y)*(1.-smoothstep(.12,.59,y));
  if(lookTime>=0.)c+=lookbackFlare(uv,lookTime)*(1.-c);
  float grain=fract(sin(dot(gl_FragCoord.xy+mod(seed,89.),vec2(12.9898,78.233)))*43758.5)-.5;
  frag=vec4(clamp(c+grain*.011*smoothstep(.005,.10,y),0.,1.),1.);
 }`);
 const screen=new T.Mesh(vertices,bright);screen.frustumCulled=false;scene.add(screen);
 let image,glow;
 function target(width,height){
  if(!image||image.width!==width||image.height!==height){
   image?.dispose();glow?.dispose();
   image=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:2,depthBuffer:true});
   glow=new T.WebGLRenderTarget(Math.max(1,width>>2),Math.max(1,height>>2),{minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:false});
  }
  return image;
 }
 function finish(t,gain,motion,overscan,lookTime=-1,macroLens=false){
  uniforms.lookTime.value=lookTime;uniforms.macroLens.value=Number(macroLens);
  uniforms.motion.value.fromArray(motion||[0,0,0]);
  uniforms.overscan.value=overscan??(motion?1.026:1.);
  renderer.setRenderTarget(glow);
  uniforms.image.value=image.texture;uniforms.gain.value=gain;uniforms.seed.value=Math.floor(t*24000/1001+.00001);
  screen.material=bright;renderer.setRenderTarget(glow);renderer.render(scene,camera);
  uniforms.glow.value=glow.texture;screen.material=final;renderer.setRenderTarget(null);renderer.render(scene,camera);
 }
 return {target,finish};
}
