import * as T from 'three';
import {vec,TAU} from './shared';
import {clock,night,evening} from './lighting';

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
  const wallMat=new T.ShaderMaterial({uniforms:{night,evening},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[
      'varying vec3 w;uniform float night;uniform float evening;void main(){',
      'float spot=exp(-dot((w.xy-vec2(-51.,66.))/vec2(128.,76.),(w.xy-vec2(-51.,66.))/vec2(128.,76.)));',
      'float shaded=exp(-pow(abs(w.x+1.)/72.,4.)-pow(abs(w.y-14.)/44.,4.));',
      'float noise=fract(sin(dot(floor(w.xy*28.),vec2(12.74,78.36)))*4375.54);',
      'vec3 col=vec3(.206,.199,.181)+spot*.053-shaded*.113+(noise-.5)*.0015;',
      'col=mix(col,col*vec3(1.07,.80,.64),evening);col=mix(col,col*vec3(.08,.13,.24)+vec3(.007,.012,.024),night);gl_FragColor=vec4(col,1.);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  box(group,[2400,1100,.5],[0,180,-66],wallMat);
  const floor=box(group,[2200,1,1000],[0,-71,-30],grainMaterial(0xac936e,true));floor.receiveShadow=true;
  const walnut=grainMaterial(0x42382e), edge=grainMaterial(0x382f27);
  box(group,[89.8,69.7,44.7],[0,-35.35,-.1],edge);
  const lid=box(group,[91.3,1.35,46.1],[0,-.77,0],walnut);lid.receiveShadow=true;
  for(const x of [-22.4,22.4])box(group,[44.53,67.55,.76],[x,-35.55,22.39],walnut);
  box(group,[89.4,.22,44.7],[0,-.04,0],new T.MeshStandardMaterial({color:0x22241e,roughness:.88}));
  const metal=new T.MeshStandardMaterial({color:0x484b47,metalness:.68,roughness:.28});
  const black=new T.MeshStandardMaterial({color:0x252823,metalness:.5,roughness:.33});
  const silver=new T.MeshStandardMaterial({color:0x989d95,metalness:.6,roughness:.23});
  box(group,[86,.79,2.02],[0,51.2,-1.7],metal);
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
  box(group,[89,.065,.08],[0,43,21.9],waterline);
  for(const x of [-44.44,44.44])box(group,[.085,.07,44],[x,43,0],waterline);
  const tubing=new T.MeshPhysicalMaterial({color:0xc4cfc1,roughness:.13,metalness:.21,transparent:true,opacity:.30,depthWrite:false});
  const hose=new T.MeshStandardMaterial({color:0x304238,roughness:.5});
  for(const [x,h] of [[35,25],[39,37]]){
    pipe(group,[[x,h,-18.5],[x,40,-18.5],[x,45.3,-19],[x,46.1,-21.8],[x,44,-24.5],[x,38,-24.9]],.43,tubing);
    pipe(group,[[x,39,-24.9],[x,24,-25],[x+1,9,-26],[x,0,-26]],.48,hose);
  }
  const bell=new T.Mesh(new T.LatheGeometry([new T.Vector2(.39,0),new T.Vector2(.44,.7),new T.Vector2(.68,1.55),new T.Vector2(1.05,2.2),new T.Vector2(1.18,2.35)],24),tubing);
  bell.position.set(39,37.5,-18.5);bell.rotation.z=Math.PI*.57;group.add(bell);
  for(let i=0;i<6;i++){const ring=new T.Mesh(new T.TorusGeometry(.44,.05,5,12,TAU),polished);ring.rotation.x=Math.PI/2;ring.position.set(35,25+i*.38,-18.5);group.add(ring);}
  const glassScene=new T.Scene();
  const glass=new T.ShaderMaterial({uniforms:{source:{value:null},res:{value:new T.Vector2(1,1)},aqClock:clock},
    transparent:true,depthWrite:false,vertexShader:'varying vec3 w;varying vec3 n;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[
      'uniform sampler2D source;uniform vec2 res;varying vec3 w;varying vec3 n;void main(){',
      'vec3 eye=normalize(cameraPosition-w);float f=pow(1.-abs(dot(eye,normalize(n))),2.4);',
      'vec2 uv=gl_FragCoord.xy/res;vec2 shift=(n.xz*.0017+eye.xy*.001)*f;',
      'vec3 c=texture2D(source,clamp(uv+shift,.001,.999)).rgb;',
      'gl_FragColor=vec4(mix(c,vec3(.48,.52,.46),f*.095),.10+f*.65);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  const pane=(x:number,z:number,rot:number,width:number)=>{const m=new T.Mesh(new T.PlaneGeometry(width,45),glass);m.position.set(x,22.5,z);m.rotation.y=rot;glassScene.add(m);};
  pane(0,22.5,0,90);pane(-45,0,-Math.PI/2,45);pane(45,0,Math.PI/2,45);
  const white=new T.Color(2.6,2.72,2.62),amber=new T.Color(2.1,1.18,.59),moon=new T.Color(.045,.115,.40);
  return {group,glass,glassScene,illuminate:(n:number,e:number)=>{emitter.color.copy(white).lerp(amber,e).lerp(moon,n);waterline.opacity=.53-.39*n;}};
}
