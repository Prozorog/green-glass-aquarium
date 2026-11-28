import * as T from 'three';
import {Anchor,Batch,Hardscape,LeafKind,MeshData,PlantAudit,PlantSet,TAU,clamp,floorY,mix,noise,packBatch,random,thinStem,vec,sandPath} from './shared';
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
    [-11,-17,8,18],[-4,-17,6,14],[6,-17.5,7,14],[16,-16,9,23],[23,-17,11,28],
    [32,-15,11,34],[38,-10,14,34],[38,-5,10,31]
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
            const c=shade(feather?0x35642a:0x35642b,feather?0xb6da68:0x9cda53,Math.min(1,.12+.83*t+.13*r()));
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
  const swords=[[-40,-12,28],[-33,-17,30],[-26,-14,26],[-19,-18,23],[-10,-18,16],[9,-17,17],[22,-18,24],[33,-17,29],[40,-12,28]];
  for(const [x,z,h] of swords){
    rosette('sword',x,floorY(x,z)-.03,z,h,13);volumes.push([x,z,4,4,h+6]);
  }
  const crypts:T.Vector3[]=[];
  for(let i=0;i<75&&crypts.length<28;i++){
    const x=(r()>.5?1:-1)*mix(14.5,41,r()),z=mix(-7.6,13.1,r()),y=floorY(x,z),p=vec(x,y,z);
    if(crypts.some(other=>other.distanceToSquared(p)<3.8**2)||checks.support(x,z,y+13,12.72)!==undefined)continue;
    crypts.push(p);rosette('crypt',x,y-.04,z,mix(6.0,10.5,r()),9+Math.floor(r()*5));
  }
  const fernSites=[[-25,0,11],[-27,2,9],[-16,3,8],[18,-3,12],[22,-4,10],[29,-7,10],[-34,4,8]];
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
  const moss:Anchor[]=[...hard.anchors];
  for(let i=0;i<175;i++){
    const x=mix(-42,42,r()),z=mix(-9,13,r()),gap=Math.exp(-((x+2)**2/68+(z-9)**2/18));
    if(r()<gap*.9 || noise(x*.09+45,z*.15)<.29)continue;
    moss.push({p:[x,floorY(x,z)+.15,z],r:mix(1.5,4.4,r()),tag:'moss'});
  }
  sectionLap('stem+feather');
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
      const node=vec(x+dx,py,z+dz),turn=angle+mix(-1,1,r()),lean=.10+rr*(a.tag==='wood'?1.15:.78)+r()*.38,roll=r()*.56-.28,w=h*mix(.51,.79,r());
      for(let trial=0;trial<2;trial++){
        if(place('moss',node,turn+trial*1.98,lean/(1+trial),roll,w,h,col,.41+.47*dome+.23*r()))break;
      }
    }
  }
  sectionLap('moss');
  // Above the water: grass tufts and small ferns near the waterline, emersed moss cushions on the top faces
  // and the tree's open crown of small leaves along its fine twigs.
  const front=vec(0,0,-1),onRoot=(x:number,y:number,z:number)=>checks.cast(vec(x,y,z+9),front,14);
  function tuft(kind:'grass'|'airfern',base:T.Vector3,normal:T.Vector3,count:number,height:number){
    plant++;const arr:typeof broad=[];crowns.push({kind,first:raws[kind].bases.length,leaves:arr});
    const facing=Math.atan2(normal.x,normal.z),open=Math.acos(clamp(normal.y,-1,1));
    for(let i=0;i<count;i++){
      const radial=(i+.5)/count,l=height*mix(.55,1.12,r());
      const c=kind==='grass'?shade(0x5f8f33,0xd3e88e,.25+r()*.7):shade(0x3f6e2c,0x9cc457,.3+r()*.6);
      for(let trial=0;trial<14;trial++){
        const spread=(r()-.5)*(1.1+trial*.25),azimuth=facing+spread;
        const lean=Math.min(1.35,(kind==='grass'?.12+radial*.45:.4+radial*.6)+open*.55+(r()-.5)*.2);
        const w=kind==='grass'?l*mix(.28,.42,r()):l*mix(.17,.24,r());
        if(place(kind,base,azimuth,lean,(r()-.5)*.3,w,l,c,.82+.2*r(),0,arr))break;
      }
    }
  }
  for(const [x,y,kind,count,height] of [[29.4,47.6,'grass',16,7.5],[32.4,52.4,'grass',12,6],[27.6,45.4,'grass',10,5],[33.8,49.6,'airfern',7,5],[28.6,56.2,'airfern',6,4.4],[31.4,45.2,'airfern',5,3.8]] as const){
    const hit=onRoot(x,y,-13);if(!hit?.face)continue;
    const n=hit.face.normal.clone().normalize();
    tuft(kind,hit.point.clone().addScaledVector(n,.12),n,count,height);
  }
  for(const [x,z,count,height] of [[24.4,-13.2,18,6.5],[-14,-9.9,14,5.2],[6,-11,12,4.6],[-4,-10.6,10,4],[15,-12.4,12,5.4],[-20,-9.7,9,3.8]] as const){
    const y=checks.support(x,z,80,25,true);if(y===undefined)continue;
    tuft('grass',vec(x,y+.05,z),vec(0,1,0),count,height);
  }
  sectionLap('air tufts');
  for(const a of hard.anchors){
    if(a.tag!=='air')continue;
    plant++;
    const [x,y,z]=a.p,rad=Math.min(4.8,a.r*1.2),n=Math.ceil(22+rad*rad*16);
    for(let j=0;j<n;j++){
      const angle=r()*TAU,rr=Math.sqrt(r()),rough=.8+.3*noise(x+Math.cos(angle)*3,z+Math.sin(angle)*3);
      const dx=Math.cos(angle)*rr*rad*rough,dz=Math.sin(angle)*rr*rad*.82*rough;
      const under=checks.support(x+dx,z+dz,y+rad*.7+1,rad*1.9+1.5,true);
      if(under===undefined||under<43.7)continue;
      const dome=Math.sqrt(1-rr*rr),h=mix(.55,1.3,r())*(.62+.5*dome);
      const col=shade(0x4a7a1e,0xbad85c,clamp(.22+dome*.4+(noise(x*.4+dx*.3,z*.3)+r())*.22,0,1));
      const node=vec(x+dx,under+.03,z+dz),turn=angle+mix(-1,1,r()),roll=r()*.5-.25,w=h*mix(.55,.8,r());
      for(let trial=0;trial<3;trial++)if(place('airmoss',node,turn+trial*1.98,(.05+rr*.62+r()*.22)/(1+trial),roll,w,h,col,.62+.36*dome+.12*r()))break;
    }
  }
  sectionLap('airmoss');
  // Leaves sit in loose alternate pairs along each twig, tilted up and out toward the light.
  const tilt=new T.Quaternion(),outward=vec();
  for(const [sx,sy,sz,size,tx,ty,tz] of hard.twigs){
    plant++;
    const at=vec(sx,sy,sz),along=vec(tx,ty,tz).normalize(),arr:typeof broad=[];
    crowns.push({kind:'leaf',first:raws.leaf.bases.length,leaves:arr});
    for(const side of [-1,1,0]){
      if(r()<(side?.12:.55))continue;
      const l=mix(1.45,2.15,r())*size,c=shade(0x6c9e33,0xcfe887,clamp(.3+r()*.6,0,1));
      for(let trial=0;trial<4;trial++){
        outward.set(-along.z,0,along.x).multiplyScalar(side).add(vec(0,.55+r()*.5,0)).addScaledVector(along,side?.5:1.2).normalize();
        tilt.setFromAxisAngle(along,(r()-.5)*(.6+trial*.5));outward.applyQuaternion(tilt);
        const yaw=Math.atan2(outward.x,outward.z),lean=Math.acos(clamp(outward.y,-1,1));
        if(place('leaf',at.clone().addScaledVector(outward,.08),yaw,lean,(r()-.5)*.7,l*.62,l,c,.82+.22*r(),0,arr))break;
      }
    }
  }
  sectionLap('tree');
  // Each runner carries opposite pairs of coin-shaped leaves on short petioles.
  plant++;
  for(let i=0;i<10550;i++){
    const x=mix(-44,44,r()),z=mix(-6,21.7,r()),patch=noise(x*.16+27,z*.18)+noise(x*.38,z*.34)*.23;
    if(patch<.39+(Math.max(0,z)/22)*.17 || r()<.06 || r()<sandPath(x,z)*4)continue;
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
  return {batches,stalks:stalks.pack(),grains:packBatch(gm,gc),volumes,audit};
}
