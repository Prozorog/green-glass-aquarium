import * as T from 'three';
import {AquariumLife,Creature} from './life';
import {species} from './animals/catalog';
import {clamp,floorY,mix,vec} from './shared';
import {bay,roomBounds,roomEye,roomFurniture,roomFov,roomLook} from './apartment-plan';
export type View='Tank'|'Room'|'Follow'|'Swim in';
const tour=new T.CatmullRomCurve3([vec(-4,22,15),vec(-15,18,12),vec(-12,10.9,15),vec(0,10.6,15),vec(12,14.5,14),vec(17,22,8),vec(7,27,3),vec(-5,24,4)],true,'centripetal');
const sweepInside=[
  [vec(-33,19,11),vec(-39,23,-5)], [vec(-17,16.2,11),vec(-26,15,1)],
  [vec(3,10.3,14),vec(-12,7.4,9)], [vec(20,17,13),vec(21,16,2)],
  [vec(32,24,7),vec(31,28,-11)], [vec(0,25,-12),vec(-28,18,-14)],
  [vec(9,33,8),vec(14,37,-12)], [vec(33,16,-6),vec(44.3,12,-18)]
];
const v=vec(),to=vec(),focus=vec(),test=vec(),target=vec(),side=vec(),front=vec(),move=vec(),delta=vec();
const candidate=vec(),chosen=vec(),head=vec();
const sides=[1,-1],fishLift=[.15,.45],shrimpLift=[.18,.52,.86];
const minPitch=T.MathUtils.degToRad(-6),maxPitch=T.MathUtils.degToRad(80),baseFov=10.4;
const halfLens=Math.tan(T.MathUtils.degToRad(baseFov*.5));
const fittedBox=new T.Box3(vec(-46.5,-71,-24),vec(46.5,52.4,24));
const ray=new T.Ray();
function direction(yaw:number,pitch:number,out:T.Vector3){
  const horizontal=Math.cos(pitch);return out.set(Math.sin(yaw)*horizontal,Math.sin(pitch),Math.cos(yaw)*horizontal);
}
function orbitLimit(pivot:T.Vector3,dir:T.Vector3,wanted:number){
  ray.set(pivot,dir);const near=ray.intersectBox(fittedBox,test)?.distanceTo(pivot)??0;
  let far=ray.intersectBox(roomBounds,test)?.distanceTo(pivot)??wanted;
  for(const box of roomFurniture)if(ray.intersectBox(box,test))far=Math.min(far,test.distanceTo(pivot));
  return clamp(wanted,near+1,far-5);
}
export class Cameras{
  mode:View='Tank';follow:Creature|null=null;glide=false;glideTime=0;speed=5.2;keys=new Set<string>();touchMove=0;
  yaw=-.045;pitch=.030;zoom=1;lookYaw=0;lookPitch=-.04;idle=0;focusDistance=25;ripple=0;
  private orbitYaw=this.yaw;private orbitPitch=this.pitch;private orbitZoom=this.zoom;
  private panTo=vec();private panAt=vec();private orbitDistance=265;
  private look=vec(0,22,0);private entering=0;private enteredFrom=vec();private entryAim=vec();private still:string|null=null;
  private entryYaw=0;private entryPitch=0;private entryDistance=0;private entrySide=false;
  private roomYaw=0;private roomPitch=0;private shownRoomYaw=0;private shownRoomPitch=0;
  reducedMotion=false;
  constructor(readonly camera:T.PerspectiveCamera,readonly life:AquariumLife,readonly capture:boolean){
    this.tank(true);
  }
  get inside(){return (this.mode==='Swim in'||this.mode==='Follow')&&!this.entering&&this.still!=='carpet-close';}
  tank(snap=false){
    this.mode='Tank';this.follow=null;this.glide=false;this.entering=0;this.still=null;this.idle=0;
    if(snap)this.update(0,true);
  }
  room(snap=false){
    this.mode='Room';this.follow=null;this.glide=false;this.entering=0;this.still=null;this.idle=0;
    this.roomYaw=this.shownRoomYaw=0;this.roomPitch=this.shownRoomPitch=0;
    if(snap)this.update(0,true);
  }
  followFish(a:Creature,snap=false){
    const fromTank=this.mode==='Tank'||this.mode==='Room';
    this.still=null;this.mode='Follow';this.follow=a;this.glide=false;this.idle=0;
    if(fromTank&&!snap)this.beginEntry();else this.entering=0;
    if(snap)this.update(0,true);
  }
  next(n:number){if(this.follow){const a=this.follow,g=this.life.groups[a.kind];this.followFish(g[(a.index+n+g.length)%g.length]);}}
  swim(snap=false){
    const fromTank=this.mode==='Tank'||this.mode==='Room';this.mode='Swim in';this.follow=null;this.still=null;this.glide=false;this.lookYaw=0;this.lookPitch=-.095;this.idle=0;
    if(fromTank&&!snap)this.beginEntry();else if(snap){this.entering=0;this.camera.position.set(0,21.5,17.0);this.update(0,true);}
  }
  private beginEntry(){
    this.entering=1;this.enteredFrom.copy(this.camera.position);this.ripple=0;
    this.entryAim.set(clamp(this.camera.position.x*.10,-9,9),22,17.2);
    this.entryYaw=Math.atan2(this.enteredFrom.x,this.enteredFrom.z);
    this.entryPitch=Math.atan2(this.enteredFrom.y-22,Math.hypot(this.enteredFrom.x,this.enteredFrom.z));
    this.entryDistance=this.enteredFrom.distanceTo(target.set(0,22,0));
    this.entrySide=Math.abs(this.entryYaw)>.29||Math.abs(this.entryPitch)>.20;
    if(this.entrySide)this.entryAim.x=0;
  }
  setGlide(on:boolean){if(this.mode!=='Swim in')this.swim();this.still=null;this.glide=on;if(on)this.glideTime=0;}
  drag(dx:number,dy:number){
    this.idle=0;this.still=null;
    if(this.mode==='Tank'){this.yaw-=dx*.005;this.pitch=clamp(this.pitch+dy*.0032,minPitch,maxPitch);}
    if(this.mode==='Room'){this.roomYaw=clamp(this.roomYaw-dx*.0024,-.44,.48);this.roomPitch=clamp(this.roomPitch-dy*.0024,-.25,.31);}
    if(this.mode==='Swim in'){this.glide=false;this.lookYaw-=dx*.004;this.lookPitch=clamp(this.lookPitch-dy*.004,-1.20,1.12);}
  }
  pan(dx:number,dy:number,height:number){
    if(this.mode!=='Tank')return;
    this.idle=0;const scale=2*this.orbitDistance*Math.tan(T.MathUtils.degToRad(this.camera.fov*.5))/height;
    this.panTo.x=clamp(this.panTo.x-dx*scale*Math.cos(this.orbitYaw),-13,13);
    this.panTo.z=clamp(this.panTo.z+dx*scale*Math.sin(this.orbitYaw),-8,8);
    this.panTo.y=clamp(this.panTo.y+dy*scale,-10,10);
  }
  orbit(yaw:number,pitch:number,zoom=1){
    this.yaw=T.MathUtils.degToRad(yaw);this.pitch=clamp(T.MathUtils.degToRad(pitch),minPitch,maxPitch);
    this.zoom=clamp(zoom,.006,1.95);this.panTo.set(0,0,0);this.tank(true);
  }
  wheel(d:number){
    this.idle=0;this.still=null;
    if(this.mode==='Tank')this.zoom=clamp(this.zoom*Math.exp(d*.00088),.006,1.95);
    if(this.mode==='Swim in')this.speed=clamp(this.speed*Math.exp(-d*.0013),1.2,14);
  }
  private safeMove(end:T.Vector3,snap=false){
    const c=this.camera.position,field=this.life.field;
    field.safe(end,2.22);
    if(snap||Math.abs(c.z)>22||c.y>43){c.copy(end);return;}
    const len=c.distanceTo(end),steps=Math.ceil(len/.65);
    if(!steps)return;
    delta.copy(end).sub(c).multiplyScalar(1/steps);
    for(let i=0;i<steps;i++){test.copy(c).add(delta);field.safe(test,2.18);if(field.at(test.x,test.y,test.z)>=2.00)c.copy(test);}
  }
  private followTarget(a:Creature){
    const len=species[a.kind].length,dist=clamp(len/(2*Math.tan(T.MathUtils.degToRad(this.camera.fov/2))*this.camera.aspect*.32),len*1.42,len*3.8);
    target.copy(a.p).addScaledVector(a.dir,len*.035);
    side.set(-a.dir.z,0,a.dir.x).normalize();if(side.z<0)side.negate();
    if(Math.abs(a.dir.x)<.06)side.set(1,0,0);
    let best=-1e6;head.copy(a.p).addScaledVector(a.dir,len*.38);
    for(const sign of sides)for(const lift of (a.kind===5?shrimpLift:fishLift)){
      const p=candidate.copy(a.p).addScaledVector(side,dist*sign).addScaledVector(a.dir,dist*(lift>.50?.24:-.21));p.y+=dist*lift;
      this.life.field.safe(p,2.25);
      let clear=9;
      for(let i=2;i<=7;i++){v.lerpVectors(a.p,p,i/7);clear=Math.min(clear,this.life.field.at(v.x,v.y,v.z));}
      const blocked=(!this.life.scape.visibleFrom(p,head)?13:0)+(!this.life.scape.visibleFrom(p,a.p)?9:0);
      const score=Math.min(clear,2.4)*2+(sign===1?2.15:0)-(lift-.15)*1.2-Math.abs(p.distanceTo(a.p)-dist)*.19-p.distanceTo(this.camera.position)*.04-blocked;
      if(score>best){best=score;chosen.copy(p);}
    }
    this.focusDistance=this.camera.position.distanceTo(target);return chosen;
  }
  update(dt:number,snap=false){
    const c=this.camera;this.idle+=dt;this.ripple=Math.max(0,this.ripple-dt*1.7);
    if(this.entering){
      const prev=this.entering;this.entering=Math.max(0,this.entering-dt/(this.entrySide?1.75:.98));
      const t=1-this.entering,sm=t*t*(3-2*t);
      if(!this.entrySide)c.position.lerpVectors(this.enteredFrom,this.entryAim,sm);
      else if(t<.72){
        const f=t/.72,damp=f*f*(3-2*f);target.set(0,22,0);
        direction(this.entryYaw*(1-damp),this.entryPitch*(1-damp),front);
        c.position.copy(target).addScaledVector(front,orbitLimit(target,front,mix(this.entryDistance,29,damp)));
      }else c.position.lerpVectors(to.set(0,22,29),this.entryAim,(t-.72)/.28);
      const edge=this.entrySide?.13:.19;if(prev>edge&&this.entering<=edge)this.ripple=1;
      this.look.lerp(target.set(this.entryAim.x,21,-4),1-Math.exp(-dt*7));c.lookAt(this.look);return;
    }
    if(this.still==='algae-close-glass'){
      c.fov=44;c.updateProjectionMatrix();c.position.set(58.6,14.0,-41.7);this.look.set(43.2,12.0,-20.3);c.lookAt(this.look);return;
    }
    if(this.mode==='Room'){
      let fov=roomFov;
      const window=this.still==='window-rain-close'||this.still==='window-night-close';
      if(this.still==='room-day'){
        direction(.29,T.MathUtils.degToRad(25),front);
        this.look.set(-4,28,96);c.position.copy(this.look).addScaledVector(front,397);fov=67;
      }else if(window){
        c.position.set(-165,46,38);
        this.look.set(-178,42,bay.back);fov=46;
      }else if(this.still==='tank-glow-night'){
        c.position.set(2,33,349);this.look.set(-39,10,7);fov=38;
      }else{
        this.shownRoomYaw=mix(this.shownRoomYaw,this.roomYaw,snap?1:1-Math.exp(-dt*6));
        this.shownRoomPitch=mix(this.shownRoomPitch,this.roomPitch,snap?1:1-Math.exp(-dt*6));
        c.position.copy(roomEye);
        const azimuth=Math.atan2(roomEye.x-roomLook.x,roomEye.z-roomLook.z);
        const incline=Math.atan2(roomEye.y-roomLook.y,roomEye.z-roomLook.z);
        direction(azimuth+this.shownRoomYaw,incline-this.shownRoomPitch,front);
        this.look.copy(c.position).addScaledVector(front,-360);
        if(c.aspect<1.5)fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(roomFov*.5))*Math.min(1.9,1.48/c.aspect)));
      }
      if(c.fov!==fov){c.fov=fov;c.updateProjectionMatrix();}
      c.lookAt(this.look);this.focusDistance=c.position.distanceTo(this.look);return;
    }
    if(this.mode==='Tank'){
      const f=snap?1:1-Math.exp(-dt*8);
      if(this.idle>20&&!this.capture&&!this.reducedMotion)this.yaw+=dt*.095*Math.min(1,(this.idle-20)*.3);
      this.orbitYaw=mix(this.orbitYaw,this.yaw,f);this.orbitPitch=mix(this.orbitPitch,this.pitch,f);this.orbitZoom=mix(this.orbitZoom,this.zoom,f);
      this.panAt.lerp(this.panTo,f);
      const halfH=Math.max(45/((this.capture?.93:.822)*c.aspect),this.capture?24.8:29.0);
      const wanted=22.5+halfH/halfLens*this.orbitZoom;
      target.set(0,this.capture?23.5:24.5,0).add(this.panAt);
      direction(this.orbitYaw,this.orbitPitch,front);
      const distance=orbitLimit(target,front,wanted);
      const roomView=mix(1,2.8,T.MathUtils.smoothstep(this.orbitZoom,1.30,1.95))+1.65*T.MathUtils.smoothstep(this.orbitZoom,1.77,1.95);
      const fov=T.MathUtils.radToDeg(2*Math.atan(halfLens*Math.max(1,wanted/distance)*roomView));
      if(Math.abs(c.fov-fov)>.0001){c.fov=fov;c.updateProjectionMatrix();}
      c.position.copy(target).addScaledVector(front,distance);this.look.copy(target);c.lookAt(target);
      this.orbitDistance=this.focusDistance=distance;return;
    }
    let cfov=this.mode==='Follow'?38:61;
    if(this.still==='carpet-close')cfov=33;
    if(this.still==='school-inside')cfov=56;
    if(this.still==='surface-under')cfov=77;
    if(this.still==='rays-motes')cfov=65;
    if(this.still?.startsWith('sweep-inside-'))cfov=58;
    if(this.still==='algae-close-wood')cfov=52;
    if(this.still==='pearling-close')cfov=58;
    if(this.still==='fish-sleep')cfov=52;
    if(Math.abs(c.fov-cfov)>.02){c.fov=snap?cfov:T.MathUtils.damp(c.fov,cfov,8,dt);c.updateProjectionMatrix();}
    if(this.still==='carpet-close'){
      const bottom=this.life.groups[4].filter(a=>a.p.y<floorY(a.p.x,a.p.z)+3);
      const nearest=bottom.sort((a,b)=>Math.abs(a.p.x+6)-Math.abs(b.p.x+6));
      const a=nearest[0]??this.life.groups[4][2],b=nearest[1]??a;
      target.lerpVectors(a.p,b.p,.42);target.z-=.5;
      c.position.set(target.x+2.8,target.y+7.0,36.0);this.look.copy(target);c.lookAt(target);
      this.focusDistance=c.position.distanceTo(target);return;
    }
    if(this.mode==='Follow'&&this.follow){
      const pos=this.followTarget(this.follow);
      if(!snap)pos.lerpVectors(c.position,pos,1-Math.exp(-dt*5.4));
      this.safeMove(pos,snap);this.look.lerp(target,snap?1:1-Math.exp(-dt*7.5));c.lookAt(this.look);this.focusDistance=c.position.distanceTo(this.look);return;
    }
    if(this.still){
      if(this.still==='school-inside'){this.life.school(0,this.life.time,target);to.copy(target).add(vec(-10.4,.8,10.4));}
      else if(this.still==='surface-under'){to.set(-6.2,31.4,12.6);target.set(.2,41.4,-1.4);}
      else if(this.still==='rays-motes'){to.set(1.8,16.0,13.3);target.set(-21.,17.6,-.3);}
      else if(this.still==='pearling-close'){to.set(-1.5,14.8,17);target.set(-13.1,14.1,1.8);}
      else if(this.still==='fish-sleep'){
        const a=this.life.groups[0][3];target.copy(a.p);to.copy(a.p).add(vec(4.3,1.6,7.9));
      }
      else if(this.still==='algae-close-wood'){
        const x=29.7,z=-8.9,y=this.life.scape.surface(x,z,41)?.point.y??33;
        to.set(x-4.8,y+4.1,z+8.2);target.set(x+.45,y+.95,z);
      }else if(this.still.startsWith('sweep-inside-')){
        const [eye,aim]=sweepInside[Number(this.still.slice(-2))-1]??sweepInside[0];to.copy(eye);target.copy(aim);
      }
      else{target.set(-17.4,13.7,3.2);to.set(-14,15.8,12.5);}
      this.safeMove(to,true);this.look.copy(target);c.lookAt(this.look);this.focusDistance=c.position.distanceTo(target);return;
    }
    if(this.glide){
      this.glideTime+=dt;const u=(this.glideTime/74)%1;
      tour.getPointAt(u,to);if(!snap)to.lerpVectors(c.position,to,1-Math.exp(-dt*1.8));
      this.safeMove(to,snap);tour.getPointAt((u+.10)%1,target);
      focus.set(Math.sin(u*Math.PI*2-.8)*15,15+7*Math.sin(u*Math.PI*2+1.7),.8);
      if(u>.56&&u<.87){this.life.school(0,this.life.time,v);focus.lerp(v,Math.sin((u-.56)/.31*Math.PI)*.75);}
      target.lerp(focus,.61);this.look.lerp(target,snap?1:1-Math.exp(-dt*1.75));c.lookAt(this.look);this.focusDistance=c.position.distanceTo(target);
      c.getWorldDirection(front);this.lookYaw=Math.atan2(-front.x,-front.z);this.lookPitch=Math.asin(front.y);return;
    }
    front.set(-Math.sin(this.lookYaw)*Math.cos(this.lookPitch),Math.sin(this.lookPitch),-Math.cos(this.lookYaw)*Math.cos(this.lookPitch));
    side.set(Math.cos(this.lookYaw),0,-Math.sin(this.lookYaw));move.set(0,0,0);
    const down=(...keys:string[])=>keys.some(key=>this.keys.has(key))?1:0;
    move.addScaledVector(front,down('w','arrowup')-down('s','arrowdown')+this.touchMove);move.addScaledVector(side,down('d','arrowright')-down('a','arrowleft'));move.y+=down('e')-down('q');
    if(move.lengthSq())this.safeMove(to.copy(c.position).addScaledVector(move.normalize(),this.speed*dt),false);
    this.look.copy(c.position).addScaledVector(front,12);c.lookAt(this.look);this.focusDistance=12;
  }
  photo(name:string){
    this.still=null;this.entering=0;
    if(name==='room-orbit'){
      this.orbit(45,25,1.95);
    }else if(name.startsWith('room-')||name.startsWith('window-')||name==='tank-glow-night'){
      this.room();this.still=name;this.update(0,true);
    }else if(['front-wide','front-golden','three-quarter','side-glass','feed-frenzy','night','algae-front'].includes(name)){
      this.yaw=name==='side-glass'?-.873:name==='three-quarter'?-.483:0;this.pitch=name==='side-glass'?.14:name==='three-quarter'?.105:.013;this.zoom=name==='three-quarter'?1.015:1;
      this.panTo.set(0,0,0);this.tank(true);
    }else if(name==='orbit-back'||name==='orbit-side'||name==='orbit-top'){
      const back=name==='orbit-back';this.orbit(back?180:name==='orbit-side'?90:22,name==='orbit-top'?70:15,back?1.65:1);
      if(back){this.panTo.y=-27;this.update(0,true);}
    }else if(name==='algae-close-glass'){
      this.tank(true);this.still=name;this.update(0,true);
    }else if(name==='follow-rasbora'||name==='moss-shrimp')this.followFish(this.life.groups[name==='moss-shrimp'?5:1][0],true);
    else if(name==='glide'){this.swim(true);this.setGlide(true);this.update(0,true);}
    else{this.swim(true);this.still=name;this.update(0,true);}
    this.camera.updateMatrixWorld();
  }
  tankBox(w:number,h:number){
    this.camera.updateMatrixWorld();const points=(y:number,frontOnly=false)=>{
      const p:T.Vector2[]=[];for(const x of [-44.4,44.4])for(const z of frontOnly?[21.87]:[-21.87,21.87]){
        const ndc=vec(x,y<0?floorY(x,z):y,z).project(this.camera);p.push(new T.Vector2((ndc.x+1)*.5*w,(1-ndc.y)*.5*h));}return p;
    };
    const top=points(42.77),bottom=points(-1,true);
    return [Math.round(Math.min(...top.map(p=>p.x))),Math.round(Math.min(...top.map(p=>p.y))),Math.round(Math.max(...top.map(p=>p.x))),Math.round(Math.max(...bottom.map(p=>p.y)))];
  }
}
