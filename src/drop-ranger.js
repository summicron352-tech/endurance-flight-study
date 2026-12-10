import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {portSeconds,portReflectionGLSL} from './port-reflection.js';
import {finishMap} from './drop-lander.js';

// Positive Z is the narrow, blunt bow. Rows measure the supplied plan from bow to stern.
// Half beam, dorsal crown, chine height and keel are lofted independently.
const sections=[
 [374,72,.02,.075,-.09],[397,77,.05,.07,-.10],[435,82,.09,.07,-.115],
 [525,103,.13,.045,-.15],[600,124,.28,.005,-.21],[655,139,.43,-.04,-.27],
 [728,157,.49,-.14,-.35],[810,137,.475,-.04,-.39],[866,118,.40,.14,-.42],
 [927,102,.295,.255,-.41],[951,103,.245,.12,-.405],[979,97,.22,.04,-.38]
];
const unit=.0097, zOf=row=>2.52-(row-374)*unit;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const sternSweep=(row,height)=>.66*(height+.30)*T.MathUtils.smoothstep(row,938,979);
function section(row){
 const i=sections.findIndex(s=>s[0]>=row);
 if(i<1)return i===0?sections[0]:sections.at(-1);
 const a=sections[i-1],b=sections[i],u=(row-a[0])/(b[0]-a[0]);
 return a.map((v,j)=>T.MathUtils.lerp(v,b[j],u));
}
function roof(px,row,lift=0){
 const [,w,h,edge]=section(row),u=Math.abs(px)/w;
 const heights=[[0,h],[.36,h-.009],[.64,h*.83+edge*.17],[.85,h*.32+edge*.68],[1,edge]];
 let i=1;while(i<4 && u>heights[i][0])i++;
 const [a,b]=[heights[i-1],heights[i]];
 const height=T.MathUtils.lerp(a[1],b[1],(u-a[0])/(b[0]-a[0]));
 return vec(px*unit,height+lift,zOf(row)+sternSweep(row,height));
}
function material(name,color,roughness,metalness,coated=true){
 const m=new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,map:coated?finishMap:null});
 m.name=name;return m;
}
export function makeRanger(){
 const mesh=new T.Group();mesh.name='RANGER';
 const shell=material('Warm ceramic skin',0xd4d3cb,.57,.24);
 const spare=material('Replacement access panels',0xc1c1b9,.63,.22);
 const edge=material('Carbon leading edge',0x343632,.73,.26);
 const belly=material('Ventral heat shield',0x242828,.77,.20);
 const joint=material('Joints and pressure seals',0x535852,.78,.12);
 const gasket=material('Window recess',0x222a2b,.61,.26);
 const pane=material('Smoke tinted glazing',0x192c32,.21,.47,false);
 // The ring-port glint travels over the actual facets. Window and frame use
 // the same projected ribbon, with a short lead on the bevel.
 for(const [m,isFrame] of [[gasket,true],[pane,false]]){
  m.onBeforeCompile=shader=>{
   shader.uniforms.portSeconds=portSeconds;
   shader.vertexShader='varying vec3 glassLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n glassLocal=position+vec3(0.,0.,.70);');
   shader.fragmentShader='varying vec3 glassLocal;\n'+portReflectionGLSL+shader.fragmentShader.replace('#include <opaque_fragment>',
    'float stripe=reflectionEnvelope()*reflectedRibbon(glassLocal,portSeconds+'+(isFrame?'.16':'.0')+','+(isFrame?'.26':'.34')+');\n'+
    'outgoingLight+=vec3(.80,.43,.18)*stripe;\n #include <opaque_fragment>');
  };
  m.customProgramCacheKey=()=>isFrame?'ranger-rim':'ranger-glass';
 }
 const alloy=material('Docking collar alloy',0xa9ada6,.40,.57);
 const iron=material('Flue lining',0x474c48,.54,.52);
 const throat=material('Inset exhaust cores',0x383f40,.56,.34,false);
 throat.emissive.setHex(0x90cce1);throat.emissiveIntensity=0;
 const fittings=material('Muted red service marks',0x924738,.67,.16);
 // Bake static geometry per part and material to keep the close-up inexpensive.
 let buckets=new Map();
 function polygon(points,mat,normal){
  const pos=[],uv=[];
  for(let i=1;i<points.length-1;i++){
   const tri=[points[0],points[i],points[i+1]];
   const n=tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0]));
   if(n.dot(normal)<0)tri.reverse();
   for(const p of tri){
    pos.push(...p.toArray());
    uv.push((Math.abs(normal.x)>.7?p.z:p.x)*.85,(Math.abs(normal.y)>.6?p.z:p.y)*.85);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  if(!buckets.has(mat))buckets.set(mat,[]);buckets.get(mat).push(g);
 }
 function finish(name){
  const group=new T.Group();group.name=name;mesh.add(group);
  for(const [m,gs] of buckets){
   const part=new T.Mesh(mergeGeometries(gs),m);part.castShadow=part.receiveShadow=true;
   part.name=m.name;group.add(part);gs.forEach(g=>g.dispose());
  }
  buckets.clear();
 }
 const up=vec(0,1,0);
 for(const s of [-1,1]){
  const stations=sections.map(([r,w,h,e,k])=>[
   ...[0,.36,.64,.85,1].map(u=>roof(s*w*u,r)),vec(s*w*unit,e-.055,zOf(r)+sternSweep(r,e-.055)),
   vec(s*w*.83*unit,k+.018,zOf(r)+sternSweep(r,k+.018)),vec(s*w*.44*unit,k,zOf(r)+sternSweep(r,k)),vec(0,k,zOf(r)+sternSweep(r,k))]);
  for(let i=1;i<stations.length;i++)for(let j=0;j<8;j++){
   const mat=j<3?shell:j<6?edge:belly;
   polygon([stations[i-1][j],stations[i-1][j+1],stations[i][j+1],stations[i][j]],mat,
    j<4?up:j<6?vec(s,0,0):vec(0,-1,0));
  }
  polygon(stations[0],edge,vec(0,0,1));
  // The aft face is assembled around open flues below.
 }
 finish('Lifting body and thermal chines');
 const roofFacets=[];
 for(let i=1;i<sections.length;i++)for(const sign of [-1,1]){
  const stations=[sections[i-1],sections[i]].map(([r,w])=>[0,.36,.64,.85,1].map(u=>[sign*w*u,r]));
  for(let j=0;j<4;j++){
   const a=stations[0][j],b=stations[0][j+1],c=stations[1][j+1],d=stations[1][j];
   for(const tri of [[a,b,c],[a,c,d]])roofFacets.push(sign<0?tri.reverse():tri);
  }
 }
 function patch(points,mat,offset){
  const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  for(const facet of roofFacets){
   let clipped=points;
   for(let i=0;i<3 && clipped.length;i++){
    const a=facet[i],b=facet[(i+1)%3],next=[];
    for(let j=0;j<clipped.length;j++){
     const c=clipped[j],d=clipped[(j+1)%clipped.length],u=cross(a,b,c),v=cross(a,b,d);
     if(u>=0)next.push(c);
     if((u>0 && v<0)||(u<0 && v>0))next.push([0,1].map(k=>c[k]+(d[k]-c[k])*u/(u-v)));
    }
    clipped=next;
   }
   if(clipped.length<3)continue;
   const [a,b,c]=facet,denom=cross(a,b,c),heights=facet.map(p=>roof(...p).y);
   polygon(clipped.map(p=>{
    const weights=[cross(b,c,p),cross(c,a,p),cross(a,b,p)];
    return vec(p[0]*unit,offset+weights.reduce((v,w,i)=>v+w*heights[i]/denom,0),zOf(p[1]));
   }),mat,up);
  }
 }
 function line(a,b,mat,width=.7,height=.004){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),ux=-dy/len*width/2,uy=dx/len*width/2;
  patch([[a[0]+ux,a[1]+uy],[a[0]-ux,a[1]-uy],
   [b[0]-ux,b[1]-uy],[b[0]+ux,b[1]+uy]],mat,height);
 }
 // Flat foredeck and flush hatches. The cabin rises gradually behind it.
 for(const s of [-1,1]){
  const lines=[[[8,601],[19,526],[41,523],[53,435]],[[63,600],[52,536],[72,528],[66,437]],
   [[76,602],[57,603],[20,603],[8,598]],[[6,522],[10,480],[10,439]],
   [[60,430],[16,430],[16,439],[63,439]],[[23,413],[48,413],[48,422],[23,422]],
   [[12,863],[44,863],[49,833],[75,822]],[[90,816],[81,812],[83,760]],
   [[80,750],[81,685],[77,612]],[[0,405],[62,405]],[[0,425],[69,425]]];
  for(const path of lines)for(let i=1;i<path.length;i++)
   line([s*path[i-1][0],path[i-1][1]],[s*path[i][0],path[i][1]],joint,.55);
  for(const [a,b,r] of [[53,77,471],[47,81,485],[42,84,505],[68,95,550],[72,100,580],[85,107,660],[88,116,730],[69,87,790]]){
   line([s*a,r],[s*b,r+.4],joint,.6);
  }
  patch([[s*20,441],[s*33,441],[s*28,522],[s*17,522]],spare,.005);
  // Glazing is a mirrored group of individual openings with unequal outlines.
  const windows=[
   [[11,619],[40,621],[51,625],[46,649],[16,652],[12,647]],
   [[3,636],[8,631],[12,650],[3,651]],
   [[54,631],[64,636],[65,650],[52,650]],[[51,655],[66,654],[69,668],[50,674]],
   [[19,656],[38,655],[34,664],[20,674],[15,669]],
   [[3,665],[8,663],[32,680],[33,690],[5,687]],
   [[10,696],[33,695],[40,705],[35,725],[29,731],[10,730]],
   [[60,696],[71,698],[72,716],[66,727],[60,721]],
   [[53,738],[69,735],[70,752],[62,768],[56,757]],
   [[13,760],[27,760],[40,777],[39,807],[18,814]],
   [[19,828],[30,828],[33,850],[16,854]]];
  for(const pts of windows){
   const outline=pts.map(([x,r])=>[s*x,r]);
   const cx=outline.reduce((v,p)=>v+p[0],0)/outline.length,cy=outline.reduce((v,p)=>v+p[1],0)/outline.length;
   patch(outline,gasket,.014);
   patch(outline.map(([x,y])=>[cx+(x-cx)*.87,cy+(y-cy)*.87]),pane,.020);
  }
  for(let k=0;k<3;k++)
   patch([[s*86,753+k*13],[s*101,753+k*13],[s*101,760+k*13],[s*87,760+k*13]],gasket,.01);
  patch([[s*70,799],[s*78,799],[s*78,801],[s*70,801]],fittings,.012);
 }
 finish('Pressure cabin, glazing and dorsal panels');
 for(const s of [-1,1]){
  const plate=[[0,866],[s*75,865],[s*105,844],[s*109,863],[s*100,923],[s*70,938],[0,938]];
  patch([plate[0],plate[1],plate[5],plate[6]],edge,.025);
  patch(plate.slice(1,6),edge,.025);
  for(let k=3;k<99;k+=4.8){
   const lo=867-Math.max(0,k-71)*.52,hi=935-Math.max(0,k-71)*.47;
   line([s*k,lo],[s*k*.97,hi],belly,1.18,.036);
  }
  // Slender upswept chine at the bow shoulder catches the glancing disc light.
  const a=roof(s*72,421,.01),b=roof(s*101,535,.01),c=roof(s*90,538,.012),crest=a.clone().add(vec(0,.12,-.02));
  polygon([a,crest,b],edge,vec(s,0,0));polygon([crest,c,b],spare,up);polygon([a,c,crest],shell,up);
 }
 finish('Aft thermal lip and raised strakes');
 const back=vec(0,0,-1), bulkZ=zOf(979);
 // A leaning aft bulkhead, with two actual pockets and a recessed central hatch.
 const aft=(x,y,depth=0)=>vec(x,y,bulkZ+.66*(y+.30)+depth);
 function face2(points,mat,depth=0){polygon(points.map(([x,y])=>aft(x,y,depth)),mat,back);}
 for(const s of [-1,1]){
  const hole=[[.293,.104],[.815,.115],[.904,-.015],[.855,-.265],[.32,-.255]].map(([x,y])=>[s*x,y]);
  const outside=[[.278,.215],[.915,.185],[.968,-.012],[.897,-.36],[.277,-.38]].map(([x,y])=>[s*x,y]);
  const inner=hole.map(([x,y])=>[s*.60+(x-s*.60)*.82,-.075+(y+.075)*.72]);
  for(let i=0;i<hole.length;i++){
   const j=(i+1)%hole.length;
   face2([outside[i],outside[j],hole[j],hole[i]],i===0?shell:edge);
   polygon([aft(...hole[i]),aft(...hole[j]),aft(...inner[j],.067),aft(...inner[i],.067)],iron,back);
  }
  face2(inner,throat,.067);
  for(const i of [0,1,3]){
   const j=(i+1)%hole.length;
   const band=(k,t)=>aft(hole[k][0]*(1-t)+inner[k][0]*t,hole[k][1]*(1-t)+inner[k][1]*t,.067*t-.003);
   polygon([band(i,.55),band(j,.55),band(j,.93),band(i,.93)],throat,back);
  }
  for(const y of [-.128])face2([[s*.41,y],[s*.79,y],[s*.79,y+.015],[s*.41,y+.015]],iron,.049);
  // Connect the widening lip and the two aft pin bushings to the pressure hull.
  const crown=[[0,.22],[.338,.211],[.602,.1894],[.80,.0976],[.941,.04],
   [.941,-.015],[.782,-.362],[.414,-.38],[0,-.38]];
  // Continuous fairing to the rims, including the lower sill between both openings.
  const cap=[[0,.22],[.278,.215],[.65,.198],[.915,.185],[.968,-.012],
   [.932,-.19],[.897,-.36],[.277,-.38],[0,-.38]];
  for(let i=1;i<crown.length;i++)
   face2([crown[i-1],crown[i],cap[i],cap[i-1]].map(([x,y])=>[s*x,y]),i<5?shell:edge);
 }
 face2([[-.28,.22],[.28,.22],[.278,-.38],[-.278,-.38]],spare,-.008);
 const axisCircle=(r,angle,d)=>aft(r*Math.cos(angle),-.071+r*Math.sin(angle),d);
 const rings=[[.245,-.018],[.232,-.058],[.202,-.076],[.184,-.051],[.17,-.012],[.157,-.008]];
 for(let k=0;k<64;k++){
  const a=k*Math.PI/32,b=(k+1)*Math.PI/32;
  for(let j=1;j<rings.length;j++){
   const [r,d]=rings[j-1],[q,e]=rings[j];
   polygon([axisCircle(r,a,d),axisCircle(q,a,e),axisCircle(q,b,e),axisCircle(r,b,d)],j===4?iron:alloy,back);
  }
  polygon([aft(0,-.071,-.011),axisCircle(.157,a,-.011),axisCircle(.157,b,-.011)],joint,back);
  if(k%2===0)polygon([axisCircle(.229,a,-.063),axisCircle(.230,b,-.063),axisCircle(.211,b,-.077),axisCircle(.21,a,-.077)],iron,back);
  if(k%8===0)polygon([axisCircle(.152,a,-.019),axisCircle(.152,b,-.019),axisCircle(.066,b+.29,-.019),axisCircle(.066,a+.29,-.019)],alloy,back);
 }
 for(const s of [-1,1])for(const y of [-.291,.142]){
  const x=s*.225;
  face2(Array.from({length:8},(_,i)=>[x+.027*Math.cos(i*Math.PI/4),y+.027*Math.sin(i*Math.PI/4)]),alloy,-.03);
  face2([[x-.017,y-.003],[x+.017,y-.003],[x+.017,y+.003],[x-.017,y+.003]],gasket,-.034);
 }
 // Open pin sockets meet the two 0.115-diameter rack pins at Z = -3.404.
 for(const sign of [-1,1]){
  const at=(r,a,z)=>vec(sign*.79+r*Math.cos(a),-.30+r*Math.sin(a),z);
  for(let i=0;i<20;i++){
   const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
   polygon([at(.088,a,-3.316),at(.088,b,-3.316),at(.077,b,-3.404),at(.077,a,-3.404)],edge,vec(Math.cos(a),Math.sin(a),0));
   polygon([at(.077,a,-3.404),at(.077,b,-3.404),at(.059,b,-3.404),at(.059,a,-3.404)],alloy,back);
   polygon([at(.059,a,-3.404),at(.059,b,-3.404),at(.059,b,-3.344),at(.059,a,-3.344)],iron,back);
  }
 }
 finish('Docking hatch and recessed exhaust bays');
 // Thin mating shoe on the belly; the station-side flange stays on the manifold.
 const shoe=new T.Group();shoe.name='Ventral docking shoe';
 for(const [radius,height,offset,mat] of [[.286,.048,-.397,iron],[.211,.028,-.432,alloy]]){
  const flange=new T.Mesh(new T.CylinderGeometry(radius,radius,height,32),mat);
  flange.position.set(0,offset,-1.65);flange.castShadow=true;shoe.add(flange);
 }
 mesh.add(shoe);
 return {mesh,glow:throat};
}
