import * as T from 'three';
import {Anchor,Capsule,Hardscape,MeshData,P3,P3Plane,Stone,TAU,array3,clamp,floorY,mix,noise,random,vec} from './shared';

type Limb=[P3[],number,number];
// Major snags and roots follow the grain of two separate root plates.
// Limb 6 is the main root of the right island: it rises out of the water at the back right.
const limbs:Limb[]=[
  [[[-36,6.5,5],[-31,8.4,5.8],[-26.2,10.7,2.3],[-22.4,13.2,1.0],[-16.6,13.8,3.2],[-11.1,12.4,3.5],[-5,12.6,2.1],[1.4,15.2,.1]],4.25,1.0],
  [[[-22.9,12.6,1.3],[-25.5,17.2,-.3],[-26.1,21.1,-2.2],[-29.9,25,-2.6],[-32.3,29.5,-4],[-35.3,32,-5]],3.0,.89],
  [[[-27,20.9,-1.9],[-31.1,21.8,1.1],[-34.8,23.4,2.3],[-37.1,27.3,2.2]],1.95,.69],
  [[[-22.4,12.9,1.6],[-19.4,16.2,-.4],[-18.1,20.2,-.1],[-14.4,22.4,-1.9]],2.12,.77],
  [[[-31,8.7,5],[-32.1,7.9,8.6],[-35.3,6.7,11.4],[-39.9,6.0,12.2]],2.55,.43],
  [[[32.9,6.5,5.8],[28.5,8.2,6.8],[23.7,10.2,3.5],[19.8,12.2,-1.2],[15.2,12.5,-2.1],[11,13.2,-.4],[7.2,12.6,2.1],[2.2,10.0,5.5]],4.65,1.03],
  [[[17.2,12.6,-1.8],[19.4,17.1,-3.9],[22.6,20.6,-4.0],[24.0,26.0,-6.2],[26.8,31.0,-8.6],[29.0,36.5,-11.0],[30.4,42.0,-13.0],[31.2,48.0,-14.4],[31.6,55.0,-15.2],[31.0,61.5,-15.6],[30.3,67.0,-15.8],[29.8,71.0,-15.9]],4.3,2.55],
  [[[22.3,19.7,-3.7],[26.6,20.7,-.4],[30.7,22.8,1.0],[34.2,25.4,.2]],2.36,.79],
  [[[17.8,14,-2.4],[15.9,17.8,-4.1],[13.3,19.8,-5.1],[11.8,23.5,-6.8],[9.5,26.3,-7.6]],2.59,.90],
  [[[22.3,10.4,1.1],[21.8,8.6,4.4],[24.1,7.5,8.3],[28.4,6.1,11.2]],2.52,.48],
  // The long arm overhangs the tank to the left, 17–22 cm above the water.
  [[[31.0,59.8,-15.4],[26.0,63.0,-14.2],[19.0,64.5,-12.9],[11.0,65.0,-11.8],[3.0,64.6,-11.0],[-5.0,64.0,-10.4],[-12.5,63.0,-10.0],[-19.0,61.6,-9.8],[-23.5,60.6,-9.6]],4.7,3.0],
  // Broken splinters crown the top of the root.
  [[[29.9,68.5,-15.9],[31.5,72.5,-16.5],[33.0,76.4,-17.1]],1.75,.55],
  [[[29.5,69.0,-15.6],[27.9,72.6,-15.0],[27.2,75.8,-14.7]],1.3,.42],
  [[[30.8,64.5,-15.5],[33.8,67.0,-15.5],[36.4,68.8,-15.9]],1.25,.45],
  [[[30.6,47,-13.9],[34.3,49.2,-14.6],[37.0,52.6,-15.3]],1.35,.5]
];
// The tree: a gnarled trunk on the moss at the top of the root, its open crown leaning left over the arm.
const tree:Limb[]=[
  [[[29.0,70.6,-15.2],[27.8,74.3,-14.6],[25.5,77.4,-14.0],[24.1,80.4,-13.2],[21.6,83.4,-12.6],[19.6,86.0,-12.0]],.95,.42],
  [[[24.6,79.4,-13.5],[20.0,81.9,-12.1],[15.0,83.9,-11.2],[10.0,85.4,-10.6],[6.0,86.5,-10.2]],.46,.17],
  [[[21.6,83.4,-12.6],[19.1,87.9,-12.5],[16.1,90.8,-12.8],[13.1,92.8,-12.5]],.40,.16],
  [[[26.0,77.0,-14.0],[29.0,80.4,-14.6],[32.0,83.0,-15.0],[34.4,85.5,-15.4]],.38,.15],
  [[[19.6,86.0,-12.0],[20.6,90.0,-10.6],[22.0,93.4,-9.6]],.32,.13],
  [[[23.0,81.0,-13.1],[22.0,83.5,-9.2],[20.6,85.6,-6.6]],.30,.12],
  [[[25.4,77.6,-14.1],[23.6,81.0,-17.0],[22.0,83.6,-19.0]],.28,.11]
];

function growWood() {
  const data=new MeshData(), caps:Capsule[]=[], anchors:Anchor[]=[], rng=random(8149), twigs:number[][]=[];
  let crossing:[number,number,number]=[30.5,-13.2,3.3];
  function limb(path:P3[],base:number,end:number,attached:boolean,sides=64,twig=false) {
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    const length=curve.getLength(), slices=Math.max(twig?4:7,Math.ceil(length*(twig?1.2:2.4)));
    const frames=curve.computeFrenetFrames(slices,false);
    const seed=rng()*80, ridges=twig?5:12+Math.floor(rng()*6);
    const start=data.p.length/3;
    let last=curve.getPointAt(0),lastR=base;
    const ring=(t:number)=>mix(base,end,t**.82)*(1+(twig?.12:.28)*Math.exp(-t*7.)+.12*Math.sin(t*12+seed)+.074*Math.sin(t*25+seed))
      *(attached?mix(.56,1,T.MathUtils.smoothstep(t,0,.15)):1);
    for(let j=0;j<=slices;j++){
      const t=j/slices,center=curve.getPointAt(t),rad=ring(t);
      if(j>0 && (j%4===0||j===slices)){
        caps.push({a:array3(last),b:array3(center),r:lastR*1.11,end:rad*1.11});last=center;lastR=rad;
      }
      if(!twig&&j%5===2 && t<.86 && center.y<30 && rng()>.09)
        anchors.push({p:[center.x,center.y+rad*.85,center.z],r:rad*mix(.67,1.16,rng()),tag:'wood'});
      if(!twig&&j%3===1&&center.y>44.5&&rng()>.12)
        anchors.push({p:[center.x,center.y+rad*.86,center.z],r:rad*mix(.85,1.25,rng()),tag:'air'});
      if(!twig&&j>0){
        const below=curve.getPointAt((j-1)/slices);
        if(below.y<43&&center.y>=43){const f=(43-below.y)/(center.y-below.y);crossing=[mix(below.x,center.x,f),mix(below.z,center.z,f),rad];}
      }
      for(let k=0;k<=sides;k++){
        const a=k/sides*TAU, q=a+Math.sin(t*6+seed)*.24+t*.46+.08*Math.sin(t*11+a*2.4);
        const grooves=Math.sin(q*ridges+.7*Math.sin(q*3+seed+t*6));
        const valley=Math.pow(.5+.5*grooves,3.2);
        const splinter=(j===slices&&!twig?(.27+.73*noise(Math.cos(a)*4+seed,Math.sin(a)*4))*base*.9:0);
        const r=rad*(.92+.13*Math.sin(q*3+.6*seed)+.10*Math.sin(q*5+seed)-(twig?.12:.235)*valley+.055*Math.sin(q*7+t*12+seed));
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
    return curve;
  }
  limbs.forEach(([p,r,e],i)=>limb(p,r,e,i!==0&&i!==5));
  // Tree limbs, then fine twigs and twiglets. Leaves grow along the outer part of every twig.
  const twigRng=random(5521);
  const sites=(curve:T.CatmullRomCurve3,from:number,step:number,size:number)=>{
    const length=curve.getLength();
    for(let d=from*length;d<=length;d+=step*mix(.8,1.2,twigRng())){
      const t=d/length,p=curve.getPointAt(t),tan=curve.getTangentAt(t);
      twigs.push([p.x,p.y,p.z,size,tan.x,tan.y,tan.z]);
    }
  };
  const sprout=(from:T.Vector3,dir:T.Vector3,len:number,radius:number,depth:number)=>{
    const side=vec(twigRng()-.5,twigRng()*.55-.08,twigRng()-.5).normalize();
    const bend=dir.clone().multiplyScalar(.5).add(side).normalize();
    const mid=from.clone().addScaledVector(bend,len*.5).add(vec(0,len*.10,0));
    const end=from.clone().addScaledVector(bend,len).add(vec(0,len*.08,0));
    end.y=Math.min(end.y,97.4);mid.y=Math.min(mid.y,97);
    if(end.y<from.y-1.5)end.y=from.y-1.5;
    const curve=limb([array3(from),array3(mid),array3(end)],radius,radius*.45,true,depth?5:6,true);
    sites(curve,.15,.24,depth?.82:1);
    if(depth)return;
    for(let k=0;k<3;k++){
      const t=mix(.3,.92,twigRng()),p=curve.getPointAt(t);
      sprout(p,curve.getTangentAt(t),mix(1.6,3.0,twigRng()),radius*.5,1);
    }
  };
  tree.forEach(([p,r,e],i)=>{
    const curve=limb(p,r,e,i>0,i===0?18:10,true);
    if(i>0)sites(curve,.5,.36,1);
    const count=i===0?4:8;
    for(let k=0;k<count;k++){
      const t=mix(.32,.98,(k+twigRng())/count);
      sprout(curve.getPointAt(t),curve.getTangentAt(t),mix(3.4,6.8,twigRng()),mix(.13,.09,t),0);
    }
  });
  return {wood:data.pack(),caps,anchors,crossing,twigs};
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
