// Soft aperture ghost from the off-axis disc. Its edge and the dispersed
// inner reflection cross the glass as well as the sky in the film plane.
vec3 lookbackFlare(vec2 uv,float t){
 vec2 px=vec2(uv.x,1.-uv.y)*vec2(768.,432.);
 float entry=smoothstep(.08,.78,t),body=smoothstep(.37,.88,t);
 float y=mix(-44.,138.,t)+10.*sin(3.1416*t);
 vec2 pupil=px-vec2(66.+11.*t,y);
 vec2 a=pupil/vec2(66.,60.);
 float hex=max(abs(a.y),max(abs(.866*a.x+.50*a.y),abs(.866*a.x-.50*a.y)));
 float aperture=1.-smoothstep(.68,1.17,hex);
 float fog=exp(-dot(pupil/vec2(145.,94.),pupil/vec2(145.,94.)));
 vec2 fringe=(px-vec2(-39.+9.*t,y-21.))/vec2(55.,78.);
 float blue=exp(-.78*dot(fringe,fringe));
 vec2 spot=px-vec2(84.+3.*(1.-t),y);
 spot.x-=spot.y*.22;
 vec2 violet=(spot+vec2(1.4,2.2))/vec2(6.6,9.3);
 vec2 cyan=(spot-vec2(1.1,.2))/vec2(3.7,6.2);
 float glass=smoothstep(.45,.86,t);
 return entry*(fog*vec3(.029,.019,.065)+blue*vec3(.076,.045,.270))
   +body*aperture*vec3(.125,.041,.090)
   +glass*(vec3(.025,.055,.28)*exp(-dot(violet,violet))+vec3(.012,.32,.51)*exp(-dot(cyan,cyan)));
}
