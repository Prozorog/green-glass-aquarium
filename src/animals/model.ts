import * as T from 'three';
import {MeshData,TAU,clamp,geometry,mix,smooth,vec} from '../shared';
import {Species,axial,contour} from './spec';
import {waveTexture,waterSwitch,inAquarium,resting} from '../waves';
import {bitmapTexture,causticFunction,clock,night} from '../lighting';

class AnimalMesh extends MeshData{
  parts:number[]=[];part=0;
  override vertex(p:T.Vector3,n:T.Vector3,u:number,v:number,c:number|T.Color=1){this.parts.push(this.part);return super.vertex(p,n,u,v,c);}
}
export interface Skin {skin:ImageBitmap;ir:ImageBitmap}
const tone=(hex:number)=>new T.Color(hex);
const signedPower=(n:number,p:number)=>Math.sign(n)*Math.abs(n)**p;
function sidePoint(s:Species,u:number,a:number,hero=false) {
  const top=contour(s.profile,u,1),bottom=contour(s.profile,u,2),wid=contour(s.profile,u,3);
  const exponent=s.id==='corydoras'?.83:.94;
  const taper=1-.28*smooth(.965,1,u);
  const pos=vec(axial(s,u),(top+bottom)*.5+(top-bottom)*.5*signedPower(Math.sin(a),exponent)*taper,wid*signedPower(Math.cos(a),exponent)*taper);
  if(s.id==='corydoras'&&u>.25&&u<.85){const h=Math.sin(a),row=h<0?.46:0;pos.z*=1.+(hero?.0012:.009)*Math.cos((u*18+row+.24*Math.abs(h))*TAU)*(1.-Math.abs(h));}
  return pos;
}
function ellipsoid(d:AnimalMesh,center:T.Vector3,r:T.Vector3,col:number,part:number,seg:number){
  const first=d.p.length/3,nr=Math.max(5,Math.round(seg*.69));d.part=part;const color=tone(col);
  for(let j=0;j<=nr;j++)for(let i=0;i<=seg;i++){
    const a=TAU*i/seg,b=Math.PI*j/nr,n=vec(Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b));
    const p=n.clone().multiply(r).add(center);d.vertex(p,n.clone().divide(r).normalize(),i/seg,j/nr,color);
    if(i&&j){const k=first+j*(seg+1)+i;d.quad(k-seg-2,k-seg-1,k,k-1);}
  }
}
function filament(d:AnimalMesh,list:T.Vector3[],width:number,col:number,part:number,seg=6){
  const c=new T.CatmullRomCurve3(list),frames=c.computeFrenetFrames(seg,false),first=d.p.length/3,color=tone(col),sides=5;d.part=part;
  for(let i=0;i<=seg;i++)for(let j=0;j<=sides;j++){
    const t=i/seg,a=j/sides*TAU,n=frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a));
    const radius=width*(1-t*.81);d.vertex(c.getPointAt(t).addScaledVector(n,radius),n,t,j/sides,color);
    if(i&&j){const k=first+i*(sides+1)+j;d.quad(k-sides-2,k-sides-1,k,k-1);}
  }
}
function antenna(d:AnimalMesh,points:T.Vector3[],radius:number,segments:number){
  const curve=new T.CatmullRomCurve3(points),first=d.p.length/3,color=tone(0xaeb59c);d.part=12;
  for(let j=0;j<=segments;j++){
    const t=j/segments,p=curve.getPointAt(t),tangent=curve.getTangentAt(t);
    for(const side of [-1,1])d.vertex(p,tangent,t,side*radius*(1.-t*.81),color);
    const k=first+2*j;if(j)d.quad(k-2,k-1,k+1,k);
  }
}
function membrane(d:AnimalMesh,root:(s:number)=>T.Vector3,tip:(s:number)=>T.Vector3,part:number,tint:number,hi:boolean,arch=.012){
  const rows=hi?5:3,cols=hi?20:10,first=d.p.length/3,color=tone(tint);d.part=part;
  const point=(u:number,v:number)=>{const p=root(u).lerp(tip(u),v);p.z+=Math.sin(u*Math.PI)*Math.sin(v*Math.PI)*arch;return p;};
  function tangentNormal(u:number,v:number){
    const x=clamp(u,.012,.988),y=clamp(v,.012,.988);
    return point(x+.002,y).sub(point(x-.002,y)).cross(point(x,y+.002).sub(point(x,y-.002)));
  }
  const reference=tangentNormal(.48,.50).normalize();if(reference.lengthSq()<.1)reference.set(0,0,1);
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,p=point(u,v),n=tangentNormal(u,v);
    if(n.lengthSq()<1e-19)n.copy(reference);else n.normalize();
    if(n.dot(reference)<0)n.negate();
    d.vertex(p,n,u,v,color);
    if(i&&j){const k=first+j*(cols+1)+i;d.quad(k-cols-2,k-cols-1,k,k-1);}
  }
}
const curvePoints=(v:T.Vector3[])=>{const curve=new T.CatmullRomCurve3(v);return (u:number)=>curve.getPoint(clamp(u,0,1));};
function fishFins(d:AnimalMesh,s:Species,hi:boolean){
  const end=s.bodyEnd,tailH=s.id==='honey-gourami'?.128:s.id==='glass-catfish'?.099:.136;
  const root=(u:number)=>vec(end+.018,mix(-.029,.030,u),0);
  const outer=curvePoints([vec(-.505,-tailH,0),vec(-.47,-tailH*.64,0),vec(-.505+s.fork,0,0),vec(-.47,tailH*.66,0),vec(-.50,tailH*1.03,0)]);
  membrane(d,root,outer,1,s.fin,hi);
  function crest(ventral:boolean,defs:[number,number,number],small=false){
    const [a,b,h]=defs,sign=ventral?-1:1,axis=ventral?2:1;
    if(ventral&&s.id==='glass-catfish'){
      const root=(t:number)=>{const u=mix(a,b,t);return vec(axial(s,u),contour(s.profile,u,2)+.004,0);};
      const edge=(t:number)=>{const p=root(t),span=smooth(0,.25,t)*(1.-smooth(.57,1.,t));return p.add(vec(-.025*span,-h*span,.0028*span));};
      membrane(d,root,edge,2,s.fin,hi,.0023);return;
    }
    const base=(t:number)=>{const u=mix(a,b,t);return vec(axial(s,u),contour(s.profile,u,axis)-sign*.009,0);};
    const front=base(0),mid=base(.40),back=base(1),long=b-a>.44;
    const edge=curvePoints([front.clone(),front.clone().add(vec(long?-.046:-.07,sign*h,0)),mid.clone().add(vec(-.052,sign*h*(long?.88:.68),0)),back.clone().add(vec(long?-.043:-.017,sign*h*(long?.44:.15),0)),back.clone()]);
    const tint=s.fin;
    membrane(d,base,edge,ventral?14:small?10:2,tint,hi);
  }
  crest(false,s.dorsal);crest(true,s.anal);
  if(s.adipose)crest(false,[.77,.865,s.id==='corydoras'?.064:.035],true);
  if(s.id==='corydoras')for(const [base,height] of [[s.dorsal[0],s.dorsal[2]],[.77,.064]]){const p=vec(axial(s,base),contour(s.profile,base,1),0);filament(d,[p,p.clone().add(vec(-.033,height*.59,0)),p.clone().add(vec(-.068,height*.98,0))],.0072,0x82765c,7,hi?10:6);}
  for(const side of [-1,1]){
    const glass=s.id==='glass-catfish',w=contour(s.profile,.256,3),base=vec(axial(s,.25),-.029,w*.90*side);
    membrane(d,t=>base.clone().add(vec(-t*.032,-t*.023,0)),curvePoints([
      base.clone(),base.clone().add(vec(-.052,-.026,side*.082)),base.clone().add(vec(-.113,glass?-.038:-.073,side*.119)),
      base.clone().add(vec(-.077,glass?-.045:-.080,side*.077)),base.clone().add(vec(-.027,-.022,side*.012))
    ]),3,s.fin,hi,side*(glass?.003:.007));
    if(s.id==='corydoras'){
      const root=base.clone().add(vec(.012,-.025,0)),spine=root.clone().add(vec(-.073,-.052,side*.175));
      filament(d,[root,root.clone().lerp(spine,.48),spine],.0071,0xb3a286,7,9);
      membrane(d,t=>root.clone().add(vec(-.043*t,0,0)),curvePoints([root.clone(),spine,spine.clone().add(vec(-.070,.005,-side*.039)),root.clone().add(vec(-.070,-.026,side*.034))]),3,0xc5b8a0,hi);
    }
    const pelvic=vec(axial(s,.40),contour(s.profile,.40,2)*.83,side*w*.39);
    if(s.id==='honey-gourami'){
      filament(d,[pelvic,pelvic.clone().add(vec(-.048,-.14,side*.030)),pelvic.clone().add(vec(-.17,-.29,side*.043)),pelvic.clone().add(vec(-.33,-.36,side*.079))],.0068,0xd4c8a0,9,hi?17:7);
    }else if(!glass){
      membrane(d,t=>pelvic.clone().add(vec(-t*.028,0,0)),curvePoints([pelvic.clone(),pelvic.clone().add(vec(-.055,-.07,side*.035)),pelvic.clone().add(vec(-.113,-.082,side*.056)),pelvic.clone().add(vec(-.028,-.006,0))]),3,s.fin,hi);
    }
    if(s.id==='glass-catfish'||s.id==='corydoras'){
      const count=s.id==='corydoras'?3:1;
      for(let k=0;k<count;k++){
        const p=vec(.472-k*.018,s.id==='corydoras'?-.075:.015,side*(.022+k*.009)),len=count===1?.31:.09+k*.012;
        filament(d,[p,p.clone().add(vec(len*.30,-.015,side*len*.17)),p.clone().add(vec(len*.68,-len*.27,side*len*.37)),p.clone().add(vec(len,-len*.28,side*len*.53))],count===1?.0043:.0058,0xc1bd9f,9,hi?12:6);
      }
    }
  }
}
function shrimpLimbs(d:AnimalMesh,s:Species,hi:boolean){
  const beak=vec(.42,.069,0);
  membrane(d,u=>beak.clone().add(vec(u*.051,-u*.031,0)),u=>vec(.57+.045*Math.sin(u*Math.PI),.088-u*.024,0),10,0xa9ab86,hi,.001);
  filament(d,[beak,vec(.49,.080,0),vec(.558,.097,0),vec(.62,.092,0)],.0078,0x9ba086,9,hi?12:6);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const p=vec(.37-i*.062,-.047,side*.066),tip=p.clone().add(vec(.09-i*.047,-.151,side*(.09+i*.013)));
      const knee=p.clone().add(vec(-.022,-.050,side*.069)),ankle=tip.clone().add(vec(-.017,.059,side*.023));
      filament(d,[p,knee,ankle,tip],.0067,0x8d9980,8,hi?12:6);
      for(const joint of [knee,ankle])ellipsoid(d,joint,vec(.0072,.0064,.0071),0x625e46,8,hi?8:5);
      if(i<2)filament(d,[tip.clone(),tip.clone().add(vec(.019,-.003,side*.004)),tip.clone().add(vec(.035,.014,0))],.006,0xbac1a1,8,5);
    }
    for(let i=0;i<4;i++){const p=vec(.013-i*.061,-.049,side*.031);
      membrane(d,t=>p.clone().add(vec(-t*.019,0,0)),curvePoints([p.clone(),p.clone().add(vec(-.043,-.059,side*.035)),p.clone().add(vec(-.070,-.077,side*.028)),p.clone().add(vec(-.025,-.019,0))]),3,0xb1baa1,hi);}
    for(let i=0;i<2;i++){
      const p=vec(.463,.028,side*.026),len=i?.27:.69;
      antenna(d,[p,p.clone().add(vec(len*.26,.055,side*.043)),p.clone().add(vec(len*.67,.091,side*len*.24)),p.clone().add(vec(len,.055-i*.12,side*len*.48))],i?.0047:.0036,hi?24:12);
    }
  }
  for(let i=-2;i<=2;i++){
    const a=i*.34,p=vec(s.bodyEnd+.023,-.032-Math.abs(i)*.007,i*.012);
    membrane(d,u=>p.clone().add(vec(0,0,(u-.5)*.013)),u=>p.clone().add(vec(-(.151+.043*Math.sin(Math.PI*u))*Math.cos(a),(u-.5)*.025-.021-Math.abs(i)*.011,Math.sin(a)*.17+(u-.5)*.046)),1,i%2?0x91acae:0xb2c3af,hi,.003);
  }
}
export function animalGeometry(s:Species,hi:boolean){
  const d=new AnimalMesh();
  if(s.id==='amano-shrimp'){
    ellipsoid(d,vec(.264,.038,0),vec(.088,.045,.037),0xa19c86,13,hi?19:10);
    filament(d,[vec(.27,.045,0),vec(.09,.079,0),vec(-.12,.067,0),vec(-.31,-.024,0)],.006,0xaeab8d,7,hi?17:8);
  }
  if(s.id==='glass-catfish'){
    ellipsoid(d,vec(.337,-.002,0),vec(.069,.033,.028),0xa69d8b,13,hi?28:14);
    filament(d,[vec(.39,.018,0),vec(.24,.028,0),vec(-.02,.022,0),vec(s.bodyEnd,0,0)],.0045,0xb8ad9a,7,hi?25:12);
    for(let i=0;i<(hi?16:9);i++){const u=.26+i*(hi?.040:.072),x=axial(s,u);
      for(const side of [-1,1])filament(d,[vec(x,.025,0),vec(x-.010,.002,side*.020),vec(x-.029,contour(s.profile,u,2)*.57,side*.011)],.0015,0xb0a597,7,3);
    }
  }
  const first=d.p.length/3,rings=hi?53:22,sides=hi?36:18;d.part=0;
  for(let i=0;i<=rings;i++)for(let k=0;k<=sides;k++){
    const u=i/rings,a=k/sides*TAU,p=sidePoint(s,u,a,hi),around=sidePoint(s,u,a+.003,hi).sub(sidePoint(s,u,a-.003,hi));
    const along=sidePoint(s,Math.min(1,u+.001),a,hi).sub(sidePoint(s,Math.max(0,u-.001),a,hi)),n=around.cross(along).normalize();
    if(s.id==='amano-shrimp'&&u>.42){const shell=1+.035*Math.sin((u-.42)*TAU*10.2);p.z*=shell;p.y*=shell;}
    d.vertex(p,n,u,k/sides);
    if(i&&k){const id=first+i*(sides+1)+k;d.quad(id-sides-2,id-sides-1,id,id-1);}
  }
  for(const [i,nx] of [[0,1],[rings,-1]]){
    const center=sidePoint(s,i/rings,0);center.z=0;
    const c=d.vertex(center,vec(nx,0,0),i/rings,.5);
    for(let j=0;j<sides;j++){const a=first+i*(sides+1)+j;d.ix.push(c,a+(i?0:1),a+(i?1:0));}
  }
  if(s.id==='amano-shrimp')shrimpLimbs(d,s,hi);else fishFins(d,s,hi);
  // The otocinclus' round oral disc under the snout; the shader makes it rasp.
  if(s.id==='otocinclus')ellipsoid(d,vec(axial(s,.045),-.058,0),vec(.030,.010,.034),0xbdb19b,15,hi?16:8);
  const [u,ey,rad]=s.eye,ex=axial(s,u);
  for(const side of [-1,1]){
    const high=contour(s.profile,u,1),low=contour(s.profile,u,2);
    const latitude=Math.asin(clamp((2*ey-high-low)/(high-low),-.94,.94));
    const z=sidePoint(s,u,latitude).z+(s.id==='amano-shrimp'?.010:-rad*.075);
    ellipsoid(d,vec(ex,ey,z*side),vec(rad,rad*.91,rad*.22),s.iris,4,hi?24:12);
    ellipsoid(d,vec(ex+rad*.04,ey,(z+rad*.15)*side),vec(rad*.65,rad*.65,rad*.115),0x12150f,5,hi?19:10);
    ellipsoid(d,vec(ex,ey,(z+rad*.12)*side),vec(rad*.86,rad*.83,rad*.20),0x78837a,6,hi?20:10);
    ellipsoid(d,vec(ex+rad*.25,ey+rad*.29,(z+rad*.30)*side),vec(rad*.095,rad*.081,rad*.03),0xece9d6,11,hi?10:6);
  }
  const g=geometry(d.pack());g.setAttribute('part',new T.Float32BufferAttribute(d.parts,1));
  if(s.id==='glass-catfish'){
    const behind:number[]=[],paired:number[]=[],inside:number[]=[],shell:number[]=[],front:number[]=[];
    for(let i=0;i<d.ix.length;i+=3){
      const a=d.ix[i],part=d.parts[a];
      const layer=part===3?paired:part===7||part===13?inside:part===0?shell:part<=2||part===10?behind:front;
      layer.push(a,d.ix[i+1],d.ix[i+2]);
    }
    // Detached transparent layers draw far fins, organs, shell, near fins and facial details in that order.
    const sorted=[behind.concat(paired),inside,shell,paired,front],materials=[1,0,0,2,0];
    let start=0;sorted.forEach((indices,i)=>{g.addGroup(start,indices.length,materials[i]);start+=indices.length;});
    g.setIndex(sorted.flat());
  }
  g.scale(s.length,s.length,s.length);return g;
}
const animFunctions=[
  'attribute vec4 gait;attribute vec2 traits;attribute float part;varying float kind;varying float tint;varying vec2 trait;varying vec2 aqUV;varying vec3 animalWorld;varying float filamentCoverage;varying float finFacing;',
  'uniform float sizeCm;uniform float speciesNo;uniform float aqClock;uniform float viewportRows;',
  'float wave(float u){float amp=pow(clamp(u,0.,1.10),2.0);return amp*(sin(gait.x-u*5.8)*(.040+.033*min(gait.y,2.))+gait.z*.16);}'
].join('\n');
export function fishMaterial(s:Species,index:number,skin:Skin){
  const map=bitmapTexture(skin.skin,false),ir=bitmapTexture(skin.ir,false);ir.colorSpace=T.NoColorSpace;
  const glass=s.id==='glass-catfish';
  function make(finLayer:number){
  const mat=new T.MeshPhysicalMaterial({map,vertexColors:true,transparent:true,depthWrite:!glass,side:T.DoubleSide,roughness:s.id==='harlequin-rasbora'?.43:.49,metalness:.036,clearcoat:.19,clearcoatRoughness:.45,iridescence:.37,iridescenceMap:ir,iridescenceIOR:1.27,iridescenceThicknessRange:[135,297],envMapIntensity:.29});
  mat.forceSinglePass=true;
  const viewport=new T.Vector4(),rows={value:1080};mat.onBeforeRender=renderer=>{rows.value=renderer.getCurrentViewport(viewport).w;};
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{waveMap:waveTexture,waterEnabled:waterSwitch,inAquarium,viewportRows:rows,sizeCm:{value:s.length},speciesNo:{value:index},sizeCmF:{value:s.length},finLayer:{value:finLayer},aqClock:clock,night,resting});
    sh.vertexShader=animFunctions+'\n'+sh.vertexShader;
    sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',[
      '#include <begin_vertex>','kind=part;filamentCoverage=1.;tint=gait.w;trait=traits;aqUV=uv;float longitudinal=.50-position.x/sizeCm;',
      'finFacing=0.;if(abs(speciesNo-2.)<.1){vec3 eye=(viewMatrix*modelMatrix*instanceMatrix[3]).xyz;vec3 side=mat3(modelViewMatrix*instanceMatrix)*vec3(0.,0.,1.);finFacing=dot(normalize(-eye),side)*sign(position.z);}',
      'float waveScale=abs(speciesNo-5.)<.1?.22:abs(speciesNo-7.)<.1?.45:1.;transformed.z+=sizeCm*wave(longitudinal)*waveScale;',
      'if((part>.5&&part<3.5)||abs(part-14.)<.4){float f=uv.y;if(part<1.5)transformed.z+=sizeCm*sin(gait.x-6.4)*f*.035;else if(part>2.5&&part<3.5){transformed.z+=sizeCm*cos(gait.x*1.48+sign(position.z))*f*.018;transformed.x+=sizeCm*sin(gait.x*1.48)*f*.020;}else transformed.z+=sizeCm*sin(gait.x-longitudinal*6.)*f*.010;}',
      // The gourami's thread feelers wander on their own, slowly, each side out of step with the other.
      'if(abs(speciesNo-3.)<.1&&abs(part-9.)<.4){float side=sign(position.z),slow=aqClock*.9+tint*31.+side*2.3,reach=uv.x*uv.x;transformed.y+=sizeCm*reach*.05*sin(slow);transformed.x+=sizeCm*reach*.06*(.5+.5*sin(slow*.63+1.));transformed.z+=sizeCm*reach*side*.035*cos(slow*1.3);}',
      'if(abs(part-15.)<.4)transformed.y+=sizeCm*.004*sin(aqClock*13.)*traits.y;',
      'if(part>7.5&&part<9.5){float reach=part<8.5?clamp(-position.y/sizeCm*6.,0.,1.):uv.x;transformed.y+=sizeCm*reach*.012*sin(gait.x*1.3+position.x*2.);transformed.z+=sizeCm*reach*.012*cos(gait.x+position.x);}',
      'if(abs(part-12.)<.4)transformed.y+=sizeCm*uv.x*.009*sin(gait.x*.76+uv.x*2.);',
      'if(part<.5&&longitudinal<.14&&position.y<.015*sizeCm)transformed.y-=traits.y*.021*sizeCm*(1.-smoothstep(0.,.14,longitudinal));'
    ].join('\n'));
    sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfloat ax=.5-position.x/sizeCm;objectNormal.x+=objectNormal.z*(wave(ax+.006)-wave(ax-.006))/.012*(abs(speciesNo-5.)<.1?.22:abs(speciesNo-7.)<.1?.45:1.);');
    sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nanimalWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; if(abs(part-12.)<.4){float perspective=abs(projectionMatrix[2][3]);vec3 axis=mat3(modelViewMatrix*instanceMatrix)*normal;vec2 dir=axis.xy-perspective*mvPosition.xy*axis.z/min(-.001,mvPosition.z);vec2 edge=normalize(vec2(-dir.y,dir.x)+vec2(.000001));float truePixels=abs(uv.y)*sizeCm*viewportRows*projectionMatrix[1][1]*.5/mix(1.,max(.01,-mvPosition.z),perspective);float width=max(1.12,truePixels);gl_Position.xy+=edge*sign(uv.y)*width*(2./viewportRows)*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*gl_Position.w;filamentCoverage=clamp(truePixels/width,0.,1.);}');
    sh.fragmentShader='varying float kind;varying float tint;varying vec2 trait;varying vec2 aqUV;varying vec3 animalWorld;varying float filamentCoverage;varying float finFacing;uniform float finLayer;uniform float inAquarium;uniform float speciesNo;uniform float aqClock;uniform float night,resting;uniform float sizeCmF;\n'+causticFunction+'\n'+sh.fragmentShader;
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',[
      'if(abs(speciesNo-2.)<.1&&((kind>3.5&&kind<6.5)||abs(kind-11.)<.4)&&finFacing<-.11)discard;',
      'if(kind<.5){if((abs(speciesNo-2.)<.1||abs(speciesNo-5.)<.1)&&!gl_FrontFacing)discard;vec2 skinUV=aqUV;float rest=resting*inAquarium;',
      'if(speciesNo<.5&&rest>.01){float meridian=aqUV.y*6.283185,yy=sin(meridian);float stripe=.235+.11*aqUV.x+.024*sin(aqUV.x*10.);float distanceToStripe=yy-stripe;float y=clamp(yy+distanceToStripe*rest*1.18*(1.-smoothstep(.20,.50,abs(distanceToStripe))),-.99,.99);float a=asin(y);if(cos(meridian)<0.)a=3.141593-a;skinUV.y=fract(a*.15915494+1.);}',
      'vec4 skin=texture2D(map,skinUV);diffuseColor*=skin;',
      'if(speciesNo>2.5&&speciesNo<3.5&&trait.x>.5){float yy=sin(aqUV.y*6.283185);diffuseColor.rgb=mix(vec3(.66,.261,.040),vec3(.035,.050,.057),smoothstep(.0,.66,-yy)*(1.-smoothstep(.28,.83,aqUV.x)))*(.45+.75*dot(skin.rgb,vec3(.3,.5,.2)));}',
      'if(speciesNo<1.5||abs(speciesNo-3.)<.1||abs(speciesNo-6.)<.1){vec3 c=diffuseColor.rgb;float gray=dot(c,vec3(.34,.50,.16));float cool=max(0.,c.b-max(c.r,c.g*.77));float pale=speciesNo<.5?.75:speciesNo<1.5?.54:speciesNo>5.5?.72:.36;vec3 restColor=vec3(gray)*vec3(.78,.84,.79)-cool*.078;diffuseColor.rgb=mix(c,max(vec3(0.),restColor),rest*pale);}',
      '}else if((kind>.5&&kind<3.5)||abs(kind-10.)<.4||abs(kind-14.)<.4){bool fan=abs(speciesNo-5.)<.1&&kind<1.5;float count=fan?5.:(kind<1.5?15.:11.);float angle=aqUV.x*6.283185*count+sin(aqUV.y*2.1+aqUV.x*4.)*.49;float rays=.5+.5*cos(angle);float ray=mix(smoothstep(.73,.98,rays),.25,smoothstep(.55,2.5,fwidth(angle)));',
      'diffuseColor.a=(.28+(fan?.075:.19)*ray+.07*(1.-aqUV.y))*(.72+.28*smoothstep(0.,.18,aqUV.y));diffuseColor.rgb*=.81+(fan?.13:.32)*ray;if(abs(speciesNo-4.)<.1){diffuseColor.a+=.08*ray+.03;diffuseColor.rgb*=.94+.18*ray;}',
      // Gourami and panda: thin, clear membranes whose outer edge and rays catch more light than the web between.
      'if(abs(speciesNo-3.)<.1||abs(speciesNo-4.)<.1){float rim=smoothstep(.80,.97,aqUV.y);diffuseColor.a=diffuseColor.a*.70+rim*.20+.06*ray;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.18+.05,rim*.6);}',
      // Fins blend before tone mapping, over a bright backdrop: a coloured patch needs alpha near .9 to read as colour.
      // Harlequin: orange-red dorsal and anal fins with clear edges, a tail tinted along its lobes.
      'if(abs(speciesNo-1.)<.1){if(abs(kind-2.)<.4||abs(kind-14.)<.4){diffuseColor.rgb=mix(vec3(.90,.28,.08),vec3(.90,.86,.80),smoothstep(.78,1.,aqUV.y));diffuseColor.a=max(diffuseColor.a,.95*(1.-smoothstep(.70,1.,aqUV.y))*(1.-.2*aqUV.x));}else if(kind<1.5){float lobe=smoothstep(.20,.42,abs(aqUV.x-.5))*(1.-smoothstep(.7,1.,aqUV.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.34,.10),lobe*.85);diffuseColor.a=max(diffuseColor.a,lobe*.8);}}',
      // Panda corydoras: a black patch high on the dorsal fin.
      'if(abs(speciesNo-4.)<.1&&abs(kind-2.)<.4){float blot=smoothstep(.18,.36,aqUV.y)*(1.-smoothstep(.80,.96,aqUV.y))*smoothstep(0.,.14,aqUV.x)*(1.-smoothstep(.70,.92,aqUV.x));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.020,.018),blot*.94);diffuseColor.a=max(diffuseColor.a,blot*.97);}',
      // Honey gourami display male: a yellow edge on the dorsal fin and a dark anal fin.
      'if(abs(speciesNo-3.)<.1&&trait.x>.5){if(abs(kind-2.)<.4){diffuseColor.rgb=mix(vec3(.80,.40,.08),vec3(1.,.84,.16),smoothstep(.62,.88,aqUV.y));diffuseColor.a=max(diffuseColor.a,.97*(1.-.5*smoothstep(.9,1.,aqUV.y)));}else if(abs(kind-14.)<.4){diffuseColor.rgb=mix(vec3(.04,.05,.06),vec3(.86,.40,.10),smoothstep(.70,.94,aqUV.y));diffuseColor.a=max(diffuseColor.a,.98);}else if(kind<1.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.44,.10),.8);diffuseColor.a=max(diffuseColor.a,.94*(1.-.6*smoothstep(.75,1.,aqUV.y)));}}',
      // Rummy-nose: a white tail with three black bars, one through the middle and one on each lobe.
      'if(abs(speciesNo-6.)<.1&&kind<1.5){float mid=(1.-smoothstep(.065,.088,abs(aqUV.x-.5)))*(1.-smoothstep(.62,.84,aqUV.y));float lobes=(1.-smoothstep(.068,.092,abs(abs(aqUV.x-.5)-.32)))*smoothstep(.08,.22,aqUV.y)*(1.-smoothstep(.93,1.,aqUV.y));float bar=max(mid,lobes);diffuseColor.rgb=mix(vec3(.97,.97,.95),vec3(.008),bar);diffuseColor.a=mix(.84,.995,bar);}',
      'if(abs(speciesNo-2.)<.1){if(abs(kind-3.)<.3&&((finFacing>0.&&finLayer<0.)||(finFacing<=0.&&finLayer>0.)))discard;diffuseColor.a*=.72+.28*smoothstep(0.,.29,aqUV.y);}',
      'if(kind<1.5&&speciesNo<1.5){vec3 rootHue=speciesNo<.5?vec3(.51,.023,.024):vec3(.58,.19,.074);diffuseColor.rgb=mix(diffuseColor.rgb,rootHue,(1.-smoothstep(.03,.32,aqUV.y))*.82);}',
      'if(speciesNo<.5&&kind>1.5&&kind<2.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.92,.84),smoothstep(.68,.96,aqUV.y)*.65);',
      'if(speciesNo<.5&&abs(kind-14.)<.4){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.97,.94),(1.-smoothstep(.05,.2,aqUV.x))*.88);diffuseColor.a=max(diffuseColor.a,(1.-smoothstep(.05,.2,aqUV.x))*.9);}',
      '}else if(abs(kind-6.)<.4)diffuseColor.a=.052;else if(abs(kind-9.)<.4)diffuseColor.a=.78;else if(abs(kind-8.)<.4)diffuseColor.a=.54;else if(abs(kind-7.)<.4&&abs(speciesNo-2.)<.1)diffuseColor.a=.29;else if(abs(kind-12.)<.4)diffuseColor.a=.81*sqrt(filamentCoverage);else if(abs(kind-13.)<.4)diffuseColor.a=.26;',
      'if(kind<.5&&(abs(speciesNo-3.)<.1||abs(speciesNo-4.)<.1)){float v=fract(tint*37.3+trait.y*5.1);diffuseColor.rgb*=mix(vec3(1.05,.99,.90),vec3(.94,.99,1.05),v);}',
      'diffuseColor.rgb*=tint;'
    ].join('\n'));
    // The body's guanine film stays on the body: on fins it laid a pale sheen over their colour.
    sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nif((kind>.5&&kind<3.5)||abs(kind-10.)<.4||abs(kind-14.)<.4){material.iridescence=0.;material.clearcoat*=.3;}');
    // Gourami and panda: fine overlapping scales and scutes as micro-normals, faded out where they would alias.
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(kind<.5&&(abs(speciesNo-3.)<.1||abs(speciesNo-4.)<.1)){vec2 c=aqUV*(abs(speciesNo-3.)<.1?vec2(46.,40.):vec2(16.,9.));c.x+=.5*mod(floor(c.y),2.);vec2 f=fract(c)-vec2(.5,.35);float h=smoothstep(.62,.0,length(f*vec2(1.,1.25)));float fade=1.-smoothstep(.25,.6,max(fwidth(c.x),fwidth(c.y)));vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float det=dot(dpx,r1);vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(det)*normal-grad*(abs(speciesNo-3.)<.1?.0018:.0026)*fade*sizeCmF);}');
    sh.fragmentShader=sh.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(abs(kind-4.)<.4)metalnessFactor=.62;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(kind>3.5&&kind<6.5)roughnessFactor=.22;else if(abs(kind-13.)<.4)roughnessFactor=.79;else if(kind<.5)roughnessFactor+=.08*smoothstep(.15,.95,sin(aqUV.y*6.283185));');
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
      float dorsal=sin(aqUV.y*6.28318);
      if(dorsal>.025)outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse*.36)*waterLight(animalWorld,aqClock)*smoothstep(.0,.82,dorsal)*(1.-night);
      float facing=abs(dot(normal,normalize(vViewPosition))),rim=pow(1.-clamp(facing,0.,1.),3.);
      float belly=kind<.5?smoothstep(.05,.78,-dorsal):0.;
      outgoingLight+=vec3(.068,.059,.040)*rim*(belly+float((kind>.5&&kind<3.5)||abs(kind-14.)<.4)*.76)*(1.-night);
      // Cardinal: the blue line shifts from blue-green to violet with the viewing angle.
      if(speciesNo<.5&&kind<.5){
        float stripe=texture2D(iridescenceMap,aqUV).r,grazing=1.-facing;
        vec3 hue=mix(vec3(.04,.62,.66),vec3(.34,.10,.78),smoothstep(.12,.78,grazing));
        outgoingLight=mix(outgoingLight,outgoingLight*.55+hue*(.30+.70*(1.-night))*.42,stripe*.7);
      }
      // Rummy-nose: the red head glows.
      // Rummy-nose: the red head glows, brightest at the snout and fading over the gill cover, a little hotter at the edges.
      if(abs(speciesNo-6.)<.1&&kind<.5){float head=pow(1.-smoothstep(.0,.31,aqUV.x),1.3);outgoingLight+=mix(vec3(.30,.020,.012),vec3(.42,.07,.03),head*head)*head*(1.+.45*rim)*(1.-.75*night)*(1.-.6*resting*inAquarium);}
      outgoingLight*=mix(1.,depthLight(animalWorld.y),inAquarium*waterEnabled);
      if(abs(speciesNo-2.)<.1&&kind<.5){
        float shell=smoothstep(.14,.33,aqUV.x),fresnel=pow(max(0.,1.-facing),2.);
        diffuseColor.a+=shell*(.035+.31*fresnel);
        outgoingLight+=vec3(.44,.48,.47)*fresnel*shell*(.21+.79*(1.-night));
      }
      // Gourami and panda: a sheen that brightens and shifts hue toward grazing angles.
      if(kind<.5&&(abs(speciesNo-3.)<.1||abs(speciesNo-4.)<.1)){float graze=pow(1.-clamp(facing,0.,1.),2.2);vec3 tone=abs(speciesNo-3.)<.1?mix(vec3(.30,.22,.09),vec3(.20,.24,.26),graze):mix(vec3(.24,.22,.22),vec3(.20,.24,.30),graze);outgoingLight+=tone*graze*(.35+.65*smoothstep(-.2,.6,dorsal))*(reflectedLight.directSpecular+reflectedLight.directDiffuse*.5+.12)*(1.-.8*night);}
      if(abs(kind-11.)<.4)outgoingLight+=vec3(.18);
      if(abs(kind-12.)<.4)outgoingLight=mix(vec3(.24,.25,.202),vec3(.046,.069,.089),night);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'animal-v15';return mat;
  }
  return glass?[make(0),make(-1),make(1)]:make(0);
}
export function fishBatch(s:Species,index:number,skin:Skin,hi:boolean,capacity:number,material?:ReturnType<typeof fishMaterial>){
  const geo=animalGeometry(s,hi),mat=material??fishMaterial(s,index,skin);
  const motion=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const traits=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('gait',motion);geo.setAttribute('traits',traits);
  const mesh=new T.InstancedMesh(geo,mat,capacity);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name=s.id;mesh.count=0;mesh.renderOrder=2;
  return {mesh,motion,traits};
}
export type FishBatch=ReturnType<typeof fishBatch>;
