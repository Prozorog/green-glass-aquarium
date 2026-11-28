import * as T from 'three';
import {AquariumLife} from './life';
import {Cameras} from './camera';
import {clamp,random,TAU,vec} from './shared';
import {disturb,bubbleWakes,waterSwitch} from './waves';
import {night} from './lighting';

export class WaterSound{
  private audio:AudioContext|null=null;private master:GainNode|null=null;
  muted=false;volume=.34;private lastTick=0;
  unlock(){
    if(this.audio){if(this.audio.state==='suspended')void this.audio.resume();return;}
    const a=new AudioContext();this.audio=a;this.master=a.createGain();this.master.gain.value=this.muted?0:this.volume*.36;this.master.connect(a.destination);
    const hum=a.createOscillator(),hGain=a.createGain();hum.type='sine';hum.frequency.value=54;hGain.gain.value=.064;hum.connect(hGain).connect(this.master);hum.start();
    const buffer=a.createBuffer(1,a.sampleRate*2,a.sampleRate),samples=buffer.getChannelData(0),r=random(612);let prev=0;
    for(let i=0;i<samples.length;i++){prev=prev*.96+(r()*2-1)*.04;samples[i]=prev*.40+(r()*2-1)*.03;}
    const flow=a.createBufferSource();flow.buffer=buffer;flow.loop=true;const bp=a.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1120;bp.Q.value=.69;
    flow.connect(bp).connect(this.master);flow.start();
  }
  level(v:number,m=this.muted){this.volume=clamp(v,0,1);this.muted=m;if(this.audio&&this.master)this.master.gain.setTargetAtTime(m?0:this.volume*.36,this.audio.currentTime,.045);}
  play(type:'tap'|'bite'|'bubble'|'feed'){
    const a=this.audio;if(!a||!this.master)return;const at=a.currentTime;
    if(type==='bite'&&at-this.lastTick<.065)return;if(type==='bite')this.lastTick=at;
    const osc=a.createOscillator(),g=a.createGain();
    const [hz,end,length,vol]=type==='tap'?[172,69,.13,.62]:type==='bite'?[1080,635,.035,.19]:type==='feed'?[535,220,.09,.20]:[460,780,.065,.092];
    osc.type=type==='tap'?'triangle':'sine';osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(end,at+length);
    g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(vol,at+.004);g.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(g).connect(this.master);osc.start();osc.stop(at+length+.01);osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
}
export function effects(scene:T.Scene,life:AquariumLife,sound:WaterSound){
  const r=random(801),dummy=new T.Object3D(),foodColor=new T.Color();
  const bubbleMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{night},vertexShader:'varying vec3 n;varying vec3 v;void main(){vec4 p=instanceMatrix*vec4(position,1.);n=normalize(mat3(instanceMatrix)*normal);v=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'varying vec3 n;varying vec3 v;uniform float night;void main(){vec3 N=normalize(n);float rim=pow(1.-abs(dot(N,normalize(v))),2.5);float glint=pow(max(0.,dot(N,normalize(vec3(-.45,.73,.54)))),21.);gl_FragColor=vec4(mix(vec3(.81,.84,.77),vec3(.43,.55,.72),night),.025+.59*rim+.80*glint);}'});
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,8,6),bubbleMat,44);bubbles.frustumCulled=false;bubbles.renderOrder=3;scene.add(bubbles);
  const seeds=Array.from({length:44},(_,i)=>({seed:r(),x:i<26?36.7:mixR(-35,34),z:i<26?-17.7:mixR(-3,12),base:i<26?35.5:9+r()*5,radius:i<26?.055+r()*.095:.035+r()*.078}));
  function mixR(a:number,b:number){return a+(b-a)*r();}
  const foodMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.83,side:T.DoubleSide});
  const flakes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),foodMat,180);flakes.frustumCulled=false;flakes.count=0;flakes.setColorAt(0,foodColor);scene.add(flakes);
  const rippleMat=new T.MeshBasicMaterial({color:0xe6ecda,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false});
  const ring=new T.Mesh(new T.RingGeometry(.975,1,72),rippleMat);ring.visible=false;ring.renderOrder=8;scene.add(ring);
  let tapAt=-100,bubbleBeat=-1;
  const pops=seeds.map(()=>({x:0,z:0,time:0,strength:0}));
  const recent=pops.slice(),byTime=(a:typeof pops[number],b:typeof pops[number])=>b.time-a.time;
  life.onBite=()=>sound.play('bite');
  return {
    tap(at:T.Vector3){
      tapAt=life.time;disturb(clamp(at.x,-44.2,44.2),clamp(at.z,-21.7,21.7),life.time,.20);
      ring.position.copy(at);ring.rotation.y=Math.abs(at.x)>44.9?Math.PI*.5:0;ring.visible=true;
      life.tap(at);sound.play('tap');
    },
    feed(x:number,z:number){life.feed(x,z);disturb(x,z,life.time,.29);sound.play('feed');},
    draw(t:number){
      seeds.forEach((b,i)=>{
        const phase=(b.seed+t*(i<26?.24:.115))%1,range=42.85-b.base;
        const x=b.x+(i<26?-phase*1.7:0)+Math.sin(phase*11+b.seed*30)*(.11+phase*.14);
        dummy.position.set(x,b.base+range*phase,b.z+Math.cos(phase*8+b.seed*51)*.27);
        const size=b.radius*(.55+phase*.68);dummy.scale.set(size*(1.+.08*Math.sin(t*5+b.seed)),size*.94,size);
        const pop=pops[i];pop.x=b.x+(i<26?-1.7:0)+Math.sin(11+b.seed*30)*.25;pop.z=b.z+Math.cos(8+b.seed*51)*.27;pop.time=t-phase/(i<26?.24:.115);pop.strength=i<26?.056:.038;dummy.quaternion.identity();dummy.updateMatrix();bubbles.setMatrixAt(i,dummy.matrix);
      });bubbles.instanceMatrix.needsUpdate=true;bubbles.visible=waterSwitch.value>.5;
      recent.sort(byTime);for(let i=0;i<bubbleWakes.length;i++){const p=recent[i];bubbleWakes[i].set(p.x,p.z,p.time,p.strength);}
      const beat=Math.floor(t*.53);if(beat!==bubbleBeat){if(bubbleBeat>=0)sound.play('bubble');bubbleBeat=beat;}
      let n=0;for(const f of life.flakes){
        if(f.gone||n>=180)continue;dummy.position.copy(f.p);dummy.rotation.set(f.seed+Math.sin(t*2.2+f.seed)*.8,f.seed+t*.25,Math.cos(t*1.6+f.seed)*.34);
        const size=(.13+.10*Math.abs(Math.sin(f.seed)))*clamp((60-t+f.born)/7,.02,1);
        dummy.scale.set(size*1.55,size*.17,size);dummy.updateMatrix();flakes.setMatrixAt(n,dummy.matrix);
        flakes.setColorAt(n,foodColor.setHSL(.055+f.seed*.005,.54,.36+.065*Math.sin(f.seed)));n++;
      }flakes.count=n;flakes.instanceMatrix.needsUpdate=true;if(flakes.instanceColor)flakes.instanceColor.needsUpdate=true;
      const age=t-tapAt;ring.visible=age>=0&&age<1.25;if(ring.visible){ring.scale.setScalar(.22+age*5.1);rippleMat.opacity=(1-age/1.25)*.64;}
    }
  };
}
export type Effects=ReturnType<typeof effects>;
export function bindTank(canvas:HTMLCanvasElement,rig:Cameras,life:AquariumLife,fx:Effects,sound:WaterSound,ui:{armed:()=>boolean;disarm:()=>void;sync:()=>void;escape:()=>boolean;dismiss:()=>boolean}){
  const pointers=new Map<number,{x:number;y:number}>();let ox=0,oy=0,moved=false,dragOnly=false,aimX=.5,aimY=.38;
  const ray=new T.Raycaster(),point=vec(),ndc=new T.Vector2(),plane=new T.Plane();
  const glass=new T.Box3(vec(-45.04,0,-22.54),vec(45.04,45,22.54));
  const setRay=(x:number,y:number)=>{ndc.set(x*2-1,1-y*2);ray.setFromCamera(ndc,rig.camera);};
  function feed(x=aimX,y=aimY){
    setRay(x,y);plane.set(vec(0,1,0),-42.1);let hit=ray.ray.intersectPlane(plane,point);
    if(!hit||Math.abs(hit.x)>41||Math.abs(hit.z)>20){plane.set(vec(0,0,1),-5);hit=ray.ray.intersectPlane(plane,point);}
    fx.feed(clamp(hit?.x??0,-38,38),clamp(hit?.z??6,-15,17));ui.disarm();ui.sync();
  }
  function hit(x:number,y:number){
    setRay(x,y);
    if(ui.armed()){feed(x,y);return;}
    if(ui.dismiss())return;
    let best:typeof life.animals[number]|null=null,bestScore=Infinity;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    for(const a of life.animals){
      const local=a.p.clone().project(rig.camera);if(local.z>1||local.z<0)continue;
      const px=(local.x*.5+.5-x)*w,py=(.5-local.y*.5-y)*h;
      const radius=clamp(1650/a.p.distanceTo(rig.camera.position),7,33),score=(px*px/(radius*radius)+py*py/(radius*.68)**2);
      if(score<1&&score<bestScore){bestScore=score;best=a;}
    }
    if(best){rig.followFish(best);ui.sync();return;}
    if(rig.mode==='Tank'){
      const tap=ray.ray.intersectBox(glass,point);
      if(tap&&(Math.abs(tap.x)>45||Math.abs(tap.z)>22.5))fx.tap(tap);
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;
    sound.unlock();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){ox=e.clientX;oy=e.clientY;moved=false;dragOnly=e.button===2;}else{dragOnly=true;moved=true;}
  });
  canvas.addEventListener('pointermove',e=>{
    aimX=e.clientX/canvas.clientWidth;aimY=e.clientY/canvas.clientHeight;const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(Math.hypot(e.clientX-ox,e.clientY-oy)>4)moved=true;
    if(!moved)return;
    if(rig.mode==='Tank'&&(pointers.size>1||(e.buttons&2)))rig.pan(dx/(pointers.size>1?2:1),dy/(pointers.size>1?2:1),canvas.clientHeight);
    else if(pointers.size>1&&rig.mode==='Swim in'){rig.touchMove=clamp(-dy*.35,-1,1);rig.glide=false;ui.sync();}
    else if(!dragOnly){rig.drag(dx,dy);if(rig.mode==='Swim in')ui.sync();}
  });
  const finish=(e:PointerEvent)=>{if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);rig.touchMove=0;if(!moved&&!dragOnly&&e.type==='pointerup')hit(e.clientX/canvas.clientWidth,e.clientY/canvas.clientHeight);};
  canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
  canvas.addEventListener('lostpointercapture',finish);canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{e.preventDefault();rig.wheel(e.deltaY);},{passive:false});
  window.addEventListener('pointerdown',()=>sound.unlock(),{once:true});
  window.addEventListener('keydown',e=>{
    sound.unlock();const key=e.key.toLowerCase();if(key==='escape'){if(!ui.escape())rig.tank();ui.sync();return;}
    if((e.target as HTMLElement)?.tagName==='INPUT')return;
    if(key==='f'&&!e.repeat){e.preventDefault();feed();return;}
    if(rig.mode==='Follow'&&['arrowleft','arrowright','arrowdown','arrowup'].includes(key)){e.preventDefault();rig.next(key==='arrowleft'||key==='arrowup'?-1:1);ui.sync();return;}
    if(rig.mode==='Swim in'&&['w','a','s','d','q','e','arrowleft','arrowright','arrowup','arrowdown'].includes(key)){e.preventDefault();rig.keys.add(key);rig.glide=false;ui.sync();}
  });
  window.addEventListener('keyup',e=>rig.keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>rig.keys.clear());
  return {feed};
}
