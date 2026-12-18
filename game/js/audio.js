// EMBERWEAVE sound: every effect is synthesised with WebAudio at play time.
// No audio files, no network. The context is created on the first user gesture.
"use strict";

const Sound = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // One enveloped oscillator note. type: sine/triangle/square/sawtooth.
  function tone(freq, dur, { type = "sine", gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Filtered noise burst, for card slaps and impacts.
  function noise(dur, { gain = 0.12, freq = 1400, delay = 0 } = {}) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const amp = ac.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start(t0);
  }

  return {
    get muted() { return muted; },
    toggle() { muted = !muted; return muted; },
    unlock() { ensure(); },
    deal() { noise(0.09, { gain: 0.05, freq: 2600 }); },
    play() { noise(0.12, { gain: 0.1, freq: 1800 }); tone(330, 0.1, { type: "triangle", gain: 0.07 }); },
    hit(big) {
      noise(0.16, { gain: big ? 0.22 : 0.13, freq: 700 });
      tone(big ? 90 : 120, 0.22, { type: "sine", gain: 0.22, slide: -50 });
    },
    shield() { tone(520, 0.16, { type: "triangle", gain: 0.1, slide: 160 }); },
    heal() { tone(523, 0.18, { gain: 0.09 }); tone(784, 0.24, { gain: 0.09, delay: 0.09 }); },
    smolder() { noise(0.3, { gain: 0.06, freq: 3200 }); },
    // The weave chime climbs a pentatonic ladder as the chain grows.
    chain(n) {
      const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319];
      tone(scale[Math.min(n, scale.length - 1)], 0.28, { type: "triangle", gain: 0.14 });
      tone(scale[Math.min(n, scale.length - 1)] * 2, 0.2, { gain: 0.05, delay: 0.03 });
    },
    grandWeave() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: "triangle", gain: 0.14, delay: i * 0.07 })); },
    denied() { tone(160, 0.14, { type: "square", gain: 0.05, slide: -40 }); },
    turn() { tone(392, 0.12, { type: "triangle", gain: 0.08 }); },
    victory() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.55, { type: "triangle", gain: 0.15, delay: i * 0.13 })); },
    defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, { type: "sine", gain: 0.14, delay: i * 0.18 })); },
  };
})();
