import {Species,band} from './spec';
import {smooth} from '../shared';
export const cardinal:Species={
  id:'cardinal-tetra',name:'Cardinal tetra',latin:'Paracheirodon axelrodi',fact:'Its blue stripe changes hue as the school turns.',count:40,length:3.5,depth:'Midwater',
  profile:[[0,.021,-.003,.009],[.035,.050,-.041,.027],[.13,.092,-.077,.046],[.35,.131,-.116,.060],[.53,.116,-.107,.052],[.73,.069,-.067,.033],[.89,.031,-.038,.015],[1,.034,-.031,.013]],
  eye:[.13,.025,.0285],iris:0x8d987e,fin:0xc1c6af,fork:.13,dorsal:[.39,.59,.108],anal:[.52,.83,.075],adipose:true,bodyEnd:-.295,speed:4.6,ref:'cardinal-side-t56',
  paint(p,u,y) {
    p.set(0xb5b9a1).add(0x68714c,smooth(.25,.91,y)).add(0xdfdad0,smooth(.1,.83,-y));
    const tail=smooth(.13,.245,u),red=band(y,-.88,.095,.16)*tail;
    p.add(0xd51b24,red).add(0xf1352c,red*smooth(-.78,.04,y)*.46);
    const line=.235+.11*u+.024*Math.sin(u*10),stripe=band(y,line-.115,line+.125,.073)*band(u,.105,.946,.038);
    p.add(0x304bac,stripe).add(0x35a8c7,stripe*smooth(line-.10,line+.072,y)).add(0x89d6ce,stripe*band(y,line+.044,line+.129,.057));
    p.ir=stripe;
  }
};
