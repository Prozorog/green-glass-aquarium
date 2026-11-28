import {hardscape} from './hardscape';
import {plantLayout,leafPaint,leafKinds} from './plants';
import {bakeField} from './field';
import {barkMap,barkNormal,soilMap,slateMap} from './paint';
import type {Hardscape,LeafKind,PlantSet} from './shared';
import type {LeafMask} from './plant-audit';

// Everything in the scape that is geometry: the same code runs in the browser worker and at build time in Node.
export interface ScapeGeometry {hard:Hardscape; plants:PlantSet; field:Float32Array; timing:Record<string,number>}
export function leafMasks(){
  const masks={} as Record<LeafKind,LeafMask>,images={} as Record<LeafKind,ImageBitmap>;
  for(const key of leafKinds){const {image,mask}=leafPaint(key);images[key]=image;masks[key]=mask;}
  return {masks,images};
}
export function generateGeometry(masks:Record<LeafKind,LeafMask>,audit:boolean):ScapeGeometry{
  const timing:Record<string,number>={};let tick=performance.now();
  const lap=(name:string)=>{const now=performance.now();timing[name]=Math.round(now-tick);tick=now;};
  const hard=hardscape();lap('hardscape');const field=bakeField(hard);lap('field');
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
  return {hard,plants,field,timing};
}
export function paintMaps(){
  const maps:Record<string,ImageBitmap>={wood:barkMap(),soil:soilMap(),rock:slateMap()};
  maps.barkNormal=barkNormal(maps.wood);return maps;
}

// A compact container for the geometry: a JSON header that refers to typed arrays stored after it.
// Positions, texture coordinates and instance matrices are quantised to 16 bits per lane over their own range,
// normals to 8 bits, colours to 8 bits; matrices keep only their 12 affine values. Every multi-byte array is
// split into byte planes, which gzip packs far better. The error stays under 0.005 cm.
type Ref={$a:number;$t:'f32'|'u32'|'u8'|'q16'|'n8'|'c8';lanes?:number;min?:number[];step?:number[];m12?:1};
// Column-major: the bottom row (indices 3, 7, 11, 15) of an affine matrix is always 0, 0, 0, 1.
const affine=[0,1,2,4,5,6,8,9,10,12,13,14];
const lanesOf:Record<string,number>={p:3,uv:2,matrices:12,age:1};
const round=(v:number)=>Number.isInteger(v)?v:Number(v.toPrecision(7));
function planes(bytes:Uint8Array,stride:number,forward:boolean){
  if(stride===1)return bytes.slice();
  const out=new Uint8Array(bytes.length),n=bytes.length/stride;
  for(let i=0;i<n;i++)for(let b=0;b<stride;b++){if(forward)out[b*n+i]=bytes[i*stride+b];else out[i*stride+b]=bytes[b*n+i];}
  return out;
}
const asBytes=(a:ArrayBufferView)=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
export function packScape(value:unknown):Uint8Array{
  const chunks:Uint8Array[]=[],add=(bytes:Uint8Array,stride:number)=>{chunks.push(planes(bytes,stride,true));return chunks.length-1;};
  const header=JSON.stringify(value,(key,v)=>{
    if(typeof v==='number')return round(v);
    if(v instanceof Float32Array){
      let data=v;
      if(key==='matrices'){data=new Float32Array(v.length/16*12);for(let i=0,j=0;i<v.length;i+=16,j+=12)for(let k=0;k<12;k++)data[j+k]=v[i+affine[k]];}
      if(key==='n'){const q=new Int8Array(data.length);for(let i=0;i<data.length;i++)q[i]=Math.round(Math.max(-1,Math.min(1,data[i]))*127);return {$a:add(asBytes(q),1),$t:'n8'} satisfies Ref;}
      if((key==='c'||key==='colors')&&data.every(x=>x>=0)){const peak=data.reduce((m,x)=>x>m?x:m,1),q=new Uint8Array(data.length);for(let i=0;i<data.length;i++)q[i]=Math.round(data[i]/peak*255);return {$a:add(q,1),$t:'c8',step:[peak/255]} satisfies Ref;}
      const lanes=lanesOf[key];
      if(lanes){
        const min=new Array(lanes).fill(Infinity),max=new Array(lanes).fill(-Infinity);
        for(let i=0;i<data.length;i++){const l=i%lanes;if(data[i]<min[l])min[l]=data[i];if(data[i]>max[l])max[l]=data[i];}
        const step=min.map((m,l)=>Math.max(max[l]-m,1e-6)/65535),q=new Uint16Array(data.length);
        for(let i=0;i<data.length;i++){const l=i%lanes;q[i]=Math.round((data[i]-min[l])/step[l]);}
        return {$a:add(asBytes(q),2),$t:'q16',lanes,min,step,...(key==='matrices'?{m12:1 as const}:{})} satisfies Ref;
      }
      return {$a:add(asBytes(data),4),$t:'f32'} satisfies Ref;
    }
    if(v instanceof Uint32Array)return {$a:add(asBytes(v),4),$t:'u32'} satisfies Ref;
    if(v instanceof Uint8Array)return {$a:add(v,1),$t:'u8'} satisfies Ref;
    return v;
  });
  const head=new TextEncoder().encode(JSON.stringify({header,sizes:chunks.map(c=>c.length)}));
  let size=8+head.length;for(const c of chunks)size+=c.length;
  const out=new Uint8Array(size),view=new DataView(out.buffer);
  view.setUint32(0,0x47475343,true);view.setUint32(4,head.length,true);out.set(head,8);
  let at=8+head.length;for(const c of chunks){out.set(c,at);at+=c.length;}
  return out;
}
export function unpackScape<T>(buffer:ArrayBuffer):T{
  const bytes=new Uint8Array(buffer),view=new DataView(buffer);if(view.getUint32(0,true)!==0x47475343)throw new Error('Not a scape file');
  const headLength=view.getUint32(4,true),{header,sizes}=JSON.parse(new TextDecoder().decode(bytes.subarray(8,8+headLength))) as {header:string;sizes:number[]};
  const starts:number[]=[];let at=8+headLength;for(const s of sizes){starts.push(at);at+=s;}
  return JSON.parse(header,(_key,v)=>{
    if(!(v&&typeof v==='object'&&'$a' in v&&'$t' in v))return v;
    const ref=v as Ref,raw=bytes.subarray(starts[ref.$a],starts[ref.$a]+sizes[ref.$a]);
    switch(ref.$t){
      case 'u8':return raw.slice();
      case 'u32':return new Uint32Array(planes(raw,4,false).buffer);
      case 'f32':return new Float32Array(planes(raw,4,false).buffer);
      case 'n8':{const q=new Int8Array(raw.buffer,raw.byteOffset,raw.length),f=new Float32Array(q.length);for(let i=0;i<q.length;i++)f[i]=q[i]/127;return f;}
      case 'c8':{const f=new Float32Array(raw.length),k=ref.step![0];for(let i=0;i<raw.length;i++)f[i]=raw[i]*k;return f;}
      case 'q16':{
        const q=new Uint16Array(planes(raw,2,false).buffer),lanes=ref.lanes!,min=ref.min!,step=ref.step!,f=new Float32Array(q.length);
        for(let i=0;i<q.length;i++){const l=i%lanes;f[i]=min[l]+q[i]*step[l];}
        if(!ref.m12)return f;
        const m=new Float32Array(f.length/12*16);
        for(let i=0,j=0;i<f.length;i+=12,j+=16){for(let k=0;k<12;k++)m[j+affine[k]]=f[i+k];m[j+15]=1;}
        return m;
      }
    }
  }) as T;
}
