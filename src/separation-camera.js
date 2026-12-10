import * as T from 'three';
import tracks from './separation-camera.json';
import rangerTurn from './ranger-turn.json';
import {departure,exteriorPass,trackAt} from './drift.js';

export {tracks as separationViews};
// Camera poses are expressed in the rigid wheel's coordinate system.
function observer(mode,p){
 const keys=tracks[mode].keys;
 const i=Math.max(1,keys.findIndex(k=>k[0]>=Math.min(1,p)));
 const a=keys[i-1],b=keys[i],t=T.MathUtils.smootherstep(p,a[0],b[0]);
 const eye=new T.Vector3().fromArray(a,1).lerp(new T.Vector3().fromArray(b,1),t);
 const rotation=new T.Quaternion().fromArray(a,4).slerp(new T.Quaternion().fromArray(b,4),t);
 return new T.Matrix4().compose(eye,rotation,new T.Vector3(1,1,1)).invert();
}
// Dolly inside the wheel opening, then pan with the departing craft. The
// camera is independent of the vehicle and keeps its original roll.
function followThroughGap(mode,p,view,subject,ship,place,focal){
 const lander=mode==='release';
 const follow=T.MathUtils.smootherstep(p,lander?.11:.06,lander?.32:.34);
 if(follow===0)return;
 const camera=view.clone().invert();
 const eye=new T.Vector3().setFromMatrixPosition(camera);
 const rotation=new T.Quaternion().setFromRotationMatrix(camera);
 if(lander){
  // Move along the inner lip, leaving its near edge in the lower left.
  const inward=T.MathUtils.smootherstep(p,.10,.45);
  const ahead=T.MathUtils.smootherstep(p,.23,.64);
  eye.add(new T.Vector3(2.25*inward,2.80*inward,.29*ahead));
 }else{
  eye.addScaledVector(new T.Vector3(-1.58,.60,.70),follow);
 }
 const late=T.MathUtils.smoothstep(p,.50,1);
 const x=lander?.50+.035*late:.40+.025*late;
 const y=lander?.52+.11*late:.61+.17*late;
 const imageRay=new T.Vector3((x-.5)*(16/9),.5-y,-focal).normalize();
 const subjectRay=subject.position.clone().sub(eye).applyQuaternion(rotation.clone().invert()).normalize();
 const pan=new T.Quaternion().setFromUnitVectors(imageRay,subjectRay);
 rotation.multiply(new T.Quaternion().slerp(pan,follow));
 place(ship,camera.compose(eye,rotation,new T.Vector3(1,1,1)).invert());
}
// The fitted angles and lens depths follow the bow cap, outer chines and aft
// sill. Apply them after camera tracking to preserve the station framing.
function turnAfterRelease(frame,subject,ship,place){
 const blend=T.MathUtils.smootherstep(frame,0,5);
 if(blend===0)return;
 const [depth,...xyzw]=trackAt(rangerTurn,frame);
 const position=new T.Vector3(),attitude=new T.Quaternion(),scale=new T.Vector3();
 subject.matrixWorld.decompose(position,attitude,scale);
 const distance=T.MathUtils.lerp(-position.z,depth,blend);
 position.multiplyScalar(distance/-position.z);
 attitude.slerp(new T.Quaternion().fromArray(xyzw).normalize(),blend);
 const pose=new T.Matrix4().compose(position,attitude,scale);
 place(subject,ship.matrixWorld.clone().invert().multiply(pose));
}
export function frameSeparation(mode,p,cfg,ship,nodes,anchors,poseMatrix,place,sample){
 const view=observer(mode,p);place(ship,view);
 if(mode==='reveal'){
  const distantPose=poseMatrix(trackAt(exteriorPass,p*103),0).clone();
  place(nodes.cabin,view.clone().invert().multiply(distantPose));
  return;
 }
 const subject=mode==='release'?nodes.lander:nodes.cabin;
 const home=mode==='release'?anchors.lander:anchors.cabin;
 const initial=observer(mode,0).multiply(home);
 const inLens=new T.Vector3().setFromMatrixPosition(initial),depth=-inLens.z;
 const focal=.5/Math.tan(T.MathUtils.degToRad(tracks[mode].fov*.5));
 const screenPoint=(x,y,z)=>new T.Vector3((x-.5)*(16/9)*z/focal,(.5-y)*z/focal,-z);
 if(mode==='release'){
  if(p<=.111)return;
  // Hold the upper pod in the gap until the lower half has crossed the sill.
  const fall=p-(4/70)*T.MathUtils.smoothstep(p,.111,.29);
  const t=(fall-.111)/.889;
  const x=.5+inLens.x/depth*focal/(16/9);
  const y=.5-inLens.y/depth*focal+sample(cfg.dropHeight,fall)[0]-.46;
  const swing=T.MathUtils.smoothstep(fall,.15,.43);
  const pt=screenPoint(x-.04*t-.20*swing,y-.24*swing,depth+.20*t+1.85*swing).applyMatrix4(view.clone().invert());
  pt.y-=.24*T.MathUtils.smoothstep(p,.111,.24);
  // Once clear, the lander coasts away from the ring in the fall corridor.
  const coast=Math.max(0,p-.27);
  pt.addScaledVector(new T.Vector3(-.23,-.12,1),75*coast*coast);
  subject.position.copy(pt);subject.updateMatrixWorld(true);
  followThroughGap(mode,p,view,subject,ship,place,focal);
  return;
 }
 const [x,y,k,rx,ry,rz]=trackAt(departure,p*76),first=departure[0].slice(1);
 const sx=.5+inLens.x/depth*focal/(16/9),sy=.5-inLens.y/depth*focal;
 const dockWeight=1-T.MathUtils.smoothstep(p,0,.36);
 const pt=screenPoint(x+(sx-first[0])*dockWeight,y+(sy-first[1])*dockWeight,depth*first[2]/k);
 const rot=(a,b,c)=>new T.Quaternion().setFromEuler(new T.Euler(...[a,b,c].map(T.MathUtils.degToRad),'ZXY'));
 const q=rot(rx,ry,rz).multiply(rot(...first.slice(3)).invert()).multiply(new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().extractRotation(initial)));
 const local=view.clone().invert().multiply(new T.Matrix4().compose(pt,q,new T.Vector3().setFromMatrixScale(home)));
 place(subject,local);
 // Undock away from the lateral flange before drifting past the other craft.
 const clearance=(1-Math.exp(-p*34))*(1-T.MathUtils.smoothstep(p,.24,.44));
 subject.position.x+=1.48*clearance;
 subject.updateMatrixWorld(true);
 followThroughGap(mode,p,view,subject,ship,place,focal);
 turnAfterRelease(p*76,subject,ship,place);
}
