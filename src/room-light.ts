import * as T from 'three';
import {pendant,wallZ} from './corner';
import {RoomLight,roomUniforms} from './room-materials';
import {clamp,mix,random,vec} from './shared';

// A tall fiddle-leaf plant stands by the out-of-frame window. Its silhouette is drawn once in code:
// red holds the crisp shadow, green a blurred copy for skylight.
function leafShadowTexture(){
  const size=512,canvas=new OffscreenCanvas(size,size),ctx=canvas.getContext('2d')!,r=random(3071);
  ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);
  const draw=(target:OffscreenCanvasRenderingContext2D)=>{
    target.fillStyle='#fff';target.strokeStyle='#fff';target.lineCap='round';
    const stems:[number,number,number,number][]=[];
    const base=[[118,520],[178,528],[236,522]];
    for(const [bx,by] of base){
      let x=bx,y=by,angle=-Math.PI/2+(r()-.5)*.36;
      for(let k=0;k<13;k++){
        const step=26+r()*16,nx=x+Math.cos(angle)*step,ny=y+Math.sin(angle)*step;
        target.lineWidth=5.2-k*.3;target.beginPath();target.moveTo(x,y);target.lineTo(nx,ny);target.stroke();
        stems.push([nx,ny,angle,k]);x=nx;y=ny;angle+=(r()-.5)*.42;if(y<70)break;
      }
    }
    for(const [x,y,angle,k] of stems){
      for(const side of [-1,1]){
        if(r()<.18)continue;
        const leafAngle=angle+side*mix(.55,1.25,r()),len=mix(34,62,r())*(1-.022*k),w=len*mix(.36,.5,r());
        const sx=x+Math.cos(leafAngle)*7,sy=y+Math.sin(leafAngle)*7;
        target.save();target.translate(sx,sy);target.rotate(leafAngle);
        target.beginPath();target.moveTo(0,0);
        target.bezierCurveTo(len*.22,-w*.72,len*.82,-w*.58,len,0);
        target.bezierCurveTo(len*.80,w*.62,len*.24,w*.66,0,0);target.fill();
        target.restore();
      }
    }
    // A few trailing leaves hang from a shelf plant near the top of the window.
    for(let i=0;i<26;i++){
      const x=250+r()*230,y=20+r()*150,a=Math.PI*.5+(r()-.5)*1.4,len=mix(16,30,r()),w=len*.62;
      target.save();target.translate(x,y);target.rotate(a);target.beginPath();target.moveTo(0,0);
      target.bezierCurveTo(len*.3,-w*.8,len*.9,-w*.4,len,0);target.bezierCurveTo(len*.9,w*.4,len*.3,w*.8,0,0);target.fill();target.restore();
    }
  };
  const sharp=new OffscreenCanvas(size,size),sc=sharp.getContext('2d')!;draw(sc);
  const source=sc.getImageData(0,0,size,size).data,mask=new Float32Array(size*size);
  for(let i=0;i<mask.length;i++)mask[i]=source[i*4]/255;
  // Separable box blurs: three passes approximate a Gaussian without relying on canvas filters.
  const blur=(input:Float32Array,radius:number,passes:number)=>{
    let a=input.slice(),b=new Float32Array(a.length);
    for(let pass=0;pass<passes;pass++){
      for(let y=0;y<size;y++){let sum=0;for(let x=-radius;x<=radius;x++)sum+=a[y*size+Math.min(size-1,Math.max(0,x))];
        for(let x=0;x<size;x++){b[y*size+x]=sum/(2*radius+1);sum+=a[y*size+Math.min(size-1,x+radius+1)]-a[y*size+Math.max(0,x-radius)];}}
      for(let x=0;x<size;x++){let sum=0;for(let y=-radius;y<=radius;y++)sum+=b[Math.min(size-1,Math.max(0,y))*size+x];
        for(let y=0;y<size;y++){a[y*size+x]=sum/(2*radius+1);sum+=b[Math.min(size-1,y+radius+1)*size+x]-b[Math.max(0,y-radius)*size+x];}}
    }
    return a;
  };
  const crisp=blur(mask,2,2),soft=blur(mask,9,3),out=ctx.createImageData(size,size);
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    // Canvas rows run downward; texture rows run upward with the wall height.
    const i=row*size+col,j=((size-1-row)*size+col)*4;
    out.data[j]=255*crisp[i];out.data[j+1]=255*soft[i];out.data[j+2]=0;out.data[j+3]=255;
  }
  ctx.putImageData(out,0,0);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.NoColorSpace;
  texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
  return texture;
}

const envW=96,envH=48;
const envPixels=new Uint8Array(envW*envH*8);
const envTexture=new T.DataTexture(envPixels,envW,envH*2);
envTexture.wrapS=T.RepeatWrapping;envTexture.minFilter=T.LinearFilter;envTexture.magFilter=T.LinearFilter;
export const roomReflectionUniforms={
  roomEnv:{value:envTexture},roomEnvRow:{value:0},roomEnvBlend:{value:1},roomReflectivity:{value:.11}
};
// With mirror history (Lite) the post pass is at the 16-sampler limit, so the room comes from the air capture,
// which already holds the lit wall, the pendant and the table. It needs airGLSL declared first.
export const roomReflectionGLSL=`
uniform float roomEnvRow,roomEnvBlend,roomReflectivity;
#ifdef AIR_ROOM
vec3 roomEnvironment(vec3 direction){return airReady>.5?textureCube(airCube,direction).rgb:vec3(.11,.12,.105);}
#else
uniform sampler2D roomEnv;
vec3 roomEnvironment(vec3 direction){
  vec2 uv=vec2(atan(direction.z,direction.x)*.159154943+.5,asin(clamp(direction.y,-1.,1.))*.318309886+.5);
  uv.y=clamp(uv.y,.0105,.9895)*.5;
  vec3 newer=texture2D(roomEnv,uv+vec2(0.,roomEnvRow)).rgb;
  if(roomEnvBlend>.998)return newer;
  return mix(texture2D(roomEnv,uv+vec2(0.,.5-roomEnvRow)).rgb,newer,roomEnvBlend);
}
#endif
`;

// The glass reflects the lit wall, the pendant strip and the daylight from the left.
function reflectCorner(){
  const pool=new Float32Array(envW*envH),lamp=new Float32Array(pool.length),side=new Float32Array(pool.length),front=new Float32Array(pool.length);
  const origin=vec(0,22,0),bar=pendant.center.clone().sub(origin);
  for(let j=0;j<envH;j++)for(let i=0;i<envW;i++){
    const a=((i+.5)/envW-.5)*Math.PI*2,b=((j+.5)/envH-.5)*Math.PI;
    const dx=Math.cos(a)*Math.cos(b),dy=Math.sin(b),dz=Math.sin(a)*Math.cos(b),index=j*envW+i;
    if(dz<-.02){
      const t=(wallZ-origin.z)/dz,x=dx*t,y=origin.y+dy*t;
      const px=(x+1)/72,py=(y-92)/(y>92?78:75),wx=(x+1)/170,wy=(y-80)/150;
      pool[index]=Math.exp(-px*px-py*py)+.045*Math.exp(-wx*wx-wy*wy);
    }
    const t=bar.y/Math.max(.02,dy),hx=dx*t-bar.x,hz=dz*t-bar.z;
    lamp[index]=dy>.05&&Math.abs(hx)<pendant.width*.5&&Math.abs(hz)<pendant.depth*.5?1:0;
    side[index]=clamp(-dx*1.3,0,1)*clamp(1-Math.abs(dy-.1)*1.3,0,1);
    front[index]=.055+.03*Math.max(0,dy);
  }
  let active=1,ready=false,blend=1;
  const prev={tank:-1,moon:-1,dark:-1,warm:-1,rain:-1,clouds:-1};
  return (s:RoomLight,sky:number,dt:number,snap:boolean)=>{
    blend=snap?1:Math.min(1,blend+dt/1.3);
    if(blend===1&&(!ready||snap||Math.abs(s.tank-prev.tank)>.06||Math.abs(s.moon-prev.moon)>.08||Math.abs(s.dark-prev.dark)>.055||
      Math.abs(s.warm-prev.warm)>.07||Math.abs(s.rain-prev.rain)>.07||Math.abs(s.clouds-prev.clouds)>.11)){
      active=1-active;
      const offset=active*envW*envH*4;
      for(let i=0;i<pool.length;i++){
        const p=pool[i],k=offset+i*4,w=side[i]*sky;
        const r=p*(s.tank*.82+s.moon*.03)+lamp[i]*(s.tank*.95+s.moon*.06)+w*(.36+.12*s.warm)+front[i]*(1-.85*s.dark)+.008;
        const g=p*(s.tank*.84+s.moon*.07)+lamp[i]*(s.tank*.97+s.moon*.12)+w*(.40-.04*s.warm)+front[i]*(1-.85*s.dark)+.009;
        const bl=p*(s.tank*.87+s.moon*.22)+lamp[i]*(s.tank*.99+s.moon*.36)+w*(.46-.14*s.warm)+front[i]*(1-.8*s.dark)+.014;
        envPixels[k]=255*Math.min(1,r);envPixels[k+1]=255*Math.min(1,g);envPixels[k+2]=255*Math.min(1,bl);envPixels[k+3]=255;
      }
      envTexture.needsUpdate=true;
      roomReflectionUniforms.roomEnvRow.value=active*.5;
      Object.assign(prev,{tank:s.tank,moon:s.moon,dark:s.dark,warm:s.warm,rain:s.rain,clouds:s.clouds});
      blend=ready&&!snap?0:1;ready=true;
    }
    roomReflectionUniforms.roomEnvBlend.value=blend*blend*(3-2*blend);
    roomReflectionUniforms.roomReflectivity.value=.08+(1-s.tank)*.30*(1-s.dark)+s.dark*.05;
  };
}

export function roomLight(){
  roomUniforms.leafShadow.value=leafShadowTexture();
  const environment=reflectCorner(),ray=vec();
  return {
    update(state:RoomLight,seconds:number,dt:number,snap=false){
      const u=roomUniforms;
      u.roomHour.value=state.hour;u.roomDark.value=state.dark;u.roomWarm.value=state.warm;u.roomTwilight.value=state.twilight;
      u.roomRain.value=state.rain;u.roomCloud.value=state.clouds;u.roomSeconds.value=seconds;
      u.tankPower.value=state.tank;u.moonPower.value=state.moon;
      const sky=(1-state.dark)*(1-.14*state.rain)*(1-.18*state.clouds);
      u.skyLight.value=sky;u.sunStrength.value=state.sun;
      // The window is on the left, so the late sun travels to +x and slightly toward the wall.
      const elevation=Math.asin(clamp(-state.ray.y,.03,.95));
      const toward=mix(-.66,-.50,state.warm);
      ray.set(Math.cos(elevation),0,toward*Math.cos(elevation)).normalize().multiplyScalar(Math.cos(elevation));ray.y=-Math.sin(elevation);
      u.sunRay.value.copy(ray.normalize());
      environment(state,sky,dt,snap);
    }
  };
}
