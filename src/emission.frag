precision highp float;
out vec4 frag;
uniform highp sampler2D rays,rearRays,fluxTable;
uniform mat2 lensBasis; uniform vec2 lensOrigin; uniform float inclination;
uniform float outerFalloff;uniform bool finalWide;uniform float a,inner,simTime,temperatureScale;uniform int mode;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 aa=vec4(hash(i),hash(i+vec3(1,0,0)),hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)));
 i.z+=1.;vec4 bb=vec4(hash(i),hash(i+vec3(1,0,0)),hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)));
 vec4 m=mix(aa,bb,f.z);return mix(mix(m.x,m.y,f.x),mix(m.z,m.w,f.x),f.y);
}
float detail(float r,float phase,float seed){
 vec2 p=vec2(cos(phase),sin(phase)); float lr=log(r);
 float warp=noise3(vec3(p*3.8,lr*6.5+seed));
 vec3 v=vec3(p*(3.6+.09*r),lr*13.+seed+2.6*warp);
 float cloud=.53*noise3(v)+.29*noise3(v*2.09+4.6)+.18*noise3(v*4.19-7.1);
 float narrow=noise3(vec3(p*7.+warp,lr*83.+seed+4.*warp));
 float clot=noise3(vec3(p*4.1+seed,lr*5.5));
 return exp(3.7*(cloud-.50)+1.20*(narrow-.5)+2.*(clot-.50));
}
float emissivity(float r,float phi,float t){
 float omega=1./(r*sqrt(r)+a);
 // Finite-lived patches advect with the circular flow. Crossfade independent
 // generations to keep old features from winding into sub-pixel threads.
 float epoch=floor(t/78.),age=mod(t,78.);
 float older=detail(r,phi-(age+78.)*omega,mod(epoch-1.,127.)*31.7);
 float newer=detail(r,phi-age*omega,mod(epoch,127.)*31.7);
 float fill=mix(older,newer,smoothstep(0.,78.,age));

 // Three persistent tracers orbit at the frequency of their guiding centres.
 // A localized enhancement in the radiating surface makes differential rotation visible.
 for(int j=0;j<3;j++){
  float rc=4.25+3.15*float(j),w=.31+.12*float(j);
  float angle=phi-t/(rc*sqrt(rc)+a)-2.29*float(j);
  float d=(r-rc)/w;
  fill+=3.7*exp(-.5*d*d-5.2*(1.-cos(angle)));
 }
 return fill;
}
vec4 radiation(vec4 ray,float alpha,float beta){
 if(ray.x<=0.)return vec4(0);
 float ci=cos(inclination);
 float eta=beta*beta+(alpha*alpha-a*a)*ci*ci;
 float cosEmission=clamp(ray.z*sqrt(max(0.,eta))/ray.x,.003,1.);
 // Transition to a transparent outer atmosphere instead of a solid outer wall.
 float tau=ray.x<22.?30.:exp((26.-ray.x)/2.25);
 float opacity=1.-exp(-tau/cosEmission);
 float r=ray.x,u=clamp(log(r/inner)/log(48./inner),0.,1.)*1023.;
 int j=int(u);float flux=mix(texelFetch(fluxTable,ivec2(j,0),0).r,texelFetch(fluxTable,ivec2(min(1023,j+1),0),0).r,fract(u));
 float pattern=emissivity(r,ray.y,simTime-ray.w);
 float F=flux*pattern*pow(ray.z,4.)*(finalWide?1.-smoothstep(17.,30.,r):1.-smoothstep(39.,48.,r));
 if(mode==0){
  float x=max(F,0.)*780.;
  x*=mix(1.,(1.-smoothstep(3.45,5.55,r)),outerFalloff);
  vec3 mapped=mix(vec3(1.65,.91,.42),vec3(2.0,1.05,.43),outerFalloff)*x;
  return vec4(mapped,opacity);
 }else{
  // At M=1e8 solar masses and Mdot=0.03 L_Edd/(0.1 c^2), constant is
  // derived in JS and uploaded as a physical flux scale.
  float temp=temperatureScale*pow(max(F,1e-15),.25);
  vec3 wavelengths=vec3(610.,545.,460.);
  vec3 x=1.4387769e7/(wavelengths*temp);
  vec3 B=pow(vec3(545.)/wavelengths,vec3(3.))/(exp(min(x,vec3(75.)))-1.);
  return vec4(B*.63,opacity);
 }
}
void main(){
 ivec2 xy=ivec2(gl_FragCoord.xy);
 vec4 front=texelFetch(rays,xy,0);
 if(mode==2){frag=vec4(front.x==0.?vec3(.14,.17,.19):vec3(0),1);return;}
 vec2 ab=lensBasis*(gl_FragCoord.xy-.5*vec2(textureSize(rays,0)))+lensOrigin;
 vec4 a0=radiation(front,ab.x,ab.y);
 vec4 a1=radiation(texelFetch(rearRays,xy,0),ab.x,ab.y);
 frag=vec4(a0.rgb*a0.a+(1.-a0.a)*a1.rgb*a1.a,1.);
}
