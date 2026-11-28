import * as T from 'three';
import {species,speciesIndex} from './animals/catalog';
import {FishBatch,Skin,fishBatch} from './animals/model';
import {createRenderer,studioEnvironment} from './optics';
import {clock} from './lighting';
import {vec} from './shared';

const reference=import.meta.glob('../ref/fish/*.png',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
export function skinWorker(){
  return new Promise<Skin[]>((resolve,reject)=>{
    const worker=new Worker(new URL('./animals/skin.worker.ts',import.meta.url),{type:'module'}),result:Skin[]=new Array(species.length);let count=0;
    worker.onerror=e=>{worker.terminate();reject(new Error(e.message||'Fish texture worker failed'));};
    worker.onmessage=({data})=>{const i=species.findIndex(s=>s.id===data.id);result[i]={skin:data.skin,ir:data.ir};if(++count===species.length){worker.terminate();resolve(result);}};
  });
}
const shots=['Side','Three-quarter','Top','Front','Head'] as const;
type Shot=typeof shots[number]|'Portrait';
function portraits(renderer:T.WebGLRenderer,batches:FishBatch[],environment:T.Texture|null){
  const stage=new T.Scene();stage.background=new T.Color(0xb4b4a9);stage.environment=environment;stage.environmentIntensity=.50;
  stage.add(new T.HemisphereLight(0xfffbf2,0x68675b,1.28));
  const key=new T.DirectionalLight(0xfff7e8,2.5);key.position.set(-3,7,5);stage.add(key);
  const rim=new T.DirectionalLight(0xe7f0f7,1.2);rim.position.set(2,3,-4);stage.add(rim);
  const actors=batches.map(b=>{const m=new T.InstancedMesh(b.mesh.geometry,b.mesh.material,1);m.frustumCulled=false;m.setMatrixAt(0,new T.Matrix4());stage.add(m);return m;});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,120),focus=vec(),dir=vec();
  const parchment=new T.Color(0xb9bab3),tile=new T.Color(0xdbdfd2);
  function draw(i:number,shot:Shot,w:number,h:number,t=0,turn?:number,thumbnail=false){
    actors.forEach((m,k)=>m.visible=k===i);
    const b=batches[i],s=species[i];b.motion.setXYZW(0,t*3.5+.4,.69,.05,1);b.traits.setXY(0,0,0);b.motion.needsUpdate=b.traits.needsUpdate=true;
    const L=s.length,ratio=w/h,isShrimp=i===5;let half=L*(isShrimp?.92:.62);
    focus.set(isShrimp?L*.13:0,0,0);
    dir.set(.01,.07,1);
    if(shot==='Three-quarter'||shot==='Portrait')dir.set(.63,.23,1);
    if(shot==='Top')dir.set(.015,1,.035);
    if(shot==='Front'){dir.set(1,.075,.045);half=L*(isShrimp?.62:.51);}
    if(shot==='Head'){dir.set(.27,.12,1);half=L*(isShrimp?.30:.245);focus.set(L*.313,L*.022,0);}
    if(turn!==undefined)dir.set(Math.sin(turn),.14,Math.cos(turn));
    if(thumbnail)half=L*(isShrimp?.78:.57);stage.background=thumbnail?tile:parchment;
    if(shot!=='Head'&&shot!=='Top'&&!thumbnail){const vertical=i===3?.405:i===4?.30:.22;half=Math.max(half,L*vertical*ratio);if(i===3)focus.y=-.105*L;if(i===4)focus.y=.115*L;}
    if(shot==='Head'&&i===4)focus.y=.036*L;
    camera.left=-half;camera.right=half;camera.top=half/ratio;camera.bottom=-camera.top;
    camera.position.copy(focus).addScaledVector(dir.normalize(),L*3.6);camera.up.set(0,1,0);if(shot==='Top')camera.up.set(0,0,-1);
    camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    renderer.setRenderTarget(null);
    if(renderer.getPixelRatio()!==1)renderer.setPixelRatio(1);
    if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false);
    renderer.render(stage,camera);
  }
  return {draw,async prepare(){renderer.setRenderTarget(null);await renderer.compileAsync(stage,camera);}};
}
export async function makeThumbnails(renderer:T.WebGLRenderer,batches:FishBatch[],env:T.Texture|null){
  const lab=portraits(renderer,batches,env);await lab.prepare();
  return species.map((_,i)=>{lab.draw(i,'Side',176,102,.08,undefined,true);return renderer.domElement.toDataURL('image/png');});
}
export async function fishStudio(canvas:HTMLCanvasElement,root:HTMLElement,query:URLSearchParams){
  const {renderer,gpu}=createRenderer(canvas,true);renderer.shadowMap.enabled=false;
  const scene=new T.Scene(),env=studioEnvironment(renderer,scene),skins=await skinWorker();
  const batches=species.map((s,i)=>fishBatch(s,i,skins[i],true,1)),lab=portraits(renderer,batches,env.texture);
  await lab.prepare();
  const initial=speciesIndex(query.get('species'));
  if(query.get('sheet')==='1'){
    document.body.className='studio-sheet';root.innerHTML='<div class="sheets"></div>';
    const sheets=root.querySelector('.sheets')!;
    for(let i=0;i<species.length;i++){
      const s=species[i],page=document.createElement('article');page.className='sheet';page.dataset.species=s.id;
      page.innerHTML='<header><div><small>SPECIES STUDY &nbsp; / &nbsp; '+String(i+1).padStart(2,'0')+'</small><h1>'+s.name+'</h1><i>'+s.latin+'</i></div><span>'+s.length+' cm &nbsp;·&nbsp; '+s.depth+'</span></header><div class="sheet-grid"></div>';
      const grid=page.querySelector('.sheet-grid')!;
      for(const shot of shots){lab.draw(i,shot,510,254,shot==='Three-quarter'?.46:.1);const img=renderer.domElement.toDataURL();grid.insertAdjacentHTML('beforeend','<figure><img src="'+img+'" alt="'+shot+' model view"><figcaption>'+shot+'</figcaption></figure>');}
      const url=reference['../ref/fish/'+s.ref+'.png'];
      if(url)grid.insertAdjacentHTML('beforeend','<figure class="ref-study"><img src="'+url+'" alt="Supplied comparison crop"><figcaption>Recording reference</figcaption></figure>');
      else{lab.draw(i,'Portrait',510,254,.3);grid.insertAdjacentHTML('beforeend','<figure><img src="'+renderer.domElement.toDataURL()+'" alt="Portrait model view"><figcaption>Portrait (no recording reference)</figcaption></figure>');}
      sheets.append(page);
    }
    await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode()));
  }else{
    let i=initial;document.body.className='fish-studio';
    root.innerHTML='<header class="lab-header"><div><small>FISH STUDIO</small><h1></h1><i></i></div><select aria-label="Studio species">'+species.map((s,k)=>'<option value="'+k+'">'+s.name+'</option>').join('')+'</select></header><a class="lab-sheets" href="?studio=fish&amp;sheet=1">Study sheets ↗</a>';
    const select=root.querySelector('select')!;select.value=String(i);
    function label(){root.querySelector('h1')!.textContent=species[i].name;root.querySelector('i')!.textContent=species[i].latin;}
    select.onchange=()=>{i=Number(select.value);label();};label();
    let last=performance.now(),t=0;renderer.setAnimationLoop(now=>{t+=Math.min(.05,Math.max(0,(now-last)*.001));last=now;clock.value=t;lab.draw(i,'Side',innerWidth,innerHeight,t,t*.18);});
  }
  Object.assign(window,{__studio:{ready:true,gpu}});
}
