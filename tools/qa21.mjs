// Green Glass 2.1 checks. Usage: node tools/qa21.mjs <task> <address> [adapterLuid] [args...]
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

// A look spec is name[,HH:MM][,weather][,seconds]; it writes <dir>/<name>.png.
async function look(dir,specs){
  await open('?capture=1');
  for(const spec of specs){
    const [name,hour='13:00',sky='clear',seconds='2.5']=spec.split(',');
    await weather(sky);await at(hour);await at(0);
    // orbit-YAW-PITCH-ZOOM frames the tank from the outside orbit instead of a named shot.
    if(name.startsWith('orbit-')){const [,y,p,z='1.16']=name.split('-');await aq(()=>__aq.view('Tank'));await aq(([y,p,z])=>__aq.orbit(y,p,z),[+y,+p,+z]);}else await photo(name);
    await at(Number(seconds));
    await shot(`${dir}/${name}.png`);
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
    await shot(dir+'/wide.png');out.regions=await wallRegions();await json(dir+'/regions.json',out.regions);
  }else if(task.startsWith('counts')){
    await open('?capture=1');const s=await stats();out.instances=s.instances;out.audit=await aq(()=>__aq.plantAudit());
    console.log(JSON.stringify(out.instances));const {offenders,...rest}=out.audit;console.log(JSON.stringify(rest));
    console.log(JSON.stringify(Object.fromEntries(Object.entries(offenders).map(([k,v])=>[k,v.length]))));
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
    const views=rest.length?rest:['Tank','Glide','Follow','Room','Day-lapse'];
    for(const label of views){
      if(label==='Day-lapse'){await at('15:40');await aq(()=>__aq.view('Tank'));await aq(()=>__aq.dayLapse());}
      else if(label!=='Tank'){await aq(([n])=>__aq.view(n,'harlequin-rasbora',0),[label]);await page.waitForTimeout(550);}
      else await aq(()=>__aq.view('Tank'));
      const supported=await aq(()=>__aq.gpuProfile?.supported);
      if(supported)await aq(()=>__aq.gpuProfile.start());
      await aq(()=>__aq.resetSamples());const start=performance.now();await page.waitForTimeout(15000);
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
    await json('qa/p21-'+task+'.json',out);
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
  }else if(task.startsWith('load')){
    // A first visit in a fresh profile, then two return visits in the same profile (its IndexedDB persists).
    out.visits=[];
    for(const visit of ['first','return','return']){
      const begin=Date.now();await page.goto(address+'/',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__aq?.ready,null,{timeout:120000,polling:100});
      const r=await aq(()=>({first:__aq.firstFrameMs,marks:__aq.marks,gpu:__aq.gpu}));out.gpu=r.gpu;
      out.visits.push({visit,wallMs:Date.now()-begin,firstFrameMs:r.first,marks:r.marks});console.log(visit,JSON.stringify(out.visits.at(-1)));
      await page.waitForTimeout(1500);
    }
    await json('qa/p21-'+task+'.json',out);
  }else throw Error('Unknown task '+task);
  if(errors.length||failed.length)throw Error(`${errors.length} console errors, ${failed.length} failed requests`);
}
try{await run();}
finally{
  await json(`qa/.work/${task}.json`,out).catch(()=>{});
  await browser.close();
}
