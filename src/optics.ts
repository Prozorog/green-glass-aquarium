import * as T from 'three';
import {waveField,waveTexture,waveSample,fullTriangle,fullVertex,waterSwitch} from './waves';
import {tankMirror} from './water-mirrors';
import {suspendedMatter} from './motes';
import {shaftGLSL} from './water-light';
import {paneMirrors,paneGLSL} from './water-panes';
import {surfaceGLSL} from './water-surface';
import {clock,night,evening} from './lighting';
import {housing} from './housing';
import {displayGLSL,volumeGLSL,measureVolume} from './water-volume';
import {vec} from './shared';
export type Housing=ReturnType<typeof housing>;
export function createRenderer(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):String(gl.getParameter(gl.RENDERER));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.info.autoReset=false;
  return {renderer,gpu,lite:/iris|intel.*graphics|swiftshader/i.test(gpu)};
}
export function studioEnvironment(renderer:T.WebGLRenderer,scene:T.Scene){
  const w=192,h=96,pixels=new Uint16Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=i/w*Math.PI*2,b=(j/h-.5)*Math.PI,up=Math.sin(b),x=Math.cos(a)*Math.cos(b),z=Math.sin(a)*Math.cos(b);
    const strip=8*Math.exp(-((x+.16)**2/.29+(up-.91)**2/.0033+(z-.24)**2/.21));
    const window=2.1*Math.exp(-((x+.69)**2/.14+(up-.28)**2/.20+(z-.65)**2/.24));
    const base=.13+.17*Math.max(0,up)+strip+window,index=(j*w+i)*4;
    for(let k=0;k<3;k++)pixels[index+k]=T.DataUtils.toHalfFloat(base*(up<0?[.80,.82,.68][k]:[1,.99,.95][k]));pixels[index+3]=T.DataUtils.toHalfFloat(1);
  }
  const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromEquirectangular(tex);scene.environment=env.texture;scene.environmentIntensity=.40;
  tex.dispose();pmrem.dispose();return env;
}
export function optics(renderer:T.WebGLRenderer,scene:T.Scene,house:Housing,lite:boolean){
  const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const bakeWaves=waveField(renderer),motes=suspendedMatter(renderer,main.depthTexture);
  const top=tankMirror(renderer,scene,vec(0,1,0),vec(0,43,0),lite?384:512);
  const panes=paneMirrors(renderer,scene,lite?384:512);
  const post=new T.Scene(),cam=new T.Camera();
  const fx=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...panes.uniforms,worldClip:{value:new T.Matrix4()},source:{value:main.texture},motesImage:{value:motes.texture},depthMap:{value:main.depthTexture},px:{value:new T.Vector2()},focus:{value:10},dof:{value:0},crossing:{value:0},nearFar:{value:new T.Vector2(.09,1400)},inverseProjection:{value:new T.Matrix4()},cameraWorld:{value:new T.Matrix4()},eye:{value:vec()},enableVolume:{value:1},proof:{value:0},night,evening,clock,waterEnabled:waterSwitch,waveMap:waveTexture,surfaceMirror:{value:top.texture},surfaceMatrix:{value:top.matrix}},
    vertexShader:fullVertex,
    toneMapped:false,fragmentShader:[volumeGLSL,displayGLSL,waveSample,'uniform sampler2D source;uniform float waterEnabled;uniform float clock;',surfaceGLSL,paneGLSL,shaftGLSL,
      'uniform float proof;uniform sampler2D depthMap,motesImage;uniform vec2 px;uniform vec2 nearFar;uniform float focus;uniform float dof;uniform float crossing;varying vec2 q;',
      'void main(){vec2 delta=q-.5;float dist=length(delta);vec2 uv=q+normalize(delta+vec2(.00001))*sin(dist*50.-(1.-crossing)*19.)*.007*crossing;',
      'vec3 c=texture2D(source,uv).rgb;float dep=texture2D(depthMap,uv).x;',
      'float z=nearFar.x*nearFar.y/(nearFar.y-dep*(nearFar.y-nearFar.x));float coc=clamp(abs(z-focus)/max(1.,z)*2.3,0.,2.1)*dof;',
      'if(coc>.18){vec2 r=px*coc;c=(c*2.+texture2D(source,uv+vec2(.93,.36)*r).rgb+texture2D(source,uv+vec2(-.37,.91)*r).rgb+texture2D(source,uv+vec2(-.89,-.39)*r).rgb+texture2D(source,uv+vec2(.41,-.88)*r).rgb)/6.;}',
      'vec3 halo=max(texture2D(source,uv+vec2(0.,px.y*3.)).rgb-1.55,0.)+max(texture2D(source,uv-vec2(0.,px.y*3.)).rgb-1.55,0.);',
      'vec3 p=surfacePosition(uv,dep),ray=normalize(p-eye);vec2 seg=waterBox(eye,ray,length(p-eye));float path=seg.y-seg.x;',
      'float topHit=-1.;if(waterEnabled>.5){c=interfaceTop(c,uv,ray,length(p-eye),topHit);float stop=topHit>0.?topHit:length(p-eye);if(path>.005){c=paneAt(c,uv,ray,seg.y,stop,false);c=paneAt(c,uv,ray,seg.x,stop,true);}if(topHit>0.){halo=vec3(0.);seg=waterBox(eye,ray,topHit);path=seg.y-seg.x;}}',
      'if(enableVolume>.5 && waterEnabled>.5)c=waterVolume(c,eye+ray*(seg.x+seg.y)*.5,path);if(waterEnabled>.5)c+=vec3(.91,1.,.79)*shafts(ray,seg)+texture2D(motesImage,uv).rgb;float bin=path<=10.?1.:path<=20.?2.:path<=35.?3.:4.;',
      'gl_FragColor=vec4(displayRGB(c+halo*.047),proof>.5?bin/255.:1.);}'].join('\n')});
  post.add(fullTriangle(fx));
  let frame=0,shadowed=-100;
  const screen=new T.Vector2();
  function resize(w:number,h:number,dpr:number){
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);renderer.getDrawingBufferSize(screen);
    main.setSize(screen.x,screen.y);motes.resize(screen.x,screen.y);fx.uniforms.px.value.set(1/screen.x,1/screen.y);
  }
  function draw(camera:T.PerspectiveCamera,inside:boolean,focus:number,ripple:number,force=false){
    renderer.info.reset();const time=clock.value;
    if(force||Math.abs(time-shadowed)>(inside?.7:1.5)){renderer.shadowMap.needsUpdate=true;shadowed=time;}
    bakeWaves();house.group.visible=false;if(force||frame%3===0)top.update(camera);panes.update(camera,frame,force);house.group.visible=true;frame++;
    renderer.setRenderTarget(main);renderer.clear();renderer.render(scene,camera);motes.draw(camera,focus,inside);
    fx.uniforms.worldClip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fx.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);fx.uniforms.cameraWorld.value.copy(camera.matrixWorld);fx.uniforms.eye.value.copy(camera.position);
    fx.uniforms.focus.value=focus;fx.uniforms.dof.value=inside?.72:0;fx.uniforms.crossing.value=ripple;
    fx.uniforms.nearFar.value.set(camera.near,camera.far);
    renderer.setRenderTarget(null);renderer.clear();renderer.render(post,cam);

  }
  function waterProof(){
    const original=fx.uniforms.enableVolume.value;
    try{return measureVolume(renderer,screen.x,screen.y,(target,on)=>{
      renderer.setRenderTarget(target);fx.uniforms.proof.value=1;fx.uniforms.enableVolume.value=on?1:0;renderer.render(post,cam);
    });}finally{fx.uniforms.proof.value=0;fx.uniforms.enableVolume.value=original;}
  }
  function nonFinitePixels(){
    const data=new Uint16Array(screen.x*screen.y*4);renderer.readRenderTargetPixels(main,0,0,screen.x,screen.y,data);
    let bad=0;for(let i=0;i<data.length;i+=4){if((data[i]&0x7c00)===0x7c00||(data[i+1]&0x7c00)===0x7c00||(data[i+2]&0x7c00)===0x7c00)bad++;}
    return bad;
  }
  return {draw,resize,waterProof,nonFinitePixels};
}
