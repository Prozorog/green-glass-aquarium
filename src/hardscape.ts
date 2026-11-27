import * as T from 'three';
import {Anchor,Capsule,Hardscape,MeshData,P3,P3Plane,Stone,TAU,array3,clamp,floorY,mix,noise,random,vec} from './shared';

type Limb=[P3[],number,number];
// Major snags and roots follow the grain of two separate root plates.
const limbs:Limb[]=[
  [[[-25,5,1],[-25,10,0],[-22.7,16,-1],[-25,22,-3],[-29,28,-4],[-32,34,-5]],3.15,.70],
  [[[-24,10,0],[-19,11,2],[-14,12.7,3],[-6,12.0,3],[1,13.2,1],[7,16,-1]],2.05,.28],
  [[[-24,8,2],[-29,9.7,4],[-34,9.9,6],[-39,7.8,9],[-42,6.2,12]],1.85,.13],
  [[[-23,14,-1],[-19.5,18,-1],[-18,22,-2],[-15.3,25.8,-3],[-12.4,29,-5]],1.55,.24],
  [[[-25,21,-3],[-28,22,0],[-32,25,2],[-35.8,27.5,2]],1.16,.22],
  [[[-26,25,-4],[-25,28,-6],[-24,30.4,-7],[-24.6,32,-8]],.88,.17],
  [[[-24.4,14,0],[-27,14.2,3],[-29,13.8,7],[-33.5,12.8,9]],1.28,.25],
  [[[-16,12,3],[-13,14.5,2],[-11.8,17,1],[-10,18.5,-.5]],.83,.13],
  [[[17,5,-2],[16,11,-4],[17,16,-4],[20.6,21.5,-5],[21.3,27,-6],[24,32.5,-8],[26.6,36.5,-10]],3.7,.88],
  [[[18,14,-4],[14.7,17,-3],[12,21,-4],[10.6,25,-5],[7,29.3,-6]],2.12,.64],
  [[[15,11,-3],[12,12,0],[8,12.6,3],[3.5,10,5],[-1.6,8.5,6]],2,.23],
  [[[18.3,18,-4],[23,19.4,-2],[28,20.4,1],[31.4,23,2],[35,25,0]],1.65,.33],
  [[[21,26,-6],[24.4,27.6,-4],[27.7,30.5,-3],[31,32,-4]],1.28,.25],
  [[[16,9,-3],[20,10.7,1],[23.1,8.5,5],[29,7.5,10]],2.0,.27],
  [[[20,20,-6],[18.5,23,-9],[19.4,26,-12],[18.2,30,-14]],1.65,.38],
  [[[11.8,21,-4],[8,22,-2],[5.5,24,-1]],.78,.21]
];

function growWood() {
  const data=new MeshData(), caps:Capsule[]=[], anchors:Anchor[]=[], rng=random(8149);
  function limb(path:P3[],base:number,end:number,level:number) {
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    const length=curve.getLength(), slices=Math.max(7,Math.ceil(length*2.4)), sides=level?13:42;
    const frames=curve.computeFrenetFrames(slices,false);
    const seed=rng()*80, ridges=level?6:12+Math.floor(rng()*6);
    const start=data.p.length/3;
    let last=curve.getPointAt(0),lastR=base;
    const ring=(t:number)=>mix(base,end,t**.74)*(1+.105*Math.sin(t*12+seed)+.055*Math.sin(t*26+seed));
    for(let j=0;j<=slices;j++){
      const t=j/slices,center=curve.getPointAt(t),rad=ring(t);
      if(j>0 && (j%4===0||j===slices)){
        caps.push({a:array3(last),b:array3(center),r:lastR*1.11,end:rad*1.11});last=center;lastR=rad;
      }
      if(level===0 && j%5===2 && t<.86 && center.y<25 && rng()>.14)
        anchors.push({p:[center.x,center.y+rad*.85,center.z],r:rad*mix(.85,1.55,rng()),tag:'wood'});
      for(let k=0;k<=sides;k++){
        const a=k/sides*TAU, q=a+Math.sin(t*5+seed)*.115+t*.32;
        const grooves=Math.sin(q*ridges+.7*Math.sin(q*3+seed+t*6));
        const valley=Math.pow(.5+.5*grooves,3.2);
        const splinter=(j===slices?(.27+.73*noise(Math.cos(a)*4+seed,Math.sin(a)*4))*base*.9:0);
        const r=rad*(.92+.13*Math.sin(q*3+.6*seed)+.10*Math.sin(q*5+seed)-.18*valley);
        const n=frames.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[j],Math.sin(a));
        const p=center.clone().addScaledVector(n,r).addScaledVector(frames.tangents[j],splinter);
        const nc=n.clone().addScaledVector(frames.normals[j],.18*Math.cos(q*ridges)*Math.sin(a)).normalize();
        const light=(.47+.56*(1-valley))*(.78+.22*clamp((center.y-4)/14,0,1));
        data.vertex(p,nc,k/sides+seed%1,t*length/13+seed,light);
        if(j&&k){const id=start+j*(sides+1)+k;data.quad(id-sides-2,id-sides-1,id,id-1);}
      }
    }
    const tip=curve.getPointAt(1),normal=curve.getTangentAt(1);
    const ci=data.vertex(tip,normal,.5,.5,new T.Color(.9,.72,.56));
    for(let k=0;k<sides;k++)data.ix.push(ci,start+slices*(sides+1)+k,start+slices*(sides+1)+k+1);
    if(level===0) for(let k=0;k<2;k++){
      const t=.43+(k+rng()*.8)*.24, root=curve.getPointAt(t);
      const axis=curve.getTangentAt(t).multiplyScalar(3+rng()*2).add(vec((rng()-.5)*7,rng()*2,(rng()-.5)*7));
      const mid=root.clone().addScaledVector(axis,.57),tip=root.clone().add(axis).add(vec(rng()-.5,1,rng()-.5));
      limb([array3(root),array3(mid),array3(tip)],ring(t)*.31,.085,1);
    }
  }
  limbs.forEach(([p,r,e])=>limb(p,r,e,0));return {wood:data.pack(),caps,anchors};
}

function growRocks(anchors:Anchor[]){
  const data=new MeshData(),stones:Stone[]=[],rng=random(5320);
  const specs=[ [11,6.8,13.4,10,9],[-17,7,9,7.7,6.3],[28,2,8,6.5,6],[-5,8,5.3,4.4,3.3],[-31,8,4.8,4.9,4.5],[2,12,3.8,4.4,2.6] ];
  for(const [x,z,w,d,h] of specs){
    const center=vec(x,floorY(x,z)+h*.30,z), planes:P3Plane[]=[];
    // Intersect a set of oblique half-spaces. Each surviving face is a real cleavage plane.
    const planesLocal:{n:T.Vector3;d:number}[]=[];
    const add=(n:T.Vector3,d:number)=>planesLocal.push({n:n.normalize(),d});
    add(vec(-.26,1,.18),.89);add(vec(.12,-1,-.15),.78);
    for(let k=0;k<8;k++){
      const a=(k+rng()*.55)*TAU/8;
      add(vec(Math.cos(a),mix(-.27,.38,rng()),Math.sin(a)),mix(.72,1.04,rng()));
      add(vec(Math.cos(a+.26),mix(.55,1.2,rng()),Math.sin(a+.26)),mix(.80,1.03,rng()));
    }
    const size=vec(w*.61,h*.65,d*.62);
    const world=(p:T.Vector3)=>p.clone().multiply(size).add(center);
    planesLocal.forEach(face=>{
      const n=face.n, s=vec(0,0,1).cross(n).normalize(),v=n.clone().cross(s);
      const orig=n.clone().multiplyScalar(face.d);
      let polygon=[[-4,-4],[4,-4],[4,4],[-4,4]].map(([a,b])=>orig.clone().addScaledVector(s,a).addScaledVector(v,b));
      for(const cut of planesLocal){
        if(cut===face)continue;
        const next:T.Vector3[]=[];
        polygon.forEach((p,j)=>{const q=polygon[(j+1)%polygon.length],a=cut.n.dot(p)-cut.d,b=cut.n.dot(q)-cut.d;
          if(a<=0)next.push(p);if((a<0)!==(b<0))next.push(p.clone().lerp(q,a/(a-b)));});
        polygon=next;
      }
      const wn=n.clone().divide(size).normalize(),wp=world(orig);
      planes.push([wn.x,wn.y,wn.z,-wn.dot(wp)]);
      if(polygon.length<3)return;
      const shade=mix(.67,1.10,rng()),divisions=6;
      const chip=(p:T.Vector3)=>{
        const q=world(p),stratum=q.y*1.3+q.x*.23+noise(q.x*.27,q.z*.23)*.64;
        const shift=(noise(q.x*.80+q.y*.36,q.z*.68)-.5)*.32+(noise(q.x*2.2,q.y*1.9+q.z)-.5)*.15+Math.sin(stratum*5.6)*.042;
        return q.addScaledVector(q.clone().sub(center).normalize(),shift);
      };
      for(let fan=1;fan<polygon.length-1;fan++){
        const pa=polygon[0],pb=polygon[fan],pc=polygon[fan+1],ab=pb.clone().sub(pa),ac=pc.clone().sub(pa);
        const ids:number[][]=[];
        for(let j=0;j<=divisions;j++){ids[j]=[];for(let i=0;i<=divisions-j;i++){
          const p=pa.clone().addScaledVector(ab,i/divisions).addScaledVector(ac,j/divisions),q=chip(p);
          const micro=chip(p.clone().addScaledVector(s,.022)).sub(q).cross(chip(p.clone().addScaledVector(v,.022)).sub(q)).normalize().lerp(wn,.50).normalize();
          let edge=10;for(const other of planesLocal)if(other!==face)edge=Math.min(edge,other.d-p.dot(other.n));
          const worn=1+.18*Math.exp(-Math.max(0,edge)*38),mottle=.91+.14*noise(q.x*.57+q.y*.44,q.z*.61);
          ids[j][i]=data.vertex(q,micro,q.dot(s)*.27,q.dot(v)*.27,worn*mottle*shade*(.77+.23*(p.y+1)/2));
          if(j&&i)data.ix.push(ids[j-1][i],ids[j][i],ids[j][i-1]);
          if(j)data.ix.push(ids[j-1][i],ids[j-1][i+1],ids[j][i]);
        }}
      }
    });
    stones.push({center:array3(center),planes,radius:Math.max(w,h,d)});
    anchors.push({p:[x-w*.27,center.y+h*.22,z+d*.25],r:w*.28,tag:'rock'});
  }
  return {rock:data.pack(),stones};
}
export function hardscape():Hardscape{
  const wood=growWood(),rocks=growRocks(wood.anchors),data=new MeshData();
  const w=92,d=48;
  for(let j=0;j<=d;j++) for(let i=0;i<=w;i++){
    const x=(i/w-.5)*88.8,z=(j/d-.5)*43.8,y=floorY(x,z);
    const n=vec(floorY(x-.1,z)-floorY(x+.1,z),.2,floorY(x,z-.1)-floorY(x,z+.1)).normalize();
    const ao=.66+.34*noise(x*.16+5,z*.14); const id=data.vertex(vec(x,y,z),n,x/9,z/9,ao);
    if(i&&j)data.quad(id-w-2,id-1,id,id-w-1);
  }
  function skirt(x1:number,z1:number,x2:number,z2:number,n:T.Vector3){
    const len=Math.hypot(x2-x1,z2-z1), steps=Math.ceil(len);
    let prev=0;
    for(let i=0;i<=steps;i++){
      const t=i/steps,x=mix(x1,x2,t),z=mix(z1,z2,t),y=floorY(x,z);
      const a=data.vertex(vec(x,.12,z),n,t*len/9,0,.55),b=data.vertex(vec(x,y,z),n,t*len/9,y/9,.84);
      if(i)data.quad(prev,a,b,prev+1);prev=a;
    }
  }
  skirt(-44.4,21.9,44.4,21.9,vec(0,0,1));skirt(-44.4,-21.9,-44.4,21.9,vec(-1,0,0));skirt(44.4,21.9,44.4,-21.9,vec(1,0,0));
  return {...wood,...rocks,soil:data.pack()};
}
