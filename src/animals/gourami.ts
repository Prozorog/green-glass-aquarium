import {Species,band} from './spec';
import {smooth} from '../shared';
export const gourami:Species={
  id:'honey-gourami',name:'Honey gourami',latin:'Trichogaster chuna',fact:'Long pelvic feelers help it investigate leaves and food.',count:4,length:4.5,depth:'Surface plants',
  profile:[[0,.048,.027,.009],[.07,.089,-.037,.047],[.18,.164,-.113,.083],[.40,.218,-.194,.102],[.56,.211,-.204,.098],[.77,.147,-.141,.065],[.93,.063,-.077,.029],[1,.066,-.069,.025]],
  eye:[.13,.049,.032],iris:0x9e8051,fin:0xbba97e,fork:.03,dorsal:[.24,.94,.088],anal:[.23,.93,.081],bodyEnd:-.312,speed:1.32,ref:'gourami-glasscat-t38',
  paint(p,u,y){
    p.set(0xc3ad84).add(0x887c52,smooth(.25,.98,y)*.78).add(0xe0ceb0,smooth(.14,.90,-y));
    const c=.13+.1*(u-.35);p.add(0x5e523c,band(y,c-.12,c+.095,.107)*smooth(.08,.13,u));
    p.add(0xdcbb7b,band(y,-.45,-.15,.20)*.15);p.ir=band(y,-.43,.01,.18)*.09;
  }
};
