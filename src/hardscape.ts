import * as T from 'three';
import {Anchor,Capsule,Hardscape,MeshData,P3,P3Plane,Stone,TAU,array3,clamp,floorY,hill,hillRise,mix,noise,random,smooth,vec} from './shared';

type Limb=[P3[],number,number];
// Major snags and roots follow the grain of two separate root plates.
// The right island's root plate sends five twisting branches up through the water surface. Above the water they
// fuse into one thick, gnarled mass, from which the arm reaches left and a few broken snags rise on the right.
const limbs:Limb[]=[
  [[[-36,6.5,5],[-31,8.4,5.8],[-26.2,10.7,2.3],[-22.4,13.2,1.0],[-16.6,13.8,3.2],[-11.1,12.4,3.5],[-5,12.6,2.1],[1.4,15.2,.1]],4.25,1.0],
  [[[-22.9,12.6,1.3],[-25.5,17.2,-.3],[-26.1,21.1,-2.2],[-29.9,25,-2.6],[-32.3,29.5,-4],[-35.3,32,-5]],3.0,.89],
  [[[-27,20.9,-1.9],[-31.1,21.8,1.1],[-34.8,23.4,2.3],[-37.1,27.3,2.2]],1.95,.69],
  [[[-22.4,12.9,1.6],[-19.4,16.2,-.4],[-18.1,20.2,-.1],[-14.4,22.4,-1.9]],2.12,.77],
  [[[-31,8.7,5],[-32.1,7.9,8.6],[-35.3,6.7,11.4],[-39.9,6.0,12.2]],2.55,.43],
  [[[32.9,6.5,5.8],[28.5,8.2,6.8],[23.7,10.2,3.5],[19.8,12.2,-1.2],[15.2,12.5,-2.1],[11,13.2,-.4],[7.2,12.6,2.1],[2.2,10.0,5.5]],4.65,1.03],
  // The rising branches, each a separate root that twists up and crosses the surface at its own point.
  [[[17.2,12.6,-1.8],[19.5,18,-4.4],[22.4,24,-6.6],[24.0,31,-9.0],[25.4,38,-11.0],[26.4,44,-12.6],[26.2,50,-13.4],[25.0,55,-13.4],[22.6,58.4,-12.6]],3.3,2.7],
  [[[22.2,12.4,-.8],[27.0,19,-3.0],[31.6,26,-6.4],[34.4,33,-10.4],[35.4,40,-14.0],[34.6,46,-15.6],[32.4,52,-15.8],[28.6,56.4,-14.6],[24.4,58.6,-13.2]],2.55,2.1],
  [[[13.4,12.8,-.9],[10.8,19,-4.0],[10.2,26,-7.4],[11.6,33,-10.0],[14.2,40,-11.0],[16.6,46,-11.4],[18.8,52,-11.8],[21.8,57,-12.4]],2.3,1.95],
  [[[26.2,11.6,.6],[31.6,16,-1.8],[36.6,22,-6.0],[39.6,30,-11.0],[40.2,38,-15.6],[38.6,45,-17.6],[35.0,51,-17.8],[31.0,55.4,-16.2]],2.1,1.85],
  [[[20.0,20,-5.2],[17.6,26,-10.6],[18.0,33,-15.0],[20.6,40,-17.4],[23.4,46,-17.8],[26.0,51,-16.8],[27.6,55,-15.6]],1.7,1.5],
  [[[22.3,19.7,-3.7],[26.6,20.7,-.4],[30.7,22.8,1.0],[34.2,25.4,.2]],2.36,.79],
  [[[17.8,14,-2.4],[15.9,17.8,-4.1],[13.3,19.8,-5.1],[11.8,23.5,-6.8],[9.5,26.3,-7.6]],2.59,.90],
  [[[22.3,10.4,1.1],[21.8,8.6,4.4],[24.1,7.5,8.3],[28.4,6.1,11.2]],2.52,.48],
  // The fused mass: a thick, knotted body that binds the branches together above the water.
  [[[36.4,51.0,-17.0],[33.0,55.6,-16.0],[28.4,58.6,-14.6],[23.0,60.2,-13.2],[17.4,59.6,-12.0],[12.4,58.4,-11.2]],5.4,4.4],
  [[[29.6,53.0,-15.2],[27.0,58.4,-14.2],[23.6,62.0,-13.2],[20.2,63.4,-12.6]],4.6,3.1],
  [[[24.6,51.6,-11.2],[21.6,55.8,-10.0],[18.0,58.2,-10.4],[14.6,58.8,-11.0]],3.3,2.9],
  // The arm grows out of the mass to the left, tapering and twisting to a broken, splintered tip.
  [[[16.0,58.6,-11.6],[8.0,60.4,-10.8],[0.0,61.6,-10.0],[-7.0,61.2,-9.4],[-13.0,61.8,-9.6],[-19.0,60.8,-9.2],[-24.6,59.4,-8.8],[-29.4,58.4,-8.6]],4.5,1.05],
  // Broken snags above the mass, and side twigs on the arm.
  [[[33.4,55.6,-16.0],[35.8,61.0,-17.0],[37.8,66.6,-17.4],[38.6,71.6,-17.6]],2.05,.85],
  [[[29.8,57.6,-15.0],[31.0,62.6,-15.2],[33.2,66.8,-15.6]],1.6,.62],
  [[[36.2,52.6,-17.0],[40.4,55.2,-17.6],[43.4,57.6,-18.0]],1.45,.5],
  [[[-5.4,61.8,-9.6],[-8.6,66.0,-8.4],[-10.8,69.0,-7.8]],.95,.32],
  [[[-17.6,60.4,-9.0],[-21.4,57.4,-6.8],[-23.6,55.8,-5.6]],.85,.32],
  [[[4.6,60.8,-10.6],[6.2,64.6,-12.8],[6.8,67.0,-14.8]],1.0,.36]
];
// The first limb that pierces the water, and the index of the fused mass: limbs from it upward are fully in air.
const risingFirst=6,risingLast=10,massFirst=14;
// Limbs whose far end lies inside other wood: they close smoothly there instead of splintering.
const buried=new Set([6,7,8,9,10,14,15,16]);
// The bonsai: a thick, twisting trunk with exposed roots on the top of the mass, branches curving and forking
// over three levels, and a crown of 7 rounded foliage pads, wider than it is tall.
// The crown is drawn up first and then lowered toward the trunk base, so the emersed part stands about 0.8 times
// the tank's height above the rim, as in the reference, and Wide can hold the tank large in the frame.
const crownBase=63.4,lower=(p:P3):P3=>[p[0],crownBase+(p[1]-crownBase)*.72,p[2]];
const trunk:Limb=[[[19.6,63.4,-12.4],[17.6,66.6,-11.4],[19.8,69.6,-12.6],[17.0,72.6,-12.0],[14.4,75.0,-11.2],[12.6,76.8,-11.0]],1.65,.62];
const treeRoots:P3[][]=[
  [[19.6,65.6,-12.4],[22.6,65.0,-12.8],[24.8,63.4,-13.2]],[[19.0,65.6,-12.0],[16.6,64.9,-11.0],[14.8,63.4,-10.6]],
  [[19.6,65.4,-11.8],[20.6,64.6,-9.8],[21.4,62.6,-8.8]],[[19.2,65.4,-12.9],[18.0,64.8,-14.8],[17.4,63.0,-15.8]],
  [[20.2,65.2,-12.9],[22.2,64.4,-14.8],[23.4,62.8,-16.0]]
];
// Pads: the branch start on the trunk (0-1 along it), its path to the pad and the pad's centre and radii.
const drawnPads:{from:number;path:P3[];center:P3;radius:P3}[]=[
  {from:.42,path:[[11.0,71.6,-10.2],[4.0,72.6,-9.2],[-1.6,73.4,-8.6]],center:[-3.4,75.4,-8.6],radius:[8.8,4.4,6.8]},
  {from:.50,path:[[24.6,74.0,-13.0],[29.6,75.2,-13.6],[32.6,76.6,-14.0]],center:[33.4,78.0,-14.2],radius:[7.6,4.2,6.4]},
  {from:.80,path:[[8.4,80.0,-10.6],[4.6,81.6,-10.0]],center:[4.0,83.0,-10.0],radius:[8.0,4.4,6.4]},
  {from:.74,path:[[20.6,79.6,-12.4],[24.6,81.6,-13.0]],center:[24.8,83.0,-13.2],radius:[7.8,4.4,6.4]},
  {from:.97,path:[[12.6,84.0,-11.0]],center:[13.6,86.8,-11.0],radius:[8.6,4.4,7.0]},
  {from:.60,path:[[14.6,76.6,-7.4],[13.4,77.4,-4.6]],center:[13.2,78.6,-4.2],radius:[7.0,3.8,5.2]},
  {from:.66,path:[[17.6,78.2,-16.0],[17.0,78.8,-17.8]],center:[17.0,80.0,-18.2],radius:[6.6,3.8,4.8]}
];
const pads=drawnPads.map(p=>({...p,path:p.path.map(lower),center:lower(p.center),radius:[p.radius[0],p.radius[1]*1.1,p.radius[2]] as P3}));

function growWood() {
  const data=new MeshData(), caps:Capsule[]=[], anchors:Anchor[]=[], rng=random(8149), twigs:number[][]=[];
  const crossings:number[]=[];
  function limb(path:P3[],base:number,end:number,attached:boolean,sides=64,twig=false,emersed=false,hidden=false) {
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    const length=curve.getLength(), slices=Math.max(twig?4:7,Math.ceil(length*(twig?1.2:2.4)));
    const frames=curve.computeFrenetFrames(slices,false);
    const seed=rng()*80, ridges=twig?5:12+Math.floor(rng()*6);
    // Knots and hollows on the larger limbs: a raised rim around a dark, sunken centre.
    const knots:[number,number,number][]=[];
    if(!twig&&base>1.4)for(let k=0;k<(emersed?3:1)+Math.floor(rng()*2);k++)knots.push([mix(.12,.88,rng()),rng()*TAU,mix(.10,.17,rng())]);
    const start=data.p.length/3;
    let last=curve.getPointAt(0),lastR=base;
    const ring=(t:number)=>mix(base,end,t**.82)*(1+(twig?.12:.28)*Math.exp(-t*7.)+.12*Math.sin(t*12+seed)+.074*Math.sin(t*25+seed))
      *(attached?mix(.56,1,T.MathUtils.smoothstep(t,0,.15)):1)*(hidden?mix(1,.3,T.MathUtils.smoothstep(t,.84,1)):1);
    for(let j=0;j<=slices;j++){
      const t=j/slices,center=curve.getPointAt(t),rad=ring(t);
      if(j>0 && (j%4===0||j===slices)){
        caps.push({a:array3(last),b:array3(center),r:lastR*1.11,end:rad*1.11});last=center;lastR=rad;
      }
      // Moss sites face up and a little toward the front, so the near-vertical branches carry moss too.
      const wet=center.y<40.5,dry=center.y>45.5;
      if(!twig&&t<.94&&((wet&&j%6===3)||(dry&&j%2===1))&&rng()>.05){
        const tangent=frames.tangents[j],out=vec((rng()-.5)*.9,1,(wet?.75:.55)+(rng()-.5)*.8);
        out.addScaledVector(tangent,-out.dot(tangent));if(out.lengthSq()<.05)out.set(0,0,1).addScaledVector(tangent,-tangent.z);out.normalize();
        anchors.push({p:array3(center.clone().addScaledVector(out,rad*.92)),r:rad*mix(.8,1.2,rng()),tag:wet?'wood':'air',n:array3(out)});
      }
      if(!twig&&j>0){
        const below=curve.getPointAt((j-1)/slices);
        if(below.y<43&&center.y>=43){const f=(43-below.y)/(center.y-below.y);crossings.push(mix(below.x,center.x,f),mix(below.z,center.z,f),rad);}
      }
      const deep=center.y>43?1:0;
      for(let k=0;k<=sides;k++){
        const a=k/sides*TAU, q=a+Math.sin(t*6+seed)*.24+t*.46+.08*Math.sin(t*11+a*2.4);
        const grooves=Math.sin(q*ridges+.7*Math.sin(q*3+seed+t*6));
        const valley=Math.pow(.5+.5*grooves,3.2);
        let knot=0,hollow=0;
        for(const [kt,ka,kr] of knots){
          const da=Math.atan2(Math.sin(a-ka),Math.cos(a-ka)),d=Math.hypot((t-kt)*length/Math.max(1,rad*2.2),da/TAU*4)/kr*.16;
          knot+=Math.exp(-((d-1)**2)*9)*.16-Math.exp(-d*d*5)*.24;hollow=Math.max(hollow,Math.exp(-d*d*4));
        }
        const splinter=(j===slices&&!twig&&!hidden?(.27+.73*noise(Math.cos(a)*4+seed,Math.sin(a)*4))*base*.9:0);
        const r=rad*(.92+.13*Math.sin(q*3+.6*seed)+.10*Math.sin(q*5+seed)-(twig?.12:.235+.09*deep)*valley+.055*Math.sin(q*7+t*12+seed)+knot);
        const n=frames.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[j],Math.sin(a));
        const p=center.clone().addScaledVector(n,r).addScaledVector(frames.tangents[j],splinter);
        const nc=n.clone().addScaledVector(frames.normals[j],.18*Math.cos(q*ridges)*Math.sin(a)).normalize();
        const light=(.47+.56*(1-valley))*(.78+.22*clamp((center.y-4)/14,0,1))*(1-.62*hollow);
        data.vertex(p,nc,k/sides*(1.+base*.22)+seed%1,t*length/5.4+seed,light);
        if(j&&k){const id=start+j*(sides+1)+k;data.quad(id-sides-2,id-sides-1,id,id-1);}
      }
    }
    for(const j of [0,slices]){
      const tip=j===slices,center=curve.getPointAt(j/slices),normal=curve.getTangentAt(j/slices).multiplyScalar(tip?1:-1);
      // A broken tip: splinters around a sunken, weathered heart, never a clean sawn face.
      const heart=tip&&!twig&&!hidden?center.clone().addScaledVector(normal,-ring(1)*.55):center;
      const ci=data.vertex(heart,normal,.5,seed,tip?(twig?new T.Color(.55,.42,.32):.34):.53),row=start+j*(sides+1);
      for(let k=0;k<=sides;k++){
        const p=vec().fromArray(data.p,(row+k)*3),offset=p.clone().sub(center);
        const u=.5+offset.dot(frames.normals[j])*.22,v=seed+offset.dot(frames.binormals[j])*.22;
        const n=normal.clone().addScaledVector(offset,.07).normalize(),shade=(tip?(twig?.62:.42):.55)+.13*noise(u*2,v*4);
        const id=data.vertex(p,n,u,v,shade);
        if(k)data.ix.push(ci,tip?id-1:id,tip?id:id-1);
      }
    }
    return curve;
  }
  limbs.forEach(([p,r,e],i)=>limb(p,r,e,i!==0&&i!==5,64,false,i>=massFirst||(i>=risingFirst&&i<=risingLast),buried.has(i)));
  // The bonsai. Leaf sites carry an extra value: how far out in its pad the site is (0 core, 1 surface).
  const twigRng=random(5521);
  const trunkCurve=limb(trunk[0],trunk[1],trunk[2],true,22,true);
  for(const path of treeRoots)limb(path,.62,.22,true,8,true);
  const site=(p:T.Vector3,tan:T.Vector3,size:number,outer:number)=>twigs.push([p.x,p.y,p.z,size,tan.x,tan.y,tan.z,outer]);
  for(const pad of pads){
    const from=trunkCurve.getPointAt(pad.from),center=vec(...pad.center),[ra,rb,rc]=pad.radius;
    const branch=limb([array3(from),...pad.path,pad.center],mix(.62,.48,pad.from),.26,true,10,true);
    // Level 2 and 3: three curving forks out of the branch end into the pad, each with a short fork of its own.
    const forks:T.CatmullRomCurve3[]=[branch];
    for(let f=0;f<3;f++){
      const a=f/3*TAU+twigRng()*1.4,reach=vec(Math.cos(a)*ra*.55,(twigRng()-.3)*rb*.5,Math.sin(a)*rc*.55);
      const end=center.clone().add(reach),mid=center.clone().lerp(end,.5).add(vec(0,rb*.25,0));
      const fork=limb([array3(branch.getPointAt(.82)),array3(mid),array3(end)],.2,.1,true,6,true);forks.push(fork);
      const t=mix(.45,.75,twigRng()),p=fork.getPointAt(t),out=end.clone().sub(center).normalize();
      const tip=p.clone().addScaledVector(out,ra*.3).add(vec((twigRng()-.5)*2,rb*.35,(twigRng()-.5)*2));
      forks.push(limb([array3(p),array3(p.clone().lerp(tip,.5).add(vec(0,.5,0))),array3(tip)],.12,.06,true,5,true));
    }
    // Level 4: fine twigs from the forks out to the pad's skin, carrying the leaves.
    for(let k=0;k<54;k++){
      const fork=forks[1+Math.floor(twigRng()*(forks.length-1))],s=fork.getPointAt(mix(.3,1,twigRng()));
      const a=twigRng()*TAU,up=mix(-.55,1,Math.sqrt(twigRng())),h=Math.sqrt(1-up*up),shell=mix(.62,1.02,twigRng());
      const goal=center.clone().add(vec(Math.cos(a)*h*ra*shell,up*rb*shell,Math.sin(a)*h*rc*shell));
      const mid=s.clone().lerp(goal,.5).add(vec(0,.4+twigRng()*.6,0));
      const twig=limb([array3(s),array3(mid),array3(goal)],.075,.035,true,4,true);
      const length=twig.getLength();
      for(let d=length*.22;d<=length;d+=mix(.22,.32,twigRng())){
        const t=d/length,p=twig.getPointAt(t),rel=p.clone().sub(center);
        site(p,twig.getTangentAt(t),1,clamp(Math.hypot(rel.x/ra,rel.y/rb,rel.z/rc),0,1));
      }
    }
  }
  return {wood:data.pack(),caps,anchors,crossings,twigs};
}

// Rounded, weathered river stones: a soft superellipsoid with low lumps and fine layered ridges,
// smooth normals and a flattened base sunk into the soil.
function growRocks(anchors:Anchor[]){
  const data=new MeshData(),stones:Stone[]=[],rng=random(5320);
  const specs=[[11,6.8,13.4,10,9],[-17,7,9,7.7,6.3],[20.5,6.5,9,7.5,7],[-10,10.5,5.3,4.4,3.3],[-31,8,4.8,4.9,4.5],[6.5,15.5,3.8,4.4,2.6],
    [-24,14,2.6,2.3,1.8],[19.5,15.5,2.3,2.0,1.5],[-37,16,3.0,2.6,2.0]];
  const lon=72,lat=36,directions:T.Vector3[]=[];
  for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1])if(x||y||z)directions.push(vec(x,y,z).normalize());
  for(const [x,z,w,d,h] of specs){
    const seed=rng()*100,turn=rng()*TAU,cos=Math.cos(turn),sin=Math.sin(turn);
    const size=vec(w*.54,h*.56,d*.54),center=vec(x,floorY(x,z)+h*.22,z),lean=vec((rng()-.5)*.35,0,(rng()-.5)*.35);
    const shape=(u:number,v:number)=>{
      const th=u*TAU,ph=(v-.5)*Math.PI,cp=Math.cos(ph);
      const dir=vec(cp*Math.cos(th),Math.sin(ph),cp*Math.sin(th));
      // A soft cushion: a little squarer than an ellipsoid, flatter on top, with broad low lumps and a lean.
      const square=1+.10*(dir.x**4+dir.z**4)-.06*Math.max(0,dir.y)**3;
      const p=dir.clone().multiplyScalar(square*(1+(noise(dir.x*1.2+seed,dir.z*1.2+dir.y*.9)-.5)*.2+(noise(dir.x*2.9+dir.y*1.7,dir.z*3.1+seed)-.5)*.06)).multiply(size);
      p.addScaledVector(lean,Math.max(0,p.y));
      // Weathered relief: soft irregular dents and a few shallow pits, never regular bands.
      const dent=noise(dir.x*3.1+seed*.7,dir.z*3.1+dir.y*2.3)*.6+noise(dir.x*6.7+dir.y*4.1,dir.z*6.3+seed)*.4;
      p.addScaledVector(dir,-smooth(.55,.85,dent)*.05*Math.min(1,size.y/2.2));
      if(p.y<-size.y*.42)p.y=-size.y*.42+(p.y+size.y*.42)*.4;
      return vec(p.x*cos-p.z*sin,p.y,p.x*sin+p.z*cos).add(center);
    };
    const grid:T.Vector3[][]=[],normals:T.Vector3[][]=[];
    for(let j=0;j<=lat;j++){grid[j]=[];normals[j]=[];for(let i=0;i<=lon;i++){grid[j][i]=j===0||j===lat?shape(0,j/lat):shape(i%lon/lon,j/lat);normals[j][i]=vec();}}
    for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
      const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],dd=grid[j+1][i];
      const n=c.clone().sub(a).cross(dd.clone().sub(b));
      for(const [jj,ii] of [[j,i],[j,i+1],[j+1,i+1],[j+1,i]])normals[jj][ii].add(n);
    }
    for(let j=0;j<=lat;j++){
      const seam=normals[j][0].clone().add(normals[j][lon]);normals[j][0].copy(seam);normals[j][lon].copy(seam);
      if(j===0||j===lat){const pole=vec();for(const n of normals[j])pole.add(n);for(const n of normals[j])n.copy(pole);}
      for(let i=0;i<=lon;i++){const n=normals[j][i].normalize();if(n.dot(grid[j][i].clone().sub(center))<0)n.negate();}
    }
    const wraps=Math.max(1,Math.round((size.x+size.z)*Math.PI*.24)),tall=size.y*2*.24,start=data.p.length/3,shade=mix(.82,1.08,rng());
    for(let j=0;j<=lat;j++)for(let i=0;i<=lon;i++){
      const p=grid[j][i],n=normals[j][i],rise=(p.y-center.y)/size.y;
      const mottle=.84+.26*noise(p.x*.45+seed,p.z*.45+p.y*.4),buried=smooth(-.55,-.15,rise);
      const crevice=noise((p.x-center.x)*.9+seed,(p.z-center.z)*.9+(p.y-center.y)*.7)*.6+noise(p.x*2.3,p.z*2.3+p.y)*.4;
      const moss=smooth(.58,.78,crevice)*smooth(.15,.55,n.y)*smooth(.40,.66,noise(p.x*.7+seed,p.z*.7));
      const tone=shade*mottle*(.62+.38*buried)*(1+.12*Math.max(0,n.y));
      data.vertex(p,n,i/lon*wraps,j/lat*tall*Math.PI,new T.Color(tone,tone*.985,tone*.95).lerp(new T.Color(.36,.55,.20),moss*.85));
    }
    for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
      const a=start+j*(lon+1)+i;data.ix.push(a,a+lon+2,a+1,a,a+lon+1,a+lon+2);
    }
    const planes:P3Plane[]=directions.map(n=>{
      let most=-1e9;for(const row of grid)for(const p of row)most=Math.max(most,n.dot(p));
      return [n.x,n.y,n.z,-most] as P3Plane;
    });
    stones.push({center:array3(center),planes,radius:Math.max(w,h,d)});
    for(const [u,v] of [[.1,.78],[.45,.82],[.8,.76]]){
      const p=shape(u,v);anchors.push({p:[p.x,p.y,p.z],r:Math.min(w,d)*.13,tag:'rock'});
    }
  }
  return {rock:data.pack(),stones};
}
// The moss hill's core: a dome over the soil whose rim sinks into the bed. It joins the stones for the fish.
function growHill(stones:Stone[]){
  const data=new MeshData(),rings=26,around=72,points:T.Vector3[]=[];
  const height=(x:number,z:number)=>floorY(x,z)+hillRise(x,z)-.35;
  for(let j=0;j<=rings;j++)for(let i=0;i<=around;i++){
    const rho=j/rings*1.04,a=i/around*TAU,x=hill.x+Math.cos(a)*rho*hill.rx,z=hill.z+Math.sin(a)*rho*hill.rz,y=height(x,z);
    const n=vec(height(x-.1,z)-height(x+.1,z),.2,height(x,z-.1)-height(x,z+.1)).normalize();
    const p=vec(x,y,z);points.push(p);
    const id=data.vertex(p,n,x/6,z/6,new T.Color(.034,.060,.016).multiplyScalar(.75+.5*noise(x*.6,z*.6)));
    if(j&&i)data.quad(id-around-2,id-around-1,id,id-1);
  }
  const directions:T.Vector3[]=[];
  for(const x of [-1,0,1])for(const y of [0,1])for(const z of [-1,0,1])if(x||y||z)directions.push(vec(x,y,z).normalize());
  directions.push(vec(0,-1,0));
  const planes=directions.map(n=>{let most=-1e9;for(const p of points)most=Math.max(most,n.dot(p));return [n.x,n.y,n.z,-most] as P3Plane;});
  stones.push({center:[hill.x,floorY(hill.x,hill.z)+hill.h*.4,hill.z],planes,radius:Math.max(hill.rx,hill.rz)});
  return data.pack();
}
export function hardscape():Hardscape{
  const wood=growWood(),rocks=growRocks(wood.anchors),data=new MeshData();
  const hillCore=growHill(rocks.stones);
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
  return {...wood,...rocks,hill:hillCore,soil:data.pack()};
}
