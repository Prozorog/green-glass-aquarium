import {hardscape} from './hardscape';
import {plantLayout,leafPaint,leafKinds} from './plants';
import {bakeField} from './field';
import {barkMap,barkNormal,soilMap,slateMap} from './paint';
import type {LeafKind,WorldData} from './shared';
import type {LeafMask} from './plant-audit';
const hard=hardscape(),field=bakeField(hard);
const maps:Record<string,ImageBitmap>={wood:barkMap(),soil:soilMap(),rock:slateMap()};
maps.barkNormal=barkNormal(maps.wood);
const masks={} as Record<LeafKind,LeafMask>;
for(const key of leafKinds){
  const {image,mask}=leafPaint(key);
  maps[key]=image;masks[key]=mask;
}
const plants=plantLayout(hard,masks);
// Bake contact occlusion into the static vertices once, using the occupied scape above each sample.
for(const mesh of [hard.soil,hard.rock,hard.wood]){
  for(let i=0;i<mesh.p.length;i+=3){
    const x=mesh.p[i],y=mesh.p[i+1],z=mesh.p[i+2];let cover=0;
    for(const a of hard.anchors){const dy=a.p[1]-y;if(dy<.7||dy>18)continue;const dx=a.p[0]-x,dz=a.p[2]-z,r=a.r+dy*.25;if(dx*dx+dz*dz<r*r)cover+=.06/(1+dy*.04);}
    const ao=1-Math.min(.53,cover);mesh.c[i]*=ao;mesh.c[i+1]*=ao;mesh.c[i+2]*=ao;
  }
}
const world:WorldData={hard,plants,field,maps},transfer:Transferable[]=[];
function collect(o:unknown){if(o instanceof ImageBitmap)transfer.push(o);else if(ArrayBuffer.isView(o))transfer.push(o.buffer as ArrayBuffer);else if(o&&typeof o==='object') {if(Array.isArray(o))return;for(const value of Object.values(o))collect(value);}}
collect(world);self.postMessage(world,{transfer});
