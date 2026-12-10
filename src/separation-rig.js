import * as T from 'three';
import {assembly,identity,armor,cube,cylinder,torus,ivory,grey,dark,coal,brass} from './ship.js';

export function cargoCase(shade=false){
 const {part,finish}=assembly();
 const put=(g,m,x,y,z,w,h,d,...r)=>part(identity,g,m,x,y,z,w,h,d,...r);
 const skin=shade?grey:ivory;
 put(armor,skin,0,0,0,2.48,1.62,1.42);
 for(const side of [-1,1]){
  // Broad removable covers separated by narrow rebates, with the latch recessed in a plate.
  for(const [x,w] of [[-.72,.81],[.28,1.13],[.965,.20]]){
   put(cube,coal,x,0,side*.704,w,1.34,.04);
   put(armor,skin,x,0,side*.73,w-.024,1.31,.045);
  }
  put(armor,dark,-.65,-.16,side*.76,.23,.31,.035);
  put(cube,coal,-.65,-.13,side*.782,.14,.075,.018);
  for(let i=0;i<7;i++)put(cube,shade?dark:ivory,side*1.236,-.23+i*.095,0,.05,.035,1.02);
 }
 for(const x of [-1.08,1.06])put(armor,skin,x,.03,0,.12,1.57,1.44);
 return finish();
}

export function bayHinge(){
 const {part,beam,finish}=assembly();
 beam(identity,[-1.55,.44,0],[-.12,0,0],.47,grey);
 beam(identity,[.08,0,0],[1.5,-.30,.04],.42,grey);
 part(identity,cylinder,dark,0,0,0,.77,.62,.77,Math.PI/2);
 part(identity,torus,grey,0,0,.32,.73,.73,.6);
 part(identity,cylinder,coal,0,0,.33,.46,.035,.46,Math.PI/2);
 return finish();
}

// Permanent fork on the far side of the launch slot. All coordinates are in the dock frame.
// The two cylinders are staggered in depth; their circular end caps separate as the craft clears.
export function rangerFork(){
 const {part,beam,finish}=assembly();
 const rod=(a,b,w,m)=>beam(identity,a,b,w,m);
 function ram(a,b,width){
  const at=t=>a.map((v,k)=>v+(b[k]-v)*t);
  rod(a,b,width,grey);
  rod(at(.19),at(.77),width*1.13,grey);
  rod(at(.70),at(.73),width*1.155,dark);
  rod(at(.78),at(.87),width*1.06,coal);
  rod(at(.88),b,width*.85,dark);
  rod(at(.925),at(.949),width*.88,grey);
 }
 const base=[-2.6,-6.5,2.7],heel=[-.66,-5.88,-.30];
 rod([-3.8,-2.6,11.8],base,.75,dark);
 rod([1.2,-4.8,9.4],[.31,-5.02,1.22],.63,grey);
 rod(base,heel,.78,dark);rod(heel,[.31,-5.02,1.22],.56,coal);
 ram(heel,[-1.64,-4.68,-2.47],1.0);
 ram([.31,-5.02,1.22],[.42,-5.18,-3.13],.66);
 const jaw=cargoCase(true);jaw.position.set(-3.38,-5.95,3.14);jaw.scale.set(1.33,.88,1.18);jaw.rotation.y=-.35;
 const fork=finish();fork.add(jaw);return fork;
}
// The shoes withdraw from the two aft sockets and fold above the retreat corridor.
export function releaseShoes(){
 const unit=new T.Group(),actuators=[];
 const axis=new T.Vector3(0,1,0);
 for(const side of [-1,1]){
  const {part,beam,finish}=assembly(),x=side*.79;
  const knuckle=new T.Vector3(side*1.68,-.49,-3.87);
  part(identity,cylinder,grey,x,-.30,-3.514,.115,.22,.115,Math.PI/2);
  beam(identity,[x,-.30,-3.62],[side*1.29,-.40,-3.78],.17,dark);
  beam(identity,[side*1.29,-.40,-3.78],knuckle.toArray(),.27,grey);
  const shoe=finish(),body=new T.Mesh(cylinder,dark),piston=new T.Mesh(cylinder,grey);
  const pivot=new T.Vector3(side*3.4,.24,-4.26);
  unit.add(shoe,body,piston);actuators.push({side,knuckle,pivot,shoe,body,piston});
 }
 function stroke(back,open){
  for(const {side,knuckle,pivot,shoe,body,piston} of actuators){
   shoe.position.set(side*1.05*open,.62*open,-.37*back);
   const end=knuckle.clone().add(shoe.position),dir=end.clone().sub(pivot);
   const q=new T.Quaternion().setFromUnitVectors(axis,dir.clone().normalize());
   const sleeve=Math.min(.78,dir.length()*.65);
   const join=pivot.clone().addScaledVector(dir.clone().normalize(),sleeve);
   for(const [rod,a,b,dia] of [[body,pivot,join,.27],[piston,join,end,.165]]){
    rod.quaternion.copy(q);rod.position.copy(a).lerp(b,.5);rod.scale.set(dia,a.distanceTo(b),dia);
   }
  }
 }
 stroke(0,0);return {unit,stroke};
}
