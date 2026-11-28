import * as T from 'three';
import {Anchor,Batch,Hardscape,LeafKind,MeshData,PlantAudit,PlantSet,TAU,clamp,floorY,hill,hillRise,inHill,mix,noise,packBatch,random,thinStem,vec,sandPath} from './shared';
import {isGroundCover,isRosette,leafAxis,leafWidth} from './leaf-shape';
import {overlap,plantChecks,plantContacts,plantKinds,LeafMask} from './plant-audit';

export const leafKinds=plantKinds;
export function leafPaint(kind:LeafKind){
  const w=128,h=256,canvas=new OffscreenCanvas(w*2,h*2),ctx=canvas.getContext('2d')!;ctx.scale(2,2);
  // A bitmap's first scanline is v=0. Paint from the petiole to the tip.
  ctx.translate(0,h);ctx.scale(1,-1);
  const g=ctx.createLinearGradient(30,h,90,0);g.addColorStop(0,'#808980');g.addColorStop(.36,'#c7c9bd');g.addColorStop(.8,'#e6e9d7');g.addColorStop(1,'#f3f2dd');
  ctx.fillStyle=g;
  if(kind==='feather'){
    ctx.strokeStyle='#adba91';ctx.lineWidth=2.3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(64,254);ctx.quadraticCurveTo(62,93,66,4);ctx.stroke();
    for(let j=0;j<15;j++)for(const side of [-1,1]){
      const t=j/15,y=240-t*219+(side+1)*2+1.4*Math.sin(j*2.3),reach=(11+40*Math.sin((t*.95+.05)*Math.PI))*(1.-.49*t)*(.87+.13*Math.sin(j*4.9+side));
      ctx.strokeStyle=j>10?'#e8eed2':'#c3d8ad';ctx.lineWidth=4.8-1.6*t;ctx.beginPath();ctx.moveTo(64,y);
      ctx.quadraticCurveTo(64+side*reach*.67,y-1.8,64+side*reach,y-10-reach*.23);ctx.stroke();
    }
  }else if(kind==='moss'||kind==='airmoss'){
    ctx.lineCap='round';ctx.strokeStyle='#b6c4a3';ctx.lineWidth=2.3;ctx.beginPath();ctx.moveTo(63,255);ctx.quadraticCurveTo(67,112,62,3);ctx.stroke();
    const rnd=random(448);
    for(let i=0;i<15;i++)for(const side of [-1,1]){
      const t=i/15,y=242-t*230+(side===1?4:0)+(rnd()-.5)*6,x=64+2*Math.sin(t*4);
      const reach=(11+47*Math.sin(Math.PI*(t*.85+.09)))*(1-t*.75)*mix(.78,1.12,rnd()),rise=reach*mix(.35,.68,rnd());
      ctx.lineWidth=1.3;ctx.strokeStyle='#a3b69a';ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+side*reach*.57,y-rise*.23,x+side*reach,y-rise);ctx.stroke();
      for(let j=0;j<8;j++){
        const f=(j+.5)/8,xx=x+side*reach*f,yy=y-rise*(.53*f+.47*f*f),whisk=mix(5.2,10,rnd())*(1-.46*f);
        ctx.fillStyle=j>4?'#dce3c6':'#b4c2a6';ctx.beginPath();ctx.moveTo(xx-side*.7,yy+1.3);ctx.quadraticCurveTo(xx+side*whisk*.34,yy-whisk*.74,xx+side*whisk*.64,yy-whisk);ctx.quadraticCurveTo(xx+side*whisk*.57,yy-whisk*.24,xx+side*.45,yy-.15);ctx.fill();
        ctx.beginPath();ctx.moveTo(xx,yy);ctx.quadraticCurveTo(xx+side*whisk*.5,yy+1,xx+side*whisk*.67,yy-whisk*.31);ctx.lineTo(xx,yy-1);ctx.fill();
      }
    }
  }else{
    const width=(t:number)=>leafWidth(kind,t)*128;
    ctx.beginPath();
    for(const side of [-1,1])for(let k=0;k<=42;k++){
      const t=side<0?k/42:1-k/42,x=leafAxis(t)*128+side*width(t),y=256-t*255;
      if(side<0&&k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.fill();ctx.save();ctx.clip();
    const rng=random(485);
    for(let i=0;i<22;i++){
      const t=.06+i*.04;
      for(const s of [-1,1]){
        ctx.strokeStyle='rgba(236,239,208,'+(kind==='carpet'?.17:.29)+')';ctx.lineWidth=.6+rng()*.45;
        ctx.beginPath();ctx.moveTo(64+Math.sin(t*5)*3,253-t*250);
        ctx.quadraticCurveTo(64+s*width(t)*.6,249-t*250,64+s*width(t+.04)*1.06,239-t*250-rng()*12);ctx.stroke();
      }
    }
    ctx.strokeStyle=kind==='fern'||kind==='airfern'?'rgba(65,80,58,.55)':'rgba(243,240,203,.60)';ctx.lineWidth=kind==='stem'?1:1.8;
    ctx.beginPath();ctx.moveTo(64,254);ctx.bezierCurveTo(66,185,68,83,61,2);ctx.stroke();
    ctx.restore();
    const img=ctx.getImageData(0,0,canvas.width,canvas.height),pixels=img.data;
    for(let j=0;j<canvas.height;j++)for(let i=0;i<canvas.width;i++){
      const k=(j*canvas.width+i)*4;if(!pixels[k+3])continue;
      const t=j/canvas.height,u=i/canvas.width,axis=leafAxis(t);
      const d=Math.abs(u-axis),slope=j*.037+d*8.7+Math.sin(t*8)*.28;
      const lateral=Math.max(0,1-Math.abs(slope%1-.55)*14)*Math.min(1,d*12);
      const aged=noise(i*.024+5,j*.015)*.08+noise(i*.18,j*.13)*.045;
      const shine=.84+.15*t+.10*Math.exp(-d*16)+aged-lateral*.11;
      for(let channel=0;channel<3;channel++)pixels[k+channel]*=shine;
    }
    ctx.putImageData(img,0,0);
  }
  const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data,alpha=new Uint8Array(rgba.length/4);
  for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
  return {image:canvas.transferToImageBitmap(),mask:{width:canvas.width,height:canvas.height,alpha}};
}

// Placement always rejects faulty leaves; the full re-check of every placed leaf (the audit) runs only when asked.
export function plantLayout(hard:Hardscape,masks:Record<LeafKind,LeafMask>,fullAudit=true):PlantSet{
  const started=performance.now(),sections:Record<string,number>={};let sectionAt=started;
  const sectionLap=(name:string)=>{const now=performance.now();sections[name]=Math.round(now-sectionAt);sectionAt=now;};
  const r=random(99117),stalks=new MeshData(),mat=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  const checks=plantChecks(hard,masks),contacts=plantContacts(checks),scale=vec();
  const emptyBatch=()=>({m:[] as number[],c:[] as number[],ages:[] as number[],bases:[] as T.Vector3[],owners:[] as number[]});
  const raws=Object.fromEntries(leafKinds.map(k=>[k,emptyBatch()])) as Record<LeafKind,ReturnType<typeof emptyBatch>>;
  const volumes:PlantSet['volumes']=[];
  const audit:PlantAudit={hardscapeIntersections:0,paneCrossings:0,detachedLeaves:0,unrootedStems:0,rosetteOverlap:0,rosetteLeaves:0,rosetteOverlapPct:0,crossPlantOverlap:0,crossPlantLeaves:0,crossPlantOverlapPct:0,crossPlantPairs:0,leaves:0,rejected:0,offenders:{}};
  const broad:ReturnType<typeof checks.blade>[]=[];
  const crowns:{kind:LeafKind;first:number;leaves:typeof broad}[]=[];
  let plant=0;
  function quantize(){for(let i=0;i<16;i++)mat.elements[i]=Math.fround(mat.elements[i]);}
  function place(kind:LeafKind,node:T.Vector3,yaw:number,lean:number,roll:number,w:number,h:number,c:T.Color,ao:number,age=0,crown?:typeof broad,curl=1){
    q.setFromEuler(e.set(lean,yaw,roll,'YXZ'));
    mat.compose(node,q,scale.set(w,h,isGroundCover(kind)?w:h*curl));
    quantize();
    let faults=checks.inspect(kind,mat,node);
    let plate:ReturnType<typeof checks.blade>|undefined;
    if(!faults&&crown){
      plate=checks.blade(kind,mat);
      if(crown.some(other=>overlap(plate!,other)))faults|=8;
    }
    const immediate=!!crown||isGroundCover(kind);
    if(!faults&&immediate&&contacts.blocked(kind,plant,mat,plate))faults|=16;
    if(faults){audit.rejected++;return false;}
    if(crown&&plate)crown.push(plate);
    const b=raws[kind],index=b.bases.length;
    b.m.push(...mat.elements);b.c.push(c.r*ao,c.g*ao,c.b*ao);b.ages.push(age);b.bases.push(node);b.owners.push(plant);
    if(immediate)contacts.add(kind,plant,index,b.m,mat,plate);
    return true;
  }
  const shade=(low:number,high:number,t:number)=>new T.Color(low).lerp(new T.Color(high),t);
  const stemGreen=new T.Color(0x557241),rhizome=new T.Color(0x4c5537);
  const clusters=[
    [-37,-12,12,32],[-36,-6,11,34],[-29,-14,11,32],[-24,-17,9,27],[-19,-15,10,25],
    [-11,-17,8,18],[-4,-17,6,14],[6,-17.5,7,14],[15,-18.6,5,20],[23.5,-19.2,4,24],
    [31.5,-19.4,4,27],[41,-9,8,32],[40.6,-3.5,6,28]
  ];
  sectionLap('start');
  for(const [cx,cz,count,height] of clusters){
    volumes.push([cx,cz,3.8,3.35,height+7]);
    const planted:T.Vector3[]=[];
    for(let s=0;s<count;s++){
      const a=r()*TAU,rr=.24+Math.sqrt(r())*2.75,x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr*.83;
      if(Math.abs(x)>43.7||Math.abs(z)>20.7)continue;
      const y=floorY(x,z),hardTop=checks.support(x,z,y+9,9);
      if(hardTop!==undefined&&hardTop>y+.23)continue;
      const root=vec(x,y-.26,z);
      if(planted.some(other=>other.distanceToSquared(root)<.24**2))continue;
      planted.push(root);
      plant++;
      const h=Math.min(41.66-y,Math.min(height,(41.32-y)/1.10)*mix(.75,1.25,r()));
      const feather=cx>8?r()<.76:r()<.24,phase=r()*TAU;
      const fall=mix(1.52,4.8,r()),leanX=Math.cos(a)*fall+(r()-.5)*1.5,leanZ=Math.sin(a)*fall+(r()-.5)*1.5;
      const family=feather?'feather':'stem',gene=mix(.74,1.22,r()),ageShade=mix(.87,1.14,r());
      const silhouette=random(plant*317+712);
      function shoot(base:T.Vector3,length:number,bendX:number,bendZ:number,parent:T.Vector3|null){
        const rooted=parent?base.distanceToSquared(parent)<.04:base.y<floorY(base.x,base.z)-.04;
        if(!rooted){audit.unrootedStems++;return;}
        const nodes:T.Vector3[]=[];
        let prev=base,up=0,angle=phase+r()*TAU;
        while(up<=length){
          const t=up/length,young=T.MathUtils.smoothstep(t,.63,1);
          const loc=vec(base.x+bendX*t*t+Math.sin(phase+t*4.7)*t*.84,base.y+up,base.z+bendZ*t*t+.64*t*Math.sin(phase+3.4*t));
          if(nodes.length)thinStem(stalks,prev,loc,(parent?.033:.057)*(1.-t*.61),stemGreen);
          prev=loc;nodes.push(loc);
          const whorl=feather?4+Math.floor(silhouette()*9):3+Math.floor(r()*2);
          const spiral=feather?.24+silhouette()*.72:0,spread=feather?.18+silhouette()*.88:0;
          angle+=mix(1.26,3.71,r())+spiral*.7;
          for(let k=0;k<whorl;k++){
            if(t<.41&&r()<(1-t)*.29)continue;
            const bearing=angle+TAU*(k+(r()-.5)*.61+spread*Math.sin(k*4.62+spiral*9))/whorl;
            const len=(feather?1.75:1.53)*gene*mix(.72,1.30,r())*(1-.37*young)*(parent?.83:1)*(feather?mix(.65,1.41,silhouette()):1);
            const c=shade(feather?0x305f28:0x2f5c26,feather?0x96cc52:0x84c645,Math.min(1,.12+.83*t+.13*r()));
            c.offsetHSL((r()-.5)*.032,(r()-.5)*.105,(r()-.5)*.034);
            const wear=t<.57&&r()<.46?mix(.52,1,r()):0;
            for(let trial=0;trial<4;trial++){
              const l=len*(1-trial*.13),incline=(feather?1.22:1.04)-.31*t+(r()-.5)*(feather?1.00:.58)-trial*.09;
              const twist=feather?(silhouette()-.5)*1.07:0,curl=feather?mix(.46,1.70,silhouette()):1;
              if(place(family,loc,bearing+trial*.47,incline,(r()-.5)*.49+twist,l*(feather?.78:.19),l,c,ageShade*(.46+.54*t+.105*r()),wear,undefined,curl))break;
            }
          }
          up+=(feather?1.29:.96)*mix(.52,1.53,r())*(1.-.30*young);
        }
        if(!parent&&nodes.length>11&&r()<.61){
          const node=nodes[Math.floor((nodes.length-1)*mix(.37,.66,r()))],bearing=phase+mix(-1.9,1.9,r());
          shoot(node,Math.min(10.4,(base.y+length-node.y)*.76),Math.cos(bearing)*2.55,Math.sin(bearing)*2.55,node);
        }
      }
      shoot(root,h,leanX,leanZ,null);
    }
  }

  sectionLap('clusters');
  function rosette(kind:'sword'|'crypt'|'fern',x:number,y:number,z:number,height:number,count:number){
    plant++;
    const crown=vec(x,y,z),arr:typeof broad=[],ph=r()*TAU;
    crowns.push({kind,first:raws[kind].bases.length,leaves:arr});
    for(let i=0;i<count;i++){
      const radial=(i+.5)/count,azimuth=ph+i*2.39996;
      const width=kind==='sword'?mix(.15,.23,r()):mix(.13,.25,r());
      const length=kind==='sword'?clamp(height*mix(.68,1.16,r())*(.75+.26*radial),12,30):height*mix(.68,1.16,r());
      const bronze=kind==='crypt'&&x>2&&x<24;
      const young=1-radial;
      const c=kind==='sword'?shade(0x3a6428,0xb8cd63,young*.64+.26*r()):kind==='fern'?shade(0x254a22,0x668c3a,young*.61+.2*r()):
        shade(bronze?0x4b4029:0x2d4b27,bronze?0x91814c:0x688343,young*.68+.21*r());
      const wear=radial>.48&&r()<.59?mix(.50,1,r()):0;
      for(let trial=0;trial<16;trial++){
        const angle=azimuth+(r()-.5)*.46+trial*.60;
        const lean=.13+radial*(kind==='sword'?.87:1.12)+(r()-.5)*.19;
        const l=length*(1-.022*trial);
        if(place(kind,crown,angle,lean,(r()-.5)*.36,l*width,l,c,.77+.27*r(),wear,arr))break;
      }
    }
  }
  const swords=[[-40,-12,28],[-33,-17,30],[-26,-14,26],[-19,-18,23],[-10,-18,16],[8,-18.4,17],[21,-19.6,22],[41,-15,26],[40.4,-12,24]];
  for(const [x,z,h] of swords){
    rosette('sword',x,floorY(x,z)-.03,z,h,13);volumes.push([x,z,4,4,h+6]);
  }
  const crypts:T.Vector3[]=[];
  for(let i=0;i<75&&crypts.length<28;i++){
    const x=(r()>.5?1:-1)*mix(14.5,41,r()),z=mix(-7.6,13.1,r()),y=floorY(x,z),p=vec(x,y,z);
    if(inHill(x,z,3)||crypts.some(other=>other.distanceToSquared(p)<3.8**2)||checks.support(x,z,y+13,12.72)!==undefined)continue;
    crypts.push(p);rosette('crypt',x,y-.04,z,mix(6.0,10.5,r()),9+Math.floor(r()*5));
  }
  const fernSites=[[-25,0,11],[-27,2,9],[-16,3,8],[18,-3,12],[22,-4,10],[29,-7,10],[-34,4,8],
    [-22.6,1.2,6],[-26.8,-1.6,5.5],[-31,6.4,5],[17.6,-2.2,6],[22,-1,5.5],[13.6,-1.6,5],[25.6,0,5],[30.6,-4.6,6],[19.6,-6,5.5]];
  for(const [x,z,h] of fernSites){
    const y=checks.support(x,z,38,32,true);if(y===undefined)continue;
    const crown=vec(x,y+.11,z);
    for(const sign of [-1,1]){
      const xx=x+sign*1.1,yy=checks.support(xx,z,y+2.5,5,true);
      if(yy!==undefined)thinStem(stalks,crown,vec(xx,yy+.05,z),.16,rhizome);
    }
    rosette('fern',x,crown.y,z,h,10);
  }
  const turn=new T.Quaternion(),at=vec(),stretch=vec(),vertical=vec(0,1,0);
  sectionLap('rosettes');
  for(const kind of ['stem','feather'] as const){
    const initial=raws[kind],next=emptyBatch();raws[kind]=next;
    for(let i=0;i<initial.bases.length;i++){
      const owner=initial.owners[i],node=initial.bases[i];
      let accepted=false;
      for(let trial=0;trial<4;trial++){
        mat.fromArray(initial.m,i*16);
        if(trial){
          mat.decompose(at,q,stretch);
          turn.setFromAxisAngle(vertical,(trial===2?-1:1)*(.46+.24*trial));
          q.premultiply(turn);stretch.multiplyScalar(1-.16*trial);
          mat.compose(at,q,stretch);quantize();
          if(checks.inspect(kind,mat,node))continue;
        }
        if(contacts.blocked(kind,owner,mat))continue;
        const index=next.bases.length;
        next.m.push(...mat.elements);next.c.push(initial.c[i*3],initial.c[i*3+1],initial.c[i*3+2]);
        next.ages.push(initial.ages[i]);next.bases.push(node);next.owners.push(owner);
        contacts.add(kind,owner,index,next.m,mat);accepted=true;break;
      }
      if(!accepted)audit.rejected++;
    }
  }
  // Moss cushions: a dark, rounded core sunk into the wood, covered in fine fronds that follow its dome.
  // The rim follows the wood as it falls away, so no edge floats.
  const cores=new MeshData(),cu=vec(),cv=vec(),probe=vec(),inward=vec(),dA=vec(),dB=vec(),spot=vec(),bent=vec();
  function cushion(kind:'moss'|'airmoss',at:T.Vector3,normal:T.Vector3,radius:number,height:number,low:number,high:number,density:number,dry:number){
    const n=normal.clone().normalize();
    cu.set(1,0,0);if(Math.abs(n.x)>.85)cu.set(0,0,1);cu.addScaledVector(n,-cu.dot(n)).normalize();cv.crossVectors(n,cu);
    const lon=14,lat=5,drops:number[]=[];inward.copy(n).negate();
    let ru=radius*mix(.85,1.15,r()),rv=radius*mix(.8,1.1,r());
    for(let attempt=0;attempt<3;attempt++){
      drops.length=0;let misses=0;
      for(let i=0;i<lon;i++){
        const a=i/lon*TAU;probe.copy(at).addScaledVector(cu,Math.cos(a)*ru).addScaledVector(cv,Math.sin(a)*rv).addScaledVector(n,1.2);
        const hit=checks.cast(probe,inward,4.6);
        if(!hit){misses++;drops.push(2.2);}else drops.push(clamp(hit.distance-1.2,0,3.2));
      }
      if(misses<=1)break;ru*=.7;rv*=.7;if(attempt===2)return;
    }
    plant++;
    const seed=r()*90,ink=random(Math.floor(seed*1000)+7);
    const point=(a:number,ph:number,out:T.Vector3)=>{
      const sn=Math.sin(ph*Math.PI/2),cs=Math.cos(ph*Math.PI/2);
      const i=(a/TAU*lon%lon+lon)%lon,i0=Math.floor(i),drop=mix(drops[i0],drops[(i0+1)%lon],i-i0);
      const bump=1+.20*(noise(Math.cos(a)*1.6+seed,Math.sin(a)*1.6+ph*1.4)-.5)+.09*(noise(Math.cos(a)*4.2+seed,Math.sin(a)*4.2+ph*3.3)-.5);
      return out.copy(at).addScaledVector(cu,Math.cos(a)*ru*sn*bump).addScaledVector(cv,Math.sin(a)*rv*sn*bump).addScaledVector(n,height*cs*bump-.32-drop*sn*sn*1.05);
    };
    const surfaceNormal=(a:number,ph:number,out:T.Vector3)=>{
      point(a+.05,ph,dA);point(a-.05,ph,probe);dA.sub(probe);
      point(a,Math.min(1,ph+.04),dB);point(a,Math.max(0,ph-.04),probe);dB.sub(probe);
      out.crossVectors(dB,dA).normalize();if(out.dot(n)<0)out.negate();if(ph<.05)out.copy(n);return out;
    };
    const first=cores.p.length/3,coreTone=mix(.75,1.2,ink());
    for(let j=0;j<=lat;j++)for(let i=0;i<=lon;i++){
      const a=i/lon*TAU,ph=j/lat,p=point(a,ph,vec()),nn=surfaceNormal(a,ph,vec());
      const id=cores.vertex(p,nn,i/lon,ph,(kind==='airmoss'?new T.Color(.060,.105,.022):new T.Color(.034,.060,.015)).multiplyScalar(coreTone*(.65+.35*(1-ph))));
      if(i&&j)cores.quad(id-lon-2,id-lon-1,id,id-1);
    }
    const count=Math.ceil(density*Math.PI*ru*rv*(1+.6*height/Math.max(ru,rv)));
    for(let k=0;k<count;k++){
      const a=r()*TAU,ph=Math.acos(mix(.13,1,r()))/(Math.PI/2);
      point(a,ph,spot);surfaceNormal(a,ph,bent);if(bent.y<-.25)continue;
      const node=spot.clone().addScaledVector(bent,.03);
      const lean=Math.acos(clamp(bent.y,-1,1))+(r()-.5)*.55,yaw=Math.atan2(bent.x,bent.z)+(r()-.5)*.8;
      const h=mix(.5,.98,r())*(kind==='moss'?1.12:1.3)*(.85+.25*(1-ph)),w=h*mix(.55,.82,r());
      const tone=clamp(.18+.48*(1-ph)+.34*(noise(node.x*.7+seed,node.z*.7+node.y*.3)-.5)+.22*r(),0,1);
      const col=r()<dry?shade(0x5a4824,0x93783c,r()):shade(low,high,tone);
      place(kind,node,yaw,lean,(r()-.5)*.5,w,h,col,.48+.40*(1-ph*ph)+.14*r());
    }
  }
  const downward=vec(0,-1,0);
  function woodBelow(x:number,y:number,z:number,reach:number){return checks.cast(vec(x,y,z),downward,reach);}
  // Under water: cushions on the upper faces of every root, between 40 and 60 % of them.
  function onWood(a:Anchor){
    const n=vec(...a.n!),hit=checks.cast(vec(...a.p).addScaledVector(n,2.2),n.clone().negate(),4.6);
    if(!hit?.face)return undefined;
    const face=hit.face.normal.clone().normalize();if(face.dot(n)<0)face.negate();
    return {point:hit.point,normal:face.add(n).normalize()};
  }
  for(const a of hard.anchors){
    if(a.tag!=='wood'||!a.n)continue;
    const site=onWood(a);if(!site||site.point.y>41.4)continue;
    const radius=clamp(a.r*mix(.42,.72,r()),1.0,2.6);
    cushion('moss',site.point,site.normal,radius,radius*mix(.42,.64,r()),0x2f5418,0x86b043,3.6,0);
  }
  sectionLap('wood moss');
  const moss:Anchor[]=hard.anchors.filter(a=>a.tag==='rock');
  for(let i=0;i<175;i++){
    const x=mix(-42,42,r()),z=mix(-9,13,r()),gap=Math.exp(-((x+2)**2/68+(z-9)**2/18));
    if(r()<gap*.9 || noise(x*.09+45,z*.15)<.29 || inHill(x,z,2))continue;
    moss.push({p:[x,floorY(x,z)+.15,z],r:mix(1.5,4.4,r()),tag:'moss'});
  }
  for(const a of moss){
    plant++;
    const [x,y,z]=a.p,rad=Math.min(4.7,a.r),n=Math.ceil(16+rad*rad*(a.tag==='moss'?7.3:19));
    const seam=r()*TAU;
    for(let j=0;j<n;j++){
      const angle=r()*TAU,rr=Math.sqrt(r()),rough=.75+.38*noise(x+Math.cos(angle)*3,z+Math.sin(angle)*3);
      let dx=Math.cos(angle)*rr*rad*rough,dz=Math.sin(angle)*rr*rad*.85*rough;
      if(a.tag==='rock'){const across=dz*.24+Math.sin(dx*1.6)*.19;dz=dx*Math.sin(seam)+across*Math.cos(seam);dx=dx*Math.cos(seam)-across*Math.sin(seam);}
      const under=a.tag==='moss'?floorY(x+dx,z+dz):checks.support(x+dx,z+dz,y+rad*.62+.5,rad*1.7+.8);
      if(under===undefined)continue;
      const dome=Math.sqrt(1-rr*rr),py=under+.047;
      const h=mix(.60,1.72,r())*(.59+.62*dome), col=shade(0x456323,0xa7c65a,clamp(.2+dome*.36+(noise(x*.35+dx*.2,z*.28)+r())*.25,0,1));
      const node=vec(x+dx,py,z+dz),turn=angle+mix(-1,1,r()),lean=.10+rr*.78+r()*.38,roll=r()*.56-.28,w=h*mix(.51,.79,r());
      for(let trial=0;trial<2;trial++){
        if(place('moss',node,turn+trial*1.98,lean/(1+trial),roll,w,h,col,.41+.47*dome+.23*r()))break;
      }
    }
  }
  sectionLap('moss');
  // The moss hill: a dense, soft cushion of bright fronds over its dome.
  plant++;
  const hillHeight=(x:number,z:number)=>floorY(x,z)+hillRise(x,z)-.35;
  for(let i=0;i<6800;i++){
    const a=r()*TAU,rho=Math.sqrt(r())*.995,x=hill.x+Math.cos(a)*rho*hill.rx,z=hill.z+Math.sin(a)*rho*hill.rz;
    if(Math.abs(x)>43.5||Math.abs(z)>20.6)continue;
    const y=hillHeight(x,z);if(y<floorY(x,z)+.05)continue;
    bent.set(hillHeight(x-.1,z)-hillHeight(x+.1,z),.2,hillHeight(x,z-.1)-hillHeight(x,z+.1)).normalize();
    const h=mix(.9,1.6,r()),tone=clamp(.30+.40*(1-rho)+.45*(noise(x*.45+7,z*.45)-.5)+.2*r(),0,1);
    place('moss',vec(x,y+.03,z),Math.atan2(bent.x,bent.z)+(r()-.5)*1.4,Math.acos(bent.y)+(r()-.5)*.6,(r()-.5)*.5,h*mix(.56,.8,r()),h,
      shade(0x467f22,0xa6d652,tone),.52+.42*(1-rho*rho)+.12*r());
  }
  sectionLap('hill');
  // Above the water. Grass and small ferns first, so the moss gives way around them.
  function tuft(kind:'grass'|'airfern',base:T.Vector3,normal:T.Vector3,count:number,height:number){
    plant++;const arr:typeof broad=[];crowns.push({kind,first:raws[kind].bases.length,leaves:arr});
    const facing=Math.atan2(normal.x,normal.z),open=Math.acos(clamp(normal.y,-1,1));
    for(let i=0;i<count;i++){
      const radial=(i+.5)/count,l=height*mix(.55,1.12,r());
      const c=kind==='grass'?shade(0x4f8a2a,0xa9d462,.25+r()*.7):shade(0x356628,0x86b84a,.3+r()*.6);
      for(let trial=0;trial<14;trial++){
        const spread=(r()-.5)*(1.1+trial*.25),azimuth=facing+spread;
        const lean=Math.min(1.35,(kind==='grass'?.12+radial*.45:.4+radial*.6)+open*.55+(r()-.5)*.2);
        const w=kind==='grass'?l*mix(.28,.42,r()):l*mix(.17,.24,r());
        if(place(kind,base,azimuth,lean,(r()-.5)*.3,w,l,c,.82+.2*r(),0,arr))break;
      }
    }
  }
  for(const [x,z,kind,count,height] of [[24.6,-12.6,'grass',16,6.5],[30.4,-15,'grass',12,5.5],[13.6,-10.8,'grass',12,5],[-2,-9.6,'grass',10,4.2],
    [-16,-9.2,'grass',9,3.8],[6.4,-10.4,'airfern',6,4.4],[33.6,-16,'airfern',6,4],[-9.6,-9.4,'airfern',5,3.6],[19,-9.6,'airfern',5,3.8],[36.6,-17.2,'grass',9,4.6]] as const){
    const hit=woodBelow(x,92,z,48);if(!hit?.face||hit.point.y<46)continue;
    const n=hit.face.normal.clone().normalize();if(n.y<.45)continue;
    tuft(kind,hit.point.clone().addScaledVector(n,.08),n.lerp(vec(0,1,0),.5).normalize(),count,height);
  }
  sectionLap('air tufts');
  // Emersed cushions: plump and fine, varied greens with a few dry brown bits, on 50–70 % of the upper faces.
  for(const a of hard.anchors){
    if(a.tag!=='air'||!a.n||r()<.12)continue;
    const site=onWood(a);if(!site||site.point.y<45.6)continue;
    const radius=clamp(a.r*mix(.62,.98,r()),1.2,3.4);
    cushion('airmoss',site.point,site.normal,radius,radius*mix(.5,.74,r()),0x467a22,0xa8d258,8.5,.05);
  }
  sectionLap('airmoss');
  // A few strands of moss hanging under the arm.
  const strandColor=new T.Color(0x3d4a22);
  for(const [x,length] of [[-24,5.5],[-18.6,7.2],[-12.4,4.6],[-6.6,6.4],[-.4,5],[7.4,3.8]]){
    const z=-9.6+(r()-.5)*1.6,hit=checks.cast(vec(x,47,z),vec(0,1,0),18);
    if(!hit||hit.point.y<53)continue;
    plant++;
    const top=hit.point.clone().add(vec(0,.05,0)),seed=r()*9,steps=Math.ceil(length/.42);let prev=top;
    for(let k=1;k<=steps;k++){
      const t=k/steps,p=top.clone().add(vec(Math.sin(t*2.2+seed)*.7*t,-length*t,Math.cos(t*1.7+seed)*.5*t));
      thinStem(stalks,prev,p,.05*(1-.45*t),strandColor);prev=p;
      for(let f=0;f<5;f++){
        const h=mix(.55,.95,r())*(1-.3*t);
        place('airmoss',p,r()*TAU,Math.PI-.35-r()*.75,(r()-.5)*.5,h*mix(.6,.85,r()),h,shade(0x3b6a1e,0x8fbf4a,.3+.6*r()),.55+.3*r());
      }
    }
  }
  sectionLap('strands');
  // The bonsai's leaves: 6–12 mm, in loose alternate pairs along the fine twigs of each pad. Darker in a pad's core,
  // lighter and fresher on its outer faces.
  const tilt=new T.Quaternion(),outward=vec();
  for(const [sx,sy,sz,size,tx,ty,tz,outer] of hard.twigs){
    plant++;
    const at=vec(sx,sy,sz),along=vec(tx,ty,tz).normalize(),arr:typeof broad=[];
    crowns.push({kind:'leaf',first:raws.leaf.bases.length,leaves:arr});
    for(const side of [-1,1,0]){
      if(r()<(side?.06:.3))continue;
      const l=mix(.62,1.18,r())*size,c=shade(0x1f4a14,0x6fae3c,clamp(.08+.80*outer+.22*(r()-.5),0,1));
      for(let trial=0;trial<4;trial++){
        outward.set(-along.z,0,along.x).multiplyScalar(side).add(vec(0,.55+r()*.5,0)).addScaledVector(along,side?.5:1.2).normalize();
        tilt.setFromAxisAngle(along,(r()-.5)*(.6+trial*.5));outward.applyQuaternion(tilt);
        const yaw=Math.atan2(outward.x,outward.z),lean=Math.acos(clamp(outward.y,-1,1));
        if(place('leaf',at.clone().addScaledVector(outward,.05),yaw,lean,(r()-.5)*.7,l*.6,l,c,.38+.66*outer+.1*r(),0,arr))break;
      }
    }
  }
  sectionLap('tree');
  // Each runner carries opposite pairs of coin-shaped leaves on short petioles.
  plant++;
  for(let i=0;i<10550;i++){
    const x=mix(-44,44,r()),z=mix(-6,21.7,r()),patch=noise(x*.16+27,z*.18)+noise(x*.38,z*.34)*.23;
    if(patch<.39+(Math.max(0,z)/22)*.17 || r()<.06 || r()<sandPath(x,z)*4 || inHill(x,z,.4))continue;
    const h=mix(.70,1.33,r()),c=shade(0x6a963a,0xa3cc5e,clamp(patch*.50+r()*.53,0,1));
    const gap=Math.max(Math.exp(-((x+21.8)**2/8+(z-17.1)**2/3.8)),Math.exp(-((x-8.1)**2/9+(z-14.5)**2/5.0)),Math.exp(-((x-32.1)**2/4+(z-19.2)**2/3.0)));
    place('carpet',vec(x,floorY(x,z)+.055,z),r()*TAU,(r()-.5)*.22,(r()-.5)*.18,h,h,c,.65+.33*r(),gap>.52?-gap:r()<.14?mix(.48,.86,r()):0);
  }
  const gm:number[]=[],gc:number[]=[];
  for(let i=0;i<10900;i++){
    let x=mix(-44.32,44.32,r()),z=mix(-21.8,21.8,r()),y=floorY(x,z);
    if(i<3100){z=21.90+(r()-.42)*.10;y=r()*floorY(x,z);}else if(i<4400){x=(i%2?1:-1)*44.42;y=r()*floorY(x,z);}
    else if(i<5400){z=-21.90+(r()-.52)*.10;y=r()*floorY(x,z);}
    const top=floorY(x,z),sandy=sandPath(x,z)>.45&&(i>=5400||y>top-1.1);
    const len=sandy?mix(.05,.09,r()):mix(.105,.197,r());q.setFromEuler(e.set(r()*2,r()*4,r()*2));mat.compose(vec(x,y,z),q,vec(len,len*mix(.64,.99,r()),len*mix(.71,1.01,r())));
    gm.push(...mat.elements);const c=sandy?shade(0x9c8a6c,0xd8c9a8,r()):r()<.1?shade(0x3a2c21,0x5c4a3a,r()):shade(0x1d1610,0x3b2e22,r());gc.push(c.r,c.g,c.b);
  }
  sectionLap('carpet');
  // A few small pebbles along the sand path, and larger ones pressed against the front glass.
  for(let i=0,placed=0;i<400&&placed<46;i++){
    const z=mix(-6,21.2,r()),x=mix(-9,4,r()),w=sandPath(x,z);
    if(w<.08||w>.85&&r()<.7)continue;
    const size=mix(.16,.46,r()**1.6),y=floorY(x,z)+size*.25;placed++;
    q.setFromEuler(e.set((r()-.5)*.4,r()*TAU,(r()-.5)*.4));mat.compose(vec(x,y,z),q,vec(size*mix(1,1.5,r()),size*mix(.55,.8,r()),size));
    gm.push(...mat.elements);const c=shade(0x5b5046,0xa59680,r());gc.push(c.r,c.g,c.b);
  }
  for(let i=0;i<34;i++){
    const x=mix(-43.6,43.6,r()),size=mix(.32,.75,r()),y=mix(size*.6,floorY(x,21.9)-size*.8,r());
    q.setFromEuler(e.set(r(),r()*TAU,r()));mat.compose(vec(x,y,21.9-size*.82),q,vec(size*mix(1,1.4,r()),size*mix(.7,.95,r()),size));
    gm.push(...mat.elements);const c=shade(0x3c342c,0x8a7d6c,r());gc.push(c.r,c.g,c.b);
  }
  sectionLap('pebbles');const placed=performance.now();
  const batches={} as Record<LeafKind,Batch>,offenders=new Map<LeafKind,Set<number>>();
  function flag(kind:LeafKind,index:number){if(!offenders.has(kind))offenders.set(kind,new Set());offenders.get(kind)!.add(index);}
  for(const kind of leafKinds){
    const b=raws[kind],batch=packBatch(b.m,b.c);batches[kind]=batch;batch.age=new Float32Array(b.ages);
    if(!fullAudit)continue;
    const count=kind==='moss'||kind==='airmoss'?3:kind==='carpet'?6:1;
    for(let i=0;i<b.bases.length;i++){
      mat.fromArray(batch.matrices,i*16);const faults=checks.inspect(kind,mat,b.bases[i],false);
      if(faults&1)audit.hardscapeIntersections+=count;
      if(faults&2)audit.paneCrossings+=count;
      if(faults&4)audit.detachedLeaves+=count;
      if(faults)flag(kind,i);audit.leaves+=count;
    }
  }
  if(fullAudit){
  for(const {kind,first,leaves} of crowns){
    const crossed=new Set<number>();audit.rosetteLeaves+=leaves.length;
    for(let i=0;i<leaves.length;i++)for(let j=0;j<i;j++)if(overlap(leaves[i],leaves[j])){crossed.add(i);crossed.add(j);}
    for(const i of crossed)flag(kind,first+i);
    audit.rosetteOverlap+=crossed.size;
  }
  audit.rosetteOverlapPct=audit.rosetteLeaves?100*audit.rosetteOverlap/audit.rosetteLeaves:0;
  const crossings=contacts.audit(flag);
  audit.crossPlantLeaves=crossings.leaves;audit.crossPlantOverlap=crossings.count;audit.crossPlantPairs=crossings.pairs;
  audit.crossPlantOverlapPct=crossings.leaves?100*crossings.count/crossings.leaves:0;
  }
  audit.complete=fullAudit;
  for(const [kind,indices] of offenders)audit.offenders[kind]=[...indices];
  audit.timing={place:Math.round(placed-started),audit:Math.round(performance.now()-placed),...sections};
  return {batches,stalks:stalks.pack(),cores:cores.pack(),grains:packBatch(gm,gc),volumes,audit};
}
