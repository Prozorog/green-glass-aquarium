import {waveSample} from './waves';

// The tree crown and the long arm above the water shade the surface below them.
const canopyGLSL=`
#ifndef AQ_CANOPY
#define AQ_CANOPY
float canopy(vec2 xz){
  vec2 c=(xz-vec2(14.,-11.))/vec2(26.,9.5);float crown=1.-smoothstep(.55,1.12,length(c));
  vec2 a=vec2(16.,-11.6),ba=vec2(-29.4,-8.6)-a,pa=xz-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  float arm=1.-smoothstep(mix(3.4,1.,h),mix(6.,3.,h),length(pa-ba*h));
  float mass=1.-smoothstep(5.,9.,length((xz-vec2(28.,-14.))/vec2(1.3,1.)));
  return 1.-max(crown*.66,max(arm*.72,mass*.78));
}
#endif
`;
export const causticGLSL=waveSample+canopyGLSL+`
uniform float waterEnabled;
// Caustics: bright moving lines with slightly darker gaps, so they read at a glance from the Tank view.
float waterLight(vec3 p,float time){
  if(waterEnabled<.5)return 0.;
  float depth=clamp(43.-p.y,0.,40.);
  vec2 at=p.xz+depth*vec2(-.095,.072);
  vec4 lens=wavesAt(at);
  vec2 uv=waveUV(at-lens.yz*depth*.155);
  vec2 spread=vec2(.0019,.0030)*depth/39.;
  float line=texture2D(waveMap,uv+spread).a*.60+texture2D(waveMap,uv-spread).a*.40;
  float lit=smoothstep(.36,.88,line);
  return (mix(-.17,.95,lit)+.5*lit*lit)*canopy(p.xz);
}
float depthLight(float y){return mix(.60,1.,clamp((y-4.)/39.,0.,1.));}
`;

export const shaftGLSL=(lite:boolean)=>canopyGLSL+`
float shafts(vec3 r,vec2 interval){
  float lengthInWater=interval.y-interval.x;if(lengthInWater<.001||interval.x>96.)return 0.;
  vec3 start=eye+r*interval.x;float integrated=0.;
  for(int i=0;i<${lite?6:10};i++){
    float k=float(i)*${lite?'1.67':'1.0'},surfaceX=-39.+k*8.5+2.4*sin(k*4.47);
    vec2 center=vec2(surfaceX,.6+3.7*sin(k*2.71+.55));
    float gust=sin(clock*.34+k*4.21);
    vec2 tilt=vec2(.10*sin(k*2.1)+.048*gust,.08+.05*cos(k*3.25));
    vec2 origin=start.xz-center-(43.-start.y)*tilt;
    vec2 drift=r.xz+r.y*tilt;
    float nearest=clamp(-dot(origin,drift)/max(.0001,dot(drift,drift)),0.,lengthInWater);
    vec2 crossSection=origin+drift*nearest;vec3 at=start+r*nearest;
    float width=1.2+1.15*(.5+.5*sin(k*3.71))+(43.-at.y)*.022;
    float d2=dot(crossSection,crossSection)/(width*width);
    float overlap=min(lengthInWater,2.8*width/max(.13,length(drift)));
    if(d2<5.){
      float ripple=wavesAt(center+tilt*(43.-at.y)).a;
      integrated+=exp(-d2*1.6)*overlap*(.49+.51*ripple)*smoothstep(4.,34.,at.y)*canopy(center);
    }
  }
  float view=1.-smoothstep(10.,96.,interval.x);
  return integrated*${lite?'.017':'.0138'}*view*(1.-.90*night);
}
`;
