import * as T from 'three';

export function grainMaterial(base:T.ColorRepresentation,floor=false,wear=false){
  const mat=new T.MeshStandardMaterial({color:base,roughness:.52,metalness:.05});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localGrain;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalGrain=position;');
    s.fragmentShader='varying vec3 localGrain;\n'+s.fragmentShader;
    const coords=floor?'localGrain.x*.7+localGrain.z*.07':'localGrain.x+localGrain.z*.6';
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat gx='+coords+';float gy=localGrain.'+(floor?'z':'y')+';float w=gx*.91+.28*sin(gy*.13+gx*.41)+.11*sin(gy*.4+gx*.7);float g=sin(w*5.+2.*sin(w*2.4))*.09+sin(w*18.+sin(gy*.16))*.048+sin(w*.73)*.13;diffuseColor.rgb*=.87+g;'+
      (wear?'float edgeWear=smoothstep(.07,.28,length(fwidth(vNormal)))*(.74+.26*sin(gx*3.12+gy*.60));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.29,edgeWear*.50);':''));
  };
  mat.customProgramCacheKey=()=>`${floor?'oak':'walnut'}-${wear?'worn':'original'}`;
  return mat;
}
