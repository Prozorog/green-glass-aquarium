import {Species,band} from './spec';
import {smooth} from '../shared';
export const cardinal:Species={
  id:'cardinal-tetra',name:'Cardinal tetra',latin:'Paracheirodon axelrodi',fact:'Its blue stripe changes hue as the school turns.',count:22,length:3.5,depth:'Midwater',
  profile:[[0,.021,-.003,.009],[.035,.050,-.041,.036],[.13,.092,-.077,.062],[.35,.131,-.116,.081],[.53,.116,-.107,.071],[.73,.069,-.067,.044],[.89,.031,-.038,.021],[1,.034,-.031,.017]],
  eye:[.13,.025,.038],iris:0xc0c8bc,fin:0xc1c6af,fork:.13,dorsal:[.39,.59,.108],anal:[.52,.83,.075],adipose:true,bodyEnd:-.295,speed:4.6,ref:'cardinal-side-t56',
  paint(p,u,y) {
    p.set(0xbfc4bf).add(0x66673e,smooth(.25,.91,y)).add(0xdfdad0,smooth(.1,.83,-y));
    const tail=smooth(.13,.245,u),red=band(y,-.91,.035,.10)*tail;
    p.add(0xd51b24,red).add(0xf1352c,red*smooth(-.78,.04,y)*.46);
    const line=.235+.11*u+.024*Math.sin(u*10),stripe=band(y,line-.19,line+.2,.046)*band(u,.105,.946,.038);
    p.add(0x263dc1,stripe).add(0x54bad9,stripe*smooth(line-.09,line+.16,y)).add(0x9be2e0,stripe*band(y,line+.12,line+.185,.04));
    p.ir=stripe;
  }
};
