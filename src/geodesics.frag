precision highp float;
layout(location=0) out vec4 frag;
layout(location=1) out vec4 rear;
uniform mat2 lensBasis; uniform vec2 lensOrigin; uniform vec2 size;uniform float a,inc,inner,stepFactor;uniform bool transparentDisk;
float A,B,C,L,eta;
vec4 acceleration(vec4 q){
 float mu=q.z,u=q.w;
 vec3 angular=-(C+2.*a*a*mu*mu)*q.xyz+vec3(0,0,a*a*mu);
 return vec4(angular,u*(A+u*(3.*B-2.*a*a*eta*u)));
}
// Backwards frame-dragging angle and travel time after subtracting the common
// far-observer divergence. F(u)=-1/u+2 log u is restored at the emission event.
vec2 rates(vec4 q,vec4 vel){
 float u=q.w,v=vel.w,D=max(.00001,1.-2.*u+a*a*u*u),k=a*a-a*L;
 float drag=-a*(2.*u-a*L*u*u)/D;
 float residual=v>0.?(-A-2.*B*u+a*a*eta*u*u)/(1.+v):(1.-v)/max(1e-12,u*u);
 float time=(4.+k-2.*a*a*u+a*a*k*u*u)/D+a*(L-a*(1.-q.z*q.z))+(1.+2.*u)*residual;
 return vec2(drag,time);
}
void main(){
 vec2 ab=lensBasis*(gl_FragCoord.xy-.5*size)+lensOrigin;
 float si=sin(inc),ci=cos(inc);
 L=-ab.x*si;eta=ab.y*ab.y+(ab.x*ab.x-a*a)*ci*ci;
 C=L*L+eta;A=a*a-C;B=(L-a)*(L-a)+eta;
 vec4 q=vec4(si,0,ci,0),v=vec4(-ab.y*ci,ab.x,ab.y*si,1);
 float uh=1./(1.+sqrt(1.-a*a));
 float hBase=stepFactor/max(2.,length(ab));
 vec2 path=vec2(0),rate=rates(q,v);
 // r < 0 marks capture, r = 0 escape, r > 0 a visible disc crossing.
 bool haveFront=false;frag=vec4(-2,0,0,0);rear=vec4(0);
 for(int i=0;i<2200;i++){
  float h=hBase;
  if(q.w>.65*uh&&v.w>0.)h=min(h,.23*(uh-q.w)/max(.000001,v.w));
  vec4 k1=acceleration(q);
  vec4 v2=v+.5*h*k1,k2=acceleration(q+.5*h*v);
  vec4 v3=v+.5*h*k2,k3=acceleration(q+.5*h*v2);
  vec4 v4=v+h*k3,k4=acceleration(q+h*v3);
  vec4 next=q+(h/6.)*(v+2.*(v2+v3)+v4);
  vec4 nv=v+(h/6.)*(k1+2.*(k2+k3)+k4);
  if(!transparentDisk&&next.z*q.z<=0.){
   float f=q.z/(q.z-next.z);
   vec4 hit=mix(q,next,f);float r=1./hit.w;
   if(r>=inner&&r<48.){
    vec2 travel=path+.5*h*f*(rate+rates(hit,mix(v,nv,f)));
    float om=1./(r*sqrt(r)+a);
    float g=sqrt(1.-3./r+2.*a/(r*sqrt(r)))/((1.+a/(r*sqrt(r)))*(1.-om*L));
    vec4 event=vec4(r,atan(hit.y,hit.x)+travel.x,g,travel.y-r-2.*log(r));
    if(haveFront){rear=event;return;}
    frag=event;haveFront=true;
    if(r<22.)return;
   }
  }
  if(next.w>=uh*.99996){if(!haveFront)frag=vec4(-1,0,0,0);return;}
  if(next.w<0.){if(!haveFront)frag=vec4(0,0,0,0);return;}
  vec2 nextRate=rates(next,nv);path+=.5*h*(rate+nextRate);rate=nextRate;
  q=next;v=nv;
 }
}
