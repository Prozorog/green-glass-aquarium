import * as T from 'three';
export const clock={value:0},night={value:0},evening={value:0};
export const resting={value:0},pearlingPower={value:0};
export const waveClock={value:0};

export const waterSwitch={value:1},inAquarium={value:0};
export const waveTexture:{value:T.Texture|null}={value:null};
// Where the emersed root pierces the surface (x, z, radius): ripples bend and scatter around it.
export const rootCrossing={value:new T.Vector3(30.5,-13.2,3.3)};
const drops=Array.from({length:8},()=>new T.Vector4(0,0,-100,.0));
export const bubbleWakes=Array.from({length:6},()=>new T.Vector4(0,0,-100,0));
let cursor=0;
export function disturb(x:number,z:number,time:number,amplitude:number){
  drops[cursor].set(x,z,time,amplitude);cursor=(cursor+1)%drops.length;
}
export function resetRipples(){for(const d of drops)d.z=-100;cursor=0;}

export const waveSample=`
uniform sampler2D waveMap;
vec2 waveUV(vec2 p){return clamp(p/vec2(89.,44.)+.5,.001,.999);}
vec4 wavesAt(vec2 p){return textureLod(waveMap,waveUV(p),0.);}
`;
export const fullVertex='varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export function fullTriangle(material:T.Material){
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;return mesh;
}
export function waveField(renderer:T.WebGLRenderer,lite:boolean){
  const target=new T.WebGLRenderTarget(lite?256:384,lite?128:192,{type:T.HalfFloatType,depthBuffer:false});
  waveTexture.value=target.texture;inAquarium.value=1;
  const material=new T.ShaderMaterial({uniforms:{t:waveClock,drops:{value:drops},wakes:{value:bubbleWakes},rootCrossing},toneMapped:false,depthTest:false,depthWrite:false,vertexShader:fullVertex,fragmentShader:`
    uniform float t;uniform vec4 drops[8],wakes[6];uniform vec3 rootCrossing;varying vec2 q;
    void wave(inout vec4 f,vec2 p,vec2 dir,float k,float amplitude,float phase){
      vec2 gradient=k*normalize(dir);float u=dot(p,gradient)+phase-t*k*2.55;
      f+=amplitude*vec4(sin(u),gradient*cos(u),-k*k*sin(u));
    }
    void ring(inout vec4 f,vec2 p,vec2 center,float age,float amplitude){
      if(age<0.||age>3.5)return;vec2 rad=p-center;float k=2.85,d=length(rad),delta=d-age*5.2;
      float env=exp(-delta*delta*.30-age*.95)*amplitude;
      float s=sin(delta*k),c=cos(delta*k);f+=vec4(s,rad/max(.09,d)*(k*c-.60*delta*s),-k*k*s)*env;
    }
    void main(){
      vec2 p=(q-.5)*vec2(89.,44.);vec4 f=vec4(0.);
      vec2 rel=p-rootCrossing.xy;float rd=max(length(rel),.01),rim=rd-rootCrossing.z;
      // Wavefronts wrap around the trunk and a faint scattered ring spreads from it.
      vec2 bent=p+rel/rd*rootCrossing.z*1.25*exp(-max(rim,0.)*.24);
      wave(f,bent,vec2(.91,.40),.77,.115,.7);wave(f,bent,vec2(-.26,.96),1.22,.062,2.3);
      wave(f,bent,vec2(.82,-.48),1.84,.037,sin(t*.29)*.5);wave(f,bent,vec2(.48,.71),2.6,.016,2.7);
      float scatter=rim*2.2-t*5.6;f+=vec4(sin(scatter),rel/rd*2.2*cos(scatter),-4.84*sin(scatter))*.026*exp(-max(rim,0.)*.2);
      f*=smoothstep(-.3,.5,rim);
      vec2 from=p-vec2(37.4,-17.8);float d=length(from);
      float envelope=exp(-d*.072)*(.45+.55*smoothstep(-.4,.82,dot(normalize(from+vec2(.001)),normalize(vec2(-.78,.42)))));
      float u=d*2.03-t*6.;f+=vec4(sin(u),from/max(d,.08)*2.03*cos(u),-4.12*sin(u))*.17*envelope;
      for(int i=0;i<8;i++)ring(f,p,drops[i].xy,t-drops[i].z,drops[i].w);
      for(int i=0;i<6;i++)ring(f,p,wakes[i].xy,t-wakes[i].z,wakes[i].w);
      gl_FragColor=vec4(f.xyz,smoothstep(.035,.275,-f.w));
    }`});
  const scene=new T.Scene(),camera=new T.Camera();scene.add(fullTriangle(material));
  function draw(){renderer.setRenderTarget(target);renderer.render(scene,camera);}
  return Object.assign(draw,{async prepare(){renderer.setRenderTarget(target);await renderer.compileAsync(scene,camera);}});
}
