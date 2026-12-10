export function isco(a){
  const z=1+Math.cbrt(1-a*a)*(Math.cbrt(1+a)+Math.cbrt(1-a)),w=Math.sqrt(3*a*a+z*z);
  return 3+w-Math.sqrt((3-z)*(3+z+2*w));
 }
 const GM=1.32712440018e28,c=299792458,Tg=GM/c**3;
export {Tg};
 export function discFlux(a,ri){
  const flux=new Float32Array(1024);
  let sum=0,lastL=0,lastD=0;
  for(let i=0;i<flux.length;i++){
   const r=ri*(48/ri)**(i/1023),k=r**1.5,omega=1/(k+a);
   const D=Math.sqrt(1-3/r+2*a/k)/(1+a/k);
   const L=(r*r-2*a*Math.sqrt(r)+a*a)/(r**.75*Math.sqrt(k-3*Math.sqrt(r)+2*a));
   if(i)sum+=.5*(D+lastD)*(L-lastL);
   flux[i]=1.5*Math.sqrt(r)*omega*omega*sum/(r*D*D);
   lastL=L;lastD=D;
  }
  return flux;
}
