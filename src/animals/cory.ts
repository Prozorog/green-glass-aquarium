import {Species,band} from './spec';
import {smooth} from '../shared';
export const cory:Species={
  id:'corydoras',name:'Corydoras',latin:'Corydoras panda',fact:'It occasionally darts to the surface for a gulp of air.',count:6,length:5,depth:'Substrate',
  profile:[[0,-.026,-.082,.027],[.041,.055,-.101,.069],[.13,.126,-.108,.098],[.27,.169,-.110,.111],[.39,.178,-.109,.105],[.51,.143,-.103,.088],[.67,.091,-.077,.065],[.82,.038,-.047,.039],[.94,.030,-.032,.024],[1,.035,-.030,.022]],
  eye:[.167,.071,.029],iris:0x9a875d,fin:0xc7b49a,fork:.14,dorsal:[.33,.57,.170],anal:[.64,.82,.093],adipose:true,bodyEnd:-.295,speed:1.45,ref:'corydoras-t20',
  paint(p,u,y){
    p.set(0xb6a58a).add(0x827358,smooth(.22,.96,y)*.76).add(0xdacdb4,smooth(.12,.84,-y));
    p.add(0x4c3c31,band(u,.115+y*.044,.255+y*.05,.028)*(.82+.18*smooth(-.8,-.1,y)));
    p.add(0x4e3d2d,band(u,.82,.95,.033));
    const row=y>0?0:.46,cell=u*18+row,wave=Math.cos((cell+.24*Math.abs(y))*Math.PI*2);
    p.add(0x8b7e65,(.5+.5*wave)**7*.085*band(u,.28,.81,.055)*band(y,-.63,.73,.19));
    const a=Math.floor(u*91),b=Math.floor((y+1)*22),hash=Math.sin(a*41.39+b*73.23)*173.3;
    const jitter=hash-Math.floor(hash),dx=(u*91-a)-(.22+.53*jitter),dy=((y+1)*22-b)-(.25+.45*((jitter*5.7)%1));
    p.add(0x766851,(1.-smooth(.012,.105,dx*dx+dy*dy))*(.10+.31*jitter)*smooth(.23,.64,jitter)*(.52+.48*smooth(-.30,.75,y)));p.ir=0.;
  }
};
