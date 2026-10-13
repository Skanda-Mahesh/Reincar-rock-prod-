// Sound: the header toggle, a live Web Audio soundscape (tanpura drone, sub, heartbeat kick and a few
// tabla accents played "through a wall of amps"), the analysis published on the core `sound` bus, and
// the oscilloscope "hum" in the venue section. Nothing plays until the visitor presses the toggle.
import { reducedMotion, onFrame, sound, visibility, clamp, damp } from './core.mjs';

const AudioContextClass = window.AudioContext || window.webkitAudioContext;

/* ------------------------------------------------------------------------------------------------
   Music. One tanpura cycle is five beats of a 72 bpm heartbeat (about 4.2 s), so the four plucks
   drift against the pulse and land together again on every Pa.
------------------------------------------------------------------------------------------------ */
const BPM = 72;
const BEAT = 60 / BPM;
const CYCLE_BEATS = 5;
const CYCLE = BEAT * CYCLE_BEATS;
const cents = value => 2 ** (value / 1200);
const SA = 138.59;      // C#3
const PA = 103.83;      // G#2
const LOW_SA = 69.30;   // C#2

// Pa, Sa, Sa, low Sa. The two Sa strings are tuned a few cents apart so they beat against each other.
const STRINGS = [
  { freq: PA, beat: 0, pan: -0.5, vel: 0.9, decay: 1.05 },
  { freq: SA * cents(1.8), beat: 1.2, pan: 0.45, vel: 0.84, decay: 1 },
  { freq: SA * cents(-1.8), beat: 2.4, pan: -0.22, vel: 0.84, decay: 1 },
  { freq: LOW_SA, beat: 3.6, pan: 0.18, vel: 1, decay: 1.25 },
];

// Sparse tabla over two cycles (ten beats, the 2+3+2+3 shape of jhaptal): Dhi on sam, Ti on khali.
const TAAL = [
  { beat: 0, type: 'na', vel: 0.8 }, { beat: 0, type: 'ge', vel: 0.9 },
  { beat: 2, type: 'na', vel: 0.45, chance: 0.8 },
  { beat: 5, type: 'tin', vel: 0.6 },
  { beat: 7, type: 'na', vel: 0.5, chance: 0.85 }, { beat: 7, type: 'ge', vel: 0.45, chance: 0.6 },
  { beat: 9.5, type: 'na', vel: 0.3, chance: 0.5 },
];

// Gain staging, calibrated by rendering offline and measuring the output (see verification notes).
export const MIX = {
  body: 0.3, jawari: 1.4, finger: 0.06,
  sub: 0.19, kick: 0.36, click: 0.04, dayan: 0.09, bayan: 0.18, swell: 0.1,
  sat: 0.32, reverb: 0.7, drive: 0.5, out: 0.44,
};

/* ------------------------------------------------------------------------------------------------
   Small Web Audio helpers (factory methods, so older Safari works too).
------------------------------------------------------------------------------------------------ */
function amp(ctx, value) { const node = ctx.createGain(); node.gain.value = value; return node; }
// Automated filter sweeps and pitch glides only need per-block (k-rate) resolution, which is much cheaper.
function kRate(param) { if ('automationRate' in param) param.automationRate = 'k-rate'; return param; }
function biquad(ctx, type, frequency, q = 0.7, gainDb = 0) {
  const node = ctx.createBiquadFilter();
  node.type = type; node.frequency.value = frequency; node.Q.value = q; node.gain.value = gainDb;
  kRate(node.frequency);
  return node;
}
function oscillator(ctx, type, frequency) {
  const node = ctx.createOscillator();
  if (type) node.type = type;
  node.frequency.value = frequency;
  kRate(node.frequency); kRate(node.detune);
  return node;
}
function panner(ctx, value) {
  if (!ctx.createStereoPanner) return amp(ctx, 1);
  const node = ctx.createStereoPanner(); node.pan.value = value; return node;
}
function chain(...nodes) { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; }
// Linear attack to `peak`, then an exponential-style decay with time constant `tau`.
function envelope(param, time, attack, peak, tau) {
  param.setValueAtTime(0, time);
  param.linearRampToValueAtTime(peak, time + attack);
  param.setTargetAtTime(0, time + attack, tau);
}
// Click-free glide from wherever the parameter is now.
function glide(param, value, time, tau) {
  param.cancelScheduledValues(time);
  param.setValueAtTime(param.value, time);
  param.setTargetAtTime(value, time, tau);
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// A plucked-string spectrum: plucked near the bridge (soft comb notches), gently falling harmonics,
// scattered phases so the waveform is rich without being spiky.
function stringWave(ctx, harmonics = 64, pluckAt = 0.12) {
  const real = new Float32Array(harmonics + 1), imag = new Float32Array(harmonics + 1);
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 1; k <= harmonics; k++) {
    const level = Math.abs(Math.sin(Math.PI * k * pluckAt)) ** 0.5 / k ** 0.82;
    const phase = random() * Math.PI * 2;
    real[k] = level * Math.cos(phase);
    imag[k] = level * Math.sin(phase);
  }
  return ctx.createPeriodicWave(real, imag);
}

// Asymmetric tanh: soft, even-harmonic "tube" warmth. Normalised so full scale stays within ±1.
function tubeCurve(drive = 2.4, bias = 0.14, size = 4096) {
  const curve = new Float32Array(size);
  const offset = Math.tanh(drive * bias);
  let peak = 0;
  for (let i = 0; i < size; i++) {
    const x = i / (size - 1) * 2 - 1;
    curve[i] = Math.tanh(drive * (x + bias)) - offset;
    peak = Math.max(peak, Math.abs(curve[i]));
  }
  for (let i = 0; i < size; i++) curve[i] /= peak;
  return curve;
}

// A warm room: a few early reflections, then decorrelated stereo noise that decays over ~3 s and
// darkens as it goes (a one-pole low-pass whose cutoff falls over time, energy-compensated).
function impulse(ctx, seconds = 3.2, tau = 0.43) {
  const rate = ctx.sampleRate, length = Math.floor(rate * seconds), pre = Math.floor(rate * 0.016);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let state = 0;
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / rate;
      const k = 0.06 + 0.88 * Math.exp(-t / 0.9);
      state += k * ((Math.random() * 2 - 1) - state);
      data[i] = state * Math.sqrt((2 - k) / k) * Math.exp(-t / tau) * Math.min(1, t / 0.01);
    }
    for (const [ms, gain] of [[7, 0.5], [13, -0.35], [19, 0.3], [29, -0.25], [41, 0.2]]) {
      const index = pre + Math.floor(rate * (ms + channel * 2.3) / 1000);
      if (index < length) data[index] += gain * (channel ? -1 : 1);
    }
  }
  return buffer;
}

/* ------------------------------------------------------------------------------------------------
   The engine. Works with a live AudioContext or an OfflineAudioContext (used to measure levels).
------------------------------------------------------------------------------------------------ */
export class Drone {
  constructor(ctx, destination = ctx.destination) {
    this.ctx = ctx;
    this.queue = [];     // composed events waiting to be turned into nodes
    this.kicks = [];     // { t, vel } of kicks already scheduled, for the visual bus
    this.plucks = [];    // { t, string } of plucks already scheduled
    this.cycle = 0;
    this.nextCycleAt = 0;
    this.noise = noiseBuffer(ctx, 2);
    this.stringWave = stringWave(ctx);

    // Master: fade gain, rumble filter, headroom, a compressor that only catches peaks (its automatic
    // makeup gain is why there is a pad before it), output trim, analyser.
    this.master = amp(ctx, 0);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.knee.value = 4; limiter.ratio.value = 12;
    limiter.attack.value = 0.003; limiter.release.value = 0.25;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.3;
    this.analyser.minDecibels = -90;
    this.analyser.maxDecibels = -20;
    chain(this.master, biquad(ctx, 'highpass', 24), amp(ctx, MIX.drive), limiter, amp(ctx, MIX.out), this.analyser, destination);

    // "Through a wall of amps": dry, a parallel tube-saturation bus with a cabinet-ish EQ, and a long room.
    // Width comes from the string pans and the decorrelated room, which stays safe on mono phone speakers.
    const dry = chain(amp(ctx, 1), this.master);
    const saturate = ctx.createWaveShaper();
    saturate.curve = tubeCurve();
    saturate.oversample = '4x';
    const satIn = amp(ctx, 1);
    chain(satIn, biquad(ctx, 'highpass', 45), amp(ctx, 2.2), saturate, biquad(ctx, 'highpass', 30),
      biquad(ctx, 'lowpass', 4200, 0.6), biquad(ctx, 'peaking', 1300, 0.9, 2.5), amp(ctx, MIX.sat), this.master);
    const room = ctx.createConvolver();
    room.buffer = impulse(ctx);
    const revIn = amp(ctx, 1);
    chain(revIn, biquad(ctx, 'highpass', 160), room, amp(ctx, MIX.reverb), this.master);
    const bus = (dryLevel, satLevel, revLevel, start = 1) => {
      const node = amp(ctx, start);
      if (dryLevel) node.connect(amp(ctx, dryLevel)).connect(dry);
      if (satLevel) node.connect(amp(ctx, satLevel)).connect(satIn);
      if (revLevel) node.connect(amp(ctx, revLevel)).connect(revIn);
      return node;
    };
    this.buses = {
      tanpura: bus(1, 0.5, 0.6),
      sub: bus(1, 0.6, 0, 0),
      drums: bus(1, 0.45, 0.12),
      swell: bus(0.25, 1, 0.9),
    };
    this.startSub();
  }

  // A warm low Sa under everything: two slowly beating sines an octave below Sa, plus a soft octave.
  startSub() {
    const { ctx } = this;
    const level = amp(ctx, 1);
    const tone = biquad(ctx, 'lowpass', 320, 0.5);
    chain(tone, level, this.buses.sub);
    for (const [freq, type, gain] of [[LOW_SA * cents(-0.9), 'sine', 0.55], [LOW_SA * cents(0.9), 'sine', 0.16], [SA, 'triangle', 0.14]]) {
      const osc = oscillator(ctx, type, freq);
      osc.connect(amp(ctx, gain)).connect(tone);
      osc.start();
    }
    const breath = oscillator(ctx, 'sine', 0.05);
    breath.connect(amp(ctx, 0.14)).connect(level.gain);
    breath.start();
  }

  // Fade in (about 1.5 s); `fresh` restarts the arrangement from the bare drone.
  start(fresh = true) {
    const now = this.ctx.currentTime;
    if (fresh) this.cycle = 0;
    this.queue.length = 0;
    this.nextCycleAt = now + 0.08;
    glide(this.master.gain, 1, now, 0.5);
    glide(this.buses.sub.gain, MIX.sub, now, fresh ? 1.4 : 0.5);
  }

  stop() {
    const now = this.ctx.currentTime;
    this.queue.length = 0;
    glide(this.master.gain, 0, now, 0.28);
    glide(this.buses.sub.gain, 0, now, 0.6);
  }

  // Quick fade before the context is suspended for a hidden tab, and back again.
  duck() { glide(this.master.gain, 0, this.ctx.currentTime, 0.025); }
  unduck() { glide(this.master.gain, 1, this.ctx.currentTime, 0.3); }

  // Lookahead scheduler: compose whole cycles into the queue, create nodes only inside the horizon.
  schedule(horizon) {
    const now = this.ctx.currentTime;
    if (this.nextCycleAt < now - CYCLE) { this.queue.length = 0; this.nextCycleAt = now + 0.05; }
    let composed = false;
    while (this.nextCycleAt < horizon + BEAT) {
      this.compose(this.cycle++, this.nextCycleAt);
      this.nextCycleAt += CYCLE;
      composed = true;
    }
    if (composed) this.queue.sort((a, b) => a.t - b.t);
    while (this.queue.length && this.queue[0].t < horizon) {
      const event = this.queue.shift();
      if (event.t < now - 0.03) continue; // the main thread stalled; drop rather than pile up
      this.play(event, Math.max(event.t, now + 0.005));
    }
    if (this.kicks.length > 64) this.kicks.splice(0, this.kicks.length - 64);
    if (this.plucks.length > 64) this.plucks.splice(0, this.plucks.length - 64);
  }

  compose(cycle, start) {
    const queue = this.queue;
    const jitter = spread => (Math.random() - 0.5) * spread;
    STRINGS.forEach((string, index) => queue.push({
      type: 'pluck', t: start + string.beat * BEAT + (index ? jitter(0.03) : 0), string, index,
      vel: string.vel * (0.93 + Math.random() * 0.12),
    }));
    // Every sixteenth cycle the pulse drops out for a breath, then comes back.
    const breath = cycle > 12 && cycle % 16 === 13;
    if (cycle >= 2 && !breath) {
      for (let beat = 0; beat < CYCLE_BEATS; beat++) {
        const count = (cycle - 2) * CYCLE_BEATS + beat;
        const vel = Math.min(1, 0.28 + count * 0.072); // the heartbeat fades in over two cycles
        const t = start + beat * BEAT;
        queue.push({ type: 'kick', t, vel, dub: false });
        queue.push({ type: 'kick', t: t + 0.27, vel: vel * 0.55, dub: true });
      }
    }
    if (cycle >= 4 && !breath) {
      const offset = cycle % 2 ? 5 : 0;
      const fadeIn = Math.min(1, (cycle - 3) / 3);
      for (const hit of TAAL) {
        const beat = hit.beat - offset;
        if (beat < 0 || beat >= CYCLE_BEATS || (hit.chance && Math.random() > hit.chance)) continue;
        queue.push({ type: hit.type, t: start + beat * BEAT + jitter(0.014), vel: hit.vel * (0.85 + Math.random() * 0.25) * fadeIn });
      }
    }
    // Now and then an amp starts to sing: a slow feedback-like swell on high Sa or Pa.
    if (cycle >= 6 && (cycle - 6) % 4 === 0) queue.push({ type: 'swell', t: start + BEAT * 0.5, freq: (cycle - 6) % 8 ? PA * 2 : SA * 2 });
  }

  play(event, t) {
    switch (event.type) {
      case 'pluck': this.pluck(t, event.string, event.vel); this.plucks.push({ t, string: event.index }); break;
      case 'kick': this.kick(t, event.vel, event.dub); this.kicks.push({ t, vel: event.vel }); break;
      case 'na': this.dayan(t, event.vel, false); break;
      case 'tin': this.dayan(t, event.vel, true); break;
      case 'ge': this.bayan(t, event.vel); break;
      case 'swell': this.swell(t, event.freq); break;
    }
  }

  // Every voice disconnects its nodes once its source has ended.
  retire(source, nodes) { source.onended = () => { for (const node of nodes) node.disconnect(); }; }

  // One tanpura pluck: a rich string through a closing low-pass (the body), plus the jawari, two
  // resonant band-passes that bloom just after the attack and sweep down through the harmonics.
  pluck(t, string, vel) {
    const { ctx } = this;
    const f = string.freq, end = t + 6.5 * string.decay;
    const out = panner(ctx, string.pan);
    out.connect(this.buses.tanpura);
    const strike = amp(ctx, 1);
    const main = oscillator(ctx, null, f), shadow = oscillator(ctx, null, f * cents(0.8 + Math.random() * 0.7));
    main.setPeriodicWave(this.stringWave); shadow.setPeriodicWave(this.stringWave);
    for (const osc of [main, shadow]) { osc.detune.setValueAtTime(8, t); osc.detune.setTargetAtTime(0, t, 0.07); }
    const shadowLevel = amp(ctx, 0.45);
    main.connect(strike);
    shadow.connect(shadowLevel).connect(strike);

    const body = biquad(ctx, 'lowpass', Math.min(6000, f * 30), 0.6);
    body.frequency.setValueAtTime(Math.min(6000, f * 30), t);
    body.frequency.setTargetAtTime(f * 6.5, t + 0.02, 1.3);
    const bodyLevel = amp(ctx, 0);
    envelope(bodyLevel.gain, t, 0.014, MIX.body * vel, 1.2 * string.decay);
    bodyLevel.gain.setTargetAtTime(0, end - 0.45, 0.05);
    chain(strike, body, bodyLevel, out);

    const sweep = 0.92 + Math.random() * 0.16;
    const high = clamp(f * 24, 2100, 3600) * sweep, low = f * 5.5;
    const jawA = biquad(ctx, 'bandpass', high, 5), jawB = biquad(ctx, 'bandpass', high * 1.5, 9);
    jawA.frequency.setValueAtTime(high, t);
    jawA.frequency.exponentialRampToValueAtTime(low, t + 4.2);
    jawB.frequency.setValueAtTime(high * 1.5, t);
    jawB.frequency.exponentialRampToValueAtTime(low * 2.3, t + 5.4);
    const jawBLevel = amp(ctx, 0.6), jawari = amp(ctx, 0);
    const bloom = MIX.jawari * vel, g = jawari.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(bloom * 0.3, t + 0.03);
    g.linearRampToValueAtTime(bloom, t + 0.4);
    g.setTargetAtTime(0, t + 0.4, 1.25 * string.decay);
    g.setTargetAtTime(0, end - 0.45, 0.05);
    strike.connect(jawA).connect(jawari);
    strike.connect(jawB).connect(jawBLevel).connect(jawari);
    jawari.connect(out);

    // The fingertip on the string.
    const finger = ctx.createBufferSource();
    finger.buffer = this.noise;
    const fingerTone = biquad(ctx, 'bandpass', 2400, 0.8), fingerLevel = amp(ctx, 0);
    envelope(fingerLevel.gain, t, 0.002, MIX.finger * vel, 0.01);
    chain(finger, fingerTone, fingerLevel, out);
    finger.start(t, Math.random() * 1.5, 0.08);
    this.retire(finger, [finger, fingerTone, fingerLevel]);

    main.start(t); shadow.start(t);
    main.stop(end); shadow.stop(end);
    this.retire(main, [main, shadow, shadowLevel, strike, body, bodyLevel, jawA, jawB, jawBLevel, jawari, out]);
  }

  // Heartbeat: a soft sine kick with a pitch drop and a short click; the "dub" is lighter and shorter.
  kick(t, vel, dub) {
    const { ctx } = this;
    const end = t + (dub ? 0.8 : 1.1);
    const osc = oscillator(ctx, 'sine', dub ? 132 : 120);
    osc.frequency.setValueAtTime(dub ? 132 : 120, t);
    osc.frequency.exponentialRampToValueAtTime(dub ? 54 : 45, t + (dub ? 0.09 : 0.12));
    const level = amp(ctx, 0);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(MIX.kick * vel, t + 0.004);
    level.gain.setTargetAtTime(0, t + 0.012, dub ? 0.09 : 0.15);
    level.gain.setTargetAtTime(0, end - 0.15, 0.02);
    chain(osc, level, this.buses.drums);
    const click = ctx.createBufferSource();
    click.buffer = this.noise;
    const clickTone = biquad(ctx, 'bandpass', 3000, 0.9), clickLevel = amp(ctx, 0);
    envelope(clickLevel.gain, t, 0.001, MIX.click * vel, 0.006);
    chain(click, clickTone, clickLevel, this.buses.drums);
    click.start(t, Math.random() * 1.5, 0.05);
    this.retire(click, [click, clickTone, clickLevel]);
    osc.start(t); osc.stop(end);
    this.retire(osc, [osc, level]);
  }

  // Dayan (the right-hand drum, tuned to Sa): near-harmonic modes and a slap of noise.
  // "na" is crisp and damped; "tin" rings open.
  dayan(t, vel, open) {
    const { ctx } = this;
    const f = SA * 2, end = t + (open ? 1.6 : 0.8);
    const out = panner(ctx, 0.28);
    out.connect(this.buses.drums);
    const nodes = [out];
    let first = null;
    [[1, 1], [2, 0.55], [3.01, 0.3], [4.02, 0.12]].forEach(([ratio, level]) => {
      const osc = oscillator(ctx, 'sine', f * ratio);
      osc.frequency.setValueAtTime(f * ratio * 1.012, t);
      osc.frequency.setTargetAtTime(f * ratio, t, 0.02);
      const gain = amp(ctx, 0);
      envelope(gain.gain, t, 0.0015, MIX.dayan * vel * level, (open ? 0.22 : 0.07) / Math.sqrt(ratio));
      gain.gain.setTargetAtTime(0, end - 0.12, 0.02);
      chain(osc, gain, out);
      osc.start(t); osc.stop(end);
      nodes.push(osc, gain);
      first ||= osc;
    });
    const slap = ctx.createBufferSource();
    slap.buffer = this.noise;
    const slapTone = biquad(ctx, 'bandpass', 4200, 1.2), slapLevel = amp(ctx, 0);
    envelope(slapLevel.gain, t, 0.0008, MIX.dayan * 0.5 * vel, 0.006);
    chain(slap, slapTone, slapLevel, out);
    slap.start(t, Math.random() * 1.5, 0.04);
    this.retire(slap, [slap, slapTone, slapLevel]);
    this.retire(first, nodes);
  }

  // Bayan (the left-hand bass drum): "ge", whose pitch bends up under the palm.
  bayan(t, vel) {
    const { ctx } = this;
    const end = t + 1.6;
    const out = panner(ctx, -0.2);
    const tone = biquad(ctx, 'lowpass', 600, 0.6);
    chain(tone, out, this.buses.drums);
    const nodes = [out, tone];
    let first = null;
    for (const [ratio, level] of [[1, 1], [2.02, 0.18]]) {
      const osc = oscillator(ctx, 'sine', 78 * ratio);
      osc.frequency.setValueAtTime(78 * ratio, t);
      osc.frequency.setTargetAtTime(108 * ratio, t + 0.03, 0.12);
      const gain = amp(ctx, 0);
      envelope(gain.gain, t, 0.006, MIX.bayan * vel * level, 0.3);
      gain.gain.setTargetAtTime(0, end - 0.2, 0.03);
      chain(osc, gain, tone);
      osc.start(t); osc.stop(end);
      nodes.push(osc, gain);
      first ||= osc;
    }
    this.retire(first, nodes);
  }

  // Amp feedback: a slow swell that picks up vibrato, then dies into the room.
  swell(t, freq) {
    const { ctx } = this;
    const end = t + 10.5;
    const out = panner(ctx, (Math.random() - 0.5) * 0.7);
    const tone = biquad(ctx, 'lowpass', 1500, 0.7);
    const level = amp(ctx, 0);
    level.gain.setValueAtTime(0, t);
    level.gain.setTargetAtTime(MIX.swell, t, 1.1);
    level.gain.setTargetAtTime(0, t + 4.8, 1);
    level.gain.setTargetAtTime(0, end - 0.4, 0.05);
    chain(tone, level, out, this.buses.swell);
    const vibrato = oscillator(ctx, 'sine', 5.2);
    const depth = amp(ctx, 0);
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + 2.4);
    depth.gain.linearRampToValueAtTime(9, t + 4.5);
    vibrato.connect(depth);
    const nodes = [out, tone, level, vibrato, depth];
    for (const [type, ratio, gain] of [['triangle', 1, 1], ['sawtooth', cents(4), 0.18]]) {
      const osc = oscillator(ctx, type, freq * ratio);
      depth.connect(osc.detune);
      const g = amp(ctx, gain);
      chain(osc, g, tone);
      osc.start(t); osc.stop(end);
      nodes.push(osc, g);
    }
    vibrato.start(t); vibrato.stop(end);
    this.retire(vibrato, nodes);
  }
}

/* ------------------------------------------------------------------------------------------------
   Toggle, lifecycle and the analysis bus.
------------------------------------------------------------------------------------------------ */
const slot = document.querySelector('.sound-slot');
const button = slot?.querySelector('.sound-toggle');
const hint = slot?.querySelector('.sound-hint');
const bars = button ? [...button.querySelectorAll('.sound-eq i')] : [];
const hum = document.querySelector('.hum-slot .hum');
const humStrings = hum ? [...hum.querySelectorAll('.hum-strings span')] : [];

// Normalisation for sound.level (RMS in dBFS) and sound.bass (analyser bytes), from measurements.
// Measured output: RMS sits around -24..-20 dBFS (kicks reach -18); the 30-160 Hz band averages
// 0.5-0.62 between kicks and 0.7-0.74 on them.
const LEVEL_DB = { floor: -30, range: 16 };
const BASS = { from: 30, to: 160, floor: 0.48, range: 0.3 };
const BANDS = [[40, 110], [110, 300], [300, 900], [900, 2400], [2400, 7000]];
const BAND_FLOOR = [0.64, 0.41, 0.3, 0.25, 0.07];
const BAND_RANGE = 0.2;

let ctx = null, engine = null, enabled = false;
let schedulerTimer = 0, suspendTimer = 0, offAt = -Infinity, stopBus = null;
let wave = null, spectrum = null, binHz = 1;
let level = 0, bass = 0, kick = 0;
const barLevels = BANDS.map(() => 0), lit = humStrings.map(() => 0);

// Read-only handle for debugging in the console: the live AudioContext and engine (null until first press).
export function audioDebug() { return { ctx, engine, enabled }; }

if (button && AudioContextClass) {
  button.hidden = false;
  if (hint) hint.hidden = false;
  button.addEventListener('click', toggle);
  hint?.addEventListener('click', toggle);
  document.addEventListener('visibilitychange', onVisibility);
}

function toggle() { if (enabled) turnOff(); else turnOn(); }

function turnOn() {
  if (!ctx) {
    try {
      ctx = new AudioContextClass({ latencyHint: 'playback' });
      engine = new Drone(ctx);
    } catch (error) {
      console.error('[sound]', error);
      ctx = engine = null;
      return;
    }
    wave = new Float32Array(engine.analyser.fftSize);
    spectrum = new Uint8Array(engine.analyser.frequencyBinCount);
    binHz = ctx.sampleRate / engine.analyser.fftSize;
  }
  enabled = true;
  clearTimeout(suspendTimer);
  if (ctx.state !== 'running') ctx.resume().catch(error => console.error('[sound]', error));
  engine.start(performance.now() - offAt > 30000);
  startScheduler();
  reflect();
  startBus();
}

function turnOff() {
  enabled = false;
  offAt = performance.now();
  engine.stop();
  stopScheduler();
  reflect();
  clearTimeout(suspendTimer);
  suspendTimer = setTimeout(() => { if (!enabled && ctx.state === 'running') ctx.suspend(); }, 1700);
}

function onVisibility() {
  if (!ctx || !enabled) return;
  clearTimeout(suspendTimer);
  if (document.hidden) {
    engine.duck();
    stopScheduler();
    suspendTimer = setTimeout(() => { if (document.hidden && ctx.state === 'running') ctx.suspend(); }, 150);
  } else {
    if (ctx.state !== 'running') ctx.resume().catch(error => console.error('[sound]', error));
    engine.unduck();
    startScheduler();
    startBus();
  }
}

function startScheduler() {
  if (schedulerTimer) return;
  const tick = () => engine.schedule(ctx.currentTime + 0.3);
  tick();
  schedulerTimer = setInterval(tick, 50);
}
function stopScheduler() { clearInterval(schedulerTimer); schedulerTimer = 0; }

function reflect() {
  button.setAttribute('aria-pressed', String(enabled));
  slot.dataset.sound = enabled ? 'on' : 'off';
  if (hum) hum.dataset.sound = enabled ? 'on' : 'off';
  sound.enabled = enabled;
  sound.dispatchEvent(new Event('change'));
}

function startBus() { if (!stopBus) stopBus = onFrame(busFrame); }

function bandAverage(from, to) {
  const start = Math.max(1, Math.round(from / binHz)), stop = Math.max(start + 1, Math.round(to / binHz));
  let sum = 0;
  for (let i = start; i < stop; i++) sum += spectrum[i];
  return sum / (stop - start) / 255;
}

function busFrame(time, dt) {
  const live = ctx.state === 'running';
  let levelTarget = 0, bassTarget = 0;
  // Decay first, so the frame in which a kick or pluck is heard publishes it at full strength.
  kick *= Math.exp(-dt / 0.075);
  for (let i = 0; i < lit.length; i++) lit[i] *= Math.exp(-dt / 0.55);
  if (live) {
    engine.analyser.getFloatTimeDomainData(wave);
    engine.analyser.getByteFrequencyData(spectrum);
    let sum = 0;
    for (let i = 0; i < wave.length; i++) sum += wave[i] * wave[i];
    const db = 20 * Math.log10(Math.sqrt(sum / wave.length) + 1e-9);
    levelTarget = clamp((db - LEVEL_DB.floor) / LEVEL_DB.range);
    bassTarget = clamp((bandAverage(BASS.from, BASS.to) - BASS.floor) / BASS.range);
    sound.waveform = wave;
    // Fire visual events when the scheduled sound actually reaches the speakers.
    const heard = ctx.currentTime - Math.min(0.15, ctx.outputLatency || ctx.baseLatency || 0);
    while (engine.kicks.length && engine.kicks[0].t <= heard) kick = Math.max(kick, engine.kicks.shift().vel);
    while (engine.plucks.length && engine.plucks[0].t <= heard) lit[engine.plucks.shift().string] = 1;
  }
  level = damp(level, levelTarget, levelTarget > level ? 18 : 6, dt);
  bass = damp(bass, bassTarget, bassTarget > bass ? 24 : 7, dt);
  sound.level = level;
  sound.bass = bass;
  sound.kick = kick;

  const still = reducedMotion.matches;
  if (!still) {
    bars.forEach((bar, i) => {
      const target = live ? clamp((bandAverage(...BANDS[i]) - BAND_FLOOR[i]) / BAND_RANGE + (i < 2 ? kick * 0.3 : 0)) * clamp(level * 2.5) : 0;
      barLevels[i] = damp(barLevels[i], target, target > barLevels[i] ? 30 : 9, dt);
      bar.style.transform = `scaleY(${(0.14 + 0.86 * barLevels[i]).toFixed(3)})`;
    });
    humStrings.forEach((span, i) => span.style.setProperty('--lit', lit[i].toFixed(3)));
  }
  button.style.setProperty('--lvl', still ? (enabled ? '0.6' : '0') : level.toFixed(3));
  button.style.setProperty('--kick', still ? '0' : kick.toFixed(3));
  hum?.style.setProperty('--lvl', still ? (enabled ? '0.6' : '0') : level.toFixed(3));

  // Once off and quiet, zero everything and stop writing.
  if (!enabled && level < 0.002 && bass < 0.002 && kick < 0.002) {
    sound.level = sound.bass = sound.kick = level = bass = kick = 0;
    sound.waveform = null;
    barLevels.fill(0);
    lit.fill(0);
    for (const bar of bars) bar.style.removeProperty('transform');
    for (const span of humStrings) span.style.removeProperty('--lit');
    button.style.removeProperty('--lvl');
    button.style.removeProperty('--kick');
    hum?.style.removeProperty('--lvl');
    stopBus();
    stopBus = null;
  }
}

/* ------------------------------------------------------------------------------------------------
   The hum: a string-like oscilloscope. Live waveform as a glowing ember line with afterglow when
   sound is on; a slow, faint standing wave when off; one static line under reduced motion.
------------------------------------------------------------------------------------------------ */
function initScope() {
  const canvas = document.querySelector('.hum-slot .hum-scope');
  const g = canvas?.getContext('2d');
  if (!g) return;
  const view = visibility(canvas);
  const SPAN = 1024;
  let width = 0, height = 0, dpr = 1, mix = 0, gain = 3, lastKick = 0, staticDrawn = false, points = new Float32Array(0);
  const sparks = [];

  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = box.width; height = box.height;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    staticDrawn = false;
    if (reducedMotion.matches) drawStatic();
  }

  // Idle string: a slow standing wave, pinned at both ends like a string between nut and bridge.
  function idleAt(u, t) {
    return (Math.sin(u * Math.PI * 3 - t * 0.9) * 0.55 + Math.sin(u * Math.PI * 6.4 + t * 1.3) * 0.18) * (0.65 + 0.35 * Math.sin(t * 0.4)) * 0.16;
  }

  function trace(count, valueAt) {
    if (points.length !== count) points = new Float32Array(count);
    const mid = height / 2, reach = height * 0.42;
    g.beginPath();
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const y = mid - valueAt(u) * reach * Math.sin(Math.PI * u) ** 0.65;
      points[i] = y;
      if (i) g.lineTo(u * width, y); else g.moveTo(0, y);
    }
  }

  function stroke(heat, kickGlow, thick) {
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = `rgba(255,106,31,${(0.05 + 0.12 * heat + 0.12 * kickGlow).toFixed(3)})`;
    g.lineWidth = 7 + thick * 6;
    g.stroke();
    g.strokeStyle = `rgba(255,120,40,${(0.18 + 0.36 * heat).toFixed(3)})`;
    g.lineWidth = 2.4;
    g.stroke();
    g.strokeStyle = `rgba(255,${Math.round(196 + 30 * heat)},${Math.round(130 + 50 * heat)},${(0.35 + 0.6 * heat).toFixed(3)})`;
    g.lineWidth = 1.1;
    g.stroke();
  }

  function drawStatic() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    trace(Math.round(clamp(width / 3, 60, 420)), u => idleAt(u, 2.2));
    stroke(0.15, 0, 0);
    staticDrawn = true;
  }

  // Size the canvas only after every helper above exists (resize() draws the static line under reduced motion).
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else addEventListener('resize', resize);
  resize();

  onFrame((t, dt) => {
    if (reducedMotion.matches) { if (!staticDrawn) drawStatic(); return; }
    if (!view.visible || !width) return;
    staticDrawn = false;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const data = sound.waveform;
    const live = !!data && (sound.enabled || sound.level > 0.01);
    mix = damp(mix, live ? 1 : 0, 2.5, dt);

    // Afterglow: fade what is already there instead of clearing it.
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = `rgba(0,0,0,${(1 - Math.exp(-dt * (9 + 5 * (1 - mix)))).toFixed(3)})`;
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = 'source-over';

    let start = 0;
    if (live) {
      // Trigger on a rising zero crossing so the trace holds still like a real scope.
      const limit = data.length - SPAN;
      for (let i = 1; i < limit; i++) if (data[i - 1] < 0 && data[i] >= 0) { start = i; break; }
      let peak = 0;
      for (let i = start; i < start + SPAN; i += 3) peak = Math.max(peak, Math.abs(data[i]));
      const want = Math.min(14, 0.9 / Math.max(peak, 0.01));
      gain = damp(gain, want, want < gain ? 10 : 1.2, dt);
    }
    const loud = sound.level;
    trace(Math.round(clamp(width / 3, 60, 420)), u => {
      const idle = idleAt(u, t) * (1 - mix);
      if (!live) return idle;
      const sample = data[start + Math.floor(u * (SPAN - 1))] * gain * (0.35 + 0.65 * loud);
      return idle + clamp(sample, -1.15, 1.15) * mix;
    });
    stroke(mix * (0.45 + 0.55 * loud), sound.kick * mix, sound.bass * mix);

    // Embers thrown off the string on each heartbeat.
    if (sound.kick > lastKick + 0.25 && mix > 0.5 && points.length) {
      const count = Math.round(3 + 7 * sound.kick);
      for (let i = 0; i < count && sparks.length < 90; i++) {
        const u = 0.08 + Math.random() * 0.84;
        sparks.push({ x: u * width, y: points[Math.floor(u * (points.length - 1))], vx: (Math.random() - 0.5) * 40, vy: -(35 + Math.random() * 85), life: 1, rate: 0.7 + Math.random() * 0.9, size: 1 + Math.random() * 1.4, seed: Math.random() * 6 });
      }
    }
    lastKick = sound.kick;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt * s.rate;
      if (s.life <= 0 || s.y < -4) { sparks.splice(i, 1); continue; }
      s.vx += Math.sin(t * 3 + s.seed) * 30 * dt;
      s.vy *= Math.exp(-dt * 1.1);
      s.x += s.vx * dt; s.y += s.vy * dt;
      g.fillStyle = `rgba(255,${Math.round(110 + 110 * s.life)},${Math.round(40 + 60 * s.life)},${s.life.toFixed(3)})`;
      g.fillRect(s.x, s.y, s.size, s.size);
    }
  });
}

initScope();
