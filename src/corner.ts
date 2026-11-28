import * as T from 'three';
import {vec} from './shared';

// A quiet corner: one plaster wall behind the tank, a reclaimed console table and an oak floor.
// Units are centimetres. The tank interior spans x ±45, y 0–45 and z ±22.5, as before.
export const ground=-78.5;
export const mat={top:0,bottom:-.5};
export const table={x0:-80,x1:80,z0:-24,z1:26,top:-.5,thick:9,leg:9,inset:6,rail:-66};
export const wallZ=-34.5;
export const wall={left:-760,right:760,top:520};
export const floor={left:-760,right:760,front:900};
// The pendant bar hangs above the tree crown; its lower face is about 60 cm above the water.
export const pendant={center:vec(-1,106,-5),width:76,depth:10.5,height:1.9};
// The daylight window is out of frame on the left. Its aperture lies on the plane x = window.x.
export const window={x:-262,z0:-22,z1:132,y0:18,y1:205};
// Direct sun reaches the wall only through the lower, unshaded pane of that window.
export const sunWindow={z0:-18,z1:70,y0:12,y1:96};
export const canister=vec(69.5,ground,-27.2);

export const tableBox=new T.Box3(vec(table.x0,ground,table.z0),vec(table.x1,table.top,table.z1));
export const tankBox=new T.Box3(vec(-45.7,mat.bottom,-23.1),vec(45.7,52.4,23.1));
export const pendantBox=new T.Box3(
  vec(pendant.center.x-pendant.width*.5-1,pendant.center.y-.4,pendant.center.z-pendant.depth*.5-1),
  vec(pendant.center.x+pendant.width*.5+1,pendant.center.y+pendant.height+1.2,pendant.center.z+pendant.depth*.5+1));

export const glslNumber=(value:number)=>value.toFixed(2);
export const glslVec3=(v:T.Vector3)=>`vec3(${glslNumber(v.x)},${glslNumber(v.y)},${glslNumber(v.z)})`;
// Boxes the outside camera may not enter. The first is the tank itself: the orbit starts inside it.
export const cameraSolids:T.Box3[]=[
  new T.Box3(vec(-46.5,-1,-24),vec(46.5,52.4,24)),
  tableBox.clone().expandByScalar(1.5),
  pendantBox.clone().expandByScalar(2),
  // The emersed root, its long arm and the tree crown.
  new T.Box3(vec(23,42,-21),vec(40,80,-9)),
  new T.Box3(vec(-29,54,-17),vec(34,71,-4)),
  new T.Box3(vec(1,69,-23),vec(39,103,-2))
];
