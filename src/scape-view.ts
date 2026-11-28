import * as T from 'three';
import {acceleratedRaycast,computeBoundsTree} from 'three-mesh-bvh';
import {Batch,LeafKind,WorldData,floorY,geometry,vec} from './shared';
import {waveTexture,waterSwitch,resting} from './waves';
import {bitmapTexture,causticFunction,clock,evening,night,wet} from './lighting';
import {motionGLSL,motionUniforms,shadowClock} from './motion-shadows';
import {airSwayX,airSwayZ,isAir,leafSurface,swayX,swayZ} from './leaf-shape';
import {sandPathGLSL} from './shared';
import {algae,patinaNoise} from './algae';

const leafWorld=`
  vec3 root=instanceMatrix[3].xyz;
  vec4 wp=instanceMatrix*vec4(position,1.);
  float excursion=length(wp.xyz-root)*uv.y;
  float phase=root.x*.18+root.z*.22;
  if(clock>=0.){
    wp.x+=sin(clock*.73+phase)*excursion*${swayX};
    wp.z+=cos(clock*.46+phase*.9)*excursion*${swayZ};
  }`;
// In air the leaves flutter in a faint room draught: quicker, smaller and in gusts. Never beyond the audited sway.
const airWorld=(still:number)=>`
  vec3 root=instanceMatrix[3].xyz;
  vec4 wp=instanceMatrix*vec4(position,1.);
  float excursion=length(wp.xyz-root)*uv.y;
  float phase=root.x*.37+root.z*.29+root.y*.21;
  if(clock>=0.){
    float gust=(.62+.38*sin(clock*.23+root.x*.05))*${still.toFixed(2)};
    wp.x+=(sin(clock*1.9+phase)*.38+sin(clock*.53+phase*.3)*.62)*excursion*${airSwayX}*gust;
    wp.z+=(cos(clock*1.6+phase*1.3)*.38+cos(clock*.41+phase*.2)*.62)*excursion*${airSwayZ}*gust;
    wp.y+=sin(clock*2.3+phase*1.7)*excursion*${airSwayZ}*.5*gust;
  }`;
const worldFor=(kind:LeafKind)=>isAir(kind)?airWorld(kind==='airmoss'?.25:1):leafWorld;

function leafDepth(tex:T.Texture,kind:LeafKind){
  const world=worldFor(kind);
  const material=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tex,alphaTest:.34,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.clock=shadowClock;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',world+'\nvec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;');
  };
  material.customProgramCacheKey=()=>kind+'-planted-depth';return material;
}

function batch(geo:T.BufferGeometry,material:T.Material,records:Batch){
  const mesh=new T.InstancedMesh(geo,material,records.colors.length/3);
  mesh.instanceMatrix=new T.InstancedBufferAttribute(records.matrices,16);
  mesh.instanceColor=new T.InstancedBufferAttribute(records.colors,3);
  mesh.computeBoundingSphere();return mesh;
}
function tileInstances(records:Batch,width:number,depth:number){
  const tiles=new Map<number,number[]>();
  for(let i=0;i<records.matrices.length/16;i++){
    const x=Math.floor((records.matrices[i*16+12]+45)/width),z=Math.floor((records.matrices[i*16+14]+22.5)/depth);
    const id=x*16+z;if(!tiles.has(id))tiles.set(id,[]);tiles.get(id)!.push(i);
  }
  return Array.from(tiles.values(),indices=>{
    const matrices=new Float32Array(indices.length*16),colors=new Float32Array(indices.length*3);
    const age=records.age?new Float32Array(indices.length):undefined;
    indices.forEach((index,i)=>{
      matrices.set(records.matrices.subarray(index*16,index*16+16),i*16);
      colors.set(records.colors.subarray(index*3,index*3+3),i*3);
      if(age)age[i]=records.age![index];
    });
    return {matrices,colors,age};
  });
}
function leafMaterial(tex:T.Texture,kind:LeafKind,lite:boolean){
  const moss=kind==='moss'||kind==='airmoss',carpet=kind==='carpet',fine=kind==='stem'||kind==='feather',air=isAir(kind);
  return new T.ShaderMaterial({
    vertexColors:true,lights:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...motionUniforms,waveMap:waveTexture,waterEnabled:waterSwitch,atlas:{value:tex},clock,night,evening,algae,resting},side:T.DoubleSide,alphaToCoverage:!lite,
    vertexShader:[
      'uniform float clock,algae,resting;attribute float leafAge;varying float age;varying vec2 vUv;varying vec3 col;varying vec3 w;varying vec3 norm;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS]; varying vec4 leafShadow;','#endif',
      'void main(){vUv=uv;age=leafAge;',worldFor(kind),
      kind==='feather'?'float tuck=resting*smoothstep(22.,34.,root.y)*uv.y*uv.y;wp.xz=mix(wp.xz,root.xz,tuck*.21);wp.y=min(42.69,wp.y+length(wp.xz-root.xz)*tuck*.25);':'',
      carpet?'wp.xyz=mix(root,wp.xyz,1.-.89*smoothstep(.12,.67,algae)*clamp(-leafAge,0.,1.));':'',
      'w=wp.xyz;mat3 m=mat3(instanceMatrix);vec3 lengths=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));norm=normalize(m*(normal/lengths));col=instanceColor*color;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','leafShadow=directionalShadowMatrix[0]*vec4(wp.xyz+norm*.045,1.);','#endif',
      'gl_Position=projectionMatrix*viewMatrix*wp;',
      '}'].join('\n'),
    fragmentShader:[
      'uniform sampler2D atlas;uniform float clock;uniform float night;uniform float evening;varying float age;varying vec2 vUv;varying vec3 col;varying vec3 w;varying vec3 norm;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','uniform highp sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS]; varying vec4 leafShadow;','#endif',
      causticFunction,motionGLSL,patinaNoise,
      'void main(){vec4 tex=texture2D(atlas,vUv);float a='+ (kind==='feather'?'smoothstep(.015,.34,tex.a)':moss?'smoothstep(.035,.39,tex.a)':'smoothstep(.23,.64,tex.a)')+';if(a<'+(lite?'.44':'.035')+')discard;',
      'float wear=0.,dryTip=0.,dryEdge=0.;if(age>.45&&algae>.02){vec2 seed=floor(w.xz*.62);float progress=age*smoothstep(.02,.81,algae);',
      'float scatter=patinaNoise(vUv*vec2(11.,15.)+seed);dryTip=progress*smoothstep(.60,1.,vUv.y+.21*scatter);dryEdge=progress*pow(min(1.,abs(vUv.x-.50)*2.12),2.7)*scatter;',
      'wear=min(.85,1.30*dryTip+1.68*dryEdge);float tear=patinaNoise(floor(vUv*vec2(20.,28.))+seed);if(tear>.963&&scatter<.42&&vUv.y>.56&&progress>.24)discard;',
      'a*=1.-.72*dryTip*smoothstep(.63,.86,scatter);if(a<'+(lite?'.44':'.035')+')discard;}',
      'vec3 n=normalize(norm);vec3 l=normalize('+(air?'vec3(-.07,.99,.02)':'vec3(-.30,.92,.35)')+');vec3 eye=normalize(cameraPosition-w);',
      'float sun=1.;',
      '#if NUM_DIR_LIGHT_SHADOWS > 0','vec3 sc=leafShadow.xyz/leafShadow.w;sc.z-=.00042;',
      lite?'vec3 tap=vec3(1.20/1024.,1.20/1024.,0.);sun=(texture(directionalShadowMap[0],sc+tap)+texture(directionalShadowMap[0],sc-tap))*.5;':
        'vec2 texel=vec2(1.65/2048.);sun=.25*(texture(directionalShadowMap[0],sc+vec3(texel,0.))+texture(directionalShadowMap[0],sc-vec3(texel,0.))+texture(directionalShadowMap[0],sc+vec3(texel.x,-texel.y,0.))+texture(directionalShadowMap[0],sc+vec3(-texel.x,texel.y,0.)));',
      '#endif',lite?'':'sun=min(sun,movingShade(w));',
      // Far away the fine leaves keep most of their shadow, so the dense stands stay deep instead of flat and milky.
      fine?'float resolved=smoothstep(28.,110.,distance(cameraPosition,w));sun=mix(sun,.58,resolved*.30);':'',
      'float incidence=abs(dot(n,l));float back=max(0.,-dot(n,eye)*dot(n,l));float sky=smoothstep(8.,31.,w.y);'+
      // Under water the shaded side gets little fill: the insides of stands and the undersides of leaves fall into real shade.
      (kind==='leaf'?'float shade=.24+(.62+.92*incidence)*sun+.24*back+.10*sky;':air?'float shade=.40+(.67+1.02*incidence)*sun+.30*back+.22*sky;':'vec3 facing=gl_FrontFacing?n:-n;float under=step(dot(facing,l),0.)*(1.-.55*back);float shade=(.22+(.58+.86*incidence)*sun*(1.-.45*under)+.30*back+.10*sky)*(1.-.30*under);shade*=mix(1.,depthLight(w.y),waterEnabled);'),
      moss?'shade*=.72+.46*vUv.y;':carpet?'shade*=.66+.49*vUv.y+.06*sin(w.x*4.+w.z*2.);':'shade*=.72+.38*vUv.y;',
      'float glint=pow(max(0.,dot(faceforward(n,-eye,n),normalize(l+eye))),19.)*.037;',
      air?'vec3 val=col*(.24+1.04*tex.rgb)*shade*vec3(.93,1.,.90)*1.05+col*glint*.9;':'float pocket=.70+.36*smoothstep(7.,32.,w.y);vec3 val=col*(.24+1.04*tex.rgb)*shade*vec3(.74,.98,.80)*pocket+col*glint*.7;',
      fine?'val*=1.-.075*resolved;':!moss&&!carpet?'val*=1.+.098*sky;':'',
      kind==='crypt'?'if(!gl_FrontFacing)val*=vec3(1.29,.79,.58);':'',
      'if(wear>0.){vec3 senescent=val*mix(vec3(1.91,1.31,.46),vec3(1.35,.69,.28),min(1.,dryEdge*2.7));val=mix(val,senescent,wear);}',
      air?'val+=col*'+(kind==='leaf'?'vec3(.22,.66,.07)*back*(.30+.70*sun)*1.35':'vec3(.34,.62,.12)*back*(.30+.70*sun)')+';val=mix(val,val*vec3(1.12,.79,.55),evening);':'val+=col*vec3(.16,.46,.05)*back*(.24+.76*sun);if(abs(n.y)>.02)val*=1.+.58*waterLight(w,clock)*smoothstep(.0,.74,abs(n.y))*(1.-night)*(.3+.7*sun);val=mix(val,val*vec3(1.12,.79,.55),evening);',
      'val=mix(val,dot(val,vec3(.22,.70,.08))*vec3(.082,.16,.32)+vec3(.0013,.0027,.0054),night);if(col.r<0.)val=vec3(1.,.006,.005);gl_FragColor=vec4(val,a);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')
  });
}
// The soil's top carries the pale sand path; its faces at the glass show the bed in section:
// 2–4 mm brown-black grains, a few larger pebbles, fine root hairs and the sand layer where the path arrives.
function soilFinish(mat:T.MeshStandardMaterial){
  const base=mat.onBeforeCompile;
  mat.onBeforeCompile=(shader,renderer)=>{
    base.call(mat,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',sandPathGLSL+`
float soilHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 soilCells(vec2 p,float density){
  vec2 cell=floor(p),f=fract(p);float best=9.,id=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 o=vec2(float(i),float(j)),h=vec2(soilHash(cell+o),soilHash(cell+o+17.3));
    float d=length(o+.15+.7*h-f)/(.62+.38*soilHash(cell+o+5.1));
    if(d<best&&soilHash(cell+o+9.7)<density){best=d;id=soilHash(cell+o+3.3);}
  }
  return vec4(best,id,0.,0.);
}
void main() {`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float sand=sandPath(aqWorld.xz);
      if(aqUp<.35){
        // Section through the bed, seen through the glass.
        vec2 s=vec2(abs(aqWorld.z)>21.?aqWorld.x:aqWorld.z,aqWorld.y);
        vec4 g=soilCells(s*3.3,1.);float grain=1.-smoothstep(.55,.95,g.x);
        vec3 soil=mix(vec3(.014,.0090,.0058),vec3(.064,.044,.029),g.y)*(.32+.68*grain)*(.8+.4*soilHash(floor(s*14.)));
        vec4 big=soilCells(s*.62+3.1,.16);float pebble=1.-smoothstep(.36,.46,big.x);
        float dome=sqrt(max(0.,1.-big.x/.46));
        soil=mix(soil,mix(vec3(.055,.048,.040),vec3(.15,.13,.105),big.y)*(.45+.65*dome)*(.85+.3*soilHash(floor(s*20.))),pebble);
        float hair=exp(-pow((fract(s.x*.21+sin(s.y*1.7+s.x*.3)*.45)-.5)*90.,2.))*smoothstep(.52,.7,soilHash(floor(vec2(s.x*.21,s.y*.5))));
        soil=mix(soil,vec3(.13,.105,.075),hair*.7*(1.-pebble));
        // The path is a thin surface layer: in section a light lens about 1–1.5 cm deep that thins out at its edges.
        float depth=(1.15+.08*sin(s.x*1.9)+.05*sin(s.x*5.3+1.))*pow(smoothstep(.02,.9,sand),.7);
        float layer=step(.02,sand)*smoothstep(-depth-.08,-depth+.08,aqWorld.y-(8.5-.159*aqWorld.z));
        vec4 fine=soilCells(s*9.,1.);
        soil=mix(soil,vec3(.36,.30,.22)*(.7+.3*fine.y)*(.75+.25*smoothstep(.9,.4,fine.x)),layer);
        diffuseColor.rgb=soil;
      }else if(sand>.002){
        vec4 fine=soilCells(aqWorld.xz*9.,1.);
        vec3 grit=vec3(.40,.34,.25)*(.78+.32*fine.y)*(.8+.2*smoothstep(.9,.35,fine.x));
        diffuseColor.rgb=mix(diffuseColor.rgb,grit,sand);
      }`);
  };
  mat.customProgramCacheKey=()=>'soil-finish';
}
// Objects above the water are also drawn into the capture seen through Snell's window.
export const airLayer=1;
export function addScape(scene:T.Scene,data:WorldData,lite:boolean,showFaults=false) {
  const solids:T.Mesh[]=[], counts:Record<string,number>={};
  const moving:T.InstancedMesh[]=[],detail:{mesh:T.InstancedMesh;near:T.BufferGeometry;far:T.BufferGeometry;bounds:T.Box3}[]=[];
  for(const key of ['soil','rock','wood'] as const){
    const tex=bitmapTexture(data.maps[key]);
    const mat=wet(new T.MeshStandardMaterial({map:tex,bumpMap:key==='rock'?null:tex,bumpScale:key==='wood'?.19:.055,vertexColors:true,side:T.DoubleSide,roughness:key==='wood'?.79:.87,metalness:key==='rock'?.055:0}),key==='soil'?undefined:key);
    if(key==='soil')soilFinish(mat);
    if(key==='wood'){mat.normalMap=bitmapTexture(data.maps.barkNormal);mat.normalMap.colorSpace=T.NoColorSpace;mat.normalScale.set(.82,.82);mat.bumpMap=null;}
    const geo=geometry(data.hard[key]),mesh=new T.Mesh(geo,mat);
    computeBoundsTree.call(geo);mesh.raycast=acceleratedRaycast;mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=key;
    if(key==='wood')mesh.layers.enable(airLayer);
    scene.add(mesh);solids.push(mesh);
  }
  // The moss hill's core and the bodies of the moss cushions: dark, soft and matte under their fronds.
  const coreMat=wet(new T.MeshStandardMaterial({vertexColors:true,roughness:1,envMapIntensity:.4}));
  const hillMesh=new T.Mesh(geometry(data.hard.hill),coreMat);hillMesh.name='hill';hillMesh.castShadow=true;hillMesh.receiveShadow=true;
  computeBoundsTree.call(hillMesh.geometry);hillMesh.raycast=acceleratedRaycast;scene.add(hillMesh);solids.push(hillMesh);
  const coreMesh=new T.Mesh(geometry(data.plants.cores),coreMat);coreMesh.name='moss cores';coreMesh.receiveShadow=true;coreMesh.castShadow=true;
  coreMesh.layers.enable(airLayer);scene.add(coreMesh);
  const gMat=wet(new T.MeshStandardMaterial({color:0xffffff,roughness:.86}));
  const grainGeometry=new T.SphereGeometry(1,8,6),mirrorGrainGeometry=lite?new T.SphereGeometry(1,6,4):grainGeometry;
  const grainRecords=lite?tileInstances(data.plants.grains,13,11):[data.plants.grains];
  const granules=grainRecords.map(records=>{
    const mesh=batch(grainGeometry,gMat,records);mesh.name='grains';mesh.receiveShadow=true;mesh.computeBoundingBox();scene.add(mesh);return mesh;
  });
  counts.granules=data.plants.grains.colors.length/3;
  const stems=new T.Mesh(geometry(data.plants.stalks),wet(new T.MeshStandardMaterial({vertexColors:true,roughness:.7})));stems.name='stalks';stems.castShadow=true;stems.layers.enable(airLayer);scene.add(stems);
  for(const key of Object.keys(data.plants.batches) as LeafKind[]){
    const tex=bitmapTexture(data.maps[key],false),mat=leafMaterial(tex,key,lite),near=geometry(leafSurface(key)),records=data.plants.batches[key];
    const depth=leafDepth(tex,key);
    if(showFaults)for(const i of data.plants.audit.offenders[key]??[])records.colors[i*3]=-1;
    counts[key]=records.matrices.length/16;
    if(lite&&(key==='carpet'||key==='moss')){
      const far=geometry(leafSurface(key,true));
      for(const tile of tileInstances(records,17,15)){
        const nearTile=near.clone(),farTile=far.clone(),age=new T.InstancedBufferAttribute(tile.age!,1);
        nearTile.setAttribute('leafAge',age);farTile.setAttribute('leafAge',age);
        const mesh=batch(nearTile,mat,tile);mesh.name=key;mesh.receiveShadow=true;mesh.castShadow=true;mesh.customDepthMaterial=depth;mesh.computeBoundingBox();
        scene.add(mesh);detail.push({mesh,near:nearTile,far:farTile,bounds:mesh.boundingBox!});
      }
      continue;
    }
    if(lite&&(key==='stem'||key==='feather')){
      const far=geometry(leafSurface(key,true));
      for(const tile of tileInstances(records,17,15)){
        const geo=near.clone(),farTile=far.clone(),age=new T.InstancedBufferAttribute(tile.age!,1);geo.setAttribute('leafAge',age);farTile.setAttribute('leafAge',age);
        const mesh=batch(geo,mat,tile);mesh.name=key;mesh.receiveShadow=true;mesh.castShadow=true;mesh.customDepthMaterial=depth;mesh.computeBoundingBox();scene.add(mesh);
        detail.push({mesh,near:geo,far:farTile,bounds:mesh.boundingBox!});
      }
      continue;
    }
    near.setAttribute('leafAge',new T.InstancedBufferAttribute(records.age!,1));
    const inst=batch(near,mat,records);inst.name=key;inst.receiveShadow=true;inst.castShadow=true;inst.customDepthMaterial=depth;
    if(isAir(key))inst.layers.enable(airLayer);
    scene.add(inst);
    if(key==='sword'||key==='crypt'||key==='fern')moving.push(inst);
  }
  let forced:'near'|'far'|null=null;
  if(lite)scene.onBeforeRender=(_renderer,_scene,camera)=>{
    if(forced){for(const mesh of granules)mesh.geometry=forced==='far'?mirrorGrainGeometry:grainGeometry;for(const tile of detail)tile.mesh.geometry=tile[forced];return;}
    const mirror=camera.userData.aquariumMirror===true;
    const projected=camera.projectionMatrix.elements[5];
    for(const mesh of granules)mesh.geometry=mirror||mesh.boundingBox!.distanceToPoint(camera.position)>projected*26?mirrorGrainGeometry:grainGeometry;
    for(const tile of detail)tile.mesh.geometry=tile.bounds.distanceToPoint(camera.position)>(mirror?18:25)?tile.far:tile.near;
  };
  const ray=new T.Raycaster();(ray as T.Raycaster & {firstHitOnly:boolean}).firstHitOnly=true;
  const sight=new T.Raycaster();(sight as T.Raycaster & {firstHitOnly:boolean}).firstHitOnly=true;const line=vec();
  const results:T.Intersection[]=[];
  function visibleFrom(from:T.Vector3,target:T.Vector3){line.copy(target).sub(from);sight.far=Math.max(.01,line.length()-.15);sight.set(from,line.normalize());results.length=0;return !sight.intersectObjects(solids,false,results).length;}
  const down=vec(0,-1,0),probe=vec();
  function surface(x:number,z:number,maxY=44){ray.set(probe.set(x,maxY,z),down);results.length=0;return ray.intersectObjects(solids,false,results)[0];}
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
  // Lite: draw every tile once in each detail so no buffer is uploaded mid-flight the first time it switches.
  function warm(render:()=>void){if(!lite)return;for(const mode of ['far','near'] as const){forced=mode;render();}forced=null;}
  return {solids,counts,surface,walkHeight,visibleFrom,moving,warm};
}
export type ScapeView=ReturnType<typeof addScape>;
