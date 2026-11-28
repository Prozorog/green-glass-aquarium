import * as T from 'three';
import {clamp,mix,vec} from './shared';
import type {RoomLight} from './room-materials';

export const presets={Morning:8.5,Day:13,Golden:18.5,Night:23} as const;
export const tankModes=['Schedule','On','Moon','Off'] as const;
export type TankMode=typeof tankModes[number];
export const lampModes=['Auto','On','Off'] as const;
export type LampMode=typeof lampModes[number];

const ring=(hour:number)=>(hour%24+24)%24;
const ease=(t:number)=>t*t*(3-2*t);
const ramp=(x:number,a:number,b:number)=>ease(clamp((x-a)/(b-a),0,1));
const rad=Math.PI/180;
const lat=40*rad;

export function readHour(value:string){
  const match=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match?Number(match[1])+Number(match[2])/60:undefined;
}

export function timeLabel(hour:number){
  const n=Math.floor(ring(hour)*60+.000001)%1440;
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}

function schedule(hour:number){
  return ramp(hour,10.5,11)*(1-ramp(hour,20.5,21));
}

function moonSchedule(hour:number){
  return hour<.5?1-ramp(hour,1/3,.5):ramp(hour,20.5,21);
}

interface DayState extends RoomLight {
  awake:number;
  pearls:number;
}

export class ApartmentDay {
  selection='Live';
  tankMode:TankMode='Schedule';
  lampMode:LampMode='Auto';
  lampLevel=.74;
  liveHour=0;
  date=new Date();
  sunrise=6;sunset=18;
  private noon=12;
  private declination=0;
  private edge=0;
  private hourBase=0;
  private clockAt=-Infinity;
  private overrideUntil=0;
  private manualTankAge=0;
  private internalHour=13;
  private targetHour=13;
  private blendFrom=13;
  private blendAge=2;
  private solarManual=1;
  private lapseAge=0;
  private lapseStart=13;
  private tankOn=1;
  private tankMoon=0;
  private wake=1;
  private pearling=0;
  private lampPower=0;
  private returningToSchedule=false;
  private wasBoosted=false;
  readonly state:DayState={hour:13,dark:0,warm:0,twilight:0,rain:0,clouds:0,sun:0,ray:vec(.8,-.19,.56).normalize(),lamp:0,tank:1,moon:0,awake:1,pearls:0};

  constructor(capture:boolean){
    this.readClock();
    this.selection=capture?'Day':'Live';
    this.internalHour=this.targetHour=capture?13:this.liveHour;
    this.update(0,true);
  }

  get live(){return this.selection==='Live';}
  get lapse(){return this.selection==='Day-lapse';}
  get hour(){return ring(this.internalHour);}
  get displayHour(){return this.live||this.lapse?this.hour:ring(this.targetHour);}
  get boosted(){return this.overrideUntil>Date.now();}

  private readClock(){
    const now=Date.now();
    if(now-this.clockAt<1000&&now>=this.clockAt){
      this.liveHour=ring(this.hourBase+(now-this.clockAt)/3600000);
      return;
    }
    const local=new Date(now);
    this.clockAt=now;
    this.hourBase=this.liveHour=local.getHours()+local.getMinutes()/60+(local.getSeconds()+local.getMilliseconds()/1000)/3600;
    if(local.toDateString()===this.date.toDateString()&&this.edge>0)return;
    this.date=local;
    const start=Date.UTC(local.getFullYear(),0,0);
    const days=(Date.UTC(local.getFullYear(),local.getMonth(),local.getDate())-start)/86400000;
    this.declination=.4091*Math.sin((days-81)*Math.PI*2/365.24);
    const annual=(days-81)*Math.PI*2/364;
    const equation=9.87*Math.sin(2*annual)-7.53*Math.cos(annual)-1.5*Math.sin(annual);
    this.noon=12.22-equation/60;
    this.edge=Math.acos((-Math.sin(.833*rad)-Math.sin(lat)*Math.sin(this.declination))/(Math.cos(lat)*Math.cos(this.declination)));
    const span=this.edge/(15*rad);
    this.sunrise=this.noon-span;this.sunset=this.noon+span;
  }

  time(hour:number,label='Manual',snap=false){
    if(!Number.isFinite(hour))return;
    this.selection=label;
    this.blendFrom=this.internalHour;this.targetHour=ring(hour);this.blendAge=snap?2:0;
    if(snap)this.internalHour=this.targetHour;
  }

  setLive(on:boolean){
    if(on){this.readClock();this.time(this.liveHour,'Live');}
    else if(this.live||this.lapse)this.time(this.hour);
  }

  choose(preset:string,snap=false){
    if(preset==='Auto'||preset==='Live'){
      this.readClock();this.time(this.liveHour,'Live',snap);return;
    }
    const label=preset==='Evening'?'Golden':preset;
    if(Object.hasOwn(presets,label))this.time(presets[label as keyof typeof presets],label,snap);
  }

  dayLapse(){
    if(this.lapse){this.setLive(true);return;}
    this.lapseStart=this.hour;
    this.lapseAge=0;this.selection='Day-lapse';
  }

  tank(mode:TankMode){
    if(!tankModes.includes(mode))return;
    if(this.tankMode!==mode||this.boosted){
      this.tankMode=mode;this.manualTankAge=0;this.returningToSchedule=mode==='Schedule';
    }
    this.overrideUntil=0;
  }

  lightsForAnHour(){
    this.tankMode='Schedule';
    this.overrideUntil=Date.now()+3600000;
    this.manualTankAge=0;
  }

  update(dt:number,snap=false,wallDelta=dt){
    this.readClock();
    if(this.lapse){
      this.lapseAge=Math.min(120,this.lapseAge+wallDelta);
      this.internalHour=this.lapseStart+.2*this.lapseAge;
      if(this.lapseAge===120)this.setLive(true);
    }else{
      if(this.live)this.targetHour=this.liveHour;
      this.blendAge=Math.min(1.35,this.blendAge+dt);
      const difference=ring(this.targetHour-this.blendFrom+12)-12;
      this.internalHour=this.blendAge>=1.35?this.targetHour:this.blendFrom+difference*ease(this.blendAge/1.35);
    }
    const hour=this.hour,manual=this.live?0:1;
    this.solarManual=snap?manual:T.MathUtils.damp(this.solarManual,manual,3.5,dt);
    // Live uses the seasonal solar position. Preview keeps the four named
    // presets legible across seasons, with the same declination and shadow motion.
    const previewAngle=(hour-12.70)*this.edge/6.22;
    const angle=mix((hour-this.noon)*15*rad,previewAngle,this.solarManual);
    const sd=Math.sin(this.declination),cd=Math.cos(this.declination),west=cd*Math.sin(angle);
    const up=Math.sin(lat)*sd+Math.cos(lat)*cd*Math.cos(angle);
    const south=Math.sin(lat)*cd*Math.cos(angle)-Math.cos(lat)*sd;
    const dark=1-ramp(up,-.14,.092),warm=ramp(west,.21,.56)*(1-ramp(up,.12,.50))*ramp(up,-.16,-.025);
    const s=this.state;
    s.hour=hour;s.dark=dark;s.warm=warm;
    s.twilight=ramp(west,.04,.31)*(1-ramp(up,-.04,.12))*ramp(up,-.46,-.126);
    const previewRake=this.solarManual*ramp(west,.34,.74);
    const southerly=mix(south,Math.max(south,.37),previewRake);
    s.ray.set(.934*west+.357*southerly,-Math.max(.06+previewRake*.124,up),.357*west-.934*southerly).normalize();
    const beams=ramp(west,.33,.72)*ramp(up,-.016,.077)*(1-ramp(up,.62,.89));
    s.sun=beams;
    const boosted=this.boosted,on=this.tankMode==='On'||boosted;
    const scheduled=this.tankMode==='Schedule'&&!boosted;
    if(this.wasBoosted&&!boosted&&scheduled)this.returningToSchedule=true;
    this.wasBoosted=boosted;
    const targetOn=on?1:scheduled?schedule(hour):0,targetMoon=this.tankMode==='Moon'?1:scheduled?moonSchedule(hour):0;
    const tankTime=dt*(this.lapse?720:1);
    this.manualTankAge+=tankTime;
    const targetWake=scheduled?ramp(hour,10.60,10.7667)*(1-ramp(hour,20.67,20.86)):Number(on);
    const targetPearls=scheduled?ramp(hour,14,14.43)*(1-ramp(hour,20.65,21.1)):on?ramp(this.manualTankAge,10800,11400):0;
    const followsTimeline=scheduled&&!this.returningToSchedule&&(this.blendAge>=1.35||this.lapse);
    const rate=this.returningToSchedule||!scheduled?1/151:.90;
    this.tankOn=s.tank=snap||followsTimeline?targetOn:T.MathUtils.damp(this.tankOn,targetOn,2.1,dt);
    this.tankMoon=s.moon=snap||followsTimeline?targetMoon:T.MathUtils.damp(this.tankMoon,targetMoon,2.1,dt);
    this.wake=s.awake=snap||followsTimeline?targetWake:T.MathUtils.damp(this.wake,targetWake,rate,tankTime);
    this.pearling=s.pearls=snap||followsTimeline?targetPearls:T.MathUtils.damp(this.pearling,targetPearls,rate,tankTime);
    if(this.returningToSchedule&&(snap||Math.abs(targetWake-this.wake)<.013&&Math.abs(targetPearls-this.pearling)<.013&&Math.abs(targetOn-this.tankOn)<.013))this.returningToSchedule=false;
    const lamp=(this.lampMode==='Off'?0:this.lampMode==='On'?1:ramp(dark,.38,.89))*this.lampLevel;
    this.lampPower=s.lamp=snap?lamp:T.MathUtils.damp(this.lampPower,lamp,2.,dt);
    return s;
  }
}
