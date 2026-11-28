import {hardscape} from './hardscape';
import {plantLayout,leafPaint,leafKinds} from './plants';
import {bakeField} from './field';
import {barkMap,barkNormal,soilMap,slateMap} from './paint';
import type {LeafKind,WorldData} from './shared';
import type {LeafMask} from './plant-audit';
// The scape is generated once per build and kept in IndexedDB. The key is this worker's hashed bundle URL,
// so any change to the generator makes a new key. Every cache step is optional: on any failure it generates.
function generate(audit:boolean):WorldData{
  const timing:Record<string,number>={};let tick=performance.now();
  const lap=(name:string)=>{const now=performance.now();timing[name]=Math.round(now-tick);tick=now;};
  const hard=hardscape();lap('hardscape');const field=bakeField(hard);lap('field');
  const maps:Record<string,ImageBitmap>={wood:barkMap(),soil:soilMap(),rock:slateMap()};
  maps.barkNormal=barkNormal(maps.wood);lap('maps');
  const masks={} as Record<LeafKind,LeafMask>;
  for(const key of leafKinds){
    const {image,mask}=leafPaint(key);
    maps[key]=image;masks[key]=mask;
  }
  lap('leaf paint');
  const plants=plantLayout(hard,masks,audit);lap('plants');
  // Bake contact occlusion into the static vertices once, using the occupied scape above each sample.
  for(const mesh of [hard.soil,hard.rock,hard.wood,hard.hill]){
    for(let i=0;i<mesh.p.length;i+=3){
      const x=mesh.p[i],y=mesh.p[i+1],z=mesh.p[i+2];let cover=0;
      for(const a of hard.anchors){const dy=a.p[1]-y;if(dy<.7||dy>18)continue;const dx=a.p[0]-x,dz=a.p[2]-z,r=a.r+dy*.25;if(dx*dx+dz*dz<r*r)cover+=.06/(1+dy*.04);}
      const ao=1-Math.min(.53,cover);mesh.c[i]*=ao;mesh.c[i+1]*=ao;mesh.c[i+2]*=ao;
    }
  }
  lap('occlusion');
  return {hard,plants,field,maps,timing} as WorldData;
}
type StoredMap={width:number;height:number;pixels:Uint8ClampedArray<ArrayBuffer>};
type Stored={version:string;world:Omit<WorldData,'maps'>;maps:Record<string,StoredMap>};
const DB='green-glass',STORE='scape';
const slot=(version:string)=>version.endsWith('#audit')?'world-audit':'world';
function openDB(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open(DB,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
async function read(db:IDBDatabase,version:string){
  const stored=await new Promise<Stored|undefined>((resolve,reject)=>{
    const request=db.transaction(STORE,'readonly').objectStore(STORE).get(slot(version));
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  if(!stored||stored.version!==version)return undefined;
  const maps:Record<string,ImageBitmap>={};
  for(const [key,m] of Object.entries(stored.maps)){
    const canvas=new OffscreenCanvas(m.width,m.height);canvas.getContext('2d')!.putImageData(new ImageData(m.pixels,m.width,m.height),0,0);
    maps[key]=canvas.transferToImageBitmap();
  }
  return {...stored.world,maps} as WorldData;
}
// Copies the pixels out and starts the write before the world is transferred away; the clone happens in put().
function write(db:IDBDatabase,version:string,world:WorldData){
  const maps:Record<string,StoredMap>={};
  for(const [key,bitmap] of Object.entries(world.maps)){
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d')!;ctx.drawImage(bitmap,0,0);
    maps[key]={width:bitmap.width,height:bitmap.height,pixels:ctx.getImageData(0,0,bitmap.width,bitmap.height).data};
  }
  const {maps:_,...rest}=world,tx=db.transaction(STORE,'readwrite');
  tx.objectStore(STORE).put({version,world:rest,maps} satisfies Stored,slot(version));
  return new Promise<void>(resolve=>{tx.oncomplete=tx.onerror=tx.onabort=()=>resolve();});
}
function send(world:WorldData){
  const transfer:Transferable[]=[];
  const collect=(o:unknown)=>{if(o instanceof ImageBitmap)transfer.push(o);else if(ArrayBuffer.isView(o))transfer.push(o.buffer as ArrayBuffer);else if(o&&typeof o==='object'){if(Array.isArray(o))return;for(const value of Object.values(o))collect(value);}};
  collect(world);self.postMessage({world},{transfer});
}
self.onmessage=async(e:MessageEvent<{audit:boolean;cache:boolean}>)=>{
  const {audit,cache}=e.data,version=self.location.href+(audit?'#audit':'');
  let db:IDBDatabase|undefined;
  if(cache){
    try{
      const began=performance.now();db=await openDB();const world=await read(db,version);
      if(world){world.timing={'cache read':Math.round(performance.now()-began)};send(world);self.postMessage({done:true});return;}
    }catch{db=undefined;}
  }
  const world=generate(audit);let saving:Promise<void>|undefined;
  if(db)try{saving=write(db,version,world);}catch{saving=undefined;}
  send(world);
  if(saving)await saving;
  self.postMessage({done:true});
};

