import * as T from 'three';
import {finishMap} from './drop-lander.js';
import profile from './coaming.json';

// Frame, optical centre, magnification, and attitude of the distant wheel.
export const wheelPass=[[0.0,0.480964,0.305971,0.029909,18.0,168.0,-11.0],
 [5.0,0.523923,0.254945,0.025682,18.8,167.45,-9.0],
 [10.0,0.551987,0.271686,0.022106,19.6,166.9,-7.0],
 [15.0,0.597839,0.242789,0.018855,20.4,166.35,-5.0],
 [20.0,0.633216,0.248816,0.016905,21.2,165.8,-3.0],
 [25.0,0.674067,0.218523,0.015279,22.0,165.25,-1.0],
 [30.0,0.697613,0.240044,0.013654,22.8,164.7,1.0],
 [35.0,0.723265,0.25853,0.012679,23.6,164.15,3.0],
 [40.0,0.764453,0.20706,0.012028,24.4,163.6,5.0],
 [45.0,0.786713,0.189882,0.011703,25.2,163.05,7.0],
 [50.0,0.817886,0.13475,0.011703,26.0,162.5,9.0],
 [54.0,0.857471,0.097224,0.011378,26.64,162.06,10.6],
 [56.0,0.882089,0.079898,0.011378,26.96,161.84,11.4],
 [60.0,0.914809,0.020626,0.011703,27.6,161.4,13.0],
 [64.0,0.960854,-0.044408,0.011378,28.24,160.96,14.6],
 [68.0,1.008896,-0.155581,0.011378,28.88,160.52,16.2],
 [85.0,1.129452,-0.22331,0.010403,28.88,160.52,16.2],
 [108.0,1.296781,-0.332137,0.009103,28.88,160.52,16.2]];

// The near-camera trim sits on the actual Ranger shell. Its vertices and grain
// are in the same hull coordinates as the aft lip and individual cabin windows.
export function fitCoaming(ranger){
 const m=(color,roughness,metalness)=>new T.MeshStandardMaterial({
  color,roughness,metalness,map:finishMap,side:T.DoubleSide
 });
 const recess=m(0x273337,.69,.23),face=m(0xb8b6ac,.65,.32);
 
 const trim=new T.Group();trim.name='Onboard camera coaming';ranger.add(trim);
 function strip(rows,k,mat){
  const pos=[],uv=[];
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i];
   for(const p of [a[k],b[k],a[k+1],a[k+1],b[k],b[k+1]]){
    pos.push(...p);uv.push(p[0]*2.3,p[2]*2.3);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  trim.add(new T.Mesh(g,mat));
 }
 // Etched wear plates along the raised rail; the dark reveal stays in its lee.
 for(const mat of [face,recess]){
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 railPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrailPos=position;');
   s.fragmentShader='varying vec3 railPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 u=railPos.xz*vec2(4.1,8.0); u.y+=.34*mod(floor(u.x),2.);
    vec2 edge=min(fract(u),1.-fract(u));
    vec2 seam=1.-smoothstep(vec2(.001),.003+fwidth(u),edge);
    float grit=fract(sin(dot(floor(railPos.xz*2400.),vec2(12.7,63.3)))*4758.1);
    diffuseColor.rgb*=1.-.25*max(seam.x,seam.y)+.062*(grit-.5);
   `);
  };
 }
 strip(profile.sections,0,recess);strip(profile.sections,1,face);
 fitCabinSkin(ranger,trim);
 // The close skin contains its own optical-resolution versions of the same
 // apertures. The original glazing remains on the shared departure model.
 ranger.getObjectByName('Pressure cabin, glazing and dorsal panels').visible=false;
}

// Optical survey of the visible pressure-skin patch. Each vertex is placed in
// ship coordinates and seated against the model's existing thermal belt.
function fitCabinSkin(ranger,trim){
 const c=profile.camera,eye=new T.Vector3(...c.eye),basis=new T.Matrix3().set(...c.rotation);
 const inverse=basis.clone().transpose(),caster=new T.Raycaster(),dir=new T.Vector3();
 const underlying=[];
 ranger.traverse(n=>{if(n.isMesh&&n.parent!==trim)underlying.push(n);});
 ranger.updateMatrixWorld(true);
 const project=p=>{
  const v=new T.Vector3(...p).sub(eye).applyMatrix3(inverse);
  return [384-c.focal*v.x/v.z,216+c.focal*v.y/v.z];
 };
 const skyline=[[208,128],[248,122],[285,120],[350,119],[408,118],[451,116],
  [475,111],[530,94],[580,82],[638,70],[701,59],[765,52],[845,43],[1024,33]];
 function upper(x){
  let i=1;while(i+1<skyline.length&&skyline[i][0]<x)i++;
  const [a,b]=[skyline[i-1],skyline[i]];
  return T.MathUtils.lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));
 }
 const skin=new T.MeshStandardMaterial({color:0xd2cfc0,roughness:.59,metalness:.22,side:T.DoubleSide});
 const pos=[],uv=[],indices=[],cols=50;
 for(let i=0;i<profile.sections.length;i++){
  const edge=profile.sections[i][2],[u,v]=project(edge);
  for(let j=0;j<=cols;j++){
   const x=T.MathUtils.lerp(u,1040,j/cols);
   const y=upper(x)+(v-upper(u))*(1-.035*j/cols);
   dir.set((x-384)/c.focal,(216-y)/c.focal,-1).applyMatrix3(basis).normalize();
   const station=(edge[0]-eye.x)/dir.x;
   caster.set(eye,dir);caster.far=station+.06;
   const hit=caster.intersectObjects(underlying,false)[0];
   const depth=hit?Math.min(station,hit.distance-.014):station;
   pos.push(...eye.clone().addScaledVector(dir,depth).toArray());
   uv.push(x/432,y/432);
   if(i&&j){
    const b=i*(cols+1)+j,a=b-cols-1;
    indices.push(a-1,b-1,b,a-1,b,a);
   }
  }
 }
 const g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const mesh=new T.Mesh(g,skin);mesh.name='Dorsal window surrounds and inboard pressure skin';trim.add(mesh);
 const glazing=[
  [[475,213],[482,201],[518,178],[589,132],[657,89],[702,65],[731,61],[767,61],[809,62],[804,169],[761,197],[708,221],[655,235],[627,234]],
  [[358,197],[385,181],[425,157],[464,146],[519,134],[511,146],[467,179],[426,204],[377,219],[357,219]],
  [[295,204],[301,194],[356,169],[401,151],[430,139],[418,149],[368,173],[319,199]],
  [[305,170],[306,166],[356,155],[397,153],[386,156],[341,162]]];
 const edges=glazing.map(loop=>'{float d=1e6,s=1.;'+loop.map(([x,y],i)=>{
  const [u,v]=loop[(i+1)%loop.length];return `edge(uvp,vec2(${x}.,${y}.),vec2(${u}.,${v}.),d,s);`;
 }).join('')+'pane=min(pane,s*sqrt(d));}').join('\n');
 const axis=j=>'vec3('+[j,j+3,j+6].map(i=>c.rotation[i].toFixed(9)).join(',')+')';
 const origin='vec3('+c.eye.map(n=>n.toFixed(9)).join(',')+')';
 skin.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 patchUV;varying vec3 plating;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npatchUV=uv;plating=position;');
  s.fragmentShader=`varying vec2 patchUV;varying vec3 plating;
   float noiseP(vec2 p){return fract(sin(dot(p,vec2(27.71,84.43)))*43758.5);}
   void edge(vec2 p,vec2 a,vec2 b,inout float d,inout float s){
    vec2 v=b-a,w=p-a;vec2 n=w-v*clamp(dot(v,w)/dot(v,v),0.,1.);
    d=min(d,dot(n,n));if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)s=-s;
   }\n`+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 sight=plating-${origin};
   vec2 uvp=vec2(384.,216.)+${c.focal.toFixed(8)}*vec2(dot(sight,${axis(0)}),-dot(sight,${axis(1)}))/-dot(sight,${axis(2)});float pane=1e6; ${edges}
   float aa=max(.3,fwidth(pane)),rim=1.-smoothstep(-aa,aa,pane);
   float gasket=max(1.15,clamp((uvp.x-270.)*.018,0.,7.));
   float glass=1.-smoothstep(-aa,aa,pane+gasket);
   vec2 p=plating.xz,st=vec2(p.x*.93+p.y*.16,p.y-.12*p.x)*vec2(5.5,4.3);
   st.y+=.41*mod(floor(st.x),2.);
   vec2 ed=min(fract(st),1.-fract(st));
   vec2 seam=1.-smoothstep(vec2(.0008),.003+fwidth(st),ed);
   float speck=noiseP(floor(p*2000.)),patina=noiseP(floor(p*73.));
   diffuseColor.rgb*=.97+.025*patina+.035*(speck-.5)-.26*max(seam.x,seam.y);
   vec2 tag=abs(uvp-vec2(322.,234.));float decal=1.-smoothstep(.87,1.,tag.x/12.+tag.y/9.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.183,.093),decal*.66);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.038,.044)*(.63+.63*speck),rim);
   float bevel=exp(-abs(pane+gasket+1.)*.34);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.027,.040)*(1.+.20*sin(uvp.y*.036+uvp.x*.013))+bevel*vec3(.022,.027,.029),glass);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.235,glass);');
 };
}
