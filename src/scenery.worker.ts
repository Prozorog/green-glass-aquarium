import {generateGeometry,leafMasks,paintMaps,unpackScape,type ScapeGeometry} from './scape-gen';
import type {WorldData} from './shared';
declare const __SCAPE_HASH__:string;
// The scape is placed at build time (tools/bake.mjs) and shipped as a compressed binary next to this worker.
// The browser only paints the textures. Second layer: IndexedDB, keyed by this worker's hashed bundle URL.
// Every step is optional: on any failure it generates the scape here, exactly as the bake does.
function textures(){
  const began=performance.now(),{masks,images}=leafMasks(),maps:Record<string,ImageBitmap>={...paintMaps(),...images};
  return {masks,maps,ms:Math.round(performance.now()-began)};
}
function generate(audit:boolean):WorldData{
  const {masks,maps,ms}=textures(),geometry=generateGeometry(masks,audit);
  return {...geometry,maps,timing:{maps:ms,...geometry.timing}} as unknown as WorldData;
}
async function baked():Promise<WorldData|undefined>{
  const began=performance.now();
  const response=await fetch(new URL('./generated/scape.bin',import.meta.url));
  if(!response.ok||!response.body)return undefined;
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),fetched=performance.now();
  const geometry=unpackScape<ScapeGeometry&{hash:string}>(buffer);
  if(geometry.hash!==__SCAPE_HASH__)return undefined;
  const unpacked=performance.now(),{maps,ms}=textures();
  return {...geometry,maps,timing:{'bake fetch':Math.round(fetched-began),'bake unpack':Math.round(unpacked-fetched),maps:ms}} as unknown as WorldData;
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
self.onmessage=async(e:MessageEvent<{audit:boolean;cache:boolean;bake:boolean}>)=>{
  const {audit,cache,bake:useBake}=e.data,version=self.location.href+(audit?'#audit':'');
  let db:IDBDatabase|undefined;
  if(cache){
    try{
      const began=performance.now();db=await openDB();const world=await read(db,version);
      if(world){world.timing={'cache read':Math.round(performance.now()-began)};send(world);self.postMessage({done:true});return;}
    }catch{db=undefined;}
  }
  // Dev servers serve the source as it is edited, so they use the bake only when asked to (?bake).
  let world:WorldData|undefined;
  if(useBake)try{world=await baked();}catch{world=undefined;}
  world??=generate(audit);let saving:Promise<void>|undefined;
  if(db)try{saving=write(db,version,world);}catch{saving=undefined;}
  send(world);
  if(saving)await saving;
  self.postMessage({done:true});
};

