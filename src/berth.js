import * as T from 'three';
import {assembly,identity,cube,armor,cylinder,torus,grey,dark,coal,ivory,brass} from './ship.js';

// Release collar at the aft pressure bulkhead. The two recessed work lights
// flank the rotary latch and stay with the fitting when the vehicle separates.
export function makeBerth(){
 const {part,beam,finish}=assembly();
 const put=(geometry,material,x,y,z,w,h,d,...rotation)=>
   part(identity,geometry,material,x,y,z,w,h,d,...rotation);
 const luminous=new T.MeshStandardMaterial({color:0x869f9d,emissive:0xc3f2ff,emissiveIntensity:2});
 put(armor,grey,0,-.04,.02,1.99,.56,1.10);
 put(cylinder,coal,0,.26,0,.79,.12,.79);
 put(torus,ivory,0,.35,0,.82,.82,.82,-Math.PI/2);
 put(cylinder,dark,0,.34,0,.57,.06,.57);
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  put(cylinder,brass,.37*Math.cos(a),.392,.37*Math.sin(a),.041,.03,.041);
 }
 for(const side of [-1,1]){
  put(armor,coal,side*.71,.25,0,.41,.16,.64);
  put(armor,grey,side*.71,.323,0,.32,.052,.54);
  put(armor,luminous,side*.71,.357,0,.235,.024,.418);
  for(const z of [-.12,0,.12])put(cube,grey,side*.71,.377,z,.25,.012,.014);
  beam(identity,[side*.82,-.18,.18],[side*.90,-.25,1.14],.14,grey);
 }
 const object=finish();
 object.position.set(0,.72,-2.61);
 return {object,luminous};
}

// Small running lights resolve as diffraction spots only in the distant rear view.
export function makeRunningLights(){
 const group=new T.Group();
 for(const face of [-1,1])for(const i of [1,4,7,10]){
  const a=i*Math.PI/6;
  const lamp=makeDistantLamp(0xc0e7ff,.14,2.45);
  lamp.position.set(6.38*Math.cos(a),6.38*Math.sin(a),face*.50);
  group.add(lamp);
 }
 return group;
}

export function makeDistantLamp(tint,radius,spread){
 const lens=new T.Mesh(new T.SphereGeometry(radius,10,8),
  new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(2)}));
 const material=new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color(tint)},spread:{value:spread}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 ray;uniform float spread;void main(){ray=position.xy*2.;
   vec4 eye=modelViewMatrix*vec4(0,0,0,1);
   eye.xy+=position.xy*spread;gl_Position=projectionMatrix*eye;}`,
  fragmentShader:`varying vec2 ray;uniform vec3 tint;void main(){float r=dot(ray,ray);
   float a=1.8*exp(-r*45.)+.52*exp(-r*8.);
   gl_FragColor=vec4(tint,a*(1.-smoothstep(.52,1.,r)));}`
 });
 lens.add(new T.Mesh(new T.PlaneGeometry(),material));
 return lens;
}
