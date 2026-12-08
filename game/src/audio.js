// Every sound is synthesised here with WebAudio: a kick thump, the referee's whistle, a crowd swell on a goal, a click for the menus. No audio files.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  /** Create the audio context on first use (browsers want a key press first) and resume it if suspended. */
  function wake() {
    if (!context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  /** One enveloped oscillator, sliding from `from` to `to` hertz. */
  function tone(from, to, seconds, type, gain, delay = 0) {
    if (!context || muted) return;
    const t0 = context.currentTime + delay;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.03);
  }

  /** A burst of band-passed noise; `swell` rises and falls like a crowd instead of a thud. */
  function hiss(seconds, gain, frequency, q, delay = 0, swell = false) {
    if (!context || muted) return;
    const t0 = context.currentTime + delay;
    const frames = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const amp = context.createGain();
    if (swell) {
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + seconds * 0.25);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    } else {
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    }
    source.connect(filter).connect(amp).connect(master);
    source.start(t0);
    source.stop(t0 + seconds + 0.05);
  }

  const sounds = {
    kick(power = 0.5) {
      tone(170, 46, 0.12, 'sine', 0.5 + power * 0.3);
      hiss(0.05, 0.22, 1800, 0.8);
    },
    pickup() {
      tone(240, 120, 0.05, 'sine', 0.2);
    },
    whistle(kind) {
      const blasts = kind === 'fulltime' ? [[0, 0.26], [0.34, 0.26], [0.68, 0.7]] : [[0, 0.36]];
      for (const [delay, seconds] of blasts) {
        tone(2100, 2100, seconds, 'square', 0.15, delay);
        tone(2380, 2380, seconds, 'sine', 0.14, delay);
      }
    },
    goal() {
      hiss(2.4, 0.5, 900, 0.6, 0, true);
      tone(520, 780, 0.3, 'triangle', 0.2);
      tone(780, 1040, 0.36, 'triangle', 0.2, 0.16);
    },
    post() {
      tone(880, 520, 0.16, 'triangle', 0.35);
    },
    save() {
      hiss(0.12, 0.4, 400, 0.7);
      tone(160, 90, 0.1, 'sine', 0.3);
    },
    block() {
      tone(200, 110, 0.07, 'sine', 0.3);
    },
    steal() {
      tone(300, 180, 0.08, 'triangle', 0.25);
    },
    dive() {
      hiss(0.18, 0.2, 700, 0.9);
    },
    throwin() {
      tone(620, 620, 0.05, 'triangle', 0.2);
    },
    click() {
      tone(660, 660, 0.045, 'triangle', 0.22);
    },
  };

  return {
    /** Call from a key press so the browser lets the audio start. */
    unlock: wake,
    /** Play the sound for a match event; unknown events are ignored. */
    handle(type, data) {
      wake();
      const sound = sounds[type];
      if (sound) sound(data);
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.55;
    },
  };
}
