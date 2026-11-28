import {AquariumLife} from './life';
import {Cameras} from './camera';
import {WaterSound} from './interactions';
import {species} from './animals/catalog';
const strokes:Record<string,string>={
  mark:'<path d="M3 13c3-5 9-6 14-2l4-3-.8 4 .8 4-4-2c-4.7 3.2-10.3 3-14-1Z"/><path d="M9 9c1-2 2-3.2 4-4 .1 1.7-.4 3-1.1 4.1M7 13h.1"/>',
  Tank:'<path d="M3 6.5h18v12.7H3zM3 9h18M6 17l3.5-3 3 2 2.8-3.2 3.1 4.2"/>',
  Follow:'<path d="M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4"/><path d="M5.5 12c3-3.9 6.8-4 10-.5l3-1.8v4.7l-3-1.6c-3 3-7 2.8-10-.8Z"/><path d="M9 11.9h.1"/>',
  'Swim in':'<path d="M2.4 15.1c1.8 0 2.2-1.5 4-1.5s2.3 1.5 4.1 1.5 2.2-1.5 4-1.5 2.4 1.5 4.2 1.5 2.2-1.4 3.1-1.4M3 19c1.7 0 2-1.2 3.6-1.2s2.2 1.2 4 1.2 2.3-1.2 4-1.2 2.3 1.2 4.1 1.2"/><path d="m5.1 10.7 4.8-4.8c.8-.8 1.6-.8 2.5 0l2.4 2.4"/><circle cx="17.4" cy="8.5" r="1.8"/>',
  Feed:'<path d="m4.7 12.3 5.8-7.7 5.3 4-5.8 7.7zM10.7 4.7l1.5-1.8 5.4 4-1.5 1.9M4.7 12.3l5.3 4"/><circle cx="14.8" cy="14.7" r=".65"/><circle cx="17.9" cy="17.3" r=".75"/><circle cx="13.2" cy="20.1" r=".65"/>',
  Light:'<circle cx="12" cy="12" r="3.6"/><path d="M12 2v2.4m0 15.2V22M2 12h2.4m15.2 0H22M4.9 4.9l1.7 1.7m10.8 10.8 1.7 1.7m0-14.2-1.7 1.7M6.6 17.4l-1.7 1.7"/>',
  Sound:'<path d="M3 9h4l4.8-4v14L7 15H3zM15.4 8.3a5 5 0 0 1 0 7.4m2.8-10a8.6 8.6 0 0 1 0 12.6"/>',
  muted:'<path d="M3 9h4l4.8-4v14L7 15H3zM16 9l5 6m0-6-5 6"/>',
  Species:'<path d="M2.5 9c3.1-4 6.9-4.1 10.3-.3l3-1.7v4.3l-3-1.5c-3.4 3.5-7.3 3.3-10.3-.8Zm5 6.5c3.2-3.2 6.6-3 9.3.1l3.6-1.8v4.5l-3.6-1.6c-2.8 2.4-6.1 2.4-9.3-1.2Z"/><path d="M6.7 8.6h.1"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8h.01"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  left:'<path d="m14.5 5-7 7 7 7"/>',right:'<path d="m9.5 5 7 7-7 7"/>',check:'<path d="m5 12 4.5 4.5L19 7"/>',
  Evening:'<path d="M3 16h18M5 20h14M7 15a5 5 0 0 1 10 0M12 4v3M4 9l2 1m14-1-2 1"/>',
  Night:'<path d="M19.6 15.2A8.1 8.1 0 0 1 9 4.3 8.5 8.5 0 1 0 19.6 15.2Z"/>',
  Auto:'<path d="M4 12a8 8 0 0 1 13.6-5.8L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.6 5.8L4 16m0 4v-4h4"/>',
  glide:'<path d="M2.5 16c4.8 0 4.2-7 9.5-7h5m-3-3 3 3-3 3M3 20c5.2 0 5.8-5 9.3-5H21"/>',
  orbit:'<path d="M19 9c2.8 1.8 2.2 4.3-1.7 6.1-4.6 2.1-11.3 2-14.2-.3-2.1-1.7-.9-4 2.6-5.6M16 7l3.7 1.6-1 3.6"/><circle cx="11" cy="11.5" r="2"/>'
};
export const icon=(key:string,size=21)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+(strokes[key]||strokes.Light)+'</svg>';
export function interfaceUI(root:HTMLElement,rig:Cameras,life:AquariumLife,sound:WaterSound,getLight:()=>string,setLight:(s:string)=>void,gpu:string,getAlgae:()=>number,setAlgae:(value:number)=>void){
  let panel='',armed=false,thumbs:string[]=[],chosen=0,lastFollow='';
  let fps=0,fpsOutput:HTMLOutputElement|null=null;
  const actions=['Tank','Follow','Swim in','Feed','Light','Sound','Species'];
  root.innerHTML='<header class="app-header"><div class="identity"><span class="identity-mark">'+icon('mark',31)+'</span><div><h1>Planted aquarium</h1><p>Freshwater <b>·</b> 90 × 45 × 45 cm</p></div></div><div class="status"><span class="live"><i></i> Live</span><button class="round help" data-action="info" aria-label="Controls" title="Controls">'+icon('info',22)+'</button></div></header><div id="context"></div><aside id="panel" hidden></aside><div class="bottom"><nav class="dock" aria-label="Aquarium controls">'+actions.map((a,i)=>(i===3||i===6?'<i class="divider"></i>':'')+'<button type="button" data-action="'+a+'" aria-label="'+a+'" title="'+(a==='Species'?'Species drawer':a)+'">'+icon(a,22)+'<span>'+(a==='Species'?'6 species · 57':a)+'</span></button>').join('')+'</nav><p class="hint"></p></div>';
  const drawer=root.querySelector<HTMLElement>('#panel')!,context=root.querySelector<HTMLElement>('#context')!,hint=root.querySelector<HTMLElement>('.hint')!;
  const button=(a:string)=>root.querySelector<HTMLButtonElement>('[data-action="'+a+'"]')!;
  function close(){if(!panel)return false;const prior=panel;panel='';drawer.hidden=true;drawer.innerHTML='';button(prior)?.focus({preventScroll:true});sync();return true;}
  function renderPanel(){
    if(!panel){drawer.hidden=true;return;}
    drawer.hidden=false;drawer.className='panel panel-'+panel.toLowerCase();drawer.setAttribute('role','dialog');drawer.setAttribute('aria-label',panel==='info'?'Controls':panel);
    const name=panel==='Species'?'Inhabitants':panel==='Light'?'Lighting':panel==='Sound'?'Sound':'Controls';
    let html='<div class="panel-head"><h2>'+name+'</h2><button data-close class="round" aria-label="Close panel">'+icon('close',17)+'</button></div>';
    if(panel==='Species'){
      html+='<div class="species-list">'+species.map((s,i)=>'<button class="species-row" data-species="'+i+'"><span class="thumb">'+(thumbs[i]?'<img alt="" src="'+thumbs[i]+'">':'')+'</span><span class="species-copy"><strong>'+s.name+'</strong><small>'+s.fact+'</small></span><span class="count">'+s.count+'</span></button>').join('')+'</div>';
    }else if(panel==='Light'){
      html+='<div class="light-options">'+['Day','Evening','Night','Auto'].map(s=>'<button data-light="'+s+'" aria-pressed="'+(getLight()===s)+'">'+icon(s==='Day'?'Light':s,19)+'<span>'+s+'</span>'+(s===getLight()?icon('check',16):'')+'</button>').join('')+'</div>';
      html+='<div class="audio-controls algae-control"><label for="algae">Algae <output for="algae">'+getAlgae()+'%</output></label><input id="algae" type="range" min="0" max="100" value="'+getAlgae()+'"></div>';
    }else if(panel==='Sound'){
      html+='<div class="audio-controls"><label for="volume">Water volume <output>'+Math.round(sound.volume*100)+'%</output></label><input id="volume" type="range" min="0" max="100" value="'+Math.round(sound.volume*100)+'"><button data-mute aria-pressed="'+sound.muted+'">'+icon(sound.muted?'muted':'Sound',18)+'<span>'+(sound.muted?'Unmute':'Mute')+'</span></button></div>';
    }else{
      html+='<dl class="commands"><div><dt>Orbit & zoom</dt><dd>Drag · scroll</dd></div><div><dt>Pan the tank</dt><dd>Right drag · two fingers</dd></div><div><dt>Follow an animal</dt><dd>Click its body</dd></div><div><dt>Switch individual</dt><dd>← &nbsp; →</dd></div><div><dt>Feed at the pointer</dt><dd>F</dd></div><div><dt>Tap the glass</dt><dd>Click open glass</dd></div><div><dt>Swim & look</dt><dd>WASD / arrows · drag</dd></div><div><dt>Rise & sink</dt><dd>E / Q</dd></div><div><dt>Swim speed</dt><dd>Scroll</dd></div><div><dt>Swim on touch</dt><dd>Two-finger drag</dd></div><div><dt>Close / return</dt><dd>Esc</dd></div></dl>';
      html+='<p class="graphics-status"><output data-fps>'+fps+' fps</output></p>';
      if(/iris.*xe/i.test(gpu))html+='<p class="graphics-status">Running on integrated graphics. For the full look, set your browser to High performance in Windows Settings › System › Display › Graphics.</p>';
    }
    drawer.innerHTML=html;
    fpsOutput=drawer.querySelector('[data-fps]');if(fpsOutput)fpsOutput.title=gpu;
    const input=drawer.querySelector<HTMLInputElement>('#volume');if(input)input.oninput=()=>{sound.level(Number(input.value)/100);drawer.querySelector('output')!.textContent=input.value+'%';};
    const algae=drawer.querySelector<HTMLInputElement>('#algae');if(algae)algae.oninput=()=>{setAlgae(algae.valueAsNumber);drawer.querySelector('output')!.textContent=algae.value+'%';};
  }
  function sync(){
    root.dataset.view=rig.mode;root.dataset.lighting=getLight();document.body.classList.toggle('feeding',armed);
    for(const a of actions){const active=a===rig.mode||(a==='Feed'&&armed)||panel===a;button(a).classList.toggle('active',active);button(a).setAttribute('aria-pressed',String(active));}
    button('info').classList.toggle('active',panel==='info');
    const soundIcon=sound.muted?'muted':'Sound';if(button('Sound').dataset.icon!==soundIcon){button('Sound').innerHTML=icon(soundIcon,22)+'<span>Sound</span>';button('Sound').dataset.icon=soundIcon;}
    const key=(rig.follow?rig.follow.kind+'-'+rig.follow.index:rig.mode)+'-'+rig.glide;
    if(key!==lastFollow){
      lastFollow=key;context.innerHTML='';
      if(rig.follow){
        const a=rig.follow,s=species[a.kind];chosen=a.kind;
        context.innerHTML='<section class="follow-card"><div class="spec-line"><i></i> Following <span>'+String(a.index+1).padStart(2,'0')+' / '+s.count+'</span></div><h2>'+s.name+'</h2><em>'+s.latin+'</em><p>'+s.fact+'</p><div class="pager"><button data-step="-1" aria-label="Previous individual">'+icon('left',16)+'</button><button data-step="1" aria-label="Next individual">'+icon('right',16)+'</button></div></section>';
      }else if(rig.mode==='Swim in')
        context.innerHTML='<button class="glide" data-glide aria-pressed="'+rig.glide+'">'+icon('glide',20)+(rig.glide?'Leave glide':'Start glide')+'</button>';
    }
    hint.textContent=armed?'Click the water to drop food':rig.mode==='Tank'?'Drag to orbit  ·  Scroll to zoom':rig.mode==='Follow'?'← →  Switch individual  ·  Esc to return':rig.glide?'Gliding through the aquarium  ·  Esc to return':'WASD to swim  ·  Drag to look  ·  Q / E to sink or rise';
  }
  root.addEventListener('click',ev=>{
    const el=(ev.target as Element).closest('button');if(!el)return;sound.unlock();
    if(el.hasAttribute('data-close')){close();return;}
    if(el.hasAttribute('data-species')){chosen=Number(el.dataset.species);close();armed=false;rig.followFish(life.groups[chosen][0]);sync();return;}
    if(el.hasAttribute('data-light')){setLight(el.dataset.light!);renderPanel();sync();return;}
    if(el.hasAttribute('data-mute')){sound.level(sound.volume,!sound.muted);renderPanel();sync();return;}
    if(el.hasAttribute('data-step')){rig.next(Number(el.dataset.step));sync();return;}
    if(el.hasAttribute('data-glide')){rig.setGlide(!rig.glide);sync();return;}
    const a=el.dataset.action;if(!a)return;
    if(['Species','Light','Sound','info'].includes(a)){armed=false;if(a===panel)close();else{panel=a;renderPanel();drawer.querySelector<HTMLButtonElement>('[data-close]')?.focus({preventScroll:true});}sync();return;}
    close();if(a==='Feed'){armed=!armed;}else{armed=false;if(a==='Tank')rig.tank();if(a==='Follow')rig.followFish(life.groups[chosen][0]);if(a==='Swim in')rig.swim();}
    sync();
  });
  sync();return {sync,armed:()=>armed,disarm:()=>{armed=false;},dismiss:close,escape:()=>{if(close())return true;if(armed){armed=false;return true;}return false;},thumbs:(t:string[])=>{thumbs=t;if(panel==='Species')renderPanel();},fps:(next:number)=>{if(next===fps)return;fps=next;if(panel==='info'&&fpsOutput)fpsOutput.textContent=next+' fps';}};
}
