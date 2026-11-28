import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vec,TAU} from './shared';
import {waterSwitch,waveSample,waveTexture} from './waves';
import {night} from './lighting';
import {algae,glassPatina} from './algae';
import {materialRelief,roomLightGLSL,roomUniforms} from './room-materials';
import {canister,floor,glslNumber as number,ground,mat,pendant,table,tankBox,wall,wallZ} from './corner';

const rounded=(w:number,h:number,d:number,r:number,segments=2)=>new RoundedBoxGeometry(w,h,d,segments,r);
function box(parent:T.Object3D,size:number[],position:number[],material:T.Material){
  const m=new T.Mesh(new T.BoxGeometry(size[0],size[1],size[2]),material);
  m.position.set(position[0],position[1],position[2]);parent.add(m);return m;
}
function pipe(parent:T.Object3D,points:number[][],radius:number,material:T.Material) {
  const curve=new T.CatmullRomCurve3(points.map(p=>vec(p[0],p[1],p[2])));
  const m=new T.Mesh(new T.TubeGeometry(curve,Math.max(10,points.length*6),radius,10,false),material);parent.add(m);return m;
}

const plaster=`
vec3 plasterAlbedo(vec2 w){
  vec2 trowel=vec2(w.x*.82+w.y*.57,w.y*.82-w.x*.57);
  float sweep=finishNoise(trowel*vec2(.021,.052))-.5;
  float swirl=finishNoise(w*.071+vec2(sweep*1.7,0.))-.5;
  float fine=finishNoise(w*.43)-.5;
  float streak=finishNoise(vec2(w.x*.11,w.y*.0042))-.5;
  float drip=finishNoise(vec2(w.x*.37,w.y*.011+7.))-.5;
  float clean=1.-smoothstep(.25,.70,length(fwidth(w*.43)));
  float cloud=finishNoise(w*.017+vec2(3.,9.))-.5;
  float tone=1.+sweep*.085+swirl*.055+fine*.026*clean+streak*.060+drip*.022+cloud*.07;
  return vec3(.69,.775,.865)*tone;
}`;

export function housing(scene:T.Scene){
  const group=new T.Group();scene.add(group);
  // The wall: lime plaster lit by the pendant pool, side daylight and, at night, the tank.
  const wallMat=new T.ShaderMaterial({uniforms:{...roomUniforms,night,waveMap:waveTexture,waterEnabled:waterSwitch},
    vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[waveSample,roomLightGLSL,plaster,'varying vec3 w;uniform float night;uniform float waterEnabled;void main(){',
      'vec3 col=plasterAlbedo(w.xy)*wallLight(w);',
      'float spill=aquariumSpill(vec3(w.x,w.y,-12.));col+=vec3(.010,.013,.010)*spill*roomDark;',
      'float ripplePower=tankPower+.24*moonPower;',
      `if(waterEnabled>.5&&abs(w.x)<96.&&w.y>-6.&&w.y<82.){vec2 spot=vec2(w.x*.43,17.-w.y*.43);vec4 ripple=wavesAt(spot);float light=wavesAt(spot-ripple.yz*2.9).a;float mist=exp(-pow(w.x/62.,2.)-pow((w.y-24.)/34.,2.));col+=vec3(.026,.032,.030)*light*mist*ripplePower;}`,
      'gl_FragColor=vec4(col,1.);',
      '#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  const wallMesh=new T.Mesh(new T.PlaneGeometry(wall.right-wall.left,wall.top-ground),wallMat);
  wallMesh.position.set((wall.left+wall.right)*.5,(wall.top+ground)*.5,wallZ);group.add(wallMesh);
  // Oak floor boards in the soft shadow under the table.
  const floorMat=new T.ShaderMaterial({uniforms:{...roomUniforms},
    vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:[roomLightGLSL,'varying vec3 w;void main(){',
      'vec2 pos=w.xz;float row=floor(pos.y/17.5),shift=finishHash(vec2(row,27.))*148.;float board=floor((pos.x+shift)/111.);',
      'float seam=abs(fract(pos.y/17.5+.5)-.5)*17.5,joint=abs(fract((pos.x+shift)/111.+.5)-.5)*111.;',
      'float ed=smoothstep(.02,.2+fwidth(pos.y)*1.5,seam)*smoothstep(.03,.25+fwidth(pos.x)*1.5,joint);',
      'float skew=finishHash(vec2(row,board))*38.,pattern=pos.y+skew+.42*sin(pos.x*.027+skew)+.43*finishNoise(vec2(pos.x*.018,pos.y*.12));',
      'float grain=sin(pattern*4.25)+sin(pattern*9.53+sin(pos.x*.043)*2.5)*.28,clean=1.-smoothstep(.18,.65,fwidth(pattern));',
      'vec3 base=vec3(.150,.094,.058)*(.86+.22*finishHash(vec2(board,row))+grain*.05*clean)*mix(.80,1.,ed);',
      'vec3 col=base*floorLight(w);',
      'vec3 eye=normalize(cameraPosition-w);col+=pow(max(0.,dot(normalize(eye+normalize(vec3(-1.,.45,.25))),vec3(0.,1.,0.))),30.)*skyLight*vec3(.05,.055,.06)*ed;',
      'gl_FragColor=vec4(col,1.);','#include <tonemapping_fragment>','#include <colorspace_fragment>','}'].join('\n')});
  const floorMesh=new T.Mesh(new T.PlaneGeometry(floor.right-floor.left,floor.front-wallZ),floorMat);
  floorMesh.rotation.x=-Math.PI/2;floorMesh.position.set(0,ground,(floor.front+wallZ)*.5);group.add(floorMesh);

  // The reclaimed console table. Grain runs along each part; cracks, knots and saw marks are drawn in the shader.
  const timber=new T.MeshStandardMaterial({color:0xffffff,roughness:.68,metalness:0,envMapIntensity:.55});
  timber.onBeforeCompile=s=>{
    Object.assign(s.uniforms,roomUniforms);
    s.vertexShader='varying vec3 woodPoint;varying vec3 woodNormal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwoodPoint=(modelMatrix*vec4(position,1.)).xyz;woodNormal=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader='varying vec3 woodPoint;varying vec3 woodNormal;\n'+roomLightGLSL+materialRelief+`
      float woodNoise(vec2 p){return finishNoise(p)*.62+finishNoise(p*2.3+7.)*.38;}
      // Grain coordinates along each part, then deep checks (x), knots (y), worn edges (z) and end grain (w).
      vec4 timberPattern(vec3 p,vec3 n,out vec2 grainUv){
        bool slab=p.y>${number(table.top-table.thick-.15)};
        vec3 a=abs(n);
        if(slab)grainUv=a.y>.6?p.xz:a.z>.6?vec2(p.x,p.y*1.7+p.z*.1):vec2(p.z,p.y);
        else grainUv=a.x>.6?vec2(p.y,p.z):vec2(p.y,p.x);
        if(slab&&a.x>.6){
          float ring=length(vec2(p.z-3.,(p.y+6.5)*1.5));
          float rings=.5+.5*sin(ring*4.2+woodNoise(vec2(ring*.3,p.y))*3.);
          float check=smoothstep(.70,.95,woodNoise(vec2(atan(p.y+6.5,p.z-3.)*6.,ring*.2)));
          return vec4(check*.8,rings,0.,1.);
        }
        float wander=woodNoise(grainUv*vec2(.018,.16))*1.6+woodNoise(grainUv*vec2(.006,.05))*3.;
        float across=grainUv.y+wander;
        // Seasoning checks: long tapered splits along the grain, sparse and irregular.
        float crack=0.;
        for(int i=0;i<3;i++){
          float spacing=i==0?7.3:i==1?11.9:17.1;
          float lane=across/spacing+float(i)*.37;
          float id=floor(lane),local=(fract(lane)-.5)*spacing;
          float seed=finishHash(vec2(id,float(i)*13.1)),seed2=finishHash(vec2(id*1.3+5.,float(i)));
          float len=mix(22.,115.,seed2),center=(finishHash(vec2(id,float(i)+40.))-.5)*190.;
          float along=(grainUv.x-center)/len;
          float taper=max(0.,1.-4.*along*along);
          float width=(.05+.16*seed)*sqrt(taper)*step(.38,seed);
          float wiggle=sin(grainUv.x*.13+seed*7.)*.22+(woodNoise(vec2(grainUv.x*.2,id))-.5)*.3;
          crack=max(crack,1.-smoothstep(width*.45,width+.035,abs(local+wiggle)));
        }
        vec2 cell=floor(grainUv*vec2(.019,.10)),local=(fract(grainUv*vec2(.019,.10))-.5)/vec2(.019,.10);
        float knotSeed=finishHash(cell+3.1);
        float knotDist=length(local/vec2(2.8,1.5));
        float knot=step(.86,knotSeed)*(1.-smoothstep(.55,1.,knotDist));
        float rim=step(.86,knotSeed)*exp(-pow((knotDist-1.2)*2.4,2.));
        float edge=1.-max(a.x,max(a.y,a.z));
        return vec4(crack,knot+rim*.6,smoothstep(.05,.34,edge),0.);
      }
    `+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 grainUv;vec4 pattern=timberPattern(woodPoint,woodNormal,grainUv);
      float fibre=sin(grainUv.y*5.1+woodNoise(grainUv*vec2(.05,.5))*7.)*.5+.5;
      float streaks=woodNoise(grainUv*vec2(.010,.42));
      float blotch=woodNoise(grainUv*vec2(.012,.03)+4.);
      float clean=1.-smoothstep(.3,1.2,length(fwidth(grainUv*vec2(.05,.5))));
      float saw=(sin(length(grainUv-vec2(-140.,90.))*1.6)*.5+.5)*(1.-pattern.w)*step(.6,abs(woodNormal.y))*smoothstep(.5,.8,woodNoise(grainUv*.02));
      // Planks glued along the slab: each a slightly different board.
      float plank=woodPoint.y>${number(table.top-table.thick-.15)}?floor((woodPoint.z+8.)/16.6):floor(woodPoint.x/40.)+7.;
      float board=finishHash(vec2(plank,3.7));
      float seam=woodPoint.y>${number(table.top-.4)}?1.-smoothstep(.05,.16,abs(fract((woodPoint.z+8.)/16.6+.5)-.5)*16.6):0.;
      vec3 wood=mix(vec3(.0100,.0036,.0022),vec3(.026,.0094,.0056),clamp(streaks*.75+blotch*.35+(board-.5)*.25,0.,1.));
      wood*=.80+.30*fibre*clean+.08*saw*clean;
      wood=mix(wood,vec3(.0068,.0024,.0015),pattern.y*.6);
      wood=mix(wood,vec3(.050,.022,.013),pattern.z*.75);
      wood=mix(wood,vec3(.0014,.0007,.0005),max(pattern.x,seam)*.96);
      if(pattern.w>.5)wood=mix(vec3(.010,.0048,.0034),vec3(.022,.011,.0075),pattern.y)*(.8+.3*streaks)*(1.-.8*pattern.x);
      diffuseColor.rgb=wood;`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec3 worldN=normalize(transformDirectionByInverseViewMatrix(normal,viewMatrix));float height=-pattern.x*.32-pattern.y*.05+fibre*.022*clean;
       vec3 bent=roomRelief(woodPoint,worldN,height);normal=normalize((viewMatrix*vec4(bent,0.)).xyz);}`);
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.64,.92,pattern.x)+.06*(1.-streaks)-.10*pattern.z;');
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 tableNormal=normalize(woodNormal);
      outgoingLight+=diffuseColor.rgb*sunPatch(woodPoint+tableNormal*.5)*max(0.,-dot(sunRay,tableNormal))*.9;
      outgoingLight+=diffuseColor.rgb*daylight(woodPoint,tableNormal,.22)*max(0.,-tableNormal.x*.8+.2)*.4;
      #include <opaque_fragment>`);
  };
  timber.customProgramCacheKey=()=>'reclaimed-timber';
  const parts:T.BufferGeometry[]=[];
  const slab=rounded(table.x1-table.x0,table.thick,table.z1-table.z0,1.15,3);
  slab.translate((table.x0+table.x1)*.5,table.top-table.thick*.5,(table.z0+table.z1)*.5);parts.push(slab);
  const legHeight=table.top-table.thick-ground;
  const legX=table.x1-table.inset-table.leg*.5,legZ=[table.z0+table.inset+table.leg*.5,table.z1-table.inset-table.leg*.5];
  for(const sx of [-1,1])for(const z of legZ){
    const leg=rounded(table.leg,legHeight,table.leg,.9,2);leg.translate(sx*legX,ground+legHeight*.5,z);parts.push(leg);
  }
  for(const sx of [-1,1]){
    const rail=rounded(5.2,7.2,legZ[1]-legZ[0]-table.leg+1,.6,2);rail.translate(sx*legX,table.rail,(legZ[0]+legZ[1])*.5);parts.push(rail);
  }
  const tableMesh=new T.Mesh(mergeGeometries(parts.map(g=>g.toNonIndexed()))!,timber);tableMesh.receiveShadow=true;tableMesh.name='table';group.add(tableMesh);
  const levelling=new T.MeshStandardMaterial({color:0x121311,roughness:.9});
  box(group,[91.6,mat.top-mat.bottom,46.4],[0,(mat.top+mat.bottom)*.5,0],levelling).receiveShadow=true;
  box(group,[89.4,.22,44.7],[0,-.04+.5,0],new T.MeshStandardMaterial({color:0x22241e,roughness:.88})).position.y=.08;

  // The pendant: a slim black bar on two steel cables. Its diffuser is the tank light.
  const black=new T.MeshStandardMaterial({color:0x1d1f1c,metalness:.45,roughness:.38});
  const steel=new T.MeshStandardMaterial({color:0xa7aba6,metalness:.85,roughness:.27});
  const {center:pc,width:pw,depth:pd,height:ph}=pendant;
  const body=new T.Mesh(rounded(pw,ph,pd,.55,3),black);body.position.set(pc.x,pc.y+ph*.5,pc.z);group.add(body);
  // The diffuser glows brightest along its middle and falls off softly toward the black frame, like opal acrylic
  // over a row of LEDs: never a flat white slab.
  const glow=new Uint8Array(64*16*4);
  for(let j=0;j<16;j++)for(let i=0;i<64;i++){
    const u=Math.abs((i+.5)/64*2-1),v=Math.abs((j+.5)/16*2-1);
    const level=(1-.42*Math.pow(u,2.4))*(1-.55*Math.pow(v,1.6))*(1-.5*T.MathUtils.smoothstep(u,.9,1))*(1-.5*T.MathUtils.smoothstep(v,.72,1));
    glow.set([255*level,255*level,255*level,255],(j*64+i)*4);
  }
  const glowMap=new T.DataTexture(glow,64,16);glowMap.magFilter=glowMap.minFilter=T.LinearFilter;glowMap.colorSpace=T.SRGBColorSpace;glowMap.needsUpdate=true;
  const emitter=new T.MeshBasicMaterial({color:new T.Color(2.6,2.72,2.62),map:glowMap});
  box(group,[pw-1.6,.08,pd-1.6],[pc.x,pc.y-.03,pc.z],emitter).layers.enable(1);
  for(const sx of [-1,1]){
    const x=pc.x+sx*(pw*.5-5.5);
    const cable=new T.Mesh(new T.CylinderGeometry(.07,.07,wall.top-pc.y,6),steel);cable.position.set(x,(wall.top+pc.y+ph)*.5,pc.z);group.add(cable);
    const grip=new T.Mesh(new T.CylinderGeometry(.34,.38,1.6,12),steel);grip.position.set(x,pc.y+ph+.8,pc.z);group.add(grip);
  }
  const cord=new T.CatmullRomCurve3([vec(pc.x+pw*.5-2,pc.y+ph,pc.z+1),vec(pc.x+pw*.5+6,pc.y+ph+18,pc.z-2),vec(pc.x+pw*.5+9,wall.top,pc.z-4)]);
  group.add(new T.Mesh(new T.TubeGeometry(cord,24,.11,6,false),black));

  // Glass edges, waterline and coating stay as in phase 2.
  // The rims and seams write depth so the water pass knows they are in front of the surface.
  const polished=new T.MeshPhysicalMaterial({color:0xbfcfc2,roughness:.12,metalness:.32,transparent:true,opacity:.47});
  const waterline=new T.MeshBasicMaterial({color:0xd5d7c8,transparent:true,opacity:.53});
  for(const y of [.15,45]){
    for(const z of [-22.5,22.5])box(group,[90,.095,.28],[0,y,z],polished);
    for(const x of [-45,45])box(group,[.25,.095,45],[x,y,0],polished);
  }
  for(const x of [-45,45])for(const z of [-22.5,22.5]){
    box(group,[.13,45,.20],[x,22.5,z],polished);
    box(group,[.075,44.8,.09],[x-Math.sign(x)*.7,22.5,z],waterline);
  }
  // The meniscus reads as a bright line from the side and all but disappears from above.
  const meniscus=waterline.clone(),toEye=new T.Vector3();
  const fade=(_r:T.WebGLRenderer,_s:T.Scene,camera:T.Camera)=>{
    toEye.setFromMatrixPosition(camera.matrixWorld).sub(tankBox.getCenter(toEye.clone())).normalize();
    meniscus.opacity=.53*(1-T.MathUtils.smoothstep(Math.abs(toEye.y),.30,.62));
  };
  for(const z of [-21.9,21.9])box(group,[89,.065,.08],[0,43,z],meniscus).onBeforeRender=fade;
  for(const x of [-44.44,44.44])box(group,[.085,.07,44],[x,43,0],meniscus).onBeforeRender=fade;
  glassPatina(group);
  // The wall, floor, table and pendant also appear in the capture seen from under the water.
  for(const mesh of [wallMesh,floorMesh,tableMesh,body])mesh.layers.enable(1);

  // Filter: lily pipes in the back-right corner, hoses down behind the table to a canister on the floor.
  const tubing=new T.MeshPhysicalMaterial({color:0xc4cfc1,roughness:.13,metalness:.21,transparent:true,opacity:.30,depthWrite:false});
  const hose=new T.MeshStandardMaterial({color:0x304238,roughness:.5});
  const housingBlack=new T.MeshStandardMaterial({color:0x252823,metalness:.5,roughness:.33});
  const {x:cx,y:cy,z:cz}=canister;
  const can=new T.Mesh(new T.CylinderGeometry(5.9,6.3,32,36),housingBlack);can.position.set(cx,cy+16,cz);group.add(can);
  const lid=new T.Mesh(new T.CylinderGeometry(6.4,6.4,2.2,36),housingBlack);lid.position.set(cx,cy+33.1,cz);group.add(lid);
  const seal=new T.Mesh(new T.CylinderGeometry(6.35,6.35,.6,36),steel);seal.position.set(cx,cy+31.8,cz);group.add(seal);
  for(const [x,h] of [[35,25],[39,37]]){
    pipe(group,[[x,h,-18.5],[x,40,-18.5],[x,45.3,-19],[x,46.1,-21.8],[x,44,-24.5],[x,38,-24.9]],.43,tubing);
    const inlet=x===35?cx-2.6:cx+2.6;
    // Down the back of the table, under its top to the right rear leg, then straight down behind that leg,
    // so from the front the leg hides both hoses.
    pipe(group,[[x,39,-24.9],[x,24,-25.3],[x+.6,6,-25.7],[x+2,-5,-25.4],[x+12,-13.2,-22.8],[inlet,-15.5,-20.3],[inlet,-30,-19.9],[inlet,cy+43,-20.4],[inlet,cy+38.4,cz+.6],[inlet,cy+34.4,cz+.4]],.51,hose);
  }
  const bell=new T.Mesh(new T.LatheGeometry([new T.Vector2(.39,0),new T.Vector2(.44,.7),new T.Vector2(.68,1.55),new T.Vector2(1.05,2.2),new T.Vector2(1.18,2.35)],24),tubing);
  bell.position.set(39,37.5,-18.5);bell.rotation.z=Math.PI*.57;group.add(bell);
  for(let i=0;i<6;i++){const ring=new T.Mesh(new T.TorusGeometry(.44,.05,5,12,TAU),polished);ring.rotation.x=Math.PI/2;ring.position.set(35,25+i*.38,-18.5);group.add(ring);}
  pipe(group,[[cx+6,cy+20,cz+3],[cx+11,cy+4,cz+2],[cx+16,cy+.2,cz-2],[cx+30,cy+.2,wallZ+1.6],[cx+44,cy+12,wallZ+.6]],.16,housingBlack);
  box(group,[7.2,5.4,.32],[cx+46,cy+14,wallZ+.16],steel);

  const white=new T.Color(2.6,2.72,2.62),moon=new T.Color(.045,.115,.40);
  const cleanPipe=tubing.color.clone(),stainedPipe=new T.Color(0x799956),cleanHose=hose.color.clone(),stainedHose=new T.Color(0x515936);
  // The tank mirrors draw the wall (seen through the back glass in a reflection) but none of the other furniture.
  const mirrorHidden=group.children.filter(child=>child!==wallMesh);
  return {group,mirrorHidden,illuminate:(power:number,moonlight:number,dark:number)=>{
    emitter.color.copy(white).multiplyScalar(power);
    emitter.color.r+=moon.r*moonlight;emitter.color.g+=moon.g*moonlight;emitter.color.b+=moon.b*moonlight;
    waterline.opacity=.53-.39*(1-power)*dark;meniscus.opacity=waterSwitch.value*waterline.opacity;
  },
    algae:(amount:number)=>{tubing.color.copy(cleanPipe).lerp(stainedPipe,amount*.59);hose.color.copy(cleanHose).lerp(stainedHose,amount*.59);}};
}
export {algae};
