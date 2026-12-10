// Positions use image fractions, magnification uses inverse camera depth.
// Interpolate at the actual source-frame intervals; hold the last measured pose.
export function trackAt(keys,frame){
 if(frame<=keys[0][0])return keys[0].slice(1);
 const i=keys.findIndex(row=>row[0]>=frame);
 if(i<0)return keys.at(-1).slice(1);
 const a=keys[i-1],b=keys[i],span=b[0]-a[0],u=(frame-a[0])/span;
 const sec=(p,q,j)=>(q[j]-p[j])/(q[0]-p[0]);
 const tangent=(x,y)=>x*y>0?2*x*y/(x+y):0;
 return a.slice(1).map((v,k)=>{
  const j=k+1,delta=sec(a,b,j);
  const m=i>1?tangent(sec(keys[i-2],a,j),delta):delta;
  const n=i+1<keys.length?tangent(delta,sec(b,keys[i+1],j)):delta;
  return v+(b[j]-v)*u+span*u*(1-u)*((1-u)*(m-delta)+u*(delta-n));
 });
}
export const departure=[
 // frame, hull origin x/y, inverse depth, pitch/yaw/roll. The early track is
 // keyed on the cockpit; the later track follows the silhouette through foreshortening.
 [0,.579,.503,.252,62,-43,177],[3,.555,.538,.240,61,-43,177],
 [6,.515,.595,.215,59,-43,177],[12,.418,.724,.176,55,-41,173],
 [19,.333,.850,.133,53,-38,166],[25,.293,.895,.094,46,-26,151],
 [31,.280,.879,.069,39,-15,126],[38,.328,.813,.050,32,-8,102],
 [45,.379,.728,.037,27,-5,82],[52,.435,.680,.025,24,-3,70],
 [62,.466,.686,.0148,22,-2,59],[76,.482,.690,.0096,20,0,49]
];
// Apparent pan of rigid mother-ship hardware, measured at the ram. It starts
// late and nearly settles before the reverse wide angle.
const pan=[[0,0],[6,.009],[12,.035],[19,.13],[25,.26],[31,.425],[38,.61],[45,.79],[52,.925],[62,.99],[76,1]];
export const releasePan=p=>trackAt(pan,p*76)[0];
export const reversePan=p=>1-Math.pow(1-Math.min(p/.39,1),3);
export const exteriorPass=[
 [0,.348,.968,.0104,26,-14,120],[5,.386,.887,.0094,30,-12,121],
 [12,.465,.793,.0085,36,-8,124],[23,.507,.752,.0076,42,-4,129],
 [39,.505,.759,.0075,48,0,137],[70,.512,.768,.00715,56,5,150],[103,.523,.773,.0068,62,9,161]
];
