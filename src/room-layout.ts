import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {random,vec} from './shared';
import {grainMaterial,roomUniforms} from './room-materials';
import {bay,bookcase,ground,lampPosition,pendantPosition,room,table} from './apartment-plan';

export const rounded=(w:number,h:number,d:number,r:number)=>new RoundedBoxGeometry(w,h,d,r<1.7?1:2,r);

function object(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function soft(parent:T.Object3D,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=1){
  return object(parent,rounded(w,h,d,r),material,x,y,z);
}

export function line(parent:T.Object3D,material:T.Material,points:T.Vector3[],radius:number,closed=false){
  return object(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),Math.max(8,points.length*4),radius,5,closed),material,0,0,0);
}

function turn(parent:T.Object3D,material:T.Material,x:number,y:number,z:number,profile:number[][],segments=32){
  return object(parent,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments),material,x,y,z);
}

export function consolidateRoom(group:T.Group){
  group.updateMatrixWorld(true);
  const buckets=new Map<T.Material,Map<number,T.BufferGeometry[]>>();
  const parts:T.Mesh[]=[],center=vec();
  group.traverse(node=>{
    if(!(node instanceof T.Mesh)||Array.isArray(node.material)||node.userData.moving)return;
    const geometry=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld);
    node.getWorldPosition(center);
    const cell=Math.floor((center.x-room.left)/165)*16+Math.floor((center.z-room.back)/188);
    const spatial=buckets.get(node.material)??new Map<number,T.BufferGeometry[]>();
    const batch=spatial.get(cell)??[];
    batch.push(geometry);
    spatial.set(cell,batch);buckets.set(node.material,spatial);
    parts.push(node);
  });
  for(const part of parts){part.removeFromParent();part.geometry.dispose();}
  for(const [material,spatial] of buckets)for(const batch of spatial.values()){
    const geometry=mergeGeometries(batch);
    if(geometry){geometry.computeBoundingSphere();group.add(new T.Mesh(geometry,material));}
    for(const part of batch)part.dispose();
  }
}

const rand=random(7120);
const standard=(color:T.ColorRepresentation,roughness=.8)=>new T.MeshStandardMaterial({color,roughness});
const cloth=(color:T.ColorRepresentation)=>new T.MeshPhysicalMaterial({color,roughness:.89,sheen:.65,sheenColor:new T.Color(color).lerp(new T.Color(0xcbbda4),.52),sheenRoughness:.76});

function cushion(w:number,h:number,d:number,fold:number){
  const geometry=new T.SphereGeometry(1,32,20),p=geometry.attributes.position;
  const puff=(n:number,exponent:number)=>Math.sign(n)*Math.abs(n)**exponent;
  for(let i=0;i<p.count;i++){
    const x=puff(p.getX(i),.38)*w*.5,y=puff(p.getY(i),.49)*h*.5,z=puff(p.getZ(i),.37)*d*.5;
    const wave=fold*(Math.sin(x*.12+z*.11)+.43*Math.sin(x*.28-z*.22));
    p.setXYZ(i,x,y+wave*(.32+.68*Math.abs(y)/(h*.5)),z+.31*wave);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function seam(parent:T.Object3D,material:T.Material,x:number,y:number,z:number,w:number,d:number){
  const points=[];
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,u=Math.cos(a),v=Math.sin(a);
    points.push(vec(x+Math.sign(u)*Math.abs(u)**.29*w*.5,y+Math.sin(u*4+v*3)*.24,z+Math.sign(v)*Math.abs(v)**.29*d*.5));
  }
  line(parent,material,points,.14,true);
}

function houseLeaf(parent:T.Object3D,mat:T.Material,start:T.Vector3,bearing:number,lean:number,length:number,width:number){
  const shape=new T.PlaneGeometry(1,1,4,9),p=shape.attributes.position,uv=shape.attributes.uv;
  for(let i=0;i<p.count;i++){
    const t=uv.getY(i),across=uv.getX(i)*2-1;
    const span=width*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.72)*(1.12-.34*t);
    p.setXYZ(i,across*span,length*t,length*(.24*t*t+.071*across*across*Math.sin(Math.PI*t)));
  }
  shape.computeVertexNormals();
  const leaf=object(parent,shape,mat,start.x,start.y,start.z);
  leaf.rotation.set(lean,bearing,.16*Math.sin(bearing*4),'YXZ');
}

export function pottedPlant(parent:T.Object3D,x:number,y:number,z:number,size:number,stone:T.Material,greens:T.Material[],trailing=false){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);
  turn(g,stone,0,0,0,[[.04,0],[.72*size,0],[.83*size,.09*size],[size,1.06*size],[1.05*size,1.16*size],[1.03*size,1.24*size],[.89*size,1.24*size],[.87*size,1.07*size]],24);
  const soil=standard(0x373228);
  object(g,new T.CircleGeometry(size*.88,24),soil,0,size*1.12,0).rotation.x=-Math.PI/2;
  for(let i=0;i<11;i++){
    const a=i*2.399+rand()*.5,h=size*(1.9+rand()*2.3);
    const trail=trailing&&i>5,l=size*(trail?2.6+rand()*2.0:.45+rand()*1.35);
    const foot=vec(0,size*1.11,0),tip=vec(Math.cos(a)*l,trail?size*(.25-rand()*2.2):h,Math.sin(a)*l);
    const bend=tip.clone().lerp(foot,.42);bend.y=trail?size*2.1:bend.y+.42*size;
    line(g,greens[0],[foot,bend,tip],Math.max(.07,size*.029));
    houseLeaf(g,greens[i%greens.length],tip,a,trailing?1.2+rand()*.63:.65+rand()*1.31,size*(.94+rand()*.66),size*(.32+rand()*.27));
  }
  if(trailing)for(let i=0;i<4;i++){
    const start=vec(-2+i*2,5,1),end=vec((i-1.5)*size*.96,-size*(5.1+i*1.3),size*(1.5+i*.47));
    const endward=new T.CatmullRomCurve3([start,vec(i-2,2,size*2.0),vec(end.x-3,end.y*.44,end.z+1.7),end]);
    const path=endward.getPoints(12);line(g,greens[0],path,.12);
    for(let j=3;j<path.length;j++)houseLeaf(g,greens[(i+j)%greens.length],path[j],j*2.54+i*.68,1.45+(j%3)*.39,size*(.77+rand()*.65),size*(.29+rand()*.27));
  }
}

function openBook(parent:T.Object3D,x:number,y:number,z:number,cover:T.Material){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=-.26;g.scale.setScalar(.60);parent.add(g);
  const paper=standard(0xd6c8a6),ink=standard(0x827867);
  soft(g,cover,0,.19,0,27,.38,20,.18);
  for(const s of [-1,1]){
    const leaf=new T.Group();leaf.position.set(s*6.45,.9,0);leaf.rotation.z=s*-.055;g.add(leaf);
    soft(leaf,paper,0,0,0,12.75,1.2,19,.42);
    for(let i=0;i<11;i++)soft(leaf,ink,0,.61,-7.2+i*1.33,5.0+rand()*4,.025,.065,.01);
  }
}

function roomClock(parent:T.Object3D,oak:T.Material,dark:T.Material){
  const g=new T.Group();g.position.set(room.right-2.5,147,67);g.rotation.y=-Math.PI/2;parent.add(g);
  const face=standard(0xd4cbb8);
  const disk=(r:number,y:number,material:T.Material)=>object(g,new T.CylinderGeometry(r,r,y,54),material,0,0,0);
  disk(17.5,2.5,oak).rotation.x=Math.PI/2;
  const dial=disk(15.9,.55,face);dial.rotation.x=Math.PI/2;dial.position.z=1.22;
  for(let i=0;i<60;i++){
    const angle=i*Math.PI/30,major=i%5===0;
    soft(g,dark,Math.sin(angle)*14.4,Math.cos(angle)*14.4,1.53,major?.34:.14,major?1.22:.51,.1,.046).rotation.z=-angle;
  }
  const hands=[{length:8.6,width:.66,material:dark},{length:12.2,width:.43,material:dark},{length:13.5,width:.21,material:standard(0x8d5845)}].map(({length,width,material},i)=>{
    const pivot=new T.Group();pivot.position.z=1.67+i*.13;g.add(pivot);
    const hand=soft(pivot,material,0,length*.40,0,width,length,.13,.06);
    hand.userData.moving=true;
    return pivot;
  });
  soft(g,dark,0,0,2.06,1.25,1.25,.36,.16);
  return (hour:number)=>{
    hands[0].rotation.z=-hour*Math.PI/6;
    hands[1].rotation.z=-hour*Math.PI*2;
    hands[2].rotation.z=-hour*Math.PI*120;
  };
}

function framedPrint(parent:T.Object3D,oak:T.Material){
  const g=new T.Group();g.position.set(room.right-2,94,118);g.rotation.y=-Math.PI/2;parent.add(g);
  const cream=standard(0xdfd3b8),image=standard(0xbeb495);
  soft(g,oak,0,0,0,35,43,2,1);
  soft(g,cream,0,0,1.05,31,39,.29,.14);
  soft(g,image,0,0,1.24,21,29,.08,.035);
  const stem=standard(0x4f5840),leaf=standard(0x728063);
  line(g,stem,[vec(-5,-11,1.4),vec(-2,-4,1.4),vec(-1,2,1.4),vec(4,11,1.4)],.15);
  for(let i=0;i<7;i++){
    const side=i%2===0?-1:1,y=-8+i*2.6;
    const l=object(g,new T.SphereGeometry(1,14,8),leaf,-3+i*.76+side*2.1,y,1.38);
    l.scale.set(1.1,3.55,.07);l.rotation.z=-side*.82;
  }
}

export function furnish(group:T.Group){
  const staticRoom=new T.Group();group.add(staticRoom);
  const oak=grainMaterial(0xa9825d,true,true),uprightOak=grainMaterial(0x9a6b46,false,true);
  const walnut=grainMaterial(0x574031,false,true),dark=standard(0x27282b,.54);
  const sofaFabric=cloth(0x5c5b48),seatFabric=cloth(0x666450),binding=cloth(0x524e3f);
  const cushionFabric=cloth(0x817661),accentCushion=cloth(0x48493e),throwFabric=cloth(0x966244);
  const rug=cloth(0x94816b),rugEdge=cloth(0x82705e);
  const offWhite=standard(0xbeb29b,.44),sageCeramic=standard(0x777a60,.45),tableStone=standard(0xb19778,.74);
  const steel=standard(0x62635e,.36);
  const greens=[standard(0x374c26,.36),standard(0x4a5c2e,.49),standard(0x66713c,.54)];
  for(const mat of greens)mat.side=T.DoubleSide;

  const contacts=new T.Group();group.add(contacts);
  const contactMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;void main(){vec2 d=max(abs(q)-vec2(.48,.49),0.);float s=exp(-dot(d,d)*23.);float f=1.-smoothstep(.76,1.,max(abs(q.x),abs(q.y)));gl_FragColor=vec4(.009,.006,.004,s*f*.43);}'
  });
  function contact(x:number,y:number,z:number,w:number,d:number){
    const m=object(contacts,new T.PlaneGeometry(w,d),contactMaterial,x,y,z);m.rotation.x=-Math.PI/2;
  }

  soft(staticRoom,rug,-9,ground+.31,199,273,.63,226,.30);
  for(const x of [-143,125])soft(staticRoom,rugEdge,x,ground+.65,199,1.2,.23,221,.11);
  for(const z of [88,310])soft(staticRoom,rugEdge,-9,ground+.65,z,268,.23,1.3,.11);

  const sofa=new T.Group();sofa.position.set(-131,0,204);sofa.rotation.y=-.21;staticRoom.add(sofa);
  contact(-126,ground+.74,204,159,115);
  for(const x of [-62,62])for(const z of [-39,39]){
    const m=object(sofa,new T.CylinderGeometry(2.9,2.15,9,14),walnut,x,ground+4.5,z);
    m.rotation.z=(x>0?-1:1)*.09;
  }
  soft(sofa,sofaFabric,0,-51,0,147,23,95,6.8);
  object(sofa,cushion(143,53,23,.77),sofaFabric,0,-20.5,38).rotation.x=-.13;
  for(const x of [-63,63]){
    const arm=object(sofa,cushion(23,41,88,.68),sofaFabric,x,-31,0);
    arm.rotation.z=x>0?-.034:.034;
    seam(sofa,binding,x,-15.4,0,18.8,81);
  }
  for(const x of [-28.8,28.8]){
    object(sofa,cushion(57,12,57,.66),seatFabric,x,-37.5,-7);
    seam(sofa,binding,x,-38.7,-7,55,54);
    object(sofa,cushion(60,42,17,.87),seatFabric,x,-16.8,25).rotation.x=-.18;
  }
  for(const [x,angle,mat] of [[-38,-.21,accentCushion],[29,.22,cushionFabric]] as const){
    const pad=new T.Group();pad.position.set(x,-15,19);pad.rotation.set(-.23,.19,angle);sofa.add(pad);
    object(pad,cushion(40,38,16,1.0),mat,0,0,0);
    const hem=new T.Group();hem.rotation.x=Math.PI/2;pad.add(hem);seam(hem,binding,0,0,0,39,37);
  }

  const cover=new T.PlaneGeometry(1,1,49,36),coverPoints=cover.attributes.position,coverUV=cover.attributes.uv;
  const crossArm=new T.CatmullRomCurve3([
    vec(22,-30.2,0),vec(40,-26,0),vec(48,-17,0),vec(53,-8.2,0),vec(60,-6.7,0),
    vec(68,-6.9,0),vec(74,-10,0),vec(77.7,-17.7,0),vec(78.2,-35,0),vec(77.3,-53,0)
  ]);
  const foldAt=(u:number,v:number,out:T.Vector3)=>{
    crossArm.getPoint(v,out);
    const ridges=Math.sin(u*26+v*2.4)*.77+Math.sin(u*72-v*3.14)*.25;
    out.x+=ridges*(.42+.17*v);
    out.y+=ridges*(1.02-.30*v);
    out.z=-43+u*50+2.1*Math.sin(v*3.1+u*5)+.69*Math.sin(u*24);
    return out;
  };
  const foldPoint=vec();
  for(let i=0;i<coverPoints.count;i++){
    const p=foldAt(coverUV.getX(i),coverUV.getY(i),foldPoint);
    coverPoints.setXYZ(i,p.x,p.y,p.z);
  }
  cover.computeVertexNormals();throwFabric.side=T.DoubleSide;
  object(sofa,cover,throwFabric,0,0,0);
  for(let i=0;i<31;i++){
    const a=foldAt(i/30,1,vec()),b=a.clone().add(vec(.46,-1.6,.47*Math.sin(i*3.1)));
    const c=b.clone().add(vec(-.1,-.6-rand()*1.35,.24));
    line(sofa,throwFabric,[a,b,c],.105);
  }

  contact(table.x,ground+.74,table.z,45,45);
  const tableHeight=table.top-ground;
  turn(staticRoom,tableStone,table.x,ground,table.z,[
    [.04,.04],[table.radius-2,.04],[table.radius-.62,.43],[table.radius,1.7],
    [table.radius,tableHeight-1.6],[table.radius-.35,tableHeight-.4],[table.radius-1.2,tableHeight],[.04,tableHeight]
  ],60);
  const waxedCup=standard(0xc7ae91,.36),cupX=table.x-1.6,cupZ=table.z+1.7;
  contact(cupX,table.top+.025,cupZ,15,14);
  turn(staticRoom,waxedCup,cupX,table.top,cupZ,[
    [.05,0],[3.65,0],[4.22,.45],[4.7,8.24],[4.58,8.62],[4.12,8.62],[3.98,8.24],[3.52,.68],[.05,.68]
  ],34);
  object(staticRoom,new T.CircleGeometry(3.83,28),standard(0x37251d,.33),cupX,table.top+7.1,cupZ).rotation.x=-Math.PI/2;
  object(staticRoom,new T.TorusGeometry(2.4,.46,8,18),waxedCup,cupX+5.3,table.top+4.6,cupZ+.33).rotation.y=-.13;
  const saucer=turn(staticRoom,standard(0x96745c,.65),cupX,table.top+.03,cupZ,[
    [3.93,.04],[5.08,.04],[5.3,.17],[5.15,.34],[3.95,.29]
  ],28);
  saucer.name='Mug coaster';
  openBook(staticRoom,table.x+5.1,table.top+.035,table.z-8.8,walnut);
  const steamPoints=new Float32Array(27*3);
  for(let i=0;i<steamPoints.length;i++)steamPoints[i]=rand();
  const steamGeometry=new T.BufferGeometry();
  steamGeometry.setAttribute('position',new T.BufferAttribute(steamPoints,3));
  const steamMaterial=new T.ShaderMaterial({
    uniforms:{roomSeconds:roomUniforms.roomSeconds},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float roomSeconds;
      varying float haze;
      void main(){
        float age=fract(position.x+roomSeconds*(.16+.06*position.y));
        vec3 p=vec3(sin(age*7.+position.y*4.+roomSeconds*.3)*(age*2.2+.34),age*15.,
          cos(age*5.+position.z*4.)*(age*1.3+.38));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((590.+age*2730.)/max(29.,-v.z),2.,20.);
        haze=smoothstep(.01,.23,age)*(1.-smoothstep(.47,1.,age));
      }`,
    fragmentShader:`varying float haze;void main(){vec2 p=gl_PointCoord*2.-1.;float a=exp(-dot(p,p)*5.)*haze*.084;gl_FragColor=vec4(.42,.37,.31,a);}`
  });
  const steam=new T.Points(steamGeometry,steamMaterial);
  steam.position.set(cupX,table.top+8,cupZ);steam.frustumCulled=false;steam.renderOrder=7;group.add(steam);

  const shelf=new T.Group();shelf.position.set(bookcase.center,ground,room.back+20.5);staticRoom.add(shelf);
  const shelfWidth=bookcase.width,levels=[51,88,126,166,208,252];
  soft(shelf,walnut,0,133,-19.1,shelfWidth,266.5,2.2,.62);
  for(const x of [-73.9,73.9])soft(shelf,uprightOak,x,136,0,4.8,271,41,1.2);
  soft(shelf,oak,0,5,1,shelfWidth,9,37,1.43);
  const panelWidth=49.2;
  for(const x of [-49.5,0,49.5]){
    soft(shelf,uprightOak,x,30,18.45,panelWidth,42,3.7,.62);
    soft(shelf,dark,x,50.6,19.62,8.5,.43,1.3,.20);
  }
  for(const y of [...levels,269.4]){
    soft(shelf,oak,0,y,.6,shelfWidth,3.8,41.9,1.32);
    soft(shelf,uprightOak,0,y-.9,21.8,shelfWidth-.7,1.44,.8,.38);
  }
  contact(bookcase.center,ground+.035,room.back+21,160,57);

  const spines=[0x554338,0x93816a,0x6f6b51,0x9c8670,0x403b31,0x494b49,0x7e6b53,0x5b5e4e,0x82735a].map(c=>standard(c,.89));
  const paper=standard(0xc5ad91,.94),gilt=standard(0x9e8a61,.72);
  function volumes(y:number,from:number,to:number,count:number){
    let x=from;
    for(let i=0;i<count&&x<to-2;i++){
      const width=Math.min(to-x,2.35+rand()*4.2),height=17+rand()*11,depth=12+rand()*4.4,z=3+rand()*6;
      const m=spines[Math.floor(rand()*spines.length)],book=new T.Group();book.position.set(x+width*.5,y+2,0);shelf.add(book);
      book.rotation.z=i%8===6?-.12:(rand()-.5)*.04;
      soft(book,m,0,height*.5,z,width,height,depth,.40);
      soft(book,paper,0,height-.14,z-.35,width*.73,.30,depth-.91,.13);
      if(i%3!==1)for(let band=0;band<2;band++)soft(book,gilt,0,height*(.17+.065*band),z+depth*.5+.04,width*.65,.18,.09,.034);
      x+=width+.37+(i%6===4?1.42:0);
    }
  }
  volumes(51,-59,-21,10);volumes(88,11,62,12);volumes(126,-28,27,10);volumes(166,15,57,9);volumes(208,35,69,7);volumes(252,-11,34,8);
  for(const [x,y,z] of [[-5,51,7],[41,51,3],[-45,126,0],[27,166,4],[-38,208,1]]){
    for(let i=0;i<3;i++){
      const m=soft(shelf,spines[(Math.floor(Math.abs(x))+i)%spines.length],x,y+3.24+i*2.65,z,22-i*1.75,2.42,16-i*.9,.43);
      m.rotation.y=(i-1)*.08;
      soft(shelf,paper,x,y+3.24+i*2.65,z+7.8-i*.46,20.7-i*1.8,1.45,.26,.09);
    }
  }
  pottedPlant(shelf,-29,209.9,7,8.2,sageCeramic,greens,true);
  pottedPlant(shelf,50,128.0,4,5.7,offWhite,greens);
  const vaseX=-12,vaseY=89.9,vaseZ=7;
  turn(shelf,standard(0x77614a,.47),vaseX,vaseY,vaseZ,[
    [.05,0],[10,0],[12.9,2.9],[14.5,8.3],[13,15.4],[8.2,19.3],[5.12,21.3],[5.25,22.2],[4.4,22.2],[4.15,20],[6,18]
  ],38);
  const twigs=standard(0x867458,.75);
  for(let i=0;i<14;i++){
    const e=vec(vaseX-17+rand()*35,vaseY+26+rand()*11,vaseZ+rand()*7-3);
    const start=vec(vaseX+(rand()-.5)*4,vaseY+19,vaseZ);
    const middle=start.clone().lerp(e,.51);middle.z+=.9;
    line(shelf,twigs,[start,middle,e],.10+rand()*.12);
    for(let j=0;j<2;j++){
      const tip=e.clone().add(vec((rand()-.5)*3,.8+rand()*3,(rand()-.5)*3));
      line(shelf,twigs,[middle.clone().lerp(e,.59+j*.16),tip],.07);
      object(shelf,new T.IcosahedronGeometry(.37,0),twigs,tip.x,tip.y,tip.z);
    }
  }
  soft(shelf,dark,51,62,6,17,17,15,2.1);
  soft(shelf,cloth(0x4b4942),51,62,13.4,14,13.5,1,.48);
  const updateClock=roomClock(staticRoom,oak,dark);framedPrint(staticRoom,oak);

  const shade=cloth(0xc8a479);
  const shadeBottom=-18,shadeHeight=84;
  const lampRadius=(t:number)=>2.4+18.9*Math.pow(Math.max(0,Math.sin(t*Math.PI)),.53)*(1-.054*(t-.5));
  const shadeShape=Array.from({length:45},(_,i)=>{
    const t=i/44;return [lampRadius(t),shadeHeight*t];
  });
  turn(staticRoom,shade,lampPosition.x,shadeBottom,lampPosition.z,shadeShape,64);
  const cane=standard(0x886548,.76);
  for(let i=1;i<22;i++){
    const t=i/22,m=object(staticRoom,new T.TorusGeometry(lampRadius(t)+.05,.114,5,52),cane,
      lampPosition.x,shadeBottom+shadeHeight*t,lampPosition.z);
    m.rotation.x=Math.PI/2;
  }
  for(let i=0;i<3;i++){
    const a=i*2.094+.62,dx=Math.sin(a),dz=Math.cos(a);
    line(staticRoom,dark,[
      vec(lampPosition.x+dx*17.8,ground+.33,lampPosition.z+dz*17.8),
      vec(lampPosition.x+dx*9,-43,lampPosition.z+dz*9),
      vec(lampPosition.x+dx*3.1,-11,lampPosition.z+dz*3.1)
    ],.51);
    contact(lampPosition.x+dx*17.8,ground+.027,lampPosition.z+dz*17.8,8,7);
  }
  const pendantShade=cloth(0xc5b098);
  turn(staticRoom,pendantShade,pendantPosition.x,pendantPosition.y,pendantPosition.z,
    [[20,0],[20.9,.7],[18.7,4.4],[13.1,15.3],[7.6,19],[4.1,19.2],[3.7,18.6],[7.2,18.1],[12.8,14.4],[18.2,4.1],[20,0]],40);
  line(staticRoom,dark,[vec(pendantPosition.x,188,pendantPosition.z),vec(pendantPosition.x,205,pendantPosition.z),vec(pendantPosition.x,room.ceiling,pendantPosition.z)],.34);

  const {left,right,back,returnEnd,sill,head,rail,transom,backPost,returnPost}=bay;
  const frame=standard(0x26292c,.42),gasket=standard(0x1e2021,.89),wallBase=standard(0x8e7d69);
  for(const x of [left,backPost,right]){
    soft(staticRoom,frame,x,(head+sill)*.5,back-.03,x===left?5.5:3.7,head-sill,6.4,.44);
    soft(staticRoom,gasket,x+(x===right?-1.91:1.91),(head+sill)*.5,back+3.36,.54,head-sill,.62,.25);
  }
  for(const z of [returnPost,returnEnd])soft(staticRoom,frame,left-.03,(head+sill)*.5,z,6.4,head-sill,3.7,.43);
  for(const y of [sill,rail,transom,head]){
    const height=y===head||y===sill?4.3:4.0;
    soft(staticRoom,frame,(left+right)*.5,y,back,right-left,height,6.3,.42);
    soft(staticRoom,frame,left,y,(back+returnEnd)*.5,6.3,height,returnEnd-back,.42);
    if(y> sill){
      soft(staticRoom,gasket,(left+right)*.5,y-1.88,back+3.27,right-left,.56,.61,.22);
      soft(staticRoom,gasket,left+3.27,y-1.88,(back+returnEnd)*.5,.61,.56,returnEnd-back,.22);
    }
  }
  soft(staticRoom,tableStone,(left+right)*.5,sill-2.7,back+4,right-left+8,3.6,14.4,.82);
  soft(staticRoom,tableStone,left+4,sill-2.7,(back+returnEnd)*.5,14.4,3.6,returnEnd-back+8,.82);

  const curtain=cloth(0xc4ad92);curtain.side=T.DoubleSide;
  const linen=new T.PlaneGeometry(1,1,72,38),curtainP=linen.attributes.position,curtainUV=linen.attributes.uv;
  for(let i=0;i<curtainP.count;i++){
    const u=curtainUV.getX(i),v=curtainUV.getY(i);
    const fold=Math.sin(u*11.1*Math.PI+v*.39)*3.8+Math.sin(u*23.7*Math.PI-v*.61)*.72;
    const z=-32+fold*(1.05-.21*v)+1.6*Math.sin(v*5.2+u*2)+u*4.2;
    const x=left-4+u*(46+2.6*Math.sin(v*4.45))+1.45*Math.sin(v*2.5+u*3.0);
    const y=ground+1.35+v*(head+17-ground)+Math.sin(u*41.29)*.79*(1-v);
    curtainP.setXYZ(i,x,y,z);
  }
  linen.computeVertexNormals();object(staticRoom,linen,curtain,0,0,0);
  soft(staticRoom,dark,left+20,head+17,-31,52,2.2,2.8,.83);

  function foregroundPlant(){
    const x=-151,z=121,size=15.0;
    turn(staticRoom,walnut,x,ground,z,[
      [.05,0],[10.9,0],[12.7,1.2],[size,17.5],[15.3,18.8],[14.2,18.9],[13.8,17.3]
    ],30);
    object(staticRoom,new T.CircleGeometry(13.1,24),walnut,x,ground+16.9,z).rotation.x=-Math.PI/2;
    for(let stem=0;stem<4;stem++){
      const end=vec(x-7+stem*3.3,ground+118+stem*7,z+8-rand()*14);
      const start=vec(x+rand()*6-3,ground+16,z+rand()*6-3);
      const path=new T.CatmullRomCurve3([start,vec(x-2,ground+54,z+7),end]);
      line(staticRoom,greens[0],path.getPoints(8),.35);
      for(let i=2;i<9;i++){
        const p=path.getPoint(.16+i*.092);
        houseLeaf(staticRoom,greens[(i+stem)%3],p,i*2.36+stem*.93,1.2+(i%3)*.24,11+rand()*8,3.1+rand()*2.1);
      }
    }
  }
  foregroundPlant();

  soft(staticRoom,wallBase,(right+room.right)*.5,ground+2.9,room.back+.84,room.right-right,5.8,1.55,.74);
  soft(staticRoom,wallBase,(room.left+room.right)*.5,ground+2.9,room.front-.8,room.right-room.left,5.8,1.55,.74);
  soft(staticRoom,wallBase,room.left+.84,ground+2.9,(returnEnd+room.front)*.5,1.55,5.8,room.front-returnEnd,.74);
  soft(staticRoom,wallBase,room.right-.84,ground+2.9,(room.back+room.front)*.5,1.55,5.8,room.front-room.back,.74);
  soft(staticRoom,uprightOak,168,36,room.front-2.25,83,213,4.1,1.31);
  soft(staticRoom,walnut,168,36,room.front-4.43,74,202,1.35,.66);
  soft(staticRoom,steel,138,27,room.front-5.61,7.4,1.25,2.35,.59);

  const tankTools=new T.Group();group.add(tankTools);
  const tin=standard(0x8c755a,.43),tinBand=standard(0xb7a282);
  turn(tankTools,tin,41,-.12,-25.1,[[.07,0],[2.44,0],[2.65,.26],[2.65,5.35],[2.70,5.45],[2.70,5.8],[2.46,5.95],[.07,5.95]],28);
  turn(tankTools,tinBand,41,1.6,-25.1,[[2.65,0],[2.67,.1],[2.67,2.1],[2.65,2.15]],24);
  for(const x of [-44.8,-44.35])line(tankTools,steel,[vec(x,.05,-19),vec(x+.13,.23,-10),vec(x+.17,.11,-1.8),vec(-44.56,.044,3.5)],.075);
  line(tankTools,dark,[vec(-44.87,.13,21),vec(-44.86,.17,12),vec(-45.7,.3,5.9)],.10);
  const net=object(tankTools,new T.TorusGeometry(1.19,.10,7,22),steel,-45.7,.28,4.7);net.rotation.x=-Math.PI/2;net.scale.x=.66;
  for(let i=0;i<5;i++)line(tankTools,dark,[vec(-46.45,.27,4.36+i*.17),vec(-45.7,.04,4.36+i*.17),vec(-44.95,.27,4.36+i*.17)],.022);
  return {staticRoom,contacts,tankTools,shade,curtain,tableStone,rug,updateClock};
}
