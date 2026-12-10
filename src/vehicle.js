import * as T from 'three';
import closeViews from './close-views.json';
import {makeRunningLights,makeDistantLamp} from './berth.js';
import {referenceRing} from './ring.js';
import {makeRanger} from './drop-ranger.js';
import {dropLander} from './drop-lander.js';
import {finishVehicle} from './finish-metal.js';
import {assembly,identity,armor,ivory,grey,engineRack} from './ship.js';

export function makeVehicle(){
 const ship=referenceRing(true),nodes={wheel:ship},engines=[];
 const drives=[11,1,5,7];
 for(const [i,sector] of drives.entries()){
  const vessel=ship.getObjectByName('Radial module '+String(sector+1).padStart(2,'0'));
  const rack=engineRack(i!==2,true,true);
  rack.name='Propulsion '+(i+1);
  rack.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
  if(i===closeViews.dock.bank)rack.quaternion.multiply(new T.Quaternion(...closeViews.dock.bankRotation));
  rack.position.set(0,.02,i===closeViews.dock.bank?-.82:-.56);
  rack.scale.set(.78,.86,.68);
  vessel.add(rack);
  nodes[i===0?'jets':'jets'+(i*3)]=rack;
  engines.push(rack);
 }
 // The observation camera looks from the aft sill of module eleven.
 const sill=assembly();
 sill.part(identity,armor,ivory,0,-.30,-.71,1.28,.49,.46);
 sill.part(identity,armor,grey,0,-.30,-.99,1.10,.31,.22);
 sill.part(identity,armor,grey,-.49,-.25,-1.23,.41,.40,.67);
 ship.getObjectByName('Radial module 11').add(sill.finish());
 finishVehicle(ship);
 const rangerHull=makeRanger(),lander=dropLander();
 finishVehicle(lander);
 function socket(name,mesh,position,roll,pitch,scale){
  const carrier=new T.Group();
  carrier.name=name;
  carrier.position.set(...position);
  carrier.rotation.set(pitch,0,roll,'ZXY');
  carrier.scale.copy(scale);carrier.add(mesh);ship.add(carrier);
  return carrier;
 }
 // Both Rangers point along -Z. Their ventral adapters mate to opposite
 // lateral flanges at the same longitudinal station of the docking passage.
 const rangerScale=new T.Vector3(.77,.77,.77);
 const halfSpacing=1.35,rangerZ=-2.98;
 const cabin=socket('Ranger 1',rangerHull.mesh,[halfSpacing,0,rangerZ],Math.PI/2,Math.PI,rangerScale);
 const shuttle=socket('Ranger 2',rangerHull.mesh.clone(true),[-halfSpacing,0,rangerZ],-Math.PI/2,Math.PI,rangerScale);
 const landerScale=new T.Vector3(.73,.69,.82);
 const landerY=1.12+landerScale.y*.487,landerZ=-landerScale.z*35*.0081;
 const departingLander=socket('Lander 1',lander,[0,-landerY,landerZ],0,0,landerScale);
 const remainingLander=socket('Lander 2',lander.clone(true),[0,landerY,landerZ],Math.PI,0,landerScale);
 Object.assign(nodes,{cabin,ranger:shuttle,lander:departingLander,berth:cabin});
 const marker=makeDistantLamp(0xffc88b,.14,1.72);
 marker.position.set(-.83,.34,-1.41);marker.visible=false;cabin.add(marker);
 const runningLights=makeRunningLights();ship.add(runningLights);runningLights.visible=false;
 ship.updateMatrixWorld(true);
 return {ship,nodes,rangerHull,engines,shuttle,departingLander,remainingLander,runningLights,marker};
}
