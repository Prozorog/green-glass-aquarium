import * as T from 'three';
import {ExtendedTriangle,MeshBVH} from 'three-mesh-bvh';
import {isAir,isGroundCover,isRosette,leafSurface,swayFor} from './leaf-shape';
import {pendantBox} from './corner';
import {Hardscape,LeafKind,Surface,geometry,vec} from './shared';

export const plantKinds:LeafKind[]=['stem','feather','sword','crypt','fern','moss','carpet','leaf','airmoss','grass','airfern'];
const pane=new T.Box3(vec(-44.39,.08,-21.88),vec(44.39,42.96,21.88));
// Air leaves must stay above the water, inside the glass while below the rim, and clear of the pendant.
function outsideAir(b:T.Box3){
  if(b.min.y<43.25)return true;
  if(b.min.y<45.2&&(b.max.x>44.39||b.min.x<-44.39||b.max.z>21.88||b.min.z<-21.88))return true;
  return b.intersectsBox(pendantBox);
}
const outside=(kind:LeafKind,b:T.Box3)=>isAir(kind)?outsideAir(b):!pane.containsBox(b);
const poses=[[-1,-1],[-1,1],[1,-1],[1,1]];

class LeafSample {
  readonly points:T.Vector3[];
  readonly bounds=new T.Box3();
  private root=vec();
  constructor(readonly template:Surface,readonly sway:[number,number]=[.012,.008]){this.points=Array.from({length:template.p.length/3},()=>vec());}
  set(matrix:T.Matrix4,x=0,z=0){
    this.bounds.makeEmpty();this.root.setFromMatrixPosition(matrix);
    for(let i=0;i<this.points.length;i++){
      const p=this.points[i].fromArray(this.template.p,i*3).applyMatrix4(matrix);
      if(x||z){const d=p.distanceTo(this.root)*this.template.uv[i*2+1];p.x+=x*d*this.sway[0];p.z+=z*d*this.sway[1];}
      this.bounds.expandByPoint(p);
    }
    return this;
  }
}

export interface LeafMask {width:number;height:number;alpha:Uint8Array}
interface ContactFace {face:ExtendedTriangle;bounds:T.Box3;indices:[number,number,number];leaf:number}
type AuditedBlade={sample:LeafSample;triangles:ContactFace[];mask:LeafMask};
const intersection=new T.Line3();
const barycentric=vec(),alphaStart=new T.Vector4(),alphaEnd=new T.Vector4(),traces=new Float64Array(49);
type ContactTriangle=ExtendedTriangle & {intersectsTriangle(other:T.Triangle,target:T.Line3|null,suppressLog:boolean):boolean};

function texcoord(a:AuditedBlade,triangle:ContactFace,point:T.Vector3,out:T.Vector4,offset:number){
  const {face,indices}=triangle,{uv}=a.sample.template;
  T.Triangle.getBarycoord(point,face.a,face.b,face.c,barycentric);
  const i=indices[0]*2,j=indices[1]*2,k=indices[2]*2;
  out.setComponent(offset,uv[i]*barycentric.x+uv[j]*barycentric.y+uv[k]*barycentric.z);
  out.setComponent(offset+1,uv[i+1]*barycentric.x+uv[j+1]*barycentric.y+uv[k+1]*barycentric.z);
}
function opacity(mask:LeafMask,u:number,v:number){
  const x=Math.min(mask.width-1,Math.max(0,(u*mask.width)|0));
  const y=Math.min(mask.height-1,Math.max(0,(v*mask.height)|0));
  return mask.alpha[y*mask.width+x];
}
function visibleTrace(a:AuditedBlade,start:ContactFace,b:AuditedBlade,end:ContactFace){
  const segment=intersection.distance();
  if(segment<.001)return 0;
  texcoord(a,start,intersection.start,alphaStart,0);texcoord(b,end,intersection.start,alphaStart,2);
  texcoord(a,start,intersection.end,alphaEnd,0);texcoord(b,end,intersection.end,alphaEnd,2);
  alphaEnd.sub(alphaStart);
  const samples=Math.max(1,Math.ceil(segment/.055));
  let hits=0;
  for(let i=0;i<samples;i++){
    const f=(i+.5)/samples;
    if(opacity(a.mask,alphaStart.x+alphaEnd.x*f,alphaStart.y+alphaEnd.y*f)>59&&
      opacity(b.mask,alphaStart.z+alphaEnd.z*f,alphaStart.w+alphaEnd.w*f)>59)hits++;
  }
  return segment*hits/samples;
}

export function overlap(a:AuditedBlade,b:AuditedBlade,limit=.30){
  if(!a.sample.bounds.intersectsBox(b.sample.bounds))return false;
  traces.fill(0);
  for(const start of a.triangles){
    if(!start.bounds.intersectsBox(b.sample.bounds))continue;
    for(const end of b.triangles){
      if(!start.bounds.intersectsBox(end.bounds))continue;
      if((start.face as ContactTriangle).intersectsTriangle(end.face,intersection,true)){
        const key=start.leaf*7+end.leaf;
        traces[key]+=visibleTrace(a,start,b,end);
        if(traces[key]>limit)return true;
      }
    }
  }
  return false;
}

export function plantChecks(hard:Hardscape,masks:Record<LeafKind,LeafMask>){
  const samples=Object.fromEntries(plantKinds.map(kind=>[kind,new LeafSample(leafSurface(kind),swayFor(kind))])) as Record<LeafKind,LeafSample>;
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
    let solid=intersects(sample,true),crossing=outside(kind,sample.bounds);
    const sway=isRosette(kind)?sample.bounds.getSize(root).length()*.013:isGroundCover(kind)?.026:.035;
    search.copy(sample.bounds).expandByScalar(sway);
    if(animated&&((!solid&&solids.some(s=>s.bounds.intersectsBox(search)))||(!crossing&&outside(kind,search)))){
      for(const [x,z] of poses){
        sample.set(matrix,x,z);
        if(!solid)solid=intersects(sample,false);
        if(!crossing)crossing=outside(kind,sample.bounds);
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
      const first=ix[i],leaf=kind==='moss'||kind==='airmoss'?(first<12?0:first<21?1:2):kind==='carpet'?Math.floor(first/9):0;
      if(face.getArea()>1.e-6&&leaf<6){
        triangles.push({face,bounds:new T.Box3().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c),indices:[first,ix[i+1],ix[i+2]],leaf});
      }
    }
    return {sample,triangles,mask:masks[kind]};
  }
  // First wood surface along a ray, for leaves that grow from the side of the emersed root.
  function cast(origin:T.Vector3,direction:T.Vector3,reach:number){
    ray.set(origin,direction);return solids[0].tree.raycastFirst(ray,T.DoubleSide,0,reach)??undefined;
  }
  return {inspect,blade,support,cast,bounds:(kind:LeafKind,matrix:T.Matrix4)=>samples[kind].set(matrix).bounds};
}

interface RootedLeaf {
  kind:LeafKind;
  owner:number;
  index:number;
  size:number;
  bounds:T.Box3;
  matrices:number[];
  plate?:AuditedBlade;
  visited:number;
  order:number;
}

export function plantContacts(checks:ReturnType<typeof plantChecks>){
  const grid=new Map<number,RootedLeaf[]>(),records:RootedLeaf[]=[];
  const scratch=new T.Matrix4();
  let search=0;
  function visit(bounds:T.Box3,fn:(key:number)=>boolean){
    const size=2.2;
    const x0=Math.floor(bounds.min.x/size),y0=Math.floor(bounds.min.y/size),z0=Math.floor(bounds.min.z/size);
    const x1=Math.floor(bounds.max.x/size),y1=Math.floor(bounds.max.y/size),z1=Math.floor(bounds.max.z/size);
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){
      if(fn((x+32)*16384+(y+32)*128+z+32))return true;
    }
    return false;
  }
  function query(owner:number,bounds:T.Box3,plate:()=>AuditedBlade,stopOnFirst:boolean,found:(leaf:RootedLeaf)=>void,before=Infinity){
    search++;
    return visit(bounds,key=>{
      for(const other of grid.get(key)??[]){
        if(other.order>=before||other.owner===owner||other.visited===search)continue;
        other.visited=search;
        if(!other.bounds.intersectsBox(bounds))continue;
        other.plate??=checks.blade(other.kind,scratch.fromArray(other.matrices,other.index*16));
        if(!overlap(plate(),other.plate))continue;
        found(other);
        if(stopOnFirst)return true;
      }
      return false;
    });
  }
  const noOp=()=>{};
  return {
    blocked(kind:LeafKind,owner:number,matrix:T.Matrix4,ready?:AuditedBlade){
      const bounds=ready?.sample.bounds??checks.bounds(kind,matrix);
      return query(owner,bounds,()=>ready??=checks.blade(kind,matrix),true,noOp);
    },
    add(kind:LeafKind,owner:number,index:number,matrices:number[],matrix:T.Matrix4,plate?:AuditedBlade){
      const size=kind==='carpet'?6:kind==='moss'||kind==='airmoss'?3:1;
      const bounds=(plate?.sample.bounds??checks.bounds(kind,matrix)).clone();
      const leaf:RootedLeaf={kind,owner,index,size,bounds,matrices,plate,visited:0,order:records.length};
      records.push(leaf);
      visit(bounds,key=>{
        const cell=grid.get(key);
        if(cell)cell.push(leaf);else grid.set(key,[leaf]);
        return false;
      });
    },
    audit(flag:(kind:LeafKind,index:number)=>void){
      const affected=new Set<RootedLeaf>();
      let pairs=0,leaves=0;
      for(const leaf of records){
        leaves+=leaf.size;
        query(leaf.owner,leaf.bounds,()=>leaf.plate??=checks.blade(leaf.kind,scratch.fromArray(leaf.matrices,leaf.index*16)),false,other=>{
          affected.add(leaf);affected.add(other);pairs++;
        },leaf.order);
      }
      let count=0;
      for(const leaf of affected){count+=leaf.size;flag(leaf.kind,leaf.index);}
      return {leaves,count,pairs};
    }
  };
}
