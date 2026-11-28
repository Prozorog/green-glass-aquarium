import { chromium } from 'playwright-core';
import { copyFile,mkdir,writeFile } from 'node:fs/promises';
import path from 'node:path';

const [task='wide',address='http://127.0.0.1:4100',adapterLuid]=process.argv.slice(2);
const integrated=task==='p12-speed-iris'||task==='p12-speed-default',discrete=task==='p12-speed-rtx';
const ids=['cardinal-tetra','harlequin-rasbora','glass-catfish','honey-gourami','corydoras','amano-shrimp'];
for(const dir of ['stills','qa/fish','qa/live','qa/crops','qa/.work'])await mkdir(dir,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.AQUARIUM_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...(integrated?[]:['--force_high_performance_gpu']),
    ...(integrated&&adapterLuid?['--use-adapter-luid='+adapterLuid]:[]),'--disable-background-timer-throttling','--disable-renderer-backgrounding']
});
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:discrete?1.5:1});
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
  if(task==='wide'||task==='p12-wide'){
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
finally{await json(path.join('qa',task+'.json'),out);await browser.close();}
