import * as T from 'three';
import layout from './nozzle-pass.json';

// Local shooting coordinates are measured on the 768 x 432 gate at frame 25.
// Depth increases toward the port. This insert uses the flight model for the
// Ranger and close-range geometry for the two sides of the propulsion bay.
const point=(x,y,z=0)=>new T.Vector3(x-384,216-y,z);
function alloyPattern(){
 const c=document.createElement('canvas');c.width=768;c.height=512;
 const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);
 let seed=79337;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
  const i=4*(y*c.width+x),k=212+21*rand()+4*Math.sin(x*.032+Math.sin(y*.011));
  im.data.set([k,k,k,255],i);
 }
 ctx.putImageData(im,0,0);
 for(let row=0;row<5;row++)for(let col=-1;col<5;col++){
  const x=col*188+(row%2)*71,y=row*102,w=185,h=99;
  ctx.fillStyle='rgba(25,31,34,'+(.015+.08*rand())+')';ctx.fillRect(x,y,w,h);
  ctx.lineWidth=1.3;ctx.strokeStyle='rgba(24,29,32,.58)';ctx.strokeRect(x,y,w,h);
  ctx.strokeStyle='rgba(255,255,250,.42)';ctx.strokeRect(x+2,y+2,w-4,h-4);
  for(let n=0;n<8;n++){
   ctx.fillStyle='rgba(25,29,29,.58)';ctx.fillRect(x+5+25*n,y+5,2.4,2.4);
   ctx.fillRect(x+5+25*n,y+h-5,2.4,2.4);
  }
 }
 for(let n=0;n<480;n++){
  ctx.fillStyle='rgba(48,44,38,'+(.05+.13*rand())+')';
  ctx.fillRect(rand()*768,rand()*512,.8+rand()*1.7,2+rand()**3*22);
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
const vert='varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const noise=`
 float h(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
`;
export function makeNozzlePass(ranger){
 const scene=new T.Scene(),set=new T.Group();scene.add(set);
 const camera=new T.OrthographicCamera(-384,384,216,-216,1,4000);camera.position.z=2000;
 const texture=alloyPattern(),materials=new Map();
 function finish(color,plated=true){
  const key=color+'-'+plated;
  if(!materials.has(key)){
   const m=new T.MeshBasicMaterial({color,map:plated?texture:null,side:T.DoubleSide,vertexColors:true});
   if(plated)m.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec2 panelSite;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n panelSite=position.xy;');
    sh.fragmentShader='varying vec2 panelSite;\n'+noise+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=panelSite;
      float dust=.46*n(p*.028)+.28*n(p*.13+4.)+.18*n(p*.43)+.08*n(p*.97);
      float streak=n(vec2(p.x*.25+p.y*.04,p.y*.015));
      diffuseColor.rgb*=.64+.70*dust+.13*streak;
      diffuseColor.rgb+=vec3(.009,.012,.010)*smoothstep(.62,.82,dust)*smoothstep(.20,.90,streak);
    `);
   };
   materials.set(key,m);
  }
  return materials.get(key);
 }
 function quad(corners,color,plated=true){
  const pos=corners.map(p=>point(...p)),geo=new T.BufferGeometry().setFromPoints(pos);
  const tint=[.91,1.035,.96,.77];
  geo.setAttribute('color',new T.Float32BufferAttribute(tint.flatMap(v=>[v,v,v]),3));
  geo.setIndex([0,1,2,0,2,3]);geo.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));geo.computeVertexNormals();
  const m=new T.Mesh(geo,finish(color,plated));set.add(m);return m;
 }
 function section(corners,u0,v0,u1,v1,color,lift=2.1){
  const at=(u,v)=>corners[0].map((_,i)=>(1-v)*((1-u)*corners[0][i]+u*corners[1][i])+v*((1-u)*corners[3][i]+u*corners[2][i])+(i===2?lift:0));
  return quad([at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)],color);
 }
 function pipe(a,b,r,color,r2=r){
  const p=point(...a),q=point(...b),v=q.clone().sub(p);
  const mat=new T.MeshStandardMaterial({color,roughness:.67,metalness:.24});
  const m=new T.Mesh(new T.CylinderGeometry(r2,r,v.length(),24),mat);
  m.position.copy(p).lerp(q,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());set.add(m);return m;
 }
 function flangeRun(a,b,r,shade=0x898b7b){
  pipe(a,b,r,shade);
  for(const t of [.045,.13,.77,.89]){
   const at=v=>a.map((x,i)=>T.MathUtils.lerp(x,b[i],v));
   pipe(at(t),at(t+.044),r*1.065,0x444c4a);
  }
 }
 // The grazing disc and curved shadow sit well behind all of the hardware.
 const back=new T.ShaderMaterial({vertexShader:vert,depthWrite:false,uniforms:{time:{value:0}},fragmentShader:`
 varying vec2 st;uniform float time;${noise}
 void main(){vec2 p=vec2(-650.+st.x*2150.,1150.-st.y*1750.);
  float lower=p.y-(582.-.50*p.x-.00012*p.x*p.x);
  float upper=p.x-(346.+.53*p.y-.00015*p.y*p.y);
  float dist=max(lower,upper);float edge=smoothstep(-3.,7.,dist);
  vec2 drift=vec2(.045*time,-.016*time);
  float gas=.55*n(vec2((p.x+p.y)*.007,(p.y+.28*p.x)*.048)+drift)+.30*n(vec2(p.x*.027,(p.y+.38*p.x)*.10)+drift)+.15*n(p*.05);
  vec3 hot=mix(vec3(.89,.55,.23),vec3(1.9,1.31,.68),gas);
  float inner=exp(-abs(dist)*.047);vec3 dark=vec3(.0014,.0036,.0025)+vec3(.12,.05,.025)*exp(min(0.,dist)*.042);
  gl_FragColor=vec4(mix(dark,hot,edge)+vec3(.58,.29,.16)*inner,1.);
 }`});
 const sky=new T.Mesh(new T.PlaneGeometry(2150,1750),back);sky.position.copy(point(425,275,-1200));set.add(sky);
 // Receding service modules and the far side of the docking passage.
 const fromLast=([x,y,z])=>[.988*x-.032*y+80.4,.032*x+.988*y+241.0,z];
 function lowerPanel(pts,color){const wall=pts.map(fromLast);quad(wall,color);return wall;}
 const lowerBay=lowerPanel([[315,292,-260],[394,273,-257],[725,465,-248],[420,480,-256]],0x879084);
 lowerPanel([[315,292,-263],[371,375,-276],[406,466,-265],[420,480,-256]],0x48514d);
 const channel=lowerPanel([[355,286,-233],[388,279,-217],[561,444,-216],[480,435,-215]],0x354444);
 for(let i=0;i<18;i++){
  const u=(i*7%19)/20,v=(i*3%17)/25;
  section(channel,u,v,u+.045,v+.18,i%3===0?0x919488:0x55615e,3);
 }
 for(let i=0;i<4;i++){
  const x=286+i*36,y=309+i*41,z=-196+i*2;
  const q=lowerPanel([[x-20,y+2,z],[x+12,y-17,z+4],[x+48,y+18,z+3],[x+2,y+41,z]],i%2?0x97998a:0x807d70);
  lowerPanel([[x+2,y+41,z],[x+48,y+18,z+3],[x+42,y+38,z-6],[x+10,y+52,z-7]],0x474e48);
  section(q,.15,.23,.44,.74,0x454e4b);section(q,.52,.18,.91,.37,0x585e54);
  for(let j=0;j<4;j++)section(q,.54,.19+j*.04,.88,.204+j*.04,0xaba995,4.);
 }
 for(let i=0;i<8;i++){
  const x=i*3.1;
  conduit([[367+x,287,-207],[398+x,302,-205],[420+x,333,-205],[439+x,342,-205],[476+x,391,-204]].map(fromLast),.8,0x939d93);
 }
 flangeRun([218,508,-250],[410,367,-250],20);
 const strut=[[151,399,-100],[342,314,-100],[388,354,-92],[190,451,-92]];
 quad(strut,0x262f30);
 quad([[155,397,-100],[190,451,-92],[182,454,-109],[149,400,-110]],0x686f64);
 quad([[209,434,-108],[251,399,-108],[303,376,-116],[252,446,-118]],0x454c46);section(strut,.02,.75,.98,.89,0x62665d);
 // The strut carries a flared root casting into the casing, with a rib below.
 quad([[311,334,-108],[353,238,-107],[405,343,-105],[378,367,-103]],0x263437);
 quad([[310,334,-108],[365,311,-104],[390,341,-100],[346,363,-103]],0x344144);
 const ship=ranger.clone(true);ship.visible=true;ship.quaternion.fromArray(layout.ranger.rotation);
 ship.scale.setScalar(layout.ranger.scale);ship.position.copy(point(...layout.ranger.centre,-95));set.add(ship);
 // Port wall behind the joint, extending toward camera and hiding the Ranger's bow.
 const belly=[[438,504,-180],[526,426,-152],[834,644,-186],[817,803,-195]];
 quad(belly,0x171f20);
 const backbone=[[282,473,-184],[338,473,-208],[417,511,-122],[324,571,-127]];
 quad(backbone,0x373b35);
 const keel=[[292,537,-197],[328,521,-177],[356,549,-180],[319,614,-196]];
 quad(keel,0x544b3e);
 const apron=[[546,416,30],[691,346,55],[1040,373,75],[973,789,95]];
 quad(apron,0x1a2729);
 const skirt=[[475,530,46],[541,408,56],[1000,485,77],[924,752,81]];
 quad(skirt,0x202e2d);
 section(apron,.34,.105,.92,.14,0x555953);
 const service=[[597,381,66],[914,405,76],[890,447,78],[580,417,67]];
 quad(service,0x555750);
 for(let j=0;j<7;j++)section(service,.02,.14+j*.115,.98,.18+j*.115,0x232a29);
 // Left equipment pack. Its stepped covers and vents are silhouetted against space.
 const left=[[64,-145,126],[192,-162,128],[237,160,135],[162,185,131]];
 quad(left,0x434d48);
 const strip=[[80,-134,139],[116,-137,140],[205,169,146],[170,176,146]];
 quad(strip,0x9a9c86);
 section(strip,.12,.015,.85,.36,0x48514c);
 for(let i=0;i<13;i++)section(strip,.13,.43+i*.039,.30,.447+i*.039,0x3c4743);
 const cover=[[148,-119,155],[263,-124,151],[306,162,157],[216,182,159]];
 quad(cover,0x788175);section(cover,.16,.015,.94,.66,0x495651);
 section(cover,.49,.75,.90,.91,0x26302e);
 for(let i=0;i<5;i++)section(cover,.47,.755+i*.031,.91,.763+i*.031,0xb4b6a7,4.8);
 for(let i=0;i<9;i++)section(cover,.48+i*.047,.75,.486+i*.047,.92,0x929787,5.2);
 const packingSide=[[78,-130,134],[103,-135,136],[166,174,141],[151,160,128]];quad(packingSide,0x53625d);
 const ventTop=[[163,186,130],[219,177,147],[218,188,145],[166,201,137]];quad(ventTop,0x464e47);
 for(let j=0;j<8;j++){
  const x=188+j*4.4;
  pipe([x,191-j*.70,151],[x+2.8,202-j*.65,150],1.3,j%3?0x68736a:0xb1ab8e);
 }
 const rail=[[105,-125,139],[135,-130,142],[220,169,153],[196,175,153]];
 quad(rail,0x262d2d);
 for(let i=0;i<4;i++)section(rail,.16+i*.18,.01,.22+i*.18,.96,0x74796e);
 const under=[[158,186,118],[299,156,115],[304,199,112],[172,242,116]];
 quad(under,0x3b4138);
 for(let i=0;i<12;i++){
  const t=(i*7%13)/13;section(under,i/13,t*.60,(i+.59)/13,.70+t*.25,i%3?0x697063:0x242c2a);
 }
 pipe([217,207,107],[257,325,107],2.3,0x414740);
 pipe([231,205,107],[268,319,107],1.4,0x5f625b);
 // Bundles of rigid lines follow the frame. Couplings, loom clamps and blanking
 // covers break its silhouette, even where the service pack is in shadow.
 function conduit(coords,radius,color){
  const curve=new T.CatmullRomCurve3(coords.map(p=>point(...p)),false,'centripetal');
  const tube=new T.Mesh(new T.TubeGeometry(curve,coords.length*4,radius,7,false),new T.MeshStandardMaterial({color,roughness:.63,metalness:.22}));
  set.add(tube);
 }
 for(let j=0;j<5;j++){
  conduit([[122+j*2,-46,155],[140+j*2,22,156],[146+j*2,65,155],[166+j*2,105,155],[176+j*2,144,156]],1.0,0x66716b);
  conduit([[229+j*2,191,140],[225+j*2,218,141],[236+j*2,254,138],[243+j*2,282,135],[261+j*2,306,135]],.75,0x505b58);
 }
 const bottom=[[162,183,130],[213,173,147],[212,184,144],[170,195,132]];quad(bottom,0x78796d);
 for(let i=0;i<10;i++)section(bottom,.03+i*.097,.27,.09+i*.097,.77,0x313c3a,3);
 const lipCover=[[215,182,160],[301,164,159],[287,183,160],[215,199,159]];quad(lipCover,0x8c8c78);
 for(let i=0;i<5;i++)section(lipCover,.18+i*.158,.18,.25+i*.158,.62,0x515c57,4);
 for(let j=0;j<3;j++){
  const x=173+25*j,y=211-7*j;
  const box=[[x,y,141],[x+24,y-5,142],[x+28,y+19,143],[x+4,y+24,141]];
  quad(box,0x60685a);section(box,.13,.19,.86,.35,0x313b35,3);
  for(let i=0;i<4;i++)section(box,.12+i*.21,.76,.19+i*.21,.86,0xb0aa8e,3);
 }
 // Rivets follow the recessed ledges and the cable loom sags between clamps.
 for(let j=0;j<4;j++){
  const x=210+3*j;
  conduit([[x,211,149],[x-2,224,150],[x+6,243,150],[x+5,251,152],[x+16,267,151],[x+20,285,151],[x+36,314,151]],.65,0xa3aca0);
 }
 const plateEdge=[[103,-22,129],[168,177,130],[159,170,116],[99,-18,115]];quad(plateEdge,0x3b4544);
 // Engine mounting plate and its sunward bevel, with service hatches and rails.
 const face=[[199,-215,170],[723,-125,160],[624,60,200],[410,353,207]];
 quad(face,0x142831);
 const upper=[[202,-216,170],[775,-187,154],[821,-16,160],[624,60,200]];
 quad(upper,0x29383b);
 const side=[[624,60,204],[818,-17,168],[584,262,162],[410,353,209]];
 quad(side,0xc1b398);
 section(side,.003,.045,.023,.94,0x7b7d6e,4);
  for(let i=0;i<21;i++)section(side,.033,.04+i*.04,.063,.050+i*.04,0x5e645f,5);
  section(side,.012,.008,.98,.046,0x545950);
 section(side,.69,.12,.92,.27,0x3c4441);
 section(side,.76,.18,.85,.23,0x77786a);
 section(side,.10,.28,.25,.34,0x565b51);
 section(side,.22,.47,.68,.54,0x444c46);
 section(side,.035,.41,.065,.90,0x6b7267);
 const lip=[[410,353,207],[584,262,162],[570,292,173],[405,358,207]];
 quad(lip,0x51574e);
 // Three independently foreshortened mouths. The wall is deep blue steel and
 // the hot interior is set down inside a flared lip with a mottled inner wall.
 const mouth=new T.ShaderMaterial({vertexShader:vert,side:T.DoubleSide,fragmentShader:`
 varying vec2 st;${noise}
 void main(){vec2 p=2.*st-1.;float r=length(p);
  float frost=.54*n(p*17.)+.28*n(p*46.)+.18*n(p*112.);
  float lit=1.-smoothstep(.76,1.01,length((p-vec2(.34,.185))*vec2(1.13,1.10)));
  float bevel=clamp(.43+.36*p.x+.36*p.y+.25*(frost-.50),0.,1.);
  vec3 steel=mix(vec3(.055,.118,.148),vec3(.41,.56,.61),bevel);
  steel*=.91+.16*frost;
  vec3 core=mix(vec3(.86,.84,.65),vec3(1.09,1.02,.77),.48+.30*frost);
  gl_FragColor=vec4(mix(steel,core,lit)+.05*exp(-abs(r-.975)*75.),1.);
 }`});
 function nozzle(x,y,r,aspect){
  const normal=new T.Vector3(-.957*Math.sqrt(1-aspect*aspect),-.29*Math.sqrt(1-aspect*aspect),aspect);
  const faceCentre=point(x,y,292),orient=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal);
  for(const [offset,thickness,ratio,shade] of [[-9,11,1.02,0x1f424e],[-4,4,1.02,0x3a5961],[-.95,2.1,1.013,0x788f92]]){
   const shell=new T.Mesh(new T.CylinderGeometry(r*ratio,r*ratio,thickness,80),new T.MeshBasicMaterial({color:shade}));
   shell.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal);shell.position.copy(faceCentre).addScaledVector(normal,offset);set.add(shell);
  }
  const disc=new T.Mesh(new T.CircleGeometry(r,96),mouth);disc.position.copy(faceCentre).addScaledVector(normal,1.5);disc.quaternion.copy(orient);set.add(disc);
 }
 nozzle(318,73,65,.405);nozzle(341,197,56,.438);nozzle(398,166,72,.51);
 // Foreground yoke running into the right wall. The hot disc peeks through
 // the narrow notch between the joint and the sloping side of the engine bay.
 flangeRun([600,328,153],[634,403,119],38,0x333d3d);
 pipe([575,329,171],[675,307,145],49,0x293438,44);
 pipe([673,307,145],[695,303,142],44,0x4f5856,38);
 pipe([692,303,142],[703,302,141],33,0x282f33,32);
 const foot=[[543,367,133],[609,324,153],[694,398,124],[594,427,121]];
 quad(foot,0x353e3b);section(foot,.06,.77,.95,.93,0x4d5149,4.);
 const footEdge=[[594,427,121],[694,398,124],[682,419,101],[588,440,103]];
 quad(footEdge,0x232d2e);
 const wheelAxis=new T.Vector3(1,.20,.44).normalize();
 for(const [x,y,r,l,shade] of [[696,306,30,4,0x262f32],[699,305,25,3,0x525c5b],[700,305,19,3,0x151f23]]){
  const disc=new T.Mesh(new T.CylinderGeometry(r,r,l,48),new T.MeshStandardMaterial({color:shade,roughness:.63,metalness:.32}));
  disc.position.copy(point(x,y,151));disc.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),wheelAxis);set.add(disc);
 }
 const hemi=new T.HemisphereLight(0xc0d3d1,0x454d49,.71),sun=new T.DirectionalLight(0xffdea2,3.90);
 sun.position.set(500,280,300);scene.add(hemi,sun);
 const spill=new T.PointLight(0xffcf87,178000,620,2);
 spill.position.copy(point(562,378,85));set.add(spill);
 const tailLight=new T.PointLight(0xffcf97,78000,450,2);
 tailLight.position.copy(point(279,531,68));set.add(tailLight);
 const fills=new T.DirectionalLight(0xaac1c9,.32);fills.position.set(-400,-160,520);scene.add(fills);
 function flare(x,y,rx,ry,color,gain){
  const material=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,vertexShader:vert,uniforms:{gain:{value:gain},tint:{value:new T.Color(...color)}},fragmentShader:`
   varying vec2 st;uniform float gain;uniform vec3 tint;
   void main(){vec2 p=(st-.5)*2.;float r=dot(p,p);
   float f=exp(-r*6.)+.45*exp(-r*26.)+.33*exp(-r*78.);
   gl_FragColor=vec4(tint*gain*f,1.);}
  `});
  const lens=new T.Mesh(new T.PlaneGeometry(rx*2,ry*2),material);
  lens.position.copy(point(x,y,650));lens.renderOrder=8;set.add(lens);return lens;
 }
 const edgeGlare=flare(608,267,153,114,[1,.29,.155],1.0);
 const upperGlare=flare(438,-57,98,105,[1,.34,.20],.9);
 const ghost=flare(118,188,32,47,[.085,.015,.16],.43);
 flare(357,126,318,278,[.003,.034,.058],.86);
 flare(645,283,139,113,[1,.44,.26],1.09);
 flare(602,260,99,68,[1,.30,.17],.81);
 flare(579,287,218,161,[.071,.032,.052],.90);
 const scattered=flare(282,375,340,240,[.019,.031,.039],.90);
 const smooth=T.MathUtils.smoothstep;
 return (renderer,frame,overscan=1.11)=>{
  const keys=layout.tracking,i=Math.min(Math.floor(frame/4),keys.length-2);
  const a=keys[i],b=keys[i+1],u=(frame-a[0])/(b[0]-a[0]),v=a.slice(1).map((x,j)=>T.MathUtils.lerp(x,b[j+1],u));
  const [c,s,dx,dy]=v;
  set.scale.setScalar(Math.hypot(c,s)/overscan);set.rotation.z=-Math.atan2(s,c);
  set.position.set((384*c-216*s+dx-384)/overscan,-(384*s+216*c+dy-216)/overscan,0);
  back.uniforms.time.value=frame/24;
  edgeGlare.material.uniforms.gain.value=.68+.48*smooth(frame,5,35)-.20*smooth(frame,105,145);
  upperGlare.material.uniforms.gain.value=.94-.57*smooth(frame,0,38);
  ghost.position.copy(point(118+.67*(frame-25),188+2.55*(frame-25),650));
  ghost.material.uniforms.gain.value=(.38+.06*Math.sin(frame*.034))*(1.-.91*smooth(frame,87,142));
  scattered.material.uniforms.gain.value=.76+.26*smooth(frame,32,98);
  renderer.render(scene,camera);
 };
}
