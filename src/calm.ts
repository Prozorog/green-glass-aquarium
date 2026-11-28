import * as T from 'three';
import {Cameras,View} from './camera';
import type {Creature} from './life';
import {vec} from './shared';
import {fullTriangle,fullVertex} from './waves';
import type {GpuTimers} from './gpu-timers';

// Eight calm takes, each one slow continuous move joined by a two-second dissolve.
const shots=[
  {seconds:34,view:'Wide',a:vec(-40.8,69.4,328.5),b:vec(11,76.5,312.3),lookA:vec(0,46,-4),lookB:vec(2,47,-4),fov:27.2},
  {seconds:30,view:'Tank',a:vec(-13,25,328),b:vec(13,27,305),lookA:vec(0,23,0),lookB:vec(1,23,0),fov:10.7},
  {seconds:29,view:'Tank',a:vec(-253.9,72,228.6),b:vec(-212.1,82.2,252.7),lookA:vec(1,23,0),lookB:vec(0,24,0),fov:11.2},
  {seconds:28,view:'Tank',a:vec(-14,43.02,63),b:vec(8,43.02,57),lookA:vec(0,43.02,-10),lookB:vec(5,43.02,-12),fov:40},
  // Under the water, drifting toward the root and looking up through the surface at the tree.
  {seconds:36,view:'Swim in',a:vec(-4,23,12),b:vec(9,26.5,8),lookA:vec(12,43,-6),lookB:vec(23,43.5,-11),fov:72},
  {seconds:29,view:'Tank',a:vec(261,78,219),b:vec(218.2,64.8,251),lookA:vec(0,24,0),lookB:vec(1,23,0),fov:11.2},
  {seconds:32,view:'Wide',a:vec(-26,38,190),b:vec(-20,44,176),lookA:vec(6,58,-12),lookB:vec(14,90,-12),fov:30},
  {seconds:31,view:'Follow'}
] as const;

function dissolve(renderer:T.WebGLRenderer){
  const scene=new T.Scene(),camera=new T.Camera(),alpha={value:0},progress={value:0};
  const outgoing={value:new T.FramebufferTexture(1,1)},pan={value:new T.Vector2()};
  const material=new T.ShaderMaterial({
    uniforms:{outgoing,alpha,progress,pan},transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:fullVertex,
    fragmentShader:`
      uniform sampler2D outgoing;
      uniform float alpha,progress;
      uniform vec2 pan;
      varying vec2 q;
      void main(){
        vec2 uv=.5+(q-.5)*(1.-.014*progress)+pan*progress;
        gl_FragColor=vec4(texture2D(outgoing,clamp(uv,.001,.999)).rgb,alpha);
      }`
  });
  scene.add(fullTriangle(material));
  const buffer=new T.Vector2();
  return {
    async prepare(){await renderer.compileAsync(scene,camera);this.resize();},
    resize(){
      renderer.getDrawingBufferSize(buffer);
      if(outgoing.value.image.width===buffer.x&&outgoing.value.image.height===buffer.y)return;
      outgoing.value.dispose();
      outgoing.value=new T.FramebufferTexture(buffer.x,buffer.y);
      outgoing.value.minFilter=outgoing.value.magFilter=T.LinearFilter;
      renderer.initTexture(outgoing.value);
    },
    hold(shot:number){
      renderer.copyFramebufferToTexture(outgoing.value);
      pan.value.set(shot%2===0?-.012:.012,shot%3===0?.006:-.004);
    },
    frame(t:number){
      if(t>=2)return;
      const f=t*.5;
      progress.value=f;alpha.value=1-f*f*(3-2*f);
      const auto=renderer.autoClear;renderer.autoClear=false;
      renderer.render(scene,camera);renderer.autoClear=auto;
    }
  };
}

export class CalmDirector {
  active=false;
  private take=-1;
  private serial=0;
  private age=0;
  private next=false;
  private previous:{mode:View;follow:Creature|null;glide:boolean}|null=null;
  private aim=vec();
  private overlay:ReturnType<typeof dissolve>;
  get shot(){return this.take<0?null:shots[this.take].view;}

  constructor(renderer:T.WebGLRenderer,private rig:Cameras,private timers:GpuTimers,private onChange:(active:boolean)=>void){
    this.overlay=dissolve(renderer);
    const leave=(event:Event)=>{
      if(!this.active)return;
      this.set(false);
      if(event.type!=='pointermove'){event.preventDefault();event.stopImmediatePropagation();}
    };
    for(const event of ['pointermove','pointerdown','keydown','wheel','touchstart'])window.addEventListener(event,leave,{capture:true,passive:false});
  }

  async prepare(){await this.overlay.prepare();}
  resize(){this.overlay.resize();if(this.active)this.age=Math.max(2,this.age);}

  set(on:boolean){
    if(on===this.active)return;
    if(on){
      this.previous={mode:this.rig.mode,follow:this.rig.follow,glide:this.rig.glide};
      this.take=-1;this.age=0;this.next=true;this.rig.keys.clear();
    }else{
      const previous=this.previous;
      if(previous?.mode==='Wide')this.rig.wide(true);
      else if(previous?.follow)this.rig.followFish(previous.follow,true);
      else if(previous?.mode==='Swim in'){this.rig.swim(true);this.rig.setGlide(previous.glide);}
      else this.rig.tank(true);
      this.previous=null;this.take=-1;
    }
    this.active=on;this.onChange(on);
  }

  update(dt:number){
    if(!this.active||this.take<0){this.rig.update(dt);return;}
    const s=shots[this.take],c=this.rig.camera;
    this.age=Math.min(s.seconds,this.age+dt);
    if(this.age===s.seconds)this.next=true;
    if(!('a' in s)){this.rig.update(dt);return;}
    const t=this.age/s.seconds,f=t*.80+t*t*(3-2*t)*.20;
    c.position.lerpVectors(s.a,s.b,f);
    this.aim.lerpVectors(s.lookA,s.lookB,f);
    if(c.fov!==s.fov){c.fov=s.fov;c.updateProjectionMatrix();}
    c.lookAt(this.aim);this.rig.focusDistance=c.position.distanceTo(this.aim);
  }

  afterDraw(reduced:boolean){
    if(!this.active)return;
    if(this.take>=0&&!reduced&&this.age<2)this.timers.run('Calm dissolve',()=>this.overlay.frame(this.age));
    if(!this.next)return;
    if(!reduced)this.overlay.hold(this.take);
    this.take=(this.take+1)%shots.length;this.next=false;this.age=0;
    const v=shots[this.take].view;
    if(v==='Wide')this.rig.wide(true);
    else if(v==='Tank')this.rig.tank(true);
    else if(v==='Swim in'){this.rig.swim(true);this.rig.setGlide(false);}
    else{
      const group=this.rig.life.groups[[1,0,6,3,2,7,5,4][this.serial++%8]];
      this.rig.followFish(group[Math.floor(group.length*.37)],true);
    }
  }
}
