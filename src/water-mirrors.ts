import * as T from 'three';

export function tankMirror(renderer:T.WebGLRenderer,scene:T.Scene,normal:T.Vector3,point:T.Vector3,size:number){
  const target=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const virtual=new T.PerspectiveCamera(),matrix=new T.Matrix4();
  const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const forward=new T.Vector3(),up=new T.Vector3(),clip=new T.Vector4(),q=new T.Vector4(),plane=new T.Plane();
  function update(camera:T.PerspectiveCamera){
    virtual.copy(camera,false);camera.getWorldDirection(forward);up.setFromMatrixColumn(camera.matrixWorld,1);
    const signed=normal.dot(forward.copy(camera.position).sub(point));camera.getWorldDirection(forward);
    // Place the virtual eye on the dry side; visible reflected geometry is in the wet half-space.
    if(signed<0.){
      virtual.position.copy(camera.position).addScaledVector(normal,-2*signed);forward.reflect(normal);up.reflect(normal);
    }
    virtual.up.copy(up);virtual.lookAt(forward.add(virtual.position));virtual.updateMatrixWorld();
    matrix.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(normal.clone().negate(),point).applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const p=virtual.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1.,(1+p[10])/p[14]);
    const denominator=clip.dot(q);
    if(denominator>.0001){clip.multiplyScalar(2/denominator);p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1.-.0003;p[14]=clip.w;}
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,virtual);
  }
  return {texture:target.texture,matrix,update};
}
