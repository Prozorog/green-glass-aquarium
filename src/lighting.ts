import * as T from 'three';
import {causticGLSL} from './water-light';
import {waveTexture,waterSwitch,clock,night,evening} from './waves';
import {roomUniforms} from './room-materials';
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
    if(patina==='wood'){
      // Above the water the wood dries: lighter, rougher top faces and a dark wet band just above the waterline.
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+
        'float aqAbove=smoothstep(42.7,43.3,aqWorld.y),aqBand=aqAbove*(1.-smoothstep(43.8,47.6,aqWorld.y)),aqDry=aqAbove*smoothstep(44.,53.,aqWorld.y);'+
        'diffuseColor.rgb*=mix(1.,.56,aqBand);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(2.05,1.88,1.62)+vec3(.024,.020,.015),aqDry*(.5+.5*smoothstep(.1,.85,aqUp)));'+
        // Only a faint green stain between the moss cushions: the moss itself is real fronds, never painted on.
        'vec2 aqMg=aqWorld.xz*.42+vec2(aqWorld.y*.31,-aqWorld.y*.17);float aqMn=patinaNoise(aqMg)*.6+patinaNoise(aqMg*3.3)*.4;'+
        'float aqMoss=(aqDry*smoothstep(.58,.86,aqMn)*smoothstep(.25,.7,aqUp)*.55+(1.-aqAbove)*smoothstep(.64,.80,aqMn)*smoothstep(.32,.7,aqUp)*.5)*(1.-smoothstep(64.5,66.,aqWorld.y));'+
        'vec3 aqMossColor=mix(vec3(.022,.040,.010),vec3(.050,.090,.020),patinaNoise(aqMg*8.7));'+
        'diffuseColor.rgb=mix(diffuseColor.rgb,aqMossColor,aqMoss);');
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,aqBand);roughnessFactor=mix(roughnessFactor,.93,aqDry);roughnessFactor=mix(roughnessFactor,1.,aqMoss);');
    }
    if(patina==='rock'){
      // Stones take their texture from three world-space projections, so the poles of the mesh never pinch it.
      shader.vertexShader=shader.vertexShader.replace('varying vec3 aqWorld;','varying vec3 aqWorld;varying vec3 aqNormalW;').replace('aqUp=normalize(mat3(modelMatrix)*aqN).y;','aqNormalW=normalize(mat3(modelMatrix)*aqN);aqUp=aqNormalW.y;');
      shader.fragmentShader=shader.fragmentShader.replace('varying vec3 aqWorld;','varying vec3 aqWorld;varying vec3 aqNormalW;').replace('#include <map_fragment>',
        'vec3 aqTri=pow(abs(normalize(aqNormalW)),vec3(4.));aqTri/=aqTri.x+aqTri.y+aqTri.z;'+
        'diffuseColor*=texture2D(map,aqWorld.zy*.075+.31)*aqTri.x+texture2D(map,aqWorld.xz*.075)*aqTri.y+texture2D(map,aqWorld.xy*.075+.67)*aqTri.z;');
    }
    if(patina){
      shader.uniforms.algae=algae;shader.fragmentShader=patinaNoise+'\n'+shader.fragmentShader;
      const color=patina==='wood'?'diffuseColor.rgb*=1.-algae*mottling*vec3(.37,.24,.48);':
        'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.44,.92,.49),algae*mottling*smoothstep(.39,.83,aqUp));';
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+
        'if(algae>.001){vec2 grain=aqWorld.xz*.34+vec2(aqWorld.y*.24,-aqWorld.y*.33);float mottling=smoothstep(.40,.79,patinaNoise(grain)*.75+.25*patinaNoise(grain*4.1));'+color+'}');
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'if(aqUp>.02&&aqWorld.y<43.&&aqWorld.y+.159*aqWorld.z>7.50)outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse*.76)*waterLight(aqWorld,aqClock)*smoothstep(.02,.72,aqUp)*(1.-aqNight);outgoingLight+=reflectedLight.directDiffuse*(movingShade(aqWorld)-1.);outgoingLight*=mix(1.,depthLight(aqWorld.y),waterEnabled);\n#include <opaque_fragment>');
  };
  if(patina)mat.customProgramCacheKey=()=>patina+'-wet-patina';
  return mat;
}
export function lighting(scene:T.Scene,lite:boolean) {
  const sky=new T.HemisphereLight(0xf8fbff,0x554b38,.83);sky.layers.enable(1);scene.add(sky);
  const led=new T.DirectionalLight(0xf5f9ff,2.75);
  // The pendant hangs about 60 cm above the water; its light falls almost straight down past the tree crown.
  led.position.set(-14,125,6);led.target.position.set(0,5,-2);led.shadow.camera.up.set(0,0,-1);scene.add(led,led.target);
  led.layers.enable(1);led.castShadow=true;led.shadow.mapSize.setScalar(lite?1024:2048);led.shadow.autoUpdate=false;led.shadow.needsUpdate=true;
  Object.assign(led.shadow.camera,{left:-57,right:57,top:38,bottom:-38,near:3,far:150});
  led.shadow.bias=-.00023;led.shadow.normalBias=.035;led.shadow.radius=2.5;
  const fill=new T.DirectionalLight(0xffe7cc,.52);fill.position.set(-35,34,55);fill.layers.enable(1);scene.add(fill);
  const amber=new T.Color(0xffb06e),blue=new T.Color(0x759ff0),skyBlue=new T.Color(0xa3beed);
  function illuminate(power:number,moon:number,dark:number,e:number){
    const n=(1-power)*(.55+.45*dark);
    night.value=n;evening.value=e;
    led.color.set(0xf5f9ff).lerp(blue,(1-power)*moon);
    led.intensity=3.42*power+.82*moon;
    sky.intensity=(.89-.18*e)*(1-.62*dark)*(1-.23*roomUniforms.roomCloud.value)+.29*power*dark;
    sky.color.set(0xecf0f4).lerp(skyBlue,dark*.79+roomUniforms.roomRain.value*(1-dark)*.38);
    fill.color.set(0xffe7cc).lerp(amber,e*.55);
    fill.intensity=(.69+.04*e)*(1-.75*dark);
  }
  return {led,illuminate};
}
export function bitmapTexture(image:ImageBitmap,repeat=true){
  const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
  t.wrapS=t.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;t.anisotropy=4;return t;
}
