import {Species,band} from './spec';
import {smooth} from '../shared';
// Slim, silver-green and slightly translucent, with a glowing red head and a white tail with three black bars
// (the bars are drawn by the fish shader).
export const rummy:Species={
  id:'rummy-nose-tetra',name:'Rummy-nose tetra',latin:'Hemigrammus bleheri',fact:'The school turns as one; its red nose fades when the fish is uneasy.',count:15,length:4.5,depth:'Midwater school',
  profile:[[0,.020,-.004,.008],[.035,.046,-.038,.022],[.13,.084,-.072,.036],[.35,.116,-.102,.045],[.53,.102,-.094,.040],[.73,.061,-.060,.026],[.89,.029,-.034,.013],[1,.032,-.029,.011]],
  eye:[.12,.026,.028],iris:0xc23a2c,fin:0xd5dad2,fork:.17,dorsal:[.40,.58,.10],anal:[.55,.82,.07],adipose:true,bodyEnd:-.295,speed:4.2,ref:'',
  paint(p,u,y){
    p.set(0xb9c4b2).add(0x7b8e6a,smooth(.25,.95,y)*.75).add(0xe0e4d9,smooth(.10,.85,-y)*.80);
    p.add(0xaacab2,band(y,-.05,.22,.12)*band(u,.25,.95,.05)*.35);
    const head=1-smooth(.20,.29,u+.03*y);
    p.add(0xd8262a,head*.92).add(0xff5a4a,head*smooth(-.2,.6,y)*.25);
    p.add(0x161616,band(u,.90,1.01,.02)*band(y,-.22,.22,.08)*.9);
    p.a=.90+.10*head;
    p.ir=band(y,-.30,.35,.20)*.25*(1-head);
  }
};
