import {Species,band} from './spec';
import {smooth} from '../shared';
// A deep, strongly compressed body about a third as high as it is long, a small upturned mouth and a large eye.
export const rasbora:Species={
  id:'harlequin-rasbora',name:'Harlequin rasbora',latin:'Trigonostigma heteromorpha',fact:'A dark triangular patch gives each harlequin its name.',count:12,length:4,depth:'Upper midwater',
  profile:[[0,.022,-.008,.008],[.045,.064,-.040,.022],[.16,.118,-.082,.036],[.39,.190,-.143,.052],[.54,.170,-.150,.047],[.72,.082,-.097,.027],[.91,.033,-.041,.016],[1,.043,-.031,.014]],
  eye:[.12,.024,.034],iris:0xcdb47c,fin:0xd9774a,fork:.2,dorsal:[.385,.56,.135],anal:[.59,.81,.085],bodyEnd:-.28,speed:3.0,ref:'rasbora-t50',
  paint(p,u,y){
    // Silver with an olive-bronze back and a pale belly, washed copper-pink to orange, strongest behind.
    p.set(0xd2c6bd).add(0x8a6a50,smooth(.30,.98,y)*.80).add(0xebe5dc,smooth(.10,.85,-y)*.85);
    const rear=smooth(.18,.80,u);
    p.add(0xe2834f,rear*.64*band(y,-.62,.86,.30)).add(0xe9a39a,band(y,-.40,.50,.30)*(.22+.30*(1-rear)));
    p.add(0xdedfd6,(1-smooth(.06,.40,u))*.42*band(y,-.65,.30,.25));
    // A crisp black wedge from below the dorsal fin, tapering to the tail base, with a thin pale rim in front.
    const start=.50-.035*y,progress=smooth(.50,.95,u);
    const upper=.30-.20*progress,lower=-.60+.66*progress;
    const wedge=band(u,start,.955,.010)*band(y,lower,upper,.028);
    p.add(0x0e0f0e,wedge*.97);
    const rim=Math.exp(-((u-start+.016)**2)/.00010)*band(y,lower+.04,upper-.02,.05);
    p.add(0xf2c690,rim*.62);
    p.add(0xe8b97a,band(y,.30,.44,.10)*smooth(.42,.62,u)*(1-smooth(.85,.97,u))*.45);
    p.ir=band(y,-.55,.40,.25)*.36*(1-smooth(.55,.92,u))+rim*.2;
  }
};
