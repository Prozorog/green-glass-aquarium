import {Species,band} from './spec';
import {smooth} from '../shared';
export const gourami:Species={
  id:'honey-gourami',name:'Honey gourami',latin:'Trichogaster chuna',fact:'Long pelvic feelers help it investigate leaves and food.',count:4,length:4.5,depth:'Surface plants',
  profile:[[0,.048,.027,.009],[.07,.089,-.037,.047],[.18,.164,-.113,.083],[.40,.218,-.194,.102],[.56,.211,-.204,.098],[.77,.147,-.141,.065],[.93,.063,-.077,.029],[1,.066,-.069,.025]],
  eye:[.13,.049,.041],iris:0xc8ac77,fin:0xbba97e,fork:.03,dorsal:[.24,.94,.088],anal:[.23,.93,.081],bodyEnd:-.312,speed:1.32,ref:'gourami-glasscat-t38',
  paint(p,u,y){
    p.set(0xc7b89a).add(0x958561,smooth(.36,.98,y)*.81).add(0xe1d3b6,smooth(.25,.9,-y));
    const c=.13+.1*(u-.35);p.add(0x5e523c,band(y,c-.144,c+.115,.079)*smooth(.08,.13,u));
    p.ir=band(y,-.5,.01,.2)*.13;
  }
};
