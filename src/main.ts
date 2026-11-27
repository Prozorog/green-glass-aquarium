import * as T from 'three';
import './style.css';
import {resetRipples,waterSwitch} from './waves';
import {WorldData} from './shared';
import {clock,lighting,modeWeights} from './lighting';
import {housing} from './housing';
import {addScape} from './scape-view';
import {AquariumLife} from './life';
import {Cameras} from './camera';
import {createRenderer,optics,studioEnvironment} from './optics';
import {WaterSound,bindTank,effects} from './interactions';
import {interfaceUI} from './ui';
import {fishStudio,makeThumbnails,skinWorker} from './studio';
import {speciesIndex} from './animals/catalog';

const query=new URLSearchParams(location.search);
const canvas=document.querySelector<HTMLCanvasElement>('#water')!,root=document.querySelector<HTMLElement>('#interface')!;
const capture=query.get('capture')==='1';if(capture)document.body.classList.add('capture');
const loading=document.createElement('div');loading.className='loading';loading.textContent='Filling the aquarium';document.body.append(loading);
function scenery(){
  return new Promise<WorldData>((resolve,reject)=>{const w=new Worker(new URL('./scenery.worker.ts',import.meta.url),{type:'module'});
    w.onmessage=e=>{w.terminate();resolve(e.data);};w.onerror=e=>{w.terminate();reject(new Error(e.message||'Scenery worker failed'));};});
}
async function run(){
  if(query.get('studio')==='fish'){await fishStudio(canvas,root,query);loading.remove();return;}
  const assets=Promise.all([scenery(),skinWorker()]);
  const {renderer,gpu,lite}=createRenderer(canvas);const scene=new T.Scene();scene.background=new T.Color(0x86867d);
  const environment=studioEnvironment(renderer,scene),camera=new T.PerspectiveCamera(24,innerWidth/innerHeight,.095,1600);
  const setLights=lighting(scene),house=housing(scene),pipeline=optics(renderer,scene,house,lite);
  const [data,skins]=await assets,scape=addScape(scene,data,lite),life=new AquariumLife(scene,data,scape,skins),rig=new Cameras(camera,life,capture);
  const sound=new WaterSound(),fx=effects(scene,life,sound);
  let mode='Day',n=0,e=0,fromN=0,fromE=0,blend=3,fixed=capture,elapsed=0;
  const dayReflection=new T.Color(.145,.140,.125),nightReflection=new T.Color(.018,.030,.055);
  const illuminate=()=>{setLights(n,e);house.illuminate(n,e);scene.environmentIntensity=.40*(1-.68*n);(scene.background as T.Color).copy(dayReflection).lerp(nightReflection,n);};
  const chooseLight=(name:string,snap=false)=>{if(!['Day','Evening','Night','Auto'].includes(name))return;fromN=n;fromE=e;blend=snap?3:0;mode=name;if(snap){[n,e]=modeWeights(mode,life.time);illuminate();}};
  const ui=interfaceUI(root,rig,life,sound,()=>mode,chooseLight);bindTank(canvas,rig,life,fx,sound,ui);
  function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();pipeline.resize(innerWidth,innerHeight,capture||lite?1:Math.min(1.5,devicePixelRatio));rig.update(0,true);}
  resize();
  let audit:{camera:number;fish:number[];samples:number}|null=null,auditTick=0;
  function step(dt:number){
    blend=Math.min(3,blend+dt);const f=blend/3,sm=f*f*(3-2*f),w=modeWeights(mode,life.time);
    n=T.MathUtils.lerp(fromN,w[0],sm);e=T.MathUtils.lerp(fromE,w[1],sm);illuminate();
    life.step(dt,rig.inside?camera.position:undefined);rig.update(dt);elapsed+=dt;clock.value=life.time;
    if(audit&&++auditTick%3===0){audit.samples++;if(rig.inside)audit.camera=Math.min(audit.camera,life.field.at(camera.position.x,camera.position.y,camera.position.z));life.inspectClearance(audit.fish);}
  }
  function draw(force=false){camera.updateMatrixWorld();life.render(camera,rig.follow);fx.draw(life.time);pipeline.draw(camera,rig.inside,rig.focusDistance,rig.ripple,force);}
  let carry=0,last=performance.now(),latest:number[]=[];const sample:number[]=[];
  function reset(){const id=rig.follow?[rig.follow.kind,rig.follow.index]:null;life.reset();resetRipples();if(id)rig.follow=life.groups[id[0]][id[1]];carry=0;elapsed=0;clock.value=0;}
  function setTime(t:number){
    if(!Number.isFinite(t)||t<0)return;fixed=true;const name=mode;
    if(t<life.time-.00001||t===0){reset();chooseLight(name,true);}
    for(let i=0,count=Math.floor((t-life.time)*30+.000001);i<count;i++)step(1/30);
    if(t-life.time>.000001)step(t-life.time);rig.update(0,true);draw(true);
  }
  const api={
    ready:true,gpu,lite,firstFrameMs:0,
    setTime,advance:(dt:number)=>setTime(life.time+dt),resume:()=>{fixed=false;last=performance.now();},freeze:()=>{fixed=true;},
    ...(capture?{waterProof:()=>{rig.photo('school-inside');draw(true);return pipeline.waterProof();}}:{}),
    tankBox:()=>rig.tankBox(canvas.width,canvas.height),
    photo:(name:string)=>{waterSwitch.value=name==='water-off'?0:1;if(name==='water-on'||name==='water-off')name='school-inside';if(name==='night')chooseLight('Night',true);else chooseLight('Day',true);rig.photo(name);if(name==='feed-frenzy')fx.feed(4,6);ui.sync();draw(true);},
    light:(name:string,snap=false)=>{chooseLight(name,snap);ui.sync();draw(true);},
    feed:(x=0,z=6)=>{fx.feed(x,z);draw();},tap:(x=0,y=22)=>{fx.tap(new T.Vector3(x,y,22));draw();},
    view:(name:string,id='cardinal-tetra',index=0)=>{if(name==='Tank')rig.tank(true);else if(name==='Follow'){const g=life.groups[speciesIndex(id)];rig.followFish(g[index%g.length],true);}else{rig.swim(true);if(name==='Glide')rig.setGlide(true);}ui.sync();draw(true);},
    resetSamples:()=>{sample.length=0;},samples:()=>sample.slice(),
    beginAudit:()=>{audit={camera:99,fish:[99,99,99,99,99],samples:0};auditTick=0;},
    endAudit:()=>{const result=audit;audit=null;return result;},
    stats:()=>({gpu,mode:rig.mode,glide:rig.glide,lighting:mode,lightBlend:[n,e],time:life.time,elapsed,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,instances:scape.counts,animals:life.animals.length,flakes:life.flakes.filter(f=>!f.gone).length,position:camera.position.toArray(),clearance:rig.inside?life.field.at(camera.position.x,camera.position.y,camera.position.z):null,fishMargins:life.animals.filter(a=>a.kind<5).map(a=>life.field.at(a.p.x,a.p.y,a.p.z)),fishPhases:life.animals.map(a=>a.phase)})
  };
  illuminate();if(capture)rig.photo('front-wide');draw(true);
  api.firstFrameMs=Math.round(performance.now());Object.assign(window,{__aq:api});
  loading.classList.add('ready');setTimeout(()=>loading.remove(),600);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const thumbs=makeThumbnails(renderer,life.batches.map(b=>b.high),environment.texture);ui.thumbs(thumbs);resize();draw(true);
  }));
  window.addEventListener('resize',()=>{resize();draw(true);});
  last=performance.now();renderer.setAnimationLoop((now:number)=>{
    const ms=now-last;last=now;if(fixed)return;
    if(ms>0){sample.push(ms);if(sample.length>2400)sample.shift();latest.push(ms);if(latest.length>=180){if(latest.slice().sort((a,b)=>a-b)[90]>18.2)scape.reduceFar();latest=[];}}
    carry+=Math.min(ms/1000,.16);while(carry>=1/60){step(1/60);carry-=1/60;}draw();
  });
}
run().catch(err=>{console.error(err);loading.className='loading failure';loading.textContent='The aquarium could not open. '+(err instanceof Error?err.message:String(err));});
