// Build-time scape: runs the same generator as the browser in Node and writes it as a gzip-compressed binary.
import {createCanvas} from '@napi-rs/canvas';
import {gzipSync} from 'node:zlib';
import {writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
declare const __SCAPE_HASH__:string;

// The leaf paint only needs a 2D canvas: map OffscreenCanvas onto the Skia canvas in Node.
class NodeOffscreenCanvas{
  private canvas;
  constructor(public width:number,public height:number){this.canvas=createCanvas(width,height);}
  getContext(kind:string){return kind==='2d'?this.canvas.getContext('2d'):null;}
  transferToImageBitmap(){return {width:this.width,height:this.height,close(){}};}
}
Object.assign(globalThis,{OffscreenCanvas:NodeOffscreenCanvas,ImageData:class{constructor(public data:Uint8ClampedArray,public width:number,public height:number){}}});

const [out='src/generated/scape.bin']=process.argv.slice(2);
const {generateGeometry,leafMasks,packScape}=await import('../src/scape-gen');
const began=performance.now();
const {masks}=leafMasks();
const geometry=generateGeometry(masks,true);
const packed=packScape({hash:__SCAPE_HASH__,...geometry}),zipped=gzipSync(packed,{level:9});
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,zipped);
const audit=geometry.plants.audit;
console.log(JSON.stringify({ms:Math.round(performance.now()-began),raw:packed.length,gzip:zipped.length,timing:geometry.timing,
  instances:Object.fromEntries(Object.entries(geometry.plants.batches).map(([k,b])=>[k,b.colors.length/3])),
  audit:{...audit,offenders:Object.fromEntries(Object.entries(audit.offenders).map(([k,v])=>[k,v?.length]))}}));
