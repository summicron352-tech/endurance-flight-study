// Trace the sample back to its material position on the near side of the orbit.
// Differential rotation gives nearby filaments a stronger lateral sweep.
vec2 orbitalParcel(vec2 position,float t){
 vec2 pivot=vec2(.45,14.);
 vec2 offset=position-pivot;
 float radius=max(length(offset),2.);
 float angle=(t-4.4)*.17*clamp(9./radius,.58,1.65);
 float c=cos(angle),s=sin(angle);
 return pivot+vec2(c*offset.x-s*offset.y,s*offset.x+c*offset.y);
}
// Height of the overlapping billow tops, in units of the local cloud slab.
// Their axes wander across the flight path. Smaller curls turn in depth as
// the whole bank advects, so a crest changes its profile during an overtake.
float bankHeight(vec2 p,float t){
 float bends=noise(p*vec2(.76,.48)+vec2(16.,7.));
 float phase=9.5*p.y+1.53*p.x+5.2*bends
             +.68*sin(1.62*p.x-.57*p.y-.23*t);
 float swell=.5+.5*sin(phase);
 float shoulder=smoothstep(.08,.94,swell);
 float lobes=billows(p*vec2(2.7,2.0)+vec2(.24*sin(phase-.48*t),.19*cos(phase-.48*t)));
 return -.18+.20*shoulder+.22*(lobes-.32)
          +.047*sin(2.3*p.y-2.7*p.x+2.8*bends);
}
float mistNoise(vec3 p){
 float layer=floor(p.y),v=fract(p.y);
 v=v*v*(3.-2.*v);
 return mix(noise(p.xz+layer*vec2(3.7,8.3)),noise(p.xz+(layer+1.)*vec2(3.7,8.3)),v);
}
vec3 nearClouds(vec3 distant,vec2 film,float down,float descent,float t){
 float enter=smoothstep(.030,.19,down)*smoothstep(.13,.94,descent);
 if(enter<=0.)return distant;
 // The forward component of the ray is one. Intersect the top and base of the
 // slab before integrating. All samples are fixed in world coordinates.
 float altitude=.59-.10*descent;
 vec3 dir=vec3((film.x-.57)*1.77,-down,1.);
 vec3 eye=vec3(.04*t,altitude,.32*t+.041*t*t);
 float front=(altitude-.31)/down, back=(altitude+.33)/down;
 const int samples=48;
 // Fixed interleaved offsets break up sampling contours at grazing angles.
 // Keeping the offset stable per pixel also avoids flashes in motion.
 float sampleOffset=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float stride=(back-front)/float(samples);
 float stepLength=stride*length(dir);
 float transmission=1.;
 vec3 scattered=vec3(0.);
 vec2 sunward=vec2(.037,.079);
 for(int i=0;i<samples;i++){
   vec3 pos=eye+dir*(front+(float(i)+sampleOffset)*stride);
   vec2 parcel=orbitalParcel(pos.xz,t);
   float height=bankHeight(parcel,t);
   float depth=height-pos.y;
   if(depth<-.07)continue;
   float curl=mistNoise(vec3(parcel.x,pos.y,parcel.y)*vec3(8.,13.,9.)+vec3(.30*t,.38*t,-.12*t));
   depth+=(curl-.5)*.051;
   float density=smoothstep(-.052,.15,depth)*(1.-smoothstep(.13,.30,depth));
   float opacity=1.-exp(-5.4*density*stepLength);
   float slope=(height-bankHeight(orbitalParcel(pos.xz+sunward,t),t))/.10;
   float lit=smoothstep(-.57,.88,slope)*exp(-max(depth,0.)*5.8);
   float edge=exp(-abs(depth-.016)*14.)*(.56+.44*curl);
   float valley=smoothstep(-.11,.18,height);
   vec2 scroll=parcel*vec2(6.8,8.0);
   float swirl=billows(scroll+2.2*vec2(noise(scroll*.56+.22*t),
                                       noise(scroll*.52+29.-.15*t)));
   float grain=.57+.74*smoothstep(.24,.73,swirl);
   vec3 shadow=vec3(.005,.009,.016)*(.64+.58*valley);
   float dusk=exp(-down*4.5);
   vec3 daylight=mix(vec3(.13,.164,.18),vec3(.33,.275,.202),dusk);
   float crown=pow(lit,1.35)*(.40+.60*valley);
   vec3 gas=shadow+daylight*(.062+.96*crown+.12*edge)*grain;
   gas+=vec3(.095,.085,.063)*crown*edge*(.35+.65*dusk);
   scattered+=transmission*opacity*gas;
   transmission*=1.-opacity;
   if(transmission<.012)break;
 }
 vec3 bank=scattered+transmission*distant;
 float aerial=.26*exp(-2.9*down);
 return mix(distant,mix(bank,distant,aerial),.68*enter);
}

// View through a shallow scattering layer above the near side of the disc.
// Project several depths along the line of sight. Closer ridges cross the
// frame more quickly, while scattered light gathers near the tangent.
vec3 approachAtmosphere(vec3 background,vec2 film,float progress,float t){
 float descent=smoothstep(.43,.68,progress);
 if(descent<=0.)return background;
 float horizon=.5-.5*centre.y;
 float down=film.y-horizon;
 float rim=exp(-abs(down)*32.);
 float distanceToSurface=.38/max(.021,down+.015);
 float distanceTraveled=.31*t+.042*t*t;
 vec3 inscatter=vec3(0.);
 float through=1.;
 for(int i=0;i<4;i++){
   float h=.82+.16*float(i);
   float z=distanceToSurface*h;
   vec2 ground=vec2((film.x-.56)*z*1.76+.10*t,z+distanceTraveled);
   ground=mix(ground,orbitalParcel(ground,t),smoothstep(.026,.14,down));
   vec2 q=ground*vec2(1.17,2.05);
   vec2 curl=vec2(billows(q*.68+11.3),billows(q*.68-8.2))-.5;
   float banks=billows(q+1.58*curl);
   float wisps=billows(q*2.85+curl*2.6+vec2(14.,27.));
   float contour=.68*banks+.32*wisps;
   float density=smoothstep(.21,.74,contour);
   float nearDepth=max(0.,down);
   float sunlight=exp(-nearDepth*6.4);
   float shelf=smoothstep(.38,.74,contour);
   vec3 dusk=mix(vec3(.008,.015,.024),vec3(.036,.056,.071),density);
   vec3 silver=mix(vec3(.068,.084,.089),vec3(.44,.41,.31),sunlight);
   vec3 gas=dusk+silver*(.20+.91*shelf)*exp(-3.25*nearDepth)
            +vec3(.39,.27,.115)*sunlight*sunlight*(.22+.78*density);
   // As the camera descends, nearer crests overlap the far side first.
   float cover=smoothstep(-.003,.035,down+.015*(density-.5));
   float opacity=(.55+.40*density)*cover*descent*descent
                *mix(1.,.74+.12*density,smoothstep(.04,.18,down));
   inscatter+=through*opacity*gas;
   through*=1.-opacity;
 }
 vec3 crossed=background*through+inscatter;
 // Light below the rim scatters across the line of sight through the
 // foreground. Nothing in this pass changes the Kerr lens coordinates.
 crossed+=vec3(.84,.58,.29)*rim*descent;
 float thinHaze=exp(-max(0.,-down)*2.7)*(.21+.06*billows(film*3.2+.06*t));
 crossed+=vec3(.19,.26,.29)*thinHaze*descent*(1.-smoothstep(.0,.13,down))*(1.-min(crossed,1.));
 return nearClouds(crossed,film,down,descent,t);
}
