import * as T from 'three';
import {ExtendedTriangle,MeshBVH} from 'three-mesh-bvh';
import {isGroundCover,isRosette,leafSurface,swayX,swayZ} from './leaf-shape';
import {Hardscape,LeafKind,Surface,geometry,vec} from './shared';

export const plantKinds:LeafKind[]=['stem','feather','sword','crypt','fern','moss','carpet'];
const pane=new T.Box3(vec(-44.39,.08,-21.88),vec(44.39,42.96,21.88));
const poses=[[-1,-1],[-1,1],[1,-1],[1,1]];

class LeafSample {
  readonly points:T.Vector3[];
  readonly bounds=new T.Box3();
  private root=vec();
  constructor(readonly template:Surface){this.points=Array.from({length:template.p.length/3},()=>vec());}
  set(matrix:T.Matrix4,x=0,z=0){
    this.bounds.makeEmpty();this.root.setFromMatrixPosition(matrix);
    for(let i=0;i<this.points.length;i++){
      const p=this.points[i].fromArray(this.template.p,i*3).applyMatrix4(matrix);
      if(x||z){const d=p.distanceTo(this.root)*this.template.uv[i*2+1];p.x+=x*d*swayX;p.z+=z*d*swayZ;}
      this.bounds.expandByPoint(p);
    }
    return this;
  }
}

type AuditedBlade={sample:LeafSample; triangles:{face:ExtendedTriangle;bounds:T.Box3}[]};
const intersection=new T.Line3();
type ContactTriangle=ExtendedTriangle & {intersectsTriangle(other:T.Triangle,target:T.Line3|null,suppressLog:boolean):boolean};
export function overlap(a:AuditedBlade,b:AuditedBlade,limit=.30){
  if(!a.sample.bounds.intersectsBox(b.sample.bounds))return false;
  let length=0;
  for(const start of a.triangles){
    if(!start.bounds.intersectsBox(b.sample.bounds))continue;
    for(const end of b.triangles){
      if(!start.bounds.intersectsBox(end.bounds))continue;
      if((start.face as ContactTriangle).intersectsTriangle(end.face,intersection,true)){
        length+=intersection.distance();if(length>limit)return true;
      }
    }
  }
  return false;
}

export function plantChecks(hard:Hardscape){
  const samples=Object.fromEntries(plantKinds.map(kind=>[kind,new LeafSample(leafSurface(kind))])) as Record<LeafKind,LeafSample>;
  const solids=[hard.wood,hard.rock].map(data=>{
    const geom=geometry(data);geom.computeBoundingBox();
    return {bounds:geom.boundingBox!,tree:new MeshBVH(geom,{indirect:true})};
  });
  const ray=new T.Ray(),up=vec(0,1,0),insideDir=vec(.31,.93,.16).normalize(),root=vec();
  const obstacle=new T.Box3(),search=new T.Box3(),tri=new ExtendedTriangle();

  function support(x:number,z:number,from:number,reach:number,woodOnly=false){
    ray.set(root.set(x,from,z),up).direction.negate();
    const w=solids[0].tree.raycastFirst(ray,T.DoubleSide,0,reach)?.point.y;
    if(woodOnly)return w;
    const r=solids[1].tree.raycastFirst(ray,T.DoubleSide,0,reach)?.point.y;
    return w===undefined?r:r===undefined?w:Math.max(w,r);
  }

  function intersects(sample:LeafSample,checkContainment:boolean){
    for(const {bounds,tree} of solids){
      if(!bounds.intersectsBox(sample.bounds))continue;
      const {points,template:{ix}}=sample;
      if(tree.shapecast({intersectsBounds:node=>node.intersectsBox(sample.bounds),intersectsTriangle:solid=>{
        obstacle.makeEmpty().expandByPoint(solid.a).expandByPoint(solid.b).expandByPoint(solid.c);
        for(let i=0;i<ix.length;i+=3){
          const a=points[ix[i]],b=points[ix[i+1]],c=points[ix[i+2]];
          if(Math.max(a.x,b.x,c.x)<obstacle.min.x||Math.min(a.x,b.x,c.x)>obstacle.max.x||
             Math.max(a.y,b.y,c.y)<obstacle.min.y||Math.min(a.y,b.y,c.y)>obstacle.max.y||
             Math.max(a.z,b.z,c.z)<obstacle.min.z||Math.min(a.z,b.z,c.z)>obstacle.max.z)continue;
          tri.set(a,b,c);tri.needsUpdate=true;
          if((solid as ContactTriangle).intersectsTriangle(tri,null,true))return true;
        }
        return false;
      }}))return true;
      if(checkContainment&&bounds.containsPoint(points[0])){
        ray.set(points[0],insideDir);
        const hit=tree.raycastFirst(ray,T.DoubleSide,.001);
        if(hit?.face&&hit.face.normal.dot(insideDir)>.001)return true;
      }
    }
    return false;
  }

  function inspect(kind:LeafKind,matrix:T.Matrix4,node:T.Vector3,animated=true){
    const sample=samples[kind].set(matrix);
    const leafBase=root.setFromMatrixPosition(matrix);
    const detached=Number(leafBase.distanceToSquared(node)>.2**2);
    let solid=intersects(sample,true),crossing=!pane.containsBox(sample.bounds);
    const sway=isRosette(kind)?sample.bounds.getSize(root).length()*.013:isGroundCover(kind)?.026:.035;
    search.copy(sample.bounds).expandByScalar(sway);
    if(animated&&((!solid&&solids.some(s=>s.bounds.intersectsBox(search)))||(!crossing&&!pane.containsBox(search)))){
      for(const [x,z] of poses){
        sample.set(matrix,x,z);
        if(!solid)solid=intersects(sample,false);
        if(!crossing)crossing=!pane.containsBox(sample.bounds);
        if(solid&&crossing)break;
      }
    }
    return Number(solid)|Number(crossing)*2|detached*4;
  }

  function blade(kind:LeafKind,matrix:T.Matrix4):AuditedBlade{
    const sample=new LeafSample(samples[kind].template).set(matrix),triangles:AuditedBlade['triangles']=[];
    const {points,template:{ix}}=sample;
    for(let i=0;i<ix.length;i+=3){
      const face=new ExtendedTriangle(points[ix[i]],points[ix[i+1]],points[ix[i+2]]);
      if(face.getArea()>1.e-6)triangles.push({face,bounds:new T.Box3().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c)});
    }
    return {sample,triangles};
  }
  return {inspect,blade,support};
}
