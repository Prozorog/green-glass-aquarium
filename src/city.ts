import * as T from 'three';
import {random,vec} from './shared';
import {windowFrame} from './room-layout';
import {roomUniforms,roomLightDeclarations} from './room-materials';
import {wetGlassGLSL} from './weather';

const {x:wall,bottom,top,far,near}=windowFrame;
const planeVertex=`
varying vec3 worldPoint;
varying vec2 cityUv;
void main(){
  cityUv=uv;
  vec4 p=modelMatrix*vec4(position,1.);
  worldPoint=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;

const windowRay=`
varying vec3 worldPoint;
varying vec2 cityUv;
vec2 windowPoint(){
  vec3 ray=worldPoint-cameraPosition;
  return (cameraPosition+ray*(${wall.toFixed(2)}-cameraPosition.x)/min(-.001,ray.x)).zy;
}
void aperture(vec2 p){
  if(p.x<${far.toFixed(2)}||p.x>${near.toFixed(2)}||p.y<${bottom.toFixed(2)}||p.y>${top.toFixed(2)})discard;
}
vec3 skyColor(vec3 d){
  float h=clamp(d.y*1.85+.17,0.,1.);
  vec3 day=mix(vec3(.70,.78,.87),vec3(.25,.49,.78),h);
  day=mix(day,vec3(.70,.76,.87),roomCloud*.72);
  vec3 sunset=mix(vec3(1.18,.45,.17),vec3(.23,.24,.50),pow(h,.58));
  vec3 dark=mix(vec3(.092,.080,.16),vec3(.012,.021,.071),h);
  vec3 col=mix(mix(day,sunset,roomWarm),dark,roomDark);
  return mix(col,mix(vec3(.37,.43,.49),vec3(.027,.034,.072),roomDark),roomRain*.79);
}
`;

function canvasLayer(width:number,height:number){
  const c=document.createElement('canvas');c.width=width;c.height=height;
  return {context:c.getContext('2d')!,texture:new T.CanvasTexture(c)};
}

function tex(texture:T.CanvasTexture){
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function buildings(level:number){
  const w=2048,h=640,day=canvasLayer(w,h),lit=canvasLayer(w,h),rand=random(4293+level*731);
  const c=day.context,l=lit.context,ground=level===0?520:level===1?495:483;
  const rgb=(r:number,g:number,b:number)=>`rgb(${r|0},${g|0},${b|0})`;
  const rectangle=(ctx:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number)=>{
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  };
  if(level===2){
    c.fillStyle='#89929e';c.beginPath();c.moveTo(0,600);
    for(let x=0;x<=w;x+=8){
      const y=282+51*Math.sin(x*.0051)+23*Math.sin(x*.014-.7)+12*Math.sin(x*.024+.7)+4*Math.sin(x*.077);
      c.lineTo(x,y);
    }
    c.lineTo(w,630);c.lineTo(0,630);c.fill();
  }
  const windowColors=['#ffd297','#dbdfeb','#efdac4','#a1c1e9','#f2e0b4'];
  for(let x=-29,k=0;x<w;x+=38+rand()*61,k++){
    if(level===2&&rand()<.49)continue;
    const width=level===2?26+rand()*49:41+rand()*53;
    const height=level===0?48+rand()*61:level===1?95+rand()*84:115+rand()*133;
    const y=ground-height-rand()*32,side=width*(.14+rand()*.13);
    const b=level===0?89+rand()*38:level===1?126+rand()*56:107+rand()*37;
    const tint=rand()*19-5,roof=rgb(b+33,b+34,b+32);
    rectangle(c,rgb(b,b+tint*.6,b+tint),x,y,width,654-y);
    rectangle(c,rgb(b*.72,b*.74+tint*.45,b*.77+tint*.7),x+width-side,y+8,side,650-y);
    c.fillStyle=roof;c.beginPath();c.moveTo(x,y);c.lineTo(x+width-side,y);c.lineTo(x+width,y+8);
    c.lineTo(x+side*.62,y+8);c.closePath();c.fill();
    rectangle(c,rgb(b*.77,b*.78,b*.80),x-1,y+6,width+1,2);
    if(level===0){
      rectangle(c,'#676d71',x+width*.35,y-7,width*.17,8);
      rectangle(c,'#9ca09c',x+width*.34,y-8,width*.20,2);
      if(k%4===1){
        const t=x+width*.62;
        rectangle(c,'#4d5556',t,y-17,2,16);rectangle(c,'#4d5556',t+8,y-17,2,16);
        rectangle(c,'#707a7c',t-2,y-24,13,13);rectangle(c,'#adb1aa',t-1,y-25,10,2);
      }
      for(let r=2;r<width-2;r+=5)rectangle(c,'#595d5e',x+r,y-4,1,6);
      rectangle(c,'#707576',x+1,y-4,width-4,1);
    }else if(level===2&&k%2===0){
      rectangle(c,'#7c818d',x+width*.51,y-12,1,12);
      rectangle(l,'#f24c37',x+width*.51-1,y-14,3,2);
    }
    const spacing=level===1?11:level===2?8:13,story=level===2?8:10;
    for(let wy=y+15,j=0;wy<592;wy+=story,j++){
      if(level===1&&k%3!==0)rectangle(c,rgb(b*.75,b*.74,b*.72),x+1,wy+5,width-side-2,1.4);
      for(let wx=x+4,i=0;wx<x+width-side-4;wx+=spacing,i++){
        const ww=level===2?3.1:4.1,wh=level===2?3.0:4.7;
        const glass=b*(.43+rand()*.34);
        rectangle(c,rgb(glass*.88,glass,glass*1.06),wx,wy,ww,wh);
        rectangle(c,rgb(b*.8,b*.83,b*.84),wx,wy,ww,1);
        if((i+j+k)%3===0&&level===1){
          rectangle(c,rgb(b*.82,b*.81,b*.78),wx-2,wy+4,8,2);
          rectangle(c,rgb(b*.64,b*.65,b*.65),wx-1,wy+3,.65,3);
        }
        if(rand()<.45){
          const color=windowColors[Math.floor(rand()*windowColors.length)];
          l.globalAlpha=.38+rand()*.45;rectangle(l,color,wx,wy,ww,wh);l.globalAlpha=1;
        }
      }
    }
    if(level===1){
      for(let z=0;z<3;z++)rectangle(c,'#646a68',x+width-side-2,y+23+z*21,2,10);
    }
  }
  return {facades:tex(day.texture),windows:tex(lit.texture)};
}

export function cityWindow(parent:T.Object3D){
  const group=new T.Group();parent.add(group);
  function plane(w:number,h:number,x:number,y:number,material:T.ShaderMaterial){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
    mesh.position.set(x,y,0);mesh.rotation.y=-Math.PI/2;group.add(mesh);return mesh;
  }
  function material(fragmentShader:string,uniforms:Record<string,T.IUniform>={},transparent=false){
    return new T.ShaderMaterial({uniforms:{...roomUniforms,...uniforms},vertexShader:planeVertex,fragmentShader,side:T.DoubleSide,transparent,depthWrite:!transparent});
  }
  plane(9600,5120,-3250,560,material(roomLightDeclarations+windowRay+wetGlassGLSL+`
    float puff(vec2 p){
      return sin(p.x+sin(p.y*.85)*.85)*.48+sin(p.y*1.62-p.x*.38)*.32+sin(p.x*2.78+p.y*.60)*.20;
    }
    void main(){
      vec2 q=windowPoint();aperture(q);
      vec2 shift=roomRain>.01?windowWater(q).xy:vec2(0.);
      vec3 view=normalize(worldPoint-cameraPosition+vec3(0.,shift.y,shift.x)*5.),col=skyColor(view);
      vec2 p=vec2(view.z*11.+roomSeconds*.009,view.y*16.);
      float cloud=smoothstep(.19,.68,puff(p)+puff(p*1.68-2.)*.23)*smoothstep(-.10,.23,view.y);
      vec3 cloudColor=mix(vec3(.89,.91,.94),vec3(.77,.34,.23),roomWarm);
      col=mix(col,cloudColor,cloud*(.23+roomCloud*.67)*(1.-roomDark*.91)*(1.-roomRain*.76));
      float sun=distance(view,-sunRay);
      col+=vec3(1.25,.60,.22)*(exp(-sun*12.)*.31+1.-smoothstep(.009,.014,sun))*sunStrength*(1.-roomRain);
      vec3 moonDir=normalize(vec3(-1.,.32,-.16)+vec3(0.,.10*sin(roomHour*.49),.17*cos(roomHour*.3)));
      float moon=distance(view,moonDir),disc=1.-smoothstep(.012,.016,moon);
      col+=roomDark*(1.-roomRain*.9)*vec3(.45,.54,.83)*(disc*.58+exp(-moon*46.)*.14);
      gl_FragColor=vec4(col,1.);
    }
  `));
  for(const [level,x,w,h,y] of [
    [2,-2060,5650,1700,-10],[1,-1230,3860,1165,66],[0,-685,2440,825,88]
  ]){
    const {facades,windows}=buildings(level);
    const layer=plane(w,h,x,y,material(roomLightDeclarations+windowRay+wetGlassGLSL+`
      uniform sampler2D facades,windows;
      uniform float distanceHaze;
      uniform vec2 layerSize;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 q=windowPoint();aperture(q);
        vec4 lens=roomRain>.01?windowWater(q):vec4(0.);
        float distanceRatio=(cameraPosition.x-worldPoint.x)/max(8.,cameraPosition.x-(${wall.toFixed(2)}));
        vec2 uv=cityUv+lens.xy*distanceRatio*3.35/layerSize;
        vec4 base=texture2D(facades,uv,lens.w*3.1);
        if(base.a<.50)discard;
        vec3 direction=normalize(worldPoint-cameraPosition);
        vec3 tint=mix(vec3(.97,.98,1.06),vec3(1.12,.82,.70),roomWarm);
        vec3 col=base.rgb*tint*(.92-roomCloud*.21);
        col=mix(col,col*vec3(.075,.12,.27)+vec3(.010,.013,.030),roomDark);
        vec3 haze=skyColor(direction)*vec3(.75,.80,.92);
        col=mix(col,haze,distanceHaze+roomRain*.48);
        if(roomDark>.03){
          vec4 lit=texture2D(windows,uv);
          if(roomRain>.01){
            float radius=.00085+.0016*lens.w;
            vec4 bloom=textureLod(windows,uv+vec2(radius,0.),1.65)+textureLod(windows,uv-vec2(radius,0.),1.65)+
              textureLod(windows,uv+vec2(0.,radius*2.2),1.65)+textureLod(windows,uv-vec2(0.,radius*2.2),1.65);
            lit=mix(lit,bloom*.28,roomRain*.65);
          }
          float phase=hash(floor(uv*vec2(176.,128.)));
          float toggle=mix(1.,smoothstep(-.19,.19,sin(roomHour*1.67+phase*63.)),step(.82,phase));
          float aviation=step(.91,lit.a);
          float lamp=lit.a*mix(toggle,.08+.92*pow(.5+.5*sin(roomSeconds*2.7+phase*12.),4.),aviation);
          col+=lit.rgb*lamp*roomDark*1.45;
        }
        gl_FragColor=vec4(col,1.);
      }
    `,{facades:{value:facades},windows:{value:windows},layerSize:{value:new T.Vector2(w,h)},distanceHaze:{value:[.045,.15,.27][level]}}));
    layer.name=['near rooftops','apartment facades','distant towers'][level];
  }
  plane(4300,18,-1040,-36,material(roomLightDeclarations+windowRay+`
    void main(){
      aperture(windowPoint());
      float train=fract(roomHour*2.7+.14);
      float x=(cityUv.x-mix(-.19,1.20,smoothstep(.12,.17,train)))*74.;
      if(x<0.||x>5.||cityUv.y<.17||cityUv.y>.88)discard;
      float edge=fract(x),cut=smoothstep(.02,.045,edge)*(1.-smoothstep(.95,.98,edge));
      if(cut<.1)discard;
      float lit=step(.47,cityUv.y)*step(.28,fract(x*6.));
      vec3 col=mix(vec3(.14,.15,.15),vec3(.055,.067,.082),roomDark);
      col+=lit*vec3(.74,.56,.30)*(.20+.80*roomDark);
      gl_FragColor=vec4(col,1.);
    }
  `));
  const pane=plane(near-far,top-bottom,wall+.22,(top+bottom)*.5,material(roomLightDeclarations+windowRay+wetGlassGLSL+`
    void main(){
      vec2 p=worldPoint.zy;
      vec4 lens=windowWater(p);
      if(lens.z<.009)discard;
      vec3 d=normalize(cameraPosition-worldPoint);
      float grazing=pow(1.-abs(d.x),2.);
      vec3 reflection=mix(vec3(.46,.58,.69),vec3(.22,.28,.45),roomDark);
      gl_FragColor=vec4(reflection,lens.z*(.63+.45*grazing));
    }`,{},true));
  pane.position.z=(near+far)*.5;
  pane.name='rain on window glass';
  pane.renderOrder=-1;
  const windowBox=new T.Box3(vec(wall-2,bottom,far),vec(wall+6,top,near));
  const frustum=new T.Frustum(),viewMatrix=new T.Matrix4();
  return {group,visible(camera:T.PerspectiveCamera){
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    group.visible=frustum.intersectsBox(windowBox);pane.visible=roomUniforms.roomRain.value>.003;
  }};
}
