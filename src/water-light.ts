import {waveSample} from './waves';

export const causticGLSL=waveSample+`
uniform float waterEnabled;
float waterLight(vec3 p,float time){
  if(waterEnabled<.5)return 0.;
  float depth=clamp(43.-p.y,0.,40.);
  vec2 at=p.xz+depth*vec2(-.095,.072);
  vec4 lens=wavesAt(at);
  vec2 uv=waveUV(at-lens.yz*depth*.12);
  vec2 spread=vec2(.0025,.0045)*depth/39.;
  float line=texture2D(waveMap,uv).a*.54+texture2D(waveMap,uv+spread).a*.23+texture2D(waveMap,uv-spread).a*.23;
  return mix(.255,.076,smoothstep(26.,70.,distance(cameraPosition,p)))*line;
}
float depthLight(float y){return mix(.60,1.,clamp((y-4.)/39.,0.,1.));}
`;

export const shaftGLSL=`
float shafts(vec3 r,vec2 interval){
  float lengthInWater=interval.y-interval.x;if(lengthInWater<.001)return 0.;
  vec3 start=eye+r*interval.x;float integrated=0.;
  for(int i=0;i<10;i++){
    float k=float(i),surfaceX=-39.+k*8.5+2.4*sin(k*4.47);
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
    float ripple=wavesAt(center+tilt*(43.-at.y)).a;
    integrated+=exp(-d2*1.6)*overlap*(.47+.53*ripple)*smoothstep(4.,40.,at.y);
  }
  float view=mix(.23,1.,1.-smoothstep(30.,85.,interval.x));
  return integrated*.0072*view*(1.-.90*night);
}
`;
