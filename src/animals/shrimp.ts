import {Species,band} from './spec';
import {smooth} from '../shared';
export const shrimp:Species={
  id:'amano-shrimp',name:'Amano shrimp',latin:'Caridina multidentata',fact:'Its tiny feeding claws comb algae from moss and stone.',count:6,length:4,depth:'Moss and wood',
  profile:[[0,.043,.014,.013],[.09,.096,-.043,.063],[.23,.131,-.082,.091],[.42,.141,-.073,.099],[.53,.126,-.051,.084],[.68,.096,-.046,.068],[.83,.026,-.065,.058],[.95,-.012,-.067,.039],[1,-.021,-.067,.031]],
  eye:[.082,.055,.024],iris:0x6f7262,fin:0x9daea4,fork:.03,dorsal:[0,0,0],anal:[0,0,0],bodyEnd:-.35,speed:.40,ref:'amano-shrimp-t24',
  paint(p,u,y){
    p.set(0xa1a795).add(0x757d65,smooth(.2,.85,y)*.45).add(0xd2ccac,smooth(.80,.99,y)*.87);
    const part=u>.39?Math.sin((u-.39)*Math.PI*2*10.2+y*.62):0;
    p.add(0x7c806b,smooth(.82,1,part)*.55);
    const row=(yy:number,off:number)=>{const lane=u*13+off+Math.sin(u*21)*.17,dx=(lane%1+1)%1-.5,variation=Math.sin(Math.floor(lane)*9.47+off*7);return 1-smooth(.40,1.12,(dx/(.19+.073*variation))**2+((y-yy-.046*variation)/.092)**2);};
    p.add(0x805943,(row(-.18,.2)+row(.20,.64)*.8)*band(u,.16,.94,.04));
    p.a=.49+.27*(1-smooth(.30,.54,u))+.15*Math.max(0,y);p.ir=.055;
  }
};
