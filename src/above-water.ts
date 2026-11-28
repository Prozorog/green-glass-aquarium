import * as T from 'three';
import {airLayer} from './scape-view';

// A cube capture of everything above the water: the emersed root, its moss and tree, the pendant and the wall.
// The water surface samples it with refracted rays (Snell's window from below) and reflected rays (from above).
export const airUniforms={
  airCube:{value:null as T.Texture|null},airCenter:{value:new T.Vector3(10,43.25,-6)},airReady:{value:0}
};
export const airGLSL=`
uniform samplerCube airCube;
uniform vec3 airCenter;
uniform float airReady;
// The capture is parallax corrected against a proxy box: the wall behind, the room in front and a ceiling
// at the height of the arm, where most of the emersed detail lies.
vec3 airView(vec3 p,vec3 dir,vec3 fallback){
  if(airReady<.5)return fallback;
  vec3 safe=sign(dir+vec3(1.e-6))*max(abs(dir),vec3(1.e-4));
  vec3 t1=(vec3(150.,80.,160.)-p)/safe,t2=(vec3(-150.,43.,-34.4)-p)/safe,far=max(t1,t2);
  float t=min(min(far.x,far.y),far.z);
  return textureCube(airCube,normalize(p+dir*t-airCenter)).rgb;
}
`;
export function aboveWater(renderer:T.WebGLRenderer,scene:T.Scene,lite:boolean){
  const target=new T.WebGLCubeRenderTarget(lite?128:256,{type:T.HalfFloatType,generateMipmaps:false,minFilter:T.LinearFilter});
  const cube=new T.CubeCamera(.4,3000,target);
  cube.position.copy(airUniforms.airCenter.value);cube.updateMatrixWorld(true);
  for(const child of cube.children)child.layers.set(airLayer);
  let face=0,pending=6,lastKey='';
  return {
    prepare(){
      cube.update(renderer,scene);cube.updateMatrixWorld(true);
      airUniforms.airCube.value=target.texture;airUniforms.airReady.value=1;
    },
    // Nothing above the water moves, so the capture is redrawn only when the light changes: then one face per
    // call, spread over six frames. key: a coarse summary of the lighting state.
    update(key:string){
      if(key!==lastKey){lastKey=key;pending=6;}
      if(pending<=0)return;pending--;
      const previous=renderer.getRenderTarget();
      renderer.setRenderTarget(target,face);renderer.render(scene,cube.children[face] as T.PerspectiveCamera);
      renderer.setRenderTarget(previous);face=(face+1)%6;
    }
  };
}
