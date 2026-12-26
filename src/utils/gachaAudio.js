// Acoustic Gufeng Web Audio Engine for Thịnh Yến Hợp Bích Gacha & Chest Opening
// - Master Compressor + Synthetic Hall/Lake Convolver Reverb (pre-warmed once)
// - Acoustic plucked Guzheng, Jade Bell, Bronze Gong, Wood/Metal Chest Rattle, Warm Strings Pad
// - Visual-driven ChestAudioController (charging, burst, no-spoiler shaking, tier upgrade, lid open)
// - Optional AudioBuffer sample hook for future studio sample drop-in

const busCache = new WeakMap();
let hextechPackPromise = null;
let chargeRiserB64Promise = null;

function fetchChargeRiserRaw() {
  if (!chargeRiserB64Promise) {
    chargeRiserB64Promise = import('./chargeRiserData.js')
      .then((mod) => ({
        charge_riser: mod?.CHARGE_RISER_B64 || null,
        charge_riser_peak: mod?.CHARGE_RISER_PEAK_B64 || null,
      }))
      .catch(() => null);
  }
  return chargeRiserB64Promise;
}

function hydrateChargeRiserForBus(bus) {
  if (!bus || bus.chargeRiserHydrated) return;
  bus.chargeRiserHydrated = true;
  fetchChargeRiserRaw()
    .then((pack) => {
      if (!pack) return;
      Object.entries(pack).forEach(([key, b64]) => {
        if (!b64 || bus.samples.has(key)) return;
        try {
          const arrayBuf = base64ToArrayBuffer(b64);
          bus.ctx
            .decodeAudioData(arrayBuf)
            .then((decoded) => {
              if (decoded && !bus.samples.has(key)) {
                bus.samples.set(key, decoded);
              }
            })
            .catch(() => {});
        } catch {
          // Ignore malformed sample payload
        }
      });
    })
    .catch(() => {});
}

function base64ToArrayBuffer(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function loadHextechSfxPack() {
  if (!hextechPackPromise) {
    hextechPackPromise = import('./hextechSfxData.js')
      .then((mod) => ({
        ...(mod?.HEXTECH_CHEST_OPEN_B64 || {}),
        ...(mod?.KABUKI_CHEST_SFX_B64 || {}),
      }))
      .catch(() => null);
  }
  return hextechPackPromise;
}

function prefetchHextechChestSamples() {
  loadHextechSfxPack();
}

function hydrateHextechSamplesForBus(bus) {
  if (!bus || bus.hextechHydrated) return;
  bus.hextechHydrated = true;
  loadHextechSfxPack()
    .then((pack) => {
      if (!pack) return;
      Object.entries(pack).forEach(([key, b64]) => {
        if (!b64 || bus.samples.has(key)) return;
        try {
          const arrayBuf = base64ToArrayBuffer(b64);
          bus.ctx
            .decodeAudioData(arrayBuf)
            .then((decoded) => {
              if (!decoded) return;
              if (!bus.samples.has(key)) {
                bus.samples.set(key, decoded);
              }
              if (key === 'lidOpen_tier1' && !bus.samples.has('lidOpen')) {
                bus.samples.set('lidOpen', decoded);
              }
            })
            .catch(() => {});
        } catch {
          // Ignore malformed sample payload
        }
      });
    })
    .catch(() => {});
}

// D Major Pentatonic scale frequencies (Cung - Thương - Giốc - Chủy - Vũ)
const PENTATONIC = {
  D2: 73.42,
  A2: 110.0,
  D3: 146.83,
  E3: 164.81,
  Fs3: 185.0,
  A3: 220.0,
  B3: 246.94,
  Cs4: 277.18,
  D4: 293.66,
  E4: 329.63,
  Fs4: 369.99,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
  E5: 659.25,
  Fs5: 739.99,
  A5: 880.0,
  B5: 987.77,
  D6: 1174.66,
  E6: 1318.51,
  Fs6: 1479.98,
};

function normalizeTierKey(rarity) {
  const keyMap = { common: 'tier1', epic: 'tier3', legendary: 'tier4' };
  const raw = String(rarity || 'tier1').toLowerCase();
  return keyMap[raw] || (['tier1', 'tier2', 'tier3', 'tier4'].includes(raw) ? raw : 'tier1');
}

function createAudioContext(audioCtxRef, allowResume = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx({ latencyHint: 'interactive' });
    }
    const ctx = audioCtxRef.current;
    if (allowResume && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

function buildWhiteNoiseBuffer(ctx, durationSec = 1.5) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function buildPinkNoiseBuffer(ctx, durationSec = 2.6) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Paul Kellet pink noise approximation (warm natural wind/water texture)
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const out = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    data[i] = Math.max(-1, Math.min(1, out));
  }
  return buffer;
}

function buildImpulseResponse(ctx, durationSec = 1.85, decay = 2.75) {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * durationSec));
  const impulse = ctx.createBuffer(2, length, rate);

  // Subtle early reflections (wooden pavilion over moonlit lake)
  const earlyTaps = [
    { ms: 16, amp: 0.22 },
    { ms: 34, amp: 0.16 },
    { ms: 58, amp: 0.11 },
  ];

  for (let ch = 0; ch < 2; ch += 1) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      // Gentle damping filter so reverb tail sounds warm instead of fizzy
      const raw = (Math.random() * 2 - 1) * env;
      lp = lp * 0.58 + raw * 0.42;
      channelData[i] = lp * (ch === 0 ? 0.95 : 1.0);
    }
    earlyTaps.forEach((tap, idx) => {
      const offset = Math.floor(((tap.ms + (ch === 1 ? 3.5 + idx : 0)) / 1000) * rate);
      if (offset < length) {
        channelData[offset] += (ch === 0 ? 1 : -1) * tap.amp;
      }
    });
  }
  return impulse;
}

function createSoftDriveCurve(amount = 1.8, samples = 256) {
  const curve = new Float32Array(samples);
  const norm = Math.tanh(amount);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * amount) / norm;
  }
  return curve;
}

function getAudioBus(audioCtxRef, allowResume = true) {
  const ctx = createAudioContext(audioCtxRef, allowResume);
  if (!ctx) return null;

  let bus = busCache.get(ctx);
  if (bus) return bus;

  try {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.16, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.92, ctx.currentTime);

    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(1.0, ctx.currentTime);

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(1.0, ctx.currentTime);

    const convolver = ctx.createConvolver();
    convolver.buffer = buildImpulseResponse(ctx, 1.85, 2.75);

    const reverbTone = ctx.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.setValueAtTime(4200, ctx.currentTime);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.36, ctx.currentTime);

    dryBus.connect(compressor);
    reverbSend.connect(convolver);
    convolver.connect(reverbTone);
    reverbTone.connect(wetGain);
    wetGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    bus = {
      ctx,
      dryBus,
      reverbSend,
      masterGain,
      whiteNoise: buildWhiteNoiseBuffer(ctx, 1.5),
      pinkNoise: buildPinkNoiseBuffer(ctx, 2.6),
      bassCurve: createSoftDriveCurve(1.8),
      samples: new Map(),
      hextechHydrated: false,
      chargeRiserHydrated: false,
    };
    busCache.set(ctx, bus);
    hydrateHextechSamplesForBus(bus);
    hydrateChargeRiserForBus(bus);
    return bus;
  } catch {
    return null;
  }
}

/**
 * Preload the trimmed chest charge riser MP3 into memory immediately on page mount
 * so holding the chest plays with 0ms latency even on low-end devices.
 */
export function preloadChestChargeRiser(audioCtxRef = null) {
  fetchChargeRiserRaw();
  if (audioCtxRef?.current) {
    const bus = getAudioBus(audioCtxRef, false);
    if (bus) hydrateChargeRiserForBus(bus);
  }
}

/**
 * Pre-warm AudioContext, Noise Buffers & Convolver Impulse Response on first user gesture
 * so the first chest hold/open frame has zero buffer allocation jitter.
 */
export function prewarmGachaAudio(audioCtxRef) {
  fetchChargeRiserRaw();
  return Boolean(getAudioBus(audioCtxRef, true));
}

/**
 * Optional hook to register studio audio samples (e.g. from public/audio/*.mp3) into the engine.
 * Keys supported: 'burst', 'lidOpen', 'upgrade_tier2', 'upgrade_tier3', 'upgrade_tier4', 'gong'
 */
export async function registerGachaSample(audioCtxRef, key, urlOrArrayBuffer) {
  const bus = getAudioBus(audioCtxRef, false);
  if (!bus || !key) return false;
  try {
    let arrayBuf = urlOrArrayBuffer;
    if (typeof urlOrArrayBuffer === 'string') {
      const res = await fetch(urlOrArrayBuffer);
      if (!res.ok) return false;
      arrayBuf = await res.arrayBuffer();
    }
    const decoded = await bus.ctx.decodeAudioData(arrayBuf.slice(0));
    bus.samples.set(key, decoded);
    return true;
  } catch {
    return false;
  }
}

function playRegisteredSample(bus, key, startTime, volume = 0.6, wet = 0.25, playbackRate = 1) {
  const buf = bus?.samples?.get(key);
  if (!buf) return false;
  try {
    const src = bus.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(playbackRate, startTime);
    const gain = bus.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    src.connect(gain);
    routeToBus(bus, gain, 1, wet);
    src.start(startTime);
    return true;
  } catch {
    return false;
  }
}

function routeToBus(bus, node, dryAmount = 1, wetAmount = 0.35, pan = 0) {
  const ctx = bus.ctx;
  let source = node;
  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), ctx.currentTime);
    node.connect(panner);
    source = panner;
  }
  if (dryAmount > 0) {
    if (dryAmount >= 0.99) {
      source.connect(bus.dryBus);
    } else {
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(dryAmount, ctx.currentTime);
      source.connect(dg);
      dg.connect(bus.dryBus);
    }
  }
  if (wetAmount > 0) {
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(wetAmount, ctx.currentTime);
    source.connect(wg);
    wg.connect(bus.reverbSend);
  }
}

// ================= ACOUSTIC GUFENG INSTRUMENTS =================

/**
 * Plucked Guzheng / Guqin string: dual detuned harmonic oscillators + dynamic lowpass decay + subtle pluck transient.
 */
function playGuzhengPluck(
  bus,
  freq,
  startTime,
  { volume = 0.14, duration = 1.25, brightness = 4.2, pan = 0, wet = 0.42 } = {}
) {
  const ctx = bus.ctx;
  const end = startTime + duration;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(1.6, startTime);
  const peakCutoff = Math.min(9500, Math.max(900, freq * brightness));
  const settleCutoff = Math.min(3200, Math.max(380, freq * 1.45));
  filter.frequency.setValueAtTime(peakCutoff, startTime);
  filter.frequency.exponentialRampToValueAtTime(settleCutoff, startTime + Math.min(0.32, duration * 0.42));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(volume, startTime + 0.008);
  env.gain.exponentialRampToValueAtTime(volume * 0.34, startTime + Math.min(0.24, duration * 0.3));
  env.gain.exponentialRampToValueAtTime(0.0004, end);

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startTime);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.setValueAtTime(freq * 2.0, startTime);
  osc2.detune.setValueAtTime(3.5, startTime);
  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.26, startTime);

  const osc3 = ctx.createOscillator();
  osc3.type = 'sine';
  osc3.frequency.setValueAtTime(freq, startTime);
  osc3.detune.setValueAtTime(-4.2, startTime);
  const osc3Gain = ctx.createGain();
  osc3Gain.gain.setValueAtTime(0.55, startTime);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  osc3.connect(osc3Gain);
  osc3Gain.connect(filter);

  // Subtle fingernail string pluck transient
  const pluck = ctx.createBufferSource();
  pluck.buffer = bus.whiteNoise;
  const pluckFilter = ctx.createBiquadFilter();
  pluckFilter.type = 'bandpass';
  pluckFilter.frequency.setValueAtTime(Math.min(5500, freq * 2.8), startTime);
  pluckFilter.Q.setValueAtTime(2.4, startTime);
  const pluckGain = ctx.createGain();
  pluckGain.gain.setValueAtTime(volume * 0.35, startTime);
  pluckGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.018);
  pluck.connect(pluckFilter);
  pluckFilter.connect(pluckGain);
  pluckGain.connect(filter);

  filter.connect(env);
  routeToBus(bus, env, 0.9, wet, pan);

  osc1.start(startTime);
  osc2.start(startTime);
  osc3.start(startTime);
  pluck.start(startTime);
  osc1.stop(end + 0.03);
  osc2.stop(end + 0.03);
  osc3.stop(end + 0.03);
  pluck.stop(startTime + 0.025);
}

/**
 * Translucent Jade Chime / Bell using gently inharmonic partials.
 */
function playJadeBell(
  bus,
  freq,
  startTime,
  { volume = 0.09, duration = 1.45, pan = 0, wet = 0.58 } = {}
) {
  const ctx = bus.ctx;
  const partials = [
    { ratio: 1.0, amp: 1.0, decayMul: 1.0 },
    { ratio: 2.012, amp: 0.36, decayMul: 0.65 },
    { ratio: 2.985, amp: 0.16, decayMul: 0.42 },
    { ratio: 4.19, amp: 0.08, decayMul: 0.25 },
  ];

  const out = ctx.createGain();
  out.gain.setValueAtTime(1.0, startTime);
  routeToBus(bus, out, 0.8, wet, pan);

  partials.forEach((p) => {
    const pDur = Math.max(0.14, duration * p.decayMul);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.min(11000, freq * p.ratio), startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume * p.amp, startTime + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0002, startTime + pDur);
    osc.connect(g);
    g.connect(out);
    osc.start(startTime);
    osc.stop(startTime + pDur + 0.03);
  });
}

/**
 * Imperial Bronze Gong / Golden Bell for Tier 3 & Tier 4 moments.
 */
function playBronzeGong(
  bus,
  baseFreq = 110,
  startTime,
  { volume = 0.18, duration = 2.6, shimmer = true } = {}
) {
  if (playRegisteredSample(bus, 'gong', startTime, volume * 2.2, 0.45)) return;
  const ctx = bus.ctx;
  const out = ctx.createGain();
  out.gain.setValueAtTime(1, startTime);
  routeToBus(bus, out, 0.78, 0.72, 0);

  // Warm low resonance with gentle strike sag
  const sub = ctx.createOscillator();
  const subG = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(baseFreq * 1.03, startTime);
  sub.frequency.exponentialRampToValueAtTime(baseFreq * 0.985, startTime + 0.12);
  sub.frequency.linearRampToValueAtTime(baseFreq, startTime + 0.45);
  subG.gain.setValueAtTime(0.0001, startTime);
  subG.gain.linearRampToValueAtTime(volume * 0.95, startTime + 0.02);
  subG.gain.exponentialRampToValueAtTime(0.0003, startTime + duration);
  sub.connect(subG);
  subG.connect(out);
  sub.start(startTime);
  sub.stop(startTime + duration + 0.04);

  // Inharmonic metallic partials
  const ratios = [
    { r: 1.414, a: 0.42, d: 0.78 },
    { r: 2.025, a: 0.34, d: 0.72 },
    { r: 2.76, a: 0.24, d: 0.56 },
    { r: 3.84, a: 0.14, d: 0.42 },
    ...(shimmer ? [{ r: 5.18, a: 0.075, d: 0.3 }] : []),
  ];
  ratios.forEach((item, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq * item.r, startTime);
    osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 5, startTime);
    const pDur = duration * item.d;
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume * item.a, startTime + 0.015 + idx * 0.004);
    g.gain.exponentialRampToValueAtTime(0.0002, startTime + pDur);
    osc.connect(g);
    g.connect(out);
    osc.start(startTime);
    osc.stop(startTime + pDur + 0.04);
  });

  // Mallet impact wash
  const strike = ctx.createBufferSource();
  strike.buffer = bus.pinkNoise;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(480, startTime);
  f.frequency.exponentialRampToValueAtTime(1600, startTime + 0.14);
  f.Q.setValueAtTime(1.1, startTime);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.0001, startTime);
  sg.gain.linearRampToValueAtTime(volume * 0.55, startTime + 0.012);
  sg.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.38);
  strike.connect(f);
  f.connect(sg);
  sg.connect(out);
  strike.start(startTime);
  strike.stop(startTime + 0.42);
}

/**
 * Warm detuned string/wind pad chord (replaces harsh raw oscillators).
 */
function playWarmPadChord(
  bus,
  freqs,
  startTime,
  { volume = 0.07, attack = 0.12, duration = 1.6, filterStart = 550, filterPeak = 1900 } = {}
) {
  const ctx = bus.ctx;
  const end = startTime + duration;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(0.9, startTime);
  filter.frequency.setValueAtTime(filterStart, startTime);
  filter.frequency.exponentialRampToValueAtTime(filterPeak, startTime + Math.min(0.35, duration * 0.35));
  filter.frequency.exponentialRampToValueAtTime(filterStart * 0.85, end);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(volume, startTime + attack);
  env.gain.exponentialRampToValueAtTime(0.0003, end);

  filter.connect(env);
  routeToBus(bus, env, 0.72, 0.65, 0);

  const perVoice = 1 / Math.max(1, freqs.length);
  freqs.forEach((freq, i) => {
    [-6.5, 6.5].forEach((detune, dIdx) => {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = dIdx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(detune + (i % 2 ? 1.5 : -1.5), startTime);
      vg.gain.setValueAtTime(dIdx === 0 ? perVoice * 0.75 : perVoice * 0.28, startTime);
      osc.connect(vg);
      vg.connect(filter);
      osc.start(startTime);
      osc.stop(end + 0.04);
    });
  });
}

/**
 * Physical wooden chest rattle + bronze latch clink + subtle deep thump.
 */
function playWoodRattle(bus, startTime, { intensity = 0.5, pitchMul = 1.0, pan = 0 } = {}) {
  const ctx = bus.ctx;
  const vol = 0.045 + intensity * 0.12;

  // Hollow wood knock (warm rounded bandpass noise burst)
  const wood = ctx.createBufferSource();
  wood.buffer = bus.pinkNoise;
  const wf = ctx.createBiquadFilter();
  wf.type = 'bandpass';
  wf.frequency.setValueAtTime((230 + Math.random() * 65) * pitchMul, startTime);
  wf.Q.setValueAtTime(3.4, startTime);
  const wg = ctx.createGain();
  wg.gain.setValueAtTime(vol * 1.1, startTime);
  wg.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.045);
  wood.connect(wf);
  wf.connect(wg);
  routeToBus(bus, wg, 0.92, 0.18, pan);
  wood.start(startTime);
  wood.stop(startTime + 0.055);

  // Chest body thump (heavier, warmer heartbeat weight)
  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime((115 + intensity * 28) * pitchMul, startTime);
  body.frequency.exponentialRampToValueAtTime(48 * pitchMul, startTime + 0.075);
  bg.gain.setValueAtTime(vol * (0.85 + intensity * 0.45), startTime);
  bg.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.088);
  body.connect(bg);
  routeToBus(bus, bg, 0.95, 0.12, pan * 0.5);
  body.start(startTime);
  body.stop(startTime + 0.095);

  // Subtle bronze latch clink only on heavier shakes (avoids buzzy rattle)
  if (intensity > 0.45) {
    const latch = ctx.createOscillator();
    const lg = ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime((1650 + Math.random() * 380) * pitchMul, startTime);
    lg.gain.setValueAtTime(vol * 0.07 * intensity, startTime);
    lg.gain.exponentialRampToValueAtTime(0.0002, startTime + 0.02);
    latch.connect(lg);
    routeToBus(bus, lg, 0.8, 0.28, pan);
    latch.start(startTime);
    latch.stop(startTime + 0.025);
  }
}

/**
 * Deep Taiko / War Drum hit for Tier 3 & Tier 4 suspense and celebration.
 */
function playWarDrum(bus, startTime, { volume = 0.16, pitch = 78, punch = 1.0 } = {}) {
  const ctx = bus.ctx;

  // Resonant drum body pitch-drop
  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(pitch * (2.25 + punch * 0.35), startTime);
  body.frequency.exponentialRampToValueAtTime(pitch, startTime + 0.055);
  body.frequency.exponentialRampToValueAtTime(pitch * 0.72, startTime + 0.28);
  bg.gain.setValueAtTime(0.0001, startTime);
  bg.gain.linearRampToValueAtTime(volume, startTime + 0.006);
  bg.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.34);
  body.connect(bg);
  routeToBus(bus, bg, 0.96, 0.22, 0);
  body.start(startTime);
  body.stop(startTime + 0.36);

  // Tight skin slap transient
  const slap = ctx.createBufferSource();
  slap.buffer = bus.pinkNoise;
  const sf = ctx.createBiquadFilter();
  sf.type = 'bandpass';
  sf.frequency.setValueAtTime(195 + punch * 75, startTime);
  sf.Q.setValueAtTime(2.6, startTime);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(volume * 0.72, startTime);
  sg.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.075);
  slap.connect(sf);
  sf.connect(sg);
  routeToBus(bus, sg, 0.9, 0.24, 0);
  slap.start(startTime);
  slap.stop(startTime + 0.085);
}

/**
 * Crisp crystalline sparkle glint (dopamine high-tier shimmer accents).
 */
function playCrystalSparkle(bus, freq, startTime, { volume = 0.065, duration = 0.55, pan = 0 } = {}) {
  const ctx = bus.ctx;
  const out = ctx.createGain();
  out.gain.setValueAtTime(1, startTime);
  routeToBus(bus, out, 0.72, 0.65, pan);

  [1.0, 2.008].forEach((ratio, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.min(12000, freq * ratio), startTime);
    const d = idx === 0 ? duration : duration * 0.55;
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume * (idx === 0 ? 1 : 0.42), startTime + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0002, startTime + d);
    osc.connect(g);
    g.connect(out);
    osc.start(startTime);
    osc.stop(startTime + d + 0.025);
  });
}

/**
 * Mechanical treasure chest unlatch + massive cinematic Bass Drop + modern AAA loot burst (non-Chinese).
 */
function playChestUnlatchAndBassDrop(bus, startTime, tier = 'tier1') {
  const ctx = bus.ctx;
  const isT4 = tier === 'tier4';
  const isT3 = tier === 'tier3';
  const isT2 = tier === 'tier2';
  const power = isT4 ? 1.55 : isT3 ? 1.32 : isT2 ? 1.12 : 0.92;
  const subDur = isT4 ? 1.65 : isT3 ? 1.32 : isT2 ? 1.05 : 0.85;

  // 1. Metallic lock latch snap ("clack-CLINK!") at t=0.00s
  [0, 0.016].forEach((offset, idx) => {
    const t0 = startTime + offset;
    const snap = ctx.createBufferSource();
    snap.buffer = bus.whiteNoise;
    const snapF = ctx.createBiquadFilter();
    snapF.type = 'bandpass';
    snapF.frequency.setValueAtTime(idx === 0 ? 2400 : 3950, t0);
    snapF.Q.setValueAtTime(3.2, t0);
    const snapG = ctx.createGain();
    snapG.gain.setValueAtTime(0.0001, t0);
    snapG.gain.linearRampToValueAtTime((idx === 0 ? 0.24 : 0.16) * Math.min(1.2, power), t0 + 0.002);
    snapG.gain.exponentialRampToValueAtTime(0.0002, t0 + 0.036);
    snap.connect(snapF);
    snapF.connect(snapG);
    routeToBus(bus, snapG, 0.95, 0.16, 0);
    snap.start(t0);
    snap.stop(t0 + 0.042);

    // Metallic brass latch ring overtone
    const latchOsc = ctx.createOscillator();
    const latchG = ctx.createGain();
    latchOsc.type = 'triangle';
    latchOsc.frequency.setValueAtTime(idx === 0 ? 1760 : 2840, t0);
    latchOsc.frequency.exponentialRampToValueAtTime(idx === 0 ? 1480 : 2520, t0 + 0.055);
    latchG.gain.setValueAtTime(0.0001, t0);
    latchG.gain.linearRampToValueAtTime(0.095, t0 + 0.002);
    latchG.gain.exponentialRampToValueAtTime(0.0002, t0 + 0.065);
    latchOsc.connect(latchG);
    routeToBus(bus, latchG, 0.9, 0.2, idx === 0 ? -0.15 : 0.15);
    latchOsc.start(t0);
    latchOsc.stop(t0 + 0.075);
  });

  // 2. Heavy wooden chest lid fling & hollow box resonance (t=0.01s -> 0.16s)
  const lidWood = ctx.createOscillator();
  const lidWoodG = ctx.createGain();
  lidWood.type = 'triangle';
  lidWood.frequency.setValueAtTime(165, startTime + 0.01);
  lidWood.frequency.exponentialRampToValueAtTime(64, startTime + 0.12);
  lidWoodG.gain.setValueAtTime(0.0001, startTime + 0.01);
  lidWoodG.gain.linearRampToValueAtTime(0.26 * Math.min(1.25, power), startTime + 0.018);
  lidWoodG.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.16);
  lidWood.connect(lidWoodG);
  routeToBus(bus, lidWoodG, 0.95, 0.2, 0);
  lidWood.start(startTime + 0.01);
  lidWood.stop(startTime + 0.17);

  // Upward lid-swing air rush
  playWhoosh(bus, startTime + 0.008, {
    duration: isT4 ? 0.72 : isT3 ? 0.56 : 0.42,
    startFreq: 260,
    peakFreq: isT4 ? 3600 : isT3 ? 2800 : 2100,
    endFreq: 680,
    volume: 0.16 * Math.min(1.3, power),
    q: 1.0,
    wet: 0.36,
  });

  // 3. MASSIVE SEISMIC BASS DROP (t=0.022s) — tight punch + deep clean sub + warm harmonic growl + pressure blast
  const dropAt = startTime + 0.022;
  const dropEnd = dropAt + subDur;

  // 3a. Chest-thumping kick transient (215Hz -> 48Hz in 44ms)
  const kick = ctx.createOscillator();
  const kickG = ctx.createGain();
  kick.type = 'sine';
  kick.frequency.setValueAtTime(215, dropAt);
  kick.frequency.exponentialRampToValueAtTime(48, dropAt + 0.044);
  kickG.gain.setValueAtTime(0.0001, dropAt);
  kickG.gain.linearRampToValueAtTime(0.44 * Math.min(1.4, power), dropAt + 0.004);
  kickG.gain.exponentialRampToValueAtTime(0.0003, dropAt + 0.11);
  kick.connect(kickG);
  routeToBus(bus, kickG, 1.0, 0.06, 0);
  kick.start(dropAt);
  kick.stop(dropAt + 0.12);

  // 3b. Pure seismic sub-bass dive (122Hz -> 44Hz -> 24Hz) — clean & huge!
  const sub = ctx.createOscillator();
  const subG = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(isT4 ? 128 : 118, dropAt);
  sub.frequency.exponentialRampToValueAtTime(isT4 ? 41 : 45, dropAt + 0.13);
  sub.frequency.exponentialRampToValueAtTime(isT4 ? 24 : isT3 ? 27 : 31, dropEnd);
  subG.gain.setValueAtTime(0.0001, dropAt);
  subG.gain.linearRampToValueAtTime(0.54 * Math.min(1.38, power), dropAt + 0.012);
  subG.gain.exponentialRampToValueAtTime(0.28 * Math.min(1.35, power), dropAt + subDur * 0.42);
  subG.gain.exponentialRampToValueAtTime(0.0003, dropEnd);
  sub.connect(subG);
  routeToBus(bus, subG, 1.0, 0.06, 0);
  sub.start(dropAt);
  sub.stop(dropEnd + 0.04);

  // 3c. Saturated upper-bass growl (audible bass drop impact even on laptop/phone speakers)
  const driveOsc = ctx.createOscillator();
  driveOsc.type = 'triangle';
  driveOsc.frequency.setValueAtTime(isT4 ? 128 : 118, dropAt);
  driveOsc.frequency.exponentialRampToValueAtTime(isT4 ? 46 : 52, dropAt + 0.14);
  driveOsc.frequency.exponentialRampToValueAtTime(isT4 ? 32 : 36, dropEnd);

  const shaper = ctx.createWaveShaper();
  shaper.curve = createSoftDriveCurve(2.6);
  shaper.oversample = 'none';

  const driveF = ctx.createBiquadFilter();
  driveF.type = 'lowpass';
  driveF.frequency.setValueAtTime(420, dropAt);
  driveF.frequency.exponentialRampToValueAtTime(165, dropEnd);
  driveF.Q.setValueAtTime(0.9, dropAt);

  const driveG = ctx.createGain();
  driveG.gain.setValueAtTime(0.0001, dropAt);
  driveG.gain.linearRampToValueAtTime(0.28 * Math.min(1.35, power), dropAt + 0.012);
  driveG.gain.exponentialRampToValueAtTime(0.11 * Math.min(1.35, power), dropAt + subDur * 0.44);
  driveG.gain.exponentialRampToValueAtTime(0.0003, dropEnd);

  driveOsc.connect(shaper);
  shaper.connect(driveF);
  driveF.connect(driveG);
  routeToBus(bus, driveG, 0.96, 0.12, 0);
  driveOsc.start(dropAt);
  driveOsc.stop(dropEnd + 0.04);

  // 3d. Sub air-pressure shockwave blast ("BWOOOM")
  const blastDur = Math.min(0.68, subDur * 0.65);
  const blast = ctx.createBufferSource();
  blast.buffer = bus.pinkNoise;
  const blastF = ctx.createBiquadFilter();
  blastF.type = 'lowpass';
  blastF.frequency.setValueAtTime(780, dropAt);
  blastF.frequency.exponentialRampToValueAtTime(68, dropAt + blastDur);
  blastF.Q.setValueAtTime(0.9, dropAt);
  const blastG = ctx.createGain();
  blastG.gain.setValueAtTime(0.0001, dropAt);
  blastG.gain.linearRampToValueAtTime(0.28 * Math.min(1.35, power), dropAt + 0.01);
  blastG.gain.exponentialRampToValueAtTime(0.0003, dropAt + blastDur);
  blast.connect(blastF);
  blastF.connect(blastG);
  routeToBus(bus, blastG, 0.94, 0.24, 0);
  blast.start(dropAt);
  blast.stop(dropAt + blastDur + 0.03);

  // 4. Modern cinematic treasure radiance chord (Western heroic Major/Sus2 — zero Chinese pentatonic/gong)
  const chordFreqs = isT4
    ? [65.41, 130.81, 196.0, 261.63, 329.63, 392.0, 523.25] // C2-C3-G3-C4-E4-G4-C5 heroic epic
    : isT3
      ? [130.81, 196.0, 261.63, 329.63, 392.0, 493.88] // C3-G3-C4-E4-G4-B4 majestic maj7
      : isT2
        ? [196.0, 261.63, 329.63, 392.0, 587.33] // G3-C4-E4-G4-D5 radiant add9
        : [261.63, 392.0, 523.25]; // C4-G4-C5 crisp luminous fifth
  const chordDur = isT4 ? 2.1 : isT3 ? 1.65 : isT2 ? 1.3 : 0.98;
  const chordEnd = dropAt + chordDur;

  const chordFilter = ctx.createBiquadFilter();
  chordFilter.type = 'lowpass';
  chordFilter.Q.setValueAtTime(0.85, dropAt);
  chordFilter.frequency.setValueAtTime(340, dropAt);
  chordFilter.frequency.exponentialRampToValueAtTime(isT4 ? 3200 : isT3 ? 2500 : 1900, dropAt + 0.16);
  chordFilter.frequency.exponentialRampToValueAtTime(720, chordEnd);

  const chordEnv = ctx.createGain();
  const chordVol = isT4 ? 0.165 : isT3 ? 0.13 : isT2 ? 0.105 : 0.075;
  chordEnv.gain.setValueAtTime(0.0001, dropAt);
  chordEnv.gain.linearRampToValueAtTime(chordVol, dropAt + 0.045);
  chordEnv.gain.exponentialRampToValueAtTime(chordVol * 0.62, dropAt + chordDur * 0.42);
  chordEnv.gain.exponentialRampToValueAtTime(0.0003, chordEnd);
  chordFilter.connect(chordEnv);
  routeToBus(bus, chordEnv, 0.78, 0.52, 0);

  const perVoice = 1 / chordFreqs.length;
  chordFreqs.forEach((f, idx) => {
    [-6, 0, 6].forEach((det, dIdx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = dIdx === 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, dropAt);
      osc.detune.setValueAtTime(det + (idx % 2 ? 1.5 : -1.5), dropAt);
      g.gain.setValueAtTime(perVoice * (dIdx === 1 ? 0.24 : 0.42), dropAt);
      osc.connect(g);
      g.connect(chordFilter);
      osc.start(dropAt);
      osc.stop(chordEnd + 0.04);
    });
  });

  // 5. Shimmering treasure loot sparkles cascading out of the open chest
  const sparkleNotes = isT4
    ? [1046.5, 1318.51, 1567.98, 1975.53, 2093.0, 2637.02]
    : isT3
      ? [1046.5, 1318.51, 1567.98, 1975.53]
      : isT2
        ? [1046.5, 1318.51, 1567.98]
        : [1046.5, 1567.98];
  sparkleNotes.forEach((freq, idx) => {
    const pan = sparkleNotes.length > 1 ? -0.5 + (idx / (sparkleNotes.length - 1)) * 1.0 : 0;
    playCrystalSparkle(bus, freq, dropAt + 0.05 + idx * 0.048, {
      volume: (isT4 ? 0.075 : isT3 ? 0.062 : 0.048),
      duration: isT4 ? 0.95 : 0.68,
      pan,
    });
  });
}

/**
 * Epic cinematic Bass Drop for chest burst, tier upgrade, and lid open impact.
 * Layered with punch transient + softly saturated sub-bass drop + low air shockwave.
 */
function playEpicBassDrop(
  bus,
  startTime,
  { power = 1.0, duration = 0.78, subStart = 128, subEnd = 34 } = {}
) {
  const ctx = bus.ctx;
  const end = startTime + duration;
  const p = Math.max(0.35, Math.min(1.6, power));

  // Layer 1: Crisp punch transient (0 -> 35ms)
  const punch = ctx.createOscillator();
  const punchG = ctx.createGain();
  punch.type = 'sine';
  punch.frequency.setValueAtTime(subStart * 1.9, startTime);
  punch.frequency.exponentialRampToValueAtTime(subStart * 0.65, startTime + 0.036);
  punchG.gain.setValueAtTime(0.0001, startTime);
  punchG.gain.linearRampToValueAtTime(0.18 * p, startTime + 0.004);
  punchG.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.055);
  punch.connect(punchG);
  routeToBus(bus, punchG, 0.96, 0.12, 0);
  punch.start(startTime);
  punch.stop(startTime + 0.065);

  const thud = ctx.createBufferSource();
  thud.buffer = bus.pinkNoise;
  const thudF = ctx.createBiquadFilter();
  thudF.type = 'lowpass';
  thudF.frequency.setValueAtTime(360, startTime);
  const thudG = ctx.createGain();
  thudG.gain.setValueAtTime(0.0001, startTime);
  thudG.gain.linearRampToValueAtTime(0.14 * p, startTime + 0.004);
  thudG.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.065);
  thud.connect(thudF);
  thudF.connect(thudG);
  routeToBus(bus, thudG, 0.94, 0.14, 0);
  thud.start(startTime);
  thud.stop(startTime + 0.075);

  // Layer 2: Deep sub-bass drop with gentle soft saturation (audible even on laptop/phone speakers)
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(subStart, startTime);
  sub.frequency.exponentialRampToValueAtTime(46, startTime + Math.min(0.14, duration * 0.35));
  sub.frequency.exponentialRampToValueAtTime(Math.max(24, subEnd), end);

  const shaper = ctx.createWaveShaper();
  shaper.curve = bus.bassCurve || createSoftDriveCurve(1.8);
  shaper.oversample = 'none';

  const subFilter = ctx.createBiquadFilter();
  subFilter.type = 'lowpass';
  subFilter.frequency.setValueAtTime(260, startTime);
  subFilter.Q.setValueAtTime(0.7, startTime);

  const subG = ctx.createGain();
  subG.gain.setValueAtTime(0.0001, startTime);
  subG.gain.linearRampToValueAtTime(0.26 * p, startTime + 0.012);
  subG.gain.exponentialRampToValueAtTime(0.12 * p, startTime + duration * 0.38);
  subG.gain.exponentialRampToValueAtTime(0.0003, end);

  sub.connect(shaper);
  shaper.connect(subFilter);
  subFilter.connect(subG);
  routeToBus(bus, subG, 0.98, 0.14, 0);
  sub.start(startTime);
  sub.stop(end + 0.04);

  // Layer 3: Low air shockwave sweep (0 -> 0.45s)
  const shockDur = Math.min(0.45, duration * 0.85);
  const shock = ctx.createBufferSource();
  shock.buffer = bus.pinkNoise;
  const shockF = ctx.createBiquadFilter();
  shockF.type = 'lowpass';
  shockF.Q.setValueAtTime(0.8, startTime);
  shockF.frequency.setValueAtTime(880, startTime);
  shockF.frequency.exponentialRampToValueAtTime(110, startTime + shockDur);
  const shockG = ctx.createGain();
  shockG.gain.setValueAtTime(0.0001, startTime);
  shockG.gain.linearRampToValueAtTime(0.16 * p, startTime + 0.014);
  shockG.gain.exponentialRampToValueAtTime(0.0003, startTime + shockDur);
  shock.connect(shockF);
  shockF.connect(shockG);
  routeToBus(bus, shockG, 0.9, 0.34, 0);
  shock.start(startTime);
  shock.stop(startTime + shockDur + 0.03);
}

/**
 * Majestic golden brass/strings swell for Tier 4 jackpot moments.
 */
function playGoldenBrassSwell(bus, freqs, startTime, { volume = 0.11, duration = 1.65 } = {}) {
  const ctx = bus.ctx;
  const end = startTime + duration;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(0.9, startTime);
  filter.frequency.setValueAtTime(380, startTime);
  filter.frequency.exponentialRampToValueAtTime(1850, startTime + Math.min(0.24, duration * 0.24));
  filter.frequency.exponentialRampToValueAtTime(760, end);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(volume, startTime + 0.065);
  env.gain.exponentialRampToValueAtTime(volume * 0.68, startTime + duration * 0.45);
  env.gain.exponentialRampToValueAtTime(0.0003, end);

  filter.connect(env);
  routeToBus(bus, env, 0.78, 0.68, 0);

  const per = 1 / Math.max(1, freqs.length);
  freqs.forEach((f, idx) => {
    [-5, 0, 5].forEach((det, dIdx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = dIdx === 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, startTime);
      osc.detune.setValueAtTime(det + (idx % 2 ? 1.2 : -1.2), startTime);
      g.gain.setValueAtTime(per * (dIdx === 1 ? 0.52 : 0.3), startTime);
      osc.connect(g);
      g.connect(filter);
      osc.start(startTime);
      osc.stop(end + 0.04);
    });
  });
}

/**
 * Bright, unmistakable crystalline "TING!" right when the user releases the charged chest.
 */
function playReleaseTing(bus, startTime, volume = 0.19) {
  const ctx = bus.ctx;
  const out = ctx.createGain();
  out.gain.setValueAtTime(1, startTime);
  routeToBus(bus, out, 0.92, 0.54, 0);

  // Crisp metallic/crystal strike partials around G6 (1567.98 Hz)
  const baseFreq = 1567.98;
  const partials = [
    { ratio: 1.0, amp: 1.0, dur: 0.92 },
    { ratio: 2.004, amp: 0.42, dur: 0.56 },
    { ratio: 3.012, amp: 0.18, dur: 0.32 },
    { ratio: 4.52, amp: 0.08, dur: 0.18 },
  ];
  partials.forEach((p) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.min(14000, baseFreq * p.ratio), startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume * p.amp, startTime + 0.0025);
    g.gain.exponentialRampToValueAtTime(0.0002, startTime + p.dur);
    osc.connect(g);
    g.connect(out);
    osc.start(startTime);
    osc.stop(startTime + p.dur + 0.03);
  });

  // Delicate 4ms bright strike transient for crisp attack
  const click = ctx.createBufferSource();
  click.buffer = bus.whiteNoise;
  const cf = ctx.createBiquadFilter();
  cf.type = 'highpass';
  cf.frequency.setValueAtTime(4500, startTime);
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(volume * 0.36, startTime);
  cg.gain.exponentialRampToValueAtTime(0.0002, startTime + 0.008);
  click.connect(cf);
  cf.connect(cg);
  cg.connect(out);
  click.start(startTime);
  click.stop(startTime + 0.012);
}

/**
 * Airy sweeping whoosh (petals / seal burst / bloom).
 */
function playWhoosh(
  bus,
  startTime,
  {
    duration = 0.42,
    startFreq = 320,
    peakFreq = 1800,
    endFreq = 520,
    volume = 0.14,
    q = 1.6,
    wet = 0.45,
  } = {}
) {
  const ctx = bus.ctx;
  const end = startTime + duration;
  const src = ctx.createBufferSource();
  src.buffer = bus.pinkNoise;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(q, startTime);
  filter.frequency.setValueAtTime(startFreq, startTime);
  filter.frequency.exponentialRampToValueAtTime(peakFreq, startTime + duration * 0.38);
  filter.frequency.exponentialRampToValueAtTime(endFreq, end);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.06, duration * 0.22));
  env.gain.exponentialRampToValueAtTime(0.0003, end);

  src.connect(filter);
  filter.connect(env);
  routeToBus(bus, env, 0.85, wet, 0);

  src.start(startTime);
  src.stop(end + 0.03);
}

// ================= CONTINUOUS VISUAL-DRIVEN CHEST AUDIO CONTROLLER =================

// Escalating dopamine sound profiles per visible tier step (0=T1, 1=T2, 2=T3, 3=T4)
// Strictly NO-SPOILER: uses ONLY the currently revealed stepIdx, never targetTierIdx.
const STEP_PROFILES = [
  {
    // Tier 1 (Jade Green): Clean, restrained, tactile suspense — leaves massive headroom for upgrades
    root: PENTATONIC.D3,
    fifth: PENTATONIC.A3,
    hi: PENTATONIC.D4,
    shimmerFreq: 0,
    pitchMul: 1.0,
    padMaxGain: 0.062,
    padMaxFilter: 620,
    airMaxGain: 0.045,
    airMaxFilter: 1150,
    rattleGapStart: 0.17,
    rattleGapEnd: 0.095,
    rattleIntensityScale: 0.76,
    hasWarDrum: false,
    hasSparkle: false,
    hasArp: false,
    arpNotes: [],
  },
  {
    // Tier 2 (Azure Blue): Brighter, crystalline shimmer & warmer tension
    root: PENTATONIC.E3,
    fifth: PENTATONIC.B3,
    hi: PENTATONIC.E4,
    shimmerFreq: PENTATONIC.E5,
    pitchMul: 1.09,
    padMaxGain: 0.088,
    padMaxFilter: 920,
    airMaxGain: 0.068,
    airMaxFilter: 1700,
    rattleGapStart: 0.155,
    rattleGapEnd: 0.088,
    rattleIntensityScale: 0.92,
    hasWarDrum: false,
    hasSparkle: true,
    hasArp: false,
    arpNotes: [PENTATONIC.E5, PENTATONIC.A5, PENTATONIC.B5, PENTATONIC.E6],
  },
  {
    // Tier 3 (Royal Purple): War drum pulse + accelerating mystic Guzheng arpeggio + warm harmonic pad
    root: PENTATONIC.Fs3,
    fifth: PENTATONIC.Cs4,
    hi: PENTATONIC.Fs4,
    shimmerFreq: PENTATONIC.Fs5,
    pitchMul: 1.18,
    padMaxGain: 0.112,
    padMaxFilter: 1350,
    airMaxGain: 0.09,
    airMaxFilter: 2300,
    rattleGapStart: 0.145,
    rattleGapEnd: 0.082,
    rattleIntensityScale: 1.06,
    hasWarDrum: true,
    warDrumPitch: 74,
    hasSparkle: true,
    hasArp: true,
    arpNotes: [PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.B4, PENTATONIC.D5, PENTATONIC.Fs5, PENTATONIC.A5],
  },
  {
    // Tier 4 (Imperial Gold): MAX DOPAMINE — sub-bass power, double war drums, ascending golden cascade
    root: PENTATONIC.A3,
    fifth: PENTATONIC.E4,
    hi: PENTATONIC.A4,
    shimmerFreq: PENTATONIC.A5,
    pitchMul: 1.28,
    padMaxGain: 0.145,
    padMaxFilter: 1850,
    airMaxGain: 0.115,
    airMaxFilter: 2900,
    rattleGapStart: 0.135,
    rattleGapEnd: 0.076,
    rattleIntensityScale: 1.2,
    hasWarDrum: true,
    warDrumPitch: 64,
    hasSparkle: true,
    hasArp: true,
    arpNotes: [
      PENTATONIC.A4,
      PENTATONIC.B4,
      PENTATONIC.D5,
      PENTATONIC.E5,
      PENTATONIC.Fs5,
      PENTATONIC.A5,
      PENTATONIC.D6,
      PENTATONIC.Fs6,
    ],
  },
];

const CHARGE_SHIMMER_NOTES = [
  PENTATONIC.D4,
  PENTATONIC.E4,
  PENTATONIC.Fs4,
  PENTATONIC.A4,
  PENTATONIC.B4,
  PENTATONIC.D5,
  PENTATONIC.E5,
  PENTATONIC.Fs5,
];

export function createChestAudioController(audioCtxRef) {
  prefetchHextechChestSamples();
  fetchChargeRiserRaw();
  let enabled = true;
  let chargeNodes = null;
  let releaseNodes = null;
  let shakeNodes = null;
  let isChargingActive = false;
  let riserReachedPeak = false;
  let lastChargePluckTime = 0;
  let chargeNoteIdx = 0;
  let lastRattleSp = -1;
  let nextRattleSp = 0.04;
  let rattleBeatCount = 0;
  let nextArpSp = 0.18;
  let arpStepCount = 0;
  let suckBackFired = false;
  let lastStepIdx = -1;

  const stopNodeGroup = (group, fadeSec = 0.045) => {
    if (!group) return;
    const { ctx, master, sources } = group;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value || 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.015, fadeSec));
      const stopAt = now + Math.max(0.025, fadeSec + 0.02);
      sources.forEach((s) => {
        try {
          s.stop(stopAt);
        } catch {
          // Already stopped
        }
      });
    } catch {
      // Ignore cleanup errors
    }
  };

  const stopCharging = (fadeSec = 0.05) => {
    isChargingActive = false;
    riserReachedPeak = false;
    if (chargeNodes) {
      stopNodeGroup(chargeNodes, fadeSec);
      chargeNodes = null;
    }
  };

  const stopRelease = (fadeSec = 0.035) => {
    if (releaseNodes) {
      stopNodeGroup(releaseNodes, fadeSec);
      releaseNodes = null;
    }
  };

  const stopShaking = (fadeSec = 0.035) => {
    if (shakeNodes) {
      stopNodeGroup(shakeNodes, fadeSec);
      shakeNodes = null;
    }
    lastStepIdx = -1;
    suckBackFired = false;
  };

  const stopAll = (fadeSec = 0.05) => {
    stopCharging(fadeSec);
    stopRelease(fadeSec);
    stopShaking(fadeSec);
  };

  const schedulePeakSustainCycle = (group) => {
    if (!group || group.mode !== 'riser' || !group.peakBuf) return;
    const { ctx, master, peakBuf, sources } = group;
    try {
      const startAt = Math.max(ctx.currentTime + 0.005, group.nextPeakAt);
      const xfade = Math.min(0.14, peakBuf.duration * 0.22);
      const usableDur = Math.max(0.4, peakBuf.duration - 0.04);
      const step = Math.max(0.35, usableDur - xfade);
      const fadeOutStart = startAt + step;
      const stopAt = startAt + usableDur;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(1.0, startAt + xfade);
      env.gain.setValueAtTime(1.0, fadeOutStart);
      env.gain.linearRampToValueAtTime(0.0001, stopAt);
      env.connect(master);

      const src = ctx.createBufferSource();
      src.buffer = peakBuf;
      src.connect(env);
      sources.push(src);
      src.onended = () => {
        const idx = sources.indexOf(src);
        if (idx >= 0) sources.splice(idx, 1);
      };
      src.start(startAt);
      src.stop(stopAt + 0.02);

      group.nextPeakAt = fadeOutStart;
    } catch {
      // Ignore scheduling errors
    }
  };

  const startChargeRiserBuffer = (bus) => {
    const introBuf = bus?.samples?.get('charge_riser');
    if (!introBuf) return false;
    const peakBuf = bus?.samples?.get('charge_riser_peak') || null;
    try {
      const ctx = bus.ctx;
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.78, now + 0.02);
      routeToBus(bus, master, 1.0, 0.12, 0);

      const xfade = 0.14;
      const introUsable = Math.max(0.4, introBuf.duration - 0.03);
      const peakStartAt = now + Math.max(0.25, introUsable - xfade);

      const introEnv = ctx.createGain();
      introEnv.gain.setValueAtTime(1.0, now);
      if (peakBuf) {
        introEnv.gain.setValueAtTime(1.0, peakStartAt);
        introEnv.gain.linearRampToValueAtTime(0.0001, now + introUsable);
      }
      introEnv.connect(master);

      const introSrc = ctx.createBufferSource();
      introSrc.buffer = introBuf;
      introSrc.loop = false;
      introSrc.connect(introEnv);

      const sources = [introSrc];
      const group = {
        mode: 'riser',
        ctx,
        bus,
        master,
        peakBuf,
        nextPeakAt: peakStartAt,
        sources,
      };
      introSrc.onended = () => {
        const idx = sources.indexOf(introSrc);
        if (idx >= 0) sources.splice(idx, 1);
      };
      introSrc.start(now);
      if (peakBuf) {
        introSrc.stop(now + introUsable + 0.02);
        // Pre-schedule first peak cycle immediately so the transition at 2.6s is sample-accurate
        schedulePeakSustainCycle(group);
      }

      chargeNodes = group;
      riserReachedPeak = false;
      return true;
    } catch {
      return false;
    }
  };

  const startKabukiReleaseBuffer = (bus, delaySec = 0) => {
    const buf = bus?.samples?.get('kabuki_release');
    if (!buf) return false;
    try {
      stopRelease(0.02);
      const ctx = bus.ctx;
      const startAt = ctx.currentTime + Math.max(0, delaySec);
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, startAt);
      master.gain.linearRampToValueAtTime(0.92, startAt + 0.02);
      routeToBus(bus, master, 1.0, 0.08, 0);

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(master);
      const group = {
        mode: 'kabuki',
        ctx,
        bus,
        master,
        sources: [src],
      };
      src.onended = () => {
        if (releaseNodes === group) {
          releaseNodes = null;
        }
      };
      src.start(startAt);
      releaseNodes = group;
      return true;
    } catch {
      return false;
    }
  };

  const getRunningBus = (allowResume = false) => {
    if (!enabled) return null;
    const bus = getAudioBus(audioCtxRef, allowResume);
    if (!bus) return null;
    // Guard for remote viewers whose browser hasn't unlocked audio yet:
    // avoid queueing bursts that would fire all at once later.
    if (!allowResume && bus.ctx.state !== 'running') return null;
    return bus;
  };

  return {
    setEnabled(nextEnabled) {
      enabled = Boolean(nextEnabled);
      if (!enabled) {
        stopAll(0.04);
      }
    },

    prewarm() {
      if (!enabled) return;
      getAudioBus(audioCtxRef, true);
    },

    /**
     * Phase 1: Hold to charge (user gesture — allows resume).
     * Plays the trimmed airplane riser straight up to its peak and stops cleanly at the peak.
     */
    startCharging() {
      stopAll(0.03);
      isChargingActive = true;
      riserReachedPeak = false;
      const bus = getRunningBus(true);
      if (!bus) return;
      if (startChargeRiserBuffer(bus)) return;
      try {
        const ctx = bus.ctx;
        const now = ctx.currentTime;

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(1.0, now + 0.08);
        routeToBus(bus, master, 0.82, 0.45, 0);

        // Layer 1: Warm sub + fifth Qi drone
        const droneFilter = ctx.createBiquadFilter();
        droneFilter.type = 'lowpass';
        droneFilter.Q.setValueAtTime(1.8, now);
        droneFilter.frequency.setValueAtTime(135, now);

        const droneGain = ctx.createGain();
        droneGain.gain.setValueAtTime(0.035, now);

        const oscSub = ctx.createOscillator();
        oscSub.type = 'sine';
        oscSub.frequency.setValueAtTime(PENTATONIC.D2, now);

        const oscWarm = ctx.createOscillator();
        oscWarm.type = 'triangle';
        oscWarm.frequency.setValueAtTime(PENTATONIC.D3, now);
        const oscWarmG = ctx.createGain();
        oscWarmG.gain.setValueAtTime(0.38, now);

        const oscFifth = ctx.createOscillator();
        oscFifth.type = 'triangle';
        oscFifth.frequency.setValueAtTime(PENTATONIC.A2, now);
        oscFifth.detune.setValueAtTime(4, now);
        const oscFifthG = ctx.createGain();
        oscFifthG.gain.setValueAtTime(0.28, now);

        oscSub.connect(droneFilter);
        oscWarm.connect(oscWarmG);
        oscWarmG.connect(droneFilter);
        oscFifth.connect(oscFifthG);
        oscFifthG.connect(droneFilter);
        droneFilter.connect(droneGain);
        droneGain.connect(master);

        // Layer 2: Swirling lotus wind (looping pink noise through resonant bandpass)
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = bus.pinkNoise;
        windSrc.loop = true;

        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.Q.setValueAtTime(2.6, now);
        windFilter.frequency.setValueAtTime(260, now);

        const windGain = ctx.createGain();
        windGain.gain.setValueAtTime(0.03, now);

        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);

        oscSub.start(now);
        oscWarm.start(now);
        oscFifth.start(now);
        windSrc.start(now);

        chargeNodes = {
          ctx,
          bus,
          master,
          droneFilter,
          droneGain,
          oscSub,
          oscWarm,
          oscFifth,
          windFilter,
          windGain,
          sources: [oscSub, oscWarm, oscFifth, windSrc],
        };
        lastChargePluckTime = now - 0.1;
        chargeNoteIdx = 0;
      } catch {
        chargeNodes = null;
      }
    },

    /**
     * Driven directly by animation `charge` (0..1) and `surge` (0..1) each frame.
     */
    updateCharging(charge, surge = 0) {
      if (!enabled) return;
      if (!chargeNodes) return;
      if (chargeNodes.mode === 'riser') {
        const { ctx, bus, master } = chargeNodes;
        if (ctx.state !== 'running') return;
        try {
          // Attach peak buffer if it finished decoding slightly after intro
          if (!chargeNodes.peakBuf && bus?.samples?.has('charge_riser_peak')) {
            chargeNodes.peakBuf = bus.samples.get('charge_riser_peak');
          }
          // Keep scheduling seamless crossfaded peak sustain cycles ahead of hardware audio clock
          if (chargeNodes.peakBuf && ctx.currentTime + 0.45 >= chargeNodes.nextPeakAt) {
            schedulePeakSustainCycle(chargeNodes);
          }
          const s = Math.max(0, Math.min(1, surge));
          master.gain.setTargetAtTime(0.78 + s * 0.09, ctx.currentTime, 0.05);
        } catch {
          // Ignore transient Web Audio errors
        }
        return;
      }
      // Hot-swap into trimmed charge riser as soon as first-load decode finishes
      if (isChargingActive && !riserReachedPeak && chargeNodes.bus?.samples?.has('charge_riser')) {
        const bus = chargeNodes.bus;
        stopNodeGroup(chargeNodes, 0.03);
        chargeNodes = null;
        startChargeRiserBuffer(bus);
        return;
      }
      const { ctx, bus, droneFilter, droneGain, oscWarm, oscFifth, windFilter, windGain } = chargeNodes;
      if (ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const c = Math.max(0, Math.min(1, charge));
        const s = Math.max(0, Math.min(1, surge));
        const tc = 0.04;

        droneFilter.frequency.setTargetAtTime(140 + c * 360 + s * 190, now, tc);
        droneGain.gain.setTargetAtTime(0.042 + c * 0.088 + s * 0.04, now, tc);
        oscWarm.frequency.setTargetAtTime(PENTATONIC.D3 * (1 + c * 0.06), now, 0.06);
        oscFifth.frequency.setTargetAtTime(PENTATONIC.A2 * (1 + c * 0.06), now, 0.06);

        windFilter.frequency.setTargetAtTime(270 + Math.pow(c, 1.25) * 980 + s * 240, now, tc);
        windGain.gain.setTargetAtTime(0.032 + c * 0.115 + s * 0.035, now, tc);

        // Gentle swirling pentatonic shimmer plucks as lotus petals gather
        const interval = c >= 0.94 ? 0.42 : Math.max(0.18, 0.48 - c * 0.28);
        if (now - lastChargePluckTime >= interval) {
          lastChargePluckTime = now;
          const idx = Math.min(
            CHARGE_SHIMMER_NOTES.length - 1,
            Math.floor(c * 4.5) + (chargeNoteIdx % 4)
          );
          const freq = CHARGE_SHIMMER_NOTES[idx];
          const pan = Math.sin(chargeNoteIdx * 1.35) * 0.52;
          playGuzhengPluck(bus, freq, now, {
            volume: 0.022 + c * 0.034 + s * 0.015,
            duration: 0.72,
            brightness: 2.8 + c * 1.4,
            pan,
            wet: 0.55,
          });
          chargeNoteIdx += 1;
        }
      } catch {
        // Ignore transient Web Audio errors
      }
    },

    /**
     * Phase 2: Release seal burst -> plays a crisp "TING!" on release, then runs the existing release/open sound sequence.
     */
    playBurst(chargePower = 0.6, fromUserGesture = false) {
      stopCharging(0.025);
      stopShaking(0.025);
      const bus = getRunningBus(fromUserGesture);
      if (!bus) return;
      try {
        const ctx = bus.ctx;
        const now = ctx.currentTime;

        // Crisp crystalline "TING!" right on release
        playReleaseTing(bus, now, 0.19);

        // Follow immediately with the existing release/open audio sequence
        const followDelay = 0.11;
        if (startKabukiReleaseBuffer(bus, followDelay)) return;

        const p = Math.max(0.4, Math.min(1.2, chargePower));
        const followAt = now + followDelay;

        if (playRegisteredSample(bus, 'burst', followAt, 0.55 * p, 0.25)) return;

        // Seal break bass drop impact
        playEpicBassDrop(bus, followAt, {
          power: 0.68 * p,
          duration: 0.45,
          subStart: 135,
          subEnd: 38,
        });

        // Blooming petal rush
        playWhoosh(bus, followAt, {
          duration: 0.38,
          startFreq: 380,
          peakFreq: 2100,
          endFreq: 640,
          volume: 0.14 * p,
          q: 1.3,
          wet: 0.45,
        });
      } catch {
        // Ignore audio errors
      }
    },

    /**
     * Phase 3: Shaking suspense segment.
     * Lets the full Kabuki release sound (started on release) play cleanly through both drum hits without clashing synth.
     */
    startShakingStep(stepIdx = 0) {
      stopCharging(0.025);
      if (releaseNodes) {
        lastStepIdx = Math.min(STEP_PROFILES.length - 1, Math.max(0, stepIdx));
        return;
      }
      stopShaking(0.025);
      const bus = getRunningBus(false);
      if (!bus) return;
      if (startKabukiReleaseBuffer(bus)) {
        lastStepIdx = Math.min(STEP_PROFILES.length - 1, Math.max(0, stepIdx));
        return;
      }
      try {
        const ctx = bus.ctx;
        const now = ctx.currentTime;
        const clampedIdx = Math.min(STEP_PROFILES.length - 1, Math.max(0, stepIdx));
        const profile = STEP_PROFILES[clampedIdx];

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(1.0, now + 0.06);
        routeToBus(bus, master, 0.84, 0.48 + clampedIdx * 0.06, 0);

        // Warm tension string/pad riser (smooth triangle + sine — zero sawtooth buzz)
        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.Q.setValueAtTime(0.9 + clampedIdx * 0.15, now);
        padFilter.frequency.setValueAtTime(175 + clampedIdx * 38, now);

        const padGain = ctx.createGain();
        padGain.gain.setValueAtTime(0.024 + clampedIdx * 0.008, now);

        const oscA = ctx.createOscillator();
        oscA.type = 'triangle';
        oscA.frequency.setValueAtTime(profile.root, now);
        oscA.detune.setValueAtTime(-5 - clampedIdx * 1.2, now);

        const oscB = ctx.createOscillator();
        oscB.type = 'sine';
        oscB.frequency.setValueAtTime(profile.fifth, now);
        oscB.detune.setValueAtTime(5 + clampedIdx * 1.2, now);

        const oscC = ctx.createOscillator();
        oscC.type = 'sine';
        oscC.frequency.setValueAtTime(profile.root * 0.5, now);

        const oscAG = ctx.createGain();
        oscAG.gain.setValueAtTime(0.32 + clampedIdx * 0.06, now);
        const oscBG = ctx.createGain();
        oscBG.gain.setValueAtTime(0.46 + clampedIdx * 0.05, now);
        const oscCG = ctx.createGain();
        oscCG.gain.setValueAtTime(0.52 + clampedIdx * 0.12, now);

        oscA.connect(oscAG);
        oscAG.connect(padFilter);
        oscB.connect(oscBG);
        oscBG.connect(padFilter);
        oscC.connect(oscCG);
        oscCG.connect(padFilter);

        const sources = [oscA, oscB, oscC];

        // Higher tiers (T2+) add a pure radiant upper harmonic shimmer voice that swells in
        let oscShimmer = null;
        let shimmerGain = null;
        if (profile.shimmerFreq > 0) {
          oscShimmer = ctx.createOscillator();
          oscShimmer.type = 'sine';
          oscShimmer.frequency.setValueAtTime(profile.shimmerFreq, now);
          oscShimmer.detune.setValueAtTime(clampedIdx >= 3 ? 5 : 3, now);
          shimmerGain = ctx.createGain();
          shimmerGain.gain.setValueAtTime(0.001, now);
          oscShimmer.connect(shimmerGain);
          shimmerGain.connect(padFilter);
          oscShimmer.start(now);
          sources.push(oscShimmer);
        }

        // Tier 4 adds an extra royal high-octave harmonic + deep sub warmth
        let oscCrown = null;
        if (clampedIdx >= 3) {
          oscCrown = ctx.createOscillator();
          oscCrown.type = 'sine';
          oscCrown.frequency.setValueAtTime(profile.hi * 2, now);
          const crownG = ctx.createGain();
          crownG.gain.setValueAtTime(0.24, now);
          oscCrown.connect(crownG);
          crownG.connect(padFilter);
          oscCrown.start(now);
          sources.push(oscCrown);
        }

        padFilter.connect(padGain);
        padGain.connect(master);

        // Smooth airy shimmer noise (low Q avoids whistling)
        const airSrc = ctx.createBufferSource();
        airSrc.buffer = bus.pinkNoise;
        airSrc.loop = true;

        const airFilter = ctx.createBiquadFilter();
        airFilter.type = 'bandpass';
        airFilter.Q.setValueAtTime(1.2, now);
        airFilter.frequency.setValueAtTime(340 + clampedIdx * 90, now);

        const airGain = ctx.createGain();
        airGain.gain.setValueAtTime(0.014 + clampedIdx * 0.006, now);

        airSrc.connect(airFilter);
        airFilter.connect(airGain);
        airGain.connect(master);

        oscA.start(now);
        oscB.start(now);
        oscC.start(now);
        airSrc.start(now);
        sources.push(airSrc);

        shakeNodes = {
          ctx,
          bus,
          master,
          padFilter,
          padGain,
          oscA,
          oscB,
          oscC,
          oscShimmer,
          shimmerGain,
          oscCrown,
          airFilter,
          airGain,
          profile,
          stepIdx: clampedIdx,
          sources,
        };
        lastStepIdx = clampedIdx;
        lastRattleSp = -1;
        nextRattleSp = 0.04;
        rattleBeatCount = 0;
        nextArpSp = clampedIdx >= 3 ? 0.08 : 0.22;
        arpStepCount = 0;
        suckBackFired = false;
      } catch {
        shakeNodes = null;
      }
    },

    /**
     * Driven directly by animation progress `sp` (0..1) of the current shaking step.
     * Escalates dramatically per visible tier while staying 100% locked to visuals.
     */
    updateShaking(sp, stepIdx = 0) {
      if (!enabled) return;
      if (releaseNodes) return;
      const clampedIdx = Math.min(STEP_PROFILES.length - 1, Math.max(0, stepIdx));
      if (!shakeNodes || lastStepIdx !== clampedIdx) {
        this.startShakingStep(clampedIdx);
      }
      if (!shakeNodes) return;
      const {
        ctx,
        bus,
        padFilter,
        padGain,
        oscA,
        oscB,
        oscShimmer,
        shimmerGain,
        oscCrown,
        airFilter,
        airGain,
        profile,
      } = shakeNodes;
      if (ctx.state !== 'running') return;

      try {
        const now = ctx.currentTime;
        const p = Math.max(0, Math.min(1, sp));
        const compStart = 0.88;
        const tc = 0.03;

        if (p < compStart) {
          const norm = p / compStart; // 0..1
          const tension = Math.pow(norm, 1.38);
          const pitchLift = 1 + tension * (0.11 + clampedIdx * 0.035);

          padFilter.frequency.setTargetAtTime(190 + clampedIdx * 50 + tension * profile.padMaxFilter, now, tc);
          padGain.gain.setTargetAtTime(0.026 + clampedIdx * 0.008 + tension * profile.padMaxGain, now, tc);
          oscA.frequency.setTargetAtTime(profile.root * pitchLift, now, 0.045);
          oscB.frequency.setTargetAtTime(profile.fifth * pitchLift, now, 0.045);

          if (oscShimmer && shimmerGain) {
            oscShimmer.frequency.setTargetAtTime(profile.shimmerFreq * pitchLift, now, 0.045);
            shimmerGain.gain.setTargetAtTime(tension * (0.14 + clampedIdx * 0.08), now, 0.04);
          }
          if (oscCrown) {
            oscCrown.frequency.setTargetAtTime(profile.hi * 2 * pitchLift, now, 0.045);
          }

          airFilter.frequency.setTargetAtTime(380 + clampedIdx * 120 + tension * profile.airMaxFilter, now, tc);
          airGain.gain.setTargetAtTime(0.015 + clampedIdx * 0.005 + tension * profile.airMaxGain, now, tc);

          // Accelerating wooden chest rattles + higher-tier war drums & crystal glints
          if (p >= nextRattleSp && p > lastRattleSp) {
            lastRattleSp = p;
            const spGap = Math.max(
              profile.rattleGapEnd,
              profile.rattleGapStart - tension * (profile.rattleGapStart - profile.rattleGapEnd)
            );
            nextRattleSp = p + spGap;
            const pan = (Math.random() - 0.5) * (0.3 + clampedIdx * 0.12);
            const intensity = Math.min(1.25, (0.2 + tension * 0.8) * profile.rattleIntensityScale);

            playWoodRattle(bus, now, {
              intensity,
              pitchMul: profile.pitchMul * (0.97 + tension * 0.14),
              pan,
            });

            // Tier 3 & 4: powerful war drum pulse accelerating with the chest shake
            if (profile.hasWarDrum && (clampedIdx >= 3 || rattleBeatCount % 2 === 0 || tension > 0.65)) {
              playWarDrum(bus, now, {
                volume: (0.075 + tension * 0.115) * (clampedIdx >= 3 ? 1.2 : 0.92),
                pitch: (profile.warDrumPitch || 72) * (1 + tension * 0.14),
                punch: 0.75 + tension * 0.6,
              });
            }

            // Tier 2+: crystalline dopamine sparkles pulsing along with the rattle
            if (profile.hasSparkle && p > 0.22 && (clampedIdx >= 2 || rattleBeatCount % 2 === 1)) {
              const spNotes = profile.arpNotes;
              if (spNotes.length > 0) {
                const noteFreq = spNotes[(rattleBeatCount + Math.floor(tension * 3)) % spNotes.length];
                playCrystalSparkle(bus, noteFreq, now + 0.008, {
                  volume: (0.022 + tension * 0.042) * (clampedIdx >= 3 ? 1.25 : 0.9),
                  duration: 0.36 + clampedIdx * 0.08,
                  pan: (rattleBeatCount % 2 === 0 ? -1 : 1) * (0.28 + tension * 0.3),
                });
              }
            }

            rattleBeatCount += 1;
          }

          // Tier 3 & 4: accelerating pentatonic Guzheng / chime ascending run for peak excitement
          if (profile.hasArp && p >= nextArpSp) {
            const arpGap = clampedIdx >= 3
              ? Math.max(0.048, 0.11 - tension * 0.062)
              : Math.max(0.068, 0.14 - tension * 0.072);
            nextArpSp = p + arpGap;
            const notes = profile.arpNotes;
            const noteIdx = Math.min(
              notes.length - 1,
              Math.floor(tension * (notes.length - 2)) + (arpStepCount % 3)
            );
            const pan = Math.sin(arpStepCount * 1.15) * (0.42 + clampedIdx * 0.08);
            playGuzhengPluck(bus, notes[noteIdx], now, {
              volume: (0.042 + tension * 0.068) * (clampedIdx >= 3 ? 1.18 : 0.92),
              duration: 0.65,
              brightness: 4.0 + clampedIdx * 0.6 + tension * 1.2,
              pan,
              wet: 0.52,
            });
            arpStepCount += 1;
          }
        } else {
          // Anticipation compression (sp: 0.88 -> 1.0): breath-holding suck-back then crisp silence drop
          const cp = (p - compStart) / (1 - compStart); // 0..1
          if (!suckBackFired) {
            suckBackFired = true;
            playWhoosh(bus, now, {
              duration: 0.19,
              startFreq: 1650 + clampedIdx * 650,
              peakFreq: 850 + clampedIdx * 240,
              endFreq: 240,
              volume: 0.085 + clampedIdx * 0.025,
              q: 2.0 + clampedIdx * 0.35,
              wet: 0.3 + clampedIdx * 0.06,
            });
            if (clampedIdx >= 2) {
              // Subtle final tension chime ping right as chest compresses
              playCrystalSparkle(bus, profile.shimmerFreq * 1.5, now + 0.02, {
                volume: 0.055 + clampedIdx * 0.015,
                duration: 0.24,
                pan: 0,
              });
            }
          }
          if (cp < 0.72) {
            padFilter.frequency.setTargetAtTime((1200 + clampedIdx * 450) * (1 - cp * 0.8), now, 0.02);
            padGain.gain.setTargetAtTime((0.08 + clampedIdx * 0.025) * (1 - cp * 0.65), now, 0.02);
            airGain.gain.setTargetAtTime((0.05 + clampedIdx * 0.015) * (1 - cp), now, 0.02);
          } else {
            // Crisp ~65ms silence drop right before explosion / tier upgrade
            padGain.gain.setTargetAtTime(0.0002, now, 0.012);
            airGain.gain.setTargetAtTime(0.0002, now, 0.012);
          }
        }
      } catch {
        // Ignore transient audio errors
      }
    },

    /**
     * Tier upgrade flash between shaking steps — each level up delivers a dramatically bigger dopamine hit.
     */
    playTierUpgrade(nextStepIdx) {
      stopRelease(0.03);
      stopShaking(0.02);
      const bus = getRunningBus(false);
      if (!bus) return;
      try {
        const ctx = bus.ctx;
        const now = ctx.currentTime;
        const sampleKey = `upgrade_tier${nextStepIdx + 1}`;
        if (playRegisteredSample(bus, sampleKey, now, 0.65, 0.3)) return;

        // Escalating cinematic bass drop punch
        const upgradeDrop =
          nextStepIdx === 1
            ? { power: 0.78, duration: 0.52, subStart: 125, subEnd: 38 }
            : nextStepIdx === 2
              ? { power: 1.08, duration: 0.72, subStart: 132, subEnd: 34 }
              : { power: 1.38, duration: 0.98, subStart: 142, subEnd: 30 };
        playEpicBassDrop(bus, now, upgradeDrop);

        if (nextStepIdx === 1) {
          // T1 -> T2 (Azure Blue Upgrade): Crisp crystalline level-up chime + uplifting harp
          playWhoosh(bus, now, { duration: 0.38, startFreq: 520, peakFreq: 2700, endFreq: 860, volume: 0.11 });
          [PENTATONIC.E5, PENTATONIC.A5, PENTATONIC.D6].forEach((f, i) => {
            playCrystalSparkle(bus, f, now + i * 0.045, {
              volume: 0.085,
              duration: 0.72,
              pan: -0.32 + i * 0.32,
            });
          });
          playJadeBell(bus, PENTATONIC.B5, now + 0.03, { volume: 0.095, duration: 1.1, pan: 0.15 });
          [PENTATONIC.E4, PENTATONIC.A4, PENTATONIC.E5].forEach((f, i) => {
            playGuzhengPluck(bus, f, now + 0.015 + i * 0.038, {
              volume: 0.095,
              duration: 0.85,
              brightness: 4.5,
              pan: -0.25 + i * 0.25,
            });
          });
        } else if (nextStepIdx === 2) {
          // T2 -> T3 (Royal Purple Upgrade): War Drum + Bronze Bell + fast mystical arpeggio + chord halo
          playWarDrum(bus, now, { volume: 0.18, pitch: 68, punch: 1.1 });
          playWhoosh(bus, now, { duration: 0.48, startFreq: 380, peakFreq: 3100, endFreq: 720, volume: 0.135 });
          playBronzeGong(bus, 146.83, now, { volume: 0.145, duration: 1.65, shimmer: true });
          playWarmPadChord(bus, [PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.D5], now + 0.02, {
            volume: 0.085,
            attack: 0.05,
            duration: 0.95,
            filterStart: 750,
            filterPeak: 2800,
          });
          [PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.B4, PENTATONIC.D5, PENTATONIC.Fs5].forEach((f, i) => {
            playGuzhengPluck(bus, f, now + i * 0.034, {
              volume: 0.11 + i * 0.006,
              duration: 1.05,
              brightness: 5.0,
              pan: -0.45 + i * 0.22,
            });
          });
          [PENTATONIC.A5, PENTATONIC.D6, PENTATONIC.Fs6].forEach((f, i) => {
            playCrystalSparkle(bus, f, now + 0.08 + i * 0.052, {
              volume: 0.09,
              duration: 0.95,
              pan: -0.35 + i * 0.35,
            });
          });
        } else {
          // T3 -> T4 (IMPERIAL GOLD JACKPOT UPGRADE!): Seismic Gong + Double War Drum + Brass Swell + 9-note Glissando + Golden Rain
          playWarDrum(bus, now, { volume: 0.22, pitch: 58, punch: 1.35 });
          playWarDrum(bus, now + 0.09, { volume: 0.16, pitch: 72, punch: 1.1 });
          playWhoosh(bus, now, { duration: 0.62, startFreq: 280, peakFreq: 3900, endFreq: 780, volume: 0.16 });
          playBronzeGong(bus, 98.0, now, { volume: 0.21, duration: 2.4, shimmer: true });
          playGoldenBrassSwell(bus, [PENTATONIC.D3, PENTATONIC.A3, PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4], now + 0.02, {
            volume: 0.125,
            duration: 1.25,
          });
          const gliss = [
            PENTATONIC.D4,
            PENTATONIC.E4,
            PENTATONIC.Fs4,
            PENTATONIC.A4,
            PENTATONIC.B4,
            PENTATONIC.D5,
            PENTATONIC.E5,
            PENTATONIC.Fs5,
            PENTATONIC.A5,
          ];
          gliss.forEach((f, i) => {
            playGuzhengPluck(bus, f, now + 0.015 + i * 0.028, {
              volume: 0.11 + i * 0.006,
              duration: 1.25,
              brightness: 5.6,
              pan: -0.6 + (i / (gliss.length - 1)) * 1.2,
            });
          });
          [PENTATONIC.A5, PENTATONIC.D6, PENTATONIC.E6, PENTATONIC.Fs6, PENTATONIC.D6 * 1.5].forEach((f, i) => {
            playJadeBell(bus, Math.min(3500, f), now + 0.1 + i * 0.045, {
              volume: 0.095,
              duration: 1.65,
              pan: -0.5 + i * 0.25,
            });
          });
        }
      } catch {
        // Ignore audio errors
      }
    },

    /**
     * Phase 4: Exact frame the chest lid swings open — official League of Legends Hextech chest opening SFX
     * (tiered Classic / Masterwork Hextech samples in public/audio/, with synthesized fallback).
     */
    playLidOpen(rarity = 'tier1') {
      stopAll(0.02);
      const bus = getRunningBus(false);
      if (!bus) return;
      try {
        const now = bus.ctx.currentTime;
        const tier = normalizeTierKey(rarity);
        const volByTier = { tier1: 0.84, tier2: 0.88, tier3: 0.94, tier4: 1.0 };
        const vol = volByTier[tier] || 0.88;

        // Riot Hextech studio SFX already include rich spatial tail -> keep synthetic wet send subtle (0.08)
        if (playRegisteredSample(bus, `lidOpen_${tier}`, now, vol, 0.08)) return;
        if (playRegisteredSample(bus, 'lidOpen', now, 0.86, 0.08)) return;

        playChestUnlatchAndBassDrop(bus, now, tier);
      } catch {
        // Ignore audio errors
      }
    },

    stopAll,
  };
}

// ================= STANDALONE ONE-SHOT EXPORTS (BACKWARD COMPATIBLE) =================

export function playTick(audioCtxRef, freq = 620, duration = 0.045, volume = 0.055, wave = 'triangle') {
  const bus = getAudioBus(audioCtxRef, true);
  if (!bus || bus.ctx.state !== 'running') return;
  try {
    const ctx = bus.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 3.2), now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    routeToBus(bus, gain, 0.92, 0.14, 0);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  } catch {
    // Bỏ qua nếu trình duyệt chặn audio
  }
}

export function playChestCharge(audioCtxRef, rarity = 'tier1') {
  const bus = getAudioBus(audioCtxRef, true);
  if (!bus || bus.ctx.state !== 'running') return;
  try {
    const now = bus.ctx.currentTime;
    const tier = normalizeTierKey(rarity);
    playWhoosh(bus, now, {
      duration: 1.25,
      startFreq: 240,
      peakFreq: tier === 'tier4' ? 2200 : 1400,
      endFreq: 520,
      volume: 0.1,
    });
  } catch {
    // Bỏ qua lỗi audio
  }
}

/**
 * Phase 5: Prize card reveal fanfare — acoustic Gufeng arrangement per rarity tier.
 */
export function playRarityReveal(audioCtxRef, rarity = 'tier1') {
  const bus = getAudioBus(audioCtxRef, false);
  if (!bus || bus.ctx.state !== 'running') return;
  try {
    const ctx = bus.ctx;
    const now = ctx.currentTime;
    const tier = normalizeTierKey(rarity);

    if (playRegisteredSample(bus, `reveal_${tier}`, now, 0.72, 0.3)) return;

    if (tier === 'tier1') {
      // Tier 1: Modest, gentle 3-note Guzheng cadence + soft jade chime
      const notes = [PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4];
      notes.forEach((f, i) => {
        playGuzhengPluck(bus, f, now + i * 0.078, {
          volume: 0.11,
          duration: 0.95,
          brightness: 3.3,
          pan: -0.22 + i * 0.22,
        });
      });
      playJadeBell(bus, PENTATONIC.D5, now + 0.17, { volume: 0.058, duration: 1.1, pan: 0.08 });
    } else if (tier === 'tier2') {
      // Tier 2 (Azure Blue): Sparkling 5-note pentatonic uplift + crystal cascade
      const notes = [PENTATONIC.D4, PENTATONIC.E4, PENTATONIC.A4, PENTATONIC.B4, PENTATONIC.D5];
      notes.forEach((f, i) => {
        playGuzhengPluck(bus, f, now + i * 0.058, {
          volume: 0.135,
          duration: 1.25,
          brightness: 4.4,
          pan: -0.4 + i * 0.2,
        });
      });
      playWarmPadChord(bus, [PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4], now + 0.03, {
        volume: 0.068,
        attack: 0.08,
        duration: 1.45,
        filterStart: 680,
        filterPeak: 2250,
      });
      [PENTATONIC.Fs5, PENTATONIC.A5, PENTATONIC.D6].forEach((f, i) => {
        playCrystalSparkle(bus, f, now + 0.18 + i * 0.07, {
          volume: 0.075,
          duration: 0.95,
          pan: -0.3 + i * 0.3,
        });
      });
    } else if (tier === 'tier3') {
      // Tier 3 (Royal Purple): Ceremonial drum + bronze bell + 6-note Guzheng arpeggio + radiant halo
      playWarDrum(bus, now, { volume: 0.16, pitch: 70, punch: 1.05 });
      playBronzeGong(bus, 146.83, now, { volume: 0.125, duration: 1.85, shimmer: true });
      playWarmPadChord(bus, [PENTATONIC.D3, PENTATONIC.A3, PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.D5], now, {
        volume: 0.098,
        attack: 0.07,
        duration: 1.9,
        filterStart: 740,
        filterPeak: 2750,
      });
      const notes = [PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.B4, PENTATONIC.D5, PENTATONIC.Fs5];
      notes.forEach((f, i) => {
        playGuzhengPluck(bus, f, now + i * 0.054, {
          volume: 0.145,
          duration: 1.5,
          brightness: 4.9,
          pan: -0.5 + i * 0.2,
        });
      });
      [PENTATONIC.A5, PENTATONIC.D6, PENTATONIC.Fs6].forEach((f, i) => {
        playJadeBell(bus, f, now + 0.22 + i * 0.085, {
          volume: 0.088,
          duration: 1.75,
          pan: -0.35 + i * 0.35,
        });
      });
    } else {
      // Tier 4 (IMPERIAL GOLD JACKPOT): Full Grand Celebration — Gong + War Drum + Golden Brass + Dual Glissando + Cascading Chimes
      playWarDrum(bus, now, { volume: 0.22, pitch: 58, punch: 1.35 });
      playBronzeGong(bus, PENTATONIC.D3, now, { volume: 0.19, duration: 2.9, shimmer: true });
      playGoldenBrassSwell(
        bus,
        [PENTATONIC.D3, PENTATONIC.A3, PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.D5],
        now,
        {
          volume: 0.135,
          duration: 2.6,
        }
      );
      const gliss = [
        PENTATONIC.D4,
        PENTATONIC.E4,
        PENTATONIC.Fs4,
        PENTATONIC.A4,
        PENTATONIC.B4,
        PENTATONIC.D5,
        PENTATONIC.E5,
        PENTATONIC.Fs5,
        PENTATONIC.A5,
      ];
      gliss.forEach((f, i) => {
        playGuzhengPluck(bus, f, now + i * 0.044, {
          volume: 0.145 + i * 0.005,
          duration: 1.8,
          brightness: 5.5,
          pan: -0.6 + (i / (gliss.length - 1)) * 1.2,
        });
      });
      // Echo shimmer flourish an octave higher
      [PENTATONIC.D5, PENTATONIC.Fs5, PENTATONIC.A5, PENTATONIC.D6, PENTATONIC.E6, PENTATONIC.Fs6].forEach(
        (f, i) => {
          playCrystalSparkle(bus, f, now + 0.42 + i * 0.068, {
            volume: 0.082,
            duration: 1.25,
            pan: 0.55 - (i / 5) * 1.1,
          });
        }
      );
      [PENTATONIC.D6, PENTATONIC.E6, PENTATONIC.Fs6].forEach((f, i) => {
        playJadeBell(bus, f, now + 0.34 + i * 0.12, {
          volume: 0.098,
          duration: 2.2,
          pan: -0.35 + i * 0.35,
        });
      });
    }
  } catch {
    // Bỏ qua lỗi audio
  }
}

export function playGiveawayWin(audioCtxRef, isExact = false) {
  const bus = getAudioBus(audioCtxRef, true);
  if (!bus || bus.ctx.state !== 'running') return;
  try {
    const now = bus.ctx.currentTime;
    if (isExact) {
      playBronzeGong(bus, PENTATONIC.D3, now, { volume: 0.14, duration: 2.2, shimmer: true });
    }
    playWarmPadChord(
      bus,
      isExact
        ? [PENTATONIC.D3, PENTATONIC.A3, PENTATONIC.D4, PENTATONIC.Fs4]
        : [PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4],
      now,
      {
        volume: isExact ? 0.095 : 0.07,
        attack: 0.07,
        duration: isExact ? 2.0 : 1.4,
      }
    );
    const notes = isExact
      ? [PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.D5, PENTATONIC.Fs5, PENTATONIC.A5]
      : [PENTATONIC.D4, PENTATONIC.Fs4, PENTATONIC.A4, PENTATONIC.D5];
    notes.forEach((freq, idx) => {
      playGuzhengPluck(bus, freq, now + idx * 0.068, {
        volume: isExact ? 0.14 : 0.125,
        duration: 1.35,
        brightness: 4.5,
        pan: -0.4 + (idx / Math.max(1, notes.length - 1)) * 0.8,
      });
    });
    playJadeBell(bus, isExact ? PENTATONIC.D6 : PENTATONIC.A5, now + notes.length * 0.065, {
      volume: 0.085,
      duration: 1.5,
      pan: 0.15,
    });
  } catch {
    // Bỏ qua lỗi audio
  }
}
