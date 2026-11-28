import * as T from 'three';

export interface RoomLight {
  hour:number;
  dark:number;
  warm:number;
  rain:number;
  clouds:number;
  sun:number;
  ray:T.Vector3;
  lamp:number;
  tank:number;
  moon:number;
}

export const roomUniforms={
  roomHour:{value:13},roomSeconds:{value:0},roomDark:{value:0},roomWarm:{value:0},
  roomRain:{value:0},roomCloud:{value:0},lampPower:{value:0},tankPower:{value:1},moonPower:{value:0},
  sunStrength:{value:0},sunRay:{value:new T.Vector3(.84,-.19,-.51)},
  sunShadow0:{value:null as T.Texture|null},sunShadow1:{value:null as T.Texture|null},
  sunMatrix0:{value:new T.Matrix4()},sunMatrix1:{value:new T.Matrix4()},sunBlend:{value:1}
};

export const roomLightDeclarations=`
uniform float roomHour,roomSeconds,roomDark,roomWarm,roomRain,roomCloud,lampPower,tankPower,moonPower,sunStrength;
uniform vec3 sunRay;
`;

export const roomLightGLSL=roomLightDeclarations+`
uniform sampler2D sunShadow0,sunShadow1;
uniform mat4 sunMatrix0,sunMatrix1;
uniform float sunBlend;
float softShade(sampler2D image,mat4 transform,vec3 p){
  vec3 uv=(transform*vec4(p,1.)).xyz;
  if(min(uv.x,uv.y)<.0||max(uv.x,uv.y)>1.)return 1.;
  float radius=.0021;
  vec2 d=vec2(radius,-radius);
  float depth=uv.z-.0021;
  return (step(depth,texture2D(image,uv.xy-d.xx).r)+step(depth,texture2D(image,uv.xy+d.xx).r)
        +step(depth,texture2D(image,uv.xy+d).r)+step(depth,texture2D(image,uv.xy-d).r))*.25;
}
float windowSun(vec3 p){
  if(sunStrength<.001)return 0.;
  float travel=(p.x+329.9)/max(.06,sunRay.x);
  vec3 w=p-travel*sunRay;
  float edge=.74+travel*.0057;
  float frame=min(min(w.y+10.5,159.5-w.y),min(w.z+7.,233.-w.z));
  if(frame < -edge)return 0.;
  float aperture=smoothstep(-edge,edge,frame);
  aperture*=mix(.17,1.,smoothstep(.1,edge+1.59,abs(w.z-113.)));
  aperture*=mix(.17,1.,smoothstep(.1,edge+1.59,abs(w.y-67.7)));
  aperture*=mix(.36,1.,smoothstep(58.,104.,w.z));
  float sample1=softShade(sunShadow1,sunMatrix1,p);
  if(sunBlend<.999)sample1=mix(softShade(sunShadow0,sunMatrix0,p),sample1,sunBlend);
  return aperture*sample1*sunStrength;
}
float lampFalloff(vec3 p){
  vec3 q=(p-vec3(212.,64.,24.))/vec3(85.,106.,100.);
  return lampPower/(1.+dot(q,q)*3.4);
}
float aquariumSpill(vec3 p){
  vec3 d=p-vec3(0.,17.,13.);
  float cone=exp(-pow(d.x/(65.+max(d.z,0.)*.34),2.));
  float pool=exp(-abs(d.z)*.0061-abs(d.y)*.009);
  return cone*pool*(tankPower*.72+moonPower*.095)*smoothstep(-42.,23.,d.z);
}
vec3 roomSurface(vec3 p,vec3 n,vec3 base,float lining){
  vec3 window=vec3(-329.,95.,113.)-p;
  float falloff=1./(1.+dot(window,window)*.000009);
  float facing=.49+.51*max(0.,dot(normalize(window),n));
  vec3 sky=mix(vec3(.74,.77,.81),vec3(.90,.68,.48),roomWarm*.67);
  sky=mix(sky,vec3(.51,.65,.87),max(roomRain*.66,1.-smoothstep(9.8,12.7,roomHour))*.48);
  float corner=exp(-max(0.,330.-abs(p.x))*.043)+exp(-max(0.,p.y+70.5)*.046)+exp(-max(0.,p.z+182.)*.047);
  float shelfFloor=mod(p.y+60.55,39.);
  float shelfOcclusion=smoothstep(287.,323.,p.x)*(1.-smoothstep(72.,86.,abs(p.z+36.)))*exp(-shelfFloor*.35);
  vec3 light=sky*(.33+(1.14-roomCloud*.34)*falloff*facing)*(1.-roomDark*.965);
  light+=vec3(.038,.052,.101)*roomDark*(.42+falloff);
  light+=lampFalloff(p)*vec3(1.14,.52,.18)*(.62+.38*max(0.,dot(normalize(vec3(212.,64.,24.)-p),n)));
  light+=aquariumSpill(p)*vec3(.46,.61,.40)*(.40+.60*roomDark);
  light+=windowSun(p+n*.45)*vec3(1.67,.78,.34)*(.32+.68*max(0.,-dot(sunRay,n)));
  vec3 c=base*light*(1.-min(corner,1.65)*.101-.19*shelfOcclusion);
  return c+base*sky*lining*falloff*(1.-roomDark)*.55;
}
`;

export function roomMaterial(mat:T.MeshStandardMaterial,kind:'furniture'|'floor'|'cabinet'|'curtain'='furniture'){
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
    const finish=fabric?`
      vec3 p=roomPosition;
      float fibres=sin(p.x*13.4+p.z*7.85)*sin(p.y*19.2+p.z*14.6);
      float pixel=length(fwidth(p));
      float weave=fibres*.057*(1.-smoothstep(.10,.33,pixel))+
        sin(p.x*1.88+p.z*3.67)*sin(p.y*1.87-p.z*2.6)*.031*(1.-smoothstep(.64,1.67,pixel));
      diffuseColor.rgb*=1.+weave;
      float edgeNap=pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),2.15);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.40,.30),edgeNap*.12);
    `:kind==='floor'?`
      float board=floor(roomPosition.x/17.);
      float seam=abs(fract(roomPosition.x/17.+.5)-.5);
      float joint=abs(fract((roomPosition.z+board*46.17)/118.+.5)-.5);
      float bands=.95+.049*sin(board*36.72)+.035*sin(floor((roomPosition.z+board*46.17)/118.)*2.73+board);
      diffuseColor.rgb*=bands*(.88+.12*smoothstep(.001,.008,seam)*smoothstep(.001,.004,joint));
    `:'';
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      ${finish}
      vec3 roomNormal=inverseTransformDirection(normal,viewMatrix);
      ${kind==='cabinet'?`
        outgoingLight+=diffuseColor.rgb*windowSun(roomPosition+roomNormal*.45)*vec3(1.37,.66,.27)*(.25+.75*max(0.,-dot(sunRay,roomNormal)));
        outgoingLight+=diffuseColor.rgb*lampFalloff(roomPosition)*vec3(.73,.40,.19);
      `:`outgoingLight=roomSurface(roomPosition,roomNormal,diffuseColor.rgb,${kind==='curtain'?'1.':'0.'})+totalEmissiveRadiance;`}
      #include <opaque_fragment>`);
  };
}

export function grainMaterial(base:T.ColorRepresentation,floor=false,wear=false){
  const mat=new T.MeshStandardMaterial({color:base,roughness:.52,metalness:.05});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localGrain;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalGrain=position;');
    s.fragmentShader='varying vec3 localGrain;\n'+s.fragmentShader;
    const coords=floor?'localGrain.x*.7+localGrain.z*.07':'localGrain.x+localGrain.z*.6';
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat gx='+coords+';float gy=localGrain.'+(floor?'z':'y')+';float w=gx*.91+.18*sin(gy*.13+gx*.41)+.09*sin(gy*.4+gx*.7);float g=sin(w*5.+2.*sin(w*2.4))*.09+sin(w*18.+sin(gy*.16))*.048+sin(w*.73)*.13;diffuseColor.rgb*='+(wear&&floor?'.91+g*.41;':'.87+g;')+
      (wear?'float edgeWear=smoothstep(.07,.28,length(fwidth(vNormal)))*(.74+.26*sin(gx*3.12+gy*.60));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.29,edgeWear*.50);':''));
  };
  mat.customProgramCacheKey=()=>`${floor?'oak':'walnut'}-${wear?'worn':'original'}`;
  return mat;
}
