// Original, synthesized soundtrack and game sounds. No audio downloads required.
const SeaAudio = (() => {
  let ctx, master, musicBus, timer, next=0, step=0, music=false, effects=true, volume=.45;
  const notes=[38,38,41,38,36,36,40,36,34,34,38,34,33,33,36,33];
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
  function tone(t,f,d,type,amp,bus,end=f) {
    const o=ctx.createOscillator(), g=ctx.createGain(), filter=ctx.createBiquadFilter();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+d);
    filter.type='lowpass';filter.frequency.value=type==='sawtooth'?650:1800;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.015);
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
  function schedule() {
    if(!music || !ctx) return;
    if(next<ctx.currentTime) next=ctx.currentTime+.04;
    while(next<ctx.currentTime+.2) {
      const n=notes[step%16], t=next;
      tone(t,hz(n),.24,'sawtooth',.16,musicBus);
      if(step%2===0) tone(t,hz(n+12+[0,7,3,7][Math.floor(step/2)%4]),.22,'triangle',.065,musicBus);
      if(step%4===0) tone(t,110,.18,'sine',.22,musicBus,38);
      if(step%2===1) noise(t,.065,.045,musicBus,1100);
      if(step%8===0) tone(t,hz(n-12),.65,'sine',.16,musicBus);
      next+=60/108/2;step=(step+1)%64;
    }
  }
  return {
    unlock(){try{init();}catch{}},
    setMusic(on){music=on;if(on && init()){musicBus.gain.setTargetAtTime(.5,ctx.currentTime,.04);next=ctx.currentTime+.04;step=0;clearInterval(timer);schedule();timer=setInterval(schedule,80);}
      else {clearInterval(timer);if(musicBus && ctx) {musicBus.gain.setTargetAtTime(.0001,ctx.currentTime,.04);}}},
    setEffects(on){effects=on;},
    setVolume(v){volume=v;if(master) master.gain.setTargetAtTime(volume*.65,ctx.currentTime,.05);},
    play(kind){
      if(!effects || !ctx || ctx.state!=='running') return;
      const t=ctx.currentTime+.01;
      if(kind==='hit'){tone(t,230,.22,'triangle',.35,master,72);noise(t,.24,.3,master,950);}
      if(kind==='sunk'){noise(t,.45,.32,master,800);tone(t,180,.4,'sine',.3,master,45);tone(t+.15,110,.32,'triangle',.16,master,55);}
      if(kind==='miss') noise(t,.14,.12,master,1600);
    }
  };
})();
