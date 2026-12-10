import * as T from 'three';
import {assembly,identity,cube,armor,cylinder,dark,grey,coal} from './ship.js';

// The fork meets the forward pod shoulders from above. Its two sliding shoes
// withdraw away from the skin before the craft leaves, tail first.
export function landerBerth(){
 const mount=new T.Group();mount.name='Lander vertical berth';
 // Fixed Endurance hull coordinates. Changing the camera never changes the berth.
 mount.position.set(-3.38730234,-1.23513182,-2.96607938);
 mount.rotation.z=1.94946342;
 mount.scale.setScalar(.6776);
 const {part,beam,finish}=assembly();
 for(const side of [-1,1]){
  const x=side*.68;
  beam(identity,[x,.97,1.31],[x,1.13,2.69],.122,dark);
  part(identity,armor,grey,x,.91,1.31,.245,.25,.25);
  beam(identity,[x,1.13,2.69],[x*.4,1.13,3.23],.14,grey);
 }
 beam(identity,[-.27,1.13,3.23],[.27,1.13,3.23],.20,dark);
 part(identity,armor,dark,0,1.13,3.32,.75,.37,.40);
 // The arch returns over the nose to the pivot of the port service mast.
 beam(identity,[0,1.13,3.32],[.12,.42,3.80],.20,grey);
 beam(identity,[.12,.42,3.80],[.40,-3.82,3.80],.23,dark);
 beam(identity,[.40,-3.82,3.80],[.565,-4.308,2.475],.22,grey);
 mount.add(finish());
 const moving=assembly();
 for(const side of [-1,1]){
  const x=side*.68;
  moving.part(identity,cylinder,grey,x,.765,1.31,.095,.27,.095);
  moving.part(identity,cube,coal,x,.639,1.31,.23,.054,.20);
 }
 const shoes=moving.finish();mount.add(shoes);
 return {mount,shoes};
}
