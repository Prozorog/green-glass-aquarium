import * as T from 'three';
import {LeafKind,MeshData,clamp,vec} from './shared';

export const isRosette=(kind:LeafKind)=>kind==='sword'||kind==='crypt'||kind==='fern'||kind==='airfern'||kind==='grass';
export const isGroundCover=(kind:LeafKind)=>kind==='moss'||kind==='carpet'||kind==='airmoss';
// Leaves that grow in air above the water: the tree, emersed moss, grass and small ferns.
export const isAir=(kind:LeafKind)=>kind==='leaf'||kind==='airmoss'||kind==='grass'||kind==='airfern';

export function leafWidth(kind:LeafKind,t:number){
  const sine=Math.max(0,Math.sin(Math.PI*t));
  if(kind==='carpet')return sine**.58*57/128*(1.17-.31*t);
  if(kind==='feather'){
    const v=clamp((t-.055)/.94,0,1);
    return Math.max(.035,(.13+.35*Math.sin((.065+v*.935)*Math.PI))*(1-.35*v)+.026);
  }
  if(kind==='moss'||kind==='airmoss')return .48*Math.min(1,t*8);
  if(kind==='grass')return Math.max(.004,sine**.35*(1-.9*t))*9/128+.004;
  if(kind==='leaf')return Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(t,.82))),.72)*56/128*(1-.1*t);
  const width=kind==='crypt'?sine**.75*52/128*(1+.095*Math.sin(t*43)):
    sine**(kind==='fern'||kind==='airfern'?.76:.80)*54/128*(.82+.31*t);
  return isRosette(kind)?width*(.16+.84*T.MathUtils.smoothstep(t,.07,.22)):width;
}
export const leafAxis=(t:number)=>.5+Math.sin(t*5)*.0234;
export const swayX=.012,swayZ=.008;
// Air leaves move less and faster: a breeze flutter rather than a current.
export const airSwayX=.006,airSwayZ=.005;
export const swayFor=(kind:LeafKind):[number,number]=>isAir(kind)?[airSwayX,airSwayZ]:[swayX,swayZ];

function profile(kind:LeafKind,u:number,t:number,out:T.Vector3){
  const edge=u*2-1,wide=leafWidth(kind,t),long=isRosette(kind);
  const x=wide*edge,y=t-(long?.22:.08)*t*t*t;
  const roll=t*(kind==='crypt'?.72:kind==='fern'||kind==='airfern'?-.43:kind==='grass'?.2:kind==='leaf'?.1:.45);
  const arch=(kind==='sword'||kind==='grass'?.35:kind==='crypt'?.40:kind==='fern'||kind==='airfern'?.28:kind==='leaf'?.12:.23)*t*t;
  const cup=x*x*.16*Math.sin(Math.PI*t),ripple=kind==='crypt'?.023*x*x*Math.sin(32*t):0;
  return out.set(x*Math.cos(roll)+.085*Math.sin(t*5)*t, y, arch+x*Math.sin(roll)*.31+cup+ripple);
}

// Used by both the renderer and the worker so placement checks see the same blade.
export function leafSurface(kind:LeafKind,far=false){
  const data=new MeshData(),p=vec(),n=vec(),ds=vec(),dt=vec(),a=vec(),b=vec();
  function append(rows:number,columns:number,position:(u:number,t:number,p:T.Vector3)=>T.Vector3,textureU:(u:number,t:number)=>number){
    const first=data.p.length/3;
    for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
      const t=i/rows,u=j/columns,inside=clamp(t,.002,.998);
      ds.copy(position(u+.001,inside,a)).sub(position(u-.001,inside,b));
      dt.copy(position(u,inside+.001,a)).sub(position(u,inside-.001,b));
      n.crossVectors(ds,dt).normalize();
      data.vertex(position(u,t,p),n,textureU(u,t),t,.74+.26*t);
      if(i&&j){const k=first+i*(columns+1)+j;data.quad(k-columns-2,k-columns-1,k,k-1);}
    }
  }
  if(!isGroundCover(kind)){
    // Far (Lite, beyond 25 cm): feather and stem leaflets keep their outline with fewer segments.
    const coarse=far&&(kind==='feather'||kind==='stem');
    append(isRosette(kind)?(kind==='grass'?10:16):kind==='feather'?(coarse?3:6):(coarse?2:4),isRosette(kind)?(kind==='grass'?1:4):coarse?1:2,(u,t,out)=>profile(kind,u,t,out),
      (u,t)=>kind==='feather'?.5+(2*u-1)*leafWidth(kind,t):leafAxis(t)+(2*u-1)*leafWidth(kind,t)*1.025);
  }else{
    function small(origin:T.Vector3,angle:number,lean:number,width:number,length:number,bow:number,rows:number){
      const q=new T.Quaternion().setFromEuler(new T.Euler(lean,angle,0,'YXZ'));
      append(far?1:rows,far?1:2,(u,t,out)=>out.set((u-.5)*width,length*t,bow*t*t*length-.14*(u-.5)**2*width*Math.sin(Math.PI*t)).applyQuaternion(q).add(origin),(u)=>u);
    }
    if(kind==='carpet'){
      for(let j=0;j<6;j++){
        const side=j%2?1:-1,i=Math.floor(j/2);
        small(vec(i*.37-.38,.06+i*.023,Math.sin(i*1.7)*.11),side*1.43+i*.52,.65+i*.14,.43,.53+i*.032,.27,2);
      }
      small(vec(-.45,.00,0),Math.PI/2,Math.PI/2,.045,1.12,-.015,1);
    }else{
      small(vec(),0,.06,.80,1,.32,3);
      small(vec(0,.12,.015),2.05,.74,.55,.71,.28,2);
      small(vec(.018,.23,-.02),-1.15,.68,.46,.60,.31,2);
    }
  }
  return data.pack();
}
