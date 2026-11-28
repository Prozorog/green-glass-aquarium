import {Species,band} from './spec';
import {smooth} from '../shared';
// Armoured, flat underneath with a high back and a sloping head; a downward mouth with three pairs of barbels.
export const cory:Species={
  id:'corydoras',name:'Panda corydoras',latin:'Corydoras panda',fact:'It occasionally darts to the surface for a gulp of air.',count:6,length:4.5,depth:'Substrate',
  profile:[[0,-.026,-.082,.027],[.041,.055,-.101,.069],[.13,.126,-.108,.098],[.27,.169,-.110,.111],[.39,.178,-.109,.105],[.51,.143,-.103,.088],[.67,.091,-.077,.065],[.82,.038,-.047,.039],[.94,.030,-.032,.024],[1,.035,-.030,.022]],
  eye:[.167,.074,.029],iris:0xb7a77a,fin:0xe4ddd2,fork:.14,dorsal:[.33,.57,.170],anal:[.64,.82,.093],adipose:true,bodyEnd:-.295,speed:1.45,ref:'corydoras-t20',
  paint(p,u,y){
    // Pinkish-white to pale cream.
    p.set(0xeadbd0).add(0xcdb7a6,smooth(.20,.95,y)*.55).add(0xf6eee6,smooth(.10,.84,-y)*.70);
    p.add(0xf0c6bc,band(y,-.50,.30,.30)*.25);
    // A black mask across the eye from the top of the head to the cheek, and a black spot at the tail base.
    p.add(0x14110f,band(u,.105+y*.03,.235+y*.035,.016)*smooth(-.45,-.15,y)*.96);
    const tu=(u-.885)/.05,ty=(y-.05)/.55;p.add(0x14110f,(1-smooth(.75,1.1,tu*tu+ty*ty))*.95);
    // Two rows of overlapping bony plates with fine seam lines.
    const row=y>0?0:.46,cell=u*18+row,wave=Math.cos((cell+.24*Math.abs(y))*Math.PI*2);
    p.add(0x9f8e80,(.5+.5*wave)**9*.15*band(u,.28,.84,.05)*band(y,-.63,.73,.19));
    p.add(0xa99a8b,Math.exp(-(y*y)/.002)*band(u,.28,.84,.05)*.25);
    p.ir=0;
  }
};
