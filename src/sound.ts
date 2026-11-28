import {clamp,random} from './shared';

const key='green-glass-audio';
const chords=[
  [49,56,60,64,68],
  [45,52,56,59,64],
  [48,55,59,62,67],
  [43,50,54,57,62]
];
const beat=60/70,phrase=beat*4;
const hz=(midi:number)=>440*2**((midi-69)/12);

export class WaterSound {
  volume=.34;
  ambience=true;
  music=false;
  private audio:AudioContext|null=null;
  private master:GainNode|null=null;
  private room:GainNode|null=null;
  private rain:GainNode|null=null;
  private city:GainNode|null=null;
  private piano:GainNode|null=null;
  private wobble:GainNode|null=null;
  private noise:AudioBuffer|null=null;
  private lastUpdate=-1;
  private lastTick=0;
  private nextChord=0;
  private chord=0;
  private trainPhase=0;
  private lastTrain=-Infinity;

  constructor(){
    try{
      const preferences=JSON.parse(localStorage.getItem(key)??'{}');
      if(typeof preferences?.volume==='number'&&Number.isFinite(preferences.volume))this.volume=clamp(preferences.volume,0,1);
      if(typeof preferences?.ambience==='boolean')this.ambience=preferences.ambience;
      if(typeof preferences?.music==='boolean')this.music=preferences.music;
    }catch{/* Storage can be unavailable in a private or embedded context. */}
  }

  get muted(){return !this.ambience&&!this.music||this.volume===0;}

  private save(){
    try{localStorage.setItem(key,JSON.stringify({volume:this.volume,ambience:this.ambience,music:this.music}));}
    catch{/* Audio still works without persistent storage. */}
  }

  unlock(){
    if(this.audio){
      if(this.audio.state==='suspended')void this.audio.resume().catch(()=>{});
      return;
    }
    if(!window.AudioContext)return;
    const a=new AudioContext();this.audio=a;
    const gain=(level:number,end:AudioNode)=>{
      const node=a.createGain();node.gain.value=level;node.connect(end);return node;
    };
    const filter=(type:BiquadFilterType,frequency:number,q:number,end:AudioNode)=>{
      const node=a.createBiquadFilter();node.type=type;node.frequency.value=frequency;node.Q.value=q;node.connect(end);return node;
    };
    const master=this.master=gain(this.volume*.36,a.destination);
    this.room=gain(this.ambience?1:0,master);
    this.rain=gain(0,this.room);this.city=gain(0,this.room);
    const hum=a.createOscillator();hum.type='sine';hum.frequency.value=54;hum.connect(gain(.058,this.room));hum.start();
    const vibration=a.createOscillator();vibration.type='sine';vibration.frequency.value=108.9;vibration.connect(gain(.008,this.room));vibration.start();
    const length=Math.round(a.sampleRate*.91),buffer=a.createBuffer(2,length,a.sampleRate),rand=random(612);
    for(let channel=0;channel<2;channel++){
      const samples=buffer.getChannelData(channel);let smooth=0,slow=0;
      for(let i=0;i<length;i++){
        const raw=rand()*2-1;smooth=smooth*.74+raw*.26;slow=slow*.988+raw*.012;
        const seam=Math.min(1,i/75,(length-i)/75);
        samples[i]=(raw*.17+smooth*.53+slow*.82+(rand()<.0012?raw*.17:0))*seam;
      }
    }
    this.noise=buffer;
    function loop(end:AudioNode,rate:number){
      const source=a.createBufferSource();source.buffer=buffer;source.loop=true;source.playbackRate.value=rate;source.connect(end);source.start();
    }
    loop(filter('bandpass',1030,.76,gain(.46,this.room)),.86);
    loop(filter('lowpass',1350,.44,this.rain),.73);
    loop(filter('bandpass',2350,.60,gain(.31,this.rain)),1.26);
    loop(filter('lowpass',420,.54,this.city),.64);
    this.piano=gain(this.music?1:0,master);
    loop(filter('highpass',480,.65,filter('lowpass',1550,.44,gain(.026,this.piano))),.96);
    const pianoFilter=filter('lowpass',1510,.56,this.piano);
    this.pianoInput=pianoFilter;
    const drift=a.createOscillator();drift.type='sine';drift.frequency.value=.53;
    this.wobble=a.createGain();this.wobble.gain.value=5.1;drift.connect(this.wobble);drift.start();
    this.nextChord=a.currentTime+.12;
  }

  private pianoInput:BiquadFilterNode|null=null;

  level(value:number){
    this.volume=clamp(value,0,1);
    if(this.audio&&this.master)this.master.gain.setTargetAtTime(this.volume*.36,this.audio.currentTime,.08);
    this.save();
  }

  toggle(kind:'ambience'|'music'){
    this[kind]=!this[kind];
    const a=this.audio;
    if(a){
      (kind==='ambience'?this.room:this.piano)?.gain.setTargetAtTime(this[kind]?1:0,a.currentTime,.21);
      if(kind==='music'&&this.music)this.nextChord=a.currentTime+.085;
    }
    this.save();
  }

  private note(midi:number,start:number,volume:number,decay:number){
    const a=this.audio!,output=this.pianoInput!;
    const carrier=a.createOscillator(),bell=a.createOscillator(),mod=a.createGain(),envelope=a.createGain();
    const base=hz(midi);
    carrier.frequency.value=base;bell.frequency.value=base*2.003;
    mod.gain.setValueAtTime(base*.84,start);mod.gain.exponentialRampToValueAtTime(base*.045,start+.64);
    envelope.gain.setValueAtTime(.0001,start);envelope.gain.linearRampToValueAtTime(volume,start+.032);
    envelope.gain.exponentialRampToValueAtTime(volume*.34,start+.38);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+decay);
    this.wobble?.connect(carrier.detune);bell.connect(mod).connect(carrier.frequency);
    carrier.connect(envelope).connect(output);
    carrier.start(start);bell.start(start);carrier.stop(start+decay+.03);bell.stop(start+decay+.03);
    carrier.onended=()=>{
      this.wobble?.disconnect(carrier.detune);carrier.disconnect();bell.disconnect();mod.disconnect();envelope.disconnect();
    };
  }

  private train(at:number){
    const a=this.audio!,buffer=this.noise;
    if(!this.room||!buffer)return;
    const rumble=a.createBufferSource(),filter=a.createBiquadFilter(),g=a.createGain(),pan=a.createStereoPanner();
    rumble.buffer=buffer;rumble.loop=true;rumble.playbackRate.value=.61;
    filter.type='bandpass';filter.frequency.setValueAtTime(231,at);filter.frequency.exponentialRampToValueAtTime(104,at+6.6);filter.Q.value=.56;
    g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(.19,at+2.8);g.gain.exponentialRampToValueAtTime(.0001,at+7.5);
    pan.pan.setValueAtTime(-.74,at);pan.pan.linearRampToValueAtTime(.60,at+7.5);
    rumble.connect(filter).connect(g).connect(pan).connect(this.room);
    rumble.start(at);rumble.stop(at+7.55);
    rumble.onended=()=>{rumble.disconnect();filter.disconnect();g.disconnect();pan.disconnect();};
  }

  update(rain:number,dark:number,hour:number){
    const a=this.audio;
    if(!a||a.state!=='running'||a.currentTime-this.lastUpdate<.14)return;
    const at=a.currentTime;this.lastUpdate=at;
    this.rain?.gain.setTargetAtTime(rain*.71,at,.55);
    this.city?.gain.setTargetAtTime(dark*.31,at,1.2);
    const phase=(hour*2.7+.14)%1;
    if(this.ambience&&phase>=.125&&phase<.20&&this.trainPhase<.125&&at-this.lastTrain>20){
      this.lastTrain=at;this.train(at);
    }
    this.trainPhase=phase;
    if(!this.music||!this.pianoInput)return;
    if(this.nextChord<at-.3)this.nextChord=at+.06;
    if(this.nextChord>at+.26)return;
    const starts=[0,.054,.109,beat*.47,beat*1.98];
    chords[this.chord].forEach((midi,i)=>this.note(midi,this.nextChord+starts[i],i===0?.105:.072,phrase*(i===0?1.19:.83)));
    this.chord=(this.chord+1)%chords.length;this.nextChord+=phrase;
  }

  play(type:'tap'|'bite'|'bubble'|'feed'){
    const a=this.audio;if(!a||!this.master||type==='bubble'&&!this.ambience)return;
    const at=a.currentTime;
    if(type==='bite'&&at-this.lastTick<.065)return;
    if(type==='bite')this.lastTick=at;
    const osc=a.createOscillator(),g=a.createGain();
    const [pitch,end,length,volume]=type==='tap'?[172,69,.13,.52]:type==='bite'?[1080,635,.035,.15]:type==='feed'?[535,220,.09,.20]:[460,780,.065,.058];
    osc.type=type==='tap'?'triangle':'sine';osc.frequency.setValueAtTime(pitch,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+length);
    g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(volume,at+.004);
    g.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(g).connect(this.master);osc.start();osc.stop(at+length+.01);
    osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
}
