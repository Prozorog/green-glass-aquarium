import * as T from 'three';
import {clock,night} from './lighting';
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
  const reflection=new T.WebGLRenderTarget(lite?384:640,lite?220:360,{type:T.HalfFloatType});
  const mirror=new T.PerspectiveCamera(),bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),texMatrix=new T.Matrix4();
  const waterMat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{reflection:{value:reflection.texture},texMatrix:{value:texMatrix},clock,night},
    vertexShader:'uniform mat4 texMatrix;varying vec3 w;varying vec4 sc;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;sc=texMatrix*p;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[
      'uniform sampler2D reflection;uniform float clock;uniform float night;varying vec3 w;varying vec4 sc;void main(){',
      'vec2 uv=sc.xy/sc.w;float t=clock;vec2 ripple=vec2(sin(w.x*.54+w.z*.18+t*.87)+.45*sin(w.z*.69-w.x*.12+t*.67),cos(w.z*.56+w.x*.19-t*.66)+.57*sin(w.x*.77+t*.57));',
      'uv+=ripple*vec2(.0018,.0030);vec3 refl=texture2D(reflection,clamp(uv,.004,.996)).rgb;',
      'float cosI=abs(normalize(cameraPosition-w).y);float tir=(1.-smoothstep(.61,.76,cosI))*step(cameraPosition.y,43.);',
      'float highlight=pow(max(0.,ripple.x*.42+ripple.y*.29),9.)*.012;',
      'gl_FragColor=vec4(refl+highlight*(1.-night),mix(.035,.81,tir));','#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  const water=new T.Mesh(new T.PlaneGeometry(88.85,43.9),waterMat);water.rotation.x=-Math.PI/2;water.position.y=43;water.renderOrder=5;scene.add(water);
  const post=new T.Scene(),cam=new T.Camera();
  const fx=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{source:{value:main.texture},depthMap:{value:main.depthTexture},px:{value:new T.Vector2()},focus:{value:10},dof:{value:0},crossing:{value:0},nearFar:{value:new T.Vector2(.09,1400)},inverseProjection:{value:new T.Matrix4()},cameraWorld:{value:new T.Matrix4()},eye:{value:vec()},enableVolume:{value:1},proof:{value:0},night,evening:{value:0},clock},
    vertexShader:'varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    toneMapped:false,fragmentShader:[volumeGLSL,displayGLSL,
      'uniform float proof;uniform sampler2D source;uniform sampler2D depthMap;uniform vec2 px;uniform vec2 nearFar;uniform float focus;uniform float dof;uniform float crossing;uniform float clock;varying vec2 q;',
      'void main(){vec2 delta=q-.5;float dist=length(delta);vec2 uv=q+normalize(delta+vec2(.00001))*sin(dist*50.-(1.-crossing)*19.)*.007*crossing;',
      'vec3 c=texture2D(source,uv).rgb;float dep=texture2D(depthMap,uv).x;',
      'float z=nearFar.x*nearFar.y/(nearFar.y-dep*(nearFar.y-nearFar.x));float coc=clamp(abs(z-focus)/max(1.,z)*2.3,0.,2.1)*dof;',
      'if(coc>.18){vec2 r=px*coc;c=(c*2.+texture2D(source,uv+vec2(.93,.36)*r).rgb+texture2D(source,uv+vec2(-.37,.91)*r).rgb+texture2D(source,uv+vec2(-.89,-.39)*r).rgb+texture2D(source,uv+vec2(.41,-.88)*r).rgb)/6.;}',
      'vec3 halo=max(texture2D(source,uv+vec2(0.,px.y*3.)).rgb-1.55,0.)+max(texture2D(source,uv-vec2(0.,px.y*3.)).rgb-1.55,0.);',
      'vec3 p=surfacePosition(uv,dep),ray=normalize(p-eye);vec2 seg=waterBox(eye,ray,length(p-eye));float path=seg.y-seg.x;',
      'if(enableVolume>.5)c=waterVolume(c,eye+ray*(seg.x+seg.y)*.5,path);float bin=path<=10.?1.:path<=20.?2.:path<=35.?3.:4.;',
      'gl_FragColor=vec4(displayRGB(c+halo*.047),proof>.5?bin/255.:1.);}'].join('\n')});
  const fullscreen=new T.BufferGeometry();fullscreen.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const triangle=new T.Mesh(fullscreen,fx);triangle.frustumCulled=false;post.add(triangle);
  let reflected=-100,shadowed=-100;
  const direction=vec(),look=vec(),screen=new T.Vector2();
  function resize(w:number,h:number,dpr:number){
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);renderer.getDrawingBufferSize(screen);
    main.setSize(screen.x,screen.y);house.glass.uniforms.res.value.copy(screen);fx.uniforms.px.value.set(1/screen.x,1/screen.y);
  }
  function draw(camera:T.PerspectiveCamera,inside:boolean,focus:number,ripple:number,force=false){
    renderer.info.reset();const time=clock.value;
    if(force||Math.abs(time-shadowed)>(inside?.7:1.5)){renderer.shadowMap.needsUpdate=true;shadowed=time;}
    if(force||Math.abs(time-reflected)>(inside?.19:.55)){
      mirror.copy(camera,false);camera.getWorldDirection(direction);look.copy(camera.position).add(direction);look.y=86-look.y;
      mirror.position.copy(camera.position);mirror.position.y=86-camera.position.y;mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld();
      texMatrix.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
      house.group.visible=false;water.visible=false;renderer.setRenderTarget(reflection);renderer.clear();renderer.render(scene,mirror);
      house.group.visible=true;water.visible=true;reflected=time;
    }
    renderer.setRenderTarget(main);renderer.clear();renderer.render(scene,camera);
    fx.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);fx.uniforms.cameraWorld.value.copy(camera.matrixWorld);fx.uniforms.eye.value.copy(camera.position);
    fx.uniforms.focus.value=focus;fx.uniforms.dof.value=inside?.72:0;fx.uniforms.crossing.value=ripple;
    fx.uniforms.nearFar.value.set(camera.near,camera.far);
    renderer.setRenderTarget(null);renderer.clear();renderer.render(post,cam);
    if(!inside){renderer.autoClear=false;house.glass.uniforms.source.value=main.texture;renderer.render(house.glassScene,camera);renderer.autoClear=true;}
  }
  function waterProof(){
    const original=fx.uniforms.enableVolume.value;
    try{return measureVolume(renderer,screen.x,screen.y,(target,on)=>{
      renderer.setRenderTarget(target);fx.uniforms.proof.value=1;fx.uniforms.enableVolume.value=on?1:0;renderer.render(post,cam);
    });}finally{fx.uniforms.proof.value=0;fx.uniforms.enableVolume.value=original;}
  }
  return {draw,resize,waterProof};
}
