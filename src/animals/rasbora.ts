import {Species,band} from './spec';
import {smooth} from '../shared';
export const rasbora:Species={
  id:'harlequin-rasbora',name:'Harlequin rasbora',latin:'Trigonostigma heteromorpha',fact:'A dark triangular patch gives each harlequin its name.',count:12,length:4,depth:'Upper midwater',
  profile:[[0,.015,-.011,.012],[.045,.058,-.041,.034],[.16,.112,-.081,.052],[.39,.186,-.141,.077],[.54,.168,-.148,.068],[.72,.081,-.096,.038],[.91,.033,-.041,.024],[1,.043,-.031,.021]],
  eye:[.12,.020,.029],iris:0x9c8258,fin:0xd59c7b,fork:.14,dorsal:[.385,.56,.132],anal:[.59,.81,.079],bodyEnd:-.28,speed:3.0,ref:'rasbora-t50',
  paint(p,u,y){
    p.set(0xd5b5ac).add(0x936d56,smooth(.22,.98,y)*.87).add(0xe1d5c6,smooth(.14,.90,-y));
    const copper=smooth(.25,.91,u)*band(y,-.56,.91,.32);
    p.add(0xd8956b,.69*copper).add(0xc68f7c,band(y,-.20,.30,.25)*.27);
    const start=.53-.032*y,progress=smooth(.54,.96,u);
    const upper=.31-.18*progress,lower=-.56+.68*progress;
    p.add(0x343734,band(u,start,.963,.031)*band(y,lower,upper,.085));
    p.add(0xe2b797,band(y,.34,.46,.12)*smooth(.44,.63,u)*.43);
    p.ir=band(y,-.43,.33,.24)*.24*(1.-smooth(.6,.95,u));
  }
};
