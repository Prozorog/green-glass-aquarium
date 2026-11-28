import * as T from 'three';
import {vec} from './shared';

export const ground=-70.5;
export const room={left:-213,right:257,back:-112,front:478,ceiling:222};
export const bay={
  left:room.left,right:-78,back:room.back,returnEnd:42,
  sill:-60,head:182,rail:-25,transom:110,backPost:-156,returnPost:-47
};
export const lampPosition=vec(139,22,-12);
export const lampShade={bottom:-18,height:79,shadowRange:512};
export const pendantPosition=vec(-62,169,229);
export const roomEye=vec(-5,12,368);
export const roomLook=vec(-47,8,0);
export const roomFov=33;
export const table={x:-68.5,z:137,top:-24,radius:16.0};
export const sofaPosition=vec(-112,0,198);
export const sofaAngle=-1.26,sofaWidthScale=.84;
export const bookcase={center:157,width:151};
export const cabinetBackZ=room.back+.36;

export const roomBounds=new T.Box3(vec(room.left,ground,room.back),vec(room.right,room.ceiling,room.front));
export const roomFurniture=[
  new T.Box3(sofaPosition.clone().add(vec(-65,ground,-77)),sofaPosition.clone().add(vec(61,9,78))),
  new T.Box3(vec(table.x-table.radius,ground,table.z-table.radius),vec(table.x+table.radius,table.top+.1,table.z+table.radius)),
  new T.Box3(vec(bookcase.center-bookcase.width*.5,ground,room.back),vec(bookcase.center+bookcase.width*.5,211,-67)),
  new T.Box3(vec(115,ground,-35),vec(163,61,11))
];

export const glslNumber=(value:number)=>value.toFixed(2);
export const glslVec3=(v:T.Vector3)=>`vec3(${glslNumber(v.x)},${glslNumber(v.y)},${glslNumber(v.z)})`;
