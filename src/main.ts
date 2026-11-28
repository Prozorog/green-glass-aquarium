import * as T from 'three';
import './style.css';
import {resetRipples,setCrossings,waveClock,waterSwitch,pearlingPower,resting} from './waves';
import {WorldData} from './shared';
import {clock,evening,lighting,night} from './lighting';
import {housing} from './housing';
import {addScape} from './scape-view';
import {AquariumLife} from './life';
import {Cameras} from './camera';
import {createRenderer,optics,studioEnvironment} from './optics';
import {bindTank,effects} from './interactions';
import {WaterSound} from './sound';
import {interfaceUI} from './ui';
import {fishStudio,makeThumbnails,skinWorker} from './studio';
import {species,speciesIndex} from './animals/catalog';
import {motionShadows} from './motion-shadows';
import {ageingDetails,algae} from './algae';
import {roomLight} from './room-light';
import {ApartmentDay,readHour,TankMode,timeLabel} from './day';
import {pearling} from './pearling';
import {WindowWeather,WeatherMode,weatherModes} from './weather';
import {CalmDirector} from './calm';
import {gpuTimers} from './gpu-timers';

const query=new URLSearchParams(location.search);
const canvas=document.querySelector<HTMLCanvasElement>('#water')!,root=document.querySelector<HTMLElement>('#interface')!;
const capture=query.get('capture')==='1';if(capture)document.body.classList.add('capture');
// The loading veil is in index.html so the first paint is never blank; it fades once the scene is drawn.
const loading=document.querySelector<HTMLElement>('.loading')??document.body.appendChild(Object.assign(document.createElement('div'),{className:'loading',textContent:'Filling the aquarium'}));
function scenery(){
  // QA captures and the plant debug view need the full plant audit; ordinary visits skip it. Dev builds skip the cache.
  const audit=capture||query.get('debug')==='plants'||query.has('audit'),cache=!import.meta.env.DEV&&!query.has('fresh');
  return new Promise<WorldData>((resolve,reject)=>{const w=new Worker(new URL('./scenery.worker.ts',import.meta.url),{type:'module'});
    w.onmessage=e=>{if(e.data.world)resolve(e.data.world);if(e.data.done)w.terminate();};
    w.onerror=e=>{w.terminate();reject(new Error(e.message||'Scenery worker failed'));};
    w.postMessage({audit,cache,bake:!import.meta.env.DEV||query.has('bake')});});
}
// Startup milestones in ms since navigation, for the load-time checks.
const marks:Record<string,number|string>={};
async function run(){
  if(query.get('studio')==='fish'){await fishStudio(canvas,root,query);loading.remove();return;}
  const assets=Promise.all([scenery(),skinWorker().then(s=>{marks.skins=Math.round(performance.now());return s;})]);
  const {renderer,gpu,lite}=createRenderer(canvas);const scene=new T.Scene();scene.background=new T.Color(0x86867d);
  const timers=gpuTimers(renderer);
  const environment=studioEnvironment(renderer,scene),camera=new T.PerspectiveCamera(24,innerWidth/innerHeight,.095,6200);
  const lights=lighting(scene,lite),house=housing(scene);
  const corner=roomLight();
  const [data,skins]=await assets;setCrossings(data.hard.crossings);marks.assets=Math.round(performance.now());Object.assign(marks,Object.fromEntries(Object.entries(data.timing??{}).map(([k,v])=>['scenery '+k,v])));
  const scape=addScape(scene,data,lite,query.get('debug')==='plants'),life=new AquariumLife(scene,data,scape,skins,lite),rig=new Cameras(camera,life,capture);
  const shadows=lite?undefined:motionShadows(renderer,lights.led,[...scape.moving,...life.batches.flatMap(({low,high})=>[low.mesh,high.mesh])]);
  const pipeline=optics(renderer,scene,house,lite,capture,timers,shadows);
  const pearlDraw=pearling(scene,data.plants.batches);
  const setDetailAge=ageingDetails(scene,scape);setDetailAge(algae.value);house.algae(algae.value);
  function setAlgae(value:number){
    if(!Number.isFinite(value))return;
    algae.value=T.MathUtils.clamp(value*.01,0,1);setDetailAge(algae.value);house.algae(algae.value);
    if(fixed)draw();
  }
  const sound=new WaterSound(),fx=effects(scene,life,sound);
  const day=new ApartmentDay(capture),weather=new WindowWeather();
  if(capture)weather.set('clear');
  const startHour=readHour(query.get('time')??''),startWeather=query.get('weather') as WeatherMode|null;
  const startWide=['room','wide'].includes(query.get('view')?.toLowerCase()??'');
  if(startHour!==undefined)day.time(startHour,'Manual',true);
  if(startWeather&&weatherModes.includes(startWeather))weather.set(startWeather);
  let fixed=capture,elapsed=0,explicitTime=startHour!==undefined;
  const dayReflection=new T.Color(.145,.140,.125),nightReflection=new T.Color(.018,.030,.055);
  function illuminate(dt=0,snap=false,wallDelta=dt){
    const s=day.update(dt,snap,wallDelta);
    weather.update(day.date,s.hour,elapsed,dt,snap);
    s.rain=weather.rain;s.clouds=weather.clouds;s.sun*=(1-weather.rain)*(1-weather.clouds*.92);
    life.rhythm(s.awake,snap);resting.value=1-s.awake;pearlingPower.value=s.pearls;
    corner.update(s,elapsed,dt,snap);
    lights.illuminate(s.tank,s.moon,s.dark,s.warm*.42);
    house.illuminate(s.tank,s.moon,s.dark);
    scene.environmentIntensity=.40*(1-.60*s.dark)*(.70+.30*s.tank);
    (scene.background as T.Color).copy(dayReflection).lerp(nightReflection,s.dark);
    sound.update(s.rain,s.dark,s.hour);
  }
  const chooseLight=(name:string,snap=false)=>{day.choose(name,snap||fixed);if(snap||fixed)illuminate(0,true);};
  const calmClock=document.createElement('time');calmClock.className='calm-clock';document.body.append(calmClock);
  const calm=new CalmDirector(renderer,rig,timers,active=>{
    root.inert=active;document.body.classList.toggle('calm',active);
    if(active){ui.disarm();ui.dismiss();calmClock.textContent=timeLabel(day.hour);}
    ui.sync();
  });
  const startCalm=()=>calm.set(true);
  const ui=interfaceUI(root,rig,life,sound,day,weather,gpu,()=>Math.round(algae.value*100),setAlgae,startCalm);
  bindTank(canvas,rig,life,fx,sound,ui,startCalm);
  if(!capture)ui.thumbs(await makeThumbnails(renderer,life.batches.map(b=>b.high),environment.texture));
  function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();pipeline.resize(innerWidth,innerHeight,capture||lite?1:Math.min(1.5,devicePixelRatio));calm.resize();rig.update(0,true);}
  resize();
  let audit:{camera:number;fish:number[];samples:number}|null=null,auditTick=0;
  function step(dt:number,wallDelta=dt){
    illuminate(dt,false,wallDelta);
    life.step(dt,rig.inside?camera.position:undefined);calm.update(dt);elapsed+=dt;clock.value=waveClock.value=life.time;
    if(audit&&++auditTick%3===0){audit.samples++;if(rig.inside)audit.camera=Math.min(audit.camera,life.field.at(camera.position.x,camera.position.y,camera.position.z));life.inspectClearance(audit.fish);}
  }
  let renderScale=1,frameAverage=16,nextScaleStep=0;
  function draw(){
    pipeline.setScale(renderScale);
    camera.updateMatrixWorld();life.render(camera,rig.follow);fx.draw(life.time);pearlDraw();
    pipeline.draw(camera,rig.inside,rig.focusDistance,rig.ripple);calm.afterDraw(rig.reducedMotion);
  }
  let last=performance.now(),sampleCount=0,nextFps=last,fpsMs=0,fpsFrames=0;
  const samples=new Float64Array(4096),cpuSamples=new Float64Array(samples.length);
  function readSamples(buffer:Float64Array){const length=Math.min(sampleCount,buffer.length),start=sampleCount-length;return Array.from({length},(_,i)=>buffer[(start+i)%buffer.length]);}
  function reset(){const id=rig.follow?[rig.follow.kind,rig.follow.index]:null;life.reset();resetRipples();if(id)rig.follow=life.groups[id[0]][id[1]];elapsed=0;clock.value=waveClock.value=0;}
  function setTime(t:number|string){
    if(typeof t==='string'){
      const hour=readHour(t);if(hour===undefined)return;
      explicitTime=true;day.time(hour,'Manual',true);illuminate(0,true);ui.frame();draw();return;
    }
    if(!Number.isFinite(t)||t<0)return;fixed=true;
    if(t<life.time-.00001||t===0){reset();illuminate(0,true);}
    for(let i=0,count=Math.floor((t-life.time)*30+.000001);i<count;i++)step(1/30);
    if(t-life.time>.000001)step(t-life.time);rig.update(0,true);draw();
  }
  const api={
    ready:true,gpu,lite,firstFrameMs:0,marks,
    setTime,advance:(dt:number)=>setTime(life.time+dt),resume:()=>{fixed=false;last=performance.now();},freeze:()=>{fixed=true;},
    orbit:(yaw:number,pitch:number,zoom?:number)=>{rig.orbit(yaw,pitch,zoom);ui.sync();draw();},
    plantAudit:()=>structuredClone(data.plants.audit),
    algae:(value:number)=>setAlgae(value),
    ...(capture?{nonFinitePixels:pipeline.nonFinitePixels,waterFrame:(time:number)=>{waveClock.value=time;draw();},
      waterProof:()=>{reset();waterSwitch.value=1;day.tank('Schedule');weather.set('clear');chooseLight('Day',true);rig.photo('school-inside');setTime(4);return pipeline.waterProof();}}:{}),
    tankBox:()=>rig.tankBox(canvas.width,canvas.height),
    // Every creature's pixel position and distance from the camera, by species, for QA crops.
    fishOnScreen:()=>{camera.updateMatrixWorld();return life.groups.map(g=>g.map(a=>{const v=a.p.clone().project(camera);return [(v.x+1)*.5*innerWidth,(1-v.y)*.5*innerHeight,camera.position.distanceTo(a.p)];}));},
    project:(points:number[][])=>points.map(([x,y,z])=>{camera.updateMatrixWorld();const v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*.5*innerWidth,(1-v.y)*.5*innerHeight];}),
    photo:(name:string)=>{waterSwitch.value=name==='water-off'?0:1;if(name==='water-on'||name==='water-off')name='school-inside';if(!explicitTime)chooseLight(name==='night'?'Night':'Day',true);else illuminate();rig.photo(name);if(name==='feed-frenzy')fx.feed(4,6);ui.sync();draw();},
    light:(name:string,snap=false)=>{chooseLight(name,snap);ui.sync();draw();},
    setTankLight:(mode:TankMode)=>{day.tank(mode);illuminate(0,fixed);ui.sync();draw();},
    setWeather:(mode:WeatherMode)=>{weather.set(mode);illuminate(0,true);ui.sync();draw();},
    dayLapse:()=>{day.dayLapse();ui.frame();},
    calm:(on:boolean)=>calm.set(on),
    feed:(x=0,z=6)=>{fx.feed(x,z);draw();},tap:(x=0,y=22)=>{fx.tap(new T.Vector3(x,y,22));draw();},
    view:(name:string,id='cardinal-tetra',index=0)=>{if(name==='Tank')rig.tank(true);else if(name==='Room'||name==='Wide')rig.wide(true);else if(name==='Follow'){const g=life.groups[speciesIndex(id)];rig.followFish(g[index%g.length],true);}else{rig.swim(true);if(name==='Glide')rig.setGlide(true);}ui.sync();draw();},
    resetSamples:()=>{sampleCount=0;},samples:()=>readSamples(samples),cpuSamples:()=>readSamples(cpuSamples),
    ...(query.has('profile')?{gpuProfile:{supported:timers.supported,start:timers.start,read:timers.read,omit:timers.omit},
      // Profiling only: list drawable objects with their triangle counts, and hide those whose name matches a pattern.
      parts:()=>{const out:[string,number,boolean][]=[];scene.traverse(o=>{const m=o as T.Mesh;if(!m.geometry)return;const g=m.geometry,count=(m as unknown as T.InstancedMesh).isInstancedMesh?(m as unknown as T.InstancedMesh).count:1;
        out.push([o.name||o.type,Math.round((g.index?g.index.count:g.attributes.position.count)/3*count),o.visible]);});return out;},
      hide:(pattern:string|null)=>{const re=pattern?new RegExp(pattern):null;scene.traverse(o=>{if(!(o as T.Mesh).geometry)return;
        if(o.userData.aqShown===undefined)o.userData.aqShown=o.visible;o.visible=re&&re.test(o.name||o.type)?false:o.userData.aqShown;});}}:{}),
    beginAudit:()=>{audit={camera:99,fish:species.map(()=>99),samples:0};auditTick=0;},
    endAudit:()=>{const result=audit;audit=null;return result;},
    stats:()=>({gpu,renderScale,mode:rig.mode,glide:rig.glide,lighting:day.selection,hour:day.hour,live:day.live,lapse:day.lapse,sunrise:day.sunrise,sunset:day.sunset,tankLight:day.tankMode,tankPower:day.state.tank,moon:day.state.moon,awake:day.state.awake,pearling:day.state.pearls,weather:weather.mode,rain:weather.rain,sun:day.state.sun,algae:Math.round(algae.value*100),lightBlend:[night.value,evening.value],time:life.time,elapsed,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,instances:scape.counts,animals:life.animals.length,flakes:life.flakes.filter(f=>!f.gone).length,position:camera.position.toArray(),clearance:rig.inside?life.field.at(camera.position.x,camera.position.y,camera.position.z):null,fishMargins:life.animals.filter(a=>a.kind<5).map(a=>life.field.at(a.p.x,a.p.y,a.p.z)),fishPhases:life.animals.map(a=>a.phase)})
  };
  illuminate(0,true);if(capture)rig.photo('front-wide');
  marks.built=Math.round(performance.now());
  {const view=camera.layers.mask;camera.layers.enableAll();await Promise.all([pipeline.prepare(camera),calm.prepare()]);camera.layers.mask=view;}marks.compiled=Math.round(performance.now());
  scape.warm(()=>{const view=camera.layers.mask;camera.layers.enableAll();pipeline.renderScene(camera);camera.layers.mask=view;});marks.warmed=Math.round(performance.now());
  rig.wide(true);draw();marks.drawn=Math.round(performance.now());
  if(startWide)rig.wide(true);else if(capture)rig.photo('front-wide');else rig.tank(true);
  draw();ui.sync();marks.redrawn=Math.round(performance.now());
  api.firstFrameMs=Math.round(performance.now());Object.assign(window,{__aq:api});
  loading.classList.add('ready');setTimeout(()=>loading.remove(),1000);
  if(!capture&&day.state.tank<.07)setTimeout(ui.offerLights,550);
  window.addEventListener('resize',()=>{resize();draw();});
  last=performance.now();renderer.setAnimationLoop((now:number)=>{
    const ms=now-last;last=now;if(fixed||ms<=0)return;
    // Lite: the scene's render scale follows the frame time, so the integrated GPU stays at three display
    // refreshes or less (about 48 fps on a 144 Hz panel). It only steps once a second, in 6 % steps, 72–100 %.
    if(lite&&!capture){
      frameAverage+=(Math.min(ms,80)-frameAverage)*.08;
      if(now>nextScaleStep){nextScaleStep=now+1000;
        if(frameAverage>21.2)renderScale=Math.max(.72,renderScale-.06);else if(frameAverage<15.2)renderScale=Math.min(1,renderScale+.06);}
    }
    const began=performance.now();timers.frame();step(Math.min(ms/1000,.05),ms/1000);draw();
    const index=sampleCount++%samples.length;samples[index]=ms;cpuSamples[index]=performance.now()-began;
    fpsMs+=ms;fpsFrames++;
    if(now>=nextFps){
      ui.fps(Math.round(fpsFrames*1000/fpsMs));ui.frame();
      if(calm.active){const time=timeLabel(day.hour);if(calmClock.textContent!==time)calmClock.textContent=time;}
      fpsMs=0;fpsFrames=0;nextFps=now+350;
    }
  });
}
run().catch(err=>{console.error(err);loading.className='loading failure';loading.textContent='The aquarium could not open. '+(err instanceof Error?err.message:String(err));});
