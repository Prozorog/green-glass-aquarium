import * as T from 'three';
import {vec,TAU} from './shared';
import {waterSwitch,waveSample,waveTexture} from './waves';
import {night,evening} from './lighting';
import {algae,glassPatina,patinaNoise} from './algae';

export const roomBounds=new T.Box3(vec(-330,-70.5,-182.5),vec(330,229.7,570));

function box(parent:T.Object3D,size:number[],position:number[],material:T.Material){
  const m=new T.Mesh(new T.BoxGeometry(size[0],size[1],size[2]),material);
  m.position.set(position[0],position[1],position[2]);parent.add(m);return m;
}
function pipe(parent:T.Object3D,points:number[][],radius:number,material:T.Material) {
  const curve=new T.CatmullRomCurve3(points.map(p=>vec(p[0],p[1],p[2])));
  const m=new T.Mesh(new T.TubeGeometry(curve,Math.max(10,points.length*5),radius,10,false),material);parent.add(m);return m;
}
function grainMaterial(base:T.ColorRepresentation,floor=false){
  const mat=new T.MeshStandardMaterial({color:base,roughness:.52,metalness:.05});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localGrain;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalGrain=position;');
    s.fragmentShader='varying vec3 localGrain;\n'+s.fragmentShader;
    const coords=floor?'localGrain.x*.7+localGrain.z*.07':'localGrain.x+localGrain.z*.6';
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat gx='+coords+';float gy=localGrain.'+(floor?'z':'y')+';float w=gx*.91+.28*sin(gy*.13+gx*.41)+.11*sin(gy*.4+gx*.7);float g=sin(w*5.+2.*sin(w*2.4))*.09+sin(w*18.+sin(gy*.16))*.048+sin(w*.73)*.13;diffuseColor.rgb*=.87+g;');
  };
  mat.customProgramCacheKey=()=>floor?'oak':'walnut';return mat;
}
export function housing(scene:T.Scene){
  const group=new T.Group();scene.add(group);
  const wallMat=new T.ShaderMaterial({uniforms:{night,evening,waveMap:waveTexture,waterEnabled:waterSwitch},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[
      waveSample,'varying vec3 w;uniform float night;uniform float evening;uniform float waterEnabled;void main(){',
      'vec2 daylight=(vec2(w.x+w.z*.34,w.y)-vec2(-57.,132.))/vec2(260.,152.);float spot=exp(-dot(daylight,daylight));',
      'float shaded=exp(-pow(abs(w.x+1.)/97.,4.)-pow(abs(w.y-14.)/66.,4.))*(1.-smoothstep(-182.,-35.,w.z));',
      'float glow=exp(-dot((w-vec3(-7.,106.,-14.))/vec3(94.,108.,173.),(w-vec3(-7.,106.,-14.))/vec3(94.,108.,173.)));',
      'vec3 col=vec3(.190,.183,.166)+spot*.053-shaded*.086+glow*vec3(.041,.049,.050);',
      'vec2 ceilingPatch=vec2(w.x*.37,(w.z+5.)*.21);float spill=exp(-dot(ceilingPatch/vec2(35.,19.),ceilingPatch/vec2(35.,19.)));',
      'if(waterEnabled>.5&&spill>.025&&w.y>121.){vec4 ripple=wavesAt(ceilingPatch);float light=wavesAt(ceilingPatch-ripple.yz*3.6).a;col+=vec3(.040,.047,.035)*spill*light*smoothstep(121.,228.,w.y);}',
      'if(waterEnabled>.5&&w.z<-180.&&abs(w.x)<112.&&w.y<80.){vec2 wallPatch=vec2(w.x*.43,17.-w.y*.43);vec4 ripple=wavesAt(wallPatch);float light=wavesAt(wallPatch-ripple.yz*2.9).a;float spill=exp(-pow(w.x/67.,2.)-pow((w.y-7.)/36.,2.));col+=vec3(.016,.021,.014)*light*spill;}',
      'col=mix(col,col*vec3(1.07,.80,.64),evening);col=mix(col,col*vec3(.08,.13,.24)+vec3(.007,.012,.024),night);gl_FragColor=vec4(col,1.);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  box(group,[661,301,.5],[0,79.5,-182.75],wallMat);
  for(const x of [-330.25,330.25])box(group,[.5,301,752],[x,79.5,193.4],wallMat);
  box(group,[661,.6,752],[0,230,193.4],wallMat);
  const floor=box(group,[661,1,752],[0,-71,193.4],grainMaterial(0xac936e,true));floor.receiveShadow=true;
  const contactMat=new T.ShaderMaterial({uniforms:{night},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float night;varying vec2 p;void main(){vec2 d=max(abs(p)-vec2(.64,.48),vec2(0.));float s=exp(-dot(d,d)*29.);float fade=(1.-smoothstep(.89,1.,abs(p.x)))*(1.-smoothstep(.89,1.,abs(p.y)));gl_FragColor=vec4(.007,.006,.004,s*.44*fade*(1.-.38*night));}'});
  const contact=new T.Mesh(new T.PlaneGeometry(139,87),contactMat);contact.rotation.x=-Math.PI/2;contact.position.set(0,-70.487,-1.8);group.add(contact);
  const walnut=grainMaterial(0x42382e), edge=grainMaterial(0x382f27);
  box(group,[89.8,69.7,44.7],[0,-35.35,-.1],edge);
  const lid=box(group,[91.3,1.35,46.1],[0,-.77,0],walnut);lid.receiveShadow=true;
  for(const x of [-22.4,22.4])box(group,[44.53,67.55,.76],[x,-35.55,22.39],walnut);
  box(group,[87.8,65.6,.44],[0,-35.12,-22.53],walnut);
  box(group,[89.4,.22,44.7],[0,-.04,0],new T.MeshStandardMaterial({color:0x22241e,roughness:.88}));
  const metal=new T.MeshStandardMaterial({color:0x484b47,metalness:.68,roughness:.28});
  const bar=metal.clone();
  bar.onBeforeCompile=shader=>{
    shader.uniforms.algae=algae;shader.vertexShader='varying vec3 barPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbarPosition=position;');
    shader.fragmentShader='varying vec3 barPosition;\n'+patinaNoise+'\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+
      'float dust=step(.36,barPosition.y)*smoothstep(.48,.79,patinaNoise(barPosition.xz*3.8)+patinaHash(barPosition.xz*17.)*.34);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.235,.181),algae*dust*.63);');
  };
  const black=new T.MeshStandardMaterial({color:0x252823,metalness:.5,roughness:.33});
  const silver=new T.MeshStandardMaterial({color:0x989d95,metalness:.6,roughness:.23});
  box(group,[86,.79,2.02],[0,51.2,-1.7],bar);
  const emitter=new T.MeshBasicMaterial({color:new T.Color(2.6,2.72,2.62)});
  box(group,[85.5,.15,1.68],[0,50.74,-1.7],emitter);
  for(const sign of [-1,1]){
    box(group,[1.05,1.6,2.15],[sign*44.7,44.8,-1.7],black);
    pipe(group,[[sign*44.7,45.4,-1.7],[sign*44.7,49.9,-1.7],[sign*44.25,50.75,-1.7],[sign*41.4,50.77,-1.7]],.145,silver);
    box(group,[.34,.91,2.05],[sign*42.92,51.19,-1.7],black);
  }
  const polished=new T.MeshPhysicalMaterial({color:0xbfcfc2,roughness:.12,metalness:.32,transparent:true,opacity:.47,depthWrite:false});
  const waterline=new T.MeshBasicMaterial({color:0xd5d7c8,transparent:true,opacity:.53,depthWrite:false});
  for(const y of [.15,45]){
    for(const z of [-22.5,22.5])box(group,[90,.095,.28],[0,y,z],polished);
    for(const x of [-45,45])box(group,[.25,.095,45],[x,y,0],polished);
  }
  for(const x of [-45,45])for(const z of [-22.5,22.5]){
    box(group,[.13,45,.20],[x,22.5,z],polished);
    box(group,[.075,44.8,.09],[x-Math.sign(x)*.7,22.5,z],waterline);
  }
  const meniscus=waterline.clone();
  for(const z of [-21.9,21.9])box(group,[89,.065,.08],[0,43,z],meniscus);
  for(const x of [-44.44,44.44])box(group,[.085,.07,44],[x,43,0],meniscus);
  glassPatina(group);
  const tubing=new T.MeshPhysicalMaterial({color:0xc4cfc1,roughness:.13,metalness:.21,transparent:true,opacity:.30,depthWrite:false});
  const hose=new T.MeshStandardMaterial({color:0x304238,roughness:.5});
  const canister=new T.Mesh(new T.CylinderGeometry(7.7,8.2,16.1,36),black);canister.position.set(34,-62.35,-38.2);group.add(canister);
  const cap=new T.Mesh(new T.CylinderGeometry(8.35,8.35,2.0,36),edge);cap.position.set(34,-53.2,-38.2);group.add(cap);
  const seal=new T.Mesh(new T.CylinderGeometry(8.28,8.28,.62,36),metal);seal.position.set(34,-54.37,-38.2);group.add(seal);
  for(const [x,h] of [[35,25],[39,37]]){
    pipe(group,[[x,h,-18.5],[x,40,-18.5],[x,45.3,-19],[x,46.1,-21.8],[x,44,-24.5],[x,38,-24.9]],.43,tubing);
    const inlet=x===35?31.3:36.7;
    pipe(group,[[x,39,-24.9],[x,24,-25],[x+1,9,-26],[x,0,-26],[x,-31,-27.8],[x+1,-42,-32],[inlet,-45,-38.2],[inlet,-51,-38.2]],.51,hose);
    const nut=new T.Mesh(new T.CylinderGeometry(1.13,1.28,1.9,10),black);nut.position.set(inlet,-51.4,-38.2);group.add(nut);
  }
  const bell=new T.Mesh(new T.LatheGeometry([new T.Vector2(.39,0),new T.Vector2(.44,.7),new T.Vector2(.68,1.55),new T.Vector2(1.05,2.2),new T.Vector2(1.18,2.35)],24),tubing);
  bell.position.set(39,37.5,-18.5);bell.rotation.z=Math.PI*.57;group.add(bell);
  for(let i=0;i<6;i++){const ring=new T.Mesh(new T.TorusGeometry(.44,.05,5,12,TAU),polished);ring.rotation.x=Math.PI/2;ring.position.set(35,25+i*.38,-18.5);group.add(ring);}
  pipe(group,[[42.9,51.17,-2.55],[44.3,50.5,-4.1],[44.7,46,-8.7],[44.8,37,-22.8],[44.3,5,-25.1],[44.3,-48,-24.8],[48,-69.9,-31],[52,-70.1,-61],[61,-70.1,-124],[66,-67.2,-178],[66,-54,-182.2]],.14,black);
  pipe(group,[[34,-53.3,-44.8],[35,-55,-48.2],[39,-69.9,-50],[46,-70.1,-58],[57,-70.1,-98],[64,-70.1,-159],[64,-64.3,-180],[64,-54,-182.2]],.23,black);
  box(group,[7.2,5.4,.32],[65,-54,-182.15],silver);
  for(const x of [64,66])box(group,[1.6,1.7,.52],[x,-54,-181.9],black);
  const white=new T.Color(2.6,2.72,2.62),amber=new T.Color(2.1,1.18,.59),moon=new T.Color(.045,.115,.40);
  const cleanPipe=tubing.color.clone(),stainedPipe=new T.Color(0x799956),cleanHose=hose.color.clone(),stainedHose=new T.Color(0x515936);
  return {group,illuminate:(n:number,e:number)=>{emitter.color.copy(white).lerp(amber,e).lerp(moon,n);waterline.opacity=.53-.39*n;meniscus.opacity=waterSwitch.value*waterline.opacity;},
    algae:(amount:number)=>{tubing.color.copy(cleanPipe).lerp(stainedPipe,amount*.59);hose.color.copy(cleanHose).lerp(stainedHose,amount*.59);}};
}
