import * as T from 'three';

export function tankMirror(renderer:T.WebGLRenderer,scene:T.Scene,normal:T.Vector3,point:T.Vector3,size:number,history=false){
  let target=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  let spare=history?target.clone():target;
  renderer.initRenderTarget(target);if(history)renderer.initRenderTarget(spare);
  const image={value:target.texture},priorImage={value:target.texture},priorMatrix={value:new T.Matrix4()},blend={value:1};
  let valid=false,period=1;
  const virtual=new T.PerspectiveCamera(),matrix=new T.Matrix4();
  virtual.userData.aquariumMirror=true;
  const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const forward=new T.Vector3(),up=new T.Vector3(),clip=new T.Vector4(),q=new T.Vector4(),plane=new T.Plane(),inward=normal.clone().negate();
  const corners:T.Vector3[]=[];
  const horizontal=normal.x?new T.Vector3(0,0,21.92):new T.Vector3(44.45,0,0);
  const vertical=normal.y?new T.Vector3(0,0,21.92):new T.Vector3(0,21.55,0);
  for(const x of [-1,1])for(const y of [-1,1])corners.push(point.clone().addScaledVector(horizontal,x).addScaledVector(vertical,y));
  const crop=new T.Matrix4(),clipPoint=new T.Vector4(),projection=new T.Matrix4();
  function fitPane(){
    projection.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    let x0=1,y0=1,x1=-1,y1=-1;
    for(const v of corners){
      clipPoint.set(v.x,v.y,v.z,1).applyMatrix4(projection);if(clipPoint.w<=.1)return;
      const x=clipPoint.x/clipPoint.w,y=clipPoint.y/clipPoint.w;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const margin=normal.y?.024:.055;
    x0=Math.max(-1.08,x0-.046);x1=Math.min(1.08,x1+.046);y0=Math.max(-1.08,y0-margin);y1=Math.min(1.08,y1+margin);
    if(x1<=x0||y1<=y0)return;
    crop.set(2/(x1-x0),0,0,-(x1+x0)/(x1-x0),0,2/(y1-y0),0,-(y1+y0)/(y1-y0),0,0,1,0,0,0,0,1);
    virtual.projectionMatrix.premultiply(crop);virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
  }
  function update(camera:T.PerspectiveCamera,interval=1){
    if(history&&valid&&interval>1){
      priorMatrix.value.copy(matrix);priorImage.value=target.texture;
      const previous=target;target=spare;spare=previous;
      period=interval;blend.value=0;
    }else blend.value=1;
    virtual.far=camera.far;virtual.near=camera.near;virtual.projectionMatrix.copy(camera.projectionMatrix);
    virtual.position.copy(camera.position);camera.getWorldDirection(forward);up.setFromMatrixColumn(camera.matrixWorld,1);
    const signed=normal.dot(camera.position)-normal.dot(point);
    // Place the virtual eye on the dry side; visible reflected geometry is in the wet half-space.
    if(signed<0.){
      virtual.position.copy(camera.position).addScaledVector(normal,-2*signed);forward.reflect(normal);up.reflect(normal);
      if(normal.y){
        const range=Math.hypot(camera.position.x,camera.position.z);
        const inclination=.122*T.MathUtils.smoothstep(range,64,180);
        virtual.position.y+=range*inclination;forward.y-=inclination;
      }
    }
    virtual.up.copy(up);virtual.lookAt(forward.add(virtual.position));virtual.updateMatrixWorld();fitPane();
    matrix.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(inward,point).applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const p=virtual.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1.,(1+p[10])/p[14]);
    const denominator=clip.dot(q);
    if(denominator>.0001){clip.multiplyScalar(2/denominator);p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1.-.0003;p[14]=clip.w;}
    renderer.setRenderTarget(target);renderer.render(scene,virtual);
    image.value=target.texture;valid=true;
    if(blend.value===1){priorMatrix.value.copy(matrix);priorImage.value=target.texture;}
  }
  return {image,matrix,priorImage,priorMatrix,blend,update,tick(){blend.value=Math.min(1,blend.value+1/period);},ready:()=>valid};
}
