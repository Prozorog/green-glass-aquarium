import * as T from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t);
};
export function random(seed: number) {
  return () => {
    let t = seed += 0x6d2b79f5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function noise(x: number, y: number) {
  const hash = (a: number,b: number) => {
    let h = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801);
    h = Math.imul(h ^ h >>> 16, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  const i=Math.floor(x), j=Math.floor(y), u=smooth(0,1,x-i), v=smooth(0,1,y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
export const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
export type P3 = [number,number,number];
// The soil is about 5 cm deep at the front glass and rises to about 12 cm at the back.
export const floorY = (x: number,z: number) => 5.0 + 7.0 * Math.pow(clamp((22-z)/44,0,1),1.15)
  + (noise(x*.077+12,z*.1)-.5)*1.0 + (noise(x*.22,z*.2+40)-.5)*.34;
// A pale sand path from the front glass back into the valley between the islands.
// The same formula runs in the soil shader, so it uses only sines.
export function sandPath(x:number,z:number){
  const t=clamp((22-z)/32,0,1),center=-1.2-4.2*smooth(0,1,(10-z)/20)+.9*Math.sin(z*.31+1);
  const width=mix(5.4,2.4,t),wobble=.35*Math.sin(x*1.3+z*.7)+.25*Math.sin(z*1.9-x*.6);
  const edge=Math.abs(x-center)-width*.5+wobble;
  return (1-smooth(-.5,.6,edge))*(1-smooth(.78,1,t));
}
export const sandPathGLSL=`
float sandPath(vec2 xz){
  float t=clamp((22.-xz.y)/32.,0.,1.),center=-1.2-4.2*smoothstep(0.,1.,(10.-xz.y)/20.)+.9*sin(xz.y*.31+1.);
  float width=mix(5.4,2.4,t),wobble=.35*sin(xz.x*1.3+xz.y*.7)+.25*sin(xz.y*1.9-xz.x*.6);
  float edge=abs(xz.x-center)-width*.5+wobble;
  return (1.-smoothstep(-.5,.6,edge))*(1.-smoothstep(.78,1.,t));
}`;
// The moss hill in the front right: a rounded mound grown over a stone, 10–15 cm above the soil.
export const hill={x:31,z:8.6,rx:12,rz:10.2,h:12.2};
export function hillRise(x:number,z:number){
  const u=(x-hill.x)/hill.rx,v=(z-hill.z)/hill.rz,q=1-u*u-v*v;if(q<=0)return 0;
  return hill.h*Math.pow(q,.58)*(1+.14*(noise(x*.31+3,z*.31)-.5)+.07*(noise(x*.83,z*.83+8)-.5));
}
export const inHill=(x:number,z:number,margin=0)=>((x-hill.x)/(hill.rx+margin))**2+((z-hill.z)/(hill.rz+margin))**2<1;
export interface Surface { p: Float32Array; n: Float32Array; uv: Float32Array; c: Float32Array; ix: Uint32Array }
export class MeshData {
  p:number[]=[]; n:number[]=[]; uv:number[]=[]; c:number[]=[]; ix:number[]=[];
  vertex(p:T.Vector3,n:T.Vector3,u:number,v:number,c:number|T.Color=1) {
    this.p.push(p.x,p.y,p.z); this.n.push(n.x,n.y,n.z); this.uv.push(u,v);
    if(typeof c==='number') this.c.push(c,c,c); else this.c.push(c.r,c.g,c.b);
    return this.p.length/3-1;
  }
  quad(a:number,b:number,c:number,d:number) { this.ix.push(a,b,d,b,c,d); }
  pack():Surface {return {p:new Float32Array(this.p),n:new Float32Array(this.n),uv:new Float32Array(this.uv),c:new Float32Array(this.c),ix:new Uint32Array(this.ix)};}
}
export function geometry(d:Surface) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(d.p,3));
  g.setAttribute('normal',new T.BufferAttribute(d.n,3));
  g.setAttribute('uv',new T.BufferAttribute(d.uv,2));
  g.setAttribute('color',new T.BufferAttribute(d.c,3));
  g.setIndex(new T.BufferAttribute(d.ix,1)); return g;
}
export interface Capsule {a:P3;b:P3;r:number;end:number}
export interface Stone {center:P3; planes:P3Plane[]; radius:number}
export type P3Plane=[number,number,number,number];
// n: the outward surface normal at a moss site on the wood.
export interface Anchor {p:P3; r:number; tag:'wood'|'moss'|'rock'|'air'; n?:P3}
// crossings: where the emersed root's branches pierce the water surface, as x, z, radius triples.
// twigs: leaf sites along the tree's fine twigs as [x, y, z, size, tangent x, y, z, outer], outer 0 at a pad's core, 1 at its skin.
// hill: the moss hill's core, a dome over the soil.
export interface Hardscape {wood:Surface; rock:Surface; soil:Surface; hill:Surface; caps:Capsule[]; stones:Stone[]; anchors:Anchor[]; crossings:number[]; twigs:number[][]}
export type LeafKind='stem'|'feather'|'sword'|'crypt'|'fern'|'moss'|'carpet'|'leaf'|'airmoss'|'grass'|'airfern';
export interface Batch { matrices:Float32Array; colors:Float32Array; age?:Float32Array }
export interface PlantAudit {timing?:Record<string,number>;complete?:boolean;
  hardscapeIntersections:number;
  paneCrossings:number;
  detachedLeaves:number;
  unrootedStems:number;
  rosetteOverlap:number;
  rosetteLeaves:number;
  rosetteOverlapPct:number;
  crossPlantOverlap:number;
  crossPlantLeaves:number;
  crossPlantOverlapPct:number;
  crossPlantPairs:number;
  leaves:number;
  rejected:number;
  offenders:Partial<Record<LeafKind,number[]>>;
}
// cores: the dark bodies of the moss cushions under their fronds.
export interface PlantSet {batches:Record<LeafKind,Batch>; stalks:Surface; cores:Surface; grains:Batch; volumes:[number,number,number,number,number][]; audit:PlantAudit}
export const GRID={x:61,y:31,z:31,step:1.5};
export interface WorldData {hard:Hardscape; plants:PlantSet; field:Float32Array; maps:Record<string,ImageBitmap>; timing?:Record<string,number>}
export const packBatch=(m:number[],c:number[]):Batch=>({matrices:new Float32Array(m),colors:new Float32Array(c)});
export const array3=(p:T.Vector3):P3=>[p.x,p.y,p.z];
export function thinStem(data:MeshData,a:T.Vector3,b:T.Vector3,r:number,color:T.Color) {
  const axis=b.clone().sub(a).normalize(), u=vec(0,0,1).cross(axis).normalize(), v=axis.clone().cross(u);
  const start=data.p.length/3, sides=4;
  for(let j=0;j<2;j++) for(let k=0;k<sides;k++) {
    const n=u.clone().multiplyScalar(Math.cos(k*TAU/sides)).addScaledVector(v,Math.sin(k*TAU/sides));
    data.vertex((j?b:a).clone().addScaledVector(n,r*(j?.72:1)),n,k/sides,j,color);
  }
  for(let k=0;k<sides;k++) data.quad(start+k,start+(k+1)%sides,start+sides+(k+1)%sides,start+sides+k);
}
