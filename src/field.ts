import {Capsule,GRID,Hardscape,clamp,floorY,mix} from './shared';
import * as T from 'three';
function tubeDistance(x:number,y:number,z:number,c:Capsule){
  const ax=x-c.a[0],ay=y-c.a[1],az=z-c.a[2],dx=c.b[0]-c.a[0],dy=c.b[1]-c.a[1],dz=c.b[2]-c.a[2];
  const t=clamp((ax*dx+ay*dy+az*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
  return Math.hypot(ax-t*dx,ay-t*dy,az-t*dz)-mix(c.r,c.end,t);
}
export function bakeField(h:Hardscape){
  const {x:nx,y:ny,z:nz,step}=GRID,arr=new Float32Array(nx*ny*nz);
  for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
    const x=i*step-45,z=k*step-22.5,floor=floorY(x,z);
    const caps=h.caps.filter(c=>x>Math.min(c.a[0],c.b[0])-c.r-9&&x<Math.max(c.a[0],c.b[0])+c.r+9&&z>Math.min(c.a[2],c.b[2])-c.r-9&&z<Math.max(c.a[2],c.b[2])+c.r+9);
    const stones=h.stones.filter(s=>Math.hypot(x-s.center[0],z-s.center[2])<s.radius+9);
    for(let j=0;j<ny;j++){
      const y=j*step;let d=Math.min(44.4-Math.abs(x),21.9-Math.abs(z),42.95-y,y-floor,9);
      for(const c of caps) {if(y>Math.min(c.a[1],c.b[1])-c.r-d&&y<Math.max(c.a[1],c.b[1])+c.r+d)d=Math.min(d,tubeDistance(x,y,z,c));}
      for(const s of stones){
        let dist=-100;for(const p of s.planes)dist=Math.max(dist,p[0]*x+p[1]*y+p[2]*z+p[3]);d=Math.min(d,dist);
      }
      arr[(k*ny+j)*nx+i]=d;
    }
  }
  return arr;
}
export class DistanceField{
  constructor(readonly values:Float32Array){}
  at(x:number,y:number,z:number){
    const {x:nx,y:ny,z:nz,step}=GRID;
    const a=clamp((x+45)/step,0,nx-1.001),b=clamp(y/step,0,ny-1.001),c=clamp((z+22.5)/step,0,nz-1.001);
    const ix=Math.floor(a),iy=Math.floor(b),iz=Math.floor(c),qx=a-ix,qy=b-iy,qz=c-iz;
    const o=(iz*ny+iy)*nx+ix,v=this.values,s=nx*ny;
    return mix(mix(mix(v[o],v[o+1],qx),mix(v[o+nx],v[o+nx+1],qx),qy),mix(mix(v[o+s],v[o+s+1],qx),mix(v[o+s+nx],v[o+s+nx+1],qx),qy),qz);
  }
  grad(p:T.Vector3,out:T.Vector3){
    const e=.38,x=p.x,y=p.y,z=p.z;
    return out.set(this.at(x+e,y,z)-this.at(x-e,y,z),this.at(x,y+e,z)-this.at(x,y-e,z),this.at(x,y,z+e)-this.at(x,y,z-e)).normalize();
  }
  safe(p:T.Vector3,margin:number){
    p.x=clamp(p.x,-44.4+margin,44.4-margin);p.z=clamp(p.z,-21.9+margin,21.9-margin);p.y=clamp(p.y,floorY(p.x,p.z)+margin,42.95-margin);
    for(let j=0;j<7;j++){const d=this.at(p.x,p.y,p.z);if(d>=margin)break;this.grad(p,gradient);if(gradient.lengthSq()<.01)gradient.set(0,1,0);p.addScaledVector(gradient,margin-d+.045);}
    return p;
  }
}
const gradient=new T.Vector3();
