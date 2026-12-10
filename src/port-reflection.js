// Both materials sample the same ribbon in cockpit coordinates.
export const portSeconds={value:-1};
export const portReflectionGLSL=`
 uniform float portSeconds;
 float reflectionEnvelope(){
  return smoothstep(4.33,4.68,portSeconds)*(1.-smoothstep(5.65,5.94,portSeconds));
 }
 float ribbonDistance(vec3 hull,float time){
  float centreX=mix(-.29,.22,smoothstep(-.14,.64,hull.z));
  float along=hull.z+.30*(hull.x-centreX);
  float crest=-.66+2.47*(time-4.98);
  return along-crest;
 }
 float reflectedRibbon(vec3 hull,float time,float width){
  float centreX=mix(-.29,.22,smoothstep(-.14,.64,hull.z));
  float across=(hull.x-centreX)/.30, delta=ribbonDistance(hull,time)/width;
  return exp(-1.4*across*across-delta*delta);
 }
`;
