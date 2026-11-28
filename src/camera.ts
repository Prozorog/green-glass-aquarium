import * as T from 'three';
import {AquariumLife,Creature} from './life';
import {species} from './animals/catalog';
import {clamp,floorY,mix,vec} from './shared';
import {cameraSolids} from './corner';
export type View='Tank'|'Wide'|'Follow'|'Swim in';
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
const minPitch=T.MathUtils.degToRad(-5),maxPitch=T.MathUtils.degToRad(65),yawLimit=T.MathUtils.degToRad(70),baseFov=10.4;
const halfLens=Math.tan(T.MathUtils.degToRad(baseFov*.5)),wideLens=Math.tan(T.MathUtils.degToRad(13.6));
export const wideZoom=2;
const wideYaw=T.MathUtils.degToRad(-3),widePitch=T.MathUtils.degToRad(1);
const ray=new T.Ray();
function direction(yaw:number,pitch:number,out:T.Vector3){
  const horizontal=Math.cos(pitch);return out.set(Math.sin(yaw)*horizontal,Math.sin(pitch),Math.cos(yaw)*horizontal);
}
// The camera stays outside the tank, the table, the pendant and the emersed root and tree.
function orbitLimit(pivot:T.Vector3,dir:T.Vector3,wanted:number){
  ray.set(pivot,dir);let near=ray.intersectBox(cameraSolids[0],test)?.distanceTo(pivot)??0;
  for(let pass=0;pass<2;pass++)for(let i=1;i<cameraSolids.length;i++){
    const box=cameraSolids[i];
    const enter=ray.intersectBox(box,test)?.distanceTo(pivot);if(enter===undefined)continue;
    if(box.containsPoint(pivot))continue;
    ray.at(Math.max(near+1,wanted),move);
    if(box.containsPoint(move)){
      // Step through the box along the ray to its far side.
      let exit=enter;for(let k=0;k<96&&box.containsPoint(ray.at(exit+1,move));k++)exit+=1;near=Math.max(near,exit+1);
    }
  }
  return Math.max(wanted,near+1);
}
// A soft limit: free inside, then an elastic band that never stops dead and never passes limit+give.
function elastic(value:number,limit:number,give:number){
  const start=limit-give,magnitude=Math.abs(value);
  return magnitude<=start?value:Math.sign(value)*(start+2*give*Math.tanh((magnitude-start)/(2*give)));
}
// Inside portraits: species index, fish index, distance, height above the fish and field of view.
const portraits:Record<string,[number,number,number,number,number]>={
  'gourami-feelers':[3,1,9,-1.6,40],'cory-panda':[4,2,7,1.4,40],'rasbora-close':[1,0,7.5,.6,40]
};
// Fixed outside shots: eye, aim and vertical field of view.
const outsideShots:Record<string,{eye:number[];aim:number[];fov:number}>={
  'waterline':{eye:[-7,43.02,61],aim:[1,43.02,-12],fov:40},
  'tree-close':{eye:[-6,66,92],aim:[13,71,-12],fov:33},
  'root-mass':{eye:[52,58,74],aim:[24,56,-13],fov:30},
  'moss-hill':{eye:[22,17,62],aim:[31,10,8],fov:30},
  'tree-rise':{eye:[-24,40,182],aim:[9,80,-12],fov:30},
  'soil-front':{eye:[-3,7.5,40],aim:[-1.5,4.2,21.9],fov:30},
  'stones-close':{eye:[3,19,62],aim:[9,10.5,7],fov:22}
};
export class Cameras{
  mode:View='Tank';follow:Creature|null=null;glide=false;glideTime=0;speed=5.2;keys=new Set<string>();touchMove=0;
  yaw=-.045;pitch=.030;zoom=1;lookYaw=0;lookPitch=-.04;idle=0;focusDistance=25;ripple=0;
  private orbitYaw=this.yaw;private orbitPitch=this.pitch;private orbitZoom=this.zoom;private sinceDrag=9;private drift=0;private driftSide=1;
  private panTo=vec();private panAt=vec();private orbitDistance=265;
  private look=vec(0,22,0);private entering=0;private enteredFrom=vec();private entryAim=vec();private still:string|null=null;
  private entryYaw=0;private entryPitch=0;private entryDistance=0;private entrySide=false;
  reducedMotion=false;
  constructor(readonly camera:T.PerspectiveCamera,readonly life:AquariumLife,readonly capture:boolean){
    this.tank(true);
  }
  get inside(){return (this.mode==='Swim in'||this.mode==='Follow')&&!this.entering&&this.still!=='carpet-close';}
  get orbiting(){return this.mode==='Tank'||this.mode==='Wide';}
  // How far the orbit has zoomed out toward the Wide framing (0 at the tank, 1 at Wide).
  private get wideness(){return T.MathUtils.smoothstep(this.orbitZoom,1,wideZoom);}
  private limits(w:number){
    return {yaw:mix(yawLimit,T.MathUtils.degToRad(33),w),pitch:mix(maxPitch,T.MathUtils.degToRad(24),w*w)};
  }
  private enterOrbit(snap:boolean){
    this.mode=this.zoom>=wideZoom-.001?'Wide':'Tank';this.follow=null;this.glide=false;this.entering=0;this.still=null;this.idle=0;
    if(snap)this.update(0,true);
  }
  tank(snap=false){
    if(this.zoom>1.05){this.zoom=1;this.yaw=-.045;this.pitch=.03;this.panTo.set(0,0,0);}
    this.enterOrbit(snap);
  }
  wide(snap=false){
    this.yaw=wideYaw;this.pitch=widePitch;this.zoom=wideZoom;this.panTo.set(0,0,0);this.sinceDrag=9;
    this.enterOrbit(snap);
  }
  followFish(a:Creature,snap=false){
    const fromTank=this.orbiting;
    this.still=null;this.mode='Follow';this.follow=a;this.glide=false;this.idle=0;
    if(fromTank&&!snap)this.beginEntry();else this.entering=0;
    if(snap)this.update(0,true);
  }
  next(n:number){if(this.follow){const a=this.follow,g=this.life.groups[a.kind];this.followFish(g[(a.index+n+g.length)%g.length]);}}
  swim(snap=false){
    const fromTank=this.orbiting;this.mode='Swim in';this.follow=null;this.still=null;this.glide=false;this.lookYaw=0;this.lookPitch=-.095;this.idle=0;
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
    if(this.orbiting){
      const limit=this.limits(this.wideness),resist=(value:number,low:number,high:number,step:number)=>value+(value>high&&step>0||value<low&&step<0?step*.32:step);
      this.yaw=clamp(resist(this.yaw,-limit.yaw,limit.yaw,-dx*.005),-limit.yaw-.42,limit.yaw+.42);
      this.pitch=clamp(resist(this.pitch,minPitch,limit.pitch,dy*.0032),minPitch-.3,limit.pitch+.3);
      this.sinceDrag=0;
    }
    if(this.mode==='Swim in'){this.glide=false;this.lookYaw-=dx*.004;this.lookPitch=clamp(this.lookPitch-dy*.004,-1.20,1.12);}
  }
  pan(dx:number,dy:number,height:number){
    if(!this.orbiting)return;
    this.idle=0;const scale=2*this.orbitDistance*Math.tan(T.MathUtils.degToRad(this.camera.fov*.5))/height;
    this.panTo.x=clamp(this.panTo.x-dx*scale*Math.cos(this.orbitYaw),-13,13);
    this.panTo.z=clamp(this.panTo.z+dx*scale*Math.sin(this.orbitYaw),-8,8);
    this.panTo.y=clamp(this.panTo.y+dy*scale,-10,10);
  }
  orbit(yaw:number,pitch:number,zoom=1){
    this.yaw=T.MathUtils.degToRad(yaw);this.pitch=T.MathUtils.degToRad(pitch);
    this.zoom=clamp(zoom,.006,wideZoom);this.panTo.set(0,0,0);this.sinceDrag=9;this.enterOrbit(true);
  }
  wheel(d:number){
    this.idle=0;this.still=null;
    if(this.orbiting){
      this.zoom=clamp(this.zoom*Math.exp(d*.00088),.006,wideZoom);this.mode=this.zoom>=wideZoom-.001?'Wide':'Tank';
      if(this.mode==='Wide')this.panTo.set(0,0,0);
    }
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
    let shot=this.still?outsideShots[this.still]:undefined;
    // The otocinclus that rests on the front glass, seen from outside.
    if(this.still==='oto-glass'){const p=this.life.groups[7][0].p;shot={eye:[p.x+7,p.y+2,p.z+13],aim:[p.x,p.y,p.z],fov:22};}
    if(shot){
      if(c.fov!==shot.fov){c.fov=shot.fov;c.updateProjectionMatrix();}
      c.position.fromArray(shot.eye);this.look.fromArray(shot.aim);c.lookAt(this.look);this.focusDistance=c.position.distanceTo(this.look);return;
    }
    if(this.orbiting){
      const f=snap?1:1-Math.exp(-dt*8);this.sinceDrag+=dt;
      this.orbitZoom=mix(this.orbitZoom,this.zoom,f);
      const limit=this.limits(this.wideness);
      if(this.idle>20&&!this.capture&&!this.reducedMotion){
        // A slow drift that turns back well before the yaw limit.
        if(this.yaw>limit.yaw*.72)this.driftSide=-1;else if(this.yaw<-limit.yaw*.72)this.driftSide=1;
        this.drift=T.MathUtils.damp(this.drift,this.driftSide*.085*Math.min(1,(this.idle-20)*.3),.9,dt);this.yaw+=this.drift*dt;
      }else this.drift=0;
      // Released past a limit, the orbit eases back inside it.
      if(this.sinceDrag>.12){
        const back=snap?1:1-Math.exp(-dt*3.2);
        this.yaw+=(clamp(this.yaw,-limit.yaw,limit.yaw)-this.yaw)*back;
        this.pitch+=(clamp(this.pitch,minPitch,limit.pitch)-this.pitch)*back;
      }
      this.orbitYaw=mix(this.orbitYaw,this.yaw,f);this.orbitPitch=mix(this.orbitPitch,this.pitch,f);
      this.panAt.lerp(this.panTo,f);
      const w=this.wideness,shown=this.limits(w);
      const tankHalf=Math.max(45/((this.capture?.93:.822)*c.aspect),this.capture?24.8:29.0);
      // Wide: the tank fills about 56 % of a 16:9 frame, the crown just inside the top, the pendant above it
      // (only its cables show), the table top in the lower third and clear of the dock.
      const wideHalf=Math.max(46.6,82.9/c.aspect);
      const lens=mix(halfLens,wideLens,Math.pow(w,1.25)),half=mix(tankHalf,wideHalf,w);
      const wanted=22.5+half/lens*Math.min(1,this.orbitZoom);
      target.set(0,mix(this.capture?23.5:24.5,38,w),-4*w).addScaledVector(this.panAt,1-w);
      const yaw=elastic(this.orbitYaw,shown.yaw,T.MathUtils.degToRad(5));
      const pitchHigh=elastic(this.orbitPitch-(shown.pitch+minPitch)*.5,(shown.pitch-minPitch)*.5,T.MathUtils.degToRad(4))+(shown.pitch+minPitch)*.5;
      direction(yaw,pitchHigh,front);
      const distance=orbitLimit(target,front,wanted);
      const fov=T.MathUtils.radToDeg(2*Math.atan(lens*Math.max(1,wanted/distance)));
      if(Math.abs(c.fov-fov)>.0001){c.fov=fov;c.updateProjectionMatrix();}
      c.position.copy(target).addScaledVector(front,distance);this.look.copy(target);c.lookAt(target);
      this.orbitDistance=this.focusDistance=distance;return;
    }
    let cfov=this.mode==='Follow'?38:61;
    if(this.still==='carpet-close')cfov=33;
    if(this.still==='school-inside')cfov=56;
    if(this.still==='surface-under'||this.still==='inside-up')cfov=77;
    if(this.still&&this.still in portraits)cfov=portraits[this.still][4];
    if(this.still==='dappled')cfov=64;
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
      if(this.still==='school-inside'||this.still==='cardinal-school'){this.life.school(0,this.life.time,target);to.copy(target).add(vec(-10.4,.8,10.4));}
      else if(this.still==='rummy-school'){this.life.school(6,this.life.time,target);to.copy(target).add(vec(-6.5,1.2,9.5));}
      else if(this.still in portraits){
        // A side portrait of one fish: the camera keeps beside it as it swims.
        const [kind,index,distance,height]=portraits[this.still],a=this.life.groups[kind][index];
        target.copy(a.p);to.set(-a.dir.z,0,a.dir.x).normalize();if(to.z<0)to.negate();to.multiplyScalar(distance).add(a.p);to.y+=height;
      }
      else if(this.still==='surface-under'){to.set(-6.2,31.4,12.6);target.set(.2,41.4,-1.4);}
      // Looking up through Snell's window at the emersed root and the tree.
      else if(this.still==='inside-up'){to.set(8,26,9);target.set(22,43,-9);}
      // Under the crown: its shade and the caustics on the moss, the carpet and the sand path.
      else if(this.still==='dappled'){to.set(-4,24,13);target.set(14,8,-10);}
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
    const deg=T.MathUtils.degToRad;
    const orbits:Record<string,[number,number,number]>={
      'front-wide':[0,.75,1],'front-golden':[0,.75,1],'feed-frenzy':[0,.75,1],'night':[0,.75,1],'algae-front':[0,.75,1],
      'three-quarter':[-27.7,6,1.015],'three-quarter-left':[-45,8,1.02],'three-quarter-right':[45,8,1.02],'side-glass':[-50,8,1],
      'orbit-limit':[70,15,1],'orbit-side':[70,15,1],'orbit-back':[70,15,1],'top':[0,65,1],'orbit-top':[0,65,1]
    };
    if(name==='wide'||name.endsWith('-wall')||name.startsWith('room-')||name.startsWith('window-')||name==='tank-glow-night'||name==='daylapse'){
      this.wide(true);
    }else if(name in orbits){
      const [yaw,pitch,zoom]=orbits[name];this.yaw=deg(yaw);this.pitch=deg(pitch);this.zoom=zoom;this.sinceDrag=9;
      this.panTo.set(0,0,0);this.enterOrbit(true);
    }else if(name in outsideShots||name==='algae-close-glass'||name==='oto-glass'){
      this.enterOrbit(true);this.still=name;this.update(0,true);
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
