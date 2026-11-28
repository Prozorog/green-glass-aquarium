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
import {motionShadows} from './motion-shadows';
import {algae} from './algae';
import {roomReflectionUniforms} from './room-light';
import {roomUniforms} from './room-materials';
import {aboveWater,airUniforms} from './above-water';
import type {GpuTimers} from './gpu-timers';
export type Housing=ReturnType<typeof housing>;
export function createRenderer(canvas:HTMLCanvasElement,studio=false){
  const renderer=new T.WebGLRenderer({canvas,antialias:studio,alpha:false,powerPreference:'default',preserveDrawingBuffer:false});
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):String(gl.getParameter(gl.RENDERER));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.info.autoReset=false;
  const lite=/iris|intel.*graphics|swiftshader/i.test(gpu);
  if(lite)renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||a.z-b.z||a.material.id-b.material.id);
  return {renderer,gpu,lite};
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
export function optics(renderer:T.WebGLRenderer,scene:T.Scene,house:Housing,lite:boolean,capture:boolean,timers:GpuTimers,shadows?:ReturnType<typeof motionShadows>){
  const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:lite?0:4,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const bakeWaves=waveField(renderer,lite),motes=suspendedMatter(renderer,main.depthTexture,lite);
  const history=lite&&!capture;
  const top=tankMirror(renderer,scene,vec(0,1,0),vec(0,43,0),lite?384:640,history);
  const panes=paneMirrors(renderer,scene,lite?320:704,history),visible:ReturnType<typeof tankMirror>[]=[];
  const surfaceBounds=new T.Box3(vec(-44.5,42.6,-22),vec(44.5,43.4,22));
  const tankCorners:T.Vector4[]=[];
  for(const x of [-45.7,45.7])for(const y of [0,52])for(const z of [-22.8,22.8])tankCorners.push(new T.Vector4(x,y,z,1));
  const point=new T.Vector4(),tankScreen={value:new T.Vector4(0,0,1,1)};
  const frustum=new T.Frustum(),clipMatrix=new T.Matrix4();
  const post=new T.Scene(),cam=new T.Camera();
  const shaftTarget=lite?new T.WebGLRenderTarget(1,1,{format:T.RedFormat,type:T.HalfFloatType,depthBuffer:false}):undefined;
  const shaftScene=new T.Scene(),shaftWeight={value:0};
  const fx=new T.ShaderMaterial({depthTest:false,depthWrite:false,defines:history?{MIRROR_HISTORY:1,AIR_ROOM:1}:{},
    uniforms:{...panes.uniforms,worldClip:{value:new T.Matrix4()},source:{value:main.texture},motesImage:{value:motes.texture},depthMap:{value:main.depthTexture},px:{value:new T.Vector2()},focus:{value:10},dof:{value:0},crossing:{value:0},nearFar:{value:new T.Vector2(.09,1400)},inverseProjection:{value:new T.Matrix4()},cameraWorld:{value:new T.Matrix4()},eye:{value:vec()},enableVolume:{value:1},proof:{value:0},night,evening,clock,algae,waterEnabled:waterSwitch,waveMap:waveTexture,surfaceMirror:top.image,surfaceMatrix:{value:top.matrix},priorSurfaceMirror:top.priorImage,priorSurfaceMatrix:top.priorMatrix,mixSurfaceMirror:top.blend,mirrorPixel:{value:1/(lite?384:640)},shaftWeight,exposure:{value:1},...airUniforms},
    vertexShader:fullVertex,
    toneMapped:false,fragmentShader:[volumeGLSL,displayGLSL,waveSample,'uniform sampler2D source;uniform float waterEnabled;uniform float clock;',surfaceGLSL,paneGLSL,
      lite?'uniform float shaftWeight;':shaftGLSL(false),
      'uniform float proof;uniform sampler2D motesImage,auxiliaryImage;uniform vec2 px;uniform vec2 nearFar;uniform float focus;uniform float dof;uniform float crossing;uniform vec4 tankScreen;varying vec2 q;',
      lite?`float luma(vec3 c){return dot(c,vec3(.25,.66,.09));}
      vec3 antialias(vec2 uv,vec3 c){
        float a=luma(texture2D(source,uv+vec2(-px.x,px.y)).rgb), b=luma(texture2D(source,uv+px).rgb);
        float d=luma(texture2D(source,uv-px).rgb), e=luma(texture2D(source,uv+vec2(px.x,-px.y)).rgb);
        float lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e));
        if(hi-lo<max(.025,hi*.17))return c;
        vec2 edge=vec2(d+e-a-b,a+d-b-e);
        edge=clamp(edge/(min(abs(edge.x),abs(edge.y))+max(.01,(a+b+d+e)*.04)),vec2(-3.),vec2(3.))*px;
        return mix(c,(texture2D(source,uv-edge*.27).rgb+texture2D(source,uv+edge*.27).rgb)*.5,.72);
      }`:'',
      'void main(){vec2 uv=q;if(crossing>.001){vec2 delta=q-.5;float dist=length(delta);uv+=normalize(delta+vec2(.00001))*sin(dist*50.-(1.-crossing)*19.)*.007*crossing;}',
      'if(proof<.5&&dof<.01&&(any(lessThan(uv,tankScreen.xy))||any(greaterThan(uv,tankScreen.zw)))){vec3 dry=texture2D(source,uv).rgb;'+
        (lite?'dry=antialias(uv,dry);':'')+'gl_FragColor=vec4(displayRGB(dry),1.);return;}',
      'vec3 c=texture2D(source,uv).rgb;float dep=texture2D(depthMap,uv).x;',
      'float z=nearFar.x*nearFar.y/(nearFar.y-dep*(nearFar.y-nearFar.x));float coc=clamp(abs(z-focus)/max(1.,z)*2.3,0.,2.1)*dof;',
      lite?'if(coc>.18){vec2 r=px*coc*vec2(.89,.54);c=(c*2.+texture2D(source,uv+r).rgb+texture2D(source,uv-r).rgb)*.25;}else c=antialias(uv,c);':
        'if(coc>.18){vec2 r=px*coc;c=(c*2.+texture2D(source,uv+vec2(.93,.36)*r).rgb+texture2D(source,uv+vec2(-.37,.91)*r).rgb+texture2D(source,uv+vec2(-.89,-.39)*r).rgb+texture2D(source,uv+vec2(.41,-.88)*r).rgb)/6.;}',
      (lite?'vec3 halo=vec3(0.);if(max(c.r,max(c.g,c.b))>.72)halo=':'vec3 halo=')+
      'max(texture2D(source,uv+vec2(0.,px.y*3.)).rgb-1.55,0.)+max(texture2D(source,uv-vec2(0.,px.y*3.)).rgb-1.55,0.);',
      'vec3 p=surfacePosition(uv,dep),ray=normalize(p-eye);vec2 seg=waterBox(eye,ray,length(p-eye));float path=seg.y-seg.x;',
      lite?'':`if(dof<.01&&waterEnabled>.5&&p.y>4.&&p.y<42.86&&abs(p.x)<44.45&&abs(p.z)<21.96&&z>112.){
        vec2 pixel=px*1.53;
        vec3 resolved=texture2D(source,uv+pixel).rgb+texture2D(source,uv-pixel).rgb
          +texture2D(source,uv+vec2(pixel.x,-pixel.y)).rgb+texture2D(source,uv+vec2(-pixel.x,pixel.y)).rgb;
        c=mix(c,resolved*.25,.30*smoothstep(112.,210.,z));
      }`,
      'float topHit=-1.;if(waterEnabled>.5){c=interfaceTop(c,uv,ray,length(p-eye),topHit);float stop=topHit>0.?topHit:length(p-eye);if(path>.005){c=paneAt(c,uv,ray,seg.x,stop,true);c=paneAt(c,uv,ray,seg.y,stop,false);}if(topHit>0.){halo=vec3(0.);seg=waterBox(eye,ray,topHit);path=seg.y-seg.x;}}',
      'if(enableVolume>.5&&waterEnabled>.5&&path>.001)c=waterVolume(c,eye+ray*(seg.x+seg.y)*.5,path);',
      'if(waterEnabled>.5){c+=texture2D(motesImage,uv).rgb;'+(lite?'if(shaftWeight>.5)c+=vec3(.91,1.,.79)*texture2D(auxiliaryImage,uv).r;':'c+=vec3(.91,1.,.79)*shafts(ray,seg);')+'}float bin=path<=10.?1.:path<=20.?2.:path<=35.?3.:4.;',
      'gl_FragColor=vec4(displayRGB(c+halo*.047),proof>.5?bin/255.:1.);}'].join('\n')});
  const {tankPower,moonPower,roomDark}=roomUniforms;
  Object.assign(fx.uniforms,roomReflectionUniforms,{tankPower,moonPower,roomDark,tankScreen,auxiliaryImage:{value:shaftTarget?.texture??null}});
  post.add(fullTriangle(fx));
  if(shaftTarget){
    const {waveMap,depthMap,eye,cameraWorld,inverseProjection,clock,night,evening,enableVolume}=fx.uniforms;
    const beam=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{waveMap,depthMap,eye,cameraWorld,inverseProjection,clock,night,evening,enableVolume},vertexShader:fullVertex,
      fragmentShader:volumeGLSL+waveSample+'uniform sampler2D depthMap;uniform float clock;varying vec2 q;'+shaftGLSL(true)+
        'void main(){vec3 p=surfacePosition(q,texture2D(depthMap,q).r)-eye;float stop=length(p);vec3 ray=p/max(.0001,stop);gl_FragColor=vec4(shafts(ray,waterBox(eye,ray,stop)),0.,0.,1.);}'});
    shaftScene.add(fullTriangle(beam));
  }
  const air=aboveWater(renderer,scene,lite);
  const screen=new T.Vector2();
  let mirrorFrame=0,airFrame=0;
  // The scene can render below the display size; the display pass scales it up with its edge filter.
  // Lite uses this while the camera travels (Glide, Follow), where a slightly softer image is not noticed.
  let scale=1;
  function setScale(next:number){if(next===scale)return;scale=next;sizeScene();}
  function sizeScene(){
    const w=Math.max(1,Math.round(screen.x*scale)),h=Math.max(1,Math.round(screen.y*scale));
    main.setSize(w,h);motes.resize(w,h);fx.uniforms.px.value.set(1/w,1/h);
  }
  function resize(w:number,h:number,dpr:number){
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);renderer.getDrawingBufferSize(screen);
    sizeScene();
    shaftTarget?.setSize(Math.max(1,Math.round(screen.x/3)),Math.max(1,Math.round(screen.y/3)));
  }
  async function prepare(camera:T.PerspectiveCamera){
    // Every program is handed to the driver first and awaited together, so the GPU process compiles them in
    // parallel (KHR_parallel_shader_compile) instead of one pass at a time. Each compile reads the render target
    // as it starts, so the targets are still set in turn.
    const jobs:Promise<unknown>[]=[];
    if(shadows)jobs.push(shadows.prepare());jobs.push(bakeWaves.prepare(),motes.prepare(camera));
    if(shaftTarget){renderer.setRenderTarget(shaftTarget);jobs.push(renderer.compileAsync(shaftScene,cam));}
    renderer.setRenderTarget(main);jobs.push(renderer.compileAsync(scene,camera));
    air.prepare();
    renderer.setRenderTarget(null);jobs.push(renderer.compileAsync(post,cam));
    await Promise.all(jobs);
  }
  function draw(camera:T.PerspectiveCamera,inside:boolean,focus:number,ripple:number){
    renderer.info.reset();timers.run('wave field',bakeWaves);
    if(shadows)timers.run('moving shadows',()=>shadows.draw(clock.value));
    // Draw the opaque scene first so the initial shadow bake includes the table.
    renderer.setRenderTarget(main);timers.run('scene and corner',()=>renderer.render(scene,camera));
    if(waterSwitch.value>.5&&timers.includes('tank mirrors')){
      timers.begin('tank mirrors');
      const shown=house.mirrorHidden.map(o=>o.visible);for(const o of house.mirrorHidden)o.visible=false;
      frustum.setFromProjectionMatrix(clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      visible.length=0;
      if(camera.position.y<43&&frustum.intersectsBox(surfaceBounds))visible.push(top);
      panes.select(camera,frustum,visible);
      if(history&&mirrorFrame>0&&visible.length>1){
        let selected=visible[mirrorFrame%visible.length];
        for(const mirror of visible){mirror.tick();if(!selected.ready()||mirror.ready())continue;selected=mirror;}
        selected.update(camera,visible.length);
      }else for(const mirror of visible)mirror.update(camera);
      mirrorFrame++;
      house.mirrorHidden.forEach((o,i)=>{o.visible=shown[i];});
      timers.end();
    }
    if(waterSwitch.value>.5&&airFrame++%(lite?2:1)===0){
      const u=roomUniforms,key=[night.value,evening.value,u.tankPower.value,u.roomDark.value,u.roomCloud.value,u.roomRain.value,u.roomWarm.value,u.sunStrength.value,algae.value].map(v=>Math.round(v*60)).join();
      timers.run('air capture',()=>air.update(key));
    }
    timers.run('suspended particles',()=>motes.draw(camera,focus,inside));
    const matrix=fx.uniforms.worldClip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const rect=tankScreen.value;rect.set(0,0,1,1);
    if(!inside){
      rect.set(1,1,0,0);
      for(const corner of tankCorners){
        point.copy(corner).applyMatrix4(matrix);
        if(point.w<.005){rect.set(0,0,1,1);break;}
        const x=point.x/point.w*.5+.5,y=point.y/point.w*.5+.5;
        rect.x=Math.min(rect.x,x-.009);rect.y=Math.min(rect.y,y-.013);
        rect.z=Math.max(rect.z,x+.009);rect.w=Math.max(rect.w,y+.013);
      }
    }
    fx.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);fx.uniforms.cameraWorld.value.copy(camera.matrixWorld);fx.uniforms.eye.value.copy(camera.position);
    fx.uniforms.focus.value=focus;fx.uniforms.dof.value=inside?.72:0;fx.uniforms.crossing.value=ripple;
    fx.uniforms.nearFar.value.set(camera.near,camera.far);
    // Like an eye or a phone camera, exposure opens up when the pendant is off in daylight.
    fx.uniforms.exposure.value=1+.75*(1-tankPower.value)*(1-roomDark.value);
    const distance=surfaceBounds.distanceToPoint(camera.position);
    if(shaftTarget){
      shaftWeight.value=Number(waterSwitch.value>.5&&distance<126&&timers.includes('light shafts'));
      if(shaftWeight.value){
        timers.begin('light shafts');renderer.setRenderTarget(shaftTarget);renderer.render(shaftScene,cam);timers.end();
      }
    }
    renderer.setRenderTarget(null);timers.run('water and display',()=>renderer.render(post,cam));

  }
  function waterProof(){
    const original=fx.uniforms.enableVolume.value;
    try{return measureVolume(renderer,screen.x,screen.y,(target,on)=>{
      renderer.setRenderTarget(target);fx.uniforms.proof.value=1;fx.uniforms.enableVolume.value=on?1:0;renderer.render(post,cam);
    });}finally{fx.uniforms.proof.value=0;fx.uniforms.enableVolume.value=original;}
  }
  function nonFinitePixels(){
    const data=new Uint16Array(main.width*main.height*4);renderer.readRenderTargetPixels(main,0,0,main.width,main.height,data);
    let bad=0;for(let i=0;i<data.length;i+=4){if((data[i]&0x7c00)===0x7c00||(data[i+1]&0x7c00)===0x7c00||(data[i+2]&0x7c00)===0x7c00)bad++;}
    return bad;
  }
  // A plain scene pass into the scene target, for warming the detail levels at startup. Drawing to the canvas
  // instead would compile a second, never-used set of every scene shader (tone-mapped canvas variants).
  function renderScene(camera:T.Camera){const prior=renderer.getRenderTarget();renderer.setRenderTarget(main);renderer.render(scene,camera);renderer.setRenderTarget(prior);}
  return {draw,prepare,resize,setScale,renderScene,waterProof,nonFinitePixels};
}
