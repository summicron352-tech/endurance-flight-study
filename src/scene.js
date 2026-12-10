import * as T from 'three';
import shots from './timeline.json';
import {frameSeparation,separationViews} from './separation-camera.js';
import {trackAt} from './drift.js';
import {createDiscView} from './kerr.js';
import {makeVehicle} from './vehicle.js';
import {createOptics} from './optics.js';
import {wheelPass, fitCoaming} from './lookback.js';
import cameraMotion from './camera-motion.json';
import configs from './blocking.js';
import closeViews from './close-views.json';
import {makeNozzlePass} from './nozzle-pass.js';
import {makePortCamera} from './port-camera.js';
import {portSeconds} from './port-reflection.js';
import {windowCatch} from './ship.js';

const capture=new URLSearchParams(location.search).has('capture');
const canvas=document.querySelector('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:capture,powerPreference:'high-performance'});
renderer.autoClear=false;
renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,16/9,.025,2200);
const drawDisc=createDiscView(renderer),finishOptics=createOptics(renderer);
const vehicle=makeVehicle(),{ship,nodes,engines,rangerHull:stern}=vehicle;
scene.add(ship);
const drawNozzlePass=makeNozzlePass(stern.mesh);
const anchors=Object.fromEntries(Object.entries(nodes).map(([k,n])=>[k,n.matrixWorld.clone()]));
const deckView=stern.mesh.clone(true);
fitCoaming(deckView);scene.add(deckView);
for(const lens of vehicle.runningLights.children){
 lens.scale.setScalar(1.48);lens.children[0].material.uniforms.spread.value=3;
}
const pose=new T.Object3D(),placement=new T.Matrix4();
let smoothTrack=false;
function poseMatrix(keys,p){
 const [x,y,k,pitch,yaw,roll]=sample(keys,p);
 pose.position.set((x-.5)*cam.aspect/k,(.5-y)/k,-focalHeight/k);
 pose.rotation.set(...[pitch,yaw,roll].map(T.MathUtils.degToRad),'ZXY');pose.updateMatrix();return pose.matrix;
}
function place(node,m){m.decompose(node.position,node.quaternion,node.scale);node.updateMatrixWorld(true);}
const onboard=makePortCamera(ship),portReference=onboard.middle;
const viewToReference=new T.Matrix3(),viewRot=new T.Matrix4();
function frameShip(mode,cfg,p){
 const key=cfg.anchor;
 cam.position.set(0,0,0);cam.quaternion.identity();cam.updateMatrixWorld(true);
 for(const id of ['cabin','lander'])place(nodes[id],anchors[id]);
 nodes.lander.visible=!['collar','part','reveal','depart','escape'].includes(mode);
 nodes.cabin.visible=mode!=='escape'&&mode!=='depart';
 deckView.visible=mode==='depart';
 if(mode==='dock'){
  place(ship,placement.identity());onboard.point(p);
  onboard.camera.getWorldPosition(cam.position);onboard.camera.getWorldQuaternion(cam.quaternion);
  cam.updateMatrixWorld(true);
  const relative=portReference.clone().invert().multiply(cam.quaternion);
  viewToReference.setFromMatrix4(viewRot.makeRotationFromQuaternion(relative));
  return;
 }
 if(closeViews[mode]){
  const rig=closeViews[mode];
  const cameraPose=new T.Matrix4().compose(new T.Vector3(...rig.eye),new T.Quaternion(...rig.rotation),new T.Vector3(1,1,1));
  place(ship,cameraPose.invert());
  return;
 }
 if(separationViews[mode]){
  frameSeparation(mode,p,cfg,ship,nodes,anchors,poseMatrix,place,sample);return;
 }
 if(mode==='collar'){
  const view=poseMatrix([[.524,.097,.208,151.45,44.43,101.4],[.525,.093,.209,151.95,44.43,101.4]],p).clone();
  place(ship,view.multiply(anchors.cabin.clone().invert()));return;
 }
 const target=mode==='depart'?trackAt(wheelPass,p*108):cfg.poses[key];
 const desired=poseMatrix(target,p).clone();
 if(['hull','shoulder','roll'].includes(mode))desired.multiply(new T.Matrix4().makeRotationY(Math.PI));
 place(ship,desired.multiply(anchors[key].clone().invert()));
 if(deckView.visible)place(deckView,poseMatrix(cfg.poses.ranger,p));
}
const fill=new T.HemisphereLight(0xbacfd4,0x4a4a48,1),
 key=new T.DirectionalLight(0xffe5bd,3),rim=new T.DirectionalLight(0xe4efff,1.3);
const flareLight=new T.PointLight(0xffb680,0,15,2);
scene.add(fill,key,rim,flareLight);
const discBounce=new T.SpotLight(0xffda92,0,9,1.05,.74,2);
const bounceTarget=new T.Object3D();
scene.add(discBounce,bounceTarget);discBounce.target=bounceTarget;
const rigs={
 back:[[-2.4,2.5,-5.1],1.65,.24,.28],warm:[[-4,3,-.8],3.25,1.04,.48],
 edge:[[3,3,-3.8],3.2,.72,.49],cold:[[-2,3.4,2.7],2.5,1.28,.86],
 flare:[[-2,0,-3],2.65,.91,.63]
};
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
scene.add(key.target);
key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.4,far:42});
key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00022;key.shadow.normalBias=.013;
const focus=new T.Vector3();
const fov=34;let focalHeight=.5/Math.tan(T.MathUtils.degToRad(fov/2));
cam.fov=fov;
function sample(keys,p){
 if(typeof keys[0]==='number')return keys;
 const t=p*(keys.length-1),i=Math.min(keys.length-2,Math.floor(t));
 const f=t-i;
 if(!smoothTrack || keys.length===2)return keys[i].map((v,j)=>T.MathUtils.lerp(v,keys[i+1][j],f));
 // Continuous camera velocity through the separation, with monotone projected scale.
 const tangent=(a,b)=>a*b>0?2*a*b/(a+b):0;
 return keys[i].map((a,j)=>{
  const b=keys[i+1][j],delta=b-a;
  const incoming=i?tangent(a-keys[i-1][j],delta):delta;
  const outgoing=i+2<keys.length?tangent(delta,keys[i+2][j]-b):delta;
  return T.MathUtils.lerp(a,b,f)+f*(1-f)*((1-f)*(incoming-delta)+f*(delta-outgoing));
 });
}
const lengths=shots.map(s=>s[2]-s[1]),fps=24000/1001,count=lengths.reduce((a,b)=>a+b,0),duration=count/fps;
let width=0,height=0,oldT=0,playing=!capture,last=performance.now(),shown=-1;
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const range=document.querySelector('input'),play=document.querySelector('button'),clock=document.querySelector('time'),title=document.querySelector('output');
range.max=duration;
function size(){
 const w=capture?innerWidth:Math.floor(canvas.clientWidth*Math.min(devicePixelRatio,1.65));
 const h=capture?innerHeight:Math.floor(canvas.clientHeight*Math.min(devicePixelRatio,1.65));
 if(w===width&&h===height)return;
 width=w;height=h;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
}

const exteriorRigs={
  hull:[[-8,4,-9],2.8,.38,.23],shoulder:[[6,7,3],2.1,.38,.30],
  keel:[[4,8,3],3.1,.62,.39],bow:[[-6,5,-7],2.5,.25,.22],
  rim:[[-8,5,-3],3.3,.31,.26],roll:[[5,2,4],3.6,.36,.3],
  release:[[-4,4,1],2.45,.52,.54],part:[[-4,7,2],2.8,.37,.29],
  collar:[[-3,6,-1],2.0,.49,.33],engines:[[3,4,-1],2.3,.48,.31],
  depart:[[-2,4,-1],3.1,.59,.36]
};

function draw(t){
 size();let f=Math.min(count-1,Math.max(0,Math.floor(t*fps+.00001))),i=0;
 while(f>=lengths[i]&&i<shots.length-1)f-=lengths[i++];
 const mode=shots[i][3],cfg=configs[mode];
 // Match the approved drift through frame 191. Perspective slows the apparent
 // motion as Endurance travels farther from the observer.
 const coast=Math.max(0,(f-191)/191);
 const p=mode==='escape' ? Math.min(f/191,1)+Math.log1p(.5*coast)/.5 : f/(lengths[i]-1);
 const wideShot=['eclipse','skim','distant','escape'].includes(mode);
 const angle=closeViews[mode]?.fov||separationViews[mode]?.fov||cfg.fov||fov;
 const zoom=mode==='depart'?1.026/1.16:closeViews[mode]?1/1.11:1;
 if(cam.fov!==angle||cam.zoom!==zoom){cam.fov=angle;cam.zoom=zoom;cam.updateProjectionMatrix();}
 focalHeight=.5/Math.tan(T.MathUtils.degToRad(angle/2));
 stern.glow.emissiveIntensity=mode==='collar'?1.85*(1-T.MathUtils.smoothstep(p,.48,.78)):mode==='keel'?1.35:0;
 vehicle.runningLights.visible=mode==='depart'||mode==='escape';
 vehicle.marker.visible=mode==='reveal';
 smoothTrack=['bow','roll','release','part','reveal','depart'].includes(mode);
 frameShip(mode,cfg,p);
 const [direction,k,rimPower,fillPower]=rigs[cfg.light||'warm'];
 key.castShadow=!['eclipse','skim','distant','depart','escape'].includes(mode);
 const hero=mode==='engines'?nodes.jets6:mode==='dock'?nodes[closeViews.dock.ranger]:nodes[cfg.anchor];
 if(key.castShadow)(hero===ship?nodes.cabin:hero).getWorldPosition(focus);else focus.set(0,0,-8);
 key.target.position.copy(focus);key.position.set(...direction).normalize().multiplyScalar(18).add(focus);key.intensity=k;
 rim.position.set(-direction[0],1,2);rim.intensity=rimPower;fill.intensity=fillPower;
 key.color.setHex(cfg.light==='cold'?0xd6e5eb:0xffc398);
 if(!wideShot){
  const backlit=['hull','bow','rim','shoulder','dock','part','release'].includes(mode);
  fill.intensity*=backlit?.56:.78;
  rim.intensity*=backlit?.58:.84;
  if(mode==='rim'||mode==='dock'){
   key.position.copy(focus).add(new T.Vector3(9,5,-13));
   key.intensity=2.8;key.color.setHex(0xffdc9c);
  }
 }
 // The bright side faces the disc. Skylight still separates the underside ribs.
 const exposureRig=exteriorRigs[mode];
 if(exposureRig){
  const [dir,keyPower,rimLevel,ambient]=exposureRig;
  key.position.set(...dir).normalize().multiplyScalar(18).add(focus);
  key.intensity=keyPower;rim.intensity=rimLevel;fill.intensity=ambient;
  if(['engines','collar','depart','keel'].includes(mode))key.color.setHex(0xdae5e1);
 }
 if(mode==='depart'){
  const lightTurn=T.MathUtils.smoothstep(p,.14,.92);
  key.color.setRGB(.93+.07*lightTurn,.97-.035*lightTurn,1-.26*lightTurn);
  key.position.copy(focus).add(new T.Vector3(-6+10*lightTurn,7,-3));
  key.intensity=2.55+.80*lightTurn;fill.intensity=.42;rim.intensity=.75;
 }
 if(mode==='reveal'){
  nodes.cabin.getWorldPosition(focus);
  key.target.position.copy(focus);
  key.position.copy(focus).add(new T.Vector3(-4,5,5));
  key.intensity=3.4;key.color.setHex(0xffcd99);
  rim.intensity=.60;fill.intensity=.36;
 }
 if(mode==='collar'){
  key.position.copy(focus).add(new T.Vector3(-7,8,9));fill.intensity=.68;rim.intensity=.58;
 }
 if(mode==='part'){
  const bounce=T.MathUtils.smoothstep(p,.13,.47);
  key.color.setHex(0xffdfc4);fill.intensity=.22+.10*bounce;
  key.position.copy(focus).add(new T.Vector3(-5,8,-11));key.intensity=1.35;
  rim.color.setHex(0xffefcd);rim.position.set(-3,6,8);rim.intensity=.30+.48*bounce;
 }
 if(mode==='bow'||mode==='rim'||mode==='hull'||mode==='shoulder'){
  // The disk skims the top skin; keep the camera-facing thermal edge in shade.
  key.position.copy(focus).add(new T.Vector3(-8,4,-12));
  key.intensity=mode==='hull'?1.55:2.2;fill.intensity=.22;rim.intensity=.24;
 }
 if(mode==='release'){
  key.position.copy(focus).add(new T.Vector3(-11,4,4));key.intensity=2.45;
  const falling=T.MathUtils.smoothstep(p,.40,.76);
  fill.intensity=.40+.38*falling;
  rim.intensity=.52+.76*falling;
  key.color.setHex(0xd8dfcf);rim.color.setHex(0xffdfb8);
 }else if(mode!=='part')rim.color.setHex(0xe4efff);
 const catchLight=mode==='dock'?T.MathUtils.smoothstep(p,.575,.915):0;
 if(mode==='dock'){
  fill.intensity*=.48;rim.intensity*=.70;
  key.intensity*=.31+.63*catchLight;
  key.position.sub(focus).applyQuaternion(portReference).add(focus);
  rim.position.applyQuaternion(portReference);
 }
 windowCatch.value=catchLight;
 portSeconds.value=mode==='dock'?f/fps:-1;
 if(mode==='eclipse'){const emergence=T.MathUtils.smoothstep(p,.46,.78);key.intensity=3.1*(1.-emergence)+.23;fill.intensity=.47*(1.-emergence)+.08;rim.intensity=.4;}
 if(mode==='escape'){
  key.position.copy(focus).add(new T.Vector3(-9,-3,3));key.color.setHex(0xffc799);
  key.intensity=2.55;fill.intensity=.20;rim.position.set(5,6,-4);rim.intensity=.46;
 }
 let power=mode==='dock'?.99:1,warmth=0;
 if(mode==='engines')power=1.;
 if(mode==='ignite'){power=.014+3.2*T.MathUtils.smoothstep(p,.09,.59);warmth=.92;}
 for(const [index,bank] of engines.entries()){
  const inShadow=mode==='dock'&&index!==closeViews.dock.bank;
  bank.userData.power(inShadow?.008:mode==='eclipse'||mode==='escape'?.08:power,warmth,mode==='engines'?T.MathUtils.smoothstep(p,.36,.88):0);
 }
 flareLight.intensity=warmth*power*7;nodes.jets.getWorldPosition(flareLight.position);flareLight.position.z+=1.5;
 discBounce.intensity=({dock:1.5+37*catchLight,roll:26,bow:7,rim:12,release:10})[mode]||0;
 if(mode==='part'){
  // The disc grazes the dorsal chine as the free craft rolls into shadow.
  discBounce.intensity=45*T.MathUtils.smoothstep(p,.20,.46);
  discBounce.angle=.58;
  nodes.cabin.getWorldPosition(bounceTarget.position);
  discBounce.position.copy(bounceTarget.position).add(new T.Vector3(-2.2,-3.4,2.6));
 }else if(discBounce.intensity){
  discBounce.angle=mode==='dock'?.66:1.05;
  discBounce.position.set(2.1,3.15,1.72);(mode==='dock'?hero:nodes.cabin).localToWorld(discBounce.position);
  bounceTarget.position.set(mode==='dock'?2.3-2.45*catchLight:-.14,.55,mode==='dock'?1.36-1.17*catchLight:.23);(mode==='dock'?hero:nodes.cabin).localToWorld(bounceTarget.position);
 }
 const target=finishOptics.target(width,height);renderer.setRenderTarget(target);renderer.clear();
 if(mode==='dock'){
  drawNozzlePass(renderer,f);
 }else{
  drawDisc({mode,t,width,height,cfg,progress:p,shotSeconds:f/fps,viewToReference,target});renderer.clearDepth();
  if(cfg.poses)renderer.render(scene,cam);
 }
 const glowGain=({release:1.85,part:1.50,reveal:1.65,ignite:1.8,dock:.30,bow:1.50,rim:1.55,roll:1.37,depart:.64,engines:.84,collar:.75})[mode]||1.;
 finishOptics.finish(t,glowGain,cameraMotion[mode]?.[f],mode==='depart'?1.16:closeViews[mode]?1.11:undefined,mode==='depart'?p:-1,mode==='dock');
 if(shown!==i){title.textContent=shots[i][0];shown=i;}
 range.value=t;clock.textContent=stamp(t)+' / '+stamp(duration);
}
window.filmFrame=t=>{playing=false;oldT=t;draw(t);};
play.onclick=()=>{if(oldT>=duration)oldT=0;playing=!playing;last=performance.now();play.textContent=playing?'暂停':'播放';};
range.oninput=()=>{oldT=+range.value;last=performance.now();draw(oldT);};
function tick(now){if(playing){oldT=Math.min(duration,oldT+(now-last)/1000);draw(oldT);if(oldT>=duration){playing=false;play.textContent='重播';}}last=now;requestAnimationFrame(tick);}
draw(0);if(!capture){requestAnimationFrame(tick);window.addEventListener('resize',()=>draw(oldT));}
