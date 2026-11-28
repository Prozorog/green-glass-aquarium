import {Species,band} from './spec';
import {smooth} from '../shared';
// A slender sucker-mouth catfish with a flat belly, rows of small plates and a round oral disc.
export const oto:Species={
  id:'otocinclus',name:'Otocinclus',latin:'Otocinclus vittatus',fact:'It rasps algae from glass and leaves with a sucker mouth.',count:3,length:3.5,depth:'Glass, leaves and wood',
  profile:[[0,.006,-.052,.030],[.05,.046,-.064,.064],[.15,.088,-.070,.082],[.33,.108,-.070,.080],[.50,.096,-.064,.064],[.70,.064,-.050,.042],[.88,.032,-.034,.021],[1,.034,-.030,.017]],
  eye:[.16,.030,.022],iris:0x958d6c,fin:0xd9d1c0,fork:.12,dorsal:[.36,.52,.12],anal:[.66,.80,.06],bodyEnd:-.30,speed:1.0,ref:'',
  paint(p,u,y){
    // Beige-grey with a mottled back and a pale underside.
    p.set(0xbfb5a2).add(0x8a7d66,smooth(.15,.90,y)*.60).add(0xebe5d8,smooth(.05,.70,-y)*.90);
    const m=Math.sin(u*41+y*7)*Math.sin(u*23-y*11);
    p.add(0x6a5b46,smooth(.2,.9,m)*smooth(.35,.85,y)*.45);
    // A dark brown stripe from the snout through the eye to a spot at the tail base.
    const line=.08+.05*u;
    p.add(0x3a2c20,band(y,line-.10,line+.10,.05)*band(u,0,.97,.02)*.85);
    const tu=(u-.92)/.05,ty=(y-line)/.3;p.add(0x281e16,(1-smooth(.7,1.1,tu*tu+ty*ty))*.9);
    const plates=Math.cos(u*60*Math.PI)*Math.cos(y*7*Math.PI);
    p.add(0xa39782,smooth(.6,1,plates)*band(u,.2,.9,.05)*.22);
    p.ir=0;
  }
};
