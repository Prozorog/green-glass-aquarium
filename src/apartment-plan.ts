import * as T from 'three';
import {vec} from './shared';

export const ground=-70.5;
export const room={left:-244,right:257,back:-112,front:478,ceiling:222};
export const bay={
  left:room.left,right:-78,back:room.back,returnEnd:42,
  sill:-60,head:182,rail:-25,transom:110,backPost:-156,returnPost:-47
};
export const lampPosition=vec(129,23,-12);
export const pendantPosition=vec(-62,169,229);
export const roomEye=vec(-5,12,358);
export const roomLook=vec(-47,4,0);
export const roomFov=33;
export const table={x:-54,z:141,top:-19,radius:16.8};
export const bookcase={center:161,width:151};
export const cabinetBackZ=room.back+.36;

export const roomBounds=new T.Box3(vec(room.left,ground,room.back),vec(room.right,room.ceiling,room.front));
export const roomFurniture=[
  new T.Box3(vec(-207,ground,152),vec(-51,9,268)),
  new T.Box3(vec(table.x-table.radius,ground,table.z-table.radius),vec(table.x+table.radius,table.top+.1,table.z+table.radius)),
  new T.Box3(vec(bookcase.center-bookcase.width*.5,ground,room.back),vec(bookcase.center+bookcase.width*.5,211,-67)),
  new T.Box3(vec(104,ground,-37),vec(154,65,12))
];

export const glslNumber=(value:number)=>value.toFixed(2);
export const glslVec3=(v:T.Vector3)=>`vec3(${glslNumber(v.x)},${glslNumber(v.y)},${glslNumber(v.z)})`;
