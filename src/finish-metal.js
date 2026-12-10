import * as T from 'three';
import {portSeconds,portReflectionGLSL} from './port-reflection.js';

// Three barycentric edge distances, with coplanar triangulation seams excluded.
// The same object-space distances travel with the ship through every camera.
const creased=new WeakMap();
function edgeGeometry(source){
 if(creased.has(source))return creased.get(source);
 const g=source.index?source.toNonIndexed():source.clone();
 const points=g.attributes.position,faces=[],edges=new Map(),out=new Float32Array(points.count*3);
 const ids=[];
 for(let i=0;i<points.count;i++)ids.push([points.getX(i),points.getY(i),points.getZ(i)].map(v=>Math.round(v*100000)).join(','));
 for(let i=0;i<points.count;i+=3){
  const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(points,i+j));
  const cross=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
  const area=cross.length(),normal=cross.normalize(),face=[];
  for(let j=0;j<3;j++){
   const a=(j+1)%3,b=(j+2)%3,ka=ids[i+a],kb=ids[i+b],key=ka<kb?ka+'|'+kb:kb+'|'+ka;
   if(!edges.has(key))edges.set(key,[]);
   edges.get(key).push(normal);face.push([key,area/Math.max(1e-8,v[a].distanceTo(v[b]))]);
  }
  faces.push(face);
 }
 faces.forEach((face,f)=>face.forEach(([key,h],j)=>{
  const normals=edges.get(key),sharp=normals.length===1||normals.some(n=>n.dot(normals[0])<.90);
  for(let k=0;k<3;k++)out[(3*f+k)*3+j]=sharp?(j===k?h:0):10;
 }));
 g.setAttribute('creaseDistance',new T.BufferAttribute(out,3));creased.set(source,g);return g;
}
const noiseFunctions=`
 float hullHash(vec2 v){vec3 q=fract(v.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
 float hullNoise(vec2 v){vec2 a=floor(v),u=fract(v);u=u*u*(3.-2.*u);
 return mix(mix(hullHash(a),hullHash(a+vec2(1.,0.)),u.x),mix(hullHash(a+vec2(0.,1.)),hullHash(a+1.),u.x),u.y);}
`;
function weathered(base,structural){
 const m=base.clone(),glazing=base.roughness<.28;
 if(glazing)return base;
 m.name=structural?'Oxidised support':(m.name||'Painted alloy');
 if(structural){m.color.multiplyScalar(.32);m.metalness=.42;m.roughness=.71;}
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 alloyPoint;\nattribute vec3 creaseDistance;varying vec3 alloyCrease;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   alloyCrease=creaseDistance;alloyPoint=position;
   #ifdef USE_INSTANCING
   alloyPoint=(instanceMatrix*vec4(position,1.)).xyz;
   #endif`);
  shader.fragmentShader='varying vec3 alloyPoint;varying vec3 alloyCrease;\n'+noiseFunctions+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 Np=abs(normalize(cross(dFdx(alloyPoint),dFdy(alloyPoint))));
   vec2 q=Np.z>max(Np.x,Np.y)?alloyPoint.xy:(Np.x>Np.y?alloyPoint.yz:alloyPoint.xz);
   vec2 panel=q*vec2(1.9,2.85);
   float row=floor(panel.y),rowKey=hullHash(vec2(row,5.91));
   panel.x=panel.x*(.67+.7*rowKey)+rowKey*5.;
   vec2 id=floor(panel),u=fract(panel),aa=max(fwidth(q)*3.,vec2(.002));
   vec2 edge=min(u,1.-u);
   float seam=1.-min(smoothstep(.004,.008+aa.x,edge.x),smoothstep(.003,.006+aa.y,edge.y));
   float salt=hullNoise(q*19.+vec2(4.7,8.3)),patina=hullNoise(q*2.9+7.);
   float crease=min(alloyCrease.x,min(alloyCrease.y,alloyCrease.z));
   float bevel=1.-smoothstep(.0015,.011+min(fwidth(crease),.005),crease);
   float lip=1.-smoothstep(.003,.019,min(edge.x,edge.y));
   float scratches=hullNoise(vec2(q.x*19.+q.y*4.,q.y*125.));
   float coverage=1.-smoothstep(.025,.12,max(aa.x,aa.y));
   float wear=coverage*clamp(bevel*.67*smoothstep(.38,.69,salt)+lip*.23*smoothstep(.51,.75,salt)
            +.11*smoothstep(.81,.93,scratches)*smoothstep(.48,.68,patina),0.,.74);
   diffuseColor.rgb*=mix(.92,1.025,patina)*(.97+.05*hullHash(id+3.8))*(1.-.16*seam*coverage);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.25,.23),wear*.16);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(clamp(roughnessFactor+.14*(patina-.50),.36,.87),.205,wear);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,.85,wear);')
    .replace('#include <opaque_fragment>',`
     #if NUM_DIR_LIGHTS > 0
     vec3 viewDir=normalize(vViewPosition),source=directionalLights[0].direction;
     vec3 halfway=normalize(source+viewDir);
     float glint=pow(max(0.,dot(normal,halfway)),32.)*smoothstep(-.01,.26,dot(normal,source));
     outgoingLight+=min(directionalLights[0].color,vec3(2.5))*glint*wear*.25;
     #endif
     vec3 x=max(outgoingLight*.92,vec3(0.));
     outgoingLight=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
     #include <opaque_fragment>`);
 };
 if(base.userData.portRim){
  const metal=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
   metal(shader);shader.uniforms.portSeconds=portSeconds;
   shader.fragmentShader=portReflectionGLSL+shader.fragmentShader.replace(
    'vec3 x=max(outgoingLight*.92,vec3(0.));',
    `float rimLight=reflectionEnvelope()*reflectedRibbon(alloyPoint,portSeconds+.185,.29);
     outgoingLight+=vec3(.88,.44,.14)*rimLight;
     vec3 x=max(outgoingLight*.92,vec3(0.));`);
  };
 }
 m.customProgramCacheKey=()=>base.userData.portRim?'alloy-port-rim':'alloy-wear-v1';return m;
}
export function finishVehicle(ship){
 const cache=[new Map(),new Map()];
 ship.traverse(node=>{
  if(!node.material?.isMeshStandardMaterial)return;
  let part=node.parent;
  while(part&&part!==ship&&!part.userData.bearer)part=part.parent;
  const structural=Boolean(part?.userData.bearer),map=cache[Number(structural)],base=node.material;
  if(!map.has(base))map.set(base,weathered(base,structural));
  node.material=map.get(base);
  if(node.material!==base)node.geometry=edgeGeometry(node.geometry);
 });
}
