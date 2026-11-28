import * as T from 'three';
import {species} from './animals/catalog';
import {axial,contour} from './animals/spec';
import {FishBatch,Skin,fishBatch} from './animals/model';
import {DistanceField} from './field';
import {ScapeView} from './scape-view';
import {WorldData,TAU,clamp,floorY,mix,random,vec} from './shared';

export interface Creature {kind:number;index:number;p:T.Vector3;dir:T.Vector3;offset:T.Vector3;home:T.Vector3;rest:T.Vector3;phase:number;speed:number;seed:number;variation:number;turn:number;bite:number;gulp:number;surface:number;slope:number;cling?:Cling}
// An otocinclus rests on a surface (glass, wood or stone), then darts along a curve to the next one.
interface Cling {normal:T.Vector3;from:T.Vector3;control:T.Vector3;to:T.Vector3;fromNormal:T.Vector3;toNormal:T.Vector3;heading:T.Vector3;until:number;travel:number;duration:number}
export interface Flake {p:T.Vector3;home:T.Vector3;born:number;seed:number;sink:number;wait:number;floor:number;gone:boolean;carried:Creature|null}
const desired=vec(),forward=vec(),gradient=vec(),aim=vec(),away=vec(),scratch=vec(),nose=vec(),anchor=vec();
const q=new T.Quaternion(),euler=new T.Euler(),mat=new T.Matrix4(),unit=vec(1,1,1);
const oldPoint=vec(),oldHeading=vec(),sideAxis=vec(),upAxis=vec(),samplePoint=vec(),deepest=vec(),pushOut=vec();
const bodyChecks=[-.40,.43];
const SCHOOLS=[0,1,6],OTO=7,RUMMY=6;
const basis=new T.Matrix4(),across=vec(),upward=vec();
const probes=species.map(s=>[.02,.20,.38,.65,.97].flatMap(u=>{
  const x=axial(s,u)*s.length,high=contour(s.profile,u,1)*s.length,low=contour(s.profile,u,2)*s.length,w=contour(s.profile,u,3)*s.length;
  return [vec(x,high,0),vec(x,low,0),vec(x,(high+low)*.5,w),vec(x,(high+low)*.5,-w)];
}).concat([vec(-.49,.11,0),vec(-.49,-.11,0),vec(axial(s,s.dorsal[0])-.054,contour(s.profile,s.dorsal[0],1)+s.dorsal[2],0),vec(axial(s,s.anal[0])-.05,contour(s.profile,s.anal[0],2)-s.anal[2],0)].map(p=>p.multiplyScalar(s.length))));
export class AquariumLife {
  animals:Creature[]=[];flakes:Flake[]=[];groups:Creature[][]=species.map(()=>[]);
  batches:{high:FishBatch;low:FishBatch}[]=[];shadows:T.InstancedMesh;
  field:DistanceField;time=0;private rng=random(5721);
  sleep=0;
  private alarmAt=-100;private alarm=vec();lastFeed=-99;foodAim=vec();
  onBite:()=>void=()=>{};private shadowDummy=new T.Object3D();
  private counts=new Uint8Array(species.length*2);private ordered:Creature[][]=species.map(()=>[]);
  private renderEye=vec();private shadowColor=new T.Color();
  private backToFront=(a:Creature,b:Creature)=>b.p.distanceToSquared(this.renderEye)-a.p.distanceToSquared(this.renderEye);
  constructor(scene:T.Scene,readonly data:WorldData,readonly scape:ScapeView,skins:Skin[],private lite:boolean){
    this.field=new DistanceField(data.field);
    species.forEach((s,i)=>{
      const high=fishBatch(s,i,skins[i],true,s.count),low=fishBatch(s,i,skins[i],false,s.count,high.mesh.material);
      high.mesh.receiveShadow=low.mesh.receiveShadow=true;
      scene.add(high.mesh,low.mesh);this.batches.push({high,low});
    });
    const sm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},
      vertexShader:'varying vec2 v;varying float strength;void main(){v=uv;strength=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;varying float strength;void main(){float a=1.-smoothstep(.03,.5,length(v-.5));gl_FragColor=vec4(.012,.016,.008,a*strength*.36);}'});
    this.shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),sm,species.reduce((n,s)=>n+s.count,0));this.shadows.frustumCulled=false;this.shadows.renderOrder=1;
    this.shadows.setColorAt(0,this.shadowColor);
    if(lite)scene.add(this.shadows);
    this.reset();
  }
  reset(){
    this.time=0;this.lastFeed=-99;this.alarmAt=-100;this.rng=random(5721);this.flakes=[];this.animals=[];this.groups=species.map(()=>[]);
    species.forEach((s,k)=>{for(let i=0;i<s.count;i++){
      const r=this.rng,seed=r()*TAU,spread=k===0?1.25:k===RUMMY?.42:1;let offset=vec((r()-.5)*17*spread,(r()-.5)*6.7*Math.sqrt(spread),(r()-.5)*8*spread);
      let p=vec();this.school(k,0,p);p.add(offset);
      if(k===2){p.set(8+i*3.5,31+r()*6,-9+r()*8);}
      if(k===3){p.set([-30,-10,16,34][i],27+r()*10,-9+r()*11);}
      if(k===4){const xs=[-30,-19,-7.4,-1.4,13.5,24.1],zs=[15.7,17,16.3,16.7,17.7,12.8];p.set(xs[i]+r()*1.1,0,zs[i]+r()*.8);p.y=floorY(p.x,p.z)+.95;}
      if(k===5){const sites=[[-10.4,3.1],[12.2,6],[23.8,0],[-30.2,5],[-9.8,8.2],[4,9]];const [x,z]=sites[i];const hit=this.scape.surface(x,z);p.set(x,(hit?.point.y??floorY(x,z))+.66,z);}
      if(k<4||k===RUMMY)this.field.safe(p,s.length*.29+.35);
      offset=SCHOOLS.includes(k)?offset:vec();
      const heading=k>2&&i%3===0?-1:k===1||k===2?-1:1;
      const rest=p.clone();
      if(k===0){const cluster=i%3;rest.set([-29,-15,22][cluster]+offset.x*.65,10.8+offset.y*.46,[7,10,6][cluster]+offset.z*.80);}
      if(k===1){const pair=Math.floor(i/2),side=i%2===0?-1:1;rest.set([-29,-24,-15,13,24,34][pair]+1.42*side,16.7+Math.sin(pair*2.5)*4+side*.48,3.4+Math.cos(pair*1.63)*5+side*.61);}
      if(k===2)rest.set(-34+Math.sin(seed)*3.7,19+Math.sin(seed*1.8)*2.3,-11+Math.cos(seed)*3.1);
      if(k===3)rest.set([-35,-27,24,35][i],36.2+Math.sin(seed)*2.0,-11+Math.cos(seed)*3.4);
      if(k===RUMMY)rest.set(-22+offset.x*.9,12.5+offset.y*.5,6+offset.z*.8);
      if(k<4||k===RUMMY)this.field.safe(rest,s.length*.59+.3);
      const a:Creature={kind:k,index:i,p,dir:vec(heading,k===2?.08:k===4?-.11:0,(r()-.5)*(k>2?.95:.58)).normalize(),offset,home:p.clone(),rest,phase:seed,speed:s.speed,seed,variation:.95+.10*r(),turn:0,bite:0,gulp:62+r()*109,surface:p.y,slope:0};
      if(k===OTO)this.settle(a,i===0);else if(k!==5)this.protect(a);
      this.groups[k].push(a);this.animals.push(a);
    }});
    this.ordered=this.groups.map((group,k)=>k===2||k===5?group.slice():group);
    if(this.sleep>.001)this.rhythm(1-this.sleep,true);
  }
  rhythm(awake:number,reposition=false){
    this.sleep=1-awake;
    if(!reposition||this.sleep<.001)return;
    for(const a of this.animals){
      if(a.kind===4||a.kind===5||a.kind===OTO)continue;
      a.p.lerp(a.rest,this.sleep);a.speed*=mix(1,.07,this.sleep);
      this.protect(a);
    }
  }
  school(k:number,t:number,out:T.Vector3){
    // The cardinals sweep wide enough to meet the root on the right, where the school splits and re-forms.
    if(k===0)return out.set(6+Math.sin(t*.071+.12)*19,21+Math.sin(t*.13)*3.2,1+Math.sin(t*.093+1.1)*8);
    if(k===RUMMY)return out.set(-14+Math.sin(t*.11+1.9)*13,17.5+Math.sin(t*.17+.4)*3,3+Math.sin(t*.137)*5);
    return out.set(-13+Math.sin(t*.078+2.8)*9,26.5+Math.sin(t*.1+.8)*2.3,1+Math.sin(t*.083)*3.4);
  }
  feed(x:number,z:number){
    this.lastFeed=this.time;this.foodAim.set(clamp(x,-38,38),42.10,clamp(z,-15,17));
    const r=this.rng,n=12+Math.floor(r()*9);
    for(let i=0;i<n;i++){
      const a=r()*TAU,rad=Math.sqrt(r())*3.4,p=this.foodAim.clone().add(vec(Math.cos(a)*rad,(r()-.5)*.24,Math.sin(a)*rad));
      this.flakes.push({p,home:p.clone(),born:this.time,seed:r()*TAU,sink:i%6===0?5.2:mix(.9,3.0,r()),wait:mix(.65,3.4,r()),floor:this.scape.surface(p.x,p.z)?.point.y??floorY(p.x,p.z),gone:false,carried:null});
    }
    if(this.flakes.length>180)this.flakes.splice(0,this.flakes.length-180);
  }
  tap(p:T.Vector3){this.alarm.copy(p);this.alarmAt=this.time;}
  private foodFor(a:Creature){
    if(a.kind===OTO||this.time-this.lastFeed<.35+(a.seed/TAU)*1.1)return null;
    let nearest:Flake|null=null,best=Infinity;
    for(const f of this.flakes){
      if(f.gone||f.carried)continue;
      if(a.kind===5&&f.p.y>f.floor+1.1)continue;
      if(a.kind===4&&f.p.y>f.floor+3.7)continue;
      if(a.kind===2&&f.p.y<a.p.y-2)continue;
      const d=a.p.distanceToSquared(f.p);if(d<best){best=d;nearest=f;}
    }
    return nearest;
  }
  step(dt:number,camera?:T.Vector3){
    this.time+=dt;const t=this.time,n=this.sleep;
    for(const f of this.flakes){
      if(f.gone)continue;const age=t-f.born;if(age>60){f.gone=true;continue;}
      if(f.carried){f.p.copy(f.carried.p).addScaledVector(f.carried.dir,.9);if(age>42)f.gone=true;continue;}
      const fall=Math.max(0,age-f.wait);
      f.p.set(f.home.x+Math.sin(age*1.7+f.seed)*.38+Math.sin(age*.42)*.7,Math.max(f.floor+.12,f.home.y-fall*f.sink+Math.sin(age*2+f.seed)*.07),f.home.z+Math.sin(age*1.23+f.seed)*.53);
    }
    for(const a of this.animals){
      const k=a.kind,s=species[k],food=this.foodFor(a),ripple=t-this.alarmAt,alarm=ripple<4.7?Math.max(0,1-a.p.distanceTo(this.alarm)/22)*(1-ripple/4.7):0;
      oldPoint.copy(a.p);oldHeading.copy(a.dir);
      let speed=s.speed,desiredPitch=0;a.bite=Math.max(0,a.bite-dt*3.7);
      if(k===5){
        const hop=(t+a.seed*7)%27,travel=hop<1.5?Math.sin(hop/1.5*Math.PI):0;
        aim.set(a.home.x+Math.sin(t*.075+a.seed)*1.8,0,a.home.z+Math.sin(t*.093+a.seed)*1.15);
        if(food&&food.p.distanceTo(a.p)<10){aim.x=food.p.x;aim.z=food.p.z;}
        desired.set(aim.x-a.p.x,0,aim.z-a.p.z);const dist=desired.length();
        if(dist>.03){desired.divideScalar(dist);a.dir.lerp(desired,1-Math.exp(-dt*2)).normalize();a.p.addScaledVector(a.dir,Math.min(dist,dt*(travel?2.5:food?.78:.35)));}
        if((Math.floor((t-dt)*7+a.index)!==Math.floor(t*7+a.index))||t<=dt){
          const surfaceAt=(along:number)=>{const x=a.p.x+a.dir.x*along,z=a.p.z+a.dir.z*along;return this.scape.walkHeight(x,z,a.surface+3.4);};
          const y0=surfaceAt(0),yf=surfaceAt(1.25),yb=surfaceAt(-1.25);a.slope=clamp((yf-yb)/2.5,-.56,.56);
          a.surface=Math.max(y0,Math.min(yf,y0+1.0)-a.slope*1.25,Math.min(yb,y0+1.0)+a.slope*1.25);
        }
        a.dir.y=mix(a.dir.y,a.slope,1-Math.exp(-dt*7));a.dir.normalize();
        a.p.y=mix(a.p.y,a.surface+.65+travel*.86,1-Math.exp(-dt*12));a.speed=.35+travel;
        if(food&&a.p.distanceTo(food.p)<1.9){food.carried=a;a.bite=1;this.onBite();}
        a.phase+=dt*(5+travel*4);continue;
      }
      if(k===OTO){this.clingStep(a,dt);continue;}
      if(k<2||k===RUMMY){
        this.school(k,t,anchor);
        const offScale=1-alarm*.55;aim.copy(anchor).addScaledVector(a.offset,offScale);
        aim.x+=Math.sin(t*.38+a.seed)*1.5;aim.y+=Math.sin(t*.46+a.seed)*1.25;aim.z+=Math.cos(t*.27+a.seed)*1.36;
        desired.copy(aim).sub(a.p).multiplyScalar(.72);
        for(const other of this.groups[k]){
          if(other===a)continue;away.copy(a.p).sub(other.p);const dist2=away.lengthSq();
          const near=k===RUMMY?6.5:12;
          if(dist2<near&&dist2>.001)desired.addScaledVector(away,(near-dist2)/((dist2+.15)*4));
          else if(dist2<64)desired.addScaledVector(other.dir,(k===RUMMY?.42:.13)*(1-n));
        }
        speed*=.68+.45*(.5+.5*Math.sin(t*.91+a.seed))**2;
        if(desired.lengthSq()<4)desired.addScaledVector(a.dir,2.2);
      }else if(k===2){
        aim.copy(a.home).add(scratch.set(Math.sin(t*.14+a.seed)*1.7,Math.sin(t*.25+a.seed)*.64,Math.cos(t*.16+a.seed)*.68));
        desired.copy(aim).sub(a.p).add(scratch.set(.68,.06,-.03));speed=.20+.25*Math.min(desired.length(),2);desiredPitch=.075;
      }else if(k===3){
        aim.copy(a.home).add(scratch.set(Math.sin(t*.11+a.seed)*3.8,Math.sin(t*.17+a.seed)*2.2,Math.cos(t*.095+a.seed)*2.4));
        desired.copy(aim).sub(a.p);speed*=.5+.55*(.5+.5*Math.sin(t*.57+a.seed));
      }else{
        const gulp=(t+a.gulp)%132,up=gulp<3.6,down=gulp>=3.6&&gulp<8.5;
        aim.set(a.home.x*(1-.58*n)+Math.sin(t*mix(.12,.063,n)+a.seed)*mix(4.2,34,n),0,
          mix(a.home.z,13.9,n)+Math.sin(t*mix(.18,.093,n)+a.seed)*mix(1.5,6.9,n));
        aim.y=up?40.4:floorY(a.p.x,a.p.z)+.87+.09*Math.cos(t*5+a.seed);
        desired.copy(aim).sub(a.p);speed=up||down?11:1.18+n*2.55;desiredPitch=up?.48:down?-.46:-.13;
      }
      if((k<4||k===RUMMY)&&n>.001){
        scratch.copy(a.rest);
        scratch.x+=Math.sin(t*.39+a.seed)*.22;scratch.y+=Math.sin(t*.63+a.seed)*.15;scratch.z+=Math.cos(t*.33+a.seed)*.29;
        scratch.sub(a.p);
        const distance=scratch.length();
        desired.lerp(scratch.multiplyScalar(1.7).addScaledVector(a.dir,.08),n);
        speed=mix(speed,clamp(distance*.61,.035,k===2?2.65:3.8),n);
      }
      if(food){
        desired.copy(food.p).sub(a.p);desired.y-=k===4?-.67:.28;
        speed=k===2?2.35:k===3?8.5:k===4?3.8:8.6+(k===0?2.4:0);
        if(k===3&&food.p.y>39)desiredPitch=.20;
        nose.copy(a.p).addScaledVector(a.dir,s.length*.37);
        if(nose.distanceTo(food.p)<1.45 || a.p.distanceTo(food.p)<1.3){food.gone=true;a.bite=1;this.onBite();}
      }
      if(alarm>.025){away.copy(a.p).sub(this.alarm).normalize();desired.addScaledVector(away,alarm*24);speed+=alarm*13;}
      if(camera&&a.p.distanceToSquared(camera)<4.8){away.copy(a.p).sub(camera).normalize();desired.addScaledVector(away,9);speed+=3;}
      for(const [px,pz,rx,rz,h] of this.data.plants.volumes){
        if(a.p.y>h||k===4)continue;const dx=(a.p.x-px)/rx,dz=(a.p.z-pz)/rz,ds=dx*dx+dz*dz;if(ds<1.22)desired.addScaledVector(scratch.set(dx*.85,.12,dz*1.5),(1.23-ds)*3*(1-n*.91));
      }
      const margin=k===4?.72:s.length*.21+.24,forwardDist=s.length*.50+speed*.34;
      forward.copy(a.p).addScaledVector(a.dir,forwardDist);
      const clearance=this.field.at(forward.x,forward.y,forward.z);
      if(clearance<margin+1.2){
        this.field.grad(forward,gradient);if(k===4&&gradient.y>.7)gradient.y*=.17;
        desired.addScaledVector(gradient,(margin+1.2-clearance)*4.6);
      }
      if(desired.lengthSq()<.0001)desired.copy(a.dir);
      const maxSlope=food?1.65:k===4&&((t+a.gulp)%132)<8.5?4.5:k<2||k===RUMMY?.29:k===2?.18:.37;
      desired.y=clamp(desired.y,-Math.hypot(desired.x,desired.z)*maxSlope,Math.hypot(desired.x,desired.z)*maxSlope);desired.normalize();
      const oldX=a.dir.x,oldZ=a.dir.z;
      a.dir.lerp(desired,1-Math.exp(-dt*(food?2.9:k===2?1.2:2.0)));
      const horizon=Math.max(.02,Math.hypot(a.dir.x,a.dir.z));a.dir.y=clamp(a.dir.y,-horizon*maxSlope,horizon*maxSlope);a.dir.normalize();
      a.speed=mix(a.speed,speed,1-Math.exp(-dt*2.8));a.p.addScaledVector(a.dir,dt*a.speed);
      this.field.safe(a.p,margin);
      if(k!==4||a.p.y>floorY(a.p.x,a.p.z)+2.4){
        for(const side of bodyChecks){nose.copy(a.p).addScaledVector(a.dir,s.length*side);scratch.copy(nose);this.field.safe(scratch,margin*.73);a.p.add(scratch.sub(nose));}
      }
      if(k===4&&a.p.y<floorY(a.p.x,a.p.z)+1.9&&!food){a.dir.y=mix(a.dir.y,desiredPitch,dt*3);a.dir.normalize();}
      if(k===2&&!food){a.dir.y=mix(a.dir.y,desiredPitch,dt*2);a.dir.normalize();}
      if(!this.protect(a)){a.p.copy(oldPoint);a.dir.copy(oldHeading);a.speed*=.83;}
      a.turn=mix(a.turn,clamp((oldX*a.dir.z-oldZ*a.dir.x)/Math.max(dt,.001),-1,1),1-Math.exp(-dt*6));
      a.phase+=dt*(k===2?mix(4.1,1.9,n):mix(3.2,1.45,k<4||k===RUMMY?n:0)+a.speed*(k===0||k===RUMMY?1.48:.98));
    }
  }
  // Leaf faces wide and level enough for an otocinclus: sword and crypt leaves, a third of the way up the blade.
  private leafPerches?:{p:T.Vector3;n:T.Vector3}[];
  private leaves(){
    if(this.leafPerches)return this.leafPerches;
    const list:{p:T.Vector3;n:T.Vector3}[]=[],m=new T.Matrix4(),up=vec(),face=vec(),origin=vec();
    for(const key of ['sword','crypt'] as const){
      const batch=this.data.plants.batches[key];if(!batch)continue;
      for(let i=0;i<batch.matrices.length;i+=16){
        m.fromArray(batch.matrices,i);origin.setFromMatrixPosition(m);
        up.setFromMatrixColumn(m,1);face.setFromMatrixColumn(m,2);
        const length=up.length(),n=face.normalize().clone();if(n.y<0)n.negate();
        if(length<2.2||n.y<.45)continue;
        const p=origin.clone().addScaledVector(up,key==='sword'?.32:.42).addScaledVector(n,.3);
        if(p.y<floorY(p.x,p.z)+2||p.y>38||Math.abs(p.x)>42||Math.abs(p.z)>20)continue;
        list.push({p,n});
      }
    }
    return this.leafPerches=list;
  }
  // Picks a resting spot: a side pane, the wood or a broad leaf, now and then the back glass. At most one
  // otocinclus rests on the front glass at a time; the first one starts there.
  private perch(a:Creature,front:boolean,point:T.Vector3,normal:T.Vector3){
    const r=this.rng;
    const frontTaken=this.animals.some(o=>o!==a&&o.cling&&o.cling.toNormal.z<-.9&&o.cling.to.z>21);
    for(let trial=0;trial<48;trial++){
      const roll=r();
      const pick=front&&trial<20&&!frontTaken?'front':roll<.07&&!frontTaken?'front':roll<.17?'back':roll<.42?'side':roll<.72?'wood':'leaf';
      if(pick==='front'||pick==='back'){
        const z=pick==='front'?21.52:-21.52,x=mix(-39,39,r());point.set(x,mix(floorY(x,z)+2.2,39,r()),z);normal.set(0,0,pick==='front'?-1:1);
      }else if(pick==='side'){
        const glass=r()<.5?-1:1,x=glass*44.05,z=mix(-18,18,r());point.set(x,mix(floorY(x,z)+2.5,39,r()),z);normal.set(-glass,0,0);
      }else if(pick==='leaf'){
        const leaves=this.leaves();if(!leaves.length)continue;
        const leaf=leaves[Math.floor(r()*leaves.length)];point.copy(leaf.p);normal.copy(leaf.n);
      }else{
        const x=mix(-36,36,r()),z=mix(-16,14,r()),hit=this.scape.surface(x,z,41);
        if(!hit?.face||hit.object.name!=='wood')continue;
        normal.copy(hit.face.normal).normalize();if(normal.y<.35)continue;
        point.copy(hit.point).addScaledVector(normal,.34);
      }
      if(pick==='leaf'||this.field.at(point.x+normal.x*1.2,point.y+normal.y*1.2,point.z+normal.z*1.2)>.6)return;
    }
    point.set(44.05,24,-4);normal.set(-1,0,0);
  }
  private settle(a:Creature,front:boolean){
    const c:Cling={normal:vec(),from:vec(),control:vec(),to:vec(),fromNormal:vec(),toNormal:vec(),heading:vec(),until:0,travel:1,duration:1};
    this.perch(a,front,c.to,c.toNormal);c.normal.copy(c.toNormal);a.p.copy(c.to);
    this.restHeading(c);a.dir.copy(c.heading);c.until=this.time+mix(8,30,this.rng());a.cling=c;
  }
  // Head up and a little sideways on the glass; any direction along the surface elsewhere.
  private restHeading(c:Cling){
    const r=this.rng;
    if(Math.abs(c.toNormal.y)<.5)c.heading.set((r()-.5)*1.4,1,(r()-.5)*1.4);else c.heading.set(Math.cos(r()*TAU),0,Math.sin(r()*TAU));
    c.heading.addScaledVector(c.toNormal,-c.heading.dot(c.toNormal)).normalize();
  }
  private clingStep(a:Creature,dt:number){
    const c=a.cling!,t=this.time,dusk=4*this.sleep*(1-this.sleep);
    if(c.travel>=1){
      // Resting: the oral disc rasps now and then; shorter rests at dusk.
      a.bite=Math.max(0,Math.sin(t*.7+a.seed*3))**3;a.speed=.02;a.phase+=dt*.6;
      if(t>c.until){
        c.from.copy(a.p);c.fromNormal.copy(c.normal);this.perch(a,false,c.to,c.toNormal);
        const reach=c.from.distanceTo(c.to);
        c.control.copy(c.from).add(c.to).multiplyScalar(.5).addScaledVector(c.fromNormal,Math.min(6,reach*.35)).addScaledVector(c.toNormal,Math.min(6,reach*.35));
        this.field.safe(c.control,1.4);c.duration=clamp(reach/11,.8,4.2);c.travel=0;this.restHeading(c);
      }
      return;
    }
    // Darting along a curve that leaves one surface and lands belly-first on the next.
    c.travel=Math.min(1,c.travel+dt/c.duration);const u=c.travel,e=u*u*(3-2*u);
    oldPoint.copy(a.p);
    a.p.set(0,0,0).addScaledVector(c.from,(1-e)**2).addScaledVector(c.control,2*e*(1-e)).addScaledVector(c.to,e*e);
    if(u<.98)this.field.safe(a.p,.45);
    forward.copy(a.p).sub(oldPoint);
    if(forward.lengthSq()>1e-6){forward.normalize();a.dir.lerp(u>.82?c.heading:forward,1-Math.exp(-dt*(u>.82?9:12))).normalize();}
    upward.set(0,1,0).lerp(u<.5?c.fromNormal:c.toNormal,Math.abs(u-.5)*2).normalize();c.normal.copy(upward);
    a.speed=oldPoint.distanceTo(a.p)/Math.max(dt,1e-3);a.bite=0;a.phase+=dt*(4+a.speed*1.4);
    if(c.travel>=1){c.normal.copy(c.toNormal);a.p.copy(c.to);c.until=t+mix(9,40,this.rng())*(1-.6*dusk);}
  }
  private skinClearance(a:Creature){
    sideAxis.set(-a.dir.z,0,a.dir.x).normalize();upAxis.crossVectors(sideAxis,a.dir).normalize();
    let minimum=99;
    for(const p of probes[a.kind]){
      samplePoint.copy(a.p).addScaledVector(a.dir,p.x).addScaledVector(upAxis,p.y).addScaledVector(sideAxis,p.z);
      const d=this.field.at(samplePoint.x,samplePoint.y,samplePoint.z);if(d<minimum){minimum=d;deepest.copy(samplePoint);}
    }
    return minimum;
  }
  private protect(a:Creature){
    const margin=.20,s=species[a.kind];
    if(this.field.at(a.p.x,a.p.y,a.p.z)>s.length*.64+margin)return true;
    for(let j=0;j<6;j++){const minimum=this.skinClearance(a);if(minimum>=margin)return true;this.field.grad(deepest,pushOut);if(pushOut.lengthSq()<.1)pushOut.set(0,1,0);a.p.addScaledVector(pushOut,margin-minimum+.034);}
    return this.skinClearance(a)>.12;
  }
  render(camera:T.Camera,follow:Creature|null){
    const amounts=this.counts,shadow=this.shadowDummy;amounts.fill(0);
    this.renderEye.copy(camera.position);this.ordered[2].sort(this.backToFront);this.ordered[5].sort(this.backToFront);
    let shadowIndex=0;
    for(const group of this.ordered)for(const a of group){
      const s=species[a.kind],hi=a.p.distanceToSquared(camera.position)<31*31||a===follow;
      const b=hi?this.batches[a.kind].high:this.batches[a.kind].low,idx=amounts[a.kind*2+(hi?0:1)]++;
      const yaw=Math.atan2(-a.dir.z,a.dir.x),pitch=Math.asin(clamp(a.dir.y,-.92,.92))+.045*a.bite;
      if(a.cling){
        // Belly to the surface: the body's up axis is the surface normal.
        upward.copy(a.cling.normal);across.crossVectors(a.dir,upward).normalize();upward.crossVectors(across,a.dir).normalize();
        b.mesh.setMatrixAt(idx,basis.makeBasis(a.dir,upward,across).setPosition(a.p));
      }else{
        q.setFromEuler(euler.set(-a.turn*.13,yaw,pitch,'YZX'));
        b.mesh.setMatrixAt(idx,mat.compose(a.p,q,unit));
      }
      b.motion.setXYZW(idx,a.phase,a.speed/s.speed,a.turn,a.variation);b.traits.setXY(idx,a.kind===3&&a.index===1?1:0,a.bite);
      if(this.lite){
        const floor=floorY(a.p.x,a.p.z),height=a.p.y-floor;
        shadow.position.set(a.p.x+.10*height,floor+.13,a.p.z-.10*height);
        shadow.rotation.set(-Math.PI/2,0,yaw);shadow.scale.set(s.length*(1+height*.022),s.length*(.37+height*.015),1);shadow.updateMatrix();this.shadows.setMatrixAt(shadowIndex,shadow.matrix);
        this.shadows.setColorAt(shadowIndex++,this.shadowColor.setScalar(Math.max(.07,1-height/26)));
      }
    }
    for(let i=0;i<this.batches.length;i++)for(let j=0;j<2;j++){
      const b=j?this.batches[i].low:this.batches[i].high;b.mesh.count=amounts[i*2+j];b.mesh.visible=b.mesh.count>0;
      b.mesh.instanceMatrix.needsUpdate=b.motion.needsUpdate=b.traits.needsUpdate=true;
    }
    if(this.lite){this.shadows.instanceMatrix.needsUpdate=true;this.shadows.instanceColor!.needsUpdate=true;}
  }
  inspectClearance(minima:number[]){
    for(const a of this.animals){
      if(a.kind===5||a.kind===OTO)continue;
      minima[a.kind]=Math.min(minima[a.kind],this.skinClearance(a));
    }
  }
}
