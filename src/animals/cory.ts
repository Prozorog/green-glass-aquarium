import {Species,band} from './spec';
import {smooth} from '../shared';
export const cory:Species={
  id:'corydoras',name:'Corydoras',latin:'Corydoras panda',fact:'It occasionally darts to the surface for a gulp of air.',count:6,length:5,depth:'Substrate',
  profile:[[0,-.046,-.075,.016],[.045,.008,-.099,.066],[.16,.112,-.114,.107],[.32,.207,-.123,.132],[.46,.192,-.122,.117],[.62,.133,-.094,.086],[.83,.049,-.047,.041],[.96,.038,-.040,.031],[1,.041,-.039,.027]],
  eye:[.183,.065,.038],iris:0xb49d78,fin:0xb29d79,fork:.14,dorsal:[.31,.54,.184],anal:[.66,.79,.066],adipose:true,bodyEnd:-.295,speed:1.45,ref:'corydoras-t20',
  paint(p,u,y){
    p.set(0xae9068).add(0x806143,smooth(.18,.96,y)*.8).add(0xdbcbb3,smooth(.18,.92,-y));
    p.add(0x4c3c31,band(u,.115+y*.044,.255+y*.05,.028)*(.82+.18*smooth(-.8,-.1,y)));
    p.add(0x4e3d2d,band(u,.82,.95,.033));
    const plate=.5+.5*Math.cos((u*22+Math.abs(y)*.74)*Math.PI*2);
    p.add(0x745e45,plate**11*.28*band(u,.29,.81,.04)*band(y,-.68,.68,.1));p.ir=.065;
  }
};
