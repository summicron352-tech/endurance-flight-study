precision highp float;out vec4 frag;uniform vec2 screen;uniform float seconds,lookTime;uniform vec2 starPan,starTravel;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p){
 float g=.47*noise(p);p=mat2(1.54,1.18,-1.18,1.54)*p+4.7;
 g+=.28*noise(p);p=mat2(1.63,1.22,-1.22,1.63)*p-7.;
 g+=.16*noise(p);return g+.09*noise(p*2.03);
}
vec3 stars(vec2 p){
 vec3 c=vec3(.003,.005,.008);
 for(int i=0;i<2;i++){
  vec2 cell=p*float(245+i*224),id=floor(cell);
  float seed=hash(id+float(i)*42.);
  vec2 delta=fract(cell)-vec2(hash(id+.17),hash(id+.78));
  float core=exp(-dot(delta,delta)/(i==0?.012:.024));
  c+=step(.986,seed)*core*vec3(.57,.65,.73)*(.11+pow(seed,48.)*.55);
 }
 return c;
}

// LOOKBACK_SKY
void main(){
 vec2 frame=(2.*gl_FragCoord.xy-screen)/screen.y;
 if(lookTime>=0.){vec3 c=lookbackSky(frame);frag=vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)),1.);return;}
 vec3 radiance=stars(frame*.58+vec2(.003*seconds,.001*seconds));
 radiance+=(.5+.5*clouds(frame*3.+22.))*vec3(.021,.030,.041);
 vec3 c=pow(1.-exp(-radiance*.41),vec3(.60));frag=vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)),1.);
}
