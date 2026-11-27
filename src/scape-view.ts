import * as T from 'three';
import {acceleratedRaycast,computeBoundsTree} from 'three-mesh-bvh';
import {Batch,LeafKind,MeshData,WorldData,geometry,vec} from './shared';
import {bitmapTexture,causticFunction,clock,evening,night,wet} from './lighting';

function leafGeometry(kind:LeafKind){
  const data=new MeshData();
  function blade(origin:T.Vector3,ang:number,lean:number,width:number,length:number,bow:number,rows:number){
    const q=new T.Quaternion().setFromEuler(new T.Euler(lean,ang,0,'YXZ'));
    const first=data.p.length/3;
    for(let i=0;i<=rows;i++)for(let j=0;j<3;j++){
      const u=j/2,t=i/rows,s=u-.5;
      const p=vec(s*width,length*t,bow*t*t*length-Math.abs(s)*.15*width*Math.sin(t*Math.PI));
      const n=vec(s*.83,.22-2*bow*t,1).normalize().applyQuaternion(q);
      data.vertex(p.applyQuaternion(q).add(origin),n,u,t,.73+.27*t);
      if(i&&j){const k=first+i*3+j;data.quad(k-4,k-3,k,k-1);}
    }
  }
  if(kind==='carpet'){
    for(let j=0;j<6;j++){
      const side=j%2?1:-1,ph=Math.floor(j/2);
      blade(vec(ph*.37-.38,.06+ph*.023,Math.sin(ph*1.7)*.11),side*1.43+ph*.52,.65+ph*.14,.43,.53+ph*.032,.27,2);
    }
    blade(vec(-.45,-.02,0),Math.PI/2,Math.PI/2,.045,1.12,-.04,2);
  }else blade(vec(),0,0,1,1,kind==='moss'?.23:kind==='sword'?.25:kind==='crypt'?.31:.18,kind==='moss'?3:kind==='stem'?3:9);
  return geometry(data.pack());
}
function batch(geo:T.BufferGeometry,material:T.Material,records:Batch){
  const mesh=new T.InstancedMesh(geo,material,records.colors.length/3);
  mesh.instanceMatrix=new T.InstancedBufferAttribute(records.matrices,16);
  mesh.instanceColor=new T.InstancedBufferAttribute(records.colors,3);
  mesh.computeBoundingSphere();return mesh;
}
const lod={value:0};
function leafMaterial(tex:T.Texture,kind:LeafKind){
  const moss=kind==='moss',carpet=kind==='carpet';
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:tex},clock,night,evening,lod},side:T.DoubleSide,alphaToCoverage:true,
    vertexShader:[
      'uniform float clock;uniform float lod;varying vec2 vUv;varying vec3 col;varying vec3 w;varying vec3 norm;',
      'void main(){vUv=uv;vec4 wp=instanceMatrix*vec4(position,1.);vec3 root=instanceMatrix[3].xyz;',
      'float tip=uv.y;float d=length(wp.xyz-root);float phase=root.x*.18+root.z*.22;',
      'wp.x+=sin(clock*.73+phase)*d*tip*.026;wp.z+=cos(clock*.46+phase*.9)*d*tip*.014;',
      'w=wp.xyz;norm=normalize(mat3(instanceMatrix)*normal);col=instanceColor;',
      'gl_Position=projectionMatrix*viewMatrix*wp;',
      moss||carpet?'if(lod>.5 && distance(root,cameraPosition)>53. && fract(root.x*12.77+root.z*2.74) < .33*lod)gl_Position=vec4(2.,2.,2.,1.);':'',
      '}'].join('\n'),
    fragmentShader:[
      'uniform sampler2D atlas;uniform float clock;uniform float night;uniform float evening;varying vec2 vUv;varying vec3 col;varying vec3 w;varying vec3 norm;',
      causticFunction,
      'void main(){vec4 tex=texture2D(atlas,vUv);float a=smoothstep(.23,.64,tex.a);if(a<.045)discard;',
      'vec3 n=normalize(norm);vec3 l=normalize(vec3(-.30,.92,.35));vec3 eye=normalize(cameraPosition-w);',
      'float incidence=abs(dot(n,l));float shade=.56+.56*incidence+.13*max(0.,dot(-n,l));',
      moss?'shade*=.72+.46*vUv.y;':carpet?'shade*=.89+.16*vUv.y;':'shade*=.72+.38*vUv.y;',
      'float glint=pow(max(0.,dot(faceforward(n,-eye,n),normalize(l+eye))),19.)*.037;',
      'vec3 val=col*(.39+.84*tex.rgb)*shade+col*glint;',
      'val*=1.+waterLight(w,clock)*(.48+.52*incidence);val=mix(val,val*vec3(1.12,.79,.55),evening);',
      'val=mix(val,val*vec3(.054,.096,.19)+vec3(.0006,.0011,.0021),night);gl_FragColor=vec4(val,a);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')
  });
}
export function addScape(scene:T.Scene,data:WorldData,lite:boolean) {
  const solids:T.Mesh[]=[], counts:Record<string,number>={};
  for(const key of ['soil','rock','wood'] as const){
    const mat=wet(new T.MeshStandardMaterial({map:bitmapTexture(data.maps[key]),vertexColors:true,side:T.DoubleSide,roughness:key==='wood'?.74:.87,metalness:key==='rock'?.055:0}));
    const geo=geometry(data.hard[key]),mesh=new T.Mesh(geo,mat);
    computeBoundsTree.call(geo);mesh.raycast=acceleratedRaycast;mesh.castShadow=key!=='soil';mesh.receiveShadow=true;mesh.name=key;
    scene.add(mesh);solids.push(mesh);
  }
  const gMat=wet(new T.MeshStandardMaterial({color:0xffffff,roughness:.86}));
  const granules=batch(new T.IcosahedronGeometry(1,0),gMat,data.plants.grains);granules.receiveShadow=true;scene.add(granules);
  counts.granules=granules.count;
  const stems=new T.Mesh(geometry(data.plants.stalks),wet(new T.MeshStandardMaterial({vertexColors:true,roughness:.7})));scene.add(stems);
  for(const key of Object.keys(data.plants.batches) as LeafKind[]){
    const tex=bitmapTexture(data.maps[key],false),mat=leafMaterial(tex,key),inst=batch(leafGeometry(key),mat,data.plants.batches[key]);
    inst.name=key;scene.add(inst);counts[key]=inst.count;
  }
  lod.value=lite?1:0;
  const ray=new T.Raycaster();(ray as T.Raycaster & {firstHitOnly:boolean}).firstHitOnly=true;
  const down=vec(0,-1,0);
  function surface(x:number,z:number,maxY=44){ray.set(vec(x,maxY,z),down);return ray.intersectObjects(solids,false)[0];}
  return {solids,counts,surface,reduceFar:()=>{lod.value=1;}};
}
export type ScapeView=ReturnType<typeof addScape>;
