import * as T from 'three';
import {random} from './shared';
import {clock,night} from './lighting';
import {waveSample,waveTexture,waterSwitch} from './waves';
import {algae} from './algae';

export function suspendedMatter(renderer:T.WebGLRenderer,sceneDepth:T.DepthTexture,lite:boolean){
  const scene=new T.Scene();scene.background=new T.Color(0);
  const image=new T.WebGLRenderTarget(1,1,{type:lite?T.UnsignedByteType:T.HalfFloatType,depthBuffer:false});
  const rng=random(47199),count=2032,positions=new Float32Array(count*3),seed=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    positions.set([(rng()-.5)*87,4+rng()*38.7,(rng()-.5)*43],i*3);
    seed.set([rng()*100+(i>=2000?100:0),i>=2000?.055+.071*rng():.02+.04*rng()],i*2);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('grain',new T.BufferAttribute(seed,2));
  const uniforms={sceneDepth:{value:sceneDepth},resolution:{value:new T.Vector2(1,1)},waveMap:waveTexture,clock,night,algae,enabled:waterSwitch,pixels:{value:1080},focus:{value:10},inside:{value:0},lite:{value:Number(lite)}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:waveSample+`
      attribute vec2 grain;uniform float clock,night,enabled,pixels,focus,inside,lite,algae;
      varying float brightness,debris;
      void main(){
        float k=grain.x,t=clock;vec3 p=position;debris=step(100.,k);
        float outflow=exp(-pow((p.z+15.)/9.,2.)-pow((p.y-35.)/7.,2.));
        p.x=mod(p.x+43.5-t*(.13+.62*outflow)+.4*sin(t*.44+k),87.)-43.5;
        p.z=mod(p.z+21.45+.72*sin(t*.22+k)+.35*sin(t*.53+k*2.),42.9)-21.45;
        p.y+=.44*sin(t*.28+k*.71)+.16*cos(t*.67+k);
        vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
        float lens=pixels*.5*projectionMatrix[1][1]/max(.3,-eye.z);
        float diameter=grain.y*lens;
        float bokeh=inside*clamp(abs(-eye.z-focus)/max(1.,-eye.z)*2.6,0.,4.);
        gl_PointSize=clamp(diameter+1.2+bokeh,1.35,19.);
        float coverage=min(1.,diameter*diameter/(gl_PointSize*gl_PointSize));
        float sky=smoothstep(5.,39.,p.y),beam=.52+.48*wavesAt(p.xz).a;
        brightness=enabled*(.078+.74*sky)*beam*coverage*(1.-.72*night);
        if(lite>.5&&k>57.&&debris<.5)brightness*=1.-smoothstep(16.,36.,-eye.z);
        if(debris>.5)brightness*=algae*1.6;
        if(p.y<6.6-.127*p.z||p.y>42.85)brightness=0.;
      }`,fragmentShader:`
      uniform sampler2D sceneDepth;uniform vec2 resolution;varying float brightness,debris;void main(){
        if(gl_FragCoord.z>texture2D(sceneDepth,gl_FragCoord.xy/resolution).r+.000002)discard;
        float radius=length(gl_PointCoord-.5)*2.;
        float disc=exp(-radius*radius*2.25)*(1.-smoothstep(.64,1.,radius));
        gl_FragColor=vec4(mix(vec3(.80,.86,.70),vec3(.69,.43,.20),debris),disc*brightness);
      }`});
  const points=new T.Points(geometry,material);points.frustumCulled=false;points.renderOrder=4;scene.add(points);
  return {texture:image.texture,resize(w:number,h:number){
    const scale=lite?.72:1,x=Math.max(1,Math.round(w*scale)),y=Math.max(1,Math.round(h*scale));
    image.setSize(x,y);uniforms.resolution.value.set(x,y);uniforms.pixels.value=y;
  },
    async prepare(camera:T.Camera){renderer.setRenderTarget(image);await renderer.compileAsync(scene,camera);},
    draw(camera:T.Camera,focus:number,inside:boolean){uniforms.focus.value=focus;uniforms.inside.value=inside?1:0;renderer.setRenderTarget(image);renderer.render(scene,camera);}
  };
}
