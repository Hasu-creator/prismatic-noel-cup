function getAudioContext(audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

export function playTick(audioCtxRef, freq = 620, duration = 0.045, volume = 0.055, wave = 'triangle') {
  const ctx = getAudioContext(audioCtxRef);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.01);
  } catch {
    // Bỏ qua nếu trình duyệt chặn audio
  }
}

export function playChestCharge(audioCtxRef, rarity = 'tier1') {
  const ctx = getAudioContext(audioCtxRef);
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const isTop = rarity === 'tier4' || rarity === 'legendary';
    const isMid = rarity === 'tier3' || rarity === 'epic';
    const baseFreq = isTop ? 300 : isMid ? 250 : rarity === 'tier2' ? 230 : 210;
    const endFreq = isTop ? 1040 : isMid ? 800 : rarity === 'tier2' ? 660 : 540;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 1.45);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.6);
  } catch {
    // Bỏ qua lỗi audio
  }
}

export function playRarityReveal(audioCtxRef, rarity = 'tier1') {
  const ctx = getAudioContext(audioCtxRef);
  if (!ctx) return;
  try {
    const presets = {
      tier1: {
        notes: [493.88, 659.25, 783.99],
        step: 0.08,
        duration: 0.55,
        wave: 'triangle',
        volume: 0.07,
      },
      tier2: {
        notes: [440, 587.33, 739.99],
        step: 0.08,
        duration: 0.62,
        wave: 'triangle',
        volume: 0.075,
      },
      tier3: {
        notes: [440, 554.37, 659.25, 880],
        step: 0.085,
        duration: 0.72,
        wave: 'sine',
        volume: 0.08,
      },
      tier4: {
        notes: [523.25, 659.25, 783.99, 1046.5, 1318.51],
        step: 0.09,
        duration: 1.05,
        wave: 'triangle',
        volume: 0.09,
      },
    };
    const keyMap = { common: 'tier1', epic: 'tier3', legendary: 'tier4' };
    const cfg = presets[rarity] || presets[keyMap[rarity]] || presets.tier1;
    cfg.notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * cfg.step;
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(cfg.volume, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + cfg.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + cfg.duration + 0.04);
    });
  } catch {
    // Bỏ qua lỗi audio
  }
}

export function playGiveawayWin(audioCtxRef, isExact = false) {
  const ctx = getAudioContext(audioCtxRef);
  if (!ctx) return;
  try {
    const notes = isExact
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.075;
      osc.type = isExact ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(isExact ? 0.095 : 0.08, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.85);
    });
  } catch {
    // Bỏ qua lỗi audio
  }
}
