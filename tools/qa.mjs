import { chromium } from 'playwright-core';
import { copyFile,mkdir,writeFile } from 'node:fs/promises';
import path from 'node:path';

const [task='wide',address='http://127.0.0.1:4100']=process.argv.slice(2);
const ids=['cardinal-tetra','harlequin-rasbora','glass-catfish','honey-gourami','corydoras','amano-shrimp'];
for(const dir of ['stills','qa/fish','qa/live','qa/crops','qa/.work'])await mkdir(dir,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.AQUARIUM_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']
});
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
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
}
const photo=name=>page.evaluate(name=>window.__aq.photo(name),name);
const at=t=>page.evaluate(t=>window.__aq.setTime(t),t);
const stats=()=>page.evaluate(()=>window.__aq.stats());
const view=(name,id,index=0)=>page.evaluate(([name,id,index])=>window.__aq.view(name,id,index),[name,id,index]);
async function run(){
  if(task==='wide'){
    await open('?capture=1');out.boxes={};
    for(const name of ['front-wide','three-quarter']){
      await photo(name);await shot('stills/'+name+'.png');
      out.boxes[name]=await page.evaluate(()=>window.__aq.tankBox());console.log(name,out.boxes[name]);
    }
    out.frame=await stats();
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
  }else if(task==='sheets'){
    await page.setViewportSize({width:1200,height:800});await open('?studio=fish&sheet=1',true);
    for(const id of ids)await page.locator('[data-species="'+id+'"]').screenshot({path:'qa/fish/'+id+'.png'});
  }else if(task==='strips'){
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
