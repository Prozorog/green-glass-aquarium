import * as T from 'three';
import {glslNumber as number,room} from './apartment-plan';
import {fullTriangle,fullVertex} from './waves';

export function roomOcclusion(renderer:T.WebGLRenderer,uniforms:Record<string,T.IUniform>,lite:boolean){
  const shrink=lite?3:2;
  const target=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false});
  const scene=new T.Scene(),camera=new T.Camera();
  const material=new T.ShaderMaterial({uniforms,toneMapped:false,depthTest:false,depthWrite:false,vertexShader:fullVertex,fragmentShader:`
    varying vec2 q;
    uniform sampler2D depthMap;
    uniform mat4 inverseProjection,cameraWorld;
    uniform vec2 nearFar;
    vec3 positionAt(vec2 uv){
      float d=texture2D(depthMap,uv).r;
      float z=nearFar.x*nearFar.y/(nearFar.y-d*(nearFar.y-nearFar.x));
      return vec3((uv*2.-1.)*vec2(inverseProjection[0][0],inverseProjection[1][1])*z,-z);
    }
    float blocker(vec3 p,vec3 normal,vec2 offset){
      vec2 uv=q+offset;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
      vec3 delta=positionAt(uv)-p;
      float radius2=dot(delta,delta);
      float height=dot(delta,normal)*inversesqrt(max(.04,radius2));
      float falloff=smoothstep(.7,4.,radius2)*(1.-smoothstep(74.,492.,radius2));
      return smoothstep(.10,.65,height)*falloff;
    }
    void main(){
      vec3 p=positionAt(q),dx=dFdx(p),dy=dFdy(p);
      vec3 w=(cameraWorld*vec4(p,1.)).xyz;
      gl_FragColor=vec4(0.,0.,0.,1.);
      if(w.x<${number(room.left-2)}||w.z<${number(room.back-2)}||max(dot(dx,dx),dot(dy,dy))>81.)return;
      vec3 n=normalize(cross(dx,dy));
      vec2 stepSize=6.7/(max(1.,-p.z)*vec2(inverseProjection[0][0],inverseProjection[1][1]));
      float close=blocker(p,n,vec2(.35,.68)*stepSize)+blocker(p,n,vec2(-.64,.30)*stepSize)+
        blocker(p,n,vec2(.64,-.30)*stepSize)+blocker(p,n,vec2(-.35,-.68)*stepSize);
      float far=blocker(p,n,vec2(1.02,1.06)*stepSize)+blocker(p,n,vec2(-1.46,.62)*stepSize)+
        blocker(p,n,vec2(.79,-1.48)*stepSize)+blocker(p,n,vec2(-.65,-1.11)*stepSize);
      gl_FragColor.r=min(.43,close*.119+far*.105);
    }`});
  scene.add(fullTriangle(material));
  return {
    texture:target.texture,
    resize(w:number,h:number){target.setSize(Math.max(1,Math.round(w/shrink)),Math.max(1,Math.round(h/shrink)));},
    async prepare(){renderer.setRenderTarget(target);await renderer.compileAsync(scene,camera);},
    draw(){renderer.setRenderTarget(target);renderer.render(scene,camera);}
  };
}
