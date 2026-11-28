import { chromium } from 'playwright-core';
import { copyFile,mkdir,writeFile } from 'node:fs/promises';
import path from 'node:path';

const [task='wide',address='http://127.0.0.1:4100',adapterLuid]=process.argv.slice(2);
const integrated=task==='p12-speed-iris'||task==='p12-speed-default'||task.endsWith('-iris')||task==='p2-adapter';
const discrete=task==='p12-speed-rtx'||task==='p2-speed-rtx'||task==='p2-profile-rtx';
const ids=['cardinal-tetra','harlequin-rasbora','glass-catfish','honey-gourami','corydoras','amano-shrimp'];
for(const dir of ['stills','qa/fish','qa/live','qa/crops','qa/.work'])await mkdir(dir,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.AQUARIUM_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...(integrated?[]:['--force_high_performance_gpu']),
    ...(integrated&&adapterLuid?['--use-adapter-luid='+adapterLuid]:[]),'--disable-background-timer-throttling','--disable-renderer-backgrounding']
});
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:discrete?1.5:1,
  ...(task==='p2-live'?{reducedMotion:'reduce'}:{})});
page.setDefaultTimeout(30000);
const errors=[],failed=[],warnings=[];
page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.log('BROWSER ERROR',msg.text().slice(0,2300));}else if(msg.type()==='warning'&&warnings.length<16)warnings.push(msg.text());});
page.on('pageerror',err=>{errors.push(String(err));console.log('PAGE ERROR',String(err));});
page.on('requestfailed',req=>failed.push(req.url()+' '+req.failure()?.errorText));
page.on('response',resp=>{if(resp.status()>=400)failed.push(resp.status()+' '+resp.url());});
const out={task,errors,failed,warnings};
const json=async(name,obj)=>writeFile(name,JSON.stringify(obj,null,2));
const shot=async file=>{await page.screenshot({path:file,timeout:45000});};
async function open(query,studio=false){
  await page.goto(address+'/'+query,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(studio?()=>window.__studio?.ready:()=>window.__aq?.ready,null,{timeout:95000});
  out.gpu=await page.evaluate(()=>window.__aq?.gpu??window.__studio.gpu);console.log('GPU',out.gpu);
  if(!studio){out.firstFrameMs=await page.evaluate(()=>window.__aq.firstFrameMs);await page.waitForTimeout(250);}
  if(errors.length||failed.length)throw Error('The page reported errors during startup');
}
const photo=name=>page.evaluate(name=>window.__aq.photo(name),name);
const at=t=>page.evaluate(t=>window.__aq.setTime(t),t);
const stats=()=>page.evaluate(()=>window.__aq.stats());
const view=(name,id,index=0)=>page.evaluate(([name,id,index])=>window.__aq.view(name,id,index),[name,id,index]);
const orbit=(yaw,pitch,zoom)=>page.evaluate(([y,p,z])=>window.__aq.orbit(y,p,z),[yaw,pitch,zoom]);
const setAlgae=value=>page.evaluate(value=>window.__aq.algae(value),value);
const btn=name=>page.getByRole('button',{name,exact:true});
const profilePause=ms=>page.waitForTimeout(ms);
const setWeather=weather=>page.evaluate(mode=>__aq.setWeather(mode),weather);
async function p2Profile(loaded=false){
  if(!loaded)await open('?profile=1');
  if(integrated&&!/iris.*xe/i.test(out.gpu)||discrete&&!/RTX 4070 Laptop/i.test(out.gpu))throw Error('The requested GPU is not active');
  out.timings={};
  const support=await page.evaluate(()=>__aq.gpuProfile.supported);
  const percentile=(samples,p)=>samples[Math.max(0,Math.ceil(p*samples.length)-1)];
  async function interval(ms){
    await page.evaluate(()=>__aq.resetSamples());await profilePause(ms);
    return await page.evaluate(()=>__aq.samples().sort((a,b)=>a-b));
  }
  for(const label of ['Tank','Glide','Follow','Room','Day-lapse','Calm']){
    await page.evaluate(()=>{__aq.calm(false);__aq.setWeather('clear');});
    await at(label==='Day-lapse'?'15:15':'13:00');
    await view(label==='Day-lapse'||label==='Calm'?'Tank':label,'harlequin-rasbora');
    if(label==='Tank')await orbit(0,7,1.08);
    await profilePause(300);
    await page.evaluate(()=>__aq.gpuProfile.start());
    if(label==='Day-lapse')await page.evaluate(()=>__aq.dayLapse());
    if(label==='Calm')await page.evaluate(()=>__aq.calm(true));
    if(support){
      await profilePause(label==='Calm'?3500:5500);
      out.timings[label]=await page.evaluate(()=>__aq.gpuProfile.read());
    }else{
      const baseline=await interval(3000);
      const timings={method:'Change in median presented frame time when the pass is skipped',baselineMs:percentile(baseline,.5),passes:{}};
      for(const pass of ['wave field','moving shadows','scene and room','tank mirrors','suspended particles','light shafts','room ambient','water and display']){
        await page.evaluate(pass=>__aq.gpuProfile.omit(pass),pass);
        const samples=await interval(2100);
        timings.passes[pass]={samples:samples.length,medianMs:+(timings.baselineMs-percentile(samples,.5)).toFixed(3)};
        await page.evaluate(()=>__aq.gpuProfile.omit(null));
      }
      out.timings[label]=timings;
    }
    console.log(label,JSON.stringify(out.timings[label]));
  }
}
async function p2Speed(){
  await open('?profile=1');
  out.adapterMatches=integrated?/iris.*xe/i.test(out.gpu):/RTX 4070 Laptop/i.test(out.gpu);
  if(!out.adapterMatches)throw Error('The requested GPU is not active');
  out.display=await page.evaluate(()=>({viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,drawingBuffer:[document.querySelector('canvas').width,document.querySelector('canvas').height],lite:__aq.lite}));
  await setWeather('clear');await at('13:00');
  await page.waitForFunction(()=>__aq.stats().elapsed>21.5,null,{timeout:90000});
  const percentile=(samples,p)=>samples[Math.max(0,Math.ceil(samples.length*p)-1)];
  for(const label of ['Tank','Glide','Follow','Room','Day-lapse']){
    if(label==='Day-lapse'){
      await at('15:40');await view('Tank');await page.evaluate(()=>__aq.dayLapse());
    }else if(label!=='Tank'){
      await view(label,'harlequin-rasbora');
      await page.waitForTimeout(550);
    }
    const first=(await stats()).position;
    await page.evaluate(()=>__aq.resetSamples());
    const start=performance.now();
    await page.waitForTimeout(15000);
    const values=await page.evaluate(()=>({frames:__aq.samples(),cpu:__aq.cpuSamples()})),last=await stats();
    let time=0;
    const worst=Math.max(...values.frames.filter(ms=>(time+=ms)>5000));
    const frame=values.frames.sort((a,b)=>a-b),cpu=values.cpu.sort((a,b)=>a-b);
    out[label]={frames:frame.length,seconds:+((performance.now()-start)/1000).toFixed(3),medianFps:+(1000/percentile(frame,.5)).toFixed(2),
      p95Ms:+percentile(frame,.95).toFixed(2),worstAfter5Ms:+worst.toFixed(2),cpuP95Ms:+percentile(cpu,.95).toFixed(2),cpuWorstMs:+cpu.at(-1).toFixed(2),
      firstPosition:first,lastPosition:last.position,drawCalls:last.drawCalls,triangles:last.triangles};
    console.log(label,JSON.stringify(out[label]));
  }
  await p2Profile(true);
}

async function p2Live(){
  await open('');
  const start=performance.now();
  out.default=await page.evaluate(()=>({live:__aq.stats().live,weather:__aq.stats().weather,tank:__aq.stats().tankLight,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}));
  if(!out.default.live||out.default.weather!=='auto'||out.default.tank!=='Schedule'||!out.default.reduced)throw Error('Wrong default state');
  await btn('Room').click();await page.waitForTimeout(330);
  if((await stats()).mode!=='Room')throw Error('Room did not open');
  await page.mouse.move(908,563);await page.mouse.down();await page.mouse.move(1002,567,{steps:5});await page.mouse.up();
  await btn('Time').click();
  out.presets={};
  for(const [name,hour] of [['Morning',8.5],['Day',13],['Golden',18.5],['Night',23]]){
    await page.locator('[data-light="'+name+'"]').click();
    await page.waitForFunction(hour=>Math.abs(__aq.stats().hour-hour)<.03,hour);
    const s=await stats();out.presets[name]={hour:s.hour,tank:s.tankPower,moon:s.moon};
  }
  out.weather=[];
  for(const label of ['Clear','Clouds','Rain','Auto']){
    await page.locator('[data-weather="'+label+'"]').click();await page.waitForTimeout(550);out.weather.push((await stats()).weather);
  }
  for(const label of ['On','Moon','Off','Schedule']){
    await page.locator('[data-tank-light="'+label+'"]').click();
    if((await stats()).tankLight!==label)throw Error('Tank light control failed for '+label);
  }
  await page.locator('[data-lamp="Off"]').click();await page.locator('[data-lamp="On"]').click();
  await page.locator('#lamp-level').press('ArrowLeft');await page.locator('[data-lamp="Auto"]').click();
  const algae=page.locator('#algae');out.algae=[(await stats()).algae];
  await algae.press('Home');out.algae.push((await stats()).algae);await algae.press('End');out.algae.push((await stats()).algae);
  await algae.press('Home');for(let i=0;i<3;i++)await algae.press('PageUp');for(let i=0;i<5;i++)await algae.press('ArrowRight');
  out.algae.push((await stats()).algae);
  if(out.algae.join(',')!=='35,0,100,35')throw Error('Algae slider failed');
  await btn('Tank').click();await btn('Time').click();await page.locator('[data-lapse]').click();
  const before=await stats();await page.waitForTimeout(2100);const after=await stats();
  out.dayLapse={active:after.lapse,advancedHours:+((after.hour-before.hour+24)%24).toFixed(3)};
  if(!out.dayLapse.active||out.dayLapse.advancedHours<.35)throw Error('Day-lapse did not advance');
  await page.locator('[data-lapse]').click();if(!(await stats()).live)throw Error('Ending day-lapse did not return to Live');
  await page.keyboard.press('Escape');await btn('Sound').click();
  await page.locator('#volume').press('ArrowRight');await page.locator('[data-audio="ambience"]').click();await page.locator('[data-audio="music"]').click();
  out.audio=await page.evaluate(()=>JSON.parse(localStorage.getItem('green-glass-audio')));
  if(out.audio.ambience||!out.audio.music)throw Error('Audio preferences did not persist');
  await page.keyboard.press('Escape');
  await view('Tank');await btn('Feed').click();await page.mouse.click(951,390);await page.keyboard.press('Shift+f');
  out.flakes=(await stats()).flakes;if(!out.flakes)throw Error('Feeding did not spawn flakes');
  await btn('Species').click();await page.locator('[data-species="1"]').click();
  await page.waitForTimeout(1700);if((await stats()).mode!=='Follow')throw Error('Follow did not open');
  await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');
  await orbit(180,15,1);await btn('Swim in').click();await page.waitForTimeout(2100);
  out.clearance=(await stats()).clearance;
  if(out.clearance===null||out.clearance<2)throw Error('Camera failed to clear the back-to-swim entry');
  await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');
  await page.locator('[data-glide]').click();await page.waitForTimeout(1600);
  if(!(await stats()).glide)throw Error('Glide did not turn on');
  await page.keyboard.press('Escape');await btn('Calm').click();await page.waitForTimeout(1400);
  await page.waitForFunction(()=>document.body.classList.contains('calm')&&__aq.stats().mode==='Room');
  await page.mouse.move(400,320);
  if(await page.locator('body').evaluate(el=>el.classList.contains('calm')))throw Error('Pointer input did not exit Calm');
  await page.keyboard.press('f');await page.waitForTimeout(1400);
  if(!await page.locator('body').evaluate(el=>el.classList.contains('calm')))throw Error('F did not start Calm');
  const remaining=Math.max(0,60000-(performance.now()-start));
  await page.waitForTimeout(remaining);
  out.calmBeforeExit=(await stats()).mode;
  await page.keyboard.press('Escape');
  if(await page.locator('body').evaluate(el=>el.classList.contains('calm')))throw Error('Keyboard input did not exit Calm');
  out.seconds=+((performance.now()-start)/1000).toFixed(3);out.end=await stats();
  if(errors.length||failed.length)throw Error('Live run recorded browser errors or failed requests');
  console.log('Live',JSON.stringify({seconds:out.seconds,weather:out.weather,algae:out.algae,errors:errors.length,failed:failed.length,dayLapse:out.dayLapse,calm:out.calmBeforeExit}));
}

async function p2Capture(){
  await open('?capture=1');
  await setWeather('clear');await at('13:00');await wideShots();
  const legacy=[['carpet-close',4],['moss-shrimp',1.1],['follow-rasbora',5],['night',5],['feed-frenzy',3],
    ['surface-under',3.2],['side-glass',2],['rays-motes',4.8],['water-off',4],['water-on',4],
    ['orbit-back',2.2],['orbit-side',2.2],['orbit-top',2.2],['algae-front',2],['algae-close-glass',2],['algae-close-wood',2]];
  out.nonFinite={};
  for(const [name,t] of legacy){
    await at(0);await photo(name);await at(t);await shot('stills/'+name+'.png');
    if(['surface-under','rays-motes','water-on','follow-rasbora'].includes(name))out.nonFinite[name]=await page.evaluate(()=>__aq.nonFinitePixels());
  }
  await copyFile('stills/water-on.png','stills/school-inside.png');
  await at(0);await photo('front-wide');await at(2);
  for(const amount of [0,35,100]){await setAlgae(amount);await shot('qa/.work/p2-algae-'+amount+'.png');}
  await setAlgae(35);
  for(let i=0;i<3;i++){
    await page.evaluate(t=>__aq.waterFrame(t),2+i*.3);await shot('qa/.work/p2-caustics-'+i+'.png');
  }
  await orbit(45,25,1.28);await shot('qa/.work/p2-orbit-045-25.png');
  await orbit(315,35,1.16);await shot('qa/.work/p2-grazing-pane.png');
  for(let i=6;i<=8;i++){
    await at(0);await photo('sweep-inside-0'+i);await at(3.2+.48*i);await shot('qa/.work/p2-inside-0'+i+'.png');
  }
  await at(0);await at(2.7);await view('Follow','glass-catfish',1);await shot('qa/.work/p2-glass-catfish.png');

  out.room={};
  for(const [name,hour,weather,t] of [
    ['room-morning','08:30','clear',3],['room-day','13:00','clear',3],['room-golden','18:30','clear',3],
    ['front-golden','18:30','clear',3],['room-night','23:00','clear',3],['tank-glow-night','20:00','clear',3],
    ['room-rain-dusk','20:00','rain',3.2],
    ['room-rain','16:00','rain',4],['window-rain-close','16:00','rain',5],['window-night-close','23:00','rain',6],
    ['fish-sleep','23:00','clear',2],['pearling-close','17:00','clear',3.5]
  ]){
    await setWeather(weather);await at(hour);await at(0);await photo(name);await at(t);await shot('stills/'+name+'.png');
    const s=await stats();out.room[name]={hour:s.hour,tank:s.tankPower,moon:s.moon,lamp:s.lamp,sun:s.sun,awake:s.awake,pearling:s.pearling,weather:s.weather};
    console.log('Still',name);
  }
  await at(0);await view('Follow','harlequin-rasbora',2);await shot('qa/.work/p2-rasbora-awake.png');
  await at('23:00');await at(0);await view('Follow','harlequin-rasbora',2);await shot('qa/.work/p2-rasbora-sleep.png');
  await at('23:00');await at(0);await view('Follow','corydoras',1);await at(3);await shot('qa/.work/p2-cory-night.png');
  await setWeather('clear');
  for(const hour of ['07:00','10:00','13:00','17:00','19:30','23:00']){
    await at(hour);await at(0);await photo('front-wide');await at(2);
    await shot('qa/.work/p2-day-'+hour.replace(':','')+'.png');
  }
  for(const hour of ['17:24','17:28','17:32']){
    await at(hour);await at(0);await photo('room-golden');await at(2);
    await shot('qa/.work/p2-golden-'+hour.replace(':','')+'.png');
  }
  out.proof=await page.evaluate(()=>__aq.waterProof());
  out.plants=await page.evaluate(()=>__aq.plantAudit());
  await view('Tank');await at('08:00');await page.evaluate(()=>__aq.dayLapse());await at(0);await at(120.1);
  out.dayLapseReturnsLive=(await stats()).live;
  if(!out.dayLapseReturnsLive)throw Error('The complete day-lapse did not return to Live');
  if(errors.length||failed.length)throw Error('Still capture recorded browser errors or failed requests');
  console.log(JSON.stringify({proof:out.proof,plants:out.plants,dayLapseReturnsLive:out.dayLapseReturnsLive}));
}
async function wideShots(){
  out.boxes={};
  for(const name of ['front-wide','three-quarter']){
    await photo(name);await shot('stills/'+name+'.png');
    out.boxes[name]=await page.evaluate(()=>window.__aq.tankBox());console.log(name,out.boxes[name]);
  }
}
async function speedRun(){
  await open('');out.adapterExpected=integrated?'Intel Iris Xe':'NVIDIA RTX 4070 Laptop';
  out.adapterSelection=adapterLuid?'DXGI LUID':discrete?'Phase 1 performance flags':'Default browser routing';
  out.adapterMatches=integrated?/iris.*xe/i.test(out.gpu):/RTX 4070 Laptop/i.test(out.gpu);
  out.display=await page.evaluate(()=>({viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,drawingBuffer:[document.querySelector('canvas').width,document.querySelector('canvas').height],lite:__aq.lite}));
  await page.waitForFunction(()=>__aq.stats().elapsed>21.5,null,{timeout:90000});
  const percentile=(a,p)=>a[Math.min(a.length-1,Math.ceil(a.length*p)-1)];
  for(const label of ['Tank','Glide','Follow']){
    if(label!=='Tank'){await view(label,'harlequin-rasbora');await page.waitForTimeout(500);}
    const first=(await stats()).position,start=performance.now();
    await page.evaluate(()=>__aq.resetSamples());await page.waitForTimeout(15000);
    const raw=await page.evaluate(()=>({frame:__aq.samples(),cpu:__aq.cpuSamples()}));
    let elapsed=0;const after=raw.frame.filter(ms=>(elapsed+=ms)>5000);
    const frames=raw.frame.sort((a,b)=>a-b),cpu=raw.cpu.sort((a,b)=>a-b);
    const frame=await stats();
    out[label]={frames:frames.length,seconds:+((performance.now()-start)/1000).toFixed(3),
      medianFps:+(1000/percentile(frames,.5)).toFixed(2),p95Ms:+percentile(frames,.95).toFixed(2),
      worstAfter5Ms:+Math.max(...after).toFixed(2),cpuP95Ms:+percentile(cpu,.95).toFixed(2),cpuWorstMs:+cpu.at(-1).toFixed(2),
      firstPosition:first,lastPosition:frame.position,drawCalls:frame.drawCalls,triangles:frame.triangles};
    console.log(label,JSON.stringify(out[label]));
  }
  if(integrated&&out.adapterMatches){
    await btn('Controls').click();out.gpuPanel=await page.locator('#panel').innerText();
    await page.locator('#panel').screenshot({path:'qa/crops/p12-iris-controls.png'});
  }
}
async function liveRun(){
  await open('');const start=Date.now();
  await btn('Controls').click();await page.waitForFunction(()=>Number(document.querySelector('[data-fps]').value.split(' ')[0])>0);
  out.fpsReadout=await page.locator('[data-fps]').innerText();await page.keyboard.press('Escape');
  const positions=[(await stats()).position];
  await page.mouse.move(230,540);await page.mouse.down();
  for(let i=1;i<=18;i++){
    await page.mouse.move(230+i*77,540);await page.waitForTimeout(54);positions.push((await stats()).position);
  }
  await page.mouse.up();await page.waitForTimeout(600);positions.push((await stats()).position);
  const angle=p=>Math.atan2(p[0],p[2]);let radians=0;
  for(let i=1;i<positions.length;i++){
    const d=angle(positions[i])-angle(positions[i-1]);radians+=Math.atan2(Math.sin(d),Math.cos(d));
  }
  out.orbitDegrees=+(Math.abs(radians)*180/Math.PI).toFixed(2);
  const beforePan=(await stats()).position;
  await page.mouse.move(900,540);await page.mouse.down({button:'right'});await page.mouse.move(1060,610,{steps:6});await page.mouse.up({button:'right'});
  await page.waitForTimeout(460);out.panChanged=(await stats()).position.some((v,i)=>Math.abs(v-beforePan[i])>1);
  await page.mouse.wheel(0,-5100);await page.waitForTimeout(900);positions.push((await stats()).position);
  out.exteriorClear=positions.every(([x,y,z])=>Math.abs(x)>46.5||Math.abs(z)>24||y>52.4||y< -71);
  if(out.orbitDegrees<360||!out.panChanged||!out.exteriorClear)throw Error('Orbit, pan or cabinet clearance check failed');
  await orbit(0,1,1);
  await btn('Feed').click();await page.mouse.click(935,260);await page.keyboard.press('f');
  out.flakes=(await stats()).flakes;await page.mouse.click(535,325);
  await btn('Species').click();await page.locator('[data-species="1"]').click();await page.waitForTimeout(1500);
  await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');
  await btn('Light').click();const slider=page.locator('#algae');
  out.algae=[(await stats()).algae];await slider.press('Home');out.algae.push((await stats()).algae);
  await slider.press('End');out.algae.push((await stats()).algae);
  await slider.press('Home');for(let i=0;i<3;i++)await slider.press('PageUp');for(let i=0;i<5;i++)await slider.press('ArrowRight');
  out.algae.push((await stats()).algae);
  if(out.algae.join(',')!=='35,0,100,35')throw Error('Algae slider failed '+out.algae.join(','));
  for(const state of ['Evening','Night','Auto','Day']){await page.locator('button[data-light="'+state+'"]').click();await page.waitForTimeout(600);}
  await page.keyboard.press('Escape');await btn('Sound').click();await page.locator('#volume').press('ArrowRight');
  await page.locator('[data-mute]').click();await page.locator('[data-mute]').click();await page.keyboard.press('Escape');
  await orbit(180,15,1);await btn('Swim in').click();await page.waitForTimeout(2700);out.entryClearance=(await stats()).clearance;
  if(out.entryClearance===null||out.entryClearance<2)throw Error('Rear-to-swim transition clearance check failed');
  await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');await page.keyboard.press('q');await page.keyboard.press('e');
  await page.mouse.move(960,540);await page.mouse.down();await page.mouse.move(1006,548,{steps:4});await page.mouse.up();await page.mouse.wheel(0,90);
  await page.locator('[data-glide]').click();await page.waitForTimeout(10000);await page.keyboard.press('Escape');
  await btn('Follow').click();await page.waitForTimeout(9000);await page.keyboard.press('Escape');
  await btn('Tank').click();
  await page.waitForTimeout(Math.max(0,60000-(Date.now()-start)));
  out.seconds=+(Date.now()-start)/1000;out.end=await stats();out.closed=await page.locator('#panel').isHidden();
  console.log('Live',JSON.stringify({seconds:out.seconds,orbitDegrees:out.orbitDegrees,algae:out.algae,entryClearance:out.entryClearance,errors:errors.length,failed:failed.length}));
}
async function run(){
  if(task==='p2-adapter'){
    out.adapterLuid=adapterLuid;
    Object.assign(out,await page.evaluate(()=>{
      const gl=document.createElement('canvas').getContext('webgl2'),adapter=gl?.getExtension('WEBGL_debug_renderer_info');
      return {gpu:adapter?gl.getParameter(adapter.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER),timer:!!gl?.getExtension('EXT_disjoint_timer_query_webgl2')};
    }));
    console.log(out.adapterLuid,out.gpu,out.timer);
  }else if(task==='p2-fish-detail'){
    await open('?capture=1');
    await setWeather('clear');await at('13:00');await at(0);
    await view('Follow','glass-catfish',0);await shot('qa/.work/p2-glass-catfish-aquarium.png');
    await at('20:00');await orbit(0,-6,1.95);await at(3.0);
    await shot('qa/.work/p2-ceiling-night.png');
    await page.setViewportSize({width:1200,height:800});
    await open('?studio=fish&sheet=1',true);
    const panel=page.locator('[data-species="glass-catfish"]');
    const image=await panel.getByAltText('Side model view').getAttribute('src');
    if(!image?.startsWith('data:image/png;base64,'))throw Error('The fish studio did not render the side image');
    await writeFile('qa/crops/p2-09-catfish-study.png',Buffer.from(image.split(',')[1],'base64'));
    await panel.screenshot({path:'qa/fish/glass-catfish.png'});
    if(errors.length||failed.length)throw Error('Fish studio recorded errors');
  }else if(task==='p2-room'){
    await open('?capture=1&view=room&time=20%3A00&weather=rain');
    await at(3.2);await shot('qa/.work/p2-bay-rain-dusk.png');
    out.rainDusk=await stats();
    await setWeather('clear');await at('13:00');await photo('room-morning');
    await shot('qa/.work/p2-bay-room-day.png');
    await photo('room-day');await shot('qa/.work/p2-bay-overview.png');
    await at('18:30');await photo('room-golden');await shot('qa/.work/p2-bay-golden.png');
    if(errors.length||failed.length)throw Error('The apartment preview reported browser errors or failed requests');
    console.log(JSON.stringify({ready:out.firstFrameMs,weather:out.rainDusk.weather,hour:out.rainDusk.hour,tank:out.rainDusk.tankPower,lamp:out.rainDusk.lamp}));
  }else if(task==='p2-baseline'){
    await open('?capture=1');await at(2);await orbit(45,25,1.28);await shot('qa/.work/p12-orbit-045-25.png');
  }else if(task==='p2-capture'){
    await p2Capture();
  }else if(task==='p2-live'){
    await p2Live();
  }else if(task.startsWith('p2-speed')){
    await p2Speed();
  }else if(task.startsWith('p2-profile')){
    await p2Profile();
  }else if(task==='p2-preview'||task==='p2-wide'){
    await open('?capture=1');
    if(task==='p2-wide'){
      await at('13:00');await wideShots();
      out.plants=await page.evaluate(()=>__aq.plantAudit());
      out.proof=await page.evaluate(()=>__aq.waterProof());
      console.log(JSON.stringify({plants:out.plants,proof:out.proof}));
    }
    for(const [name,hour] of [['room-morning','08:30'],['room-golden','18:30'],['room-night','23:00'],['room-day','13:00'],['window-night-close','23:00'],['room-rain','16:00'],['window-rain-close','16:00']]){
      await page.evaluate(mode=>__aq.setWeather(mode),name.endsWith('rain')||name.includes('rain-')?'rain':'clear');
      await at(hour);await photo(name);await shot('qa/.work/p2-preview-'+name+'.png');
      console.log(name,JSON.stringify(await page.evaluate(()=>{const s=__aq.stats();return {hour:s.hour,position:s.position,tank:s.tankPower,lamp:s.lamp};})));
    }
  }else if(task==='wide'||task==='p12-wide'){
    await open('?capture=1');await wideShots();
    out.frame=await stats();
  }else if(integrated||discrete){
    await speedRun();
  }else if(task==='p12-live'){
    await liveRun();
  }else if(task==='p12-capture'){
    await open('?capture=1');await wideShots();out.nonFinite={};
    for(const [name,t] of [['carpet-close',4],['moss-shrimp',1.1],['follow-rasbora',5],['night',5],['feed-frenzy',3],
      ['surface-under',3.2],['side-glass',2],['rays-motes',4.8],['water-off',4],['water-on',4],
      ['orbit-back',2.2],['orbit-side',2.2],['orbit-top',2.2],['algae-front',2],['algae-close-glass',2],['algae-close-wood',2]]){
      await at(0);await photo(name);await at(t);await shot('stills/'+name+'.png');
      if(['surface-under','rays-motes','water-on','follow-rasbora'].includes(name))out.nonFinite[name]=await page.evaluate(()=>__aq.nonFinitePixels());
    }
    await copyFile('stills/water-on.png','stills/school-inside.png');
    out.proof=await page.evaluate(()=>__aq.waterProof());out.plants=await page.evaluate(()=>__aq.plantAudit());
    console.log(JSON.stringify({proof:out.proof,plants:out.plants,nonFinite:out.nonFinite}));
    await at(0);await photo('front-wide');await at(2);
    for(const amount of [0,35,100]){await setAlgae(amount);await shot('qa/.work/p12-algae-'+amount+'.png');}
    await setAlgae(35);
    for(let i=0;i<3;i++){
      await page.evaluate(time=>__aq.waterFrame(time),2+i*.3);
      await shot('qa/crops/p12-caustics-frame-'+(i+1)+'.png');
    }
    await photo('side-glass');await shot('qa/.work/p12-side-live.png');
    await orbit(0,-6,1.95);await shot('qa/crops/p12-ceiling.png');
  }else if(task==='p12-detail'){
    await open('?capture=1');out.nonFinite={};
    for(const [name,time,filename] of [['sweep-inside-07',6.56,'qa/sweep/inside-07.png'],
      ['surface-under',3.2,'stills/surface-under.png'],['algae-close-wood',2,'stills/algae-close-wood.png']]){
      await at(0);await photo(name);await at(time);await shot(filename);
      out.nonFinite[name]=await page.evaluate(()=>__aq.nonFinitePixels());
    }
    out.proof=await page.evaluate(()=>__aq.waterProof());
  }else if(task==='p12-sweep'){
    await mkdir('qa/sweep',{recursive:true});await open('?capture=1');out.shots=[];
    for(const pitch of [5,35])for(let yaw=0;yaw<360;yaw+=45){
      await orbit(yaw,pitch,1.16);await at(2.2);
      const filename='orbit-'+String(yaw).padStart(3,'0')+'-'+String(pitch).padStart(2,'0')+'.png';
      await shot('qa/sweep/'+filename);out.shots.push({filename,yaw,pitch,position:(await stats()).position});
    }
    for(let i=1;i<=8;i++){
      const name='sweep-inside-'+String(i).padStart(2,'0');await photo(name);await at(3.2+.48*i);
      const frame=await stats(),filename=name.replace('sweep-','')+'.png';
      await shot('qa/sweep/'+filename);out.shots.push({filename,position:frame.position,clearance:frame.clearance});
    }
    console.log('Sweep',out.shots.length,'clearance',out.shots.slice(16).map(s=>s.clearance.toFixed(2)));
  }else if(task==='carpet'){
    await open('?capture=1');await at(0);await photo('carpet-close');await at(4);await shot('stills/carpet-close.png');
  }else if(task==='stills'){
    await open('?capture=1');
    for(const [name,t] of [['carpet-close',4],['moss-shrimp',1.1],['school-inside',4],['follow-rasbora',5],['night',5]]){
      await at(0);await photo(name);await at(t);await shot('stills/'+name+'.png');console.log(name);
    }
    await at(0);await photo('feed-frenzy');await at(3);await shot('stills/feed-frenzy.png');
    for(const id of ids){await view('Follow',id);await shot('qa/.work/follow-'+id+'.png');}
  }else if(task==='water'){
    await open('?capture=1');out.nonFinite={};
    for(const [name,t] of [['surface-under',3.2],['side-glass',2],['rays-motes',4.8]]){
      await at(0);await photo(name);await at(t);await shot('stills/'+name+'.png');
      if(['surface-under','rays-motes','water-on'].includes(name))out.nonFinite[name]=await page.evaluate(()=>window.__aq.nonFinitePixels());
    }
    await at(0);await photo('school-inside');await at(4);
    await photo('water-off');const dry=await stats();await shot('stills/water-off.png');
    await photo('water-on');const wet=await stats();await shot('stills/water-on.png');
    out.samePose=dry.time===wet.time&&JSON.stringify(dry.position)===JSON.stringify(wet.position)&&JSON.stringify(dry.fishPhases)===JSON.stringify(wet.fishPhases);
    if(!out.samePose)throw Error('Water comparison moved between exposures');
    await copyFile('stills/water-on.png','stills/school-inside.png');
    out.nonFinite['water-on']=await page.evaluate(()=>window.__aq.nonFinitePixels());
    out.proof=await page.evaluate(()=>window.__aq.waterProof());
    await view('Follow','harlequin-rasbora');await at(6);await shot('qa/.work/p11-follow-inside.png');
    out.nonFinite.follow=await page.evaluate(()=>window.__aq.nonFinitePixels());
    await at(0);await view('Swim in');await page.keyboard.down('d');await at(6.6);await page.keyboard.up('d');
    await page.mouse.move(930,540);await page.mouse.down();await page.mouse.move(1005,535,{steps:5});await page.mouse.up();
    await at(6.7);await shot('qa/.work/p11-pane-inside.png');out.grazingCamera=(await stats()).position;
    console.log(JSON.stringify({proof:out.proof,nonFinite:out.nonFinite}));
  }else if(task==='sheets'||task==='p12-sheets'){
    await page.setViewportSize({width:1200,height:800});await open('?studio=fish&sheet=1',true);
    for(const id of ids)await page.locator('[data-species="'+id+'"]').screenshot({path:'qa/fish/'+id+'.png'});
  }else if(task==='strips'||task==='p12-strips'){
    await open('?capture=1');out.clearance={};out.fishCenters={};out.phaseTravel={};
    for(const [name,amount,dt] of [['feed',6,1],['glide',8,2],['follow',4,1]]){
      await at(0);
      if(name==='feed')await photo('feed-frenzy');else if(name==='glide')await photo('glide');else await view('Follow','harlequin-rasbora');
      const clearance=[],fishCenters=[];let firstPhases,lastPhases;
      for(let i=0;i<amount;i++){
        await at(i*dt+.0001);await shot('qa/.work/'+name+'-'+i+'.png');
        const s=await stats();if(s.clearance!==null)clearance.push(s.clearance);fishCenters.push(Math.min(...s.fishMargins));if(!i)firstPhases=s.fishPhases;lastPhases=s.fishPhases;
      }
      out.clearance[name]=clearance;out.fishCenters[name]=fishCenters;
      out.phaseTravel[name]=Math.min(...lastPhases.map((v,i)=>v-firstPhases[i]));
    }
    await at(0);await photo('glide');await page.evaluate(()=>window.__aq.beginAudit());await at(74);
    out.fullTour=await page.evaluate(()=>window.__aq.endAudit());
  }else if(task==='live'||task==='speed'){
    await open('');const wallStart=Date.now();
    const btn=name=>page.getByRole('button',{name,exact:true});
    await page.waitForTimeout(650);await shot('qa/.work/ui.png');
    async function speed(label){
      await page.evaluate(()=>window.__aq.resetSamples());await page.waitForTimeout(15000);
      const values=(await page.evaluate(()=>window.__aq.samples())).filter(n=>n>0).sort((a,b)=>a-b);
      const median=values[Math.floor((values.length-1)*.5)],p95=values[Math.ceil(values.length*.95)-1];
      out[label]={frames:values.length,medianFps:+(1000/median).toFixed(2),p95Ms:+p95.toFixed(2),frame:await stats()};console.log(label,out[label].medianFps,p95);
    }
    await speed('Tank');
    if(task==='speed'){await view('Glide');await page.waitForTimeout(800);await speed('Glide');await view('Follow','harlequin-rasbora');await page.waitForTimeout(750);await speed('Follow');return;}
    await btn('Controls').click();await page.keyboard.press('Escape');
    await btn('Feed').click();await page.mouse.click(955,243);await page.keyboard.press('f');await page.mouse.click(605,325);
    await btn('Species').click();await page.locator('[data-species="1"]').click();await page.waitForTimeout(1400);
    await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');
    await btn('Light').click();
    for(const state of ['Evening','Night','Auto','Day']){await page.locator('button[data-light="'+state+'"]').click();await page.waitForTimeout(740);}
    await page.keyboard.press('Escape');await btn('Sound').click();await page.locator('#volume').focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');
    await page.locator('[data-mute]').click();await page.locator('[data-mute]').click();await page.keyboard.press('Escape');
    await btn('Swim in').click();await page.waitForTimeout(1350);
    await page.keyboard.down('w');await page.waitForTimeout(450);await page.keyboard.up('w');await page.keyboard.press('q');await page.keyboard.press('e');
    await page.mouse.move(960,540);await page.mouse.down();await page.mouse.move(1006,548,{steps:3});await page.mouse.up();await page.mouse.wheel(0,90);
    await page.locator('[data-glide]').click();await speed('Glide');await page.keyboard.press('Escape');
    await btn('Follow').click();await page.waitForTimeout(1400);await speed('Follow');await page.keyboard.press('Escape');
    await btn('Species').click();await shot('qa/.work/drawer.png');await page.keyboard.press('Escape');
    const feedButton=btn('Feed');out.hoverBefore=await feedButton.evaluate(el=>getComputedStyle(el).backgroundColor);
    await feedButton.hover();await page.waitForTimeout(190);out.hoverAfter=await feedButton.evaluate(el=>getComputedStyle(el).backgroundColor);
    await shot('qa/.work/hover.png');await page.mouse.down();await page.waitForTimeout(160);out.pressedTransform=await feedButton.evaluate(el=>getComputedStyle(el).transform);
    await shot('qa/.work/press.png');await page.mouse.up();await page.keyboard.press('Escape');await page.mouse.move(44,200);
    const remaining=Math.max(0,60000-(Date.now()-wallStart));await page.waitForTimeout(remaining);
    out.seconds=(Date.now()-wallStart)/1000;out.end=await stats();out.closed=await page.locator('#panel').isHidden();
    if(!errors.length&&!failed.length&&out.Follow){const {gpu,firstFrameMs,Tank,Glide,Follow}=out;await json('qa/speed.json',{task:'speed',gpu,firstFrameMs,errors,failed,warnings,Tank,Glide,Follow});}
  }else throw new Error('Unknown QA task '+task);
}
try{await run();}catch(err){out.failure=String(err);console.error(out.failure);console.log('TEXT',(await page.locator('body').innerText().catch(()=>'' )).slice(0,700));await shot('qa/.work/error-'+task+'.png').catch(()=>{});process.exitCode=1;}
finally{await json(path.join(['p2-preview','p2-adapter','p2-baseline','p2-room'].includes(task)?'qa/.work':'qa',task+'.json'),out);await browser.close();}
