import {Species,band} from './spec';
import {smooth} from '../shared';
export const rasbora:Species={
  id:'harlequin-rasbora',name:'Harlequin rasbora',latin:'Trigonostigma heteromorpha',fact:'A dark triangular patch gives each harlequin its name.',count:12,length:4,depth:'Upper midwater',
  profile:[[0,.015,-.011,.012],[.045,.058,-.041,.042],[.16,.112,-.081,.061],[.39,.186,-.141,.089],[.54,.168,-.148,.079],[.72,.081,-.096,.044],[.91,.033,-.041,.024],[1,.043,-.031,.021]],
  eye:[.12,.019,.034],iris:0xd2b78c,fin:0xd88c66,fork:.14,dorsal:[.385,.56,.132],anal:[.59,.81,.079],bodyEnd:-.28,speed:3.0,ref:'rasbora-t50',
  paint(p,u,y){
    p.set(0xd77d50).add(0x92563f,smooth(.32,1,y)*.85).add(0xe4c8b4,smooth(.12,.84,-y)).add(0xd89b90,band(y,-.24,.42,.26)*.32);
    const start=.51-.047*y,top=.54-.27*(u-.53),bottom=-.80+2.75*(u-.51);
    p.add(0x20221f,band(u,start,.983,.014)*band(y,bottom,top,.046));
    p.add(0xe8b393,band(y,.55,.65,.1)*smooth(.44,.58,u)*.6);
    p.ir=band(y,-.55,.22,.19)*.2;
  }
};
