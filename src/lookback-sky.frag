// Pixel units refer to the 768 by 432 reference measurement after overscan.
float starSeed(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));h+=dot(h,h.yzx+19.19);return fract((h.x+h.y)*h.z);}
vec3 starLayer(vec2 p,float spacing,float threshold,vec2 travel,float seed){
 vec2 cell=floor(p/spacing),f=fract(p/spacing);
 vec3 sum=vec3(0.);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 o=vec2(i,j),id=cell+o+seed;
  float key=starSeed(id);
  if(key<threshold)continue;
  vec2 d=(f-o-vec2(starSeed(id+2.7),starSeed(id+8.2)))*spacing;
  float power=pow(starSeed(id+4.3),2.1);
  float width=.46+.43*power;
  float speed=length(travel);
  vec2 dir=travel/max(.001,speed);
  float along=dot(d,dir),across=dot(d,vec2(-dir.y,dir.x));
  float lengthwise=sqrt(width*width+speed*speed*.026);
  float gaussian=exp(-.5*(across*across/(width*width)+along*along/(lengthwise*lengthwise)));
  vec3 tint=mix(vec3(.75,.85,1.),vec3(1.,.94,.77),starSeed(id+47.5));
  sum+=tint*(.033+.415*power)*gaussian*sqrt(width/lengthwise);
 }
 return sum;
}
vec3 lookbackSky(vec2 frame){
 vec2 p=frame*216.*1.16-starPan;
 float mixSky=smoothstep(0.,.85,lookTime);
 float haze=clouds(p/205.+vec2(8.7,21.9));
 vec3 c=mix(vec3(.024,.044,.026),vec3(.048,.087,.108),mixSky);
 c+=(haze-.43)*mix(vec3(.032,.047,.041),vec3(.055,.084,.093),mixSky);
 c+=starLayer(p,20.,.57,starTravel,4.91)+starLayer(p,10.8,.77,starTravel,111.6)*.45;
 return max(c,vec3(0.));
}
