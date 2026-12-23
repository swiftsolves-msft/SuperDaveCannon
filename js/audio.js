export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const audio = ensure();
    if (audio && audio.state === "suspended") audio.resume();
  }

  function envGain(duration, peak = 1) {
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    g.connect(master);
    return g;
  }

  function tone(freq, duration, type = "sine", peak = 0.7, slideTo = null) {
    if (muted || !ensure()) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    osc.connect(envGain(duration, peak));
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  function noise(duration, peak = 0.5, hp = 400) {
    if (muted || !ensure()) return;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hp;
    src.connect(filter);
    filter.connect(envGain(duration, peak));
    src.start();
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.22;
    },
    isMuted() { return muted; },
    launch() {
      noise(0.28, 0.9, 180);
      tone(90, 0.35, "sawtooth", 0.55, 38);
      tone(180, 0.18, "square", 0.2, 70);
    },
    whoosh() {
      noise(0.45, 0.28, 900);
      tone(420, 0.4, "sine", 0.12, 180);
    },
    thud() {
      noise(0.16, 0.7, 120);
      tone(70, 0.2, "triangle", 0.6, 40);
    },
    bonk() {
      tone(220, 0.12, "square", 0.28, 90);
      noise(0.1, 0.35, 600);
    },
    boing() {
      tone(180, 0.28, "sine", 0.35, 520);
    },
    land() {
      tone(392, 0.12, "triangle", 0.3);
      tone(523, 0.16, "triangle", 0.28);
      tone(659, 0.22, "triangle", 0.26);
    },
    jackpot() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.22, "square", 0.22), i * 90);
      });
      noise(0.4, 0.2, 1200);
    },
    crash() {
      tone(160, 0.35, "sawtooth", 0.3, 50);
      noise(0.3, 0.55, 200);
      setTimeout(() => tone(110, 0.2, "square", 0.18, 60), 80);
    },
    ui() {
      tone(640, 0.08, "triangle", 0.18);
    },
  };
}
