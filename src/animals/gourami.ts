import {Species,band} from './spec';
import {smooth} from '../shared';
// An oval, compressed body with a short pointed head, long low dorsal and anal fins and a rounded tail.
// The pelvic fins are two long thread feelers. One male wears display colour (see the fish shader).
export const gourami:Species={
  id:'honey-gourami',name:'Honey gourami',latin:'Trichogaster chuna',fact:'Long pelvic feelers help it investigate leaves and food.',count:4,length:4.5,depth:'Surface plants',
  profile:[[0,.050,.026,.007],[.07,.092,-.036,.030],[.18,.166,-.112,.052],[.40,.218,-.194,.064],[.56,.211,-.204,.061],[.77,.147,-.141,.041],[.93,.063,-.077,.019],[1,.066,-.069,.016]],
  eye:[.13,.049,.032],iris:0xb39158,fin:0xcfc4a6,fork:-.05,dorsal:[.42,.95,.07],anal:[.27,.95,.088],bodyEnd:-.312,speed:1.32,ref:'gourami-glasscat-t38',
  paint(p,u,y){
    // Pale honey-silver with a soft brown band from the eye to the tail.
    p.set(0xd3bf95).add(0x9c8a5c,smooth(.25,.98,y)*.70).add(0xeee2c8,smooth(.12,.90,-y)*.80);
    const c=.06+.06*(u-.3);
    p.add(0x7a6244,band(y,c-.13,c+.10,.12)*smooth(.06,.16,u)*(1-smooth(.92,1,u))*.72);
    p.add(0xe2b25e,band(y,-.50,.20,.25)*.18);
    p.ir=band(y,-.45,.05,.20)*.12;
  }
};
