import * as T from 'three';

const size=640;
const movingDepth:{value:T.DepthTexture|null}={value:null};
const movingClip={value:new T.Matrix4()},movingEnabled={value:0};
export const shadowClock={value:-1};
export const motionUniforms={movingDepth,movingClip,movingEnabled};

export const motionGLSL=`
uniform sampler2D movingDepth;
uniform mat4 movingClip;
uniform float movingEnabled;
float movingShade(vec3 world){
  if(movingEnabled<.5)return 1.;
  vec3 uv=(movingClip*vec4(world,1.)).xyz*.5+.5;
  if(any(lessThan(uv,vec3(0.)))||any(greaterThan(uv,vec3(1.))))return 1.;
  vec2 px=vec2(1.35/${size}.);
  float z=uv.z-.0028;
  float blocker=step(texture2D(movingDepth,uv.xy+px).r,z)
    +step(texture2D(movingDepth,uv.xy-px).r,z)
    +step(texture2D(movingDepth,uv.xy+vec2(px.x,-px.y)).r,z)
    +step(texture2D(movingDepth,uv.xy+vec2(-px.x,px.y)).r,z);
  return 1.-.11*blocker;
}`;

export function motionShadows(renderer:T.WebGLRenderer,led:T.DirectionalLight,casters:T.InstancedMesh[]){
  const scene=new T.Scene(), camera=led.shadow.camera.clone();
  camera.position.copy(led.position);camera.lookAt(led.target.position);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  movingClip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)});
  movingDepth.value=target.depthTexture;
  const fishDepth=new T.MeshDepthMaterial({side:T.DoubleSide});
  const copies=casters.map(source=>{
    const mesh=new T.InstancedMesh(source.geometry,source.customDepthMaterial??fishDepth,0);
    mesh.instanceMatrix=source.instanceMatrix;mesh.frustumCulled=false;
    scene.add(mesh);return {source,mesh};
  });
  return {
    async prepare(){renderer.setRenderTarget(target);await renderer.compileAsync(scene,camera);},
    draw(time:number){
      for(const {source,mesh} of copies){mesh.count=source.count;mesh.visible=source.visible;}
      shadowClock.value=time;
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      shadowClock.value=-1;movingEnabled.value=1;
    }
  };
}
