import * as T from 'three';
import {acceleratedRaycast,computeBoundsTree} from 'three-mesh-bvh';
import {Hardscape,geometry,vec} from './shared';
export function plantedSupport(hard:Hardscape){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide});
  const supports=[hard.wood,hard.rock].map(data=>{const g=geometry(data);computeBoundsTree.call(g);const m=new T.Mesh(g,material);m.raycast=acceleratedRaycast;return m;});
  const ray=new T.Raycaster();(ray as T.Raycaster&{firstHitOnly:boolean}).firstHitOnly=true;
  const down=vec(0,-1,0),origin=vec();
  return (x:number,z:number,top:number,reach:number)=>{
    ray.far=reach;ray.set(origin.set(x,top,z),down);return ray.intersectObjects(supports,false)[0]?.point.y;
  };
}
