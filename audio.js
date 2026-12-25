// Original synthesized soundtrack. The arrangement grows as the fleets shrink.
const SeaAudio = (() => {
  let ctx, master, musicBus, timer, next=0, step=0, music=false, effects=true, volume=.45, intensity=0;
  const resultSounds={win:new Audio('/victory.mp3'),lose:new Audio('/defeat.mp3')};
  for(const audio of Object.values(resultSounds)){audio.preload='auto';audio.volume=.78;}
  const roots=[38,34,36,33];
  const melody=[0,7,12,10,7,3, 0,7,15,12,10,7, 0,5,12,8,7,5, -2,5,10,7,3,0];
  const hz=n=>440*Math.pow(2,(n-69)/12);
  function init() {
    if(!ctx) {
      const AudioContext=window.AudioContext||window.webkitAudioContext;
      if(!AudioContext) return false;
      ctx=new AudioContext();master=ctx.createGain();master.gain.value=volume*.65;master.connect(ctx.destination);
      musicBus=ctx.createGain();musicBus.gain.value=.5;musicBus.connect(master);
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    return true;
  }
  function tone(t,f,d,type,amp,bus,end=f,cutoff=1600,attack=.015) {
    const o=ctx.createOscillator(), g=ctx.createGain(), filter=ctx.createBiquadFilter();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+d);
    filter.type='lowpass';filter.frequency.value=cutoff;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+attack);
    g.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(filter);filter.connect(g);g.connect(bus);o.start(t);o.stop(t+d+.03);
  }
  function noise(t,d,amp,bus,f) {
    const buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*d),ctx.sampleRate), data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*(1-i/data.length);
    const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), g=ctx.createGain();
    src.buffer=buf;filter.type='lowpass';filter.frequency.value=f;
    g.gain.setValueAtTime(amp,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    src.connect(filter);filter.connect(g);g.connect(bus);src.start(t);
  }
  function pluck(t,n,amp,bus) {
    tone(t,hz(n),.32,'triangle',amp,bus);
    tone(t,hz(n+12),.12,'sine',amp*.24,bus);
  }
  function schedule() {
    if(!music || !ctx) return;
    if(next<ctx.currentTime) next=ctx.currentTime+.04;
    while(next<ctx.currentTime+.2) {
      const t=next, beat=step%6, bar=Math.floor(step/6), root=roots[bar%4];
      const n=root+melody[(bar%4)*6+beat];
      // Slow, sustained chords and distant bell notes establish the mood.
      if(beat===0) {
        tone(t,hz(root-12),2.1,'sine',.16,musicBus);
        tone(t,hz(root+7),1.7,'triangle',.045,musicBus,hz(root+7),1100,.35);
        tone(t,hz(root+12),1.5,'sine',.035,musicBus,hz(root+12),1100,.3);
      }
      if(intensity===0) {
        if(beat===0 || beat===4) pluck(t,n+12,.045,musicBus);
      } else {
        if(beat===0 || beat===3) {
          tone(t,hz(root),.34,'triangle',.13,musicBus);
          tone(t,95,.18,'sine',.16,musicBus,35);
        }
        if(beat===0 || beat===2 || beat===4) pluck(t,n+12,.055,musicBus);
        if(intensity>=2) {
          tone(t,hz(root+[0,7,12,7,0,7][beat]),.2,'sawtooth',.09,musicBus,undefined,750);
          if(beat===2 || beat===5) noise(t,.11,.08,musicBus,1800);
          if(beat===1 || beat===4) pluck(t,n+19,.055,musicBus);
        }
        if(intensity>=3) {
          // A fast rolling rhythm and higher melody evoke a pirate adventure.
          pluck(t,n+12,.09,musicBus);
          tone(t,hz(n+7),.18,'triangle',.065,musicBus);
          noise(t,.055,.045,musicBus,3200);
          if(beat===0 || beat===3) tone(t,135,.19,'sine',.24,musicBus,36);
          if(beat===5) {pluck(t+.07,n+14,.06,musicBus);noise(t+.07,.08,.07,musicBus,2100);}
        }
      }
      next+=60/[78,88,102,120][intensity]/2;
      step=(step+1)%96;
    }
  }
  return {
    unlock(){try{init();}catch{}},
    setIntensity(level){intensity=Math.max(0,Math.min(3,level));},
    setMusic(on){music=on;if(on && init()){musicBus.gain.setTargetAtTime(.5,ctx.currentTime,.04);next=ctx.currentTime+.04;step=0;clearInterval(timer);schedule();timer=setInterval(schedule,80);}
      else {clearInterval(timer);if(musicBus && ctx) musicBus.gain.setTargetAtTime(.0001,ctx.currentTime,.04);}},
    setEffects(on){effects=on;},
    playResult(won){if(!effects)return;const audio=resultSounds[won?'win':'lose'];audio.currentTime=0;audio.play().catch(()=>{});},
    setVolume(v){volume=v;if(master) master.gain.setTargetAtTime(volume*.65,ctx.currentTime,.05);},
    play(kind){
      if(!effects || !ctx || ctx.state!=='running') return;
      const t=ctx.currentTime+.01;
      if(kind==='hit'){
        tone(t,260,.18,'triangle',.32,master,75);
        noise(t,.22,.28,master,1100);noise(t+.06,.26,.12,master,2100);
      }
      if(kind==='sunk'){
        noise(t,.55,.4,master,750);tone(t,190,.5,'sine',.32,master,38);
        tone(t+.12,115,.4,'triangle',.2,master,48);noise(t+.22,.45,.16,master,1600);
        tone(t+.34,330,.3,'sine',.07,master,165);
      }
      if(kind==='miss') {noise(t,.18,.12,master,1600);tone(t,620,.1,'sine',.035,master,260);}
    }
  };
})();
