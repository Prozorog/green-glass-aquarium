import * as T from 'three';
import {AquariumLife,Creature} from './life';
import {species} from './animals/catalog';
import {clamp,floorY,vec} from './shared';
export type View='Tank'|'Follow'|'Swim in';
const tour=new T.CatmullRomCurve3([vec(-4,22,15),vec(-15,18,12),vec(-12,10.9,15),vec(0,10.6,15),vec(12,14.5,14),vec(17,22,8),vec(7,27,3),vec(-5,24,4)],true,'centripetal');
const v=vec(),to=vec(),focus=vec(),test=vec(),target=vec(),side=vec(),front=vec(),move=vec();
export class Cameras{
  mode:View='Tank';follow:Creature|null=null;glide=false;glideTime=0;speed=5.2;keys=new Set<string>();touchMove=0;
  yaw=-.045;pitch=.030;zoom=1;lookYaw=0;lookPitch=-.04;idle=0;focusDistance=25;ripple=0;
  private look=vec(0,22,0);private entering=0;private enteredFrom=vec();private entryAim=vec();private still:string|null=null;
  constructor(readonly camera:T.PerspectiveCamera,readonly life:AquariumLife,readonly capture:boolean){
    this.tank(true);
  }
  get inside(){return this.mode!=='Tank'&&!this.entering&&this.still!=='carpet-close';}
  tank(snap=false){
    this.mode='Tank';this.follow=null;this.glide=false;this.entering=0;this.still=null;this.idle=0;
    if(snap)this.update(0,true);
  }
  followFish(a:Creature,snap=false){
    const fromTank=this.mode==='Tank';
    this.still=null;this.mode='Follow';this.follow=a;this.glide=false;this.idle=0;
    if(fromTank&&!snap)this.beginEntry();else this.entering=0;
    if(snap)this.update(0,true);
  }
  next(n:number){if(this.follow){const a=this.follow,g=this.life.groups[a.kind];this.followFish(g[(a.index+n+g.length)%g.length]);}}
  swim(snap=false){
    const fromTank=this.mode==='Tank';this.mode='Swim in';this.follow=null;this.still=null;this.glide=false;this.lookYaw=0;this.lookPitch=-.095;this.idle=0;
    if(fromTank&&!snap)this.beginEntry();else if(snap){this.entering=0;this.camera.position.set(0,21.5,17.0);this.update(0,true);}
  }
  private beginEntry(){this.entering=1;this.enteredFrom.copy(this.camera.position);this.entryAim.set(clamp(this.camera.position.x*.12,-12,12),22,17.2);this.ripple=0;}
  setGlide(on:boolean){if(this.mode!=='Swim in')this.swim();this.still=null;this.glide=on;if(on)this.glideTime=0;}
  drag(dx:number,dy:number){
    this.idle=0;this.still=null;
    if(this.mode==='Tank'){this.yaw=clamp(this.yaw-dx*.005,-1.39,1.39);this.pitch=clamp(this.pitch+dy*.0032,-.035,.43);}
    if(this.mode==='Swim in'){this.glide=false;this.lookYaw-=dx*.004;this.lookPitch=clamp(this.lookPitch-dy*.004,-1.20,1.12);}
  }
  wheel(d:number){
    this.idle=0;this.still=null;
    if(this.mode==='Tank')this.zoom=clamp(this.zoom*Math.exp(d*.00088),.006,1.29);
    if(this.mode==='Swim in')this.speed=clamp(this.speed*Math.exp(-d*.0013),1.2,14);
  }
  private safeMove(end:T.Vector3,snap=false){
    const c=this.camera.position,field=this.life.field;
    field.safe(end,2.22);
    if(snap||Math.abs(c.z)>22||c.y>43){c.copy(end);return;}
    const len=c.distanceTo(end),steps=Math.ceil(len/.65);
    if(!steps)return;
    const delta=end.clone().sub(c).multiplyScalar(1/steps);
    for(let i=0;i<steps;i++){test.copy(c).add(delta);field.safe(test,2.18);if(field.at(test.x,test.y,test.z)>=2.00)c.copy(test);}
  }
  private followTarget(a:Creature){
    const len=species[a.kind].length,dist=clamp(len/(2*Math.tan(T.MathUtils.degToRad(this.camera.fov/2))*this.camera.aspect*.32),len*1.42,len*3.8);
    target.copy(a.p).addScaledVector(a.dir,len*.035);
    side.set(-a.dir.z,0,a.dir.x).normalize();if(side.z<0)side.negate();
    if(Math.abs(a.dir.x)<.06)side.set(1,0,0);
    let best=-1e6;const chosen=vec();
    for(const sign of [1,-1])for(const lift of (a.kind===5?[.18,.52,.86]:[.15,.45])){
      const p=a.p.clone().addScaledVector(side,dist*sign).addScaledVector(a.dir,dist*(lift>.50?.24:-.21));p.y+=dist*lift;
      this.life.field.safe(p,2.25);
      let clear=9;
      for(let i=2;i<=7;i++){v.lerpVectors(a.p,p,i/7);clear=Math.min(clear,this.life.field.at(v.x,v.y,v.z));}
      const head=a.p.clone().addScaledVector(a.dir,len*.38);
      const blocked=(!this.life.scape.visibleFrom(p,head)?13:0)+(!this.life.scape.visibleFrom(p,a.p)?9:0);
      const score=Math.min(clear,2.4)*2+(sign===1?2.15:0)-(lift-.15)*1.2-Math.abs(p.distanceTo(a.p)-dist)*.19-p.distanceTo(this.camera.position)*.04-blocked;
      if(score>best){best=score;chosen.copy(p);}
    }
    this.focusDistance=this.camera.position.distanceTo(target);return chosen;
  }
  update(dt:number,snap=false){
    const c=this.camera;this.idle+=dt;this.ripple=Math.max(0,this.ripple-dt*1.7);
    if(this.entering){
      const prev=this.entering;this.entering=Math.max(0,this.entering-dt/.98);
      const t=1-this.entering,sm=t*t*(3-2*t);
      c.position.lerpVectors(this.enteredFrom,this.entryAim,sm);
      if(prev>.19&&this.entering<=.19)this.ripple=1;
      this.look.lerp(vec(this.entryAim.x,21,-4),1-Math.exp(-dt*7));c.lookAt(this.look);return;
    }
    let cfov=this.mode==='Tank'?10.4:this.mode==='Follow'?38:61;
    if(this.still==='carpet-close')cfov=33;
    if(this.still==='school-inside')cfov=56;
    if(this.still==='surface-under')cfov=77;
    if(this.still==='rays-motes')cfov=65;
    if(Math.abs(c.fov-cfov)>.02){c.fov=snap?cfov:T.MathUtils.damp(c.fov,cfov,8,dt);c.updateProjectionMatrix();}
    if(this.still==='carpet-close'){
      const bottom=this.life.groups[4].filter(a=>a.p.y<floorY(a.p.x,a.p.z)+3);
      const nearest=bottom.sort((a,b)=>Math.abs(a.p.x+6)-Math.abs(b.p.x+6));
      const a=nearest[0]??this.life.groups[4][2],b=nearest[1]??a;
      target.lerpVectors(a.p,b.p,.42);target.z-=.5;
      c.position.set(target.x+2.8,target.y+7.0,36.0);this.look.copy(target);c.lookAt(target);
      this.focusDistance=c.position.distanceTo(target);return;
    }
    if(this.mode==='Tank'){
      const extra=this.idle>20&&!this.capture?Math.sin((this.idle-20)*.049)*.075:0;
      const halfH=Math.max(45/((this.capture?.93:.822)*c.aspect),this.capture?24.8:29.0);
      const phi=this.yaw+extra,edge=Math.min(45/Math.max(.0001,Math.abs(Math.sin(phi))),22.5/Math.max(.0001,Math.abs(Math.cos(phi))));
      const d=Math.max((edge+1.1)/Math.cos(this.pitch),22.5+(halfH/Math.tan(T.MathUtils.degToRad(c.fov*.5)))*this.zoom);
      const y=this.capture?23.5:24.5;
      target.set(0,y,0);to.set(Math.sin(this.yaw+extra)*Math.cos(this.pitch)*d,y+Math.sin(this.pitch)*d,Math.cos(this.yaw+extra)*Math.cos(this.pitch)*d);
      if(snap)c.position.copy(to);else c.position.lerp(to,1-Math.exp(-dt*7));
      this.focusDistance=d;this.look.lerp(target,snap?1:1-Math.exp(-dt*6));c.lookAt(this.look);return;
    }
    if(this.mode==='Follow'&&this.follow){
      const pos=this.followTarget(this.follow);
      if(!snap)pos.lerpVectors(c.position,pos,1-Math.exp(-dt*5.4));
      this.safeMove(pos,snap);this.look.lerp(target,snap?1:1-Math.exp(-dt*7.5));c.lookAt(this.look);this.focusDistance=c.position.distanceTo(this.look);return;
    }
    if(this.still){
      if(this.still==='school-inside'){this.life.school(0,this.life.time,target);to.copy(target).add(vec(-12.6,1.2,11.9));}
      else if(this.still==='surface-under'){to.set(-6.2,31.4,12.6);target.set(.2,41.4,-1.4);}
      else if(this.still==='rays-motes'){to.set(1.8,18.4,14.3);target.set(-20.1,17.7,-.8);}
      else{target.set(-17.4,13.7,3.2);to.set(-14,15.8,12.5);}
      this.safeMove(to,true);this.look.copy(target);c.lookAt(this.look);this.focusDistance=c.position.distanceTo(target);return;
    }
    if(this.glide){
      this.glideTime+=dt;const u=(this.glideTime/74)%1;
      to.copy(tour.getPointAt(u));if(!snap)to.lerpVectors(c.position,to,1-Math.exp(-dt*1.8));
      this.safeMove(to,snap);target.copy(tour.getPointAt((u+.10)%1));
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
    if(['front-wide','three-quarter','side-glass','feed-frenzy','night'].includes(name)){
      this.yaw=name==='side-glass'?-.873:name==='three-quarter'?-.483:0;this.pitch=name==='side-glass'?.14:name==='three-quarter'?.105:.013;this.zoom=name==='three-quarter'?1.015:1;this.tank(true);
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
