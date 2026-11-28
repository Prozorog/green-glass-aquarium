import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {cityWindow} from './city';
import {ground,roomFurniture,windowFrame} from './room-layout';
import {RoomLight,roomUniforms,roomLightGLSL} from './room-materials';
import {clamp,random,vec} from './shared';
import type {GpuTimers} from './gpu-timers';

const mapWidth=512;
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
const initialRay=vec(.80,-.19,-.56).normalize();

function sunShadows(renderer:T.WebGLRenderer,timers:GpuTimers){
  const world=new T.Scene(),camera=new T.OrthographicCamera(-180,180,150,-150,1,1055);
  const old=vec(-2,-2,-2),center=vec(windowFrame.x-12,74,113),target=vec();
  const targets=[0,1].map(()=>{
    const rt=new T.WebGLRenderTarget(mapWidth,mapWidth,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    rt.depthTexture=new T.DepthTexture(mapWidth,mapWidth,T.UnsignedIntType);
    return {rt,matrix:new T.Matrix4()};
  });
  const shapes=[...roomFurniture,new T.Box3(vec(-45.7,ground,-23.1),vec(45.7,-.08,23.1)),
    new T.Box3(vec(-45,-.08,-22.5),vec(45,43,22.5))];
  const bounds=vec(),centroid=vec();
  const geometries=shapes.map(box=>{
    box.getSize(bounds);box.getCenter(centroid);
    return new T.BoxGeometry(bounds.x,bounds.y,bounds.z).translate(centroid.x,centroid.y,centroid.z);
  });
  world.add(new T.Mesh(mergeGeometries(geometries)!,new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})));
  for(const geometry of geometries)geometry.dispose();
  let active=1,fade=1,valid=false;
  function capture(dir:T.Vector3){
    active=1-active;
    const next=targets[active],prev=valid?targets[1-active]:next;
    camera.position.copy(center);camera.lookAt(target.copy(center).add(dir));camera.updateMatrixWorld();
    next.matrix.multiplyMatrices(bias,camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    const restore=renderer.getRenderTarget();
    timers.begin('room sun shadow');
    renderer.setRenderTarget(next.rt);renderer.render(world,camera);renderer.setRenderTarget(restore);
    timers.end();
    roomUniforms.sunShadow0.value=prev.rt.depthTexture;roomUniforms.sunShadow1.value=next.rt.depthTexture;
    roomUniforms.sunMatrix0.value.copy(prev.matrix);roomUniforms.sunMatrix1.value.copy(next.matrix);
    fade=valid?0:1;valid=true;old.copy(dir);
  }
  return {
    async prepare(){
      const restore=renderer.getRenderTarget();
      renderer.setRenderTarget(targets[0].rt);await renderer.compileAsync(world,camera);renderer.setRenderTarget(restore);
      if(!valid)capture(initialRay);
    },
    update(state:RoomLight,dt:number,snap:boolean){
      fade=snap?1:Math.min(1,fade+dt/.42);
      if(state.sun>.003&&fade===1&&(snap||!valid||old.dot(state.ray)<.99946)&&timers.includes('room sun shadow'))capture(state.ray);
      if(snap)fade=1;
      roomUniforms.sunBlend.value=fade*fade*(3-2*fade);
    }
  };
}

const envW=96,envH=48;
const envPixels=new Uint8Array(envW*envH*8);
const envTexture=new T.DataTexture(envPixels,envW,envH*2);
envTexture.wrapS=T.RepeatWrapping;envTexture.minFilter=T.LinearFilter;envTexture.magFilter=T.LinearFilter;
export const roomReflectionUniforms={
  roomEnv:{value:envTexture},roomEnvRow:{value:0},roomEnvBlend:{value:1},roomReflectivity:{value:.11}
};
export const roomReflectionGLSL=`
uniform sampler2D roomEnv;
uniform float roomEnvRow,roomEnvBlend,roomReflectivity;
vec3 roomEnvironment(vec3 direction){
  vec2 uv=vec2(atan(direction.z,direction.x)*.159154943+.5,asin(clamp(direction.y,-1.,1.))*.318309886+.5);
  uv.y=clamp(uv.y,.0105,.9895)*.5;
  vec3 newer=texture2D(roomEnv,uv+vec2(0.,roomEnvRow)).rgb;
  if(roomEnvBlend>.998)return newer;
  return mix(texture2D(roomEnv,uv+vec2(0.,.5-roomEnvRow)).rgb,newer,roomEnvBlend);
}
`;

function reflectRoom(){
  const backdrop=new Float32Array(envW*envH),windows=new Float32Array(backdrop.length);
  const lamps=new Float32Array(backdrop.length),ceiling=new Float32Array(backdrop.length);
  for(let j=0;j<envH;j++)for(let i=0;i<envW;i++){
    const a=((i+.5)/envW-.5)*Math.PI*2,b=((j+.5)/envH-.5)*Math.PI;
    const dx=Math.cos(a)*Math.cos(b),dy=Math.sin(b),dz=Math.sin(a)*Math.cos(b);
    const t=windowFrame.x/Math.min(-.001,dx),z=t*dz,y=22+t*dy,index=j*envW+i;
    const sash=Math.min(z-windowFrame.far,windowFrame.near-z,y-windowFrame.bottom,windowFrame.top-y);
    const aperture=dx<-.1?clamp((sash+6)/14,0,1):0;
    windows[index]=aperture*(.46+.54*clamp((z-47)/54,0,1))*(.25+.75*clamp(Math.abs(z-113)/8,0,1))*(.25+.75*clamp(Math.abs(y-67.7)/7,0,1));
    backdrop[index]=.121+.040*dy-.034*dz;
    ceiling[index]=Math.max(0,dy)*.064;
    lamps[index]=Math.exp(-((dx-.976)**2+(dy-.179)**2+(dz-.111)**2)*121)+.15*Math.exp(-((dx-.976)**2+(dy-.179)**2+(dz-.111)**2)*23);
  }
  let active=1,ready=false,blend=1,prevDark=-1,prevWarm=-1,prevRain=-1,prevLamp=-1,prevCloud=-1;
  return (s:RoomLight,dt:number,snap:boolean)=>{
    blend=snap?1:Math.min(1,blend+dt/1.3);
    if(blend===1&&(!ready||snap||Math.abs(s.dark-prevDark)>.055||Math.abs(s.warm-prevWarm)>.07||
      Math.abs(s.rain-prevRain)>.07||Math.abs(s.lamp-prevLamp)>.075||Math.abs(s.clouds-prevCloud)>.11)){
      active=1-active;
      const offset=active*envW*envH*4;
      const dim=1-.88*s.dark,sky=(1-.88*s.dark)*(1-.54*s.rain-.22*s.clouds);
      for(let i=0;i<backdrop.length;i++){
        const b=backdrop[i]*dim,c=ceiling[i]*s.tank,w=windows[i]*sky,l=lamps[i]*s.lamp,k=offset+i*4;
        envPixels[k]=255*Math.min(1,b+w*(.80+.11*s.warm)+l*.94+c+.013);
        envPixels[k+1]=255*Math.min(1,b+w*(.80-.25*s.warm)+l*.52+c+windows[i]*s.dark*.040+.011);
        envPixels[k+2]=255*Math.min(1,b*.94+w*(.88-.51*s.warm)+l*.20+c+windows[i]*s.dark*.16+.013);
        envPixels[k+3]=255;
      }
      envTexture.needsUpdate=true;
      roomReflectionUniforms.roomEnvRow.value=active*.5;
      prevDark=s.dark;prevWarm=s.warm;prevRain=s.rain;prevLamp=s.lamp;prevCloud=s.clouds;
      blend=ready&&!snap?0:1;ready=true;
    }
    roomReflectionUniforms.roomEnvBlend.value=blend*blend*(3-2*blend);
    roomReflectionUniforms.roomReflectivity.value=.10+(1-s.tank)*.47*(1-s.dark)+s.lamp*.15+s.dark*.07;
  };
}

function sunDust(parent:T.Object3D){
  const rand=random(224),data=new Float32Array(82*3);
  for(let i=0;i<data.length;i++)data[i]=rand();
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(data,3));
  const material=new T.ShaderMaterial({
    uniforms:roomUniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:roomLightGLSL+`
      varying float glow;
      void main(){
        float travel=13.+position.z*184.;
        vec3 p=vec3(-330.,-4.+position.y*152.,5.+position.x*212.)+sunRay*travel;
        p+=vec3(sin(roomSeconds*.4+position.x*37.),cos(roomSeconds*.33+position.y*22.),sin(roomSeconds*.3+position.z*97.))*3.0;
        vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(380./max(60.,-v.z),1.,4.2);
        glow=windowSun(p)*(.15+.39*position.z);
      }`,
    fragmentShader:`varying float glow;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.78,.49,glow*(1.-smoothstep(.09,1.,r))*.55);}`
  });
  const clouds=new T.Points(geometry,material);clouds.frustumCulled=false;parent.add(clouds);
  return clouds;
}

export function roomLight(renderer:T.WebGLRenderer,group:T.Group,timers:GpuTimers){
  const city=cityWindow(group),shadows=sunShadows(renderer,timers),environment=reflectRoom(),dust=sunDust(group);
  return {
    prepare:shadows.prepare,
    visible(camera:T.PerspectiveCamera){city.visible(camera);dust.visible=city.group.visible&&roomUniforms.sunStrength.value>.004;},
    update(state:RoomLight,seconds:number,dt:number,snap=false){
      const u=roomUniforms;
      u.roomHour.value=state.hour;u.roomDark.value=state.dark;u.roomWarm.value=state.warm;
      u.roomRain.value=state.rain;u.roomCloud.value=state.clouds;u.roomSeconds.value=seconds;
      u.lampPower.value=state.lamp;u.tankPower.value=state.tank;u.moonPower.value=state.moon;
      u.sunStrength.value=state.sun;u.sunRay.value.copy(state.ray);
      shadows.update(state,dt,snap);environment(state,dt,snap);
    }
  };
}
