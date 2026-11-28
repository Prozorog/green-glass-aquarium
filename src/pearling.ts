import * as T from 'three';
import {Batch,random,vec} from './shared';
import {leafSurface} from './leaf-shape';
import {clock,pearlingPower,waterSwitch} from './waves';

export function pearling(scene:T.Scene,leaves:{carpet:Batch;feather:Batch;stem:Batch}){
  const rand=random(821),mat=new T.Matrix4(),p=vec(),sites:number[]=[],marks:number[]=[];
  for(const kind of ['carpet','feather','stem'] as const){
    const surface=leafSurface(kind).p,records=leaves[kind],count=records.matrices.length/16;
    const isCarpet=kind==='carpet',quota=isCarpet?245:kind==='feather'?126:55;
    let placed=0;
    for(let trial=0;trial<count&&placed<quota;trial++){
      const i=Math.floor(rand()*count);
      if(isCarpet&&(records.age?.[i]??0)<0)continue;
      mat.fromArray(records.matrices,i*16);
      if(!isCarpet&&mat.elements[13]<29)continue;
      const index=isCarpet?(3+9*Math.floor(rand()*6))*3:Math.min(surface.length-3,30);
      p.fromArray(surface,index).applyMatrix4(mat);
      p.y+=isCarpet?.055:.074;
      if(p.y>42.65)continue;
      sites.push(p.x,p.y,p.z);
      marks.push(rand(),rand(),placed%18===0?1:0);
      placed++;
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(sites,3));
  geometry.setAttribute('variation',new T.Float32BufferAttribute(marks,3));
  const viewport=new T.Vector4(),rows={value:1080};
  const material=new T.ShaderMaterial({
    uniforms:{clock,power:pearlingPower,rows},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 variation;
      uniform float clock,power,rows;
      varying float opacity,highlight;
      void main(){
        vec3 p=position;
        float phase=fract(clock*(.069+.042*variation.y)+variation.x);
        float travel=variation.z*smoothstep(.34,.43,phase);
        p.x+=sin(clock*.73+p.x*.18+p.z*.22)*smoothstep(20.,38.,p.y)*.033;
        p.y+=travel*(phase-.33)*18.;
        p.xz+=vec2(sin(phase*13.+variation.x),cos(phase*16.))*travel*.16;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float radius=(.046+.060*variation.y)*(.82+.25*sin(clock*1.3+variation.x*23.));
        gl_PointSize=clamp(radius*rows*projectionMatrix[1][1]/max(.1,-eye.z),1.0,16.);
        opacity=smoothstep(variation.x*.73,variation.x*.73+.20,power)*(1.-smoothstep(41.9,42.9,p.y))*
          mix(1.,1.-smoothstep(.79,1.,phase),variation.z)*smoothstep(.9,3.0,gl_PointSize);
        highlight=.69+.31*variation.y;
      }`,
    fragmentShader:`
      varying float opacity,highlight;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;float r=length(q);
        float edge=smoothstep(.55,.83,r)*(1.-smoothstep(.83,1.,r));
        float shine=exp(-length(q-vec2(-.31,-.30))*5.7);
        float dark=(1.-smoothstep(.14,.76,r))*.14;
        vec3 glass=mix(vec3(.13,.17,.14),vec3(.89,1.04,1.13),clamp(edge*.50+shine*1.46,0.,1.));
        gl_FragColor=vec4(glass,opacity*highlight*(edge*.89+shine+dark));
      }`
  });
  const points=new T.Points(geometry,material);
  points.renderOrder=4;
  points.onBeforeRender=renderer=>{rows.value=renderer.getCurrentViewport(viewport).w;};
  scene.add(points);
  return ()=>{points.visible=pearlingPower.value>.008&&waterSwitch.value>.5;};
}
