import * as T from 'three';
import './style.css';
import {resetRipples,waveClock,waterSwitch} from './waves';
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
import {motionShadows} from './motion-shadows';
import {ageingDetails,algae} from './algae';
import {roomLight} from './room-light';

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
  const environment=studioEnvironment(renderer,scene),camera=new T.PerspectiveCamera(24,innerWidth/innerHeight,.095,6200);
  const lights=lighting(scene,lite),house=housing(scene),apartment=roomLight(renderer,house.group);
  const [data,skins]=await assets,scape=addScape(scene,data,lite,query.get('debug')==='plants'),life=new AquariumLife(scene,data,scape,skins,lite),rig=new Cameras(camera,life,capture);
  const shadows=lite?undefined:motionShadows(renderer,lights.led,[...scape.moving,...life.batches.flatMap(({low,high})=>[low.mesh,high.mesh])]);
  const pipeline=optics(renderer,scene,house,lite,capture,shadows);
  const setDetailAge=ageingDetails(scene,scape);setDetailAge(algae.value);house.algae(algae.value);
  function setAlgae(value:number){
    if(!Number.isFinite(value))return;
    algae.value=T.MathUtils.clamp(value*.01,0,1);setDetailAge(algae.value);house.algae(algae.value);
    if(fixed)draw();
  }
  const sound=new WaterSound(),fx=effects(scene,life,sound);
  let mode='Day',n=0,e=0,fromN=0,fromE=0,blend=3,fixed=capture,elapsed=0;
  const dayReflection=new T.Color(.145,.140,.125),nightReflection=new T.Color(.018,.030,.055);
  const weights:[number,number]=[0,0];
  const roomState={hour:13,dark:0,warm:0,rain:0,clouds:0,sun:0,ray:new T.Vector3(.80,-.19,-.56).normalize(),lamp:0,tank:1,moon:0};
  const illuminate=()=>{lights.illuminate(n,e);house.illuminate(n,e);scene.environmentIntensity=.40*(1-.68*n);(scene.background as T.Color).copy(dayReflection).lerp(nightReflection,n);apartment.update(roomState,elapsed,0);};
  const chooseLight=(name:string,snap=false)=>{if(!['Day','Evening','Night','Auto'].includes(name))return;fromN=n;fromE=e;blend=snap?3:0;mode=name;if(snap){[n,e]=modeWeights(mode,life.time,weights);illuminate();}};
  const ui=interfaceUI(root,rig,life,sound,()=>mode,chooseLight,gpu,()=>Math.round(algae.value*100),setAlgae);bindTank(canvas,rig,life,fx,sound,ui);
  if(!capture)ui.thumbs(await makeThumbnails(renderer,life.batches.map(b=>b.high),environment.texture));
  function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();pipeline.resize(innerWidth,innerHeight,capture||lite?1:Math.min(1.5,devicePixelRatio));rig.update(0,true);}
  resize();
  let audit:{camera:number;fish:number[];samples:number}|null=null,auditTick=0;
  function step(dt:number){
    blend=Math.min(3,blend+dt);const f=blend/3,sm=f*f*(3-2*f),w=modeWeights(mode,life.time,weights);
    n=T.MathUtils.lerp(fromN,w[0],sm);e=T.MathUtils.lerp(fromE,w[1],sm);illuminate();
    life.step(dt,rig.inside?camera.position:undefined);rig.update(dt);elapsed+=dt;clock.value=waveClock.value=life.time;
    if(audit&&++auditTick%3===0){audit.samples++;if(rig.inside)audit.camera=Math.min(audit.camera,life.field.at(camera.position.x,camera.position.y,camera.position.z));life.inspectClearance(audit.fish);}
  }
  function draw(){camera.updateMatrixWorld();apartment.visible(camera);life.render(camera,rig.follow);fx.draw(life.time);pipeline.draw(camera,rig.inside,rig.focusDistance,rig.ripple);}
  let last=performance.now(),sampleCount=0,nextFps=last,fpsMs=0,fpsFrames=0;
  const samples=new Float64Array(4096),cpuSamples=new Float64Array(samples.length);
  function readSamples(buffer:Float64Array){const length=Math.min(sampleCount,buffer.length),start=sampleCount-length;return Array.from({length},(_,i)=>buffer[(start+i)%buffer.length]);}
  function reset(){const id=rig.follow?[rig.follow.kind,rig.follow.index]:null;life.reset();resetRipples();if(id)rig.follow=life.groups[id[0]][id[1]];elapsed=0;clock.value=waveClock.value=0;}
  function setTime(t:number){
    if(!Number.isFinite(t)||t<0)return;fixed=true;const name=mode;
    if(t<life.time-.00001||t===0){reset();chooseLight(name,true);}
    for(let i=0,count=Math.floor((t-life.time)*30+.000001);i<count;i++)step(1/30);
    if(t-life.time>.000001)step(t-life.time);rig.update(0,true);draw();
  }
  const api={
    ready:true,gpu,lite,firstFrameMs:0,
    setTime,advance:(dt:number)=>setTime(life.time+dt),resume:()=>{fixed=false;last=performance.now();},freeze:()=>{fixed=true;},
    orbit:(yaw:number,pitch:number,zoom?:number)=>{rig.orbit(yaw,pitch,zoom);ui.sync();draw();},
    plantAudit:()=>structuredClone(data.plants.audit),
    algae:(value:number)=>setAlgae(value),
    ...(capture?{nonFinitePixels:pipeline.nonFinitePixels,waterFrame:(time:number)=>{waveClock.value=time;draw();},
      waterProof:()=>{reset();waterSwitch.value=1;chooseLight('Day',true);rig.photo('school-inside');setTime(4);return pipeline.waterProof();}}:{}),
    tankBox:()=>rig.tankBox(canvas.width,canvas.height),
    photo:(name:string)=>{waterSwitch.value=name==='water-off'?0:1;if(name==='water-on'||name==='water-off')name='school-inside';if(name==='night')chooseLight('Night',true);else chooseLight('Day',true);rig.photo(name);if(name==='feed-frenzy')fx.feed(4,6);ui.sync();draw();},
    light:(name:string,snap=false)=>{chooseLight(name,snap);ui.sync();draw();},
    feed:(x=0,z=6)=>{fx.feed(x,z);draw();},tap:(x=0,y=22)=>{fx.tap(new T.Vector3(x,y,22));draw();},
    view:(name:string,id='cardinal-tetra',index=0)=>{if(name==='Tank')rig.tank(true);else if(name==='Follow'){const g=life.groups[speciesIndex(id)];rig.followFish(g[index%g.length],true);}else{rig.swim(true);if(name==='Glide')rig.setGlide(true);}ui.sync();draw();},
    resetSamples:()=>{sampleCount=0;},samples:()=>readSamples(samples),cpuSamples:()=>readSamples(cpuSamples),
    beginAudit:()=>{audit={camera:99,fish:[99,99,99,99,99],samples:0};auditTick=0;},
    endAudit:()=>{const result=audit;audit=null;return result;},
    stats:()=>({gpu,mode:rig.mode,glide:rig.glide,lighting:mode,algae:Math.round(algae.value*100),lightBlend:[n,e],time:life.time,elapsed,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,instances:scape.counts,animals:life.animals.length,flakes:life.flakes.filter(f=>!f.gone).length,position:camera.position.toArray(),clearance:rig.inside?life.field.at(camera.position.x,camera.position.y,camera.position.z):null,fishMargins:life.animals.filter(a=>a.kind<5).map(a=>life.field.at(a.p.x,a.p.y,a.p.z)),fishPhases:life.animals.map(a=>a.phase)})
  };
  illuminate();if(capture)rig.photo('front-wide');
  await apartment.prepare();await pipeline.prepare(camera);draw();
  api.firstFrameMs=Math.round(performance.now());Object.assign(window,{__aq:api});
  loading.classList.add('ready');setTimeout(()=>loading.remove(),600);
  window.addEventListener('resize',()=>{resize();draw();});
  last=performance.now();renderer.setAnimationLoop((now:number)=>{
    const ms=now-last;last=now;if(fixed||ms<=0)return;
    const began=performance.now();step(Math.min(ms/1000,.05));draw();
    const index=sampleCount++%samples.length;samples[index]=ms;cpuSamples[index]=performance.now()-began;
    fpsMs+=ms;fpsFrames++;
    if(now>=nextFps){ui.fps(Math.round(fpsFrames*1000/fpsMs));fpsMs=0;fpsFrames=0;nextFps=now+600;}
  });
}
run().catch(err=>{console.error(err);loading.className='loading failure';loading.textContent='The aquarium could not open. '+(err instanceof Error?err.message:String(err));});
