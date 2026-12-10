// Lens-specific structure is applied only to emission hits. hit.xy are radius
// and emission azimuth from the Kerr solver. No screen-space curve defines the rim.
vec3 discWeather(vec3 radiance,vec4 hit,vec2 film,float lens,float u,float t){
 bool skim=lens<2.5, overhead=lens>=2.5&&lens<3.5;
 float radius=hit.x;
 float azimuth=atan(sin(hit.y),cos(hit.y));
 float front=cos(azimuth);
 float taper=smoothstep(2.04,3.25,radius);  // keep the innermost image legible
 float speed=21.927/(pow(max(2.,radius),1.5)+.94);
 // Measuring azimuth around a circle avoids a seam. Neighbouring lanes open
 // out as the emitting surface comes into view around the nearer shoulder.
 float fan=smoothstep(-.24,.74,front);
 float lane=log(radius/4.4);
 float age=t*speed;
 vec2 orbital=vec2(cos(azimuth-age),sin(azimuth-age));
 float eddy=billows(orbital*2.9+vec2(lane*3.7,17.5));
 float braid=noise(orbital*4.3+vec2(lane*3.1+2.5*eddy,8.5));
 float displacement=(eddy-.5)*(.045+.46*fan)+(braid-.5)*.19*fan;
 float fold=billows(vec2(orbital.x*4.4+orbital.y*2.1,
                     (lane+displacement)*mix(26.,8.,fan)));
 float thread=smoothstep(.30,.73,.70*fold+.30*eddy);
 // Scatter preferentially in broken patches downstream: the bright cores
 // lose contrast at different distances and broaden into neighbouring eddies.
 float scattered=smoothstep(.08,.93,fan+.54*(braid-.5)+.32*(eddy-.5));
 float horizon=overhead?mix(.09,.54,u):(skim?mix(.52,.705,u):.175);
 float below=film.y-horizon+.015*sin(3.*film.x);
 float depth=.65/max(.066,below+.105);
 float travel=0.,side=0.;
 if(overhead){
   travel=2.08*.65*3.92/.45*(1./(.955-horizon)-1./(.955-.09));
   side=.12*t;
 }else if(skim){side=.94*t+.016*t*t;}else{side=.45*t;travel=.40*t;}
 vec2 ground=vec2((film.x-(overhead?.91:.48))*depth+side,depth+travel);
 vec2 q=ground*(overhead?vec2(4.4,2.):vec2(4.8,8.3));
 float plume=billows(q+vec2(7.,13.));
 float roll=billows(q*1.7+vec2(2.4*plume,1.4*plume));
 float cloud=smoothstep(.23,.77,.65*plume+.35*roll);
 float capturedLight=dot(radiance,vec3(.2126,.7152,.0722));
 float illumination=taper*max(smoothstep(.003,.083,capturedLight),
                               .96*smoothstep(4.5,7.5,radius));
 // Attenuation acts on radiance, not ray position. The far upper face cools
 // outwards while the tangent and its returning fibres remain illuminated.
 float limb=exp(-pow((lane-displacement*.55)/.61,2.));
 float far=1.-smoothstep(-.18,.48,front);
 vec3 mist=mix(vec3(.085,.062,.060),vec3(.85,.60,.34),cloud);
 vec3 crest=vec3(1.28,.87,.46)*(.13+1.02*thread)*(.37+.63*limb);
 vec3 streams=radiance*mix(.66,.28,scattered)+crest*(.34+.44*limb);
 float foreground=smoothstep(-.07,.20,below)*smoothstep(-.04,.60,front);
 // The return breaks up into lobes at different azimuths in adjacent lanes.
 float lobes=billows(vec2(orbital.x*3.7+lane*1.9,orbital.y*4.3-lane*2.6));
 float dissolved=smoothstep(-.04,.59,front+1.05*(lobes-.50));
 streams=mix(streams, mist*(.78+.46*lobes)+.15*radiance,
             dissolved*(.56+.27*cloud));
 vec3 blended=mix(streams,mist*(.83+.33*plume)+radiance*.15,
                   foreground*(.80+.19*scattered));
 float cooling=far*smoothstep(4.75,8.5,radius);
 blended=mix(blended,vec3(.02,.030,.043)+radiance*.075,cooling*.93);
 vec3 finished=mix(radiance,blended,illumination);
 if(overhead){
   // Suppress the outer, receding haze. This is a photometric falloff on
   // existing disk hits; the original ray map supplies every silhouette.
   float estuary=film.x-mix(.22,.46,u);
   float crossfade=smoothstep(.012,.40,estuary)* (1.-smoothstep(-.02,.15,below));
   float ripple=.84+.16*lobes;
   finished=mix(finished,vec3(.015,.026,.041)+.016*finished,crossfade*ripple);
   // Eddies on the receiving surface peel individual highlights away from
   // the brighter fibre. They travel with nearby gas, not screen-space time.
   float drifting=t*.33;
   vec2 receive=vec2((film.x-mix(.22,.46,u))*4.8+drifting,
                     below*10.8+.16*drifting);
   vec2 v=vec2(billows(receive+8.),billows(receive+29.))-.5;
   float curls=billows(receive*2.2+v*3.7);
   float pockets=smoothstep(.26,.68,curls+.32*(lobes-.5));
   float wake=(1.-smoothstep(.015,.25,estuary))
       *smoothstep(-.10,.045,below+.10*v.y)*(1.-smoothstep(.17,.43,below));
   vec3 hot=mix(vec3(.22,.129,.083),vec3(1.05,.75,.42),pockets);
   finished=mix(finished, .63*hot+.37*mist, wake*illumination*(.37+.56*lobes));
   float glare=exp(-abs(below)*9.)*(1.-smoothstep(-.04,.34,estuary));
   finished+=vec3(.32,.22,.10)*glare*illumination;
   vec3 litMist=mix(vec3(.33,.22,.16),vec3(.76,.57,.38),cloud);
   finished=mix(finished,litMist,.47*foreground*illumination);
 }
 return finished;
}
