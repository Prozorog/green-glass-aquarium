import * as T from 'three';
import {clamp,random} from './shared';

export const weatherModes=['auto','clear','clouds','rain'] as const;
export type WeatherMode=typeof weatherModes[number];
const wrap=(h:number)=>(h+24)%24;
const smooth=(t:number)=>t*t*(3-2*t);
const dayMs=86400000;

interface Spell {start:number;end:number;kind:WeatherMode}
function forecast(seed:number){
  const rand=random(seed),spells:Spell[]=[];
  let start=0,previous:WeatherMode='clear';
  while(start<24){
    const n=rand(),kind=previous==='rain'?(n<.31?'clouds':'clear'):(n<.25?'rain':n<.49?'clouds':'clear');
    const end=Math.min(24,start+1+rand()*3);
    spells.push({start,end,kind});
    start=end;previous=kind;
  }
  return spells;
}
const dateSeed=(date:Date)=>Math.round(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/dayMs)*15731;
const cloudCover=(kind:WeatherMode)=>kind==='clear'?0:kind==='rain'?1:.74;

export class WindowWeather {
  mode:WeatherMode='auto';
  rain=0;clouds=0;
  private seed=0;
  private timeline:Spell[]=[];
  set(mode:WeatherMode){if(weatherModes.includes(mode))this.mode=mode;}
  update(date:Date,hour:number,seconds:number,dt:number,snap=false){
    let rain=Number(this.mode==='rain'),clouds=cloudCover(this.mode);
    if(this.mode==='auto'){
      const seed=dateSeed(date);
      if(seed!==this.seed||!this.timeline.length){
        this.seed=seed;
        this.timeline=[-1,0,1].flatMap(d=>forecast(seed+d*15731).map(({start,end,kind})=>({start:start+d*24,end:end+d*24,kind})));
      }
      const h=wrap(hour),i=this.timeline.findIndex(spell=>h>=spell.start&&h<spell.end);
      const current=this.timeline[i],prior=this.timeline[i-1],next=this.timeline[i+1];
      const width=.22,fromStart=h-current.start,toEnd=current.end-h;
      let from=current.kind,to=current.kind,f=0;
      if(fromStart<width){from=prior.kind;f=.5+.5*fromStart/width;}
      else if(toEnd<width){to=next.kind;f=.5-.5*toEnd/width;}
      f=smooth(clamp(f,0,1));
      rain=T.MathUtils.lerp(Number(from==='rain'),Number(to==='rain'),f);
      clouds=T.MathUtils.lerp(cloudCover(from),cloudCover(to),f);
    }
    const moving=.77+.16*Math.sin(seconds*.13+.84)+.14*Math.sin(seconds*.317+hour*.73);
    this.rain=snap?rain:T.MathUtils.damp(this.rain,rain,1.18,dt);
    const overcast=clamp(clouds*(moving*(1-rain)+rain),0,1);
    this.clouds=snap?overcast:T.MathUtils.damp(this.clouds,overcast,1.3,dt);
  }
}

export const wetGlassGLSL=`
float rainHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
vec4 windowWater(vec2 p){
  vec2 id=floor(p/vec2(4.9,5.8));
  float a=rainHash(id),b=rainHash(id+11.7),c=rainHash(id+32.1);
  vec2 local=fract(p/vec2(4.9,5.8))-.5-(vec2(a,b)-.5)*.59;
  float beadSize=.035+.089*a*a;
  vec2 bead=local/vec2(beadSize,beadSize*(1.02+.37*a));
  float d=length(bead),m=step(.20,c);
  float edge=m*smoothstep(.52,.89,d)*(1.-smoothstep(.89,1.07,d));
  float spec=m*exp(-length(bead-vec2(-.34,.47))*5.1);
  vec2 bend=-bead*max(0.,1.-d)*m*(.91+a*.79);
  float column=floor((p.x+11.)/8.6);
  float seed=rainHash(vec2(column,6.9));
  vec2 slide=vec2(fract((p.x+11.)/8.6)-(.26+seed*.48),p.y*(.036+seed*.018)+roomSeconds*(.083+seed*.066)+seed*5.);
  float age=fract(slide.y),head=age-.46;
  float sway=sin(p.y*.41+column*3.)*.016;
  vec2 drop=vec2((slide.x+sway)/(.045+.020*seed),head/.041);
  float dr=length(drop),run=step(.46,seed);
  float trail=run*(1.-smoothstep(.012,.052,abs(slide.x+sway)))*smoothstep(.455,.52,age)*(1.-smoothstep(.56,.94,age));
  float rim=run*smoothstep(.43,.84,dr)*(1.-smoothstep(.86,1.12,dr));
  bend+=-drop*max(0.,1.-dr)*run*2.4+vec2(-(slide.x+sway)*7.*trail,trail*.16);
  float shine=edge*.57+spec*.94+rim*.55+trail*.25;
  return vec4(bend*roomRain,shine*roomRain,(.34*edge+.57*trail+.16*rim)*roomRain);
}
`;
