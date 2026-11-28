// Green Glass 2.2 checks. Usage: node tools/qa22.mjs <task> <address> [adapterLuid] [args...]
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';

const [task='look',address='http://127.0.0.1:4100',luidArg='-',...rest]=process.argv.slice(2);
const adapterLuid=luidArg==='-'?'':luidArg;
const integrated=task.endsWith('-iris');
const discrete=task.endsWith('-rtx');
for(const dir of ['stills','qa/fish','qa/crops','qa/.work'])await mkdir(dir,{recursive:true});
const launch=()=>chromium.launch({
  executablePath:process.env.AQUARIUM_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...(integrated?[]:['--force_high_performance_gpu']),
    ...(integrated&&adapterLuid?['--use-adapter-luid='+adapterLuid]:[]),'--disable-background-timer-throttling','--disable-renderer-backgrounding']
});
let browser=await launch();
let context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:discrete?1.5:1});
let page;
const errors=[],failed=[],warnings=[];
function watch(p){
  p.setDefaultTimeout(45000);
  p.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.log('BROWSER ERROR',msg.text().slice(0,2400));}else if(msg.type()==='warning'&&warnings.length<16)warnings.push(msg.text().slice(0,600));});
  p.on('pageerror',err=>{errors.push(String(err));console.log('PAGE ERROR',String(err));});
  p.on('requestfailed',req=>failed.push(req.url()+' '+req.failure()?.errorText));
  p.on('response',resp=>{if(resp.status()>=400)failed.push(resp.status()+' '+resp.url());});
}
page=await context.newPage();watch(page);
const out={task,errors,failed,warnings};
const json=(name,obj)=>writeFile(name,JSON.stringify(obj,null,2));
const shot=file=>page.screenshot({path:file,timeout:60000});
async function open(query,studio=false){
  await page.goto(address+'/'+query,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(studio?()=>window.__studio?.ready:()=>window.__aq?.ready,null,{timeout:120000,polling:250});
  out.gpu=await page.evaluate(()=>window.__aq?.gpu??window.__studio.gpu);console.log('GPU',out.gpu);
  if(!studio){out.firstFrameMs=await page.evaluate(()=>window.__aq.firstFrameMs);await page.waitForTimeout(250);}
  if(errors.length||failed.length)throw Error('The page reported errors during startup');
}
const aq=(fn,arg)=>page.evaluate(fn,arg);
const photo=name=>aq(name=>__aq.photo(name),name);
const at=t=>aq(t=>__aq.setTime(t),t);
const stats=()=>aq(()=>__aq.stats());
const weather=mode=>aq(mode=>__aq.setWeather(mode),mode);

// A look spec is name[,HH:MM][,weather][,seconds]; it writes <dir>/<name>.png. name@tag reuses a shot under another file name.
async function look(dir,specs){
  await open('?capture=1');
  for(const spec of specs){
    const [name,hour='13:00',sky='clear',seconds='2.5']=spec.split(',');
    await weather(sky);await at(hour);await at(0);
    // orbit-YAW-PITCH-ZOOM frames the tank from the outside orbit instead of a named shot.
    const angles=/^orbit-(\d+)-(\d+)(?:-([\d.]+))?$/.exec(name);
    if(angles){const [,y,p,z='1.16']=angles;await aq(()=>__aq.view('Tank'));await aq(([y,p,z])=>__aq.orbit(y,p,z),[+y,+p,+z]);}else await photo(name.split('@')[0]);
    await at(Number(seconds));
    await shot(`${dir}/${name}.png`);
    (out.fish??={})[name]=await aq(()=>__aq.fishOnScreen());await json(`${dir}/fish-on-screen.json`,out.fish);
    (out.boxes??={})[name]=await aq(()=>__aq.tankBox?.());await json(`${dir}/boxes.json`,out.boxes);
    const s=await stats();console.log(name,JSON.stringify({hour:s.hour,position:s.position.map(v=>+v.toFixed(1)),tank:+s.tankPower.toFixed(2),calls:s.drawCalls,triangles:s.triangles}));
  }
}

// Wall regions on the plaster plane z = -34.4, projected into the current Wide frame.
async function wallRegions(peak){
  const rect=(x0,x1,y0,y1)=>[[x0,y0,-34.4],[x1,y0,-34.4],[x1,y1,-34.4],[x0,y1,-34.4]];
  const [px0,px1,py0,py1]=peak??[-16,16,110,121];
  const points=await aq(p=>__aq.project(p),[...rect(px0,px1,py0,py1),...rect(-74,-54,14,34)]);
  const width=1920,height=1080;
  return {peak:points.slice(0,4),beside:points.slice(4,8),corner:[[0,0],[width*.10,0],[width*.10,height*.15],[0,height*.15]]};
}
async function run(){
  if(task.startsWith('look')){
    const [dir,...specs]=rest;await mkdir(dir,{recursive:true});await look(dir,specs);
  }else if(task==='wall'){
    const [dir='qa/.work/wall']=rest;await mkdir(dir,{recursive:true});
    await open('?capture=1');await weather('clear');await at('13:00');await at(0);await photo('wide');await at(2.5);
    await shot(dir+'/wide.png');out.regions=await wallRegions([-16,16,88,97]);await json(dir+'/regions.json',out.regions);
  }else if(task.startsWith('live')){
    // 60 s through every view, both orbit limits, the presets, every weather, Day-lapse, feeding, Follow, Glide and Calm.
    const btn=name=>page.getByRole('button',{name,exact:true});
    await open('');const start=Date.now();
    await btn('Tank').click();await page.waitForTimeout(300);
    // Drag hard against both yaw limits and the top pitch limit; the camera must stay on the front arc.
    const arc=[];const angles=p=>[Math.atan2(p[0],p[2]-0)*180/Math.PI,Math.atan2(p[1]-24,Math.hypot(p[0],p[2]))*180/Math.PI];
    for(const [dx,dy] of [[1,0],[-1,0],[0,1]]){
      await page.mouse.move(960,540);await page.mouse.down();
      for(let i=1;i<=16;i++){await page.mouse.move(960+dx*i*70,540+dy*i*40);await page.waitForTimeout(40);arc.push(angles((await stats()).position));}
      await page.mouse.up();await page.waitForTimeout(900);arc.push(angles((await stats()).position));
    }
    out.orbit={maxYaw:+Math.max(...arc.map(a=>Math.abs(a[0]))).toFixed(2),maxPitch:+Math.max(...arc.map(a=>a[1])).toFixed(2),settledYaw:+arc.at(-1)[0].toFixed(2)};
    if(out.orbit.maxYaw>75.5||out.orbit.maxPitch>70)throw Error('The orbit left the front arc '+JSON.stringify(out.orbit));
    await page.mouse.wheel(0,2400);await page.waitForTimeout(900);out.wheelOut=(await stats()).mode;
    await btn('Wide').click();await page.waitForTimeout(500);if((await stats()).mode!=='Wide')throw Error('Wide did not open');
    await btn('Time').click();out.presets={};
    for(const [name,hour] of [['Morning',8.5],['Day',13],['Golden',18.5],['Night',23]]){
      await page.locator('[data-light="'+name+'"]').click();
      await page.waitForFunction(hour=>Math.abs(__aq.stats().hour-hour)<.03,hour);
      const s=await stats();out.presets[name]={hour:s.hour,tank:+s.tankPower.toFixed(2),moon:+s.moon.toFixed(2)};
    }
    out.weather=[];
    for(const label of ['Clear','Clouds','Rain','Auto']){await page.locator('[data-weather="'+label+'"]').click();await page.waitForTimeout(450);out.weather.push((await stats()).weather);}
    for(const label of ['On','Moon','Off','Schedule']){
      await page.locator('[data-tank-light="'+label+'"]').click();if((await stats()).tankLight!==label)throw Error('Tank light control failed for '+label);
    }
    await page.locator('[data-lapse]').click();const before=await stats();await page.waitForTimeout(2100);const after=await stats();
    out.dayLapse={active:after.lapse,advancedHours:+((after.hour-before.hour+24)%24).toFixed(3)};
    if(!out.dayLapse.active||out.dayLapse.advancedHours<.35)throw Error('Day-lapse did not advance');
    await page.locator('[data-lapse]').click();if(!(await stats()).live)throw Error('Ending day-lapse did not return to Live');
    await page.keyboard.press('Escape');
    await btn('Tank').click();await page.waitForTimeout(400);await btn('Feed').click();await page.mouse.click(951,390);await page.keyboard.press('Shift+f');
    out.flakes=(await stats()).flakes;if(!out.flakes)throw Error('Feeding did not spawn flakes');
    await btn('Species').click();await page.locator('[data-species="6"]').click();
    await page.waitForTimeout(1700);if((await stats()).mode!=='Follow')throw Error('Follow did not open');
    await page.keyboard.press('ArrowRight');await page.waitForTimeout(900);await page.keyboard.press('Escape');
    await btn('Swim in').click();await page.waitForTimeout(2100);out.clearance=(await stats()).clearance;
    if(out.clearance===null||out.clearance<2)throw Error('Camera failed to clear the swim entry');
    await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');
    await page.locator('[data-glide]').click();await page.waitForTimeout(1600);if(!(await stats()).glide)throw Error('Glide did not turn on');
    await page.keyboard.press('Escape');await btn('Calm').click();
    await page.waitForFunction(()=>document.body.classList.contains('calm'));
    await page.waitForTimeout(Math.max(0,60000-(Date.now()-start)));
    out.calmView=(await stats()).mode;await page.keyboard.press('Escape');
    if(await page.locator('body').evaluate(el=>el.classList.contains('calm')))throw Error('Keyboard input did not exit Calm');
    out.seconds=+((Date.now()-start)/1000).toFixed(1);
    console.log('Live',JSON.stringify({seconds:out.seconds,orbit:out.orbit,wheelOut:out.wheelOut,presets:out.presets,weather:out.weather,dayLapse:out.dayLapse,flakes:out.flakes,clearance:out.clearance,calm:out.calmView,errors:errors.length,failed:failed.length}));
    await json('qa/p22-'+task+'.json',out);
  }else if(task==='motion'){
    // Minimum body and fin clearance from plants, wood and stone, per species, over 20 s in Tank and in Glide.
    await open('');out.motion={};
    for(const label of ['Tank','Glide']){
      if(label==='Glide')await aq(()=>__aq.view('Glide'));else await aq(()=>__aq.view('Tank'));
      await page.waitForTimeout(1500);await aq(()=>__aq.beginAudit());await page.waitForTimeout(20000);
      out.motion[label]=await aq(()=>__aq.endAudit());console.log(label,JSON.stringify(out.motion[label]));
    }
    await json('qa/p22-motion.json',out);
  }else if(task==='caustics'){
    // Three water times over the same soil: the caustics should visibly move between them.
    await open('?capture=1');await weather('clear');await at('13:00');await at(0);await photo('front-wide');await at(2.5);
    for(let i=0;i<3;i++){await aq(t=>__aq.waterFrame(t),2+i*.3);await shot('qa/.work/p21-caustics-'+i+'.png');}
  }else if(task.startsWith('counts')){
    await open('?capture=1');const s=await stats();out.instances=s.instances;out.audit=await aq(()=>__aq.plantAudit());
    console.log(JSON.stringify(out.instances));const {offenders,...rest}=out.audit;console.log(JSON.stringify(rest));
    console.log(JSON.stringify(Object.fromEntries(Object.entries(offenders).map(([k,v])=>[k,v.length]))));
    out.water=await aq(()=>__aq.waterProof());console.log('water',JSON.stringify(out.water).slice(0,900));
    await json('qa/p22-'+task+'.json',out);
  }else if(task==='sheets'){
    // Fish studio sheets for every species, written to qa/fish/<id>.png.
    await page.setViewportSize({width:1200,height:800});await open('?studio=fish&sheet=1',true);
    const ids=await page.$$eval('[data-species]',els=>els.map(e=>e.dataset.species));
    for(const id of ids)await page.locator('[data-species="'+id+'"]').screenshot({path:'qa/fish/'+id+'.png'});
    console.log('sheets',ids.join(' '));
  }else if(task.startsWith('speed')){
    // Frame pacing per view: 15 s windows, the worst frame after 5 s and when it happened, plus GPU pass timings.
    await open('?profile=1');
    out.adapterMatches=integrated?/iris.*xe/i.test(out.gpu):discrete?/RTX 4070 Laptop/i.test(out.gpu):true;
    if(!out.adapterMatches)throw Error('The requested GPU is not active');
    out.display=await aq(()=>({viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,drawingBuffer:[document.querySelector('canvas').width,document.querySelector('canvas').height],lite:__aq.lite}));
    await weather('clear');await at('13:00');
    await page.waitForFunction(()=>__aq.stats().elapsed>21.5,null,{timeout:90000});
    const percentile=(a,p)=>a[Math.min(a.length-1,Math.max(0,Math.ceil(a.length*p)-1))];
    const views=rest.length?rest:['Tank','Glide','Follow','Wide','Day-lapse'];
    for(const label of views){
      if(label==='Day-lapse'){await at('15:40');await aq(()=>__aq.view('Tank'));await aq(()=>__aq.dayLapse());}
      else if(label.startsWith('Tank@')){await at(label.slice(5));await aq(()=>__aq.view('Tank'));await page.waitForTimeout(400);}
      else if(label!=='Tank'){await aq(([n])=>__aq.view(n,'harlequin-rasbora',0),[label]);await page.waitForTimeout(550);}
      else await aq(()=>__aq.view('Tank'));
      const supported=await aq(()=>__aq.gpuProfile?.supported);
      if(supported)await aq(()=>__aq.gpuProfile.start());
      await aq(()=>__aq.resetSamples());const start=performance.now();
      if(label==='Tank'){
        // A slow orbit across the full yaw range: centre, +70°, -70° and back over the 15 s window (0.005 rad per pixel).
        await page.mouse.move(960,600);await page.mouse.down();let at=960;
        while(performance.now()-start<14600){const phase=(performance.now()-start)/14600;const x=960-500*Math.sin(phase*2*Math.PI);
          await page.mouse.move(x,600,{steps:2});at=x;await page.waitForTimeout(90);}
        await page.mouse.up();
        out.tankSweepYaw=(await stats()).position;
      }else await page.waitForTimeout(15000);
      const raw=await aq(()=>({frame:__aq.samples(),cpu:__aq.cpuSamples()}));
      let t=0;const long=[];raw.frame.forEach((ms,i)=>{t+=ms;if(t>5000&&ms>40)long.push({at:+(t/1000).toFixed(2),ms:+ms.toFixed(1),cpu:+(raw.cpu[i]??0).toFixed(1)});});
      t=0;const after=raw.frame.filter(ms=>(t+=ms)>5000);
      const frames=[...raw.frame].sort((a,b)=>a-b),cpu=[...raw.cpu].sort((a,b)=>a-b),end=await stats();
      out[label]={frames:frames.length,seconds:+((performance.now()-start)/1000).toFixed(3),medianFps:+(1000/percentile(frames,.5)).toFixed(2),
        p95Ms:+percentile(frames,.95).toFixed(2),worstAfter5Ms:+Math.max(...after).toFixed(2),cpuP95Ms:+percentile(cpu,.95).toFixed(2),cpuWorstMs:+cpu.at(-1).toFixed(2),
        long,drawCalls:end.drawCalls,triangles:end.triangles,gpu:supported?await aq(()=>__aq.gpuProfile.read()):null};
      console.log(label,JSON.stringify({...out[label],gpu:undefined}));
      if(out[label].gpu)console.log('  passes',JSON.stringify(Object.fromEntries(Object.entries(out[label].gpu.passes).filter(([k,v])=>v.medianMs!=null).map(([k,v])=>[k,v.medianMs]))));
    }
    await json('qa/p22-'+task+'.json',out);
  }else if(task.startsWith('cost')){
    // What each named object costs in the scene pass: the median change when it is hidden.
    await open('?profile=1');await weather('clear');await at('13:00');
    const [label='Tank',...patterns]=rest;
    if(label==='Tank')await aq(()=>__aq.view('Tank'));else await aq(([n])=>__aq.view(n,'harlequin-rasbora',0),[label]);
    await page.waitForFunction(()=>__aq.stats().elapsed>12,null,{timeout:90000});
    const parts=await aq(()=>__aq.parts());out.parts=parts;
    const grouped={};for(const [name,tri,vis] of parts)if(vis){grouped[name]=(grouped[name]??0)+tri;}
    console.log('parts',JSON.stringify(Object.entries(grouped).sort((a,b)=>b[1]-a[1]).slice(0,40)));
    const sample=async()=>{await aq(()=>__aq.gpuProfile.start());await page.waitForTimeout(2600);const r=await aq(()=>__aq.gpuProfile.read());return r.passes['scene and corner']?.medianMs;};
    out.base=await sample();console.log('base',out.base);out.cost={};
    for(const names of patterns){const pattern='^('+names.split('+').join('|')+')$';await aq(p=>__aq.hide(p),pattern);await page.waitForTimeout(300);const v=await sample();await aq(()=>__aq.hide(null));await page.waitForTimeout(300);const b=await sample();out.cost[names]=+(b-v).toFixed(2);console.log(names,out.cost[names]);await aq(()=>__aq.hide(null));}
  }else if(task==='ui'){
    // The interface as a visitor sees it: Wide and Tank at 1920 × 1080, two panels, the feed hint, and a phone.
    const [dir='qa/.work/ui']=rest;await mkdir(dir,{recursive:true});
    await open('?');await at('13:00');await page.waitForTimeout(1200);
    await page.click('[data-action="Wide"]');await page.waitForTimeout(1600);await shot(dir+'/wide.png');
    await page.click('[data-action="Tank"]');await page.waitForTimeout(1600);await shot(dir+'/tank.png');
    await page.click('[data-action="Time"]');await page.waitForTimeout(500);await shot(dir+'/time.png');
    await page.click('[data-action="Species"]');await page.waitForTimeout(500);await shot(dir+'/species.png');
    await page.click('[data-action="Species"]');await page.click('[data-action="Feed"]');await page.waitForTimeout(400);await shot(dir+'/feed.png');
    await page.keyboard.press('Escape');await page.waitForTimeout(5200);await shot(dir+'/settled.png');
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(1500);await shot(dir+'/phone.png');
  }else if(task.startsWith('load')){
    // A first visit in a fresh profile, then two return visits in the same profile (its IndexedDB persists).
    out.visits=[];
    for(const visit of ['first','return','return']){
      const begin=Date.now();await page.goto(address+'/',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__aq?.ready,null,{timeout:120000,polling:100});
      const r=await aq(()=>({first:__aq.firstFrameMs,marks:__aq.marks,gpu:__aq.gpu}));out.gpu=r.gpu;
      const stored=await aq(async()=>(await navigator.storage.estimate()).usage);
      out.visits.push({visit,wallMs:Date.now()-begin,firstFrameMs:r.first,storedMB:+(stored/1048576).toFixed(1),marks:r.marks});console.log(visit,JSON.stringify(out.visits.at(-1)));
      await page.waitForTimeout(1500);
    }
    await json('qa/p22-'+task+'.json',out);
  }else throw Error('Unknown task '+task);
  if(errors.length||failed.length)throw Error(`${errors.length} console errors, ${failed.length} failed requests`);
}
try{await run();}
finally{
  await json(`qa/.work/${task}.json`,out).catch(()=>{});
  await browser.close();
}
