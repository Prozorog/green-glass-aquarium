import * as T from 'three';
export const clock={value:0},night={value:0},evening={value:0};
export const resting={value:0},pearlingPower={value:0};
export const waveClock={value:0};

export const waterSwitch={value:1},inAquarium={value:0};
export const waveTexture:{value:T.Texture|null}={value:null};
// Where the root's branches pierce the surface (x, z, radius): ripples bend and scatter around each of them.
export const rootCrossings={value:Array.from({length:5},()=>new T.Vector3(0,0,0))};
export function setCrossings(list:number[]){rootCrossings.value.forEach((v,i)=>i*3+2<list.length?v.fromArray(list,i*3):v.set(0,0,0));}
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
  const target=new T.WebGLRenderTarget(lite?320:512,lite?160:256,{type:T.HalfFloatType,depthBuffer:false});
  waveTexture.value=target.texture;inAquarium.value=1;
  const material=new T.ShaderMaterial({uniforms:{t:waveClock,drops:{value:drops},wakes:{value:bubbleWakes},rootCrossings},toneMapped:false,depthTest:false,depthWrite:false,vertexShader:fullVertex,fragmentShader:`
    uniform float t;uniform vec4 drops[8],wakes[6];uniform vec3 rootCrossings[5];varying vec2 q;
    void wave(inout vec4 f,vec2 p,vec2 dir,float k,float amplitude,float phase){
      vec2 gradient=k*normalize(dir);float u=dot(p,gradient)+phase-t*k*2.55;
      f+=amplitude*vec4(sin(u),gradient*cos(u),-k*k*sin(u));
    }
    void ring(inout vec4 f,vec2 p,vec2 center,float age,float amplitude){
      if(age<0.||age>3.5)return;vec2 rad=p-center;float k=2.85,d=length(rad),delta=d-age*5.2;
      float env=exp(-delta*delta*.30-age*.95)*amplitude;
      float s=sin(delta*k),c=cos(delta*k);f+=vec4(s,rad/max(.09,d)*(k*c-.60*delta*s),-k*k*s)*env;
    }
    // A moving network of bright caustic lines: the edges of slowly drifting cells about 5 cm across,
    // with a finer second network, warped by the real wave slopes.
    vec2 cellHash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
    float cells(vec2 x,float time){
      vec2 n=floor(x),f=fract(x);float f1=8.,f2=8.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 g=vec2(float(i),float(j)),o=cellHash(n+g);
        o=.5+.42*sin(time*(.35+.25*o.yx)+6.2831*o);
        float d=length(g+o-f);
        if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d;
      }
      return 1.-smoothstep(0.,.17,f2-f1);
    }
    float network(vec2 at,float time){
      vec2 warp=vec2(sin(at.y*.21+time*.3),cos(at.x*.19-time*.27))*1.1;
      float a=cells((at+warp)/5.2,time*.8),b=cells((at-warp*.7)*vec2(.7,-.7)/3.4+11.3,time*.65);
      return clamp(a*.92+b*.38+a*b*.4,0.,1.);
    }
    void main(){
      vec2 p=(q-.5)*vec2(89.,44.);vec4 f=vec4(0.);
      // Wavefronts wrap around each branch and a faint scattered ring spreads from it.
      vec2 bent=p;vec4 rings=vec4(0.);float still=1.;
      for(int i=0;i<5;i++){
        vec3 c=rootCrossings[i];if(c.z<=0.)continue;
        vec2 rel=p-c.xy;float rd=max(length(rel),.01),rim=rd-c.z;
        bent+=rel/rd*c.z*1.25*exp(-max(rim,0.)*.24);
        float scatter=rim*2.2-t*5.6;rings+=vec4(sin(scatter),rel/rd*2.2*cos(scatter),-4.84*sin(scatter))*.026*exp(-max(rim,0.)*.2);
        still*=smoothstep(-.3,.5,rim);
      }
      wave(f,bent,vec2(.91,.40),.77,.115,.7);wave(f,bent,vec2(-.26,.96),1.22,.062,2.3);
      wave(f,bent,vec2(.82,-.48),1.84,.037,sin(t*.29)*.5);wave(f,bent,vec2(.48,.71),2.6,.016,2.7);
      f+=rings;f*=still;
      vec2 from=p-vec2(37.4,-17.8);float d=length(from);
      float envelope=exp(-d*.072)*(.45+.55*smoothstep(-.4,.82,dot(normalize(from+vec2(.001)),normalize(vec2(-.78,.42)))));
      float u=d*2.03-t*6.;f+=vec4(sin(u),from/max(d,.08)*2.03*cos(u),-4.12*sin(u))*.17*envelope;
      for(int i=0;i<8;i++)ring(f,p,drops[i].xy,t-drops[i].z,drops[i].w);
      for(int i=0;i<6;i++)ring(f,p,wakes[i].xy,t-wakes[i].z,wakes[i].w);
      float focus=smoothstep(.035,.275,-f.w),lines=network(p+f.yz*2.4,t);
      gl_FragColor=vec4(f.xyz,clamp(max(focus*.55,lines)+focus*lines*.5,0.,1.));
    }`});
  const scene=new T.Scene(),camera=new T.Camera();scene.add(fullTriangle(material));
  function draw(){renderer.setRenderTarget(target);renderer.render(scene,camera);}
  return Object.assign(draw,{async prepare(){renderer.setRenderTarget(target);await renderer.compileAsync(scene,camera);}});
}
