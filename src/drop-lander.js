import * as T from 'three';
import {assembly,identity,armor,cube,cylinder,torus} from './ship.js';

// A repeatable baked rough coating also travels with the standalone GLB.
function surfaceFinish(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(512,512);
 let seed=71431;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const bands=[5,17,51,181].map(n=>({n,v:Float32Array.from({length:n*n},random)}));
 function noise({n,v},x,y){
  const a=x*n/512,b=y*n/512,i=Math.floor(a),j=Math.floor(b);
  const at=(u,w)=>v[((j+w)%n)*n+(i+u)%n];
  const u=a-i,w=b-j,sm=q=>q*q*(3-2*q);
  return T.MathUtils.lerp(T.MathUtils.lerp(at(0,0),at(1,0),sm(u)),T.MathUtils.lerp(at(0,1),at(1,1),sm(u)),sm(w));
 }
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const t=175+26*noise(bands[0],x,y)+24*noise(bands[1],x,y)+20*noise(bands[2],x,y)+12*noise(bands[3],x,y)+11*random();
  const i=4*(512*y+x);pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=t;pixels.data[i+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 for(let i=0;i<320;i++){
  const x=random()*512,y=random()*512,l=1+random()**3*23;
  ctx.strokeStyle=i%3?'rgba(81,80,77,.23)':'rgba(244,241,227,.4)';
  ctx.lineWidth=.3+random()*.65;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l*.35,y+l);ctx.stroke();
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
 return tex;
}
export const finishMap=surfaceFinish();
const coating=(name,color,metalness,roughness)=>{
 const mat=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
 if(roughness>.45)mat.map=finishMap;
 mat.name=name;return mat;
};
const chalk=coating('Weathered ceramic white',0xb7b8ad,.26,.70);
const light=coating('Service cover',0x9a9f98,.39,.56);
const pewter=coating('Brushed edging',0x707773,.57,.48);
const graphite=coating('Graphite armour',0x373b3a,.37,.70);
const plates=[0x454946,0x3e4442,0x484a47,0x363c3a].map((c,i)=>coating('Armour plate '+(i+1),c,.35,.65));
const seal=coating('Joint and gasket',0x191f20,.21,.76);
const glass=coating('Smoked pressure glazing',0x17272c,.49,.21);

// Plan coordinates follow the LANDER drawing, with positive local Z at the cockpit.
const unit=.0081;
const point=(x,row,h)=>new T.Vector3((x-801)*unit,h,(1618-row)*unit);
const interpolate=(a,b,t)=>a.clone().lerp(b,t);
function face(vertices,normal){
 const p=vertices.slice(),ab=p[1].clone().sub(p[0]),ac=p[2].clone().sub(p[0]);
 if(ab.cross(ac).dot(normal)<0)p.reverse();
 const positions=[],uv=[];
 for(let i=1;i<p.length-1;i++)for(const v of [p[0],p[i],p[i+1]]){
  positions.push(v.x,v.y,v.z);
  const axis=[Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z)];
  uv.push((axis[0]>axis[1]&&axis[0]>axis[2]?v.z:v.x)*1.4,(axis[1]>axis[0]&&axis[1]>axis[2]?v.z:v.y)*1.4);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 return g;
}
const up=new T.Vector3(0,1,0);

export function dropLander(){
 const ship=new T.Group();ship.name='LANDER';
 function module(name,build){
  const {part,finish}=assembly();
  const put=(g,m,x,y,z,w=1,h=1,d=1,...r)=>part(identity,g,m,x,y,z,w,h,d,...r);
  const skin=(pts,mat,n)=>put(face(pts,n),mat,0,0,0);
  build(put,skin);
  const group=finish();group.name=name;ship.add(group);
 }
 // Each section specifies the inner and outer edges, the roof and the keel.
 // Chamfers are integral to the silhouette, including across the end caps.
 function hull(name,sections,sign,body,armoured=false){
  module(name,(_put,skin)=>{
   function slice([row,inside,outside,roof,bottom]){
    const w=outside-inside,range=roof-bottom;
    if(inside<0){
     const outer=outside,top=row<=1397?54:.77*outer;
     return [[-top,roof],[top,roof],[outer,roof-.13],[outer,bottom+.11],[.72*outer,bottom],[-.72*outer,bottom],[-outer,bottom+.11],[-outer,roof-.13]].map(([x,y])=>point(801+x,row,y));
    }
    return [[.13,1],[.73,1],[.99,.77],[1,.25],[.78,0],[.20,.025],[0,.30],[.01,.76]].map(
     ([u,v])=>point(801+sign*(inside+w*u),row,bottom+range*v));
   }
   const slices=sections.map(slice);
   const midpoint=pts=>pts.reduce((v,p)=>v.add(p),new T.Vector3()).multiplyScalar(1/pts.length);
   for(let i=0;i<slices.length-1;i++){
    const a=slices[i],b=slices[i+1],axis=midpoint([...a,...b]);
    for(let j=0;j<8;j++){
     const k=(j+1)%8,quad=[a[j],a[k],b[k],b[j]],out=midpoint(quad).sub(axis);out.z=0;
     const n=quad[1].clone().sub(quad[0]).cross(quad[3].clone().sub(quad[0])).normalize();
     if(n.dot(out)<0)n.negate();
     if(!armoured||j===4){skin(quad,armoured?seal:body,n);continue;}
     const at=(u,v)=>interpolate(interpolate(a[j],a[k],u),interpolate(b[j],b[k],u),v).addScaledVector(n,.003);
     // Long plates on the crowns, staggered joints on the outboard shoulders.
     const cuts=j===0?[0,.34,.71,1]:[0,.61,1];
     for(let t=1;t<cuts.length;t++){
      const lo=cuts[t-1],hi=cuts[t],rim=.008;
      const outer=[at(lo,0),at(hi,0),at(hi,1),at(lo,1)];
      const inner=[at(lo+rim,.01),at(hi-rim,.01),at(hi-rim,.99),at(lo+rim,.99)];
      skin(inner,plates[(i+2*j+t)%plates.length],n);
      for(let e=0;e<4;e++){
       const k=(e+1)%4;skin([outer[e],outer[k],inner[k],inner[e]],graphite,n);
      }
     }
    }
   }
   skin(slices[0],body,new T.Vector3(0,0,1));skin(slices.at(-1),body,new T.Vector3(0,0,-1));
  });
 }
 const backbone=[
  [1307,-92,92,.11,-.19],[1341,-111,111,.26,-.27],[1397,-139,139,.41,-.33],
  [1420,-70,70,.44,-.40],[1480,-68,68,.45,-.40],[1536,-126,126,.41,-.38],
  [1655,-128,128,.41,-.39],[1682,-86,86,.39,-.41],[1828,-68,68,.28,-.31],[1850,-49,49,.18,-.26]
 ];
 hull('Pressure hull and cargo spine',backbone,1,chalk);
 function roof(row){
  const i=backbone.findIndex(s=>s[0]>=row);
  if(i<=0)return backbone[i<0?backbone.length-1:0][3];
  const a=backbone[i-1],b=backbone[i];return T.MathUtils.lerp(a[3],b[3],(row-a[0])/(b[0]-a[0]));
 }
 for(const s of [-1,1]){
  const side=s<0?'Port':'Starboard';
  hull(side+' forward pod',[[1392,56,109,.41,-.33],[1419,58,206,.60,-.42],[1460,52,213,.61,-.63],[1518,59,220,.43,-.57],[1548,64,129,.30,-.38]],s,graphite,true);
  hull(side+' aft pod',[[1650,62,125,.33,-.39],[1679,66,218,.45,-.49],[1724,67,216,.58,-.64],[1798,65,210,.47,-.61],[1836,60,146,.30,-.43]],s,graphite,true);
  hull(side+' split tail',[[1814,42,155,.25,-.42],[1848,45,148,.30,-.39],[1919,48,113,.09,-.27],[1930,70,106,.045,-.20]],s,graphite);
  module(side+' radiator and tail cap',(put,skin)=>{
   const plan=(coords,mat,lift=0)=>skin(coords.map(([x,r])=>point(801+s*x,r,roof(r)+lift)),mat,up);
   // Each bank has a solid plenum down to the shoulders of the pressure hull.
   const footprint=[[66,1538],[123,1538],[123,1635],[107,1656],[66,1656]];
   footprint.forEach(([x,r],i)=>{
    const [a,b]=footprint[(i+1)%footprint.length];
    const q=[point(801+s*x,r,roof(r)+.016),point(801+s*a,b,roof(b)+.016),point(801+s*a,b,.16),point(801+s*x,r,.16)];
    skin(q,light,new T.Vector3(s*(b-r),0,a-x));
   });
   plan([[66,1538],[123,1538],[123,1635],[107,1656],[66,1656]],pewter,.017);
   for(let j=0;j<12;j++){
    const x=68+4.4*j,end=1654-Math.max(0,x-106);
    plan([[x,1541],[x+2.7,1541],[x+2.7,end],[x,end]],light,.022);
   }
   skin([[53,1846,.302],[87,1848,.302],[87,1915,.103],[50,1919,.099]].map(([x,r,h])=>point(801+s*x,r,h+.009)),chalk,up);
   for(let j=0;j<2;j++)plan([[20+23*j,1695],[38+23*j,1698],[48+23*j,1822],[26+22*j,1821]],light,.007);
  });
 }
 module('Flight deck glazing and docking collar',(put,skin)=>{
  const glazing=[
   [[19,1315],[46,1315],[46,1328],[20,1328]],
   [[18,1334],[47,1334],[47,1350],[18,1350]],
   [[19,1354],[47,1354],[47,1367],[19,1372]],
   [[5,1381],[21,1381],[21,1401],[5,1401]],
   [[26,1381],[48,1381],[43,1401],[26,1401]],
   [[18,1415],[40,1415],[48,1437],[17,1437]],
   [[23,1452],[46,1452],[44,1463],[25,1463]]
  ];
  for(const s of [-1,1]){
   function pane(corners,slope=false){
    const cx=corners.reduce((a,c)=>a+c[0],0)/corners.length,cy=corners.reduce((a,c)=>a+c[1],0)/corners.length;
    for(const [size,lift,mat] of [[1.14,.012,seal],[.965,.016,glass]]){
     skin(corners.map(([x,r])=>{
      const a=cx+(x-cx)*size,b=cy+(r-cy)*size;
      // A separate inclined outer brow carries the cheek windows.
      const radius=b<=1341?92+(b-1307)*19/34:111+(b-1341)*28/56;
      return point(801+s*a,b,roof(b)+lift-(slope?.13*Math.max(0,a-54)/(radius-54):0));
     }),mat,up);
    }
   }
   // Sloping white cheek and its four inset panes.
   glazing.forEach(g=>pane(g));
   for(const g of [[[61,1318],[75,1321],[75,1340],[61,1337]],[[80,1322],[91,1327],[94,1345],[80,1341]],[[63,1355],[80,1361],[72,1379],[63,1372]],[[85,1363],[99,1369],[87,1384],[80,1376]]])pane(g,true);
  }
  const panel=[[786,1464],[816,1464],[816,1478],[850,1512],[850,1664],[752,1664],[752,1512],[786,1478]];
  skin(panel.map(([x,r])=>point(x,r,roof(r)+.020)),light,up);
  const z=point(801,1583,0).z;
  put(cylinder,seal,0,.443,z,.49,.040,.49);
  put(torus,pewter,0,.47,z,.46,.46,.38,-Math.PI/2);
  put(cylinder,chalk,0,.47,z,.337,.025,.337);
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9;
   put(cylinder,light,.214*Math.cos(a),.485,z+.214*Math.sin(a),.025,.018,.025);
  }
  for(const s of [-1,1])for(let j=0;j<14;j++)
   put(cube,pewter,s*.310,.441,z+(j-6.5)*.038,.094,.011,.014);
 });
 for(const side of [-1,1]){
  // The closed access door is set into the pale shoulder forward of the dark pod.
  // Match the local side slope so the door follows the wall from top to bottom.
  module((side<0?'Port':'Starboard')+' access hatch',(_put,skin)=>{
   const pts=(outline,lift)=>outline.map(([r,h])=>{
    const outer=111+(139-111)*(r-1341)/(1397-1341);
    return point(801+side*(outer+.4+lift),r,h);
   });
   const n=new T.Vector3(side,0,.45);
   for(const [poly,offset,mat] of [
    [[[1343,-.185],[1387,-.185],[1391,-.12],[1391,.20],[1387,.24],[1348,.20],[1343,.15]],0,seal],
    [[[1345,-.16],[1386,-.16],[1389,-.10],[1389,.18],[1386,.211],[1348,.173],[1345,.13]],1.2,chalk],
    [[[1351,.005],[1373,.025],[1373,.132],[1351,.115]],1.7,graphite],
    [[[1353,.025],[1371,.043],[1371,.112],[1353,.098]],2.0,glass],
    [[[1380,-.058],[1385,-.058],[1385,.018],[1380,.018]],1.9,pewter]
   ])skin(pts(poly,offset),mat,n);
   for(const r of [1348,1384])for(const h of [-.12,.14])
    skin(pts([[r,h],[r+1.5,h],[r+1.5,h+.012],[r,h+.012]],1.75),pewter,n);
  });
 }
 return ship;
}
