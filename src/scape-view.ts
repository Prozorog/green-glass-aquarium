import * as T from 'three';
import {acceleratedRaycast,computeBoundsTree} from 'three-mesh-bvh';
import {Batch,LeafKind,MeshData,WorldData,floorY,geometry,vec} from './shared';
import {waveTexture,waterSwitch} from './waves';
import {bitmapTexture,causticFunction,clock,evening,night,wet} from './lighting';
import {motionGLSL,motionUniforms,shadowClock} from './motion-shadows';

function leafGeometry(kind:LeafKind,far=false){
  const data=new MeshData();
  function blade(origin:T.Vector3,ang:number,lean:number,width:number,length:number,bow:number,rows:number){
    const q=new T.Quaternion().setFromEuler(new T.Euler(lean,ang,0,'YXZ'));
    const first=data.p.length/3;
    const columns=far?2:['sword','crypt','fern'].includes(kind)?5:3;
    if(far)rows=1;
    for(let i=0;i<=rows;i++)for(let j=0;j<columns;j++){
      const u=j/(columns-1),t=i/rows,s=u-.5;
      const p=vec(s*width,length*t,bow*t*t*length-Math.abs(s)*.15*width*Math.sin(t*Math.PI));
      const n=vec(s*.83,.22-2*bow*t,1).normalize().applyQuaternion(q);
      data.vertex(p.applyQuaternion(q).add(origin),n,u,t,(.69+.31*t)*(.86+.14*Math.cos(ang*3.9+origin.x)));
      if(i&&j){const k=first+i*columns+j;data.quad(k-columns-1,k-columns,k,k-1);}
    }
  }
  if(kind==='carpet'){
    for(let j=0;j<6;j++){
      const side=j%2?1:-1,ph=Math.floor(j/2);
      blade(vec(ph*.37-.38,.06+ph*.023,Math.sin(ph*1.7)*.11),side*1.43+ph*.52,.65+ph*.14,.43,.53+ph*.032,.27,2);
    }
    blade(vec(-.45,-.02,0),Math.PI/2,Math.PI/2,.045,1.12,-.04,2);
  }else if(kind==='moss'){
    blade(vec(),0,.06,.80,1,.32,3);
    blade(vec(0,.12,.015),2.05,.74,.55,.71,.28,2);
    blade(vec(.018,.23,-.02),-1.15,.68,.46,.60,.31,2);
  }else blade(vec(),0,0,1,1,kind==='sword'?.25:kind==='crypt'?.31:.18,kind==='stem'||kind==='feather'?3:12);
  return geometry(data.pack());
}
function batch(geo:T.BufferGeometry,material:T.Material,records:Batch){
  const mesh=new T.InstancedMesh(geo,material,records.colors.length/3);
  mesh.instanceMatrix=new T.InstancedBufferAttribute(records.matrices,16);
  mesh.instanceColor=new T.InstancedBufferAttribute(records.colors,3);
  mesh.computeBoundingSphere();return mesh;
}
function leafMaterial(tex:T.Texture,kind:LeafKind,lite:boolean){
  const moss=kind==='moss',carpet=kind==='carpet';
  return new T.ShaderMaterial({
    vertexColors:true,lights:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...motionUniforms,waveMap:waveTexture,waterEnabled:waterSwitch,atlas:{value:tex},clock,night,evening},side:T.DoubleSide,alphaToCoverage:!lite,
    vertexShader:[
      'uniform float clock;varying vec2 vUv;varying vec3 col;varying vec3 w;varying vec3 norm;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS]; varying vec4 leafShadow;','#endif',
      'void main(){vUv=uv;vec3 root=instanceMatrix[3].xyz;vec3 leaf=position;vec3 leafNormal=normal;',
      ['sword','crypt','fern'].includes(kind)?'float ar=length(instanceMatrix[1].xyz)/length(instanceMatrix[2].xyz);float u=uv.y,edge=uv.x-.5;float twist=(.43+.51*sin(root.x*3.+root.z))*u;mat2 tw=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));leaf.xz=tw*leaf.xz;leaf.z+=ar*(.42*u*u-.089*u)+ar*.09*sin(3.5*u)*u;leaf.y-=.085*u*u*u;leaf.x+=sin(u*4.7+root.x)*u*.20;leaf.z+=edge*edge*.56*sin(u*3.14);leafNormal=normalize(vec3(-edge*.85,-.92*u+.13,1.));leafNormal.xz=tw*leafNormal.xz;':'',
      kind==='crypt'?'leaf.x+=sin(uv.y*22.+root.x)*.07*uv.y;leaf.z+=abs(uv.x-.5)*sin(uv.y*34.+root.z)*.28;':'',
      'vec4 wp=instanceMatrix*vec4(leaf,1.);',
      'float tip=uv.y;float d=length(wp.xyz-root);float phase=root.x*.18+root.z*.22;',
      'wp.x+=sin(clock*.73+phase)*d*tip*.026;wp.z+=cos(clock*.46+phase*.9)*d*tip*.014;',
      'if(abs(wp.x)>40.)wp.x=sign(wp.x)*(40.+3.95*(1.-exp(-(abs(wp.x)-40.)/3.95)));if(abs(wp.z)>18.)wp.z=sign(wp.z)*(18.+3.64*(1.-exp(-(abs(wp.z)-18.)/3.64)));wp.y=min(wp.y,42.66);',
      'w=wp.xyz;norm=normalize(mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz))*leafNormal);col=instanceColor*color;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','leafShadow=directionalShadowMatrix[0]*vec4(wp.xyz+norm*.045,1.);','#endif',
      'gl_Position=projectionMatrix*viewMatrix*wp;',
      '}'].join('\n'),
    fragmentShader:[
      'uniform sampler2D atlas;uniform float clock;uniform float night;uniform float evening;varying vec2 vUv;varying vec3 col;varying vec3 w;varying vec3 norm;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','uniform highp sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS]; varying vec4 leafShadow;','#endif',
      causticFunction,motionGLSL,
      'void main(){vec4 tex=texture2D(atlas,vUv);float a='+ (kind==='feather'?'smoothstep(.015,.34,tex.a)':moss?'smoothstep(.035,.39,tex.a)':'smoothstep(.23,.64,tex.a)')+';if(a<'+(lite?'.44':'.035')+')discard;',
      'vec3 n=normalize(norm);vec3 l=normalize(vec3(-.30,.92,.35));vec3 eye=normalize(cameraPosition-w);',
      'float sun=1.;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0',`vec3 sc=leafShadow.xyz/leafShadow.w;sc.z-=.00042;vec2 texel=vec2(1.65/${lite?'1024.':'2048.'});sun=.25*(texture(directionalShadowMap[0],sc+vec3(texel,0.))+texture(directionalShadowMap[0],sc-vec3(texel,0.))+texture(directionalShadowMap[0],sc+vec3(texel.x,-texel.y,0.))+texture(directionalShadowMap[0],sc+vec3(-texel.x,texel.y,0.)));`,'#endif','sun=min(sun,movingShade(w));',
      'float incidence=abs(dot(n,l));float back=max(0.,-dot(n,eye)*dot(n,l));float sky=smoothstep(8.,31.,w.y);float shade=.46+(.67+1.02*incidence)*sun+.35*back+.32*sky;shade*=mix(1.,depthLight(w.y),waterEnabled);',
      moss?'shade*=.72+.46*vUv.y;':carpet?'shade*=.66+.49*vUv.y+.06*sin(w.x*4.+w.z*2.);':'shade*=.72+.38*vUv.y;',
      'float glint=pow(max(0.,dot(faceforward(n,-eye,n),normalize(l+eye))),19.)*.037;',
      'float pocket=.71+.60*smoothstep(7.,32.,w.y);vec3 val=col*(.24+1.04*tex.rgb)*shade*vec3(.78,.98,.83)*pocket+col*glint*.7;',
      ['sword','crypt','fern'].includes(kind)?'float fold=smoothstep(.45,.54,vUv.x);float ridge=exp(-abs(vUv.x-.50)*74.);val*=.71+.28*fold+.22*ridge+.06*sin(vUv.y*42.+abs(vUv.x-.5)*10.);':'',
      kind==='crypt'?'if(!gl_FrontFacing)val*=vec3(1.29,.79,.58);':'',
      'val+=col*vec3(.42,.45,.10)*back*(.24+.76*sun);val=mix(val,vec3(dot(val,vec3(.24,.67,.09))),.030);val*=1.+waterLight(w,clock)*smoothstep(.0,.74,n.y)*(1.-night);val=mix(val,val*vec3(1.12,.79,.55),evening);',
      'val=mix(val,dot(val,vec3(.22,.70,.08))*vec3(.082,.16,.32)+vec3(.0013,.0027,.0054),night);gl_FragColor=vec4(val,a);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')
  });
}
export function addScape(scene:T.Scene,data:WorldData,lite:boolean) {
  const solids:T.Mesh[]=[], counts:Record<string,number>={};
  const moving:T.InstancedMesh[]=[],detail:{mesh:T.InstancedMesh;near:T.BufferGeometry;far:T.BufferGeometry;bounds:T.Box3}[]=[];
  for(const key of ['soil','rock','wood'] as const){
    const tex=bitmapTexture(data.maps[key]);
    const mat=wet(new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:key==='wood'?.19:key==='rock'?.12:.055,vertexColors:true,side:T.DoubleSide,roughness:key==='wood'?.79:.87,metalness:key==='rock'?.055:0}));
    if(key==='wood'){mat.normalMap=bitmapTexture(data.maps.barkNormal);mat.normalMap.colorSpace=T.NoColorSpace;mat.normalScale.set(.82,.82);mat.bumpMap=null;}
    const geo=geometry(data.hard[key]),mesh=new T.Mesh(geo,mat);
    computeBoundsTree.call(geo);mesh.raycast=acceleratedRaycast;mesh.castShadow=key!=='soil';mesh.receiveShadow=true;mesh.name=key;
    scene.add(mesh);solids.push(mesh);
  }
  const gMat=wet(new T.MeshStandardMaterial({color:0xffffff,roughness:.86}));
  const granules=batch(new T.SphereGeometry(1,8,6),gMat,data.plants.grains);granules.receiveShadow=true;scene.add(granules);
  counts.granules=granules.count;
  const stems=new T.Mesh(geometry(data.plants.stalks),wet(new T.MeshStandardMaterial({vertexColors:true,roughness:.7})));scene.add(stems);
  for(const key of Object.keys(data.plants.batches) as LeafKind[]){
    const tex=bitmapTexture(data.maps[key],false),mat=leafMaterial(tex,key,lite),near=leafGeometry(key),records=data.plants.batches[key];
    counts[key]=records.matrices.length/16;
    if(lite&&(key==='carpet'||key==='moss')){
      const far=leafGeometry(key,true),tiles=new Map<number,number[]>();
      for(let i=0;i<counts[key];i++){
        const tx=Math.floor((records.matrices[i*16+12]+45)/17),tz=Math.floor((records.matrices[i*16+14]+22.5)/15);
        const id=tx*4+tz;if(!tiles.has(id))tiles.set(id,[]);tiles.get(id)!.push(i);
      }
      for(const indices of tiles.values()){
        const matrices=new Float32Array(indices.length*16),colors=new Float32Array(indices.length*3);
        indices.forEach((index,i)=>{matrices.set(records.matrices.subarray(index*16,index*16+16),i*16);colors.set(records.colors.subarray(index*3,index*3+3),i*3);});
        const mesh=batch(near,mat,{matrices,colors});mesh.receiveShadow=true;mesh.computeBoundingBox();
        scene.add(mesh);detail.push({mesh,near,far,bounds:mesh.boundingBox!});
      }
      continue;
    }
    const inst=batch(near,mat,records);inst.name=key;inst.receiveShadow=true;inst.castShadow=true;
    if(inst.castShadow){const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tex,alphaTest:.46,side:T.DoubleSide});
      const begin=mat.vertexShader.slice(mat.vertexShader.indexOf('vec3 root='),mat.vertexShader.indexOf('w=wp.xyz;'));
      depth.onBeforeCompile=sh=>{sh.uniforms.clock=shadowClock;sh.vertexShader='uniform float clock;\n'+sh.vertexShader;
        sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',begin.replaceAll('vUv','uv')+'\nvec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;');};
      depth.customProgramCacheKey=()=>key+'-planted-depth';inst.customDepthMaterial=depth;
    }
    scene.add(inst);
    if(key==='sword'||key==='crypt'||key==='fern')moving.push(inst);
  }
  if(lite)scene.onBeforeRender=(_renderer,_scene,camera)=>{
    for(const tile of detail)tile.mesh.geometry=tile.bounds.distanceToPoint(camera.position)>42?tile.far:tile.near;
  };
  const ray=new T.Raycaster();(ray as T.Raycaster & {firstHitOnly:boolean}).firstHitOnly=true;
  const sight=new T.Raycaster();(sight as T.Raycaster & {firstHitOnly:boolean}).firstHitOnly=true;const line=vec();
  function visibleFrom(from:T.Vector3,target:T.Vector3){line.copy(target).sub(from);sight.far=Math.max(.01,line.length()-.15);sight.set(from,line.normalize());return !sight.intersectObjects(solids,false).length;}
  const down=vec(0,-1,0);
  function surface(x:number,z:number,maxY=44){ray.set(vec(x,maxY,z),down);return ray.intersectObjects(solids,false)[0];}
  const mossBins=new Map<number,number[][]>(),moss=data.plants.batches.moss.matrices;
  const cell=(x:number,z:number)=>Math.floor((x+45)/2)*32+Math.floor((z+23)/2);
  for(let i=0;i<moss.length;i+=16){
    const x=moss[i+12]+moss[i+4]*.68,y=moss[i+13],z=moss[i+14]+moss[i+6]*.68,bin=cell(x,z);
    if(!mossBins.has(bin))mossBins.set(bin,[]);mossBins.get(bin)!.push([x,y,z,y+Math.max(.12,moss[i+5])*.87]);
  }
  function walkHeight(x:number,z:number,maxY=44){
    const base=surface(x,z,maxY)?.point.y??floorY(x,z);let height=base;
    for(const dx of [-2,0,2])for(const dz of [-2,0,2])for(const tip of mossBins.get(cell(x+dx,z+dz))??[]){
      const d2=(tip[0]-x)**2+(tip[2]-z)**2;
      if(d2<.64&&Math.abs(tip[1]-base)<1.16)height=Math.max(height,base+(tip[3]-base)*(1-d2/.64));
    }
    return height;
  }
  return {solids,counts,surface,walkHeight,visibleFrom,moving};
}
export type ScapeView=ReturnType<typeof addScape>;
