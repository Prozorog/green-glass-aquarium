import * as T from 'three';
import {bay,bookcase,glslNumber as number,glslVec3,lampPosition,room,table} from './apartment-plan';

export interface RoomLight {
  hour:number;
  dark:number;
  warm:number;
  twilight:number;
  rain:number;
  clouds:number;
  sun:number;
  ray:T.Vector3;
  lamp:number;
  tank:number;
  moon:number;
}

export const roomUniforms={
  roomHour:{value:13},roomSeconds:{value:0},roomDark:{value:0},roomWarm:{value:0},roomTwilight:{value:0},
  roomRain:{value:0},roomCloud:{value:0},lampPower:{value:0},tankPower:{value:1},moonPower:{value:0},
  sunStrength:{value:0},sunRay:{value:new T.Vector3(.84,-.19,.51)},
  sunShadow0:{value:null as T.Texture|null},sunShadow1:{value:null as T.Texture|null},
  sunMatrix0:{value:new T.Matrix4()},sunMatrix1:{value:new T.Matrix4()},sunBlend:{value:1}
};

export const roomLightDeclarations=`
uniform float roomHour,roomSeconds,roomDark,roomWarm,roomTwilight,roomRain,roomCloud,lampPower,tankPower,moonPower,sunStrength;
uniform vec3 sunRay;
`;

export const roomLightGLSL=roomLightDeclarations+`
uniform sampler2D sunShadow0,sunShadow1;
uniform mat4 sunMatrix0,sunMatrix1;
uniform float sunBlend;
const vec3 roomLamp=${glslVec3(lampPosition)};
const vec3 bayLight=vec3(-182.,73.,-108.);
float finishHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float finishNoise(vec2 p){
  vec2 a=floor(p),b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(finishHash(a),finishHash(a+vec2(1.,0.)),b.x),mix(finishHash(a+vec2(0.,1.)),finishHash(a+1.),b.x),b.y);
}
float softShade(sampler2D image,mat4 transform,vec3 p){
  vec3 uv=(transform*vec4(p,1.)).xyz;
  if(min(uv.x,uv.y)<.0||max(uv.x,uv.y)>1.)return 1.;
  vec2 d=vec2(.0021,-.0021);
  float depth=uv.z-.0021;
  return (step(depth,texture2D(image,uv.xy-d.xx).r)+step(depth,texture2D(image,uv.xy+d.xx).r)
        +step(depth,texture2D(image,uv.xy+d).r)+step(depth,texture2D(image,uv.xy-d).r))*.25;
}
float bayAperture(vec2 p,float low,float high,float post,float distanceToGlass){
  float edge=.63+distanceToGlass*.0063;
  float frame=min(min(p.y-(${number(bay.sill)}),${number(bay.head)}-p.y),min(p.x-low,high-p.x));
  if(frame < -edge)return 0.;
  float bars=min(abs(p.y-${number(bay.transom)}),min(abs(p.y-(${number(bay.rail)})),abs(p.x-post)));
  return smoothstep(-edge,edge,frame)*mix(.10,1.,smoothstep(.66,1.98+edge,bars));
}
float windowSun(vec3 p){
  if(sunStrength<.001)return 0.;
  float aperture=0.;
  if(sunRay.z>.035){
    float travel=(p.z-(${number(bay.back)}))/sunRay.z;
    if(travel>0.)aperture=bayAperture((p-travel*sunRay).xy,${number(bay.left)},${number(bay.right)},${number(bay.backPost)},travel);
  }
  if(sunRay.x>.035){
    float travel=(p.x-(${number(bay.left)}))/sunRay.x;
    if(travel>0.){
      vec2 w=(p-travel*sunRay).zy;
      float curtain=1.-.68*smoothstep(-64.,-28.,w.x);
      aperture=max(aperture,bayAperture(w,${number(bay.back)},${number(bay.returnEnd)},${number(bay.returnPost)},travel)*curtain);
    }
  }
  if(aperture<.001)return 0.;
  float shade=softShade(sunShadow1,sunMatrix1,p);
  if(sunBlend<.999)shade=mix(softShade(sunShadow0,sunMatrix0,p),shade,sunBlend);
  return aperture*shade*sunStrength;
}
float lampFalloff(vec3 p){
  if(lampPower<.001)return 0.;
  vec3 q=(p-roomLamp)/vec3(81.,89.,94.);
  return lampPower/(1.+dot(q,q)*1.77);
}
float aquariumSpill(vec3 p){
  if(tankPower+moonPower<.001)return 0.;
  vec3 d=p-vec3(0.,17.,13.);
  float cone=exp(-pow(d.x/(65.+max(d.z,0.)*.34),2.));
  float pool=exp(-abs(d.z)*.0061-abs(d.y)*.009);
  return cone*pool*(tankPower*.78+moonPower*.115)*mix(.37,1.,smoothstep(-37.,43.,d.z));
}
vec3 roomSurface(vec3 p,vec3 n,vec3 base,float lining){
  vec3 window=bayLight-p;
  float falloff=1./(1.+dot(window,window)*.000020);
  float facing=.49+.51*max(0.,dot(normalize(window),n));
  vec3 sky=mix(vec3(.74,.77,.81),vec3(.90,.68,.48),roomWarm*.67);
  float cool=max(roomRain*.66,1.-smoothstep(9.8,12.7,roomHour));
  sky=mix(sky,vec3(.48,.63,.83),cool*.48);
  float corner=exp(-max(0.,min(p.x-(${number(room.left)}),${number(room.right)}-p.x))*.043)+exp(-max(0.,p.y+70.5)*.046)+exp(-max(0.,p.z-(${number(room.back)}))*.047);
  float shelfFloor=mod(p.y+17.55,39.);
  float shelfOcclusion=smoothstep(${number(bookcase.center-bookcase.width*.5)},${number(bookcase.center-bookcase.width*.5+17)},p.x)*(1.-smoothstep(30.,44.,abs(p.z+103.)))*exp(-shelfFloor*.30);
  vec3 light=sky*(.28+(1.29-roomCloud*.32)*falloff*facing)*(1.-roomDark*.965);
  light+=vec3(.069,.073,.101)*roomDark*(.53+falloff);
  light+=vec3(.070,.106,.227)*roomTwilight*falloff*(.28+.72*facing);
  light+=lampFalloff(p)*vec3(1.48,.76,.34)*(.57+.43*max(0.,dot(normalize(roomLamp-p),n)));
  light+=vec3(.138,.076,.037)*lampPower*roomDark/(1.+dot(p-vec3(-102.,-11.,184.),p-vec3(-102.,-11.,184.))*.00006);
  light+=aquariumSpill(p)*vec3(.47,.58,.41)*(.37+.63*roomDark);
  light+=windowSun(p+n*.45)*vec3(1.67,.78,.34)*(.32+.68*max(0.,-dot(sunRay,n)));
  vec3 c=base*light*(1.-min(corner,1.65)*.101-.19*shelfOcclusion);
  vec3 linen=sky*falloff*(1.-roomDark)*.38+vec3(.22,.136,.083)*roomDark*(.38+.44*lampPower);
  return c+base*lining*linen;
}
`;

export function roomMaterial(
  mat:T.MeshStandardMaterial,
  kind:'furniture'|'floor'|'cabinet'|'curtain'|'lantern'|'stone'|'rug'='furniture'
){
  const compile=mat.onBeforeCompile,prior=mat.customProgramCacheKey();
  const fabric=mat instanceof T.MeshPhysicalMaterial&&mat.sheen>0;
  mat.customProgramCacheKey=()=>prior+'-room-'+kind+(fabric?'-fabric':'');
  mat.onBeforeCompile=(s,r)=>{
    compile.call(mat,s,r);
    Object.assign(s.uniforms,roomUniforms);
    s.vertexShader='varying vec3 roomPosition;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 rPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rPoint=instanceMatrix*rPoint;
      #endif
      roomPosition=(modelMatrix*rPoint).xyz;`);
    s.fragmentShader='varying vec3 roomPosition;\n'+roomLightGLSL+s.fragmentShader;
    const fibre=fabric?`
      vec3 p=roomPosition;
      float fibres=sin(p.x*13.4+p.z*7.85)*sin(p.y*19.2+p.z*14.6);
      float pixel=length(fwidth(p));
      float weave=fibres*.095*(1.-smoothstep(.10,.47,pixel))+
        sin(p.x*1.88+p.z*3.67)*sin(p.y*1.87-p.z*2.6)*.062*(1.-smoothstep(.64,1.67,pixel));
      diffuseColor.rgb*=1.+weave;
      float edgeNap=pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),2.15);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.40,.30),edgeNap*.090);
    `:'';
    const finish=kind==='floor'?`
      vec2 pos=roomPosition.xz;
      float floorRow=floor(pos.y/17.5),shift=finishHash(vec2(floorRow,27.))*148.;
      float board=floor((pos.x+shift)/111.);
      float seam=abs(fract(pos.y/17.5+.5)-.5)*17.5;
      float joint=abs(fract((pos.x+shift)/111.+.5)-.5)*111.;
      float ed=smoothstep(.014,.19+fwidth(pos.y)*.48,seam)*smoothstep(.024,.24+fwidth(pos.x)*.4,joint);
      float skew=finishHash(vec2(floorRow,board))*38.;
      float pattern=pos.y+skew+.61*sin(pos.x*.038+skew)+.20*sin(pos.x*.071+pos.y*.18);
      float grain=sin(pattern*3.6)+sin(pattern*7.3+sin(pos.x*.043)*2.5)*.28;
      float stripes=.86+.25*finishHash(vec2(board,floorRow))+.081*grain*(1.-smoothstep(.17,.65,fwidth(pattern)));
      diffuseColor.rgb*=stripes*mix(.69,1.,ed);
    `:kind==='stone'?`
      vec2 offset=roomPosition.xz-vec2(${number(table.x)},${number(table.z)});
      float cylindrical=atan(offset.y,offset.x)*${number(table.radius)};
      vec2 q=vec2(length(offset)<21.0?cylindrical:roomPosition.x+roomPosition.z*.61,roomPosition.y);
      float layer=finishNoise(q*vec2(.12,.82)+vec2(0.,sin(q.x*.29)*.23));
      vec2 fossil=q*vec2(2.62,3.33),fossil2=fossil+vec2(.43,.17);
      float pit=smoothstep(.81,.97,finishHash(floor(fossil)))*(1.-smoothstep(.14,.49,length(fract(fossil)-.5)));
      float fine=smoothstep(.86,.98,finishHash(floor(fossil2*1.83)))*(1.-smoothstep(.19,.48,length(fract(fossil2*1.83)-.5)));
      diffuseColor.rgb*=.88+.25*layer-(.38*pit+.15*fine)*(1.-smoothstep(.39,1.26,length(fwidth(fossil))));
    `:kind==='rug'?`
      vec2 knit=roomPosition.xz*2.66;
      float warp=sin(knit.x*6.2831853),weft=sin(knit.y*6.2831853);
      float texel=1.-smoothstep(.22,.93,length(fwidth(knit)));
      diffuseColor.rgb*=(.87+.22*finishNoise(roomPosition.xz*.96)+.11*(warp*weft+.55*warp)*texel);
    `:'';
    const local=kind==='floor'?`
      vec3 sight=normalize(cameraPosition-roomPosition);
      vec3 toward=normalize(roomLamp-roomPosition);
      float broad=pow(max(0.,dot(reflect(-toward,roomNormal),sight)),12.);
      float sash=pow(max(0.,dot(reflect(-normalize(bayLight-roomPosition),roomNormal),sight)),15.);
      outgoingLight+=lampFalloff(roomPosition)*broad*vec3(.54,.248,.098);
      outgoingLight+=sash*vec3(.027,.040,.070)*(.31+.69*roomTwilight);
    `:kind==='lantern'?`
      float h=clamp((roomPosition.y+18.)/84.,0.,1.);
      vec3 d=roomPosition-roomLamp;
      float angle=atan(d.z,d.x);
      float stitch=sin(angle*13.+.49*sin(h*16.));
      float paper=1.+.078*stitch+.067*finishNoise(vec2(angle*9.,h*27.));
      float glow=.32+.72*pow(max(0.,sin(h*3.14159265)),.77);
      outgoingLight+=vec3(1.34,.702,.247)*glow*paper*lampPower;
    `:kind==='curtain'?`
      float fold=dot(roomNormal,normalize(vec3(.89,.10,.46)));
      outgoingLight*=.66+.41*smoothstep(-.40,.65,fold);
      outgoingLight+=diffuseColor.rgb*vec3(.154,.091,.052)*lampPower*smoothstep(.20,.87,fold);
    `:!fabric&&kind==='furniture'?`
      if(roughnessFactor<.72){
        vec3 eye=normalize(cameraPosition-roomPosition);
        vec3 toWindow=normalize(bayLight-roomPosition),toLamp=normalize(roomLamp-roomPosition);
        float spec=pow(max(0.,dot(roomNormal,normalize(eye+toLamp))),19.);
        float skySpec=pow(max(0.,dot(roomNormal,normalize(eye+toWindow))),10.);
        outgoingLight+=(vec3(.51,.28,.128)*lampFalloff(roomPosition)*spec+
          vec3(.096,.129,.199)*skySpec*(.24+.76*(1.-roomDark)))*(1.-roughnessFactor)*.56;
      }
    `:'';
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      ${fibre}
      ${finish}
      vec3 roomNormal=transformDirectionByInverseViewMatrix(normal,viewMatrix);
      ${kind==='cabinet'?`
        outgoingLight+=diffuseColor.rgb*windowSun(roomPosition+roomNormal*.45)*vec3(1.37,.66,.27)*(.25+.75*max(0.,-dot(sunRay,roomNormal)));
        outgoingLight+=diffuseColor.rgb*lampFalloff(roomPosition)*vec3(.78,.42,.22);
        outgoingLight+=diffuseColor.rgb*vec3(.43,.31,.22)*roomDark*(.24+.57*lampPower)*(.67+.33*smoothstep(-70.,0.,roomPosition.y));
      `:`outgoingLight=roomSurface(roomPosition,roomNormal,diffuseColor.rgb,${kind==='curtain'?'1.':'0.'})+totalEmissiveRadiance;`}
      ${local}
      #include <opaque_fragment>`);
  };
}

export function grainMaterial(base:T.ColorRepresentation,floor=false,wear=false){
  const mat=new T.MeshStandardMaterial({color:base,roughness:.52,metalness:.05});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localGrain;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalGrain=position;');
    s.fragmentShader='varying vec3 localGrain;\n'+s.fragmentShader;
    const coords=floor?'localGrain.z*.66+localGrain.x*.09':'localGrain.x+localGrain.z*.6';
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat gx='+coords+';float gy=localGrain.'+(floor?'z':'y')+';float w=gx*.91+.18*sin(gy*.13+gx*.41)+.09*sin(gy*.4+gx*.7);float g=sin(w*5.+2.*sin(w*2.4))*.09+sin(w*18.+sin(gy*.16))*.048+sin(w*.73)*.13;diffuseColor.rgb*='+(wear?'.91+g*.51;':'.87+g;')+
      (wear?'float edgeWear=smoothstep(.07,.28,length(fwidth(vNormal)))*(.74+.26*sin(gx*3.12+gy*.60));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.29,edgeWear*.50);':''));
  };
  mat.customProgramCacheKey=()=>`${floor?'oak':'walnut'}-${wear?'worn':'original'}`;
  return mat;
}
