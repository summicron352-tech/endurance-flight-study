import * as T from 'three';
import {assembly,identity,armor,cube,cylinder,torus,ivory,white,grey,dark,coal,brass} from './ship.js';

const tileMetal=new T.MeshStandardMaterial({color:0x596572,metalness:.57,roughness:.49});
const deckMetal=new T.MeshStandardMaterial({color:0xa8a39a,metalness:.27,roughness:.67});

// Loft transverse octagonal sections. Local Y points outwards from the wheel.
function vessel(observationPort=false){
 const points=[],indices=[];
 for(const [y,w,h] of [[-1.43,.59,.40],[-1.17,.83,.57],[.89,.82,.57],[1.66,.78,.44],[1.74,.72,.40]]){
  const b=.105;
  for(const [x,z] of [[-w+b,-h],[-w,-h+b],[-w,h-b],[-w+b,h],[w-b,h],[w,h-b],[w,-h+b],[w-b,-h]])points.push(x,y,z);
 }
 for(let j=0;j<4;j++)for(let k=0;k<8;k++){
  const a=j*8+k,b=j*8+(k+1)%8;
  if(observationPort&&j===1&&k===7){
   // The aft-facing wall has a real rectangular opening between the two frames.
   const face=(u,v)=>{
    const lo=1.17,hi=.89,halfWidth=.725-.010*v;
    points.push((1-2*u)*halfWidth,-lo+(lo+hi)*v,-.57);return points.length/3-1;
   };
   const us=[0,.045,.955,1],vs=[0,.065,.968,1];
   for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    if(row===1&&col===1)continue;
    const i=face(us[col],vs[row]),j=face(us[col+1],vs[row]),
     k=face(us[col],vs[row+1]),l=face(us[col+1],vs[row+1]);
    indices.push(i,j,k,j,l,k);
   }
  }else indices.push(a,b,a+8,b,b+8,a+8);
 }
 for(let k=1;k<7;k++)indices.push(0,k+1,k,32,32+k,33+k);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);
 const mesh=g.toNonIndexed();mesh.computeVertexNormals();return mesh;
}
const shell=vessel();
const axial=Math.PI/2;
const panelless=new Set([1,5,7,11]);
function moduleAt(index,observationPort=false){
 const {part,beam,finish}=assembly(),p=identity;
 const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
 put(observationPort?vessel(true):shell,ivory,0,0,0,1,1,1);
 for(const side of [-1,1]){
  const face=(g,m,x,y,z,w,h,d,...r)=>put(g,m,x,y,side*z,w,h,d,...r);
  if(observationPort&&side===-1){
   for(const x of [-.69,.69])face(cube,coal,x,-.11,.569,.046,1.92,.065);
   for(const y of [-1.06,.845])face(cube,grey,0,y,.57,1.41,.048,.066);
   continue;
  }
  if(side===-1&&panelless.has(index))continue;
  if(!panelless.has(index)){
   for(const x of [-.31,.31]){
    face(armor,white,x,.04,.575,.566,1.52,.035);
    face(cube,grey,x,.04,.598,.506,1.43,.012);
    face(cube,tileMetal,x,.04,.607,.475,1.39,.011);
   }
  }
  for(const x of [-.50,-.40,.40,.50])for(const y of [-.98,-.86])
   face(cube,dark,x,y,.575,.072,.074,.018);
 }
 const unit=finish();unit.name='Radial module '+String(index+1).padStart(2,'0');return unit;
}
export function referenceRing(observationPort=false){
 const root=new T.Group(),radius=5.22,rail=4.71;
 root.name='Endurance';
 const {part,beam,finish}=assembly();
 const polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,b=a+Math.PI/6,h=(a+b)/2;
  const module=moduleAt(i,observationPort&&i===10);
  module.position.set(...polar(radius,a,0));module.rotation.z=a-axial;root.add(module);
  // Each passage connects two pressure vessels. The visible silver hub has
  // a dark expansion joint and a ring of retaining bolts on each axial face.
  beam(identity,polar(rail,a,0),polar(rail,b,0),.52,deckMetal);
  const [x,y]=polar(rail*Math.cos(Math.PI/12),h,0);
  part(identity,cylinder,ivory,x,y,0,.59,.78,.59,axial);
  for(const s of [-1,1]){
   part(identity,torus,grey,x,y,s*.40,.58,.58,.24);
   part(identity,cylinder,dark,x,y,s*.417,.405,.037,.405,axial);
   part(identity,cylinder,grey,x,y,s*.444,.334,.028,.334,axial);
   for(let j=0;j<8;j++){
    const phi=j*Math.PI/4;
    part(identity,cylinder,deckMetal,x+.232*Math.cos(phi),y+.232*Math.sin(phi),s*.451,.038,.021,.038,axial);
   }
  }
 }
 // A single pressurised passage carries the central manifold from one module.
 const dir=new T.Vector3(Math.cos(-Math.PI/6),Math.sin(-Math.PI/6),0);
 const station=r=>dir.clone().multiplyScalar(r).toArray();
 beam(identity,station(-1.02),station(4.28),.39,deckMetal);
 for(const [a,b] of [[-1.04,-.40],[.36,1.43],[1.52,2.69],[2.78,4.26]])
  beam(identity,station(a),station(b),.50,ivory);
 for(const [a,b] of [[1.43,1.52],[2.69,2.78]])beam(identity,station(a),station(b),.43,dark);
 part(identity,armor,grey,0,0,0,.74,.72,.72);
 // The forward passage carries one transverse pair of Ranger ports.
 beam(identity,[0,0,.24],[0,0,-1.85],.46,ivory);
 beam(identity,[0,0,-.65],[0,0,-.75],.48,grey);
 part(identity,armor,grey,0,0,-1.71,.54,.48,.56);
 for(const sign of [-1,1]){
  for(const [a,b,width,mat] of [[.19,.40,.43,grey],[.40,.88,.45,ivory],[.88,.959,.34,dark],[.959,1.007,.36,grey]])
   beam(identity,[sign*a,0,-1.71],[sign*b,0,-1.71],width,mat);
  for(const [a,b,width,mat] of [[.20,.54,.48,grey],[.54,.95,.53,ivory],[.95,1.07,.40,dark],[1.07,1.12,.34,grey]])
   beam(identity,[0,sign*a,0],[0,sign*b,0],width,mat);
 }
 const frame=finish();frame.name='Pressure passages and four-port hub';root.add(frame);
 return root;
}
