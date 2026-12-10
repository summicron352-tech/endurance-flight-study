import * as T from 'three';
import views from './close-views.json';

// Camera positions and orientations are sampled in wheel coordinates and
// transformed into the habitat module's frame for playback and GLB export.
export function makePortCamera(ship){
 const rig=views.dock;
 const module=ship.getObjectByName(rig.module);
 const camera=new T.PerspectiveCamera(rig.fov,16/9,.025,2200);
 camera.name='Habitat observation port';
 ship.updateMatrixWorld(true);
 module.add(camera);
 const local=module.getWorldQuaternion(new T.Quaternion()).invert();
 function point(p){
  const f=T.MathUtils.clamp(p,0,1)*145;
  const i=Math.max(1,rig.poses.findIndex(key=>key[0]>=f));
  const a=rig.poses[i-1],b=rig.poses[i],t=(f-a[0])/(b[0]-a[0]);
  camera.position.fromArray(a,1).lerp(new T.Vector3().fromArray(b,1),t);
  camera.position.applyMatrix4(module.matrix.clone().invert());
  camera.quaternion.fromArray(a,4).slerp(new T.Quaternion().fromArray(b,4),t).premultiply(local);
  camera.updateMatrixWorld(true);
 }
 point(.5);const middle=camera.getWorldQuaternion(new T.Quaternion());point(0);
 return {camera,point,middle};
}
