import * as T from 'three';

// Ray distances and attenuation coefficients are in centimetres in world space.
export const volumeGLSL = `
uniform mat4 inverseProjection, cameraWorld;
uniform vec3 eye;
uniform float night, evening, enableVolume;
vec3 surfacePosition(vec2 uv,float d){
  vec4 v=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);
  return (cameraWorld*vec4(v.xyz/v.w,1.)).xyz;
}
vec2 waterBox(vec3 o,vec3 r,float hit){
  vec3 inv=sign(r+vec3(1.e-12))/max(abs(r),vec3(1.e-7));
  vec3 a=(vec3(-44.4,3.45,-21.89)-o)*inv,b=(vec3(44.4,43.,21.89)-o)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float enter=max(0.,max(lo.x,max(lo.y,lo.z))),leave=min(hit,min(hi.x,min(hi.y,hi.z)));
  // Clip the lower face against the soil slope. The depth buffer supplies local relief.
  float h=o.y+.127*o.z-6.50,dh=r.y+.127*r.z;
  if(abs(dh)>1.e-6){float ground=-h/dh;if(dh>0.)enter=max(enter,ground);else leave=min(leave,ground);}
  return vec2(enter,max(enter,leave));
}
vec3 waterVolume(vec3 c,vec3 midpoint,float path){
  const vec3 absorption=vec3(.0030,.0012,.0026);
  const float scatter=.0025;
  const vec3 extinction=absorption+scatter;
  const vec3 luminance=vec3(.2126,.7152,.0722);
  float midLight=mix(.70,1.,clamp((midpoint.y-4.)/39.,0.,1.));
  vec3 incident=mix(vec3(.159,.181,.144),vec3(.016,.030,.056),night)*midLight;
  incident*=mix(vec3(1.),vec3(1.12,.84,.65),evening);
  vec3 transmittance=exp(-extinction*path);
  vec3 redirected=incident*(scatter/extinction)*(1.-transmittance);
  float lost=dot(c*(1.-transmittance),luminance);
  float fill=mix(.67,.20,smoothstep(3.,37.,path));
  return c*transmittance+redirected*clamp(fill*lost/max(1.e-6,dot(redirected,luminance)),0.,1.);
}
`;

// This final display transform is identical for the visible canvas and both proof readbacks.
export const displayGLSL = `
uniform float exposure;
vec3 displayRGB(vec3 color){
  color*=exposure;
  const mat3 inputMat=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
  const mat3 outputMat=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 v=inputMat*max(color,vec3(0.))*(.96/.6);
  v=clamp(outputMat*((v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081)),0.,1.);
  return mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(vec3(.0031308),v));
}
`;

const linear=new Float64Array(256);
for(let i=0;i<256;i++){const s=i/255;linear[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
const labCurve=(v:number)=>v>.0088564517?Math.cbrt(v):7.787037*v+16/116;
function lab(p:Uint8Array,i:number,v:Float64Array){
  const r=linear[p[i]],g=linear[p[i+1]],b=linear[p[i+2]];
  const x=labCurve((.4124564*r+.3575761*g+.1804375*b)/.95047);
  const y=labCurve(.2126729*r+.7151522*g+.072175*b);
  const z=labCurve((.0193339*r+.119192*g+.9503041*b)/1.08883);
  v[0]=116*y-16;v[1]=500*(x-y);v[2]=200*(y-z);
}
export function measureVolume(renderer:T.WebGLRenderer,w:number,h:number,render:(target:T.WebGLRenderTarget,on:boolean)=>void){
  const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  const off=new Uint8Array(w*h*4),on=new Uint8Array(off.length);
  try{
    render(target,false);renderer.readRenderTargetPixels(target,0,0,w,h,off);
    render(target,true);renderer.readRenderTargetPixels(target,0,0,w,h,on);
  }finally{renderer.setRenderTarget(null);target.dispose();}
  const bounds=['0–10','10–20','20–35','>35'],count=[0,0,0,0],sum=[0,0,0,0];
  const a=new Float64Array(3),b=new Float64Array(3);
  for(let i=0;i<on.length;i+=4){
    const bin=on[i+3]-1;if(bin<0||bin>3)continue;
    lab(off,i,a);lab(on,i,b);count[bin]++;sum[bin]+=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  }
  return bounds.map((range,i)=>({range,pixels:count[i],meanDeltaE76:count[i]?sum[i]/count[i]:null}));
}
