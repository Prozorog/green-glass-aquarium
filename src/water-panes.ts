import * as T from 'three';
import {tankMirror} from './water-mirrors';

const definitions=[
  ['Left',new T.Vector3(-1,0,0),new T.Vector3(-44.44,22,0)],
  ['Right',new T.Vector3(1,0,0),new T.Vector3(44.44,22,0)],
  ['Back',new T.Vector3(0,0,-1),new T.Vector3(0,22,-21.91)],
  ['Front',new T.Vector3(0,0,1),new T.Vector3(0,22,21.91)]
] as const;
export function paneMirrors(renderer:T.WebGLRenderer,scene:T.Scene,size:number){
  const mirrors=definitions.map(([name,n,p])=>{
    const dim=n.x?new T.Vector3(.15,43,44):new T.Vector3(89,43,.15);
    return {name,n,p,box:new T.Box3().setFromCenterAndSize(p,dim),...tankMirror(renderer,scene,n,p,size)};
  });
  const uniforms:Record<string,T.IUniform>={};
  for(const m of mirrors){uniforms['pane'+m.name]={value:m.texture};uniforms['mat'+m.name]={value:m.matrix};}
  const frustum=new T.Frustum(),vp=new T.Matrix4(),dir=new T.Vector3();
  function update(camera:T.PerspectiveCamera,frame:number,force:boolean){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    camera.getWorldDirection(dir);
    mirrors.forEach((m,i)=>{
      if(!force && (frame+i)%3!==0)return;
      if(!frustum.intersectsBox(m.box))return;
      if(Math.abs(m.n.dot(dir))>.90 && Math.abs(m.n.dot(camera.position)-m.n.dot(m.p))>90)return;
      m.update(camera);
    });
  }
  return {uniforms,update};
}

export const paneGLSL=`
uniform sampler2D paneLeft,paneRight,paneBack,paneFront;
uniform mat4 matLeft,matRight,matBack,matFront,worldClip;
vec3 reflectedPane(vec3 p,vec3 n,vec2 offset){
  if(n.x<-.5)return projected(paneLeft,matLeft,p,offset);
  if(n.x>.5)return projected(paneRight,matRight,p,offset);
  if(n.z<-.5)return projected(paneBack,matBack,p,offset);
  return projected(paneFront,matFront,p,offset);
}
vec3 paneAt(vec3 src,vec2 uv,vec3 r,float hit,float depth,bool entering){
  if(hit<.001||hit>=depth-.012)return src;
  vec3 p=eye+r*hit;float dx=abs(abs(p.x)-44.4),dz=abs(abs(p.z)-21.89);
  if(min(dx,dz)>.12||p.y<3.4||p.y>43.)return src;
  vec3 n=dx<dz?vec3(sign(p.x),0.,0.):vec3(0.,0.,sign(p.z));
  float mu=abs(dot(r,n));
  if(!entering){
    float tir=1.-smoothstep(.642,.683,mu);
    float f=.022+.978*pow(1.-mu,5.);
    vec3 outside=src*mix(vec3(.83,.85,.81),vec3(1.),smoothstep(.68,1.,mu));
    if(max(f,tir)<.032)return outside;
    return mix(outside,reflectedPane(p,n,vec2(0.)),max(f,tir));
  }
  vec3 through=refract(r,n,1./1.333);
  vec4 uvp=worldClip*vec4(p+through*min(30.,depth-hit),1.);
  vec2 shift=clamp(uvp.xy/uvp.w*.5+.5-uv,vec2(-.055),vec2(.055));
  // At a corner the entrance and exit panes read as two different interfaces.
  float angle=1.-mu;vec3 refracted=texture2D(source,clamp(uv+shift*.77,.001,.999)).rgb;
  src=mix(src,refracted,smoothstep(.04,.62,angle)*.64);
  float grazing=smoothstep(.30,.79,angle)*.89;
  if(grazing>.002)src=mix(src,reflectedPane(p,n,shift*.33),grazing);
  return src;
}
`;
