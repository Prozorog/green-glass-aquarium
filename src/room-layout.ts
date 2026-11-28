import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {random,vec} from './shared';
import {grainMaterial} from './room-materials';

export const ground=-70.5;
export const roomBounds=new T.Box3(vec(-330,ground,-182.5),vec(330,229.7,570));
export const windowFrame={x:-329.9,bottom:-10.5,top:159.5,near:233,far:-7};
export const lampPosition=vec(212,64,24);
export const pendantPosition=vec(-33,169,343);
export const sofaEye=vec(63,43,366);

// Low furniture is excluded from the tank orbit's swept eye ray.
export const roomFurniture=[
  new T.Box3(vec(-104,ground,339),vec(114,19,434)),
  new T.Box3(vec(-177,ground,299),vec(-115,-17,356)),
  new T.Box3(vec(296,ground,-117),vec(328,110,47)),
  new T.Box3(vec(190,ground,5),vec(234,85,43))
];

export const rounded=(w:number,h:number,d:number,r:number)=>new RoundedBoxGeometry(w,h,d,2,r);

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
  const buckets=new Map<T.Material,T.BufferGeometry[]>();
  const parts:T.Mesh[]=[];
  group.traverse(node=>{
    if(!(node instanceof T.Mesh)||Array.isArray(node.material)||node.userData.moving)return;
    const geometry=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld);
    const batch=buckets.get(node.material)??[];
    batch.push(geometry);
    buckets.set(node.material,batch);
    parts.push(node);
  });
  for(const part of parts){part.removeFromParent();part.geometry.dispose();}
  for(const [material,batch] of buckets){
    const geometry=mergeGeometries(batch);
    if(geometry){geometry.computeBoundingSphere();group.add(new T.Mesh(geometry,material));}
    for(const part of batch)part.dispose();
  }
}

const rand=random(7120);
const standard=(color:T.ColorRepresentation,roughness=.8)=>new T.MeshStandardMaterial({color,roughness});
const cloth=(color:T.ColorRepresentation)=>new T.MeshPhysicalMaterial({color,roughness:.89,sheen:.65,sheenColor:new T.Color(color).lerp(new T.Color(0xcbbda4),.52),sheenRoughness:.76});

function cushion(w:number,h:number,d:number,r:number,fold:number){
  const geometry=rounded(w,h,d,r),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const wave=fold*(Math.sin(x*.11+z*.12)+.5*Math.sin(x*.26-z*.19));
    p.setXYZ(i,x,y+wave*(.35+.65*Math.abs(y)/(h*.5)),z+.36*wave);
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
    const leaf=object(g,new T.SphereGeometry(1,12,7),greens[i%greens.length],tip.x,tip.y,tip.z);
    leaf.scale.set(size*(.32+rand()*.22),size*.055,size*(.67+rand()*.48));
    leaf.rotation.set(.25+rand()*.85,a+Math.PI/2,.11);
  }
}

function openBook(parent:T.Object3D,x:number,y:number,z:number,cover:T.Material){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=.18;parent.add(g);
  const paper=standard(0xd6c8a6),ink=standard(0x827867);
  soft(g,cover,0,.19,0,27,.38,20,.18);
  for(const s of [-1,1]){
    const leaf=new T.Group();leaf.position.set(s*6.45,.9,0);leaf.rotation.z=s*-.055;g.add(leaf);
    soft(leaf,paper,0,0,0,12.75,1.2,19,.42);
    for(let i=0;i<11;i++)soft(leaf,ink,0,.61,-7.2+i*1.33,5.0+rand()*4,.025,.065,.01);
  }
}

function roomClock(parent:T.Object3D,oak:T.Material,dark:T.Material){
  const g=new T.Group();g.position.set(326,152,-69);g.rotation.y=-Math.PI/2;parent.add(g);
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
  const g=new T.Group();g.position.set(327,92,87);g.rotation.y=-Math.PI/2;parent.add(g);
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
  const oak=grainMaterial(0xa58a67,true,true),walnut=grainMaterial(0x5e4a38,false,true),dark=standard(0x303333);
  const fabric=cloth(0x74775b),piping=cloth(0x62654d),seat=cloth(0x81846a);
  const pillow=cloth(0xc1b395),slate=cloth(0x555e50),throwMat=cloth(0xa99878),rugMat=cloth(0xaea088);
  const offWhite=standard(0xb9ad94,.4),sageCeramic=standard(0x72816c,.37),shade=cloth(0xd0c0a0),steel=standard(0x62635e,.35);
  const greens=[standard(0x40523a),standard(0x52684a),standard(0x667751)];
  for(const mat of greens)mat.side=T.DoubleSide;
  const contacts=new T.Group();group.add(contacts);
  const contactMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;void main(){vec2 d=max(abs(q)-vec2(.51,.55),0.);float a=exp(-dot(d,d)*21.)*(1.-smoothstep(.82,1.,max(abs(q.x),abs(q.y))));gl_FragColor=vec4(.020,.016,.011,a*.33);}'
  });
  function contact(parent:T.Object3D,x:number,y:number,z:number,w:number,d:number){
    const m=object(parent,new T.PlaneGeometry(w,d),contactMaterial,x,y,z);m.rotation.x=-Math.PI/2;
  }

  soft(staticRoom,rugMat,0,ground+.30,223,244,.60,266,.29);
  const rugBinding=cloth(0x9d9077);
  for(const x of [-120,120])soft(staticRoom,rugBinding,x,ground+.62,223,1.1,.24,260,.11);
  for(const z of [93,353])soft(staticRoom,rugBinding,0,ground+.62,z,240,.24,1.1,.11);
  const tassels=new T.InstancedMesh(new T.CapsuleGeometry(.13,3.7,2,5),rugBinding,122);
  const transform=new T.Object3D();
  for(let i=0;i<122;i++){
    transform.position.set((i%61-30)*3.90,ground+.30,i<61?88:358);
    transform.rotation.set(Math.PI/2,0,.05+rand()*.18);transform.updateMatrix();tassels.setMatrixAt(i,transform.matrix);
  }
  tassels.userData.moving=true;staticRoom.add(tassels);
  contact(contacts,6,ground+.82,385,236,117);
  for(const x of [-89,99])for(const z of [349,424]){
    const leg=object(staticRoom,new T.CylinderGeometry(2.5,2.0,11,12),walnut,x,ground+5.5,z);
    leg.rotation.z=(x>0?-1:1)*.10;
  }
  soft(staticRoom,fabric,5,-51,387,215,20,90,6);
  object(staticRoom,cushion(210,58,23,8,.82),fabric,5,-14,423).rotation.x=-.12;
  for(const x of [-93,103]){
    object(staticRoom,cushion(21,38,87,8,.45),fabric,x,-33,384);
    seam(staticRoom,piping,x,-16.3,384,19,79);
  }
  for(const x of [-41,51]){
    object(staticRoom,cushion(89,14,63,6,.70),seat,x,-35,377);
    seam(staticRoom,piping,x,-29,376.8,86,59);
    const back=object(staticRoom,cushion(89,39,15,6,1.0),seat,x,-9,410);
    back.rotation.x=-.16;
  }
  for(const [x,a,material] of [[-70,-.21,pillow],[76,.24,slate]] as const){
    const pillowGroup=new T.Group();pillowGroup.position.set(x,-14,395);pillowGroup.rotation.set(-.27,.08,a);staticRoom.add(pillowGroup);
    object(pillowGroup,cushion(30,30,11,5,.86),material,0,0,0);
    const edge=new T.Group();edge.rotation.x=Math.PI/2;pillowGroup.add(edge);seam(edge,material,0,0,0,29,29);
  }
  for(let i=0;i<3;i++)object(staticRoom,cushion(32,2.6,33,1.2,.35),throwMat,48,-27+i*2.1,363).rotation.y=.10;
  for(let i=0;i<13;i++)line(staticRoom,throwMat,[vec(34+i*2.1,-22,347),vec(34+i*2.1,-23.2,344),vec(34+i*2.1,-26.3,343)],.13);
  const tableX=-145,tableZ=326;
  contact(contacts,tableX,ground+.08,tableZ,78,71);
  soft(staticRoom,oak,tableX,-22,tableZ,57,5,51,2.1);
  for(const x of [-166,-124])for(const z of [308,344])soft(staticRoom,oak,x,-47,z,4.8,46,4.8,1.6).rotation.z=(x<tableX?-1:1)*.055;
  contact(contacts,tableX+16,-19.48,320,15,15);
  turn(staticRoom,offWhite,tableX+16,-19.5,320,[[.1,0],[3.8,0],[4.1,.45],[4.4,7.9],[4.2,8.2],[3.8,8.2],[3.6,.62],[.1,.62]],28);
  object(staticRoom,new T.CircleGeometry(3.65,24),standard(0x4e3225),tableX+16,-13.7,320).rotation.x=-Math.PI/2;
  object(staticRoom,new T.TorusGeometry(2.5,.52,9,20),offWhite,tableX+20.4,-15,320);
  contact(contacts,tableX-6,-19.48,332,31,23);
  openBook(staticRoom,tableX-7,-19.5,331,slate);

  const shelf=new T.Group();shelf.position.set(313,ground,-36);shelf.rotation.y=-Math.PI/2;staticRoom.add(shelf);
  for(const x of [-77,77])soft(shelf,oak,x,86,0,4.3,171,30,1.5);
  soft(shelf,walnut,0,85,-13.65,153,165,1.8,.65);
  const spines=[0x765447,0xb7a58b,0x5c665c,0x989287,0x76685a,0x454a4d,0x957b55,0x706e54,0x5b676e].map(c=>standard(c,.88));
  const bookPaper=standard(0xc5b696);
  for(let level=0;level<5;level++){
    const y=8+level*39;
    soft(shelf,oak,0,y,0,154,3.9,30,1.45);
    let x=level%2===0?-70:-45;
    for(let i=0;i<15&&x<(level===3?21:40);i++){
      const width=2+rand()*5,height=16+rand()*15,z=2+rand()*3;
      const m=spines[Math.floor(rand()*spines.length)],book=new T.Group();book.position.set(x+width*.5,y+2,0);shelf.add(book);
      if(i%7===6)book.rotation.z=-.13;
      soft(book,m,0,height*.5,z,width,height,18,.46);
      soft(book,bookPaper,0,height-.16,z-.38,width*.69,.3,15.4,.12);
      if(i%3!==1)for(let band=0;band<2;band++)soft(book,bookPaper,0,height*(.18+.057*band),z+9.01,width*.67,.27,.055,.022);
      x+=width+.36+(i%5===4?3.5:0);
    }
    if(level===0||level===2||level===4)for(let i=0;i<3;i++){
      const book=soft(shelf,spines[(level+i)%spines.length],57,y+3.15+i*2.4,3,20-i*1.7,2.35,15,.48);
      book.rotation.y=(i-1)*.08;
      soft(shelf,bookPaper,57,y+3.15+i*2.4,10.4,18-i*1.7,1.45,.26,.11);
    }
  }
  contact(contacts,313,ground+.05,-36,50,174);
  pottedPlant(shelf,55,127,4,5.5,sageCeramic,greens,true);
  pottedPlant(shelf,-64,166,0,5.7,offWhite,greens);
  turn(shelf,offWhite,-57,49,3,[[.1,0],[4.4,0],[5.8,2.5],[6.5,6.2],[5.9,11],[3.8,15.6],[3.2,19.1],[3.8,20],[3.8,20.6],[2.9,20.6],[2.9,17],[3.4,13]],32);
  soft(shelf,dark,-62,95,2,17,14,14,2.6);
  const speaker=cloth(0x52534e);soft(shelf,speaker,-62,95,9.1,14,11.5,1,.49);
  const updateClock=roomClock(staticRoom,oak,dark);framedPrint(staticRoom,oak);

  contact(contacts,lampPosition.x,ground+.06,lampPosition.z,53,49);
  turn(staticRoom,dark,lampPosition.x,ground,lampPosition.z,[[.05,0],[17,0],[18,1.7],[16.8,3.5],[1.6,3.7],[1.25,124],[.05,124]],28);
  const lampShade=turn(staticRoom,shade,lampPosition.x,47,lampPosition.z,[[16.5,0],[17,.6],[12.8,31],[12.5,31.5],[11.9,31.5],[12.2,30],[16.3,.6],[16.5,0]],40);
  const litShade=lampShade.material as T.MeshPhysicalMaterial;
  litShade.emissive.set(0xf5b76b);litShade.emissiveIntensity=0;
  const bulb=new T.MeshBasicMaterial({color:0xc0a78b});
  object(group,new T.SphereGeometry(3.9,24,14),bulb,lampPosition.x,63,lampPosition.z);
  const pendantShade=shade.clone();
  turn(staticRoom,pendantShade,pendantPosition.x,pendantPosition.y,pendantPosition.z,[[20,0],[20.9,.7],[18.7,4.4],[13.1,15.3],[7.6,19],[4.1,19.2],[3.7,18.6],[7.2,18.1],[12.8,14.4],[18.2,4.1],[20,0]],40);
  line(staticRoom,dark,[vec(pendantPosition.x,188,pendantPosition.z),vec(pendantPosition.x,208,pendantPosition.z),vec(pendantPosition.x,230,pendantPosition.z)],.38);

  const {x,bottom,top,near,far}=windowFrame;
  const frame=standard(0x363c3c,.33);
  for(const z of [near,far,(near+far)*.5])soft(staticRoom,frame,x+.82,(top+bottom)*.5,z,5.4,top-bottom,2.6,.40);
  for(const y of [bottom,top,bottom+(top-bottom)*.46])soft(staticRoom,frame,x+.82,y,(far+near)*.5,5.4,2.6,near-far,.40);
  soft(staticRoom,oak,x+9,bottom-2.4,(far+near)*.5,24,4.6,near-far+9,1.7);
  pottedPlant(staticRoom,x+12,bottom,near-26,5.8,offWhite,greens);
  line(staticRoom,dark,[vec(x+14,top+14,far-9),vec(x+14,top+14,near*.47),vec(x+14,top+14,near+9)],.64);
  const curtain=cloth(0xdacfbb);curtain.side=T.DoubleSide;
  const clothMesh=new T.PlaneGeometry(1,1,60,32),p=clothMesh.attributes.position,uv=clothMesh.attributes.uv;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i),gather=.58+.42*v+.055*Math.sin(v*8);
    const z=far-6+u*100*gather+v*8;
    const fold=Math.sin(u*13*Math.PI+.62*v)*2.45+Math.sin(u*25*Math.PI-v)*.55;
    p.setXYZ(i,x+15+fold*(.84+.16*v),bottom-22+v*(top-bottom+35)+Math.sin(u*34)*.8*(1-v),z);
  }
  clothMesh.computeVertexNormals();object(staticRoom,clothMesh,curtain,0,0,0);
  for(let i=0;i<12;i++)object(staticRoom,new T.TorusGeometry(.85,.15,5,12),dark,x+14,top+13.6,far-5+i*9).rotation.y=Math.PI/2;

  for(const z of [-180.7,568.2])soft(staticRoom,offWhite,0,ground+3,z,658,6,1.6,.76);
  for(const x of [-328.6,328.6])soft(staticRoom,offWhite,x,ground+3,193,1.6,6,747,.76);
  soft(staticRoom,oak,208,35,567.7,83,211,4.1,1.3);
  soft(staticRoom,walnut,208,35,565.45,73,202,1.35,.66);
  soft(staticRoom,steel,178,27,563.9,7.4,1.25,2.5,.61);

  const tankTools=new T.Group();group.add(tankTools);
  const tin=standard(0x8c755a,.43),tinBand=standard(0xb7a282);
  turn(tankTools,tin,41,-.12,-25.1,[[.07,0],[2.44,0],[2.65,.26],[2.65,5.35],[2.70,5.45],[2.70,5.8],[2.46,5.95],[.07,5.95]],28);
  turn(tankTools,tinBand,41,1.6,-25.1,[[2.65,0],[2.67,.1],[2.67,2.1],[2.65,2.15]],24);
  for(const x of [-44.8,-44.35])line(tankTools,steel,[vec(x,.05,-19),vec(x+.13,.23,-10),vec(x+.17,.11,-1.8),vec(-44.56,.044,3.5)],.075);
  line(tankTools,dark,[vec(-44.87,.13,21),vec(-44.86,.17,12),vec(-45.7,.3,5.9)],.10);
  const net=object(tankTools,new T.TorusGeometry(1.19,.10,7,22),steel,-45.7,.28,4.7);net.rotation.x=-Math.PI/2;net.scale.x=.66;
  for(let i=0;i<5;i++)line(tankTools,dark,[vec(-46.45,.27,4.36+i*.17),vec(-45.7,.04,4.36+i*.17),vec(-44.95,.27,4.36+i*.17)],.022);
  return {staticRoom,contacts,tankTools,shade:litShade,curtain,bulb,updateClock};
}
