import * as T from 'three';
import {Anchor,Capsule,Hardscape,MeshData,P3,P3Plane,Stone,TAU,array3,clamp,floorY,mix,noise,random,vec} from './shared';

type Limb=[P3[],number,number];
// Major snags and roots follow the grain of two separate root plates.
const limbs:Limb[]=[
  [[[-36,6.5,5],[-31,8.4,5.8],[-26.2,10.7,2.3],[-22.4,13.2,1.0],[-16.6,13.8,3.2],[-11.1,12.4,3.5],[-5,12.6,2.1],[1.4,15.2,.1]],4.25,1.0],
  [[[-22.9,12.6,1.3],[-25.5,17.2,-.3],[-26.1,21.1,-2.2],[-29.9,25,-2.6],[-32.3,29.5,-4],[-35.3,32,-5]],3.0,.89],
  [[[-27,20.9,-1.9],[-31.1,21.8,1.1],[-34.8,23.4,2.3],[-37.1,27.3,2.2]],1.95,.69],
  [[[-22.4,12.9,1.6],[-19.4,16.2,-.4],[-18.1,20.2,-.1],[-14.4,22.4,-1.9]],2.12,.77],
  [[[-31,8.7,5],[-32.1,7.9,8.6],[-35.3,6.7,11.4],[-39.9,6.0,12.2]],2.55,.43],
  [[[32.9,6.5,5.8],[28.5,8.2,6.8],[23.7,10.2,3.5],[19.8,12.2,-1.2],[15.2,12.5,-2.1],[11,13.2,-.4],[7.2,12.6,2.1],[2.2,10.0,5.5]],4.65,1.03],
  [[[17.2,12.6,-1.8],[19.2,17.1,-3.9],[22.8,20.2,-3.5],[23.3,25.9,-5.5],[26.7,29.0,-7.1],[29.7,34.3,-8.9]],3.52,1.18],
  [[[22.3,19.7,-3.7],[26.6,20.7,-.4],[30.7,22.8,1.0],[34.2,25.4,.2]],2.36,.79],
  [[[17.8,14,-2.4],[15.9,17.8,-4.1],[13.3,19.8,-5.1],[11.8,23.5,-6.8],[9.5,26.3,-7.6]],2.59,.90],
  [[[22.3,10.4,1.1],[21.8,8.6,4.4],[24.1,7.5,8.3],[28.4,6.1,11.2]],2.52,.48]
];

function growWood() {
  const data=new MeshData(), caps:Capsule[]=[], anchors:Anchor[]=[], rng=random(8149);
  function limb(path:P3[],base:number,end:number,attached:boolean) {
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    const length=curve.getLength(), slices=Math.max(7,Math.ceil(length*2.4)), sides=64;
    const frames=curve.computeFrenetFrames(slices,false);
    const seed=rng()*80, ridges=12+Math.floor(rng()*6);
    const start=data.p.length/3;
    let last=curve.getPointAt(0),lastR=base;
    const ring=(t:number)=>mix(base,end,t**.82)*(1+.28*Math.exp(-t*7.)+.12*Math.sin(t*12+seed)+.074*Math.sin(t*25+seed))
      *(attached?mix(.56,1,T.MathUtils.smoothstep(t,0,.15)):1);
    for(let j=0;j<=slices;j++){
      const t=j/slices,center=curve.getPointAt(t),rad=ring(t);
      if(j>0 && (j%4===0||j===slices)){
        caps.push({a:array3(last),b:array3(center),r:lastR*1.11,end:rad*1.11});last=center;lastR=rad;
      }
      if(j%5===2 && t<.86 && center.y<30 && rng()>.09)
        anchors.push({p:[center.x,center.y+rad*.85,center.z],r:rad*mix(.67,1.16,rng()),tag:'wood'});
      for(let k=0;k<=sides;k++){
        const a=k/sides*TAU, q=a+Math.sin(t*6+seed)*.24+t*.46+.08*Math.sin(t*11+a*2.4);
        const grooves=Math.sin(q*ridges+.7*Math.sin(q*3+seed+t*6));
        const valley=Math.pow(.5+.5*grooves,3.2);
        const splinter=(j===slices?(.27+.73*noise(Math.cos(a)*4+seed,Math.sin(a)*4))*base*.9:0);
        const r=rad*(.92+.13*Math.sin(q*3+.6*seed)+.10*Math.sin(q*5+seed)-.235*valley+.055*Math.sin(q*7+t*12+seed));
        const n=frames.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[j],Math.sin(a));
        const p=center.clone().addScaledVector(n,r).addScaledVector(frames.tangents[j],splinter);
        const nc=n.clone().addScaledVector(frames.normals[j],.18*Math.cos(q*ridges)*Math.sin(a)).normalize();
        const light=(.47+.56*(1-valley))*(.78+.22*clamp((center.y-4)/14,0,1));
        data.vertex(p,nc,k/sides*(1.+base*.22)+seed%1,t*length/5.4+seed,light);
        if(j&&k){const id=start+j*(sides+1)+k;data.quad(id-sides-2,id-sides-1,id,id-1);}
      }
    }
    for(const j of [0,slices]){
      const tip=j===slices,center=curve.getPointAt(j/slices),normal=curve.getTangentAt(j/slices).multiplyScalar(tip?1:-1);
      const ci=data.vertex(center,normal,.5,seed,tip?new T.Color(.9,.72,.56):.53),row=start+j*(sides+1);
      for(let k=0;k<=sides;k++){
        const p=vec().fromArray(data.p,(row+k)*3),offset=p.clone().sub(center);
        const u=.5+offset.dot(frames.normals[j])*.22,v=seed+offset.dot(frames.binormals[j])*.22;
        const n=normal.clone().addScaledVector(offset,.07).normalize(),shade=(tip?.86:.55)+.13*noise(u*2,v*4);
        const id=data.vertex(p,n,u,v,shade);
        if(k)data.ix.push(ci,tip?id-1:id,tip?id:id-1);
      }
    }

  }
  limbs.forEach(([p,r,e],i)=>limb(p,r,e,i!==0&&i!==5));return {wood:data.pack(),caps,anchors};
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
    for(const [offset,depth] of [[-.26,.26],[-.18,.18],[.16,-.22]])anchors.push({p:[x+w*offset,center.y+h*.25,z+d*depth],r:w*.15,tag:'rock'});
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
  skirt(44.4,-21.9,-44.4,-21.9,vec(0,0,-1));
  return {...wood,...rocks,soil:data.pack()};
}
