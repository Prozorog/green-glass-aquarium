import {Species,band} from './spec';
import {smooth} from '../shared';
export const glasscat:Species={
  id:'glass-catfish',name:'Glass catfish',latin:'Kryptopterus vitreolus',fact:'Its transparent flanks reveal the spine and fine ribs.',count:7,length:6,depth:'Upper current',
  profile:[[0,.026,-.019,.012],[.06,.056,-.041,.045],[.16,.095,-.068,.060],[.29,.11,-.101,.055],[.48,.102,-.086,.041],[.73,.065,-.053,.026],[.92,.024,-.026,.014],[1,.026,-.023,.012]],
  eye:[.097,.012,.027],iris:0x8d9785,fin:0xc5ccc0,fork:.16,dorsal:[.28,.33,.046],anal:[.23,.93,.071],bodyEnd:-.30,speed:.88,ref:'gourami-glasscat-t38',
  paint(p,u,y){
    p.set(0xb4b9b4).add(0xd0d2c6,band(y,.1,.32,.11)*.62).add(0x8a9690,smooth(.4,1,y)*.49);
    const head=1-smooth(.075,.244,u);
    p.add(0xabaa96,head*.56);
    p.a=.105+.54*head+.105*Math.abs(y)**3;
    p.ir=band(y,-.07,.23,.11)*.16;
  }
};
