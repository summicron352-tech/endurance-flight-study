precision highp float;
out vec4 frag;
uniform sampler2D lightMap,rayMap;
uniform vec2 screen,atlas,centre,referenceCentre;
uniform mat2 reframe;
uniform mat3 viewToReference;
uniform float portFocal;uniform bool finalWide;
uniform float exposure,opening,cloudView,seconds,shotProgress,shotSeconds;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float billows(vec2 q){
 mat2 turn=mat2(1.68,1.13,-1.13,1.68);
 float broad=noise(q);q=turn*q+vec2(broad*1.8,9.3);
 float folds=noise(q);q=turn*q+vec2(6.7,-folds*.95);
 return .56*broad+.27*folds+.12*noise(q)+.05*noise(turn*q);
}
// FLIGHT_SHADER
void main(){
 vec2 frame=(2.*gl_FragCoord.xy-screen)/screen.y;
 if(portFocal>0.){
  vec3 midRay=viewToReference*vec3(frame,-portFocal);
  frame=portFocal*midRay.xy/max(.1,-midRay.z);
 }
 vec2 uv=.5+.5*screen.y/atlas*(referenceCentre+reframe*(frame-centre));
 vec3 emission=textureLod(lightMap,uv,0.).rgb;
 vec4 hit=texture(rayMap,uv);
 // Remove the common dark pedestal first. In early frames only high-radiance
 // patches clear the exposure threshold; physical shadow pixels stay black.
 float luma=dot(emission,vec3(.2126,.7152,.0722));
 float reveal=smoothstep(0.,.79,opening);
 float stop=(1.-reveal)*exp2(mix(7.8,-6.,reveal));
 if(cloudView>.5 && cloudView<1.5){
   // The grazing inner rim catches light first; keep its strongest knots
   // visible before the broader arcs reach the exposure threshold.
   float tangent=exp(-abs(frame.y-centre.y)*12.);
   stop*=mix(1.,.06+.23*(1.-tangent),1.-smoothstep(.15,.46,opening));
 }
 float transmission=smoothstep(stop,stop+.30*stop+.00001,luma);
 vec3 light=emission*transmission;
 for(int k=2;k<=5;k++)light+=.018*textureLod(lightMap,uv,float(k)).rgb*transmission;
 light*=exposure;
 vec3 c=light/(.85+light);
 vec2 filmUV=vec2(gl_FragCoord.x/screen.x,1.-gl_FragCoord.y/screen.y);
 if(cloudView>.5 && cloudView<1.5)c=approachAtmosphere(c,filmUV,opening,shotSeconds);
 if(cloudView>1.5 && hit.x>0.)c=discWeather(c,hit,filmUV,cloudView,shotProgress,shotSeconds);
 if(finalWide){
  vec2 sky=frame-centre;
  float r2=dot(sky,sky);
  vec2 direction=sky*(1.-.030/max(.095,r2));
  vec3 space=vec3(.00046,.00067,.00098);
  for(int i=0;i<2;i++){
   vec2 p=direction*float(20+i*21)+vec2(8.04,4.39);
   vec2 id=floor(p);float seed=hash(id+23.15*float(i));
   vec2 delta=fract(p)-(.23+.54*vec2(hash(id+1.8),hash(id+2.7)));
   float width=.025+.012*hash(id+4.);
   float aa=clamp(length(fwidth(p))*.32,.008,.16);
   float var=width*width+aa*aa;
   float psf=(width*width/var)*exp(-.5*dot(delta,delta)/var);
   vec3 tint=mix(vec3(.65,.77,1.),vec3(1.,.85,.67),hash(id+8.));
   space+=tint*step(.92,seed)*(.003+.085*pow(hash(id+9.),4.))*psf;
  }
  float visibleSky=hit.x<0.?0.:hit.x==0.?1.:smoothstep(22.,34.,hit.x);
  c+=visibleSky*space;
 }
 frag=vec4(c,1.);
}
