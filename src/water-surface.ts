import {roomReflectionGLSL} from './room-light';
import {glslNumber,pendant} from './corner';
import {airGLSL} from './above-water';

export const surfaceGLSL=`
${airGLSL}
${roomReflectionGLSL}
uniform sampler2D surfaceMirror,depthMap;
uniform mat4 surfaceMatrix;
uniform float mirrorPixel,algae,tankPower,moonPower,roomDark;
#ifdef MIRROR_HISTORY
uniform sampler2D priorSurfaceMirror;
uniform mat4 priorSurfaceMatrix;
uniform float mixSurfaceMirror;
#endif
vec3 projected(sampler2D image,mat4 m,vec3 point,vec2 offset){
  vec4 clip=m*vec4(point,1.);vec2 coords=clip.xy/clip.w;
  vec2 distances=min(coords,1.-coords);
  float edge=smoothstep(.005,.045,min(distances.x,distances.y));
  vec2 p=coords+offset*edge;
  vec3 fallback=mix(vec3(.121,.117,.105),vec3(.017,.026,.049),roomDark);
  if(clip.w<.001||edge<.001)return fallback;
  return mix(fallback,textureLod(image,clamp(p,.003,.997),0.).rgb,edge);
}
// Above the water: the pendant's diffuser, the lit plaster behind and the dim room.
vec3 ceilingLight(vec3 p,vec3 air){
  vec3 room=roomEnvironment(air);
  if(airReady>.5)return airView(p,air,room);
  if(air.y<.04)return room;
  vec2 bar=p.xz+air.xz*((${glslNumber(pendant.center.y)}-p.y)/air.y)-vec2(${glslNumber(pendant.center.x)},${glslNumber(pendant.center.z)});
  float facet=wavesAt(p.xz).z;
  float diffusion=.55+.45*smoothstep(-.52,.44,cos(bar.x*1.37+facet*12.)*.58+facet*2.1);
  float ends=1.-smoothstep(${glslNumber(pendant.width*.5-1.4)},${glslNumber(pendant.width*.5-.2)},abs(bar.x));
  float across=1.-smoothstep(${glslNumber(pendant.depth*.5-1.6)},${glslNumber(pendant.depth*.5-.4)},abs(bar.y));
  return room+(vec3(1.9,2.02,1.91)*tankPower+vec3(.075,.17,.45)*moonPower)*across*ends*diffusion;
}
vec3 interfaceTop(vec3 src,vec2 uv,vec3 ray,float stop,out float topHit){
  topHit=-1.;if(abs(ray.y)<.009)return src;
  float t=(43.-eye.y)/ray.y;
  if(t<=0.||t>stop+2.)return src;
  vec3 p=eye+ray*t;
  float inset=min(44.4-abs(p.x),21.89-abs(p.z));
  if(inset<-.12)return src;
  vec4 field=wavesAt(p.xz);
  for(int j=0;j<2;j++){
    float shore=smoothstep(.05,2.2,min(44.4-abs(p.x),21.89-abs(p.z)));
    float slope=ray.y-dot(field.yz,ray.xz)*shore;if(abs(slope)<.015)break;
    t-=clamp((p.y-43.-field.x*shore)/slope,-1.45,1.45);p=eye+t*ray;field=wavesAt(p.xz);
  }
  if(t<=0.||t>stop||abs(p.x)>44.4||abs(p.z)>21.89)return src;topHit=t;
  vec3 n=normalize(vec3(-field.y,1.,-field.z));bool below=ray.y>0.;
  float mu=abs(dot(ray,n)),f=.0204+.9796*pow(1.-mu,5.);
  vec2 bend=field.yz*vec2(.017,.030);
  vec3 bounce=reflect(ray,n);
  bool wetEye=abs(eye.x)<44.4&&abs(eye.z)<21.89&&eye.y<43.;
  if(below){
    vec3 reflection=projected(surfaceMirror,surfaceMatrix,p,bend);
    if(!wetEye){
      vec2 spread=vec2(mirrorPixel*1.25,0.);
      reflection=(reflection*2.+projected(surfaceMirror,surfaceMatrix,p,bend+spread)+projected(surfaceMirror,surfaceMatrix,p,bend-spread))*.25;
    }
    #ifdef MIRROR_HISTORY
    if(mixSurfaceMirror<1.)reflection=mix(projected(priorSurfaceMirror,priorSurfaceMatrix,p,bend),reflection,mixSurfaceMirror);
    #endif
    float critical=sqrt(1.-1./(1.333*1.333)),tir=1.-smoothstep(critical-.026,critical+.026,mu);
    if(wetEye){
      src=mix(ceilingLight(p,refract(ray,-n,1.333)),reflection*.89,max(f,tir));
    }else{
      float bright=dot(reflection,vec3(.21,.72,.07));
      float across=smoothstep(-21.9,21.9,p.z);
      vec3 darkMirror=vec3(.018,.025,.016)+reflection*.83/(1.+1.39*bright);
      float foliage=smoothstep(.014,.093,reflection.g-max(reflection.r,reflection.b));
      vec3 darkLeaf=vec3(.028,.056,.033)+min(reflection,vec3(.15))*.17;
      src=mix(darkMirror,darkLeaf,foliage*.83)*(.91+.09*across+.028*field.z);
    }
  }else{
    // The waves bend the view into the water, but never onto something in front of it (the glass rims and
    // the meniscus): those would smear into wavy copies of themselves.
    vec2 bent=clamp(uv+vec2(field.y,-field.z)*.012,.001,.999);
    float behind=length(surfacePosition(bent,texture2D(depthMap,bent).x)-eye);
    vec3 through=texture2D(source,behind<t+.35?uv:bent).rgb;
    src=mix(through,ceilingLight(p,bounce),f);
  }
  // A meniscus wherever something pierces the surface: the emersed root, a shrimp at the waterline.
  float contact=1.-smoothstep(.04,.55,stop-t);
  src=mix(src,src*.55+vec3(.42,.46,.42)*(tankPower*.85+.12+.08*moonPower),contact*.6);
  float corners=smoothstep(34.,44.,abs(p.x))*smoothstep(13.,21.9,abs(p.z));
  float film=algae*.12*corners*smoothstep(-.12,.13,field.x*.54+.08*sin(p.x*.76+p.z*1.12));
  return mix(src,vec3(.13,.17,.085)*(1.-.70*night),film);
}
`;
