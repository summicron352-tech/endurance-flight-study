import * as T from 'three';
import {portSeconds,portReflectionGLSL} from './port-reflection.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Static parts share geometry and draw calls, but retain their authored local transforms.
const cube=new T.BoxGeometry(), armor=new RoundedBoxGeometry(1,1,1,2,.135);
const cylinder=new T.CylinderGeometry(.5,.5,1,24), cone=new T.CylinderGeometry(.36,.50,1,24);
const jointPin=cylinder.clone().rotateZ(Math.PI/2);
const torus=new T.TorusGeometry(.43,.07,8,36), sphere=new T.SphereGeometry(.5,16,12);
function enamel(c,metal=.38,rough=.56){
 const m=new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough});
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 vHull;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vHull=position;\n#ifdef USE_INSTANCING\n vHull=(instanceMatrix*vec4(position,1.)).xyz;\n#endif');
  s.fragmentShader='varying vec3 vHull;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 face=abs(normalize(cross(dFdx(vHull),dFdy(vHull))));
   vec2 p=face.z>.7?vHull.xy:(face.x>.7?vHull.yz:vHull.xz);
   vec2 cell=floor(p*vec2(2.2,3.));float panelTone=fract(sin(dot(cell,vec2(32.17,78.43)))*4231.413);
   vec2 g=abs(fract(p*vec2(2.2,3.)+.5)-.5);
   vec2 w=max(fwidth(p)*vec2(2.2,3.),vec2(.003));
   float groove=max(1.-smoothstep(.005,.01+w.x,g.x),1.-smoothstep(.005,.01+w.y,g.y));
   float grime=fract(sin(dot(floor(p*93.),vec2(17.47,65.15)))*989.233);
   vec2 rivet=fract(p*vec2(2.2,3.)+.5)-.5;
   vec2 pin=abs(rivet)-vec2(.055,.075);
   float bolts=(1.-smoothstep(.004,.013+min(.025,length(w)),length(pin)))*(1.-smoothstep(.02,.22,length(w)));
   float abrasion=fract(sin(dot(floor(p*vec2(112.,13.)),vec2(75.1,43.6)))*2849.4);
   diffuseColor.rgb*=mix(.88,1.06,grime)*mix(.93,1.04,abrasion)*(1.-.42*bolts)*(.91+.12*panelTone)*(1.-.19*groove);
  `).replace('#include <opaque_fragment>',`
   vec3 x=max(vec3(0),outgoingLight*.92);
   outgoingLight=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
   #include <opaque_fragment>`);
 };
 return m;
}
const ivory=enamel(0xb3b0a6), white=enamel(0xdcdad1), grey=enamel(0x798286), dark=enamel(0x252b2a), coal=enamel(0x101719), brass=enamel(0xad8e64,.6), glass=enamel(0x172b33,.68,.24);
const glow=new T.MeshBasicMaterial({color:0xd9f9ff}), ember=new T.MeshBasicMaterial({color:0xffe9be});
function assembly(){
 const root=new T.Group(), batches=new Map();
 function part(parent,geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  const o=new T.Object3D();o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(w,h,d);o.updateMatrix();
  const matrix=new T.Matrix4().multiplyMatrices(parent,o.matrix);
  if(!batches.has(geo))batches.set(geo,new Map());
  const byMat=batches.get(geo);if(!byMat.has(mat))byMat.set(mat,[]);
  byMat.get(mat).push(matrix);
 }
 function beam(p,a,b,width,m){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start);
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
  const e=new T.Euler().setFromQuaternion(q),mid=start.lerp(end,.5);
  part(p,cylinder,m,mid.x,mid.y,mid.z,width,v.length(),width,e.x,e.y,e.z);
 }
 function finish(){
  for(const [geo,byMat] of batches)for(const [mat,transforms] of byMat){
   const mesh=new T.InstancedMesh(geo,mat,transforms.length);transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }return root;
 }
 return {part,beam,finish};
}
const identity=new T.Matrix4();
function base(x,y,z,a){return new T.Matrix4().makeRotationZ(a).setPosition(x,y,z);}
export function endurance(single=null){
 const {part,beam,finish}=assembly(),R=5.55;
 for(let i=0;i<12;i++){
  if(single!==null&&i!==single)continue;
  const a=i*Math.PI/6,p=single===null?base(R*Math.cos(a),R*Math.sin(a),0,a-Math.PI/2):identity;
  const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
  // End walls slope over the dark pressure vessel, with external service pallets.
  put(cylinder,dark,0,0,0,1.45,2.86,1.45,0,0,Math.PI/2);
  put(armor,grey,0,0,0,2.20,1.18,1.63);
  for(const side of [-1,1]){
   put(armor,ivory,0,side*.59,0,2.16,.29,1.52);
   put(armor,white,0,side*.46,.76,2.04,.44,.16,side*-.22);
   put(cube,grey,side*.99,0,.81,.105,1.01,.06);
   for(let j=0;j<6;j++){
    put(cube,coal,-.84+j*.32,side*.70,.18,.23,.04,.63);
    put(cube,grey,-.84+j*.32,side*.735,.20,.025,.045,.65);
   }
   for(let j=0;j<3;j++)put(armor,i%3===1?grey:ivory,-.69+j*.69,0,side*.83,.66,.72,.085);
   put(cylinder,grey,side*1.18,0,0,1.4,.13,1.4,0,0,Math.PI/2);
   for(let k=0;k<2;k++)beam(p,[side*1.05,-.40+k*.8,-.43],[side*1.65,-.21+k*.42,.35],.09,grey);
  }
  for(let j=0;j<4;j++)put(cube,glass,-.70+j*.45,.27,.889,.31,.17,.04);
  for(let j=0;j<4;j++)put(cube,brass,-.76+j*.49,-.32,.895,.105,.062,.032);
  // Recessed instrument bays, thermal plumbing and a different equipment load per module.
  for(const side of [-1,1]){
   put(cube,dark,.25,-.10,side*.892,.54,.39,.047);
   for(let row=0;row<4;row++)for(let col=0;col<6;col++){
    if((i+row+col)%7===1)continue;
    put(cube,(row+col)%3?grey:brass,.025+col*.079,-.23+row*.082,side*.925,.058,.055,.04);
   }
   for(let j=0;j<3;j++)beam(p,[-.96,-.23+j*.07,side*.90],[-.43,-.23+j*.07,side*.90],.031,grey);
   for(let j=0;j<4;j++)put(cube,coal,.68+j*.048,-.04,side*.903,.023,.48,.022);
   for(let j=0;j<6;j++)put(cube,(j%3)?dark:brass,-.87+j*.27,.39,side*.914,.15,.035,.022);
  }
  // External hatches, bolts, sunshade louvres and thermal-control plumbing.
  for(const side of [-1,1]){
   put(torus,grey,-.61,-.06,side*.915,.36,.36,.36);
   put(cylinder,dark,-.61,-.06,side*.914,.245,.036,.245,Math.PI/2);
   for(let k=0;k<10;k++){
    const ang=k*.628319;
    put(sphere,ivory,-.61+.16*Math.cos(ang),-.06+.16*Math.sin(ang),side*.936,.029,.029,.023);
   }
   for(let k=0;k<11;k++)put(cube,grey,.16+k*.064,.72,side*.42,.032,.10,.33,0,0,.13);
   for(let k=0;k<3;k++)beam(p,[-1.11+k*.061,-.45,side*.78],[-1.11+k*.061,.34,side*.78],.037,brass);
   for(let k=0;k<7;k++)put(cube,k%3?coal:brass,-.91+k*.073,-.46,side*.851,.04,.08,.036);
  }
  if(i%3===2){
   for(let j=0;j<3;j++){
    put(cylinder,grey,-.52+j*.50,.81,-.13,.31,.95,.31,Math.PI/2);
    for(let z of [-.63,.37])put(sphere,brass,-.52+j*.50,.81,z,.29,.29,.22);
   }
  }else if(i%3===1){
   put(armor,grey,.12,.82,-.17,1.43,.30,.84);
   for(let j=0;j<10;j++)put(cube,dark,-.45+j*.13,.982,-.17,.067,.016,.64);
  }
  if(single===null&&i%4===1)for(const dx of [-.35,.35]){
   beam(p,[dx,-.75,.43],[dx*.55,-R+.62,.36],.135,grey);
   beam(p,[dx,-.75,-.43],[dx*.55,-R+.62,-.36],.135,ivory);
   for(let n=0;n<7;n++)beam(p,[dx,-.85-n*.51,n%2?.4:-.4],[dx*.88,-1.36-n*.51,n%2?-.4:.4],.064,grey);
  }
 }
 if(single!==null)return finish();
 for(let i=0;i<5;i++)part(identity,cylinder,i%2?grey:dark,0,0,-1.0+i*.47,1.54,.42,1.54,Math.PI/2);
 part(identity,torus,white,0,0,1.15,1.6,1.6,1.6);
 part(identity,cylinder,coal,0,0,1.10,.98,.08,.98,Math.PI/2);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;part(identity,cube,brass,Math.cos(a)*.65,Math.sin(a)*.65,1.21,.12,.15,.14,0,0,a);}
 const body=finish();
 // Small running lamps stay readable when the ring has receded to a few pixels.
 for(let j=0;j<4;j++){
  const phi=.25+j*Math.PI/2,m=new T.Mesh(sphere,glow);
  m.scale.set(.34,.34,.29);m.position.set(R*Math.cos(phi),R*Math.sin(phi),.92);body.add(m);
 }

 return body;
}
function wedge(stations){
 const v=[],idx=[];for(const [z,w,low,high] of stations){
  const ring=[[-w,low+.05],[-w*.88,low],[w*.88,low],[w,low+.05],[w*.85,high*.68],[w*.55,high],[-w*.55,high],[-w*.85,high*.68]];
  for(const [x,y] of ring)v.push(x,y,z);
 }
 for(let i=0;i<stations.length-1;i++)for(let j=0;j<8;j++){
  let a=i*8+j,b=i*8+(j+1)%8;idx.push(a,b,a+8,b,b+8,a+8);
 }
 const last=(stations.length-1)*8;for(let j=1;j<7;j++)idx.push(0,j+1,j,last,last+j,last+j+1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);const flat=g.toNonIndexed();flat.computeVertexNormals();return flat;
}
export function ranger(closeDetail=false){
 const {part,beam,finish}=assembly(),p=identity;
 // Outboard dorsal fences cast a triangular silhouette from the departure camera.
 for(const side of [-1,1]){
  const x=side*1.19,thick=.038;
  const edge=closeDetail?[[-2.10,.24],[-1.30,1.03],[-1.13,.97],[-.80,.28]]:[[-2.18,.22],[-1.22,.91],[-.94,.36],[-1.42,.25]];
  const sides=[-1,1].map(n=>edge.map(([z,y])=>[x+n*thick,y,z]));
  for(let k=0;k<2;k++)part(p,tile(k?sides[k]:sides[k].slice().reverse()),ivory,0,0,0,1,1,1);
  for(let j=0;j<4;j++){
   const k=(j+1)%4;part(p,tile([sides[0][j],sides[0][k],sides[1][k],sides[1][j]]),grey,0,0,0,1,1,1);
  }
 }
 const hull=wedge([[-2.25,1.60,-.28,.42],[-1.4,1.65,-.34,.62],[.25,1.15,-.31,.74],[1.25,.78,-.24,.48],[2.65,.16,-.09,.035]]);
 part(p,hull,ivory,0,0,0,1,1,1);
 for(const s of [-1,1]){
  part(p,wedge([[-2.32,.51,-.12,.12],[-1.48,.49,-.15,.22],[.46,.09,-.08,.03]]),grey,s*1.36,-.22,0,1,1,1,0,s*-.27);
  const roof=z=>z<.25?.62+(z+1.4)*.12/1.65:(z<1.25?.74-(z-.25)*.26:.48-(z-1.25)*.445/1.40);
  function glazing(outline){
   const x0=outline.reduce((v,a)=>v+a[0],0)/outline.length,z0=outline.reduce((v,a)=>v+a[1],0)/outline.length;
   for(const [size,rise,mat] of [[1.075,.024,rubber],[1.,.031,hullGlass]]){
    const corners=outline.map(([x,z])=>{const zz=z0+(z-z0)*size;return [s*(x0+(x-x0)*size),roof(zz)+rise,zz];});
    part(p,tile(corners),mat,0,0,0,1,1,1);
   }
  }
  if(closeDetail){
   glazing([[.09,.47],[.37,.46],[.35,.76],[.205,1.065],[.165,1.02],[.12,.70]]);
   glazing([[.16,-.60],[.56,-.74],[.59,-.65],[.47,-.07],[.32,.12],[.16,.045]]);
   const fin=[[-2.10,.24],[-1.30,1.03],[-1.13,.97],[-.80,.28]];
   for(let k=0;k<3;k++)beam(p,[s*1.19,fin[k][1],fin[k][0]],[s*1.19,fin[k+1][1],fin[k+1][0]],.045,grey);
   // Jointed tile skin of the outboard wing, cut to its taper.
   for(let j=0;j<13;j++){
    const za=-1.70+.144*j,zb=za+.137;
    const strip=z=>{const u=(z+1.7)/1.9;return [[s*(1.39-.50*u),.27+.021*u,z],[s*(1.055-.39*u),.491+.020*u,z]];};
    const [a,b]=strip(za),[c,d]=strip(zb);
    part(p,tile(s>0?[a,b,d,c]:[c,d,b,a]),j%4===1?grey:ivory,0,.014,0,1,1,1);
   }
   const cheeks=[[s*.78,.56,-1.42],[s*1.34,.27,-1.82],[s*.99,.21,.50],[s*.68,.36,.85]];
   part(p,tile(s>0?cheeks:cheeks.slice().reverse()),ivory,0,0,0,1,1,1);
   beam(p,[s*1.08,.30,-1.56],[s*.70,.39,.68],.042,dark);
  }else{
  glazing([[.08,.32],[.59,.29],[.385,1.09],[.19,1.18]]);
  glazing([[.10,-.63],[.69,-.75],[.56,.13],[.10,.18]]);
  }
  for(let j=0;j<8;j++)part(p,cube,j%3?coal:brass,s*.40,roof(-1.3)+.024,-1.30+j*.05,.081,.019,.021);
  for(let j=0;j<2;j++)part(p,armor,white,s*.59,roof(-1.66)+.02,-1.66-j*.21,.23,.032,.16,-.1);
  for(let j=0;j<7;j++)part(p,cube,dark,s*.99,.463,-1.51+j*.105,.43,.04,.046,0,0,-s*.26);
  beam(p,[s*1.40,-.17,-1.96],[s*.17,-.05,2.38],.065,dark);
 }
 for(let i=-1;i<=1;i++){
  part(p,cone,coal,i*.68,.015,-2.25,.62,.4,.62,Math.PI/2);
  part(p,torus,grey,i*.68,.015,-2.48,.66,.66,.66);
  part(p,cylinder,glow,i*.68,.015,-2.46,.465,.03,.465,Math.PI/2);
 }
 return finish();
}

// Exterior inserts use the same construction units as the wide assembly.
export function habitatModule(index=2){
 const selection=endurance(index);
 return selection;
}
function tile(points){
 const vertices=[];for(let i=1;i<points.length-1;i++)vertices.push(...points[0],...points[i],...points[i+1]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
}
const hullGlass=enamel(0x172930,.52,.18);
export const windowCatch={value:0};
const glaze=hullGlass.onBeforeCompile;
hullGlass.onBeforeCompile=shader=>{
 glaze(shader);
 shader.uniforms.discCatch=windowCatch;
 shader.fragmentShader='uniform float discCatch;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('vec3 x=max(vec3(0),outgoingLight*.92);',`
 vec3 sight=normalize(vViewPosition);
 float edge=pow(1.-abs(dot(normalize(normal),sight)),2.1);
 // Warm disk reflection crosses the glazing facets as the window banks clear the cradle.
 float swept=smoothstep(.09,.56,discCatch-.20*vHull.x+.10*vHull.z);
 float facet=.22*vHull.z-.28*vHull.x;
 float strip=exp(-24.*pow(discCatch-.66+facet,2.));
 outgoingLight+=vec3(.25,.125,.049)*discCatch*swept*(.24+.76*edge);
 outgoingLight+=vec3(.23,.135,.060)*strip*discCatch*(.24+.76*edge);
 outgoingLight+=vec3(.004,.011,.015)+vec3(.025,.050,.068)*edge;
 vec3 x=max(vec3(0),outgoingLight*.92);`);
};
hullGlass.side=T.DoubleSide;
// Separate glazing lets the passing reflection belong to this cockpit alone.
const cockpitGlass=hullGlass.clone();
cockpitGlass.onBeforeCompile=shader=>{
 hullGlass.onBeforeCompile(shader);
 shader.uniforms.portSeconds=portSeconds;
 shader.fragmentShader=portReflectionGLSL+shader.fragmentShader.replace(
  'vec3 sight=normalize(vViewPosition);',
  'vec3 unreflected=outgoingLight;\n vec3 sight=normalize(vViewPosition);'
 ).replace('vec3 x=max(vec3(0),outgoingLight*.92);',`
  float envelope=reflectionEnvelope();
  if(envelope>0.){
   float ribbon=reflectedRibbon(vHull,portSeconds,.225);
   float grazing=.60+.40*edge;
   vec3 darkGlass=unreflected*.43+vec3(.006,.013,.018);
   vec3 discImage=vec3(.62,.30,.10)*ribbon*grazing;
   float settled=smoothstep(.34,1.03,-ribbonDistance(vHull,portSeconds));
   outgoingLight=mix(outgoingLight,mix(darkGlass,outgoingLight,settled)+discImage,envelope);
  }
  vec3 x=max(vec3(0),outgoingLight*.92);`);
};
cockpitGlass.customProgramCacheKey=()=>'lander-window-reflection';
const rubber=enamel(0x262725,.12,.85);rubber.side=T.DoubleSide;
const cockpitRim=rubber.clone();
cockpitRim.userData.portRim=true;
export function lander(closeDetail=false){
 const {part,beam,finish}=assembly(),p=identity;
 const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
 const stations=[[-2.65,1.25,-.48,.49],[-1.62,1.34,-.52,.62],[-1.24,1.31,-.51,.69],[.38,1.18,-.46,.88],[1.52,.99,-.34,.72],[2.40,.76,-.26,.31],[2.68,.53,-.13,.12]];
 put(wedge(stations),white,0,0,0,1,1,1);
 function roof(z){let k=1;while(k<stations.length-1&&z>stations[k][0])k++;
  const a=stations[k-1],b=stations[k];return T.MathUtils.lerp(a[3],b[3],(z-a[0])/(b[0]-a[0]));
 }
 // Gasket and inset glazing follow the changing roof pitch.
 for(const sign of [-1,1])for(let row=0;row<4;row++){
  const z=-.60+row*.51,w=.42-.039*row;
  const cuts=[[[.07,-.12],[.48,-.15],[.51,.04],[.17,.13]],[[.08,-.19],[.46,-.15],[.40,.19],[.10,.12]],[[.055,-.15],[.41,-.13],[.36,.17],[.145,.09]],[[.07,-.17],[.34,-.095],[.26,.10],[.16,.15]]];
  const polygon=cuts[row].map(([x,dz])=>[x,z+dz]);
  for(const [factor,dy,mat] of [[1.15,.021,closeDetail?cockpitRim:rubber],[.94,.026,closeDetail?cockpitGlass:hullGlass]]){
   const points=polygon.map(([x,q])=>{const zz=z+(q-z)*factor;return [sign*(.27+(x-.27)*factor),roof(zz)+dy,zz];});
   put(tile(points),mat,0,0,0,1,1,1);
  }
 }
 for(const s of [-1,1]){
  // Faceted side glazing, latch pockets, door perimeter and recessed radiator throat.
  for(let j=0;j<5;j++){
   const zz=-.55+j*.40,idx=stations.findIndex(a=>a[0]>=zz),lo=stations[idx-1],hi=stations[idx];
   const w=lo[1]+(hi[1]-lo[1])*(zz-lo[0])/(hi[0]-lo[0]);
   const y=roof(zz);
   const pts=[[.66,-.115],[.79,-.095],[.76,.15],[.65,.085]].map(([f,dz])=>[s*w*f,roof(zz+dz)*(1.-(f-.55)*1.0667)+.028,zz+dz]);
   put(tile(pts),hullGlass,0,0,0,1,1,1);
  }
  for(let j=0;j<10;j++){
   const z=-2.30+j*.111;
   put(cube,j%3?grey:brass,s*.48,roof(z)+.028,z,.038,.019,.055);
  }
  for(let j=0;j<6;j++)put(cube,dark,s*.23,roof(-1.82)+.026,-1.82+j*.05,.174,.022,.017,-.1);
  put(armor,ivory,s*.415,roof(-2.03)+.024,-2.03,.26,.036,.32,-.11);
  beam(p,[s*.74,-.26,-2.34],[s*.83,-.27,-1.67],.085,coal);
  put(armor,dark,s*1.24,-.14,-1.07,.33,.60,2.88);
  put(armor,grey,s*1.34,.12,-1.10,.25,.12,2.53);
  for(let j=0;j<20;j++)put(cube,coal,s*1.455,-.08,-2.3+j*.117,.025,.35,.039);
  for(let j=0;j<6;j++)put(armor,grey,s*.87,.50,-2.44+j*.13,.33,.057,.075,0,0,-s*.24);
  put(cube,dark,s*.51,roof(-1.35)+.018,-1.35,.29,.03,.16);
  for(let j=0;j<9;j++)put(cube,coal,s*.52,roof(-.84)+.025,-.84+j*.031,.18,.025,.013);
  beam(p,[s*1.09,-.27,-2.15],[s*.69,-.17,1.97],.105,grey);
  put(wedge([[-1.55,.27,-.13,.14],[-.95,.32,-.15,.17],[1.37,.055,-.035,.08]]),grey,s*1.21,-.27,.44,1,1,1,0,-s*.14);
 }
 if(closeDetail){
  // Conformal flank panels follow each pair of loft stations. Leave the
  // cockpit glass exposed; build depth around it with actual raised sills.
  for(const side of [-1,1]){
   for(let k=0;k<stations.length-1;k++){
    const [za,wa,la,ha]=stations[k],[zb,wb,lb,hb]=stations[k+1];
    const section=(u,f)=>{
     const width=T.MathUtils.lerp(wa,wb,u),z=T.MathUtils.lerp(za,zb,u);
     const high=T.MathUtils.lerp(ha,hb,u),low=T.MathUtils.lerp(la,lb,u);
     return [side*(width*(1.-.147*f)+.010),T.MathUtils.lerp(low+.05,high*.68,f),z];
    };
    for(const [lo,hi] of [[.025,.39],[.415,.965]]){
     const corners=[section(.025,lo),section(.975,lo),section(.975,hi),section(.025,hi)];
     put(tile(side>0?corners.slice().reverse():corners),k%3===1?ivory:grey,0,0,0,1,1,1);
    }
    beam(p,section(.025,.42),section(.974,.42),.030,dark);
   }
   for(let j=0;j<5;j++){
    const z=-1.7+j*.34;
    beam(p,[side*.84,-.24,z],[side*1.22,-.29,z+.11],.065,ivory);
   }
  }
 }
 // Twin inset auxiliary jets and a circular service hatch between them.
 put(armor,grey,0,-.03,-2.62,2.18,.77,.35);
 for(const s of [-1,1]){
  put(armor,coal,s*.68,-.01,-2.82,.68,.51,.14);
  put(armor,grey,s*.68,-.012,-2.895,.54,.33,.038);
  put(armor,glow,s*.68,-.012,-2.917,.458,.238,.018);
  for(const y of [-.071,-.024,.024,.071])put(cube,grey,s*.68,y-.012,-2.930,.452,.007,.012);
 }
 for(const [size,z,m] of [[.61,-2.82,coal],[.54,-2.88,brass],[.49,-2.91,dark],[.38,-2.92,grey]])put(torus,m,0,-.014,z,size,size,size);
 for(let j=0;j<14;j++){const a=j*Math.PI/7;put(sphere,grey,.258*Math.cos(a),-.014+.258*Math.sin(a),-2.935,.034,.034,.028);}
 // A painted maintenance code on the aft deck built from stencil strokes.
 for(let digit=0;digit<2;digit++){
  const strips=digit===0?[0,1,2,3,4,5]:[0,1,6,4,3];
  const bars=[[0,.09,0],[.048,.05,1],[.048,-.05,1],[0,-.09,0],[-.048,-.05,1],[-.048,.05,1],[0,0,0]];
  for(const n of strips){const [x,z,vertical]=bars[n],zz=-2.22+z;
   put(cube,dark,-.18+digit*.145+x,roof(zz)+.028,zz,vertical?.017:.09,.010,vertical?.064:.016,-.095);
  }
 }
 return finish();
}
export function coupling(){
 const {part,beam,finish}=assembly(),p=identity;
 const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
 put(cylinder,grey,0,0,0,.69,3.80,.69);
 for(const s of [-1,1]){
  put(cone,ivory,0,s*1.49,0,.89,.60,.89,s<0?Math.PI:0);
  put(cylinder,dark,0,s*1.03,0,.79,.225,.79);
  put(cylinder,grey,0,s*1.89,0,.92,.19,.92);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;put(cylinder,brass,.39*Math.cos(a),s*1.99,.39*Math.sin(a),.058,.07,.058);
  }
 }
 for(let i=0;i<17;i++)put(cylinder,i%4?grey:ivory,0,-.88+i*.11,0,.704,.023,.704);
 for(let i=0;i<3;i++){const a=i*2.094;beam(p,[.36*Math.cos(a),-1.44,.36*Math.sin(a)],[.36*Math.cos(a),1.44,.36*Math.sin(a)],.046,dark);}
 return finish();
}
export function engineRack(clustered=false,detail=false,integrated=false){
 const {part,beam,finish}=assembly(),p=identity;
 const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
 const hot=new T.MeshBasicMaterial({color:0xfff5d3}),glint=new T.MeshBasicMaterial({color:0xffffff});
 const throats=[];
 function nozzleFace(x,y){
  const ceramic=new T.ShaderMaterial({
   uniforms:{drive:{value:1.},heat:{value:0.}},
   vertexShader:`varying vec2 disc;void main(){disc=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 disc;uniform float drive,heat;
   void main(){
    float r=length(disc),a=atan(disc.y,disc.x);
    float bevel=smoothstep(.78,.96,r),core=1.-smoothstep(.38,1.02,r);
    float wall=.26+.14*cos(a-1.0)+.045*cos(32.*a);
    float mottle=.94+.035*sin(22.*disc.x+8.*disc.y)*sin(17.*disc.y);
    vec3 metal=mix(vec3(.008,.019,.028),vec3(.055,.092,.122),bevel)*(.80+wall);
    vec3 flame=mix(vec3(.87,1.14,1.35),vec3(1.63,.95,.52),heat);
    gl_FragColor=vec4(metal+drive*flame*(core*mottle+bevel*wall),1.);
   }`});
  part(p,new T.CircleGeometry(.5,64),ceramic,x,y,.407,.589,.589,1);
  throats.push(ceramic);
 }
 const centres=clustered?[[-.40,.38],[-.40,-.38],[.39,0]]:[[-.704,0],[0,0],[.704,0]];
 const rackW=clustered?1.84:2.38,rackH=clustered?1.67:1.;
 put(armor,grey,0,0,-.38,rackW,rackH,.91);
 put(cube,coal,0,0,.061,rackW-.17,rackH-.15,.06);
 put(cube,grey,0,.45,.115,2.31,.075,.15);
 for(let j=0;j<16;j++)put(cube,dark,-1.03+j*.136,.508,-.37,.060,.035,.69);
 for(const [x,y] of centres){
  put(cone,grey,x,y,.16,.715,.44,.715,-Math.PI/2);
  put(cylinder,coal,x,y,.39,.622,.025,.622,Math.PI/2);
  put(torus,grey,x,y,.409,.697,.697,.697);
  if(detail)nozzleFace(x,y);
  else {put(cylinder,hot,x,y,.411,.55,.014,.55,Math.PI/2);
  put(cylinder,glint,x,y,.424,.415,.009,.415,Math.PI/2);}
  for(let k=0;k<18;k++){
   const a=k*Math.PI/9;put(cube,grey,x+.283*Math.cos(a),y+.283*Math.sin(a),.423,.042,.016,.021,0,0,a);
  }
  for(let k=0;k<24;k++){const a=k*Math.PI/12;
   beam(p,[x+.31*Math.cos(a),y+.31*Math.sin(a),.366],[x+.26*Math.cos(a+.037),y+.26*Math.sin(a+.037),.117],.014,brass);
  }
 }
 for(const side of [-1,1]){
  put(cube,grey,side*1.14,0,-.11,.074,1.12,.88);
  for(let row=0;row<3;row++)for(let col=0;col<5;col++){
   put(sphere,brass,side*(.92+col*.048),.395-row*.049,.109,.019,.019,.016);
  }
  for(let j=0;j<6;j++)put(cube,coal,side*(.13+j*.12),-.475,-.12,.04,.032,.46);
 }
 if(detail&&clustered&&!integrated){
  // Offset yoke around the nozzle mouths. Its flanges interrupt the lit
  // silhouette and the service looms sit sheltered behind the lips.
  // Terminate the yoke at the engine case, below the adjacent Ranger skin.
  const yoke=new T.Matrix4().makeScale(.75,.39,1);
  yoke.setPosition(0,.32,0);
  part(yoke,armor,dark,.96,1.08,-.49,1.84,1.04,.83,0,.11,-.09);
  for(const z of [-.82,-.18]){
   part(yoke,armor,grey,.95,1.57,z,1.83,.078,.097,0,.11,-.09);
   beam(yoke,[.20,.60,z],[.58,1.44,z],.083,grey);
  }
  for(let j=0;j<3;j++){
   const y=.78+j*.105;
   beam(yoke,[.45,y,-.048],[1.61,y+.08,-.19],.045,grey);
   part(yoke,cube,coal,1.54,y+.07,-.16,.14,.074,.06);
  }
 }
 if(detail&&!clustered){
  const inward=new T.Matrix4().makeRotationZ(Math.PI);
  const support=(g,m,...args)=>part(inward,g,m,...args);
  // Deep boxed engine bearer and paired diagonal compression legs.
  for(const side of [-1,1]){
   const lug=[side*(rackW*.46),-.34,-.47],foot=[side*.29,-2.54,-1.75];
   beam(inward,lug,foot,.32,grey);
   beam(inward,[lug[0],-.30,-.11],[side*.29,-1.98,-1.32],.112,ivory);
   for(let j=0;j<7;j++){
    const u=.18+j*.085;
    support(cylinder,dark,T.MathUtils.lerp(lug[0],foot[0],u),T.MathUtils.lerp(lug[1],foot[1],u),T.MathUtils.lerp(lug[2],foot[2],u),.32,.052,.32,.49,0,-side*.26);
   }
   beam(inward,[side*.29,-2.54,-1.75],[side*.86,-.38,-1.62],.12,dark);
  }
  // Insulated service trunk bolted ahead of the inboard thrust leg.
  beam(inward,[rackW*.50,-.33,-.30],[.63,-2.74,-1.49],.55,grey);
  beam(inward,[rackW*.51,-.14,-.76],[.83,-2.38,-1.84],.21,ivory);
  for(let j=0;j<5;j++){
   const u=.12+j*.16;
   support(cylinder,dark,T.MathUtils.lerp(rackW*.50,.63,u),-.33-2.41*u,-.30-1.19*u,.58,.068,.58,.46,0,-.19);
  }
  support(armor,grey,0,-2.53,-1.72,.95,.28,.43);
  support(cube,coal,0,-.48,-.25,rackW,.08,.86);
 }
 const obj=finish();
 const halos=[];
 const lights=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{power:{value:1},warm:{value:0}},
  vertexShader:`varying vec2 uv0;void main(){uv0=position.xy*2.;vec4 v=modelViewMatrix*vec4(0,0,0,1);v.xy+=position.xy*4.3;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec2 uv0;uniform float power,warm;void main(){float q=dot(uv0,uv0);float h=exp(-q*37.)*.70+exp(-q*7.)*.16+.075*exp(-q*2.);gl_FragColor=vec4(mix(vec3(.56,.83,1.),vec3(1.,.57,.26),warm),power*h*(1.-smoothstep(.45,1.,q)));}`});
 for(const [x,y] of centres){const m=new T.Mesh(new T.PlaneGeometry(),detail?lights.clone():lights);halos.push(m.material);m.position.set(x,y,.44);obj.add(m);}
 obj.userData.power=(v,w,shutdown=0)=>{hot.color.setRGB(.044+v*1.4,.043+v*1.33,.037+v*1.23);glint.color.setRGB(.037+v*2.1,.036+v*2.1,.032+v*1.95);if(detail){
   throats.forEach((m,j)=>{m.uniforms.drive.value=v*(1.-T.MathUtils.smoothstep(shutdown,.51+j*.093,.67+j*.093));m.uniforms.heat.value=w;});
  }
  halos.forEach((halo,j)=>{
   halo.uniforms.power.value=detail?.31*throats[j].uniforms.drive.value:v;
   halo.uniforms.warm.value=w;
  });};
 return obj;
}

// Articulated mating beams keep foreground inserts connected during the move.
// End shoes, telescoping sleeves and tie rods lie on a common load path.
export function dockingBeam(){
 const {part,beam,finish}=assembly(),p=identity;
 const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
 put(armor,grey,0,.5,0,.54,.92,.44);
 for(const s of [-1,1]){
  put(cube,ivory,s*.235,.49,.214,.057,.88,.065);
  for(let i=0;i<5;i++)put(cube,dark,s*.16,.19+i*.152,.228,.15,.046,.022);
  beam(p,[s*.29,.07,-.23],[s*.29,.93,-.23],.063,grey);
 }
 for(const y of [.05,.95]){put(armor,dark,0,y,0,.73,.10,.63);put(jointPin,grey,0,y,0,.84,.073,.55);}
 return finish();
}

export function landingDeck(closeDetail=false){
 const {part,beam,finish}=assembly(),p=identity;
 const put=(g,m,x,y,z,w,h,d,...r)=>part(p,g,m,x,y,z,w,h,d,...r);
 put(wedge([[-4.31,1.62,-.42,-.09],[-3.42,1.64,-.43,-.02],[-2.13,1.32,-.48,.03],[-1.75,1.22,-.34,.06]]),grey,0,0,0,1,1,1);
 for(const s of [-1,1]){
  put(armor,ivory,s*.61,.035,-2.90,1.12,.049,1.28,-.076);
  put(wedge([[-3.63,.29,-.10,.07],[-2.28,.52,-.085,.115],[1.27,.04,-.025,.04]]),dark,s*1.27,-.08,-.06,1,1,1,0,-s*.19);
  // Twin rectangular landing girders tuck under the faceted nose.
  put(armor,dark,s*1.02,-.48,1.07,.55,.39,1.21,-.13);
  put(armor,grey,s*1.13,-1.05,1.38,.39,1.34,.51,-.20,0,s*.13);
  put(armor,coal,s*1.24,-1.75,1.60,.48,.37,.73,-.17);
  beam(p,[s*.92,-.37,.53],[s*1.23,-1.56,1.43],.13,grey);
 }
 if(closeDetail){
  // Aft cradle seen along its length in the grazing views. Recessed
  // service channel separates the removable panels of the upper deck.
  put(wedge([[-4.79,1.36,-.15,.08],[-4.58,1.52,-.23,.16],[-3.22,1.56,-.40,.30],[-2.83,1.36,-.38,.35]]),dark,0,.73,0,1,1,1);
  for(const s of [-1,1]){
   for(let j=0;j<6;j++){
    const z=-4.65+j*.314,h=.85+.104*(z+4.65);
    put(cube,j%4===1?ivory:grey,s*.74,h,z,1.37,.036,.295,-.102);
    put(cube,dark,s*.83,h+.020,z-.163,.53,.007,.015,-.059);
    for(const x of [.11,1.34])put(cylinder,coal,s*x,h+.023,z+.16,.029,.010,.029);
   }
   beam(p,[s*1.36,.68,-4.75],[s*1.48,.74,-3.0],.10,grey);
   for(let j=0;j<4;j++){
    const z=-4.6+j*.4;
    beam(p,[s*1.35,.67,z],[s*1.21,-.06,z+.34],.094,ivory);
   }
  }
 }
 return finish();
}

// Pressurised service bay with a chamfered shoulder and recessed access hatch.
export function serviceBay(){
 const {part,beam,finish}=assembly(),p=identity;
 const stations=[[-1.05,.87,-.70,.58],[-.77,1.17,-.85,.77],[.64,1.13,-.8,.71],[1.01,.90,-.60,.55]];
 part(p,wedge(stations),grey,0,0,0,1,1,1);
 for(const s of [-1,1]){
  part(p,armor,dark,s*.82,.30,.82,.31,.42,.22);
  part(p,armor,ivory,s*.51,.774,-.05,.88,.045,1.23);
  for(let j=0;j<13;j++)part(p,cube,coal,s*.57,.81,-.54+j*.078,.51,.025,.032);
  for(let j=0;j<3;j++)beam(p,[s*1.12,-.51+j*.074,-.71],[s*1.11,-.49+j*.074,.64],.035,brass);
  part(p,armor,coal,s*1.12,-.1,-.04,.115,.54,.83);
 }
 part(p,armor,grey,0,-.06,1.005,1.25,.87,.10);
 part(p,torus,dark,0,-.06,1.079,.58,.58,.58);
 part(p,cylinder,grey,0,-.06,1.078,.43,.037,.43,Math.PI/2);
 return finish();
}

export {assembly,identity,armor,cube,cylinder,torus,ivory,white,grey,dark,coal,brass};
