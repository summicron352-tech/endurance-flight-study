import * as T from 'three';
import shape from './foredeck-shape.json';

// Cross-sections, glazing footprints and strake ordinates in vehicle coordinates.
const {stations,windows,fin}=shape;
function dimensions(z){
 const i=Math.max(1,stations.findIndex(s=>s[0]>=z));
 const a=stations[i-1],b=stations[i],f=T.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1);
 return a.map((v,j)=>T.MathUtils.lerp(v,b[j],f));
}
function roof(x,z,lift=0){
 const [,w,,h]=dimensions(z);
 return [x,h-(.30+.50*h)*(x/w)**2+lift,z];
}
const alloy=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
// The glass is inset into the curved skin. Signed distances keep the gasket
// and weathering attached to its footprint even at the grazing camera angle.
function paintSkin(material){
 const loops=windows.map(poly=>poly.map(([x,z])=>'vec2('+x.toFixed(6)+','+z.toFixed(6)+')'));
 const edges=loops.map(points=>'{float side=1.,dist=1e2;'+points.map((a,i)=>{
  const b=points[(i+1)%points.length];
  return `edgeDistance(q,${a},${b},side,dist);`;
 }).join('')+'pane=min(pane,side*sqrt(dist));}').join('\n');
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 localHull;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalHull=position;');
  shader.fragmentShader=`varying vec3 localHull;
   float slotHash(vec2 p){return fract(sin(dot(p,vec2(27.71,84.43)))*43758.5);}
   void edgeDistance(vec2 p,vec2 a,vec2 b,inout float signD,inout float d){
    vec2 ba=b-a,pa=p-a,e=pa-ba*clamp(dot(pa,ba)/max(1e-9,dot(ba,ba)),0.,1.);
    d=min(d,dot(e,e));
    if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)signD=-signD;
   }\n`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 q=vec2(-abs(localHull.x),localHull.z);
    float pane=1e2; ${edges}
    float aa=clamp(fwidth(pane),.00025,.004);
    float gasket=1.-smoothstep(-aa,aa,pane-.003);
    float glass=1.-smoothstep(-aa,aa,pane+.013);
    vec2 st=vec2(q.x+.22*q.y,q.y)*vec2(2.4,1.38);
    st.y+=mod(floor(st.x),2.)*.42;
    vec2 seam=min(fract(st),1.-fract(st));
    vec2 lines=1.-smoothstep(vec2(.0009),.003+fwidth(st),seam);
    float fleck=slotHash(floor(q*650.));
    float grime=slotHash(floor(q*29.));
    float pin=exp(-110.*length(fract(st*vec2(10.,6.))-.14))*step(min(seam.x,seam.y),.018);
    diffuseColor.rgb*=vec3(1.+.032*(grime-.5),1.,.99)*(.985-.38*pin);
    vec2 plate=abs(q-vec2(-.806,-1.804));
    float tag=1.-smoothstep(.987,1.02,max(plate.x/.024,plate.y/.043));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.265,.165),tag*.82);
    float seamLine=max(lines.x,lines.y);
    diffuseColor.rgb*=.961+.04*slotHash(floor(st))+.033*(fleck-.50);
    diffuseColor.rgb*=1.-.41*seamLine;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.049,.047)*(.83+.30*fleck),gasket);
    float glint=exp(-abs(pane+.014)*230.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.023,.030)+vec3(.020,.024,.026)*glint,glass);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.19,glass);');
 };
}
export function foredeck(){
 const root=new T.Group();
 const skin=alloy(0xc8c4b4,.34,.66),wing=alloy(0x8d8d80,.44,.62);
 const shade=alloy(0x25303a,.42,.56);
 paintSkin(skin);
 wing.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 plateP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplateP=position;');
  shader.fragmentShader='varying vec3 plateP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 plate=vec2(plateP.x,plateP.z)*vec2(6.,5.);
   vec2 ed=min(fract(plate),1.-fract(plate));
   float seam=1.-smoothstep(.004,.019+fwidth(ed.x),min(ed.x,ed.y));
   float grain=fract(sin(dot(floor(plateP.xz*760.),vec2(45.21,37.03)))*41567.7);
   float pin=1.-smoothstep(.012,.029,length(fract(plate*vec2(3.,2.))-.09));
   diffuseColor.rgb*=.87+.18*grain-.36*seam-.38*pin;
  `);
 };
 
 function surface(name,mat,verts){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3));g.computeVertexNormals();
  if(mat===skin){
   const attr=g.attributes.normal,eps=.0007;
   for(let j=0;j<verts.length;j++){
    const [x,,z]=verts[j],zx=Math.max(stations[0][0]+.001,Math.min(stations.at(-1)[0]-.001,z));
    const dx=(roof(x+eps,zx)[1]-roof(x-eps,zx)[1])/(2*eps);
    const dz=(roof(x,zx+eps)[1]-roof(x,zx-eps)[1])/(2*eps);
    const normal=new T.Vector3(-dx,1,-dz).normalize();attr.setXYZ(j,normal.x,normal.y,normal.z);
   }
  }
  const obj=new T.Mesh(g,mat);obj.name=name;obj.receiveShadow=true;obj.castShadow=true;root.add(obj);
 }
 function quad(out,a,b,c,d){out.push(a,b,d,b,c,d);}
 const top=[],base=[],underside=[];
 function section(s,x){return roof(x*s[1],s[0]);}
 for(let i=1;i<stations.length;i++){
  const a=stations[i-1],b=stations[i];
  for(let j=0;j<40;j++){
   const u=j/20-1,v=(j+1)/20-1;
   quad(top,section(a,v),section(a,u),section(b,u),section(b,v));
  }
  for(const sign of [-1,1]){
   const low=s=>[sign*s[1]*.92,s[2],s[0]];
   quad(base,section(a,sign),section(b,sign),low(b),low(a));
  }
  quad(underside,[-a[1]*.92,a[2],a[0]],[a[1]*.92,a[2],a[0]],[b[1]*.92,b[2],b[0]],[-b[1]*.92,b[2],b[0]]);
 }
 for(const s of [stations[0],stations.at(-1)]){
  for(let j=0;j<24;j++){
   const u=j/12-1,v=(j+1)/12-1;
   quad(base,section(s,u),section(s,v),[v*s[1]*.92,s[2],s[0]],[u*s[1]*.92,s[2],s[0]]);
  }
 }
 surface('Cambered fuselage',skin,top);surface('Chines and bulkheads',wing,base);surface('Belly',shade,underside);
 {
  const outer=[],tiles=[];
  const V=(rail,i)=>{
   const point=new T.Vector3(...fin[rail][i]);
   point.y=Math.max(point.y,roof(point.x,point.z)[1]+.018);
   return point;
  };

  for(let i=1;i<fin[0].length;i++){
   const a=V(0,i-1),b=V(0,i),c=V(1,i),d=V(1,i-1),e=V(2,i),f=V(2,i-1);
   quad(outer,a.toArray(),b.toArray(),c.toArray(),d.toArray());
   
   quad(tiles,d.toArray(),c.toArray(),e.toArray(),f.toArray());
  }
  surface('Recessed outer strake',shade,outer);surface('Strake wear plates',wing,tiles);
 }
 return root;
}
