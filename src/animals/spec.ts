import {clamp,mix,smooth} from '../shared';
export type Profile=[number,number,number,number][];
export type Mark=(p:Pigment,u:number,y:number,v:number)=>void;
export interface Species {
  id:string; name:string; latin:string; fact:string; count:number; length:number; depth:string;
  profile:Profile; eye:[number,number,number]; iris:number; fin:number; fork:number;
  dorsal:[number,number,number]; anal:[number,number,number]; adipose?:boolean;
  bodyEnd:number; speed:number; paint:Mark; ref:string;
}
export class Pigment {
  r=0;g=0;b=0;a=1;ir=0;
  set(c:number){this.r=c>>16;this.g=(c>>8)&255;this.b=c&255;return this;}
  add(c:number,t:number){t=clamp(t,0,1);this.r=mix(this.r,c>>16,t);this.g=mix(this.g,(c>>8)&255,t);this.b=mix(this.b,c&255,t);return this;}
}
export const band=(x:number,a:number,b:number,feather:number)=>smooth(a-feather,a+feather,x)*(1-smooth(b-feather,b+feather,x));
export function contour(p:Profile,t:number,axis:1|2|3){
  t=clamp(t,0,1);let i=0;while(i<p.length-2&&t>p[i+1][0])i++;
  const a=p[i],b=p[i+1],prev=p[Math.max(0,i-1)],next=p[Math.min(p.length-1,i+2)],d=b[0]-a[0],u=(t-a[0])/d;
  const tangent=(lo:number,hi:number,span:number)=>lo*hi<=0?0:Math.sign(lo)*Math.min(Math.abs(span),2*Math.abs(lo),2*Math.abs(hi));
  const sec=(b[axis]-a[axis])/d;
  const m0=i===0?sec:tangent((a[axis]-prev[axis])/(a[0]-prev[0]),sec,(b[axis]-prev[axis])/(b[0]-prev[0]));
  const m1=i===p.length-2?sec:tangent(sec,(next[axis]-b[axis])/(next[0]-b[0]),(next[axis]-a[axis])/(next[0]-a[0]));
  return (2*u**3-3*u*u+1)*a[axis]+(u**3-2*u*u+u)*d*m0+(-2*u**3+3*u*u)*b[axis]+(u**3-u*u)*d*m1;
}
export const axial=(s:Species,u:number)=>.5-(.5-s.bodyEnd)*u;
