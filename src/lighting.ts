import * as T from 'three';
import {causticGLSL} from './water-light';
import {waveTexture,waterSwitch,clock,night,evening} from './waves';
import {clamp} from './shared';
import {motionGLSL,motionUniforms} from './motion-shadows';
import {algae,patinaNoise} from './algae';
export {clock,night,evening};
export const causticFunction=causticGLSL;
export function wet<TM extends T.MeshStandardMaterial>(mat:TM,patina?:'wood'|'rock'):TM {
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,motionUniforms,{waveMap:waveTexture,waterEnabled:waterSwitch,aqClock:clock,aqNight:night});
    shader.vertexShader='varying vec3 aqWorld; varying float aqUp;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',[
      '#include <project_vertex>','vec4 aqPoint=vec4(transformed,1.); vec3 aqN=objectNormal;',
      '#ifdef USE_INSTANCING','aqPoint=instanceMatrix*aqPoint; aqN=mat3(instanceMatrix)*aqN;','#endif',
      'aqWorld=(modelMatrix*aqPoint).xyz;aqUp=normalize(mat3(modelMatrix)*aqN).y;'
    ].join('\n'));
    shader.fragmentShader='varying vec3 aqWorld;varying float aqUp;uniform float aqClock;uniform float aqNight;\n'+causticFunction+motionGLSL+'\n'+shader.fragmentShader;
    if(patina){
      shader.uniforms.algae=algae;shader.fragmentShader=patinaNoise+'\n'+shader.fragmentShader;
      const color=patina==='wood'?'diffuseColor.rgb*=1.-algae*mottling*vec3(.37,.24,.48);':
        'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.44,.92,.49),algae*mottling*smoothstep(.39,.83,aqUp));';
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+
        'if(algae>.001){vec2 grain=aqWorld.xz*.34+vec2(aqWorld.y*.24,-aqWorld.y*.33);float mottling=smoothstep(.40,.79,patinaNoise(grain)*.75+.25*patinaNoise(grain*4.1));'+color+'}');
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'if(aqUp>.02&&aqWorld.y+.127*aqWorld.z>6.01)outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse*.48)*waterLight(aqWorld,aqClock)*smoothstep(.02,.78,aqUp)*(1.-aqNight);outgoingLight+=reflectedLight.directDiffuse*(movingShade(aqWorld)-1.);outgoingLight*=mix(1.,depthLight(aqWorld.y),waterEnabled);\n#include <opaque_fragment>');
  };
  if(patina)mat.customProgramCacheKey=()=>patina+'-wet-patina';
  return mat;
}
export function lighting(scene:T.Scene,lite:boolean) {
  const sky=new T.HemisphereLight(0xf8fbff,0x554b38,.83);scene.add(sky);
  const led=new T.DirectionalLight(0xf5f9ff,2.75);
  led.position.set(-11,74,9);led.target.position.set(0,5,0);scene.add(led,led.target);
  led.castShadow=true;led.shadow.mapSize.setScalar(lite?1024:2048);led.shadow.autoUpdate=false;led.shadow.needsUpdate=true;
  Object.assign(led.shadow.camera,{left:-57,right:57,top:38,bottom:-38,near:3,far:125});
  led.shadow.bias=-.00023;led.shadow.normalBias=.035;led.shadow.radius=2.5;
  const fill=new T.DirectionalLight(0xffe7cc,.52);fill.position.set(-35,34,55);scene.add(fill);
  const amber=new T.Color(0xffb06e),blue=new T.Color(0x93b5f6),skyBlue=new T.Color(0xa3beed);
  function illuminate(n:number,e:number){
    night.value=n;evening.value=e;
    led.color.set(0xf5f9ff).lerp(amber,e*.85).lerp(blue,n);
    led.intensity=(3.42-.80*e)*(1-.76*n);sky.intensity=(.89-.18*e)*(1-.76*n);
    sky.color.set(0xecf0f4).lerp(skyBlue,n);
    fill.intensity=(.69+.04*e)*(1-.83*n);
  }
  return {led,illuminate};
}
export function bitmapTexture(image:ImageBitmap,repeat=true){
  const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
  t.wrapS=t.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;t.anisotropy=4;return t;
}
export function modeWeights(mode:string,t:number,out:[number,number]){
  if(mode==='Auto'){const angle=t/600*Math.PI*2;out[0]=clamp(-Math.cos(angle)*1.25,0,1);out[1]=Math.max(0,Math.sin(angle))**2;}
  else{out[0]=mode==='Night'?1:0;out[1]=mode==='Evening'?1:0;}
  return out;
}
