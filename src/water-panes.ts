import * as T from 'three';
import {tankMirror} from './water-mirrors';
import {roomReflectionGLSL} from './room-light';
import {glslVec3,roomBounds} from './apartment-plan';

const definitions=[
  ['Left',new T.Vector3(-1,0,0),new T.Vector3(-44.44,22,0)],
  ['Right',new T.Vector3(1,0,0),new T.Vector3(44.44,22,0)],
  ['Back',new T.Vector3(0,0,-1),new T.Vector3(0,22,-21.91)],
  ['Front',new T.Vector3(0,0,1),new T.Vector3(0,22,21.91)]
] as const;
export function paneMirrors(renderer:T.WebGLRenderer,scene:T.Scene,size:number,history:boolean){
  const mirrors=definitions.map(([name,n,p])=>{
    const dim=n.x?new T.Vector3(.15,43,44):new T.Vector3(89,43,.15);
    return {name,n,p,box:new T.Box3().setFromCenterAndSize(p,dim),...tankMirror(renderer,scene,n,p,size,history)};
  });
  const uniforms:Record<string,T.IUniform>={};
  for(const m of mirrors){
    uniforms['pane'+m.name]=m.image;uniforms['mat'+m.name]={value:m.matrix};
    uniforms['priorPane'+m.name]=m.priorImage;uniforms['priorMat'+m.name]=m.priorMatrix;uniforms['mixPane'+m.name]=m.blend;
  }
  function select(camera:T.PerspectiveCamera,frustum:T.Frustum,visible:ReturnType<typeof tankMirror>[]){
    const eye=camera.position;
    for(const m of mirrors){
      if(!frustum.intersectsBox(m.box))continue;
      const normalDistance=Math.abs(m.n.dot(eye)-m.n.dot(m.p));
      const across=m.n.x?Math.abs(eye.z)+22:Math.abs(eye.x)+44.5;
      const vertical=Math.max(Math.abs(eye.y),Math.abs(eye.y-43));
      // A pane viewed close to its normal cannot reach the TIR band anywhere in its bounds.
      if(normalDistance>1.12*Math.hypot(across,vertical))continue;
      visible.push(m);
    }
  }
  return {uniforms,select};
}

export const paneGLSL=`
${roomReflectionGLSL}
uniform sampler2D paneLeft,paneRight,paneBack,paneFront;
uniform mat4 matLeft,matRight,matBack,matFront,worldClip;
#ifdef MIRROR_HISTORY
uniform sampler2D priorPaneLeft,priorPaneRight,priorPaneBack,priorPaneFront;
uniform mat4 priorMatLeft,priorMatRight,priorMatBack,priorMatFront;
uniform float mixPaneLeft,mixPaneRight,mixPaneBack,mixPaneFront;
vec3 reprojected(sampler2D image,mat4 matrix,sampler2D oldImage,mat4 oldMatrix,float weight,vec3 point,vec2 offset){
  vec3 recent=projected(image,matrix,point,offset);
  if(weight>=1.)return recent;
  return mix(projected(oldImage,oldMatrix,point,offset),recent,weight);
}
#endif
vec3 reflectedPane(vec3 p,vec3 n,vec2 offset){
  #ifdef MIRROR_HISTORY
  if(n.x<-.5)return reprojected(paneLeft,matLeft,priorPaneLeft,priorMatLeft,mixPaneLeft,p,offset);
  if(n.x>.5)return reprojected(paneRight,matRight,priorPaneRight,priorMatRight,mixPaneRight,p,offset);
  if(n.z<-.5)return reprojected(paneBack,matBack,priorPaneBack,priorMatBack,mixPaneBack,p,offset);
  return reprojected(paneFront,matFront,priorPaneFront,priorMatFront,mixPaneFront,p,offset);
  #else
  if(n.x<-.5)return projected(paneLeft,matLeft,p,offset);
  if(n.x>.5)return projected(paneRight,matRight,p,offset);
  if(n.z<-.5)return projected(paneBack,matBack,p,offset);
  return projected(paneFront,matFront,p,offset);
  #endif
}
vec3 roomThroughGlass(vec3 p,vec3 r,vec3 n){
  vec3 air=refract(r,-n,1.333);
  if(dot(air,air)<.1)return vec3(.11,.12,.105);
  vec3 b=mix(${glslVec3(roomBounds.min)},${glslVec3(roomBounds.max)},step(vec3(0.),air));
  vec3 farT=(b-p)/(sign(air+vec3(.00001))*max(abs(air),vec3(.0001)));
  float t=min(farT.x,min(farT.y,farT.z));vec3 end=p+t*air;
  float soft=.81+.19*clamp((end.y+45.)/166.,0.,1.);
  vec3 room=vec3(.155,.151,.132)*soft;
  if(air.y<0.){
    float oak=1.-smoothstep(-12.,34.,farT.y-min(farT.x,farT.z));
    vec3 floorColor=vec3(.151,.142,.113)*(.97+.03*sin(end.x*.08+sin(end.z*.055)));
    room=mix(room,floorColor,oak*smoothstep(.16,.72,-air.y));
  }
  return mix(mix(room,room*vec3(.085,.13,.24),night),roomEnvironment(air),.44);
}
vec3 paneAt(vec3 src,vec2 uv,vec3 r,float hit,float depth,bool entering){
  if(hit<.001||hit>=depth-.012)return src;
  vec3 p=eye+r*hit;float dx=abs(abs(p.x)-44.4),dz=abs(abs(p.z)-21.89);
  if(min(dx,dz)>.12||p.y<3.4||p.y>43.)return src;
  vec3 n=dx<dz?vec3(sign(p.x),0.,0.):vec3(0.,0.,sign(p.z));
  float mu=abs(dot(r,n));
  if(!entering){
    float tir=1.-smoothstep(.655,.670,mu);
    float f=.017+.983*pow(1.-mu,5.);
    bool wetEye=abs(eye.x)<44.46&&abs(eye.z)<21.95&&eye.y<43.;
    vec3 outside=wetEye?roomThroughGlass(p,r,n):src*mix(vec3(.83,.85,.81),vec3(1.),smoothstep(.68,1.,mu));
    float reflecting=max(tir,f);
    if(reflecting<.032)return outside;
    vec3 reflected=reflectedPane(p,n,vec2(0.));
    return reflecting>.995?reflected:mix(outside,reflected,reflecting);
  }
  vec3 through=refract(r,n,1./1.333);
  vec4 uvp=worldClip*vec4(p+through*min(30.,depth-hit),1.);
  vec2 shift=clamp(uvp.xy/uvp.w*.5+.5-uv,vec2(-.055),vec2(.055));
  float angle=1.-mu;
  float weight=smoothstep(.48,.57,angle);
  if(weight>.995)return reflectedPane(p,n,vec2(0.));
  vec2 sampleUV=uv+shift*.70*smoothstep(.21,.60,angle);
  vec3 transmission=angle<.214?src:texture2D(source,clamp(sampleUV,.001,.999)).rgb;
  if(weight>.001)transmission=mix(transmission,reflectedPane(p,n,vec2(0.)),weight);
  float f=.014+.986*pow(angle,5.);
  return mix(transmission,roomEnvironment(reflect(r,n)),f*roomReflectivity*(1.-weight));
}
`;
