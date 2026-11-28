import * as T from 'three';
import {random,vec} from './shared';
import {bay,glslNumber as number,glslVec3,lampPosition} from './apartment-plan';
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
  vec3 blueHour=mix(vec3(.137,.191,.286),vec3(.045,.097,.189),h);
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
    const width=level===0?112+rnd()*95:level===1?53+rnd()*62:36+rnd()*71;
    const ridge=level===0?378+rnd()*34:level===1?346+rnd()*38:354+rnd()*67;
    const roof=level===0?41+rnd()*22:level===1?17+rnd()*21:11+rnd()*27;
    plan.push({x,width,ridge,roof,tone:89+rnd()*72,seed:Math.floor(rnd()*20001+1),bays:Math.max(3,Math.round(width/(level===2?17:23))),tall:level>0&&rnd()<.16});
    x+=width+(level===0?-6-rnd()*5:(rnd()-.49)*27);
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
const interiorColors=['#ffbe75','#e4995d','#f5c68c','#e7cfb1','#ffd49f','#bbaf9b','#e0a977'];

function litGlass(l:CanvasRenderingContext2D,rnd:()=>number,x:number,y:number,w:number,h:number,probability:number){
  if(rnd()>probability)return;
  const glow=interiorColors[Math.floor(rnd()*interiorColors.length)];
  const intensity=.26+rnd()*.45;
  const radius=Math.max(w,h)*.98;
  const halo=l.createRadialGradient(x+w*.5,y+h*.58,0,x+w*.5,y+h*.58,radius);
  halo.addColorStop(0,glow);halo.addColorStop(1,glow+'00');
  l.globalAlpha=intensity*.135;
  l.fillStyle=halo;l.fillRect(x+w*.5-radius,y+h*.58-radius,radius*2,radius*2);
  l.globalAlpha=intensity;
  const curtain=l.createLinearGradient(x,y,x+w*.84,y+h);
  curtain.addColorStop(0,'#694d40');curtain.addColorStop(.38,glow);curtain.addColorStop(.69,glow);curtain.addColorStop(1,'#a27b57');
  l.fillStyle=curtain;l.fillRect(x,y,w,h);
  if(w>4){
    l.globalAlpha*=.86;
    rectangle(l,'#382a21',x+w*.48,y,Math.max(.76,w*.11),h);
    if(rnd()>.36)rectangle(l,'#44352b',x,y+h*.39,w,Math.max(.68,h*.078));
    if(w>9)rectangle(l,'#bc9871',x+w*.16,y,.8,h);
    l.globalAlpha=1;
  }
  l.globalAlpha=1;
}

function paintBuilding(c:CanvasRenderingContext2D,l:CanvasRenderingContext2D,b:Building,level:number){
  const rnd=random(b.seed);
  const {x,width:w,tone}=b;
  const ridge=b.ridge-(b.tall?(level===2?20:13):0),roof=b.roof,side=level===0?Math.min(15,w*.105):w*.12;
  const eave=ridge+roof,tint=(rnd()-.50)*20;
  l.clearRect(x,eave,w,canvasHeight-eave);
  const facade=c.createLinearGradient(x,eave,x+w,eave+160);
  facade.addColorStop(0,color(tone*.62,tone*.65+tint*.30,tone*.68+tint*.47));
  facade.addColorStop(.23,color(tone*.99,tone*.94+tint*.36,tone*.89+tint*.32));
  facade.addColorStop(1,color(tone*.72,tone*.72+tint*.24,tone*.73+tint*.39));
  c.fillStyle=facade;c.fillRect(x,eave-1,w+1,canvasHeight-eave+4);
  for(let i=0;i<290;i++){
    c.globalAlpha=.035+rnd()*.118;
    rectangle(c,rnd()>.55?'#28252a':'#cabead',x+rnd()*w,eave+rnd()*(canvasHeight-eave),1+rnd()*4,1.1+rnd()*6.5);
  }
  c.globalAlpha=1;
  shape(c,color(tone*.56,tone*.61,tone*.67),[x+w-side,eave,x+w,eave-12,x+w,canvasHeight,x+w-side,canvasHeight]);
  if(level===0){
    const peakX=x+5+rnd()*6,far=x+w-side-4;
    const roofColor=c.createLinearGradient(x,ridge,x+w*.27,eave);
    roofColor.addColorStop(0,color(tone*.59,tone*.68,tone*.80));
    roofColor.addColorStop(.54,color(tone*.91,tone*.98,tone*1.12));
    roofColor.addColorStop(.87,color(tone*.85,tone*.89,tone*.99));
    roofColor.addColorStop(1,color(tone*.66,tone*.72,tone*.80));
    c.save();c.beginPath();c.moveTo(peakX,ridge);c.lineTo(far,ridge-1.8);
    c.lineTo(x+w-side+1,eave);c.lineTo(x-3,eave+1);c.closePath();c.clip();
    c.fillStyle=roofColor;c.fillRect(x-4,ridge-3,w+8,roof+7);
    for(let u=x-4;u<x+w;u+=7.9+rnd()*4.2){
      const lean=(.5-(u-x)/w)*14+5.3,rib=1.2+rnd()*.43;
      shape(c,color(tone*.47,tone*.55,tone*.69),[u+lean,ridge-3,u+lean+rib,ridge-3,u+rib,eave,u,eave]);
      shape(c,color(tone*.98,tone*1.08,tone*1.22),[u+lean+rib,ridge-3,u+lean+rib+.67,ridge-3,u+rib+.67,eave,u+rib,eave]);
      const a=ridge+roof*(.18+rnd()*.66),b=a+1.5+rnd()*11;
      const au=u+lean*Math.max(0.,1-(a-ridge)/roof),bu=u+lean*Math.max(0.,1-(b-ridge)/roof);
      c.globalAlpha=.12+rnd()*.48;
      shape(c,'#b9c3cd',[au+rib+.60,a,au+rib+1.65,a-2,bu+rib+1.2,b,bu+rib+.6,b]);
      c.globalAlpha=1;
    }
    for(let sy=ridge+7;sy<eave;sy+=9+rnd()*6){
      c.globalAlpha=.19;
      rectangle(c,'#333a45',x,sy,w,.84);
      rectangle(c,'#8f9da9',x,sy+1.1,w,.49);
    }
    for(let i=0;i<350;i++){
      const sy=ridge+rnd()*roof;
      c.globalAlpha=.07+rnd()*.26;rectangle(c,rnd()>.5?'#dbe0e4':'#2c3139',x+rnd()*w,sy,.43+rnd()*3.3,.27+rnd()*.94);
    }
    c.restore();c.globalAlpha=1;
    shape(c,color(tone*.48,tone*.54,tone*.64),[far,ridge-1.8,x+w+1,eave-8,x+w-side+1,eave]);
    rectangle(c,color(tone*.46,tone*.47,tone*.47),x-1,eave-1,w+.8,3.6);
    rectangle(c,color(tone*.84,tone*.79,tone*.73),x-1,eave+3,w-side+1,1.5);
    for(let i=0;i<Math.max(2,b.bays-2);i++){
      const count=Math.max(2,b.bays-2),dx=x+12+(i+.33)*(w-side-24)/count,dy=ridge+roof*(.25+rnd()*.38);
      const ww=8.2+rnd()*9.1,hh=10+rnd()*9,tilt=(dx-x-w*.5)*.052;
      shape(c,'#32353d',[dx-2,dy,dx+ww+1,dy-1.5,dx+ww+2-tilt,dy+hh+2.4,dx-2-tilt,dy+hh+2.8]);
      shape(c,'#8a8690',[dx,dy+.5,dx+ww,dy-1,dx+ww-tilt,dy+hh-1,dx-tilt,dy+hh]);
      shape(c,'#3b414d',[dx+1.1,dy+1.4,dx+ww-1.2,dy+.2,dx+ww-1.2-tilt,dy+hh-1.8,dx+1.0-tilt,dy+hh-1]);
      litGlass(l,rnd,dx+1.9-tilt*.5,dy+1.82,ww-3.7,hh-3.85,.56);
      rectangle(c,'#8290a0',dx-tilt-1.5,dy+hh+.2,ww+1.8,1.3);
    }
    if(w>150){
      const sx=x+w*.71,shelf=ridge+3;
      shape(c,'#474649',[sx-9,shelf+4,sx-8,shelf-8,sx+6,shelf-10,sx+13,shelf-1,sx+13,shelf+6]);
      rectangle(c,'#8a847c',sx-8,shelf-7,2.5,12);
      for(let q=0;q<7;q++)rectangle(c,'#605e61',sx-34+q*3.2,shelf-8,.76,11);
      rectangle(c,'#777679',sx-35,shelf-8,20.5,.75);
    }
  }else{
    shape(c,color(tone*.67,tone*.74,tone*.84),[x,ridge+roof*.7,x+side*.50,ridge,x+w-side,ridge,x+w,eave-12,x+w-side,eave,x,eave]);
    if(b.tall&&w<77){
      const a=x+w*.50,y=ridge-8;
      shape(c,'#596875',[a-9,ridge+7,a-7,y+2,a-3,y-5,a+1,y-8,a+4,y-4,a+8,y+2,a+9,ridge+6]);
      rectangle(c,'#61717b',a-.47,y-13,.94,8);
      if(level===2)rectangle(l,'#f42313',a-1.05,y-14.7,2.1,2.15);
    }
  }
  for(let i=0;i<(level===0?6:2);i++){
    const k=x+12+rnd()*(w-side-22),y=ridge-3-rnd()*(level===0?19:13),cw=2.7+rnd()*4.1;
    rectangle(c,color(tone*.63,tone*.65,tone*.68),k,y,cw,ridge-y+9.5);
    rectangle(c,color(tone*.84,tone*.82,tone*.78),k,y,1.2,ridge-y+9.5);
    rectangle(c,color(tone*.66,tone*.63,tone*.61),k-.77,y-1.36,cw+1.55,2.2);
    if(level===0){
      rectangle(c,color(tone*.87,tone*.73,tone*.62),k+1.0,y-5.7,cw*.41,4.7);
      rectangle(c,color(tone*.47,tone*.47,tone*.46),k+.71,y-6.3,cw*.49,.91);
    }
  }
  const story=level===0?38+rnd()*14:level===1?25+rnd()*16:23+rnd()*8;
  const gap=(w-side-12)/b.bays;
  const baseY=eave+13;
  if(level===0){
    for(let yy=eave+8;yy<canvasHeight;yy+=6.7){
      c.globalAlpha=.16;
      rectangle(c,'#302d30',x,yy,w-side,1.0);
      rectangle(c,'#b1a293',x,yy+1.2,w-side,.68);
      for(let k=x+rnd()*19;k<x+w-side;k+=15+rnd()*9)rectangle(c,'#302d30',k,yy,.61,6.4);
    }
    c.globalAlpha=1;
  }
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
      litGlass(l,rnd,wx+trim,wy+trim,ww-trim*2,wh-trim*1.7,level===0?.39:.44);
      rectangle(c,color(tone*.68,tone*.67,tone*.65),wx-1.86,wy+wh+.69,ww+3.7,1.18);
      if((level===1||level===0)&&(i+j+b.seed)%3===0){
        rectangle(c,color(tone*.66,tone*.68,tone*.69),wx-2,wy+wh+1,ww+4,2.0);
        rectangle(c,color(tone*.57,tone*.57,tone*.56),wx-2,wy+wh-4.2,ww+3.7,.85);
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
  if(level===1){
    const rnd=random(661032);
    for(let i=0;i<18;i++){
      const x=i*128+rnd()*35,y=326+rnd()*54,h=41+rnd()*31;
      c.fillStyle='#4c5357';c.beginPath();c.moveTo(x-3,y+76);c.lineTo(x,y-h*.75);c.lineTo(x+2,y+76);c.fill();
      for(let j=0;j<230;j++){
        const radius=Math.sqrt(rnd()),a=rnd()*2*Math.PI;
        const u=x+Math.cos(a)*radius*(11+rnd()*14),v=y+Math.sin(a)*radius*h*.71;
        c.fillStyle=color(54+rnd()*18,60+rnd()*15,62+rnd()*12);
        c.globalAlpha=(1.-radius*.37)*(.16+rnd()*.45);
        c.beginPath();c.ellipse(u,v,.64+rnd()*2.1,.88+rnd()*2.8,a,0,Math.PI*2);c.fill();
      }
    }
    c.globalAlpha=1;
  }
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
      vec2 p=vec2(atan(view.x,-view.z)*5.2+roomSeconds*.008,view.y*19.1);
      float cloud=smoothstep(.06,.68,puff(p)+puff(p*2.13+1.9)*.26+puff(p*4.26-4.9)*.097)*smoothstep(-.20,.22,view.y);
      vec3 dayCloud=mix(vec3(.83,.87,.91),vec3(.73,.32,.22),roomWarm);
      vec3 cloudColor=mix(dayCloud,col*vec3(.67,.74,.90),roomDark);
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
      void main(){
        vec3 hit=windowPoint();
        vec4 lens=roomRain>.01?windowWater(hit.xy):vec4(0.);
        vec2 uv=cityUv+lens.xy*2.24/max(.055,hit.z)/layerSize;
        vec4 base=texture2D(facades,uv,lens.w*2.2);
        if(base.a<.012)discard;
        vec3 direction=normalize(worldPoint-cameraPosition);
        vec3 tint=mix(vec3(.97,1.,1.06),vec3(1.12,.85,.73),roomWarm);
        vec3 col=base.rgb*tint*(.94-roomCloud*.22);
        vec3 nights=col*vec3(.30,.31,.35)+vec3(.0059,.0078,.0119)
            +base.rgb*roomTwilight*vec3(.057,.097,.165);
        col=mix(col,nights,roomDark);
        vec3 haze=skyColor(direction)*vec3(.54,.64,.81);
        float mist=.81+.19*exp(-abs(direction.y+.024)*10.);
        col=mix(col,haze,clamp((distanceHaze+roomRain*(.034+distanceHaze*.40))*mist,0.,.72));
        if(roomDark>.025){
          vec4 lit=texture2D(windows,uv);
          if(roomRain>.01){
            float radius=.00052+.0019*lens.w;
            vec4 bloom=textureLod(windows,uv+vec2(radius,0.),1.63)+textureLod(windows,uv-vec2(radius,0.),1.63)+
              textureLod(windows,uv+vec2(0.,radius*2.1),1.63)+textureLod(windows,uv-vec2(0.,radius*2.1),1.63);
            lit=mix(lit,bloom*.25,roomRain*.35);
          }
          float phase=uv.x*173.+uv.y*13.;
          float toggle=.91+.09*sin(roomHour*1.67+phase);
          float aviation=step(.065,lit.r)*(1.-step(.055,lit.g+lit.b));
          float lamp=lit.a*mix(toggle,.07+.93*pow(.5+.5*sin(roomSeconds*2.71+phase*12.),4.),aviation);
          col+=lit.rgb*lamp*roomDark*(1.24-distanceHaze);
        }
        gl_FragColor=vec4(col,base.a);
      }
    `,{facades:{value:facades},windows:{value:windows},layerSize:{value:new T.Vector2(w,h)},distanceHaze:{value:[.014,.21,.43][level]}},true));
    layer.renderOrder=-12-level;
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
      vec4 lens=roomRain>.003?windowWater(vec2(x,worldPoint.y)):vec4(0.);
      vec3 d=normalize(cameraPosition-worldPoint);
      vec3 normal=returnGlass>.5?vec3(1.,0.,0.):vec3(0.,0.,1.);
      float grazing=1.-abs(dot(d,normal));
      float lowGlow=1.-smoothstep(-36.,48.,worldPoint.y);
      vec3 tint=mix(vec3(.46,.56,.72),mix(vec3(.25,.34,.52),vec3(.57,.34,.18),lowGlow*lampPower*.53),roomDark);
      float shadow=lens.w*.36;
      float rainAlpha=max(lens.z*(.45+.37*grazing*grazing),shadow*.34);
      vec3 reflected=reflect(-d,normal),lamp=${glslVec3(lampPosition)};
      float travel=dot(lamp-worldPoint,normal)/max(.03,dot(reflected,normal));
      vec3 hit=worldPoint+reflected*travel-lamp;
      vec2 q=vec2(returnGlass>.5?hit.z:hit.x,hit.y)/vec2(22.,39.);
      float paper=exp(-dot(q,q))*lampPower;
      float reflectedAlpha=(.042+.53*pow(grazing,5.))*(.19+.95*paper);
      vec3 inner=mix(vec3(.072,.074,.082),vec3(.87,.45,.19),smoothstep(.02,.63,paper));
      vec3 rainShade=mix(tint,vec3(.050,.073,.105),min(.58,shadow));
      float alpha=rainAlpha+reflectedAlpha*(1.-rainAlpha);
      gl_FragColor=vec4(mix(inner,rainShade,rainAlpha/max(.001,alpha)),alpha);
    }`;
  const panes=[
    {width:bay.right-bay.left,x:(bay.left+bay.right)*.5,z:bay.back+.20,yaw:0},
    {width:bay.returnEnd-bay.back,x:bay.left+.20,z:(bay.back+bay.returnEnd)*.5,yaw:Math.PI/2}
  ];
  panes.forEach((a,i)=>{
    const m=new T.Mesh(new T.PlaneGeometry(a.width,bay.head-bay.sill),material(marks,{returnGlass:{value:i}},true));
    m.position.set(a.x,(bay.head+bay.sill)*.5,a.z);m.rotation.y=a.yaw;
    m.name='rain on bay glass';m.renderOrder=-1;group.add(m);
  });
  const backBox=new T.Box3(vec(bay.left,bay.sill,bay.back-2),vec(bay.right,bay.head,bay.back+3));
  const sideBox=new T.Box3(vec(bay.left-2,bay.sill,bay.back),vec(bay.left+3,bay.head,bay.returnEnd));
  const frustum=new T.Frustum(),viewMatrix=new T.Matrix4();
  return {group,visible(camera:T.PerspectiveCamera){
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    group.visible=frustum.intersectsBox(backBox)||frustum.intersectsBox(sideBox);
  }};
}
