import * as T from 'three';
import {Anchor,Batch,Hardscape,LeafKind,MeshData,PlantSet,TAU,clamp,floorY,mix,noise,packBatch,random,thinStem,vec} from './shared';
import {plantedSupport} from './support';

export const leafKinds:LeafKind[]=['stem','feather','sword','crypt','fern','moss','carpet'];
export function leafPaint(kind:LeafKind){
  const w=128,h=256,canvas=new OffscreenCanvas(w*2,h*2),ctx=canvas.getContext('2d')!;ctx.scale(2,2);
  // A bitmap's first scanline is v=0. Paint from the petiole to the tip.
  ctx.translate(0,h);ctx.scale(1,-1);
  const g=ctx.createLinearGradient(30,h,90,0);g.addColorStop(0,'#808980');g.addColorStop(.36,'#c7c9bd');g.addColorStop(.8,'#e6e9d7');g.addColorStop(1,'#f3f2dd');
  ctx.fillStyle=g;
  if(kind==='feather'){
    ctx.strokeStyle='#adba91';ctx.lineWidth=2.3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(64,254);ctx.quadraticCurveTo(62,93,66,4);ctx.stroke();
    for(let j=0;j<15;j++)for(const side of [-1,1]){
      const t=j/15,y=240-t*220+(side+1)*2,reach=(13+40*Math.sin((t*.91+.07)*Math.PI))*(1.-.49*t);
      ctx.strokeStyle=j>10?'#e8eed2':'#c3d8ad';ctx.lineWidth=5.1-1.6*t;ctx.beginPath();ctx.moveTo(64,y);
      ctx.quadraticCurveTo(64+side*reach*.54,y-4,64+side*reach,y-14-reach*.42);ctx.stroke();
    }
  }else if(kind==='moss'){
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
  const r=random(99117),stalks=new MeshData(),mat=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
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
      const feather=(cx>12?s%5!==1:s%5===1),phase=r()*TAU,leanX=(r()-.49)*6.8,leanZ=(r()-.45)*4.6;
      const family=feather?'feather':'stem',gene=.86+r()*.29,ageShade=.86+r()*.29;
      function shoot(base:T.Vector3,length:number,bendX:number,bendZ:number,juvenile:boolean){
        let prev=base,up=0,level=0;
        while(up<=length){
          const t=up/length,loc=vec(base.x+bendX*t*t+Math.sin(phase+t*4.7)*t*.68,base.y+up,base.z+bendZ*t*t);
          if(level)thinStem(stalks,prev,loc,(juvenile?.037:.056)*(1.-t*.62),stemGreen);prev=loc;
          const whorl=feather?8+Math.floor(r()*5):3+Math.floor(r()*2);
          for(let k=0;k<whorl;k++){
            if(t<.43&&r()<(1-t)*.25)continue;
            const angle=phase+level*2.399+TAU*(k+.22*r())/whorl;
            const len=(feather?1.63:1.37)*gene*(.88+r()*.26)*(1.-.39*smoothCrown(t))*(juvenile?.81:1.);
            const c=shade(feather?0x34612a:0x376533,feather?0xb3db67:0x9cdb54,Math.min(1.,.10+.82*t+.12*r()));
            c.offsetHSL((r()-.5)*.029,(r()-.5)*.13,(r()-.5)*.026);
            place(family,loc,angle,(feather?1.20:1.02)-.48*t+(r()-.5)*.26,(r()-.5)*.36,len*(feather?.73:.185),len,c,ageShade*(.42+.54*t+.095*r()));
          }
          up+=(feather?1.02:.81)*(.83+r()*.28)*(1.-.25*smoothCrown(t));level++;
        }
      }
      function smoothCrown(t:number){return Math.max(0,(t-.61)/.39);}
      shoot(vec(x,y,z),h,leanX,leanZ,false);
      if(s%3!==0){const split=.42+.24*r();shoot(vec(x+leanX*split*split,y+h*split,z+leanZ*split*split),Math.min(10.,h*(1-split)*.89),Math.cos(phase)*2.4,Math.sin(phase)*2.4,true);}
    }
  }
  function rosette(kind:'sword'|'crypt'|'fern',x:number,y:number,z:number,height:number,count:number){
    const ph=r()*TAU;
    for(let i=0;i<count;i++){
      const radial=(i+.5)/count,angle=ph+i*2.39996+(r()-.5)*.51;
      const wide=kind==='sword'?mix(.15,.22,r()):kind==='fern'?mix(.12,.21,r()):mix(.13,.22,r());
      const lng=kind==='sword'?clamp(height*mix(.69,1.15,r()),12,30):height*mix(.68,1.14,r())*(1-.15*radial);
      const c=kind==='sword'?shade(0x365f29,0xacca58,r()*.93):kind==='fern'?shade(0x244524,0x567c32,r()):shade(smallBronze(x)?0x423d26:0x254126,smallBronze(x)?0x7d7942:0x536d37,r());
      place(kind,vec(x+Math.sin(angle)*radial*.55,y,z+Math.cos(angle)*radial*.55),angle,.07+radial*(kind==='sword'?.78:1.18)+(r()-.5)*.19,(r()-.5)*.24,lng*wide,lng,c,.68+.31*r());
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
    const [x,y,z]=a.p,rad=Math.min(4.7,a.r),n=Math.ceil(16+rad*rad*(a.tag==='moss'?7.3:19));
    const seam=r()*TAU;
    for(let j=0;j<n;j++){
      const angle=r()*TAU,rr=Math.sqrt(r()),rough=.75+.38*noise(x+Math.cos(angle)*3,z+Math.sin(angle)*3);
      let dx=Math.cos(angle)*rr*rad*rough,dz=Math.sin(angle)*rr*rad*.85*rough;
      if(a.tag==='rock'){const across=dz*.24+Math.sin(dx*1.6)*.19;dz=dx*Math.sin(seam)+across*Math.cos(seam);dx=dx*Math.cos(seam)-across*Math.sin(seam);}
      const under=a.tag==='moss'?floorY(x+dx,z+dz):support(x+dx,z+dz,y+rad*.62+.5,rad*1.7+.8);
      if(under===undefined)continue;
      const dome=Math.sqrt(1-rr*rr),py=under-.015;
      const h=mix(.60,1.72,r())*(.59+.62*dome), col=shade(0x456323,0xa7c65a,clamp(.2+dome*.36+(noise(x*.35+dx*.2,z*.28)+r())*.25,0,1));
      place('moss',vec(x+dx,py,z+dz),angle+mix(-1,1,r()),.10+rr*(a.tag==='wood'?1.32:.81)+r()*.40,r()*.6-.3,h*mix(.51,.79,r()),h,col,.41+.47*dome+.23*r());
    }
  }
  // Each runner carries opposite pairs of coin-shaped leaves on short petioles.
  for(let i=0;i<10550;i++){
    const x=mix(-44,44,r()),z=mix(-6,21.7,r()),patch=noise(x*.16+27,z*.18)+noise(x*.38,z*.34)*.23;
    if(patch<.39+(Math.max(0,z)/22)*.17 || r()<.06)continue;
    const h=mix(.70,1.33,r()),c=shade(0x6a963a,0xa3cc5e,clamp(patch*.50+r()*.53,0,1));
    place('carpet',vec(x,floorY(x,z)+.07,z),r()*TAU,(r()-.5)*.22,(r()-.5)*.18,h,h,c,.65+.33*r());
  }
  const gm:number[]=[],gc:number[]=[];
  for(let i=0;i<10900;i++){
    let x=mix(-44.32,44.32,r()),z=mix(-21.8,21.8,r()),y=floorY(x,z);
    if(i<3600){z=21.91+(r()-.42)*.13;y=r()*floorY(x,z);}else if(i<4900){x=(i%2?1:-1)*44.42;y=r()*floorY(x,z);}
    const len=mix(.105,.197,r());q.setFromEuler(e.set(r()*2,r()*4,r()*2));mat.compose(vec(x,y,z),q,vec(len,len*mix(.64,.99,r()),len*mix(.71,1.01,r())));
    gm.push(...mat.elements);const c=shade(0x1c1b19,0x37332d,r());gc.push(c.r,c.g,c.b);
  }
  const batches={} as Record<LeafKind,Batch>;for(const k of leafKinds)batches[k]=packBatch(raws[k].m,raws[k].c);
  return {batches,stalks:stalks.pack(),grains:packBatch(gm,gc),volumes};
}
