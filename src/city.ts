import * as T from 'three';
import {random,vec} from './shared';
import {bay,glslNumber as number} from './apartment-plan';
import {roomUniforms,roomLightDeclarations} from './room-materials';
import {wetGlassGLSL} from './weather';

const outward=vec(-.44,0,-.898).normalize();
const outside=vec(-166,0,bay.back-5);
const canvasWidth=2048,canvasHeight=768;

const planeVertex=`
varying vec3 worldPoint;
varying vec2 cityUv;
void main(){
  cityUv=uv;
  vec4 p=modelMatrix*vec4(position,1.);
  worldPoint=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;

const throughBay=`
varying vec3 worldPoint;
varying vec2 cityUv;
vec3 windowPoint(){
  vec3 d=worldPoint-cameraPosition;
  float tb=d.z<-.001?(${number(bay.back)}-cameraPosition.z)/d.z:1.e5;
  float ts=d.x<-.001?(${number(bay.left)}-cameraPosition.x)/d.x:1.e5;
  if(tb>0.&&tb<=ts&&tb<1.){
    vec3 p=cameraPosition+d*tb;
    if(p.x>=${number(bay.left)}&&p.x<=${number(bay.right)}&&p.y>=${number(bay.sill)}&&p.y<=${number(bay.head)}){
      return vec3(p.x-(${number(bay.left)}),p.y,tb);
    }
  }
  if(ts>0.&&ts<1.){
    vec3 p=cameraPosition+d*ts;
    if(p.z>=${number(bay.back)}&&p.z<=${number(bay.returnEnd)}&&p.y>=${number(bay.sill)}&&p.y<=${number(bay.head)}){
      return vec3(${number(bay.back)}-p.z,p.y,ts);
    }
  }
  discard;
  return vec3(0.);
}
vec3 skyColor(vec3 d){
  float h=clamp(d.y*1.92+.16,0.,1.);
  vec3 day=mix(vec3(.68,.78,.88),vec3(.25,.47,.73),h);
  day=mix(day,vec3(.60,.67,.76),roomCloud*.69);
  vec3 sunset=mix(vec3(1.04,.39,.15),vec3(.25,.26,.54),pow(h,.55));
  vec3 dark=mix(vec3(.040,.057,.105),vec3(.010,.018,.047),h);
  vec3 blueHour=mix(vec3(.114,.183,.288),vec3(.039,.084,.172),h);
  dark=mix(dark,blueHour,roomTwilight);
  vec3 col=mix(mix(day,sunset,roomWarm),dark,roomDark);
  vec3 overcast=mix(vec3(.32,.39,.47),dark*vec3(.85,.92,1.07),roomDark);
  return mix(col,overcast,roomRain*.58);
}
`;

interface Building {
  x:number;
  width:number;
  ridge:number;
  roof:number;
  tone:number;
  seed:number;
  bays:number;
  tall:boolean;
}

function streetPlan(level:number){
  const rnd=random(5310+level*109);
  const plan:Building[]=[];
  let x=-53;
  while(x<canvasWidth+52){
    const width=level===0?62+rnd()*83:level===1?61+rnd()*84:51+rnd()*79;
    const ridge=level===0?370+rnd()*78:level===1?345+rnd()*114:328+rnd()*129;
    const roof=level===0?39+rnd()*54:level===1?17+rnd()*32:15+rnd()*42;
    plan.push({x,width,ridge,roof,tone:106+rnd()*44,seed:Math.floor(rnd()*20001+1),bays:Math.max(3,Math.round(width/(level===2?18:26))),tall:level>0&&rnd()<.27});
    x+=width+(rnd()-.37)*(level===0?14:55);
  }
  return plan;
}

const color=(r:number,g=r,b=r)=>`rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
function rectangle(c:CanvasRenderingContext2D,fill:string,x:number,y:number,w:number,h:number){
  c.fillStyle=fill;c.fillRect(x,y,w,h);
}
function shape(c:CanvasRenderingContext2D,fill:string,coords:number[]){
  c.fillStyle=fill;c.beginPath();c.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fill();
}
function textureCanvas(){
  const canvas=document.createElement('canvas');canvas.width=canvasWidth;canvas.height=canvasHeight;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return {context:canvas.getContext('2d')!,texture};
}
const interiorColors=['#ffc078','#e6a370','#f6c083','#c2cbd6','#efd1a2','#b5c7d7','#bc9068'];

function litGlass(l:CanvasRenderingContext2D,rnd:()=>number,x:number,y:number,w:number,h:number,probability:number){
  if(rnd()>probability)return;
  const color=interiorColors[Math.floor(rnd()*interiorColors.length)];
  l.globalAlpha=.22+rnd()*.50;
  const curtain=l.createLinearGradient(x,y,x+w*.84,y+h);
  curtain.addColorStop(0,'#8d6754');curtain.addColorStop(.33,color);curtain.addColorStop(1,color);
  l.fillStyle=curtain;l.fillRect(x,y,w,h);
  if(w>4){
    l.globalAlpha*=.65;
    rectangle(l,'#33271f',x+w*.51,y,Math.max(.68,w*.08),h);
    if(rnd()>.47)rectangle(l,'#44352b',x,y+h*.60,w,Math.max(.58,h*.06));
    l.globalAlpha=1;
  }
  l.globalAlpha=1;
}

function paintBuilding(c:CanvasRenderingContext2D,l:CanvasRenderingContext2D,b:Building,level:number){
  const rnd=random(b.seed);
  const {x,width:w,tone}=b;
  const ridge=b.ridge-(b.tall?44:0),roof=b.roof,side=level===0?Math.min(28,w*.24):w*.14;
  const eave=ridge+roof,tint=(rnd()-.50)*20;
  l.clearRect(x,eave,w,canvasHeight-eave);
  const facade=c.createLinearGradient(x,eave,x+w,eave+160);
  facade.addColorStop(0,color(tone*.84,tone*.88+tint*.30,tone*.92+tint*.47));
  facade.addColorStop(.39,color(tone*.92,tone*.91+tint*.36,tone*.87+tint*.32));
  facade.addColorStop(1,color(tone*.63,tone*.69+tint*.24,tone*.75+tint*.39));
  c.fillStyle=facade;c.fillRect(x,eave-1,w+1,canvasHeight-eave+4);
  for(let i=0;i<240;i++){
    c.globalAlpha=.018+rnd()*.084;
    rectangle(c,rnd()>.54?'#2b2625':'#cabead',x+rnd()*w,eave+rnd()*(canvasHeight-eave),1+rnd()*5,.8+rnd()*4.7);
  }
  c.globalAlpha=1;
  shape(c,color(tone*.56,tone*.61,tone*.67),[x+w-side,eave,x+w,eave-12,x+w,canvasHeight,x+w-side,canvasHeight]);
  if(level===0){
    const peakX=x+9+rnd()*12;
    const roofColor=c.createLinearGradient(x,ridge,x+w,eave);
    roofColor.addColorStop(0,color(tone*.64,tone*.72,tone*.82));
    roofColor.addColorStop(.58,color(tone*.91,tone*.98,tone*1.11));
    roofColor.addColorStop(1,color(tone*.74,tone*.83,tone*.95));
    c.save();c.beginPath();c.moveTo(peakX,ridge);c.lineTo(x+w-side-6,ridge-3);
    c.lineTo(x+w-side+1,eave);c.lineTo(x-1,eave+1);c.closePath();c.clip();
    c.fillStyle=roofColor;c.fillRect(x-2,ridge-7,w+4,roof+10);
    for(let sy=ridge+5;sy<eave;sy+=5+rnd()*4){
      rectangle(c,color(tone*.62,tone*.69,tone*.78),x,sy,w,.70);
      rectangle(c,color(tone,1.04*tone,1.13*tone),x,sy-1.0,w,.34);
      for(let u=x+rnd()*11;u<x+w;u+=9+rnd()*7)rectangle(c,color(tone*.66,tone*.75,tone*.84),u,sy,.52,5);
    }
    for(let i=0;i<160;i++){
      const sy=ridge+rnd()*roof;
      c.globalAlpha=.12+rnd()*.27;rectangle(c,rnd()>.5?'#d7dbe0':'#374753',x+rnd()*w,sy,1+rnd()*4,.28+rnd()*.57);
    }
    c.restore();c.globalAlpha=1;
    shape(c,color(tone*.61,tone*.69,tone*.79),[x+w-side-6,ridge-3,x+w+1,eave-12,x+w-side+1,eave]);
    rectangle(c,color(tone*.61,tone*.65,tone*.69),x-1,eave-1,w+.8,3);
    for(let i=0;i<Math.max(2,b.bays-1);i++){
      const dx=x+12+(i+.28)*(w-side-17)/Math.max(2,b.bays-1),dy=ridge+roof*(.29+rnd()*.44);
      const ww=8.5+rnd()*7.5,hh=12+rnd()*10;
      shape(c,'#4a535d',[dx-3,dy+2,dx+ww*.46,dy-6,dx+ww+3,dy+1,dx+ww+2,dy+hh+3,dx-2,dy+hh+3]);
      rectangle(c,color(tone*.90,tone*.91,tone*.87),dx,dy+2.6,ww,hh);
      rectangle(c,'#252930',dx+1.65,dy+4,ww-3.3,hh-4);
      litGlass(l,rnd,dx+2.3,dy+4.7,ww-4.6,hh-5.3,.48);
      rectangle(c,'#77808a',dx-1,dy+hh+1,ww+2,1.25);
    }
  }else{
    shape(c,color(tone*.67,tone*.74,tone*.84),[x,ridge+roof*.7,x+side*.50,ridge,x+w-side,ridge,x+w,eave-12,x+w-side,eave,x,eave]);
    if(b.tall&&w<114){
      const a=x+w*.50,y=ridge-15;
      shape(c,'#596875',[a-15,ridge+7,a-12,y+2,a-5,y-8,a+1,y-12,a+8,y-7,a+15,y+2,a+18,ridge+6]);
      rectangle(c,'#61717b',a-.8,y-23,1.5,13);
      if(level===2)rectangle(l,'#e85a46',a-1.5,y-22,3,2.15);
    }
  }
  for(let i=0;i<(level===0?3:2);i++){
    const k=x+12+rnd()*(w-side-22),y=ridge-6-rnd()*(level===0?25:15),cw=3.6+rnd()*4.7;
    rectangle(c,color(tone*.63,tone*.65,tone*.68),k,y,cw,ridge-y+9.5);
    rectangle(c,color(tone*.84,tone*.82,tone*.78),k,y,1.2,ridge-y+9.5);
    rectangle(c,color(tone*.66,tone*.63,tone*.61),k-.77,y-1.36,cw+1.55,2.2);
    if(level===0)rectangle(c,color(tone*.76,tone*.68,tone*.64),k+1.34,y-5.7,cw*.49,4.2);
  }
  const story=level===0?38+rnd()*14:level===1?25+rnd()*16:23+rnd()*8;
  const gap=(w-side-12)/b.bays;
  const baseY=eave+13;
  for(let y=baseY,j=0;y<canvasHeight;j++,y+=story){
    if(j%2===0||level===0){
      rectangle(c,color(tone*.69,tone*.70,tone*.70),x,y-6,w-side,1.25);
      rectangle(c,color(tone*.92,tone*.88,tone*.84),x,y-7.1,w-side,.71);
    }
    for(let i=0;i<b.bays;i++){
      const wx=x+6+i*gap+gap*.22+Math.sin(i*1.31+b.seed)*.9,wy=y+Math.sin(b.seed+i+j*2)*.65;
      const ww=gap*(.52+rnd()*.14),wh=story*(.53+rnd()*.13);
      rectangle(c,color(tone*.80,tone*.78,tone*.72),wx-1.7,wy-1.25,ww+3.35,wh+3.42);
      const trim=level===0?1.3:.88;
      rectangle(c,color(tone*.30,tone*.34,tone*.40),wx,wy+.15,ww,wh);
      rectangle(c,color(tone*.55,tone*.59,tone*.64),wx+ww*.49,wy+.15,trim*.63,wh);
      litGlass(l,rnd,wx+trim,wy+trim,ww-trim*2,wh-trim*1.7,level===0?.34:.43);
      rectangle(c,color(tone*.68,tone*.67,tone*.65),wx-1.86,wy+wh+.69,ww+3.7,1.18);
      if(level===1&&(i+j+b.seed)%3===0){
        rectangle(c,color(tone*.66,tone*.68,tone*.69),wx-2,wy+wh+1,ww+4,2.0);
        for(let r=wx-1;r<wx+ww;r+=2.6)rectangle(c,color(tone*.60,tone*.63,tone*.66),r,wy+wh-4,.62,5);
      }
    }
  }
}

function buildings(level:number){
  const day=textureCanvas(),lit=textureCanvas(),c=day.context;
  if(level===2){
    c.fillStyle='#838e9d';c.beginPath();c.moveTo(0,canvasHeight);
    for(let x=0;x<=canvasWidth;x+=8){
      const y=425+33*Math.sin(x*.0051)+20*Math.sin(x*.016-.7)+8*Math.sin(x*.024+.7)+4*Math.sin(x*.077);
      c.lineTo(x,y);
    }
    c.lineTo(canvasWidth,canvasHeight);c.fill();
  }
  const plan=streetPlan(level);
  for(const b of plan)paintBuilding(c,lit.context,b,level);
  return {facades:day.texture,windows:lit.texture};
}

export function cityWindow(parent:T.Object3D){
  const group=new T.Group();parent.add(group);
  const yaw=Math.atan2(-outward.x,-outward.z);
  function material(fragmentShader:string,uniforms:Record<string,T.IUniform>={},transparent=false){
    return new T.ShaderMaterial({uniforms:{...roomUniforms,...uniforms},vertexShader:planeVertex,fragmentShader,side:T.DoubleSide,transparent,depthWrite:!transparent});
  }
  function plane(w:number,h:number,distance:number,y:number,material:T.ShaderMaterial){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
    mesh.position.copy(outside).addScaledVector(outward,distance);mesh.position.y=y;
    mesh.rotation.y=yaw;group.add(mesh);return mesh;
  }
  plane(10400,5600,3700,520,material(roomLightDeclarations+throughBay+wetGlassGLSL+`
    float puff(vec2 p){
      return sin(p.x+sin(p.y*.85)*.85)*.48+sin(p.y*1.62-p.x*.38)*.32+sin(p.x*2.78+p.y*.60)*.20;
    }
    void main(){
      vec3 wet=windowPoint();
      vec2 shift=roomRain>.01?windowWater(wet.xy).xy:vec2(0.);
      vec3 view=normalize(worldPoint-cameraPosition+vec3(shift.x,shift.y,0.)*4.);
      vec3 col=skyColor(view);
      vec2 p=vec2(atan(view.x,-view.z)*5.2+roomSeconds*.010,view.y*18.1);
      float cloud=smoothstep(.17,.71,puff(p)+puff(p*1.92+1.9)*.24)*smoothstep(-.12,.34,view.y);
      vec3 dayCloud=mix(vec3(.83,.87,.91),vec3(.73,.32,.22),roomWarm);
      vec3 cloudColor=mix(dayCloud,col*vec3(.78,.88,1.11),roomDark);
      col=mix(col,cloudColor,cloud*(.22+roomCloud*.55));
      float sun=distance(view,-sunRay);
      col+=vec3(1.22,.58,.21)*(exp(-sun*13.)*.30+1.-smoothstep(.008,.014,sun))*sunStrength*(1.-roomRain);
      vec3 moonDir=normalize(vec3(-.33,.29,-1.)+vec3(.13*sin(roomHour*.46),.08*cos(roomHour*.4),0.));
      float moon=distance(view,moonDir);
      col+=roomDark*(1.-roomRain*.95)*vec3(.45,.54,.83)*((1.-smoothstep(.012,.016,moon))*.53+exp(-moon*46.)*.14);
      gl_FragColor=vec4(col,1.);
    }
  `));
  for(const [level,distance,w,h,y] of [[2,1780,5560,1680,142],[1,810,3240,1050,74],[0,383,1940,729,59]]){
    const {facades,windows}=buildings(level);
    const layer=plane(w,h,distance,y,material(roomLightDeclarations+throughBay+wetGlassGLSL+`
      uniform sampler2D facades,windows;
      uniform float distanceHaze;
      uniform vec2 layerSize;
      float cityHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 hit=windowPoint();
        vec4 lens=roomRain>.01?windowWater(hit.xy):vec4(0.);
        vec2 uv=cityUv+lens.xy*2.24/max(.055,hit.z)/layerSize;
        vec4 base=texture2D(facades,uv,lens.w*2.2);
        if(base.a<.55)discard;
        vec3 direction=normalize(worldPoint-cameraPosition);
        vec3 tint=mix(vec3(.97,1.,1.06),vec3(1.12,.85,.73),roomWarm);
        vec3 col=base.rgb*tint*(.94-roomCloud*.22);
        vec3 nights=col*vec3(.26,.28,.35)+vec3(.006,.011,.022)
            +base.rgb*roomTwilight*vec3(.052,.091,.154);
        col=mix(col,nights,roomDark);
        vec3 haze=skyColor(direction)*vec3(.67,.76,.93);
        col=mix(col,haze,clamp(distanceHaze+roomRain*(.075+distanceHaze*.38),0.,.66));
        if(roomDark>.025){
          vec4 lit=texture2D(windows,uv);
          if(roomRain>.01){
            float radius=.00052+.0019*lens.w;
            vec4 bloom=textureLod(windows,uv+vec2(radius,0.),1.63)+textureLod(windows,uv-vec2(radius,0.),1.63)+
              textureLod(windows,uv+vec2(0.,radius*2.1),1.63)+textureLod(windows,uv-vec2(0.,radius*2.1),1.63);
            lit=mix(lit,bloom*.31,roomRain*.59);
          }
          float phase=cityHash(floor(uv*vec2(176.,155.)));
          float toggle=mix(1.,smoothstep(-.29,.20,sin(roomHour*1.67+phase*63.)),step(.85,phase));
          float aviation=step(.91,lit.a);
          float lamp=lit.a*mix(toggle,.07+.93*pow(.5+.5*sin(roomSeconds*2.71+phase*12.),4.),aviation);
          col+=lit.rgb*lamp*roomDark*(1.04-distanceHaze);
        }
        gl_FragColor=vec4(col,1.);
      }
    `,{facades:{value:facades},windows:{value:windows},layerSize:{value:new T.Vector2(w,h)},distanceHaze:{value:[.024,.16,.34][level]}}));
    layer.name=['slate roofs and dormers','rows of apartments','distant towers'][level];
  }
  plane(3810,24,525,-64,material(roomLightDeclarations+throughBay+`
    void main(){
      windowPoint();
      float train=fract(roomHour*2.7+.14);
      float x=(cityUv.x-mix(-.19,1.2,smoothstep(.12,.17,train)))*74.;
      if(x<0.||x>5.||cityUv.y<.17||cityUv.y>.88)discard;
      float edge=fract(x);
      if(edge<.037||edge>.963)discard;
      float lit=step(.45,cityUv.y)*step(.24,fract(x*6.));
      vec3 col=mix(vec3(.14,.15,.15),vec3(.058,.069,.087),roomDark);
      col+=lit*vec3(.64,.53,.37)*(.21+.79*roomDark);
      gl_FragColor=vec4(col,1.);
    }
  `));

  const marks=roomLightDeclarations+`
    varying vec3 worldPoint;
    uniform float returnGlass;
  `+wetGlassGLSL+`
    void main(){
      float x=returnGlass>.5?${number(bay.back)}-worldPoint.z:worldPoint.x-(${number(bay.left)});
      vec4 lens=windowWater(vec2(x,worldPoint.y));
      if(lens.z<.009&&lens.w<.012)discard;
      vec3 d=normalize(cameraPosition-worldPoint);
      float grazing=pow(1.-abs(returnGlass>.5?d.x:d.z),2.);
      vec3 tint=mix(vec3(.46,.56,.72),vec3(.29,.37,.53),roomDark);
      float shadow=lens.w*.36;
      gl_FragColor=vec4(mix(tint,vec3(.050,.073,.105),min(.58,shadow)),max(lens.z*(.44+.39*grazing),shadow*.34));
    }`;
  const panes=[
    {width:bay.right-bay.left,x:(bay.left+bay.right)*.5,z:bay.back+.20,yaw:0},
    {width:bay.returnEnd-bay.back,x:bay.left+.20,z:(bay.back+bay.returnEnd)*.5,yaw:Math.PI/2}
  ].map((a,i)=>{
    const m=new T.Mesh(new T.PlaneGeometry(a.width,bay.head-bay.sill),material(marks,{returnGlass:{value:i}},true));
    m.position.set(a.x,(bay.head+bay.sill)*.5,a.z);m.rotation.y=a.yaw;
    m.name='rain on bay glass';m.renderOrder=-1;group.add(m);return m;
  });
  const backBox=new T.Box3(vec(bay.left,bay.sill,bay.back-2),vec(bay.right,bay.head,bay.back+3));
  const sideBox=new T.Box3(vec(bay.left-2,bay.sill,bay.back),vec(bay.left+3,bay.head,bay.returnEnd));
  const frustum=new T.Frustum(),viewMatrix=new T.Matrix4();
  return {group,visible(camera:T.PerspectiveCamera){
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    group.visible=frustum.intersectsBox(backBox)||frustum.intersectsBox(sideBox);
    for(const pane of panes)pane.visible=roomUniforms.roomRain.value>.003;
  }};
}
