export const surfaceGLSL=`
uniform sampler2D surfaceMirror;
uniform mat4 surfaceMatrix;
vec3 projected(sampler2D image,mat4 m,vec3 point,vec2 offset){
  vec4 clip=m*vec4(point,1.);vec2 coords=clip.xy/clip.w;
  return textureLod(image,clamp(coords+offset,.001,.999),0.).rgb;
}
vec3 ceilingLight(vec3 p,vec3 air){
  vec2 led=p.xz+air.xz*((50.74-p.y)/max(.045,air.y));
  vec3 ceiling=mix(vec3(.226,.218,.191),vec3(.023,.036,.065),night);
  ceiling*=.82+.23*max(air.y,0.)+.11*smoothstep(-.6,.8,-air.x+air.z*.3);
  float across=abs(led.y+1.7),ends=1.-smoothstep(42.4,43.1,abs(led.x));
  float facet=wavesAt(p.xz).z;float diffusion=.29+.71*smoothstep(-.52,.44,cos(led.x*1.87+facet*12.)*.58+facet*2.1);
  float strip=(1.-smoothstep(.32,.86,across))*ends*diffusion;
  return ceiling+mix(vec3(1.9,2.02,1.91),vec3(.075,.17,.45),night)*(strip+.078*ends*exp(-across*.60));
}
vec3 interfaceTop(vec3 src,vec2 uv,vec3 ray,float stop,out float topHit){
  topHit=-1.;if(abs(ray.y)<.009)return src;
  float t=(43.-eye.y)/ray.y;
  if(t<=0.||t>stop+2.)return src;
  vec3 p=eye+ray*t;vec4 field=wavesAt(p.xz);
  for(int j=0;j<2;j++){
    float slope=ray.y-dot(field.yz,ray.xz);if(abs(slope)<.015)break;
    t-=clamp((p.y-43.-field.x)/slope,-1.7,1.7);p=eye+t*ray;field=wavesAt(p.xz);
  }
  if(t<=0.||t>stop||abs(p.x)>44.4||abs(p.z)>21.89)return src;topHit=t;
  vec3 n=normalize(vec3(-field.y,1.,-field.z));bool below=ray.y>0.;
  float mu=abs(dot(ray,n)),f=.0204+.9796*pow(1.-mu,5.);
  vec2 bend=field.yz*vec2(.042,.057);
  vec3 reflection=projected(surfaceMirror,surfaceMatrix,p+reflect(ray,n)*23.,bend*.16);
  if(below){
    float critical=sqrt(1.-1./(1.333*1.333)),tir=1.-smoothstep(critical-.026,critical+.026,mu);
    vec3 air=refract(ray,-n,1.333);
    src=mix(ceilingLight(p,air),reflection*.92,max(f,tir));
  }else{
    vec3 through=texture2D(source,clamp(uv+vec2(field.y,-field.z)*.012,.001,.999)).rgb;
    src=mix(through,ceilingLight(p,reflect(ray,n)),f);
  }
  float sparkle=pow(max(0.,dot(reflect(ray,n),normalize(vec3(-.12,.97,-.19)))),75.);
  return src+vec3(.055,.068,.059)*sparkle*(1.-.84*night);
}
`;
