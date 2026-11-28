import * as T from 'three';
import {glslNumber as number,glslVec3,ground,pendant,sunWindow,table,wallZ,window} from './corner';

export interface RoomLight {
  hour:number;
  dark:number;
  warm:number;
  twilight:number;
  rain:number;
  clouds:number;
  sun:number;
  ray:T.Vector3;
  tank:number;
  moon:number;
}

// Shared by the wall, floor, table and the post pass that looks out through the glass.
export const roomUniforms={
  roomHour:{value:13},roomSeconds:{value:0},roomDark:{value:0},roomWarm:{value:0},roomTwilight:{value:0},
  roomRain:{value:0},roomCloud:{value:0},tankPower:{value:1},moonPower:{value:0},skyLight:{value:1},
  sunStrength:{value:0},sunRay:{value:new T.Vector3(.86,-.24,-.45).normalize()},
  leafShadow:{value:null as T.Texture|null}
};

export const roomLightDeclarations=`
uniform float roomHour,roomSeconds,roomDark,roomWarm,roomTwilight,roomRain,roomCloud,tankPower,moonPower,skyLight,sunStrength;
uniform vec3 sunRay;
`;

export const roomLightGLSL=roomLightDeclarations+`
uniform sampler2D leafShadow;
const vec3 pendantLight=${glslVec3(pendant.center)};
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
// The pendant's pool on the plaster: a broad soft lobe above the tank with a brighter core.
// It is brightest between the rim and the bar and falls off quickly toward the frame corners.
float pendantPool(vec2 w){
  vec2 d=(w-vec2(-1.,92.))/vec2(72.,w.y>92.?78.:75.);
  vec2 wide=(w-vec2(-1.,80.))/vec2(170.,150.);
  return exp(-dot(d,d))+.045*exp(-dot(wide,wide));
}
// Projects a point back along a ray to the out-of-frame window on the left.
vec2 windowPoint(vec3 p,vec3 ray,out float travel){
  travel=(p.x-(${number(window.x)}))/max(.05,ray.x);
  vec3 q=p-ray*travel;return q.zy;
}
float aperture(vec2 q,float blur,vec4 bounds,float post){
  vec2 lo=q-bounds.xz,hi=bounds.yw-q;
  float edge=min(min(lo.x,hi.x),min(lo.y,hi.y));
  float mullion=abs(q.x-post);
  return smoothstep(-blur,blur,edge)*mix(.16,1.,smoothstep(1.2,2.4+blur*.8,mullion));
}
const vec4 skyPane=vec4(${number(window.z0)},${number(window.z1)},${number(window.y0)},${number(window.y1)});
const vec4 sunPane=vec4(${number(sunWindow.z0)},${number(sunWindow.z1)},${number(sunWindow.y0)},${number(sunWindow.y1)});
vec3 leafSample(vec2 q){
  vec2 uv=(q-vec2(-34.,8.))/vec2(176.,206.);
  float t=roomSeconds;
  float reach=clamp(uv.y,0.,1.);
  uv+=vec2(sin(t*.61+uv.y*4.1)*.0065+sin(t*1.37+uv.x*9.)*.0021,cos(t*.47+uv.x*3.3)*.0041)*reach;
  return texture2D(leafShadow,uv).rgb;
}
float rivulets(vec2 q){
  float column=floor(q.x/3.3),seed=finishHash(vec2(column,7.3));
  float x=fract(q.x/3.3)-.5+.18*sin(q.y*.09+seed*20.);
  float lane=exp(-x*x*90.)*step(.38,seed);
  float run=fract(q.y*.011+roomSeconds*(.05+.06*seed)+seed*3.);
  float head=exp(-pow((run-.86)*9.,2.));
  float trail=smoothstep(.15,.86,run)*(1.-smoothstep(.86,.9,run));
  return lane*(.36*trail+head);
}
vec3 skyColor(){
  vec3 sky=vec3(.87,.90,.94);
  float pale=1.-smoothstep(9.6,12.6,roomHour);
  sky=mix(sky,vec3(.62,.75,.98),pale*.85+roomRain*.45);
  return mix(sky,vec3(1.05,.78,.55),roomWarm*.55);
}
// Daylight from the left: soft sky from the out-of-frame window, faint swaying leaf shade and, in rain, rivulets.
vec3 daylight(vec3 p,vec3 n,float facing){
  if(skyLight<.002)return vec3(0.);
  float travel;vec2 q=windowPoint(p,normalize(vec3(1.,-.30,-.50)),travel);
  float reach=smoothstep(${number(window.x+10)},${number(window.x+90)},p.x);
  vec3 soft=leafSample(q);
  float shade=1.-soft.g*.30*(1.-roomRain*.5)*reach;
  float rain=1.-rivulets(q)*.34*roomRain*reach;
  float spread=exp(-max(0.,p.x-(${number(window.x)}))/310.)*(.75+.25*smoothstep(-80.,160.,p.y));
  return skyColor()*skyLight*spread*shade*rain*facing;
}
vec3 sunPatch(vec3 p){
  if(sunStrength<.002||sunRay.x<.05)return vec3(0.);
  float travel;vec2 q=windowPoint(p,sunRay,travel);
  float open=aperture(q,.9+travel*.012,sunPane,${number((sunWindow.z0+sunWindow.z1)*.5)});
  if(open<.002)return vec3(0.);
  vec3 leaf=leafSample(q);
  float shade=1.-mix(leaf.r,leaf.g,.35)*.86;
  return vec3(1.38,.71,.33)*open*shade*sunStrength;
}
vec3 pendantColor(){return vec3(.97,1.,1.04)*tankPower+vec3(.040,.090,.30)*moonPower;}
vec3 poolColor(){return vec3(.86,1.,1.15)*tankPower+vec3(.040,.090,.30)*moonPower;}
vec3 wallLight(vec3 p){
  vec3 light=pendantPool(p.xy)*poolColor()*1.42;
  light+=vec3(.012,.013,.015)*tankPower+vec3(.003,.006,.014)*moonPower;
  light+=daylight(p,vec3(0.,0.,1.),.17);
  light+=sunPatch(p)*.92;
  light+=vec3(.0042,.0055,.0090)*roomDark*(.6+.4*smoothstep(300.,-300.,p.x));
  float under=smoothstep(${number(table.top)},${number(table.top-14)},p.y)*(1.-smoothstep(${number(table.x1+18)},${number(table.x1+46)},abs(p.x)));
  light*=1.-.55*under;
  float skirt=exp(-max(0.,p.y-(${number(ground)}))*.06);
  return light*(1.-.32*skirt);
}
vec3 floorLight(vec3 p){
  vec3 light=daylight(p,vec3(0.,1.,0.),.36)+sunPatch(p)*.6;
  float pool=exp(-pow(p.x/150.,2.)-pow((p.z-40.)/110.,2.));
  light+=pendantColor()*pool*.085+vec3(.020)*tankPower;
  float under=(1.-smoothstep(${number(table.x1-6)},${number(table.x1+24)},abs(p.x)))*(1.-smoothstep(${number(table.z1-4)},${number(table.z1+34)},p.z));
  float wallSide=exp(-max(0.,p.z-(${number(wallZ)}))*.03);
  light*=(1.-.62*under)*(1.-.25*wallSide);
  return light+vec3(.0035,.0046,.0075)*roomDark;
}
float aquariumSpill(vec3 p){
  if(tankPower+moonPower<.001)return 0.;
  vec3 d=p-vec3(0.,17.,13.);
  float cone=exp(-pow(d.x/(65.+max(d.z,0.)*.34),2.));
  float pool=exp(-abs(d.z)*.0061-abs(d.y)*.009);
  return cone*pool*(tankPower*.78+moonPower*.115);
}
`;

export const materialRelief=`
vec3 roomRelief(vec3 p,vec3 n,float height){
  vec3 dx=dFdx(p),dy=dFdy(p),u=cross(dy,n),v=cross(n,dx);
  float area=dot(dx,u);
  vec3 dip=(u*dFdx(height)+v*dFdy(height))*sign(area)/max(abs(area),1.e-5);
  return normalize(n-dip/max(1.,length(dip)*1.7));
}
`;
