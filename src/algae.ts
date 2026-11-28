import * as T from 'three';
import {leafSurface} from './leaf-shape';
import {clock,night} from './waves';
import {floorY,geometry,mix,noise,random,TAU,vec} from './shared';
import type {ScapeView} from './scape-view';

export const algae={value:.35};
export const patinaNoise=`
uniform float algae;
float patinaHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float patinaNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(patinaHash(i),patinaHash(i+vec2(1,0)),f.x),mix(patinaHash(i+vec2(0,1)),patinaHash(i+vec2(1)),f.x),f.y);
}`;

export function glassPatina(group:T.Group){
  const material=new T.ShaderMaterial({uniforms:{algae,night},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 location;varying vec3 normalWorld;void main(){
      vec4 p=modelMatrix*vec4(position,1.);location=p.xyz;normalWorld=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;
    }`,fragmentShader:patinaNoise+`
      varying vec3 location,normalWorld;uniform float night;
      void main(){
        if(algae<.001)discard;
        float side=step(.5,abs(normalWorld.x)), front=(1.-side)*step(0.,location.z);
        vec2 p=vec2(mix(location.x,location.z,side),location.y);
        float edge=pow(clamp(abs(p.x)/mix(44.4,21.9,side),0.,1.),6.);
        float low=1.-smoothstep(5.,20.,p.y),corner=low*edge;
        vec2 cells=p*2.35+vec2(81.+location.z*.12,64.+location.x*.07);
        vec2 id=floor(cells),local=fract(cells)-vec2(.20+.6*patinaHash(id+20.),.20+.60*patinaHash(id+70.));
        float seed=patinaHash(id+239.),radius=mix(.055,.229,patinaHash(id+36.))*mix(.74,1.,sqrt(algae));
        float dilation=length(local),aa=clamp(fwidth(dilation)*.54,.012,.14);
        float chance=mix(.12+.39*low+.30*corner,.003+low*.072+corner*.16,front);
        float dotMask=(1.-smoothstep(radius-aa,radius+aa,dilation))*step(seed,chance*algae)*step(p.y,42.9);
        vec2 patchP=p*vec2(.21,.28)+vec2(4.,9.);
        float mottling=patinaNoise(patchP)*.64+.36*patinaNoise(patchP*3.1);
        float grazing=1.-abs(dot(normalize(cameraPosition-location),normalWorld));
        float film=smoothstep(.41,.84,mottling)*mix(.027+.37*low+.13*edge,.022*corner,front)*step(p.y,42.97);
        float ringY=43.33+(patinaNoise(vec2(p.x*1.1,3.))-.5)*.087;
        float crust=(1.-smoothstep(.026,.069,abs(p.y-ringY)))*(.46+.54*patinaNoise(vec2(p.x*19.,12.)));
        vec2 wipe=(p-vec2(-9.,24.))/vec2(25.,9.);
        float arcs=exp(-abs(length(wipe)-1.)*73.)*smoothstep(-.05,.4,wipe.y)*smoothstep(-.65,.15,wipe.x);
        float smudge=exp(-dot(wipe-vec2(.60,-.53),wipe-vec2(.60,-.53))*14.)*mottling;
        float soil=8.25-.159*location.z;
        float dirt=(algae*film+dotMask*(.19+.36*algae))*smoothstep(soil-.44,soil+.62,p.y);
        float limescale=algae*(crust*.72+front*pow(grazing,3.)*(arcs*.12+smudge*.19));
        float coverage=clamp(dirt+limescale,0.,.88);
        if(coverage<.002)discard;
        vec3 tint=mix(vec3(.070,.10,.028),vec3(.048,.098,.027),dotMask);
        tint=mix(tint,vec3(.56,.59,.52),limescale/max(.002,dirt+limescale));
        gl_FragColor=vec4(tint*(1.-.84*night),coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  for(const z of [-21.905,21.905]){
    const pane=new T.Mesh(new T.PlaneGeometry(88.8,40.6),material);pane.position.set(0,24.32,z);group.add(pane);
  }
  for(const x of [-44.425,44.425]){
    const pane=new T.Mesh(new T.PlaneGeometry(43.8,40.6),material);pane.rotation.y=Math.PI*.5;pane.position.set(x,24.32,0);group.add(pane);
  }
}

function algaeStrands(scene:T.Scene,scape:ScapeView){
  const r=random(5113),strands:T.BufferGeometry[]=[];
  const woodSites=[[-35.2,-5],[-37.0,2.0],[-29.6,-2.4],[-14.8,-1.8],[.8,.20],[29.7,-8.9],[34.0,.30],[9.7,-7.3],[23.6,-5.5],[-25.8,-1.4],[26.7,-7.1]];
  function strand(x:number,y:number,z:number,length:number,beard:boolean,azimuth:number){
    const spread=beard?length*.43:length*.71;
    const c=Math.cos(azimuth),s=Math.sin(azimuth);
    const curve=new T.CatmullRomCurve3([vec(x,y,z),vec(x+spread*.25*c,y+length*.27,z+spread*.25*s),
      vec(x+spread*.70*c,y+length*.67,z+spread*.58*s),vec(x+spread*c,y+length*.54,z+spread*s)]);
    const mesh=new T.TubeGeometry(curve,beard?5:11,beard?.025:.032,3,false);
    const age=new Float32Array(mesh.attributes.position.count);age.fill(beard?1:0);
    mesh.setAttribute('beard',new T.BufferAttribute(age,1));strands.push(mesh);
  }
  for(const [x,z] of woodSites){
    const hit=scape.surface(x,z,41);if(hit?.object.name!=='wood')continue;
    const y=hit.point.y+.016;
    for(let i=0;i<3;i++){
      const xx=x+(r()-.5)*.13,zz=z+(r()-.5)*.17,start=scape.surface(xx,zz,y+.51);
      if(start?.object.name==='wood')strand(xx,start.point.y+.017,zz,mix(1.35,4.3,r()),false,mix(-.9,1.2,r()));
    }
  }
  for(const [x,z] of [...woodSites.slice(0,8),[35,-18.5]]){
    const hit=scape.surface(x+.08,z+.14,41),tube=x===35;
    if(!tube&&hit?.object.name!=='wood')continue;
    const y=tube?25.3:hit!.point.y+.02;
    for(let j=0;j<9;j++)strand(x+(r()-.5)*.35,y,z+(r()-.5)*.26,mix(.46,.98,r()),true,r()*TAU);
  }
  const positions:number[]=[],traits:number[]=[],uv:number[]=[],indices:number[]=[];
  for(const mesh of strands){
    const start=positions.length/3;
    positions.push(...mesh.attributes.position.array);traits.push(...mesh.attributes.beard.array);uv.push(...mesh.attributes.uv.array);
    for(const index of mesh.index!.array)indices.push(index+start);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('beard',new T.Float32BufferAttribute(traits,1));geo.setIndex(indices);
  const material=new T.ShaderMaterial({uniforms:{algae,clock,night},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`uniform float clock;attribute float beard;varying vec2 strandUv;varying float dark;
      void main(){strandUv=uv;dark=beard;vec3 p=position;
      float t=uv.x*uv.x*(1.-.78*beard),ph=clock*.94+p.x*.31+p.z*.19;
      p.x+=t*.46*sin(ph);p.z+=t*.30*cos(ph*.83+p.y*.26);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float algae,night;varying vec2 strandUv;varying float dark;
      void main(){float cover=pow(algae,.70)*(1.-smoothstep(.78,1.,strandUv.x));
        vec3 val=mix(vec3(.15,.22,.049),vec3(.031,.040,.022),dark)*(1.-.84*night);
        gl_FragColor=vec4(val,cover*mix(.67,1.2,dark));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(geo,material);scene.add(mesh);return mesh;
}

export function ageingDetails(scene:T.Scene,scape:ScapeView){
  const strands=algaeStrands(scene,scape),r=random(6667),pose=new T.Object3D(),color=new T.Color();
  const geo=geometry(leafSurface('crypt'));
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,-pos.getZ(i)*.35);
  geo.computeVertexNormals();
  const deadMat=new T.MeshStandardMaterial({color:0x9c6d39,vertexColors:true,roughness:.96,depthWrite:false,transparent:true,side:T.DoubleSide});
  const dead=new T.InstancedMesh(geo,deadMat,6);
  for(const [i,[x,z,l]] of [[-36,16.7,2.4],[-18.4,16.3,3.1],[-6,13.8,2.5],[5.1,18.4,2.2],[20,13.5,3.5],[35.3,16.9,2.8]].entries()){
    pose.position.set(x,floorY(x,z)+.085,z);pose.scale.set(l*.28,l,l);pose.rotation.set(1.48,r()*TAU,0,'YXZ');pose.updateMatrix();
    dead.setMatrixAt(i,pose.matrix);dead.setColorAt(i,color.setHSL(.075+r()*.046,.38+r()*.20,.44+r()*.12));
  }
  dead.receiveShadow=true;scene.add(dead);
  const mulmMat=new T.MeshStandardMaterial({color:0xb29769,vertexColors:true,roughness:.98,transparent:true,depthWrite:false});
  const mulm=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mulmMat,610);
  let count=0;
  for(let i=0;i<950&&count<610;i++){
    const x=mix(-44.27,44.27,r()),z=i<175?mix(21.08,21.80,r()):mix(2,21.5,r());
    if(z<21&&noise(x*.16+27,z*.18)+noise(x*.38,z*.34)*.23>.55)continue;
    const size=mix(.028,.095,r());pose.position.set(x,floorY(x,z)+size*.28,z);pose.rotation.set(r()*3,r()*3,r()*3);
    pose.scale.set(size*mix(.8,1.5,r()),size*.52,size);pose.updateMatrix();
    mulm.setMatrixAt(count,pose.matrix);mulm.setColorAt(count++,color.setHSL(.085+r()*.045,.30+r()*.20,.28+r()*.20));
  }
  mulm.count=count;mulm.receiveShadow=true;scene.add(mulm);
  const bubblesMat=new T.MeshStandardMaterial({color:0xd1d9af,roughness:.23,metalness:.23,transparent:true,depthWrite:false});
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,7,5),bubblesMat,27);
  for(let i=0;i<bubbles.count;i++){
    const left=i<12,back=i>=19,x=(left?-1:1)*mix(39.5,44.05,r()),z=(back?-1:1)*mix(19.1,21.55,r());
    const size=mix(.036,.123,r());pose.position.set(x,42.94+size*.2,z);pose.rotation.set(0,0,0);
    pose.scale.set(size,size*.58,size);pose.updateMatrix();bubbles.setMatrixAt(i,pose.matrix);
  }
  scene.add(bubbles);
  return (amount:number)=>{
    strands.visible=dead.visible=mulm.visible=bubbles.visible=amount>0;
    deadMat.opacity=Math.min(1,amount*2.3);mulmMat.opacity=Math.min(.93,amount*1.6);
    bubblesMat.opacity=amount*.76;
  };
}
