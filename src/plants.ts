import * as T from 'three';
import {Anchor,Batch,Hardscape,LeafKind,MeshData,PlantSet,TAU,clamp,floorY,mix,noise,packBatch,random,thinStem,vec} from './shared';
import {plantedSupport} from './support';

export const leafKinds:LeafKind[]=['stem','sword','crypt','fern','moss','carpet'];
export function leafPaint(kind:LeafKind){
  const w=128,h=256,canvas=new OffscreenCanvas(w*2,h*2),ctx=canvas.getContext('2d')!;ctx.scale(2,2);
  // A bitmap's first scanline is v=0. Paint from the petiole to the tip.
  ctx.translate(0,h);ctx.scale(1,-1);
  const g=ctx.createLinearGradient(30,h,90,0);g.addColorStop(0,'#808980');g.addColorStop(.36,'#c7c9bd');g.addColorStop(.8,'#e6e9d7');g.addColorStop(1,'#f3f2dd');
  ctx.fillStyle=g;
  if(kind==='moss'){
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
    const width=(t:number)=>{
      if(kind==='carpet')return Math.pow(Math.max(0,Math.sin(Math.PI*t)),.58)*57*(1.17-.31*t);
      if(kind==='crypt')return Math.pow(Math.max(0,Math.sin(Math.PI*t)),.75)*52*(1+.095*Math.sin(t*43));
      return Math.pow(Math.max(0,Math.sin(Math.PI*t)),kind==='fern'?.76:.80)*54*(.82+.31*t);
    };
    ctx.beginPath();
    for(const side of [-1,1])for(let k=0;k<=42;k++){
      const t=side<0?k/42:1-k/42,x=64+side*width(t)+Math.sin(t*5)*3,y=253-t*250;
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
    ctx.strokeStyle=kind==='fern'?'rgba(65,80,58,.55)':'rgba(243,240,203,.60)';ctx.lineWidth=kind==='stem'?1:1.8;
    ctx.beginPath();ctx.moveTo(64,254);ctx.bezierCurveTo(66,185,68,83,61,2);ctx.stroke();
    ctx.restore();
    const img=ctx.getImageData(0,0,canvas.width,canvas.height),pixels=img.data;
    for(let j=0;j<canvas.height;j++)for(let i=0;i<canvas.width;i++){
      const k=(j*canvas.width+i)*4;if(!pixels[k+3])continue;
      const t=j/canvas.height,u=i/canvas.width,axis=.501+.019*Math.sin(t*5);
      const d=Math.abs(u-axis),slope=j*.037+d*8.7+Math.sin(t*8)*.28;
      const lateral=Math.max(0,1-Math.abs(slope%1-.55)*14)*Math.min(1,d*12);
      const aged=noise(i*.024+5,j*.015)*.08+noise(i*.18,j*.13)*.045;
      const shine=.84+.15*t+.10*Math.exp(-d*16)+aged-lateral*.11;
      for(let channel=0;channel<3;channel++)pixels[k+channel]*=shine;
    }
    ctx.putImageData(img,0,0);
  }
  return canvas.transferToImageBitmap();
}

export function plantLayout(hard:Hardscape):PlantSet{
  const r=random(99117),stalks=new MeshData(),cushions=new MeshData(),mat=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  const raws=Object.fromEntries(leafKinds.map(k=>[k,{m:[] as number[],c:[] as number[]}])) as Record<LeafKind,{m:number[];c:number[]}>;
  const volumes:PlantSet['volumes']=[];
  const place=(kind:LeafKind,p:T.Vector3,yaw:number,lean:number,roll:number,w:number,h:number,c:T.Color,ao:number)=>{
    q.setFromEuler(e.set(lean,yaw,roll,'YXZ'));mat.compose(p,q,vec(w,h,w));
    const b=raws[kind];b.m.push(...mat.elements);b.c.push(c.r*ao,c.g*ao,c.b*ao);
  };
  const shade=(low:number,high:number,t:number)=>new T.Color(low).lerp(new T.Color(high),t);
  const stemGreen=new T.Color(0x57773a);
  // Stems form stands with different heights and leaning, rather than a row across the rear pane.
  for(const [cx,cz,n,sx,sz,baseHeight] of [[-36,-9,33,8,8,35],[-23,-16.5,18,8,3,26],[-7,-17,11,7,3,15],[34,-10,37,9,8,36],[19,-17,20,7,3,25],[5,-18.5,9,6,2,14]]){
    volumes.push([cx,cz,sx,sz,baseHeight+7]);
    for(let s=0;s<n;s++){
      const a=r()*TAU,rr=Math.sqrt(r()),x=clamp(cx+Math.cos(a)*rr*sx,-42.5,42.5),z=clamp(cz+Math.sin(a)*rr*sz,-20.2,18);
    const y=floorY(x,z)-.35,h=Math.min(41.55-y,baseHeight*(.68+.41*r())*(1-.12*rr));
      const leanX=(r()-.48)*4,leanZ=(r()-.43)*3,phase=r()*TAU,levels=Math.ceil(h/1.65);
      let prev=vec(x,y,z);
      for(let j=0;j<=levels;j++){
        const t=j/levels,loc=vec(x+leanX*t*t+Math.sin(phase+t*5)*t*.45,y+h*t,z+leanZ*t*t);
        if(j)thinStem(stalks,prev,loc,.068*(1-t*.53),stemGreen);prev=loc;
        const whorl=s%3===1?5:4;
        for(let k=0;k<whorl;k++){
          const angle=phase+j*2.45+TAU*k/whorl+r()*.38,szLeaf=(1.1+2.2*Math.sin(Math.PI*(.12+t*.82)))*mix(.82,1.22,r());
          const c=shade(s%5===0?0x447d38:0x346a2d,s%5===0?0xb0da65:0x92d756,t*.79+.17*r());
          place('stem',loc,angle,.65+.52*(1-t)+r()*.22,(r()-.5)*.21,szLeaf*mix(.15,.27,r()),szLeaf,c,.17+.71*t*t+.10*r());
        }
      }
    }
  }
  function rosette(kind:'sword'|'crypt'|'fern',x:number,y:number,z:number,height:number,count:number){
    const ph=r()*TAU;
    for(let i=0;i<count;i++){
      const radial=(i+.5)/count,angle=ph+i*2.39996+(r()-.5)*.51;
      const wide=kind==='sword'?mix(.15,.22,r()):kind==='fern'?mix(.12,.21,r()):mix(.13,.22,r());
      const lng=height*mix(.68,1.14,r())*(1-.15*radial);
      const c=kind==='sword'?shade(0x245723,0x94bb4a,r()*.93):kind==='fern'?shade(0x244524,0x567c32,r()):shade(smallBronze(x)?0x423d26:0x254126,smallBronze(x)?0x7d7942:0x536d37,r());
      place(kind,vec(x+Math.sin(angle)*radial*.55,y,z+Math.cos(angle)*radial*.55),angle,.07+radial*(kind==='sword'?.95:1.18)+(r()-.5)*.19,(r()-.5)*.24,lng*wide,lng,c,.68+.31*r());
    }
  }
  function smallBronze(x:number){return x>2&&x<24;}
  for(const [x,z,h] of [[-40,-12,29],[-33,-17,32],[-26,-14,26],[-19,-18,24],[-10,-18,16],[9,-17,17],[22,-18,26],[33,-17,31],[40,-12,29]]){
    rosette('sword',x,floorY(x,z),z,h,15);volumes.push([x,z,4,4,h+6]);
  }
  for(let i=0;i<34;i++){
    const side=r()>.5?1:-1,x=side*mix(15,41,r()),z=mix(-7,13,r());
    rosette('crypt',x,floorY(x,z)-.25,z,6+r()*6,11+Math.floor(r()*6));
  }
  for(const [x,y,z,h] of [[-25,15,0,11],[-27,14,2,9],[-17,12,3,8],[18,13,-3,12],[22,16,-4,10],[30,18,0,9],[-34,10,4,8]]){
    rosette('fern',x,y,z,h,12);
  }
  const moss:Anchor[]=[...hard.anchors],support=plantedSupport(hard);
  for(let i=0;i<175;i++){
    const x=mix(-42,42,r()),z=mix(-9,13,r()),gap=Math.exp(-((x+2)**2/68+(z-9)**2/18));
    if(r()<gap*.9 || noise(x*.09+45,z*.15)<.29)continue;
    moss.push({p:[x,floorY(x,z)+.15,z],r:mix(1.5,4.4,r()),tag:'moss'});
  }
  for(const a of moss){
    const [x,y,z]=a.p,rad=Math.min(4.7,a.r),n=Math.ceil(9+rad*rad*(a.tag==='moss'?6.5:14));
    const base=cushions.p.length/3,sectors=20,levels=6,valid:boolean[]=[];
    for(let ring=0;ring<=levels;ring++)for(let k=0;k<=sectors;k++){
      const an=k/sectors*TAU,rr=ring/levels,dome=Math.sqrt(1-rr*rr),wobble=.85+.24*noise(Math.cos(an)*2+x,Math.sin(an)*2+z);
      const px=x+Math.cos(an)*rr*rad*wobble,pz=z+Math.sin(an)*rr*rad*.77*wobble;
      const hit=a.tag==='moss'?floorY(px,pz):support(px,pz,y+rad*.7+.55,rad*1.40+.72);
      const height=(hit??y)+(a.tag==='moss'?dome*rad*.115-.24:.027+dome*rad*.09)+(noise(px*2.1,pz*2.1)-.5)*.12;
      const col=shade(0x35451c,0x719338,dome*.61+noise(px,pz)*.25);
      const id=cushions.vertex(vec(px,height,pz),vec(Math.cos(an)*rr,.5+dome,Math.sin(an)*rr).normalize(),px*.84,pz*.84,col);valid[id-base]=hit!==undefined;
      if(ring&&k){
        for(const tri of [[id-sectors-2,id-sectors-1,id-1],[id-sectors-1,id,id-1]]){
          if(!tri.every(v=>valid[v-base]))continue;
          const ys=tri.map(v=>cushions.p[v*3+1]);if(Math.max(...ys)-Math.min(...ys)<rad*.32+.14)cushions.ix.push(...tri);
        }
      }
    }
    for(let j=0;j<n;j++){
      const angle=r()*TAU,rr=Math.sqrt(r()),dx=Math.cos(angle)*rr*rad,dz=Math.sin(angle)*rr*rad*.77;
      const under=a.tag==='moss'?floorY(x+dx,z+dz):support(x+dx,z+dz,y+rad*.62+.5,rad*1.7+.8);
      if(under===undefined)continue;
      const dome=Math.sqrt(1-rr*rr),py=under+dome*rad*(a.tag==='moss'?.10:.045)-.075;
      const h=mix(.76,1.62,r())*(.78+.29*dome), col=shade(0x456323,0xa7c65a,clamp(.2+dome*.36+(noise(x*.35+dx*.2,z*.28)+r())*.25,0,1));
      place('moss',vec(x+dx,py,z+dz),angle+mix(-1,1,r()),.12+rr*.85+r()*.38,r()*.6-.3,h*mix(.40,.69,r()),h,col,.52+.4*dome+.17*r());
    }
  }
  // Each runner carries opposite pairs of coin-shaped leaves on short petioles.
  for(let i=0;i<10550;i++){
    const x=mix(-44,44,r()),z=mix(-6,21.7,r()),patch=noise(x*.16+27,z*.18)+noise(x*.38,z*.34)*.23;
    if(patch<.48+(z/22)*.07 || r()<.06)continue;
    const h=mix(.70,1.33,r()),c=shade(0x6a963a,0xa3cc5e,patch*.52+r()*.38);
    place('carpet',vec(x,floorY(x,z)+.07,z),r()*TAU,(r()-.5)*.22,(r()-.5)*.18,h,h,c,.65+.33*r());
  }
  const gm:number[]=[],gc:number[]=[];
  for(let i=0;i<5750;i++){
    let x=mix(-44.32,44.32,r()),z=mix(-21.8,21.8,r()),y=floorY(x,z);
    if(i<2400){z=21.90+(r()-.55)*.10;y=r()*floorY(x,z);}
    const len=mix(.09,.222,r());q.setFromEuler(e.set(r()*2,r()*4,r()*2));mat.compose(vec(x,y,z),q,vec(len,len*mix(.64,.99,r()),len*mix(.71,1.01,r())));
    gm.push(...mat.elements);const c=shade(0x1c1b19,0x37332d,r());gc.push(c.r,c.g,c.b);
  }
  const batches={} as Record<LeafKind,Batch>;for(const k of leafKinds)batches[k]=packBatch(raws[k].m,raws[k].c);
  return {batches,stalks:stalks.pack(),cushions:cushions.pack(),grains:packBatch(gm,gc),volumes};
}
