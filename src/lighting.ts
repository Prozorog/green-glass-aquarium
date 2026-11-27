import * as T from 'three';
import {clamp} from './shared';
export const clock={value:0}, night={value:0}, evening={value:0};
export const causticFunction=[
  'float waterLight(vec3 p, float t){',
  'vec2 q=p.xz*.70 + p.y*vec2(.06,.04);',
  'q+=vec2(sin(q.y*.56+t*.33),cos(q.x*.64-t*.31))*.8;',
  'float a=sin(q.x*1.17+q.y*.77+t*.44)+sin(q.y*1.78-q.x*.39-t*.38);',
  'float b=sin(q.x*.94-q.y*1.07-t*.29)+cos(q.y*.75+q.x*.65+t*.35);',
  'return .108*smoothstep(.36,1.72,a*.76+b*.46); }'
].join('\n');
export function wet<TM extends T.MeshStandardMaterial>(mat:TM):TM {
  mat.onBeforeCompile=shader=>{
    shader.uniforms.aqClock=clock;shader.uniforms.aqNight=night;
    shader.vertexShader='varying vec3 aqWorld; varying float aqUp;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',[
      '#include <project_vertex>','vec4 aqPoint=vec4(transformed,1.); vec3 aqN=objectNormal;',
      '#ifdef USE_INSTANCING','aqPoint=instanceMatrix*aqPoint; aqN=mat3(instanceMatrix)*aqN;','#endif',
      'aqWorld=(modelMatrix*aqPoint).xyz;aqUp=normalize(mat3(modelMatrix)*aqN).y;'
    ].join('\n'));
    shader.fragmentShader='varying vec3 aqWorld;varying float aqUp;uniform float aqClock;uniform float aqNight;\n'+causticFunction+'\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight*=1.+waterLight(aqWorld,aqClock)*smoothstep(-.1,.8,aqUp)*(1.-aqNight);\n#include <opaque_fragment>');
  };
  return mat;
}
export function lighting(scene:T.Scene) {
  const sky=new T.HemisphereLight(0xf8fbff,0x554b38,.83);scene.add(sky);
  const led=new T.DirectionalLight(0xf5f9ff,2.75);
  led.position.set(-20,68,22);led.target.position.set(0,5,0);scene.add(led,led.target);
  led.castShadow=true;led.shadow.mapSize.set(2048,2048);
  Object.assign(led.shadow.camera,{left:-57,right:57,top:38,bottom:-38,near:3,far:125});
  led.shadow.bias=-.00023;led.shadow.normalBias=.035;led.shadow.radius=2.5;
  const fill=new T.DirectionalLight(0xffe7cc,.52);fill.position.set(-35,34,55);scene.add(fill);
  return (n:number,e:number)=>{
    night.value=n;evening.value=e;
    led.color.set(0xf5f9ff).lerp(new T.Color(0xffb06e),e*.85).lerp(new T.Color(0x789fe6),n);
    led.intensity=(2.75-.74*e)*(1-.91*n);sky.intensity=(.77-.18*e)*(1-.91*n);
    sky.color.set(0xecf0f4).lerp(new T.Color(0xa3beed),n);
    fill.intensity=(.49+.04*e)*(1-.94*n);
  };
}
export function bitmapTexture(image:ImageBitmap,repeat=true){
  const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
  t.wrapS=t.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;t.anisotropy=4;return t;
}
export function modeWeights(mode:string,t:number):[number,number]{
  if(mode==='Auto'){const angle=t/600*Math.PI*2;return [clamp(-Math.cos(angle)*1.25,0,1),Math.max(0,Math.sin(angle))**2];}
  return [mode==='Night'?1:0,mode==='Evening'?1:0];
}
