import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {makeVehicle} from './vehicle.js';

import {fitCoaming} from './lookback.js';
import {finishVehicle} from './finish-metal.js';

import {makeRanger} from './drop-ranger.js';
import {dropLander} from './drop-lander.js';
import {makeNozzlePass} from './nozzle-pass.js';
import {makePortCamera} from './port-camera.js';

const {ship,nodes,engines,shuttle,departingLander,remainingLander}=makeVehicle();

for(const bank of engines)bank.userData.power(.065,0);
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,200);
scene.background=new T.Color(0x10151b);scene.add(ship);
const rangerView=makeRanger().mesh;scene.add(rangerView);

const landerView=dropLander(),deckView=rangerView.clone(true);fitCoaming(deckView);finishVehicle(landerView);landerView.scale.copy(departingLander.scale);rangerView.scale.copy(nodes.cabin.scale);scene.add(landerView,deckView);
const ambient=new T.HemisphereLight(0xd9e6f8,0x677175,1.35);scene.add(ambient);
for(const [position,color,power] of [[[-8,9,13],0xffebd6,3.4],[[6,4,-9],0xbed5ea,2.7],[[7,-6,4],0xdee1dc,.55],[[-6,-11,1],0xe1e9f3,1.45]]){
 const l=new T.DirectionalLight(color,power);l.position.set(...position);scene.add(l);
}
const nozzlePreview=makeNozzlePass(rangerView);
const onboard=makePortCamera(ship),scrub=document.querySelector('#onboard-time');
let aboard=false;
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.minDistance=7.5;controls.maxDistance=60;
controls.target.set(0,0,-.45);
const presets={ranger:[4.45,3.6,-6.85],rangerPlan:[0,9.7,.001],rangerSide:[7.4,1.3,-2.5],rangerAft:[1.35,1.65,-8.3],mounted:[-13,-5,-4.9],lander:[-5.9,3.0,5.4],plan:[0,9.0,.001],profile:[7.2,.65,3.9],deck:[-4.4,1.9,-2.5],angled:[-8,6,-23],bare:[-8,6,-23],escape:[-8,6,-23],ports:[1.2,6.8,-10.7],side:[-8,-23,0],front:[0,0,25],rear:[6,5,-24]};
function viewpoint(key){
 rangerView.visible=['ranger','rangerPlan','rangerSide','rangerAft'].includes(key);
 landerView.visible=['lander','plan','profile'].includes(key);deckView.visible=key==='deck';ship.visible=!rangerView.visible&&!landerView.visible&&!deckView.visible;
 controls.minDistance=ship.visible?7.5:1.2;
 aboard=key==='onboard';
 for(const craft of [nodes.cabin,shuttle,departingLander,remainingLander])craft.visible=key!=='bare';
 if(key==='escape'){nodes.cabin.visible=false;departingLander.visible=false;}
 scrub.hidden=!aboard;controls.enabled=!aboard;
 if(aboard){scrub.value=0;onboard.point(0);return;}
 camera.up.set(0,1,0);if(['mounted','plan','rangerPlan'].includes(key))camera.up.set(0,0,1);camera.position.fromArray(presets[key]);controls.target.set(0,0,landerView.visible?0:-.45);
 if(key==='rangerPlan')camera.up.set(0,0,1);
 if(rangerView.visible)controls.target.set(0,0,-.35);
 if(key==='mounted')controls.target.set(1.35,0,-2.8);
 if(key==='ports')controls.target.set(0,0,-1.65);controls.update();
}
viewpoint('angled');
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>viewpoint(button.dataset.view);
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 const view=aboard?onboard.camera:camera;
 if(aboard){
  const width=Math.min(w,h*16/9),height=width*9/16;
  renderer.setViewport((w-width)/2,(h-height)/2,width,height);
  const frame=145*Number(scrub.value);onboard.point(frame/145);
  renderer.clear();nozzlePreview(renderer,frame,1);return;
 }else{
  renderer.setViewport(0,0,w,h);controls.update();
 }
 renderer.render(scene,view);
}
renderer.setAnimationLoop(draw);
// Export editable nodes while retaining shared geometry accessors. Optical
// halo sprites and view-dependent procedural shading stay in the film renderer.
window.exportShip=async()=>{
 const outlet=new T.MeshStandardMaterial({color:0x738287,roughness:.45,metalness:.57});
 function copy(node){
  if(node.isCamera)return node.clone(false);
  if(!node.visible)return null;
  if(node.material?.transparent&&node.material.isShaderMaterial)return null;
  const material=node.material?.isShaderMaterial?outlet:node.material;
  const obj=node.isMesh&&!node.isInstancedMesh?new T.Mesh(node.geometry,material):new T.Group();
  obj.name=node.name;obj.position.copy(node.position);obj.quaternion.copy(node.quaternion);obj.scale.copy(node.scale);
  if(node.isInstancedMesh){
   const matrix=new T.Matrix4();
   for(let j=0;j<node.count;j++){
    const part=new T.Mesh(node.geometry,material);node.getMatrixAt(j,matrix);
    matrix.decompose(part.position,part.quaternion,part.scale);obj.add(part);
   }
  }
  for(const child of node.children){const sub=copy(child);if(sub)obj.add(sub);}
  return obj;
 }
 if(landerView.visible||rangerView.visible){
  const mesh=copy(rangerView.visible?rangerView:landerView);
  const file=await new GLTFExporter().parseAsync(mesh,{binary:true});
  return encode(file);
 }
 const times=[],rotations=[],positions=[];
 for(let i=0;i<146;i++){
  times.push(i*1001/24000);onboard.point(i/145);
  rotations.push(...onboard.camera.quaternion.toArray());positions.push(...onboard.camera.position.toArray());
 }
 const asset=copy(ship),exportCamera=asset.getObjectByProperty('isCamera',true);
 exportCamera.name='HabitatPortCamera';exportCamera.quaternion.fromArray(rotations);exportCamera.position.fromArray(positions);
 const track=new T.QuaternionKeyframeTrack('HabitatPortCamera.quaternion',times,rotations);
 const travel=new T.VectorKeyframeTrack('HabitatPortCamera.position',times,positions);
 const clip=new T.AnimationClip('Nozzle pass',-1,[track,travel]);
 const file=await new GLTFExporter().parseAsync(asset,{binary:true,animations:[clip]});
 return encode(file);
};
function encode(file){
 const bytes=new Uint8Array(file),pieces=[];
 for(let i=0;i<bytes.length;i+=24576)pieces.push(String.fromCharCode(...bytes.subarray(i,i+24576)));
 return btoa(pieces.join(''));
};
