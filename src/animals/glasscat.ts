import {Species,band} from './spec';
import {smooth} from '../shared';
export const glasscat:Species={
  id:'glass-catfish',name:'Glass catfish',latin:'Kryptopterus vitreolus',fact:'Its transparent flanks reveal the spine and fine ribs.',count:7,length:6,depth:'Upper current',
  profile:[[0,.026,-.019,.012],[.06,.056,-.041,.045],[.16,.095,-.068,.060],[.29,.11,-.101,.055],[.48,.102,-.086,.041],[.73,.065,-.053,.026],[.92,.024,-.026,.014],[1,.026,-.023,.012]],
  eye:[.097,.012,.027],iris:0xbabfb5,fin:0xc5ccc0,fork:.16,dorsal:[.28,.33,.046],anal:[.23,.93,.071],bodyEnd:-.30,speed:.88,ref:'gourami-glasscat-t38',
  paint(p,u,y){
    p.set(0xc6c9bf).add(0xe1ded3,band(y,.1,.32,.11)*.70).add(0x8e9486,smooth(.4,1,y)*.52);
    const sac=1-smooth(.78,1.1,((u-.19)/.16)**2+((y+.22)/.68)**2);
    p.add(0xbda993,sac*.72).add(0xefede0,sac*smooth(-.45,.45,y)*.66);
    p.a=.18+.68*(1-smooth(.09,.23,u))+.60*sac+.12*Math.abs(y)**3;
    p.ir=.18+band(y,-.07,.23,.07)*.32;
  }
};
