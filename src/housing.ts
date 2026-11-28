import * as T from 'three';
import {vec,TAU} from './shared';
import {waterSwitch,waveSample,waveTexture} from './waves';
import {night,evening} from './lighting';
import {algae,glassPatina,patinaNoise} from './algae';
import {grainMaterial,roomLightGLSL,roomMaterial,roomUniforms} from './room-materials';
import {consolidateRoom,furnish,rounded} from './room-layout';
import {bay,cabinetBackZ,glslNumber,ground,room as apartment} from './apartment-plan';

function box(parent:T.Object3D,size:number[],position:number[],material:T.Material){
  const m=new T.Mesh(new T.BoxGeometry(size[0],size[1],size[2]),material);
  m.position.set(position[0],position[1],position[2]);parent.add(m);return m;
}
function pipe(parent:T.Object3D,points:number[][],radius:number,material:T.Material) {
  const curve=new T.CatmullRomCurve3(points.map(p=>vec(p[0],p[1],p[2])));
  const m=new T.Mesh(new T.TubeGeometry(curve,Math.max(10,points.length*5),radius,10,false),material);parent.add(m);return m;
}
export function housing(scene:T.Scene){
  const group=new T.Group();scene.add(group);
  const wallMat=new T.ShaderMaterial({uniforms:{...roomUniforms,night,evening,waveMap:waveTexture,waterEnabled:waterSwitch},vertexShader:'varying vec3 w;varying vec3 n;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[
      waveSample,roomLightGLSL,'varying vec3 w,n;uniform float night;uniform float evening;uniform float waterEnabled;void main(){',
      'vec2 daylight=(vec2(w.x+w.z*.34,w.y)-vec2(-57.,132.))/vec2(260.,152.);float spot=exp(-dot(daylight,daylight));',
      `float shaded=exp(-pow(abs(w.x+1.)/97.,4.)-pow(abs(w.y-14.)/66.,4.))*(1.-smoothstep(${glslNumber(apartment.back)},-35.,w.z));`,
      'float glow=exp(-dot((w-vec3(-7.,106.,-14.))/vec3(94.,108.,173.),(w-vec3(-7.,106.,-14.))/vec3(94.,108.,173.)));',
      'vec3 col=vec3(.190,.183,.166)+spot*.053-shaded*.086+glow*vec3(.041,.049,.050);',
      'vec3 normal=normalize(n);vec2 plane=abs(normal.x)>.5?w.zy:abs(normal.y)>.5?w.xz:w.xy;',
      'vec2 trowel=vec2(plane.x+plane.y*.79,plane.y-plane.x*.21);float longgrain=finishNoise(trowel*vec2(.083,.038))-.50;float finegrain=finishNoise(plane*.314)-.50;',
      'col*=1.+longgrain*.070+finegrain*.034*(1.-smoothstep(.23,.58,length(fwidth(plane))));',
      `float corners=exp(-min(abs(w.x-(${glslNumber(apartment.left)})),abs(w.x-${glslNumber(apartment.right)}))*.064)+exp(-(w.y+70.5)*.081)+exp(-(${glslNumber(apartment.ceiling)}-w.y)*.068);col*=1.-.135*min(1.,corners);`,
      'vec2 ceilingPatch=vec2(w.x*.37,(w.z+5.)*.21);float spill=exp(-dot(ceilingPatch/vec2(35.,19.),ceilingPatch/vec2(35.,19.)));',
      'float pale=1.-smoothstep(9.8,12.7,roomHour);',
      'float d=1./(1.+dot(w-vec3(-161.,81.,-105.),w-vec3(-161.,81.,-105.))*.000033);',
      'col*=mix(.89,1.13,smoothstep(.09,.69,d))*(1.-.19*roomCloud)*mix(vec3(1.),vec3(.78,.89,1.05),pale*.65);',
      'col=mix(col,col*vec3(1.10,.85,.72),roomWarm);',
      'float baySide=1./(1.+dot(w-bayLight,w-bayLight)*.000076);',
      'vec3 nightPlaster=col*vec3(.088,.081,.090)+vec3(.012,.010,.010)+roomTwilight*vec3(.023,.025,.034)*(.43+.77*baySide);',
      'float mottling=1.+longgrain*.13+finegrain*.062+(finishNoise(trowel*.133)-.5)*.048;',
      'nightPlaster*=mottling;',
      'col=mix(col,nightPlaster,roomDark);',
      'if(lampPower>.005){float direct=lampVisibility(w,normal);float face=max(0.,dot(normal,normalize(roomLamp-w)));',
      '   col+=lampFalloff(w)*vec3(.453,.220,.094)*mottling*(.13+.87*face)*(.25+.75*direct);',
      '   vec3 bounce=(w-vec3(66.,88.,-92.))/vec3(149.,161.,200.);col+=vec3(.033,.021,.013)*lampPower*exp(-dot(bounce,bounce));}',
      'if(roomDark>.01)col+=aquariumSpill(w)*vec3(.072,.083,.057)*roomDark;',
      'col+=windowSun(w+normal*.6)*vec3(.44,.204,.083)*(.26+.74*max(0.,-dot(sunRay,normal)));',
      'float ripplePower=tankPower+.24*moonPower;',
      'if(waterEnabled>.5&&spill>.025&&w.y>121.){vec4 ripple=wavesAt(ceilingPatch);float light=wavesAt(ceilingPatch-ripple.yz*3.6).a;col+=vec3(.046,.055,.048)*spill*light*smoothstep(121.,215.,w.y)*ripplePower*(1.+.60*roomDark);}',
      `if(waterEnabled>.5&&w.z<${glslNumber(apartment.back+1)}&&abs(w.x)<112.&&w.y<80.){vec2 wallPatch=vec2(w.x*.43,17.-w.y*.43);vec4 ripple=wavesAt(wallPatch);float light=wavesAt(wallPatch-ripple.yz*2.9).a;float mist=exp(-pow(w.x/67.,2.)-pow((w.y-7.)/36.,2.));col+=vec3(.012,.017,.012)*light*mist*ripplePower;}`,
      'gl_FragColor=vec4(col,1.);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  const {left,right,back,front,ceiling}=apartment;
  const width=right-left,depth=front-back,height=ceiling-ground;
  const xc=(left+right)*.5,yc=(ground+ceiling)*.5,zc=(back+front)*.5;
  function rear(x0:number,x1:number,y0:number,y1:number){
    box(group,[x1-x0,y1-y0,3],[(x0+x1)*.5,(y0+y1)*.5,back-1.5],wallMat);
  }
  function west(z0:number,z1:number,y0:number,y1:number){
    box(group,[3,y1-y0,z1-z0],[left-1.5,(y0+y1)*.5,(z0+z1)*.5],wallMat);
  }
  rear(bay.right,right,ground,ceiling);
  west(bay.returnEnd,front,ground,ceiling);
  for(const [y0,y1] of [[ground,bay.sill],[bay.head,ceiling]]){
    rear(left,bay.right,y0,y1);west(back,bay.returnEnd,y0,y1);
  }
  box(group,[width+2,height,2],[xc,yc,front+1],wallMat);
  box(group,[2,height,depth+2],[right+1,yc,zc],wallMat);
  box(group,[width+3,.6,depth+3],[xc,ceiling+.30,zc],wallMat);
  const floorMat=new T.MeshStandardMaterial({color:0x926d4f,roughness:.49});roomMaterial(floorMat,'floor');
  box(group,[width+2,1,depth+2],[xc,ground-.5,zc],floorMat);
  const room=furnish(group);
  const furniture=new Set<T.MeshStandardMaterial>();
  room.staticRoom.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)furniture.add(o.material);});
  for(const mat of furniture)roomMaterial(mat,
    mat===room.curtain?'curtain':mat===room.shade?'lantern':mat===room.tableStone?'stone':mat===room.rug?'rug':
    room.greens.includes(mat)?'leaf':room.ceramics.includes(mat)?'ceramic':'furniture');
  consolidateRoom(room.staticRoom);consolidateRoom(room.tankTools);
  const contactMat=new T.ShaderMaterial({uniforms:{night},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float night;varying vec2 p;void main(){vec2 d=max(abs(p)-vec2(.64,.48),vec2(0.));float s=exp(-dot(d,d)*29.);float fade=(1.-smoothstep(.89,1.,abs(p.x)))*(1.-smoothstep(.89,1.,abs(p.y)));gl_FragColor=vec4(.007,.006,.004,s*.44*fade*(1.-.38*night));}'});
  const contact=new T.Mesh(new T.PlaneGeometry(139,87),contactMat);contact.rotation.x=-Math.PI/2;contact.position.set(0,-70.487,-1.8);group.add(contact);
  const walnut=grainMaterial(0x42382e), edge=grainMaterial(0x382f27);
  roomMaterial(walnut,'cabinet');roomMaterial(edge,'cabinet');
  box(group,[89.8,69.7,44.7],[0,-35.35,-.1],edge);
  const lid=box(group,[91.3,1.35,46.1],[0,-.77,0],walnut);lid.receiveShadow=true;
  const ledge=new T.Mesh(rounded(13,1.23,6.85,.56),walnut);
  ledge.position.set(38,-.76,-24.3);group.add(ledge);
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
  pipe(group,[[42.9,51.17,-2.55],[44.3,50.5,-4.1],[44.7,46,-8.7],[44.8,37,-22.8],[44.3,5,-25.1],[44.3,-48,-24.8],[48,-69.9,-31],[46,-70.1,-61],[43,-69.7,-91],[43,-66.8,cabinetBackZ+4],[43,-54,cabinetBackZ+.8]],.14,black);
  pipe(group,[[34,-53.3,-44.8],[35,-55,-48.2],[39,-69.9,-50],[42,-70.1,-64],[40,-70.1,-92],[40,-64.3,cabinetBackZ+2.7],[40,-54,cabinetBackZ+.8]],.23,black);
  box(group,[7.2,5.4,.32],[41.5,-54,cabinetBackZ],silver);
  for(const x of [40,43])box(group,[1.6,1.7,.52],[x,-54,cabinetBackZ+.3],black);
  const white=new T.Color(2.6,2.72,2.62),moon=new T.Color(.045,.115,.40);
  const cleanPipe=tubing.color.clone(),stainedPipe=new T.Color(0x799956),cleanHose=hose.color.clone(),stainedHose=new T.Color(0x515936);
  return {group,room,illuminate:(power:number,moonlight:number,dark:number,hour:number)=>{
    emitter.color.copy(white).multiplyScalar(power);
    emitter.color.r+=moon.r*moonlight;emitter.color.g+=moon.g*moonlight;emitter.color.b+=moon.b*moonlight;
    waterline.opacity=.53-.39*(1-power)*dark;meniscus.opacity=waterSwitch.value*waterline.opacity;
    room.updateClock(hour);
  },
    algae:(amount:number)=>{tubing.color.copy(cleanPipe).lerp(stainedPipe,amount*.59);hose.color.copy(cleanHose).lerp(stainedHose,amount*.59);}};
}
