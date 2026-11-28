import * as T from 'three';
import {bay,bookcase,glslNumber as number,glslVec3,lampPosition,lampShade,room,table} from './apartment-plan';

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
  lampShadow:{value:null as T.CubeTexture|null},
  sunShadow0:{value:null as T.Texture|null},sunShadow1:{value:null as T.Texture|null},
  sunMatrix0:{value:new T.Matrix4()},sunMatrix1:{value:new T.Matrix4()},sunBlend:{value:1}
};

export const roomLightDeclarations=`
uniform float roomHour,roomSeconds,roomDark,roomWarm,roomTwilight,roomRain,roomCloud,lampPower,tankPower,moonPower,sunStrength;
uniform vec3 sunRay;
`;

export const roomLightGLSL=roomLightDeclarations+`
uniform sampler2D sunShadow0,sunShadow1;
uniform samplerCube lampShadow;
uniform mat4 sunMatrix0,sunMatrix1;
uniform float sunBlend;
const vec3 roomLamp=${glslVec3(lampPosition)};
const vec3 bayLight=vec3(-158.,66.,-97.);
const vec3 linenBounce=vec3(-188.,72.,264.);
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
  vec3 q=(p-roomLamp)/vec3(87.,101.,91.);
  return lampPower/pow(1.+dot(q,q)*1.24,1.36);
}
float lampDepth(vec3 ray,float reach){
  vec2 bits=texture(lampShadow,ray).rg;
  return smoothstep(reach-4.3,reach+2.3,dot(bits,vec2(1.,1./255.))*${number(lampShade.shadowRange)});
}
float lampVisibility(vec3 p,vec3 n){
  vec3 delta=p+n*1.45-roomLamp;
  float reach=length(delta);
  if(reach>340.||reach<4.)return 1.;
  vec3 ray=delta/reach;
  vec3 tangent=normalize(cross(ray,abs(ray.y)>.84?vec3(1.,0.,0.):vec3(0.,1.,0.)))*.039;
  vec3 up=cross(ray,tangent)*1.44;
  float middle=lampDepth(ray,reach)*.20;
  float axial=lampDepth(ray+tangent,reach)+lampDepth(ray-tangent,reach)+lampDepth(ray+up,reach)+lampDepth(ray-up,reach);
  float offAxis=lampDepth(ray+tangent+up*.68,reach)+lampDepth(ray-tangent+up*.68,reach)+
    lampDepth(ray+tangent-up*.68,reach)+lampDepth(ray-tangent-up*.68,reach);
  return .39+.61*(middle+axial*.12+offAxis*.08);
}
float aquariumSpill(vec3 p){
  if(tankPower+moonPower<.001)return 0.;
  vec3 d=p-vec3(0.,17.,13.);
  float cone=exp(-pow(d.x/(65.+max(d.z,0.)*.34),2.));
  float pool=exp(-abs(d.z)*.0061-abs(d.y)*.009);
  return cone*pool*(tankPower*.78+moonPower*.115)*mix(.37,1.,smoothstep(-37.,43.,d.z));
}
vec3 roomSurface(vec3 p,vec3 n,vec3 base,float lining,float lampShade){
  vec3 window=bayLight-p;
  float falloff=1./(1.+dot(window,window)*.000020);
  float facing=.49+.51*max(0.,dot(normalize(window),n));
  vec3 sky=mix(vec3(.74,.77,.81),vec3(.90,.68,.48),roomWarm*.67);
  float cool=max(roomRain*.66,1.-smoothstep(9.8,12.7,roomHour));
  sky=mix(sky,vec3(.48,.63,.83),cool*.48);
  float corner=exp(-max(0.,min(p.x-(${number(room.left)}),${number(room.right)}-p.x))*.043)+exp(-max(0.,p.y+70.5)*.046)+exp(-max(0.,p.z-(${number(room.back)}))*.047);
  float shelfFloor=min(abs(p.y+19.5),min(abs(p.y-17.5),min(abs(p.y-55.5),min(abs(p.y-95.5),abs(p.y-137.5)))));
  float shelfOcclusion=smoothstep(${number(bookcase.center-bookcase.width*.5)},${number(bookcase.center-bookcase.width*.5+12)},p.x)*
    (1.-smoothstep(22.,44.,abs(p.z+108.)))*exp(-shelfFloor*.14);
  vec3 light=sky*(.28+(1.29-roomCloud*.32)*falloff*facing)*(1.-roomDark*.965);
  light+=vec3(.036,.044,.064)*roomDark*(.45+falloff);
  light+=vec3(.082,.141,.267)*roomTwilight*falloff*(.10+.90*facing*facing);
  float keyFacing=dot(normalize(roomLamp-p),n);
  light+=lampFalloff(p)*vec3(2.01,1.02,.43)*(.13+.87*smoothstep(-.26,.96,keyFacing))*lampShade;
  light+=lampFalloff(p)*vec3(.18,.106,.049)*(.67+.33*max(n.y,0.));
  vec3 bounce=linenBounce-p;
  float fill=max(0.,dot(normalize(bounce),n));
  float bounceFalloff=1./(1.+dot(bounce,bounce)*.000072);
  light+=vec3(.68,.49,.34)*lampPower*roomDark*bounceFalloff*(.21+.79*fill);
  light+=aquariumSpill(p)*vec3(.47,.58,.41)*(.37+.63*roomDark);
  light+=windowSun(p+n*.45)*vec3(1.67,.78,.34)*(.32+.68*max(0.,-dot(sunRay,n)));
  vec3 c=base*light*(1.-min(corner,1.65)*.115-.29*shelfOcclusion);
  vec3 linen=sky*falloff*(1.-roomDark)*.26+vec3(.39,.228,.119)*roomDark*lampPower*bounceFalloff;
  return c+base*lining*linen;
}
`;

const materialRelief=`
vec3 roomRelief(vec3 p,vec3 n,float height){
  vec3 dx=dFdx(p),dy=dFdy(p),u=cross(dy,n),v=cross(n,dx);
  float area=dot(dx,u);
  vec3 dip=(u*dFdx(height)+v*dFdy(height))*sign(area)/max(abs(area),1.e-5);
  return normalize(n-dip/max(1.,length(dip)*1.7));
}
`;

export function roomMaterial(
  mat:T.MeshStandardMaterial,
  kind:'furniture'|'floor'|'cabinet'|'curtain'|'lantern'|'stone'|'rug'|'leaf'|'ceramic'='furniture'
){
  const compile=mat.onBeforeCompile,prior=mat.customProgramCacheKey();
  const fabric=mat instanceof T.MeshPhysicalMaterial&&mat.sheen>0;
  mat.customProgramCacheKey=()=>prior+'-room-'+kind+(fabric?'-fabric':'');
  mat.onBeforeCompile=(s,r)=>{
    compile.call(mat,s,r);
    Object.assign(s.uniforms,roomUniforms);
    const roomVaryings='varying vec3 roomPosition;\n'+(kind==='leaf'?'varying vec2 leafUv;\n':'');
    s.vertexShader=roomVaryings+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 rPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rPoint=instanceMatrix*rPoint;
      #endif
      roomPosition=(modelMatrix*rPoint).xyz;
      ${kind==='leaf'?'leafUv=uv;':''}`);
    s.fragmentShader=roomVaryings+roomLightGLSL+materialRelief+s.fragmentShader;
    const fibre=fabric?`
      vec3 p=roomPosition;
      vec2 yarn=vec2(p.x*.82+p.z*.56,p.y*.89+p.z*.36);
      vec2 scallop=vec2(yarn.x,yarn.y+.11*sin(yarn.x*5.1));
      float pixel=length(fwidth(scallop));
      float threads=(sin(scallop.x*9.7)*.59+sin(scallop.y*13.7)*.41)*(1.-smoothstep(.11,.43,pixel));
      float tweed=sin(scallop.x*3.63)*sin(scallop.y*4.29)*(1.-smoothstep(.41,1.29,pixel));
      float fibreMottle=finishNoise(yarn*.82)*.088;
      float weave=threads*.056+tweed*.072+fibreMottle-.039;
      diffuseColor.rgb*=1.+weave;
      float edgeNap=pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),2.15);
      relief+=threads*.007+tweed*.014;
    `:'';
    const finish=kind==='floor'?`
      vec2 pos=roomPosition.xz;
      float floorRow=floor(pos.y/17.5),shift=finishHash(vec2(floorRow,27.))*148.;
      float board=floor((pos.x+shift)/111.);
      float seam=abs(fract(pos.y/17.5+.5)-.5)*17.5;
      float joint=abs(fract((pos.x+shift)/111.+.5)-.5)*111.;
      float ed=smoothstep(.014,.19+fwidth(pos.y)*.48,seam)*smoothstep(.024,.24+fwidth(pos.x)*.4,joint);
      float skew=finishHash(vec2(floorRow,board))*38.;
      float wave=.42*sin(pos.x*.027+skew)+.43*finishNoise(vec2(pos.x*.018,pos.y*.12));
      float pattern=pos.y+skew+wave+.19*sin(pos.x*.088+pos.y*.52);
      float grain=sin(pattern*4.25)+sin(pattern*9.53+sin(pos.x*.043)*2.5)*.28;
      float pores=finishNoise(vec2(pos.x*.092,pattern*3.6))-.50;
      float clean=1.-smoothstep(.18,.65,fwidth(pattern));
      float stripes=.80+.36*finishHash(vec2(board,floorRow))+(grain*.071+pores*.18)*clean;
      diffuseColor.rgb*=stripes*mix(.65,1.,ed);
      relief+=ed*.12+(.022*grain+.018*pores)*clean;
    `:kind==='stone'?`
      vec2 offset=roomPosition.xz-vec2(${number(table.x)},${number(table.z)});
      float cylindrical=atan(offset.y,offset.x)*${number(table.radius)};
      vec2 q=abs(roomNormal.y)>.66?roomPosition.xz:vec2(length(offset)<21.?cylindrical:roomPosition.x+roomPosition.z*.61,roomPosition.y);
      float layer=finishNoise(q*vec2(.084,.47)+vec2(0.,sin(q.x*.29)*.26));
      vec2 fossil=q*vec2(2.3,3.06)+vec2(.31*layer,.48*sin(q.x*.81));
      vec2 cell=floor(fossil);
      vec2 center=vec2(finishHash(cell+11.1),finishHash(cell+23.8));
      vec2 hole=fract(fossil)-(.29+.42*center);
      float pit=smoothstep(.60,.96,finishHash(cell))*(1.-smoothstep(.04,.32,length(hole*vec2(.81+center.x*.32,1.09))));
      float fine=finishNoise(q*4.19)-.5;
      float clean=1.-smoothstep(.39,1.27,length(fwidth(fossil)));
      diffuseColor.rgb*=.89+.19*layer-(.62*pit+.12*fine)*clean;
      relief+=(.020*layer-.040*pit+.013*fine)*clean;
    `:kind==='ceramic'?`
      vec2 q=vec2(roomPosition.x+roomPosition.z*.72,roomPosition.y);
      float glaze=finishNoise(q*.74),distress=finishNoise(q*5.31);
      float speck=(1.-smoothstep(.24,.91,length(fwidth(q*5.31))))*smoothstep(.83,.97,distress);
      diffuseColor.rgb*=.94+.13*glaze-.19*speck;
      relief+=glaze*.007;
    `:kind==='rug'?`
      vec2 knit=roomPosition.xz*1.81;
      float weft=sin(knit.y*6.2831853+.84*sin(knit.x*3.14159265));
      float warp=sin(knit.x*6.2831853+knit.y*1.31);
      float texel=1.-smoothstep(.27,1.25,length(fwidth(knit)));
      float braid=warp*weft+.33*warp;
      diffuseColor.rgb*=.81+.30*finishNoise(knit*.71)+.28*braid*texel;
      relief+=braid*.069*texel;
    `:'';
    const local=kind==='floor'?`
      vec3 sight=normalize(cameraPosition-roomPosition);
      vec3 toward=normalize(roomLamp-roomPosition);
      float reflectLamp=max(0.,dot(roomNormal,normalize(toward+sight)));
      float streak=pow(reflectLamp,27.)*.73+pow(reflectLamp,8.)*.27;
      float finish=clamp(.68+.25*grain+.19*pores,.30,1.);
      outgoingLight+=lampFalloff(roomPosition)*directLamp*streak*finish*vec3(1.28,.58,.202);
      vec2 poolUv=(roomPosition.xz-roomLamp.xz-vec2(0.,14.))/vec2(32.,63.);
      float pool=exp(-dot(poolUv,poolUv));
      outgoingLight+=diffuseColor.rgb*vec3(.72,.32,.114)*pool*lampPower*directLamp;
      float sash=max(0.,dot(roomNormal,normalize(normalize(bayLight-roomPosition)+sight)));
      outgoingLight+=pow(sash,34.)*finish*vec3(.039,.061,.122)*(.25+.75*roomTwilight);
    `:kind==='lantern'?`
      float h=clamp((roomPosition.y-(${number(lampShade.bottom)}))/${number(lampShade.height)},0.,1.);
      vec3 d=roomPosition-roomLamp;
      float angle=atan(d.z,d.x);
      float stitch=sin(angle*14.+.49*sin(h*16.));
      float paper=.89+.038*stitch+.17*finishNoise(vec2(angle*16.,h*37.));
      float local=exp(-pow((h-.46)*3.15,2.))*(.65+.35*sin(angle-1.2));
      float glow=.19+.68*local+.20*sin(h*3.14159265);
      float rib=sin(h*157.07963)*.026;
      outgoingLight+=vec3(1.92,.93,.33)*glow*(paper+rib)*lampPower;
    `:kind==='curtain'?`
      float fold=dot(roomNormal,normalize(vec3(-.78,.22,.48)));
      outgoingLight*=.66+.43*smoothstep(-.60,.70,fold);
      outgoingLight+=diffuseColor.rgb*vec3(.34,.224,.136)*lampPower*smoothstep(-.25,.86,fold)*(.67+.33*smoothstep(-70.,85.,roomPosition.y));
    `:kind==='leaf'?`
      vec3 toWindow=normalize(bayLight-roomPosition);
      float transmission=max(0.,-dot(toWindow,roomNormal));
      float vein=1.-smoothstep(.008,.05,abs(leafUv.x-.50));
      float forks=1.-smoothstep(.074,.22,abs(sin(leafUv.y*32.-abs(leafUv.x-.50)*6.4)));
      outgoingLight+=diffuseColor.rgb*vec3(.29,.35,.16)*transmission*(.47+.53*(1.-roomDark));
      outgoingLight*=1.+.18*vein+.07*forks;
    `:!fabric&&(kind==='furniture'||kind==='ceramic')?`
      if(roughnessFactor<.82){
        vec3 eye=normalize(cameraPosition-roomPosition);
        vec3 toWindow=normalize(bayLight-roomPosition),toLamp=normalize(roomLamp-roomPosition);
        float spec=pow(max(0.,dot(roomNormal,normalize(eye+toLamp))),mix(50.,9.,roughnessFactor));
        float skySpec=pow(max(0.,dot(roomNormal,normalize(eye+toWindow))),19.);
        outgoingLight+=(vec3(.64,.31,.114)*lampFalloff(roomPosition)*spec*directLamp+
          vec3(.10,.129,.185)*skySpec*(.24+.76*(1.-roomDark)))*(1.-roughnessFactor)*.65;
        ${kind==='ceramic'?`vec3 toWall=normalize(linenBounce-roomPosition);
        float glint=pow(max(0.,dot(roomNormal,normalize(eye+toWall))),18.);
        outgoingLight+=glint*lampPower*vec3(.042,.032,.023);`:''}
      }
    `:'';
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 roomNormal=transformDirectionByInverseViewMatrix(normal,viewMatrix);
      float relief=0.;
      ${fibre}
      ${finish}
      ${fibre||finish?'roomNormal=roomRelief(roomPosition,roomNormal,relief);':''}
      float directLamp=1.;
      ${kind==='lantern'||kind==='curtain'?'':'if(lampPower>.005)directLamp=lampVisibility(roomPosition,roomNormal);'}
      ${kind==='cabinet'?`
        outgoingLight+=diffuseColor.rgb*windowSun(roomPosition+roomNormal*.45)*vec3(1.37,.66,.27)*(.25+.75*max(0.,-dot(sunRay,roomNormal)));
        float facing=.31+.69*max(0.,dot(roomNormal,normalize(roomLamp-roomPosition)));
        outgoingLight+=diffuseColor.rgb*lampFalloff(roomPosition)*vec3(1.38,.69,.29)*facing*directLamp;
        float doorGrad=.58+.42*smoothstep(-66.,-9.,roomPosition.y);
        outgoingLight+=diffuseColor.rgb*vec3(.56,.39,.28)*roomDark*(.30+.58*lampPower)*doorGrad;
      `:`outgoingLight=roomSurface(roomPosition,roomNormal,diffuseColor.rgb,${kind==='curtain'?'1.':'0.'},directLamp)+totalEmissiveRadiance;`}
      ${fabric&&kind!=='lantern'?`outgoingLight+=sqrt(max(vec3(0.),outgoingLight))*edgeNap*(.058+.027*tweed)*vec3(1.,.88,.72);`:''}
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
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat gx='+coords+';float gy=localGrain.'+(floor?'x':'y')+`;
      float blade=gx*.68+.44*sin(gy*.057+gx*.36)+.087*sin(gy*.38+gx*.80);
      float scale=1.-smoothstep(.16,.5,fwidth(blade));
      float cut=sin(blade*4.1+sin(blade*1.29-gy*.043)*1.93)*.084;
      float pore=sin(blade*10.6+sin(gy*.14))*.085*scale;
      float colorVein=sin(blade*.71+sin(gy*.025)*1.73)*.088;
      diffuseColor.rgb*=${wear?'.94':'.91'}+cut+pore+colorVein;`+
      (wear?'float edgeWear=smoothstep(.07,.28,length(fwidth(vNormal)))*(.74+.26*sin(gx*3.12+gy*.60));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.29,edgeWear*.50);':''));
  };
  mat.customProgramCacheKey=()=>`${floor?'oak':'walnut'}-${wear?'worn':'original'}`;
  return mat;
}
