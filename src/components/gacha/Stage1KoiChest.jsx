import { useEffect, useId, useRef, useState } from 'react';
import { normalizeRarity } from '../../utils/gachaGiveaway';
import { createChestAudioController } from '../../utils/gachaAudio';

const TIER_ORDER = ['tier1', 'tier2', 'tier3', 'tier4'];

const TIER_PALETTES = {
  tier1: { main: '#6ee7b7', deep: '#34d399', light: '#d1fae5', rgb: '110, 231, 183', label: 'Lục Bảo', level: 1 },
  tier2: { main: '#38bdf8', deep: '#0284c7', light: '#bae6fd', rgb: '56, 189, 248', label: 'Lam Ngọc', level: 2 },
  tier3: { main: '#c084fc', deep: '#a855f7', light: '#f5d0fe', rgb: '192, 132, 252', label: 'Tử Tinh', level: 3 },
  tier4: { main: '#ffe29b', deep: '#f59e0b', light: '#fff8d6', rgb: '255, 226, 155', label: 'Kim Sắc', level: 4 },
};

const MAX_PETALS = 80;
const MIN_BLAST_PETALS = 40;
const FLAME_COUNT = 20;
const FLAME_HEIGHT_MUL = 1.18;
const BLAST_POWER = 1.18;
const BURST_DURATION = 0.28;
const SEG_STEP_DURATION = 5.92;
const UPGRADE_DURATION = 0.68;
const OPENED_HOLD_DURATION = 1.05;
const DEG2RAD = Math.PI / 180;
const PETAL_TYPES = ['lotusCurvedPink', 'lotusCuppedRose', 'lotusIvoryGold'];
const PETAL_WEIGHTS = [0.44, 0.3, 0.26];

// 6 physical apertures aligned strictly to real gaps on chest-tft-closed.png (768x768)
const LIGHT_APERTURES = [
  { p1: [0.455, 0.615], p2: [0.545, 0.615], ang1: -114, ang2: -66, lenMul: 0.96, delay: 0.0, str: 1.0 },
  { p1: [0.17, 0.618], p2: [0.38, 0.63], ang1: -162, ang2: -124, lenMul: 0.9, delay: 0.04, str: 0.92 },
  { p1: [0.62, 0.63], p2: [0.83, 0.618], ang1: -56, ang2: -18, lenMul: 0.9, delay: 0.04, str: 0.92 },
  { p1: [0.195, 0.445], p2: [0.158, 0.54], ang1: -156, ang2: -124, lenMul: 0.86, delay: 0.14, str: 0.88 },
  { p1: [0.805, 0.445], p2: [0.842, 0.54], ang1: -56, ang2: -24, lenMul: 0.86, delay: 0.14, str: 0.88 },
  { p1: [0.41, 0.445], p2: [0.59, 0.445], ang1: -106, ang2: -74, lenMul: 0.82, delay: 0.24, str: 0.82 },
];

function pickPetalType() {
  let r = Math.random();
  for (let i = 0; i < PETAL_TYPES.length; i += 1) {
    r -= PETAL_WEIGHTS[i];
    if (r <= 0) return PETAL_TYPES[i];
  }
  return PETAL_TYPES[0];
}

export default function Stage1KoiChest({
  rarity = 'tier1',
  canInteract = false,
  canContinue = false,
  isDrawing = false,
  remoteStep = null,
  audioCtxRef = null,
  soundEnabled = true,
  onTriggerDraw,
  onStepAdvance,
  onRevealReady,
  headerSlot = null,
  renderControls = null,
}) {
  const normalizedRarity = normalizeRarity(rarity);
  const palette = TIER_PALETTES[normalizedRarity] || TIER_PALETTES.tier1;
  const targetTierIdx = Math.max(0, TIER_ORDER.indexOf(normalizedRarity));
  const contourFilterId = useId().replace(/:/g, '');

  const [uiPhase, setUiPhase] = useState('idle');
  const [isHolding, setIsHolding] = useState(false);
  const [displayTierKey, setDisplayTierKey] = useState(null);
  const [visualLevel, setVisualLevel] = useState(0);

  const stageRef = useRef(null);
  const chestWrapRef = useRef(null);
  const chestBobRef = useRef(null);
  const backCanvasRef = useRef(null);
  const frontCanvasRef = useRef(null);
  const auraNeutralRef = useRef(null);
  const auraTierRef = useRef(null);
  const seamSvgRef = useRef(null);
  const lockFlareNeutralRef = useRef(null);
  const lockFlareTierRef = useRef(null);
  const lockCrossHRef = useRef(null);
  const lockCrossVRef = useRef(null);
  const flashRef = useRef(null);

  // Live props mirrored into refs for zero-rebind rAF loop
  const propsRef = useRef({
    palette,
    targetTierIdx,
    canInteract,
    canContinue,
    isDrawing,
    remoteStep,
    audioCtxRef,
    soundEnabled,
    onTriggerDraw,
    onStepAdvance,
    onRevealReady,
  });
  propsRef.current = {
    palette,
    targetTierIdx,
    canInteract,
    canContinue,
    isDrawing,
    remoteStep,
    audioCtxRef,
    soundEnabled,
    onTriggerDraw,
    onStepAdvance,
    onRevealReady,
  };

  // Fallback AudioContext ref if parent does not supply one
  const localAudioCtxRef = useRef(null);
  const audioCtrlRef = useRef(null);

  // Simulation state in ref (zero per-frame React state updates)
  const simRef = useRef({
    phase: 'idle', // 'idle' | 'charging' | 'burst' | 'shaking' | 'upgrading' | 'awaiting_next' | 'opened'
    charge: 0,
    phaseTime: 0,
    phaseStartClock: 0,
    stepStartClock: 0,
    elapsed: 0,
    spawnAccum: 0,
    surgePhase: 0,
    revealNotified: false,
    stepIdx: 0,
    stepTime: 0,
    hasAscended: false,
    holdingPointerId: null,
    holdingSource: null, // 'pointer' | 'key'
    petals: [],
    flames: [],
    sparks: [],
    shockwaves: [],
    inwardMotes: [],
    waterRipples: [],
    waterDrops: [],
    ambientRippleTimer: 0,
    agitateRippleTimer: 0,
    sprayTimer: 0,
    openWaveTimer: 0,
    waterAgitation: 0,
    waterGlowIntensity: 0,
    prevIsDrawing: false,
  });

  // Cached DOM geometry — updated strictly via ResizeObserver / window.resize / phase entry
  const metricsRef = useRef({
    stageW: 640,
    stageH: 420,
    chestLeft: 180,
    chestTop: 80,
    chestW: 280,
    chestH: 280,
    cx: 320,
    cy: 260,
    cw: 220,
    ch: 165,
    lx: 320,
    ly: 256,
    dpr: 1,
  });

  const measureRef = useRef(() => {});
  const enterChargingRef = useRef(() => {});
  const releaseRef = useRef(() => {});
  const warmBeamSpriteRef = useRef(() => {});

  useEffect(() => {
    warmBeamSpriteRef.current?.();
  }, [palette.rgb]);

  useEffect(() => {
    audioCtrlRef.current?.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const stageEl = stageRef.current;
    const chestEl = chestWrapRef.current;
    const backCanvas = backCanvasRef.current;
    const frontCanvas = frontCanvasRef.current;
    if (!stageEl || !chestEl || !backCanvas || !frontCanvas) return undefined;

    const backCtx = backCanvas.getContext('2d');
    const frontCtx = frontCanvas.getContext('2d');
    if (!backCtx || !frontCtx) return undefined;

    const sim = simRef.current;
    const m = metricsRef.current;
    let backHasContent = true;
    let frontHasContent = true;

    // Resolve shared AudioContext ref & create visual-driven ChestAudioController
    const resolvedAudioRef = propsRef.current.audioCtxRef || localAudioCtxRef;
    const audioCtrl = createChestAudioController(resolvedAudioRef);
    audioCtrl.setEnabled(propsRef.current.soundEnabled);
    audioCtrlRef.current = audioCtrl;

    // Adaptive low-end device detection (hardware hints + runtime idle FPS EMA)
    const hwCores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 8;
    const devMem = typeof navigator !== 'undefined' ? navigator.deviceMemory : 8;
    let lowPerfMode = Boolean((hwCores && hwCores <= 4) || (devMem && devMem <= 4));
    let idleFrameCount = 0;
    let emaFrameMs = 16.6;

    const getPerfBudgets = () =>
      lowPerfMode
        ? {
            maxPetals: 44,
            minBlastPetals: 24,
            maxFlames: 10,
            maxSparks: 85,
            reflSliceStep: 8,
          }
        : {
            maxPetals: MAX_PETALS,
            minBlastPetals: MIN_BLAST_PETALS,
            maxFlames: FLAME_COUNT,
            maxSparks: 180,
            reflSliceStep: 4,
          };

    // Monotonic Master Clock anchored to AudioContext.currentTime when actively advancing,
    // with automatic fallback to performance.now() if audio hardware stalls (e.g. no output device).
    let clockUseAudio = false;
    let clockBias = 0;
    let lastMasterClock = performance.now() / 1000;
    let lastObservedAudioTime = -1;
    let lastAudioAdvancePerf = performance.now();
    let hiddenAtClock = null;

    const getMasterClock = () => {
      const perfNowMs = performance.now();
      const perfSec = perfNowMs / 1000;
      const ctx = resolvedAudioRef.current;
      let audioActive = false;
      if (ctx && ctx.state === 'running' && ctx.currentTime > 0) {
        if (ctx.currentTime !== lastObservedAudioTime) {
          lastObservedAudioTime = ctx.currentTime;
          lastAudioAdvancePerf = perfNowMs;
        }
        // Only trust audio hardware clock if it has advanced within the last 120ms
        audioActive = perfNowMs - lastAudioAdvancePerf < 120;
      }
      const raw = audioActive ? ctx.currentTime : perfSec;
      if (audioActive !== clockUseAudio) {
        clockBias = lastMasterClock - raw;
        clockUseAudio = audioActive;
      }
      const next = raw + clockBias;
      if (next >= lastMasterClock) {
        lastMasterClock = next;
      }
      return lastMasterClock;
    };

    // Zero-reflow GPU flash via Web Animations API (avoids layout thrashing inside rAF)
    let activeFlashAnim = null;
    const triggerFlash = (background, startOpacity, durationMs, fallbackClass) => {
      const el = flashRef.current;
      if (!el) return;
      el.style.background = background;
      if (typeof el.animate === 'function') {
        if (activeFlashAnim) {
          try {
            activeFlashAnim.cancel();
          } catch {
            // Ignore cancel failure
          }
        }
        el.classList.remove('gacha-flash-fade', 'tyhb-blast-flash-fade', 'tyhb-upgrade-flash-fade');
        activeFlashAnim = el.animate(
          [{ opacity: startOpacity }, { opacity: 0 }],
          { duration: durationMs, easing: 'ease-out', fill: 'forwards' }
        );
      } else {
        el.classList.remove('gacha-flash-fade', 'tyhb-blast-flash-fade', 'tyhb-upgrade-flash-fade');
        void el.offsetWidth;
        el.classList.add(fallbackClass);
      }
    };

    const setPhase = (nextPhase) => {
      if (sim.phase === nextPhase) return;
      sim.phase = nextPhase;
      sim.phaseTime = 0;
      sim.phaseStartClock = getMasterClock();
      if (chestWrapRef.current) {
        chestWrapRef.current.dataset.state = nextPhase;
      }
      setUiPhase(nextPhase);
    };

    const updateMetrics = () => {
      const cRect = chestEl.getBoundingClientRect();
      const stageW = Math.max(1, window.innerWidth);
      const stageH = Math.max(1, window.innerHeight);
      const dpr = lowPerfMode
        ? Math.min(window.devicePixelRatio || 1, 1)
        : stageW >= 900
          ? 1
          : Math.min(window.devicePixelRatio || 1, 1.25);

      const targetW = Math.round(stageW * dpr);
      const targetH = Math.round(stageH * dpr);
      if (backCanvas.width !== targetW || backCanvas.height !== targetH) {
        backCanvas.width = targetW;
        backCanvas.height = targetH;
        backHasContent = true;
      }
      if (frontCanvas.width !== targetW || frontCanvas.height !== targetH) {
        frontCanvas.width = targetW;
        frontCanvas.height = targetH;
        frontHasContent = true;
      }
      backCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      frontCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      m.stageW = stageW;
      m.stageH = stageH;
      m.dpr = dpr;
      m.chestLeft = cRect.left;
      m.chestTop = cRect.top;
      m.chestW = Math.max(140, cRect.width);
      m.chestH = Math.max(140, cRect.height);
      m.cx = m.chestLeft + m.chestW * 0.5;
      m.cy = m.chestTop + m.chestH * 0.6;
      m.cw = Math.max(140, m.chestW * 0.78);
      m.ch = Math.max(115, m.chestH * 0.58);
      m.lx = m.chestLeft + m.chestW * 0.5;
      m.ly = m.chestTop + m.chestH * 0.632;
    };
    measureRef.current = updateMetrics;

    const addRing = (x, y, r, maxR, maxLife, color, aspect = 0.42, front = true, width = 3.5) => {
      if (sim.shockwaves.length > 36) return;
      sim.shockwaves.push({ x, y, r, maxR, life: 0, maxLife, color, aspect, front, width });
    };

    const spawnSwirlPetal = (extraBoost = 0, spreadY = false) => {
      const rBase = m.cw * (0.62 + Math.random() * 0.56 + extraBoost * 0.14);
      const theta = Math.random() * Math.PI * 2;
      const yOff = spreadY
        ? m.ch * (-0.55 + Math.random() * 1.45)
        : m.ch * (0.58 + Math.random() * 0.42);
      const laneOffset = (Math.random() - 0.5) * 0.16;
      const tilt = -0.24 + laneOffset;
      return {
        mode: 'swirl',
        type: pickPetalType(),
        theta,
        radius: rBase,
        targetRadius: rBase * (0.86 + Math.random() * 0.18),
        yOff,
        vyUp: 62 + Math.random() * 62,
        omega: 1.55 + Math.random() * 0.55,
        tilt,
        x: m.cx + Math.cos(theta) * rBase,
        y: m.cy + yOff,
        z: Math.sin(theta),
        vx: 0,
        vy: 0,
        zVel: 0,
        scaleX: -Math.sin(theta),
        rot: tilt - Math.cos(theta) * 0.22,
        tumble: Math.random() * Math.PI * 2,
        vTumble: 1.1 + Math.random() * 1.0,
        size: 0.36 + Math.random() * 0.26,
        alpha: 0,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.2,
      };
    };

    const spawnChiFlame = (rgbOverride = null) => {
      const xNorm = (Math.random() - 0.5) * 2;
      const shaped = Math.sign(xNorm) * Math.pow(Math.abs(xNorm), 0.85);
      // Tightened teardrop silhouette strictly inside chest lower flanks
      const bell = Math.pow(Math.max(0, Math.cos(shaped * Math.PI * 0.5)), 1.6);
      return {
        x: m.cx + shaped * m.cw * 0.28,
        y: m.cy + m.ch * (0.28 - bell * 0.08 + Math.random() * 0.08),
        w: 22 + bell * 44 + Math.random() * 12,
        h: (110 + bell * 185 + Math.random() * 50) * FLAME_HEIGHT_MUL,
        tilt: -shaped * 0.34,
        riseSpeed: 64 + Math.random() * 88,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 2.5 + bell * 5,
        rgb: rgbOverride,
        life: 0,
        maxLife: 0.44 + Math.random() * 0.32,
        isFront: Math.random() < 0.16,
        isBright: Math.random() < 0.38,
      };
    };

    const spawnInwardSuction = (dt, lvl, pal, boost = 1) => {
      const maxCount = lowPerfMode ? (lvl === 4 ? 18 : 12) : (lvl === 4 ? 34 : 20);
      const rate = (lowPerfMode ? (lvl === 4 ? 24 : 15) : (lvl === 4 ? 44 : 26)) * boost;
      if (sim.inwardMotes.length < maxCount && Math.random() < dt * rate) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.max(m.cw, m.ch) * (1.25 + Math.random() * 0.85);
        sim.inwardMotes.push({
          x: m.cx + Math.cos(ang) * dist,
          y: m.cy + Math.sin(ang) * dist * 0.82,
          speed: ((lvl === 4 ? 270 : 195) + Math.random() * 145) * boost,
          color: Math.random() < 0.35 ? '#ffffff' : pal.light,
          r: 1.4 + Math.random() * 2.1,
        });
      }
    };

    const updateAndDrawInwardMotes = (dt) => {
      if (sim.inwardMotes.length === 0) return;
      frontHasContent = true;
      for (let i = sim.inwardMotes.length - 1; i >= 0; i -= 1) {
        const mt = sim.inwardMotes[i];
        const dx = m.lx - mt.x;
        const dy = m.ly - mt.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 14) {
          sim.inwardMotes.splice(i, 1);
          continue;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const step = mt.speed * dt;
        const px = mt.x;
        const py = mt.y;
        mt.x += nx * step;
        mt.y += ny * step;
        frontCtx.save();
        frontCtx.globalCompositeOperation = 'lighter';
        frontCtx.strokeStyle = mt.color;
        frontCtx.globalAlpha = Math.min(0.88, dist / 140);
        frontCtx.lineWidth = mt.r;
        frontCtx.lineCap = 'round';
        frontCtx.beginPath();
        frontCtx.moveTo(px - nx * 11, py - ny * 11);
        frontCtx.lineTo(mt.x, mt.y);
        frontCtx.stroke();
        frontCtx.restore();
      }
    };

    const emitSparks = (x, y, count, color, speedMin = 40, speedMax = 210, lifeMax = 0.85, front = true, upBias = 0) => {
      const maxSparks = getPerfBudgets().maxSparks;
      if (sim.sparks.length > maxSparks) return;
      const actualCount = lowPerfMode ? Math.max(4, Math.round(count * 0.55)) : count;
      for (let i = 0; i < actualCount; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        sim.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - upBias,
          r: 1.5 + Math.random() * 2.8,
          color,
          life: 0,
          maxLife: 0.35 + Math.random() * Math.max(0.1, lifeMax - 0.35),
          front,
          star: Math.random() < 0.35,
        });
      }
    };

    const resetChestVisuals = () => {
      if (chestBobRef.current) chestBobRef.current.style.transform = '';
      if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0.36';
      if (auraTierRef.current) {
        auraTierRef.current.style.opacity = '0';
        auraTierRef.current.style.transform = 'translate(-50%, -50%) scale(1)';
      }
      if (seamSvgRef.current) seamSvgRef.current.style.opacity = '0';
      if (lockFlareNeutralRef.current) {
        lockFlareNeutralRef.current.style.opacity = '0.06';
        lockFlareNeutralRef.current.style.transform = 'scale(0.45)';
      }
      if (lockFlareTierRef.current) {
        lockFlareTierRef.current.style.opacity = '0';
        lockFlareTierRef.current.style.transform = 'scale(0.85)';
      }
      if (lockCrossHRef.current) {
        lockCrossHRef.current.style.opacity = '0';
        lockCrossHRef.current.style.transform = 'translate(-50%, -50%) scaleX(0)';
      }
      if (lockCrossVRef.current) {
        lockCrossVRef.current.style.opacity = '0';
        lockCrossVRef.current.style.transform = 'translate(-50%, -50%) scaleY(0)';
      }
      if (flashRef.current) {
        if (activeFlashAnim) {
          try {
            activeFlashAnim.cancel();
          } catch {
            // Ignore cancel failure
          }
          activeFlashAnim = null;
        }
        flashRef.current.style.opacity = '0';
        flashRef.current.classList.remove('gacha-flash-fade', 'tyhb-blast-flash-fade', 'tyhb-upgrade-flash-fade');
      }
    };

    const resetToIdle = () => {
      audioCtrl.stopAll(0.05);
      sim.charge = 0;
      sim.spawnAccum = 0;
      sim.surgePhase = 0;
      sim.revealNotified = false;
      sim.stepIdx = 0;
      sim.stepTime = 0;
      sim.hasAscended = false;
      sim.holdingPointerId = null;
      sim.holdingSource = null;
      sim.petals.length = 0;
      sim.flames.length = 0;
      sim.sparks.length = 0;
      sim.shockwaves.length = 0;
      sim.inwardMotes.length = 0;
      sim.waterDrops.length = 0;
      sim.agitateRippleTimer = 0;
      sim.sprayTimer = 0;
      sim.openWaveTimer = 0;
      sim.waterAgitation = 0;
      sim.waterGlowIntensity = 0;
      setIsHolding(false);
      setDisplayTierKey(null);
      setVisualLevel(0);
      setPhase('idle');
      resetChestVisuals();
    };

    const canStartInteraction = () => {
      if (sim.phase === 'idle') return Boolean(propsRef.current.canInteract);
      if (sim.phase === 'awaiting_next') return Boolean(propsRef.current.canContinue);
      return false;
    };

    const startReleaseBlast = (fromUserGesture = false, resetStepToZero = true) => {
      updateMetrics();
      const power = (0.72 + sim.charge * 0.65) * BLAST_POWER;
      const budgets = getPerfBudgets();
      if (resetStepToZero) {
        sim.stepIdx = 0;
        sim.hasAscended = false;
        setDisplayTierKey('tier1');
        setVisualLevel(1);
      } else {
        const curKey = TIER_ORDER[sim.stepIdx] || 'tier1';
        setDisplayTierKey(curKey);
        setVisualLevel(sim.stepIdx + 1);
      }
      sim.stepTime = 0;
      setIsHolding(false);
      sim.holdingPointerId = null;
      sim.holdingSource = null;
      if (chestBobRef.current) chestBobRef.current.style.transform = '';

      audioCtrl.playBurst(0.6 + sim.charge * 0.55, fromUserGesture);

      // Guarantee a rich blast even on a very quick tap-release
      while (sim.petals.length < budgets.minBlastPetals) {
        const p = spawnSwirlPetal();
        const ang = Math.random() * Math.PI * 2;
        const dist = 24 + Math.random() * m.cw * 0.52;
        p.x = m.cx + Math.cos(ang) * dist;
        p.y = m.cy + Math.sin(ang) * dist * 0.98;
        p.z = (Math.random() - 0.3) * 1.4;
        p.alpha = 1;
        sim.petals.push(p);
      }

      // Blast every swirling lotus petal in a graceful 360° blooming spiral wave
      sim.petals.forEach((p) => {
        p.mode = 'blasted';
        const dx = p.x - m.cx;
        const dy = p.y - m.cy;
        const dist = Math.hypot(dx, dy);
        const ang = dist > 6 ? Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.24 : Math.random() * Math.PI * 2;
        const spd = (420 + Math.random() * 520) * power;
        const tangSpd = (140 + Math.random() * 120) * power;
        p.vx = Math.cos(ang) * spd - Math.sin(ang) * tangSpd;
        p.vy = (Math.sin(ang) * spd + Math.cos(ang) * tangSpd) * 1.32 - (65 + Math.random() * 150);
        p.zVel = p.z > 0.28 ? 0.65 + Math.random() * 1.1 : (Math.random() - 0.45) * 0.4;
        p.vTumble = 2.2 + Math.random() * 1.4;
        p.alpha = 1;
        p.life = 0;
        p.maxLife = 1.9 + Math.random() * 1.05;
      });

      const curPal = TIER_PALETTES[TIER_ORDER[sim.stepIdx]] || TIER_PALETTES.tier1;
      const ringPrimary = sim.hasAscended ? curPal.light : '#fff0b8';
      const ringSecondary = sim.hasAscended ? curPal.main : '#ffe394';
      const sparkColor = sim.hasAscended ? curPal.light : '#fff4cf';
      const flashBg = sim.hasAscended
        ? `radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(${curPal.rgb}, 0.45) 45%, transparent 78%)`
        : 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,232,162,0.45) 45%, transparent 78%)';

      const maxR = Math.max(m.stageW, m.stageH) * 0.58;
      addRing(m.cx, m.cy + m.ch * 0.52, 22, maxR, 0.56, ringPrimary, 0.32, true, 6.2);
      addRing(m.cx, m.cy, 18, maxR * 0.72, 0.46, '#ffffff', 0.68, true, 5.2);
      addRing(m.cx, m.cy, 14, m.cw * 2.1, 0.38, ringSecondary, 0.95, true, 4.0);
      emitSparks(m.cx, m.cy, 34, sparkColor, 140, 420 * power, 0.72, true, 40);
      emitWaterSurge(0.75 + sim.charge * 0.45, sim.hasAscended ? curPal.rgb : '196, 240, 234', Math.round(9 + sim.charge * 8));

      triggerFlash(flashBg, 0.6, 340, 'tyhb-blast-flash-fade');

      setPhase('burst');
    };

    const enterCharging = () => {
      if (!canStartInteraction()) return;
      sim.charge = 0.06;
      sim.spawnAccum = 0;
      sim.surgePhase = 0;
      if (!sim.hasAscended) {
        setDisplayTierKey(null);
      }
      const flameRgb = sim.hasAscended
        ? (TIER_PALETTES[TIER_ORDER[sim.stepIdx]] || TIER_PALETTES.tier1).rgb
        : null;
      const initialPetals = lowPerfMode ? 5 : 8;
      const initialFlames = lowPerfMode ? 3 : 5;
      for (let i = 0; i < initialPetals; i += 1) sim.petals.push(spawnSwirlPetal(0, true));
      for (let i = 0; i < initialFlames; i += 1) sim.flames.push(spawnChiFlame(flameRgb));
      setIsHolding(true);
      setPhase('charging');
      audioCtrl.startCharging();
      if (chestBobRef.current) chestBobRef.current.style.transform = '';
    };
    enterChargingRef.current = enterCharging;

    const releaseToOpen = () => {
      if (sim.phase !== 'charging') return;
      sim.holdingPointerId = null;
      sim.holdingSource = null;
      setIsHolding(false);
      if (!sim.hasAscended && sim.stepIdx === 0) {
        if (typeof propsRef.current.onTriggerDraw === 'function') {
          propsRef.current.onTriggerDraw();
        }
        startReleaseBlast(true, true);
      } else {
        if (typeof propsRef.current.onStepAdvance === 'function') {
          propsRef.current.onStepAdvance(sim.stepIdx);
        }
        startReleaseBlast(true, false);
      }
    };
    releaseRef.current = releaseToOpen;

    const enterOpened = () => {
      const finalKey = TIER_ORDER[propsRef.current.targetTierIdx] || 'tier1';
      const t = TIER_PALETTES[finalKey] || propsRef.current.palette;
      setDisplayTierKey(finalKey);
      setVisualLevel(propsRef.current.targetTierIdx + 1);
      setPhase('opened');
      sim.revealNotified = false;
      sim.inwardMotes.length = 0;
      audioCtrl.playLidOpen(finalKey);
      if (chestBobRef.current) chestBobRef.current.style.transform = '';
      if (seamSvgRef.current) seamSvgRef.current.style.opacity = '0';
      if (lockFlareNeutralRef.current) lockFlareNeutralRef.current.style.opacity = '0';
      if (lockFlareTierRef.current) lockFlareTierRef.current.style.opacity = '0';
      if (lockCrossHRef.current) lockCrossHRef.current.style.opacity = '0';
      if (lockCrossVRef.current) lockCrossVRef.current.style.opacity = '0';
      if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0';
      if (auraTierRef.current) {
        const openedScale = propsRef.current.targetTierIdx >= 3 ? 1.18 : propsRef.current.targetTierIdx >= 2 ? 1.1 : 1.04;
        auraTierRef.current.style.opacity = '0.96';
        auraTierRef.current.style.transform = `translate(-50%, -50%) scale(${openedScale})`;
      }

      triggerFlash(
        `radial-gradient(circle, #ffffff 10%, ${t.light} 42%, rgba(${t.rgb}, 0.42) 72%, transparent 100%)`,
        1.0,
        550,
        'gacha-flash-fade'
      );

      const maxR = Math.max(m.stageW, m.stageH) * 0.55;
      addRing(m.cx, m.cy - m.ch * 0.05, 20, maxR, 0.72, t.light, 0.56, true, 5.5);
      addRing(m.cx, m.cy - m.ch * 0.05, 12, maxR * 0.78, 0.58, t.main, 0.56, true, 4.2);
      emitSparks(m.cx, m.cy - m.ch * 0.08, 48, t.light, 85, 360, 1.1, true, 110);
      emitSparks(m.cx, m.cy - m.ch * 0.08, 28, t.main, 65, 270, 1.15, false, 90);
      emitSparks(m.cx, m.cy - m.ch * 0.08, 20, '#ffffff', 55, 310, 0.85, true, 130);
      emitWaterSurge(1.25, t.rgb, 18);
    };

    // Pre-baked soft Gaussian volumetric sheet sprite cache (mystery white + tier RGB)
    const beamSpriteCache = new Map();

    const getBeamSprite = (rgb) => {
      if (beamSpriteCache.has(rgb)) {
        return beamSpriteCache.get(rgb);
      }
      const sw = 128;
      const sh = 128;
      const c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      const sctx = c.getContext('2d');
      sctx.clearRect(0, 0, sw, sh);

      // Pure analytical 2D Gaussian-feathered flaring sheet (origin x=0..1 at bottom center, flaring upward to full width at top)
      const img = sctx.createImageData(sw, sh);
      const data = img.data;
      const [tr, tg, tb] = rgb.split(',').map((v) => parseInt(v.trim(), 10));

      for (let y = 0; y < sh; y += 1) {
        // v: 0 at aperture origin (bottom), 1 at far sky edge (top)
        const v = 1 - y / (sh - 1);
        // Smooth longitudinal fade (bright right from slit, dissolving softly to 0 at far edge)
        const longAlpha = Math.pow(1 - v, 1.55);
        // Flaring beam half-width: narrow slit (0.06) expanding smoothly to sleek wide cone (0.44)
        const halfW = 0.06 + v * 0.38;
        // Soft white-hot core mix right near the slit
        const whiteMix = Math.pow(1 - v, 3.6) * 0.62;

        for (let x = 0; x < sw; x += 1) {
          const u = x / (sw - 1) - 0.5; // -0.5 .. +0.5
          const dist = Math.abs(u) / halfW;
          if (dist >= 1.25) continue;
          // Velvety Gaussian cross-section across the sheet width (zero hard edge, zero banding)
          const latAlpha = Math.exp(-(dist * dist) * 5.2);
          // Subtle internal volumetric core
          const coreBoost = 1 + 0.32 * Math.exp(-(u * u) / (halfW * halfW * 0.14));
          const a = Math.min(1, longAlpha * latAlpha * coreBoost * 0.44);
          if (a <= 0.002) continue;

          const wm = whiteMix * Math.exp(-(dist * dist) * 2.8);
          const idx = (y * sw + x) * 4;
          data[idx] = Math.round(tr + (255 - tr) * wm);
          data[idx + 1] = Math.round(tg + (255 - tg) * wm);
          data[idx + 2] = Math.round(tb + (255 - tb) * wm);
          data[idx + 3] = Math.round(a * 255);
        }
      }
      sctx.putImageData(img, 0, 0);

      beamSpriteCache.set(rgb, c);
      return c;
    };
    // Pre-baked analytical Gaussian teardrop flame sprite (cached per RGB)
    const flameCache = new Map();
    const getFlameSprite = (rgb) => {
      if (flameCache.has(rgb)) return flameCache.get(rgb);
      const sw = 64;
      const sh = 192;
      const c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      const fctx = c.getContext('2d');
      const img = fctx.createImageData(sw, sh);
      const d = img.data;
      const [tr, tg, tb] = rgb.split(',').map((v) => parseInt(v.trim(), 10));

      for (let y = 0; y < sh; y += 1) {
        const v = 1 - y / (sh - 1);
        const widthEnv = Math.max(0.06, Math.sin(Math.pow(v, 0.58) * Math.PI) * 0.44 + (1 - v) * 0.08);
        const longAlpha = Math.pow(1 - v, 1.18) * Math.min(1, v * 5.2 + 0.12);
        const coreWhite = Math.pow(1 - v, 2.2) * 0.75;
        const sway = Math.sin(v * 7.5) * 0.06 * v;

        for (let x = 0; x < sw; x += 1) {
          const u = x / (sw - 1) - 0.5 - sway;
          const dist = Math.abs(u) / widthEnv;
          if (dist >= 1.35) continue;
          const latAlpha = Math.exp(-(dist * dist) * 4.4);
          const innerCore = Math.exp(-(dist * dist) * 14.0);
          const a = Math.min(1, longAlpha * latAlpha * (0.72 + innerCore * 0.6));
          if (a <= 0.004) continue;
          const wm = Math.min(1, coreWhite * innerCore * 1.15);
          const idx = (y * sw + x) * 4;
          d[idx] = Math.round(tr + (255 - tr) * wm);
          d[idx + 1] = Math.round(tg + (255 - tg) * wm);
          d[idx + 2] = Math.round(tb + (255 - tb) * wm);
          d[idx + 3] = Math.round(a * 255);
        }
      }
      fctx.putImageData(img, 0, 0);
      flameCache.set(rgb, c);
      return c;
    };

    warmBeamSpriteRef.current = () => {
      const rgb = propsRef.current.palette.rgb;
      getBeamSprite(rgb);
      getFlameSprite(rgb);
    };

    // Pre-baked sculpted organic asymmetric translucent lotus petal sprites (96x64)
    const makeSculptedLotusPetal = (variant) => {
      const w = 96;
      const h = 64;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.translate(w * 0.5, h * 0.5);

      const glow = ctx.createRadialGradient(4, -2, 4, 0, 0, 44);
      if (variant === 'lotusIvoryGold') {
        glow.addColorStop(0, 'rgba(255, 236, 178, 0.30)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        glow.addColorStop(0, 'rgba(255, 176, 202, 0.30)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 24, -0.06, 0, Math.PI * 2);
      ctx.fill();

      const tracePetalPath = () => {
        ctx.beginPath();
        if (variant === 'lotusCurvedPink') {
          ctx.moveTo(-40, 8);
          ctx.bezierCurveTo(-24, -14, 10, -24, 38, -8);
          ctx.bezierCurveTo(42, -5, 41, -3, 37, -1);
          ctx.bezierCurveTo(14, 14, -18, 22, -40, 8);
        } else if (variant === 'lotusCuppedRose') {
          ctx.moveTo(-36, 11);
          ctx.bezierCurveTo(-22, -16, 14, -26, 36, -6);
          ctx.bezierCurveTo(39, -2, 34, 4, 27, 8);
          ctx.bezierCurveTo(8, 20, -20, 20, -36, 11);
        } else {
          ctx.moveTo(-41, 6);
          ctx.bezierCurveTo(-22, -15, 12, -20, 40, -5);
          ctx.bezierCurveTo(34, 6, 8, 17, -18, 15);
          ctx.bezierCurveTo(-28, 14, -36, 10, -41, 6);
        }
        ctx.closePath();
      };

      const g = ctx.createLinearGradient(-38, 10, 39, -9);
      if (variant === 'lotusCurvedPink') {
        g.addColorStop(0, 'rgba(255, 248, 246, 0.24)');
        g.addColorStop(0.26, 'rgba(255, 214, 226, 0.72)');
        g.addColorStop(0.68, 'rgba(244, 132, 166, 0.90)');
        g.addColorStop(1, 'rgba(202, 68, 112, 0.96)');
      } else if (variant === 'lotusCuppedRose') {
        g.addColorStop(0, 'rgba(255, 246, 244, 0.28)');
        g.addColorStop(0.32, 'rgba(255, 202, 218, 0.78)');
        g.addColorStop(0.72, 'rgba(232, 108, 148, 0.92)');
        g.addColorStop(1, 'rgba(182, 54, 98, 0.96)');
      } else {
        g.addColorStop(0, 'rgba(255, 253, 244, 0.22)');
        g.addColorStop(0.34, 'rgba(255, 242, 206, 0.76)');
        g.addColorStop(0.76, 'rgba(245, 204, 132, 0.90)');
        g.addColorStop(1, 'rgba(218, 152, 74, 0.95)');
      }
      tracePetalPath();
      ctx.fillStyle = g;
      ctx.fill();

      ctx.save();
      tracePetalPath();
      ctx.clip();

      const shade = ctx.createLinearGradient(-4, -18, 8, 18);
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
      shade.addColorStop(0.45, 'rgba(255, 255, 255, 0.0)');
      shade.addColorStop(1, variant === 'lotusIvoryGold' ? 'rgba(160, 96, 36, 0.28)' : 'rgba(148, 36, 78, 0.28)');
      ctx.fillStyle = shade;
      ctx.fillRect(-50, -34, 100, 68);

      ctx.strokeStyle = variant === 'lotusIvoryGold' ? 'rgba(255, 252, 232, 0.44)' : 'rgba(255, 242, 248, 0.42)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-36, 7);
      ctx.quadraticCurveTo(-2, -3, 33, -6);
      ctx.moveTo(-34, 8);
      ctx.quadraticCurveTo(-6, -10, 22, -13);
      ctx.moveTo(-32, 9);
      ctx.quadraticCurveTo(-4, 7, 23, 5);
      ctx.stroke();

      ctx.restore();

      ctx.strokeStyle = variant === 'lotusIvoryGold' ? 'rgba(255, 254, 242, 0.72)' : 'rgba(255, 244, 248, 0.68)';
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (variant === 'lotusCuppedRose') {
        ctx.moveTo(-32, 6);
        ctx.bezierCurveTo(-18, -14, 14, -22, 33, -5);
      } else {
        ctx.moveTo(-35, 4);
        ctx.bezierCurveTo(-20, -13, 12, -20, 35, -6);
      }
      ctx.stroke();

      return c;
    };

    const petalSprites = {
      lotusCurvedPink: makeSculptedLotusPetal('lotusCurvedPink'),
      lotusCuppedRose: makeSculptedLotusPetal('lotusCuppedRose'),
      lotusIvoryGold: makeSculptedLotusPetal('lotusIvoryGold'),
    };

    // Ultra-fast silky volumetric light sheets (6 sprite blits/frame, < 0.5ms total, 100% GPU-friendly!)
    const drawLeakSheets = (ctx, intensity, time, rgbOverride = null) => {
      if (intensity <= 0.01) return;
      frontHasContent = true;
      const sprite = getBeamSprite(rgbOverride || propsRef.current.palette.rgb);
      const maxLen = Math.max(m.stageW, m.stageH) * 0.96;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let idx = 0; idx < LIGHT_APERTURES.length; idx += 1) {
        const ap = LIGHT_APERTURES[idx];
        const localP = Math.max(0, Math.min(1, (intensity - ap.delay) / Math.max(0.28, 1 - ap.delay)));
        if (localP <= 0.01) continue;
        const ease = localP * localP * (3 - 2 * localP);
        const flicker = 0.89 + 0.11 * Math.sin(time * (13 + idx * 2.7) + idx * 1.9);
        const a = Math.min(1, ease * flicker * ap.str);

        const sx1 = m.chestLeft + m.chestW * ap.p1[0];
        const sy1 = m.chestTop + m.chestH * ap.p1[1];
        const sx2 = m.chestLeft + m.chestW * ap.p2[0];
        const sy2 = m.chestTop + m.chestH * ap.p2[1];
        const mx = (sx1 + sx2) * 0.5;
        const my = (sy1 + sy2) * 0.5;
        const midAng = ((ap.ang1 + ap.ang2) * 0.5) * DEG2RAD;
        const spreadRad = Math.abs(ap.ang2 - ap.ang1) * DEG2RAD;
        const len = maxLen * ap.lenMul * (0.36 + ease * 0.64);
        const farWidth = Math.max(96, len * Math.tan(Math.min(0.58, spreadRad * 0.56)) * 1.65);

        ctx.save();
        ctx.translate(mx, my);
        // Sprite points straight UP (-PI/2), so rotate by midAng + PI/2
        ctx.rotate(midAng + Math.PI * 0.5);
        // Primary wide velvety atmospheric sheet
        ctx.globalAlpha = a * 0.72;
        ctx.drawImage(sprite, -farWidth * 0.5, -len, farWidth, len);
        // Inner drifting bright filament veil for rich living depth
        const driftAngle = Math.sin(time * (2.2 + idx * 0.6) + idx * 1.7) * 0.045;
        ctx.rotate(driftAngle);
        ctx.globalAlpha = a * 0.44;
        ctx.drawImage(sprite, -farWidth * 0.22, -len * 0.88, farWidth * 0.44, len * 0.88);
        ctx.restore();
      }

      ctx.restore();
    };

    const drawPetal = (ctx, p) => {
      const sprite = petalSprites[p.type];
      const depth01 = Math.max(0, Math.min(1, (p.z + 1) * 0.5));
      const scaleBase =
        p.mode === 'blasted'
          ? Math.max(0.55, Math.min(2.25, 0.72 + depth01 * 0.65 + Math.max(0, p.z - 0.5) * 0.78))
          : 0.68 + 0.48 * depth01;
      const w = sprite.width * p.size * scaleBase;
      const tumbleY = 0.62 + 0.38 * Math.abs(Math.cos(p.tumble));
      const h = sprite.height * p.size * scaleBase * tumbleY;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scaleX, 1);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    };

    const drawSpark = (ctx, p) => {
      const frac = 1 - p.life / p.maxLife;
      if (frac <= 0) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = Math.max(0, frac * (p.star ? 0.95 : 0.85));
      ctx.fillStyle = p.color;
      if (p.star) {
        const r = p.r * (0.8 + frac * 1.2);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.7);
        ctx.lineTo(r * 0.35, -r * 0.35);
        ctx.lineTo(r * 1.7, 0);
        ctx.lineTo(r * 0.35, r * 0.35);
        ctx.lineTo(0, r * 1.7);
        ctx.lineTo(-r * 0.35, r * 0.35);
        ctx.lineTo(-r * 1.7, 0);
        ctx.lineTo(-r * 0.35, -r * 0.35);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r * (0.5 + frac * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Preload chest sprites & build painterly inverted water reflection buffer (Option 1A)
    const closedChestImg = new Image();
    const openChestImg = new Image();
    let lastInvOpen = null;
    closedChestImg.onload = () => {
      lastInvOpen = null;
    };
    openChestImg.onload = () => {
      lastInvOpen = null;
    };
    closedChestImg.src = '/landing/img/gacha/chest-tft-closed.png';
    openChestImg.src = '/landing/img/gacha/chest-tft-open.png';

    const invBuf = document.createElement('canvas');
    invBuf.width = 256;
    invBuf.height = 128;
    const iCtx = invBuf.getContext('2d');
    const tmpBuf = document.createElement('canvas');
    tmpBuf.width = 128;
    tmpBuf.height = 64;
    const tCtx = tmpBuf.getContext('2d');
    const reflBuf = document.createElement('canvas');
    reflBuf.width = 288;
    reflBuf.height = 128;
    const rCtx = reflBuf.getContext('2d');

    const ensureInvBuffer = (wantOpen) => {
      if (lastInvOpen === wantOpen) return true;
      const img = wantOpen ? openChestImg : closedChestImg;
      if (!img.complete || img.naturalWidth === 0 || !iCtx || !tCtx || !rCtx) return false;
      const srcW = img.naturalWidth;
      const srcH = img.naturalHeight;
      const syBottom = srcH * 0.9297;
      const syTop = srcH * 0.35;
      const cropH = syBottom - syTop;

      iCtx.clearRect(0, 0, 256, 128);
      tCtx.clearRect(0, 0, 128, 64);
      tCtx.save();
      tCtx.translate(0, 64);
      tCtx.scale(1, -1);
      tCtx.drawImage(img, 0, syTop, srcW, cropH, 0, 0, 128, 64);
      tCtx.restore();

      iCtx.save();
      if ('filter' in iCtx) iCtx.filter = 'blur(2px)';
      iCtx.drawImage(tmpBuf, 0, 0, 128, 64, 0, 0, 256, 128);
      if ('filter' in iCtx) iCtx.filter = 'none';
      iCtx.restore();

      iCtx.save();
      iCtx.globalCompositeOperation = 'source-atop';
      const tint = iCtx.createLinearGradient(0, 0, 0, 120);
      tint.addColorStop(0, 'rgba(14, 64, 70, 0.38)');
      tint.addColorStop(0.45, 'rgba(12, 54, 64, 0.58)');
      tint.addColorStop(1, 'rgba(6, 32, 40, 0.84)');
      iCtx.fillStyle = tint;
      iCtx.fillRect(0, 0, 256, 128);
      iCtx.restore();

      iCtx.save();
      iCtx.globalCompositeOperation = 'destination-in';
      const fade = iCtx.createLinearGradient(0, 0, 0, 128);
      fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
      fade.addColorStop(0.18, 'rgba(0, 0, 0, 0.74)');
      fade.addColorStop(0.38, 'rgba(0, 0, 0, 0.48)');
      fade.addColorStop(0.6, 'rgba(0, 0, 0, 0.24)');
      fade.addColorStop(0.82, 'rgba(0, 0, 0, 0.08)');
      fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      iCtx.fillStyle = fade;
      iCtx.fillRect(0, 0, 256, 128);
      iCtx.restore();

      lastInvOpen = wantOpen;
      return true;
    };

    const drawBrokenArc = (ctx, cx, cy, rx, ry, aStart, aEnd, colorRgb, alpha, lw) => {
      const x1 = cx + Math.cos(aStart) * rx;
      const y1 = cy + Math.sin(aStart) * ry;
      const x2 = cx + Math.cos(aEnd) * rx;
      const y2 = cy + Math.sin(aEnd) * ry;
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, `rgba(${colorRgb}, 0)`);
      g.addColorStop(0.28, `rgba(${colorRgb}, ${alpha})`);
      g.addColorStop(0.5, `rgba(${colorRgb}, ${Math.min(1, alpha * 1.15)})`);
      g.addColorStop(0.72, `rgba(${colorRgb}, ${alpha})`);
      g.addColorStop(1, `rgba(${colorRgb}, 0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, aStart, aEnd);
      ctx.stroke();
    };

    const WATER_SEG_PATTERNS = [
      [[0.12, 0.44], [0.56, 0.89], [1.1, 1.42], [1.6, 1.9]],
      [[0.04, 0.32], [0.46, 0.74], [0.84, 0.98], [1.24, 1.58]],
      [[0.18, 0.5], [0.64, 0.9], [1.16, 1.5], [1.68, 1.94]],
      [[0.08, 0.36], [0.52, 0.82], [1.04, 1.34], [1.54, 1.86]],
    ];
    let waterSegCursor = 0;

    const getWaterAnchor = () => ({
      cx: m.chestLeft + m.chestW * 0.5,
      y: m.chestTop + m.chestH * 0.924,
      w: m.chestW,
    });

    const spawnWaterRipple = ({
      x,
      y,
      rxStart,
      rxEnd,
      aspect = 0.165,
      maxLife = 4.6,
      strength = 0.22,
      colorRgb = '178, 232, 224',
      lw = 1.25,
      isFullRing = false,
      hasTrough = true,
      initialLife = 0,
    }) => {
      const maxRipples = lowPerfMode ? 14 : 30;
      if (sim.waterRipples.length >= maxRipples) {
        sim.waterRipples.shift();
      }
      const segs = isFullRing
        ? null
        : WATER_SEG_PATTERNS[waterSegCursor++ % WATER_SEG_PATTERNS.length];
      sim.waterRipples.push({
        x,
        y,
        rxStart,
        rxEnd,
        aspect,
        life: initialLife,
        maxLife,
        strength,
        colorRgb,
        lw,
        segs,
        angleJitter: (Math.random() - 0.5) * 0.28,
        driftRate: (Math.random() < 0.5 ? 1 : -1) * (0.03 + Math.random() * 0.03),
        isFullRing,
        hasTrough,
      });
    };

    const spawnWaterDrops = (count, spreadSpeed, upSpeedMin, upSpeedMax, tintRgb = '214, 245, 240') => {
      const maxDrops = lowPerfMode ? 18 : 44;
      const actualCount = lowPerfMode ? Math.max(3, Math.round(count * 0.5)) : count;
      const { cx, y: waterlineY, w } = getWaterAnchor();
      for (let i = 0; i < actualCount; i += 1) {
        if (sim.waterDrops.length >= maxDrops) sim.waterDrops.shift();
        const side = Math.random() < 0.5 ? -1 : 1;
        const offsetFrac = 0.14 + Math.random() * 0.34;
        const startX = cx + side * w * offsetFrac;
        const startY = waterlineY - 1 + (Math.random() - 0.5) * 4;
        const landY = waterlineY + (Math.random() - 0.25) * 14;
        sim.waterDrops.push({
          x: startX,
          y: startY,
          vx: side * (spreadSpeed * (0.45 + Math.random() * 0.95)) + (Math.random() - 0.5) * 30,
          vy: -(upSpeedMin + Math.random() * Math.max(10, upSpeedMax - upSpeedMin)),
          r: 1.45 + Math.random() * 2.1,
          tintRgb,
          landY,
          life: 0,
          maxLife: 1.35,
        });
      }
    };

    const emitWaterSurge = (power = 1, tierRgb = '196, 242, 236', dropCount = 12) => {
      const { cx, y: waterlineY, w } = getWaterAnchor();
      // Primary heavy splash wave
      spawnWaterRipple({
        x: cx,
        y: waterlineY,
        rxStart: w * 0.34,
        rxEnd: w * (0.95 + power * 0.34),
        aspect: 0.172,
        maxLife: 1.85 + power * 0.45,
        strength: Math.min(0.56, 0.32 + power * 0.16),
        colorRgb: tierRgb,
        lw: 1.85 + power * 0.4,
        hasTrough: true,
      });
      // Trailing bright white-foam inner crest
      spawnWaterRipple({
        x: cx,
        y: waterlineY,
        rxStart: w * 0.28,
        rxEnd: w * (0.74 + power * 0.24),
        aspect: 0.168,
        maxLife: 1.45 + power * 0.3,
        strength: Math.min(0.48, 0.24 + power * 0.14),
        colorRgb: '240, 250, 248',
        lw: 1.35,
        hasTrough: false,
      });
      // Wide gentle outer wake
      if (!lowPerfMode && power >= 0.85) {
        spawnWaterRipple({
          x: cx,
          y: waterlineY + 1,
          rxStart: w * 0.42,
          rxEnd: w * (1.2 + power * 0.38),
          aspect: 0.162,
          maxLife: 2.8 + power * 0.5,
          strength: 0.24,
          colorRgb: tierRgb,
          lw: 1.15,
          hasTrough: true,
        });
      }
      if (dropCount > 0) {
        spawnWaterDrops(dropCount, 95 + power * 78, 120 + power * 85, 225 + power * 135, tierRgb);
      }
    };

    const seedAmbientWaterRipples = () => {
      sim.waterRipples.length = 0;
      const { cx, y: waterlineY, w } = getWaterAnchor();
      [0.18, 0.5, 0.8].forEach((frac) => {
        spawnWaterRipple({
          x: cx,
          y: waterlineY,
          rxStart: w * 0.36,
          rxEnd: w * 0.86,
          maxLife: 5.2,
          strength: 0.2,
          colorRgb: '178, 232, 224',
          lw: 1.15,
          initialLife: frac * 5.2,
        });
      });
    };

    // Pre-baked dark-teal Ambient Occlusion sprite (eliminates 3 radial gradients per frame)
    const aoBuf = document.createElement('canvas');
    aoBuf.width = 256;
    aoBuf.height = 64;
    const aoCtx = aoBuf.getContext('2d');
    if (aoCtx) {
      [
        { rx: 98, ry: 13.5, yOff: 28, a: 0.58 },
        { rx: 74, ry: 7.2, yOff: 27, a: 0.7 },
        { rx: 122, ry: 18.5, yOff: 32, a: 0.26 },
      ].forEach((l) => {
        aoCtx.save();
        aoCtx.translate(128, l.yOff);
        aoCtx.scale(1, l.ry / l.rx);
        const g = aoCtx.createRadialGradient(0, 0, l.rx * 0.14, 0, 0, l.rx);
        g.addColorStop(0, `rgba(3, 20, 26, ${l.a})`);
        g.addColorStop(0.55, `rgba(5, 32, 38, ${l.a * 0.5})`);
        g.addColorStop(1, 'rgba(5, 32, 38, 0)');
        aoCtx.fillStyle = g;
        aoCtx.beginPath();
        aoCtx.arc(0, 0, l.rx, 0, Math.PI * 2);
        aoCtx.fill();
        aoCtx.restore();
      });
    }

    let lastReflRenderSec = -1;
    let lastReflOpenState = null;

    const drawWaterBack = (dt, tSec, bobY, wantOpen, tierRgb, isActivePhase, agitation, glowStrength) => {
      backHasContent = true;
      const waterCx = m.chestLeft + m.chestW * 0.5;
      const waterlineY = m.chestTop + m.chestH * 0.924;
      const reflAnchorY = waterlineY - bobY * 0.82;
      const wBase = m.chestW;

      // Blit pre-baked dark-teal Ambient Occlusion pocket along the chest footprint
      const aoW = wBase * 1.02;
      const aoH = wBase * 0.255;
      backCtx.drawImage(aoBuf, waterCx - aoW * 0.5, waterlineY - aoH * 0.42, aoW, aoH);

      // Softened inverted reflection clipped strictly below waterlineY (ripples harder when straining/opening)
      if (ensureInvBuffer(wantOpen)) {
        const reflH = wBase * 0.38;
        const reflDrawW = wBase * (288 / 256);

        const reflInterval = agitation > 0.2 ? 0.022 : lowPerfMode ? 0.055 : 0.032;
        if (lastReflOpenState !== wantOpen || tSec - lastReflRenderSec >= reflInterval || lastReflRenderSec < 0) {
          lastReflRenderSec = tSec;
          lastReflOpenState = wantOpen;
          const sliceStep = getPerfBudgets().reflSliceStep;
          const waveAmp = 1 + agitation * 2.2;
          const waveSpeed = 1 + agitation * 2.4;
          rCtx.clearRect(0, 0, 288, 128);
          for (let y = 0; y < 128; y += sliceStep) {
            const p = y / 128;
            const disp =
              Math.sin(tSec * 1.25 * waveSpeed - p * (11.5 + agitation * 10)) * 2.0 * waveAmp * (0.12 + p * 0.88) +
              Math.cos(tSec * 0.85 * waveSpeed - p * 6.5) * 0.85 * waveAmp * p;
            const spread = p * (5.2 + agitation * 3.8);
            rCtx.drawImage(invBuf, 0, y, 256, sliceStep, 16 - spread + disp, y, 256 + spread * 2, sliceStep);
          }
        }

        backCtx.save();
        backCtx.beginPath();
        backCtx.rect(0, waterlineY - 1, m.stageW, Math.max(0, m.stageH - waterlineY + 1));
        backCtx.clip();

        backCtx.save();
        backCtx.globalAlpha = 0.48;
        backCtx.drawImage(reflBuf, 0, 0, 288, 128, waterCx - reflDrawW * 0.5, reflAnchorY, reflDrawW, reflH);
        backCtx.restore();

        // Feathered horizontal lake-water wash bands slicing across the reflection
        const washCount = lowPerfMode ? 3 : 6;
        for (let i = 0; i < washCount; i += 1) {
          const frac = (i + 0.5) / washCount;
          const by = waterlineY + 4 + frac * reflH * 0.85 + Math.sin(tSec * (0.55 + agitation * 1.6) + i * 1.8) * (1.5 + agitation * 1.6);
          const bw = wBase * (0.48 + (i % 3) * 0.14);
          const bx = waterCx + Math.sin(tSec * (0.45 + agitation * 1.4) + i * 2.3) * (10 + agitation * 6);
          const bh = 2.6 + frac * 3.8;
          backCtx.save();
          backCtx.translate(bx, by);
          backCtx.scale(1, bh / (bw * 0.5));
          const wg = backCtx.createRadialGradient(0, 0, bw * 0.08, 0, 0, bw * 0.5);
          wg.addColorStop(0, `rgba(22, 86, 92, ${0.15 - frac * 0.07})`);
          wg.addColorStop(0.65, `rgba(18, 76, 84, ${0.09 - frac * 0.04})`);
          wg.addColorStop(1, 'rgba(18, 76, 84, 0)');
          backCtx.fillStyle = wg;
          backCtx.beginPath();
          backCtx.arc(0, 0, bw * 0.5, 0, Math.PI * 2);
          backCtx.fill();
          backCtx.restore();
        }
        backCtx.restore();
      }

      // Subtle warm moonlit bounce + radiant tier light shimmer dancing on lake surface when straining/opened
      backCtx.save();
      backCtx.globalCompositeOperation = 'screen';
      const moonCount = lowPerfMode ? 2 : 4;
      for (let i = 0; i < moonCount; i += 1) {
        const wy = waterlineY + 12 + i * (lowPerfMode ? 22 : 13);
        const ww = wBase * (0.24 + i * 0.08 + glowStrength * 0.12) + Math.sin(tSec * (0.65 + agitation * 2.6) + i * 1.5) * (4 + agitation * 4);
        const wx = waterCx + Math.sin(tSec * (0.5 + agitation * 2.1) + i * 1.9) * (4 + agitation * 5);
        const a = 0.055 - i * 0.011;
        if (a > 0.008) {
          backCtx.save();
          backCtx.translate(wx, wy);
          backCtx.scale(1, (3.2 + i * 0.9) / (ww * 0.5));
          const g = backCtx.createRadialGradient(0, 0, 2, 0, 0, ww * 0.5);
          g.addColorStop(0, `rgba(248, 232, 182, ${a})`);
          g.addColorStop(0.55, `rgba(116, 206, 204, ${a * 0.45})`);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          backCtx.fillStyle = g;
          backCtx.beginPath();
          backCtx.arc(0, 0, ww * 0.5, 0, Math.PI * 2);
          backCtx.fill();
          backCtx.restore();
        }

        // Dynamic tier-light reflection ribbons dancing on the water during shaking / opened
        if (glowStrength > 0.04) {
          const bandA = glowStrength * (0.28 - i * 0.052) * (0.86 + 0.14 * Math.sin(tSec * 4.8 + i * 2.1));
          if (bandA > 0.006) {
            const bandW = wBase * (0.34 + i * 0.14) + Math.sin(tSec * 3.4 + i * 1.7) * 8;
            const bandY = waterlineY + 6 + i * (lowPerfMode ? 18 : 11);
            const bandH = 3.4 + i * 1.3;
            backCtx.save();
            backCtx.translate(wx, bandY);
            backCtx.scale(1, bandH / (bandW * 0.5));
            const tg = backCtx.createRadialGradient(0, 0, 2, 0, 0, bandW * 0.5);
            tg.addColorStop(0, `rgba(255, 255, 255, ${(bandA * 0.72).toFixed(3)})`);
            tg.addColorStop(0.32, `rgba(${tierRgb}, ${bandA.toFixed(3)})`);
            tg.addColorStop(0.75, `rgba(${tierRgb}, ${(bandA * 0.3).toFixed(3)})`);
            tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            backCtx.fillStyle = tg;
            backCtx.beginPath();
            backCtx.arc(0, 0, bandW * 0.5, 0, Math.PI * 2);
            backCtx.fill();
            backCtx.restore();
          }
        }
      }
      backCtx.restore();

      // Seamless lifetime-based ambient & active water ripples (ZERO modulo wraparound / ZERO loop-end snap!)
      const ambientInterval = isActivePhase ? 1.05 : 1.55;
      sim.ambientRippleTimer += dt;
      if (sim.ambientRippleTimer >= ambientInterval) {
        sim.ambientRippleTimer = 0;
        spawnWaterRipple({
          x: waterCx,
          y: waterlineY,
          rxStart: wBase * (0.34 + Math.random() * 0.06),
          rxEnd: wBase * (0.84 + Math.random() * 0.18),
          aspect: 0.165,
          maxLife: isActivePhase ? 3.8 : 5.2,
          strength: isActivePhase ? 0.25 : 0.19,
          colorRgb: isActivePhase ? tierRgb : '178, 232, 224',
          lw: 1.18,
          hasTrough: true,
        });
      }

      // Render & retire physical ripples with smooth 0 -> peak -> 0 envelope
      backCtx.save();
      for (let i = sim.waterRipples.length - 1; i >= 0; i -= 1) {
        const r = sim.waterRipples[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          sim.waterRipples.splice(i, 1);
          continue;
        }
        const p = r.life / r.maxLife;
        // Smooth ease-out expansion (real water wave deceleration)
        const expand = 1 - Math.pow(1 - p, 1.85);
        const rx = r.rxStart + (r.rxEnd - r.rxStart) * expand;
        const ry = rx * r.aspect;
        // Silky cubic fade-in + long exponential tail fade-out right down to 0.000
        const fadeInT = Math.min(1, p / 0.16);
        const fadeIn = fadeInT * fadeInT * (3 - 2 * fadeInT);
        const fadeOut = Math.pow(1 - p, 1.85);
        const env = fadeIn * fadeOut * 1.48;
        const alpha = r.strength * env;
        if (alpha <= 0.002) continue;

        if (r.isFullRing) {
          backCtx.strokeStyle = `rgba(${r.colorRgb}, ${alpha.toFixed(3)})`;
          backCtx.lineWidth = Math.max(0.75, r.lw * (1 - p * 0.4));
          backCtx.beginPath();
          backCtx.ellipse(r.x, r.y, rx, ry, 0, 0, Math.PI * 2);
          backCtx.stroke();
        } else {
          const drift = r.angleJitter + r.life * r.driftRate;
          const lwNow = Math.max(0.75, r.lw * (1 - p * 0.35));
          for (let s = 0; s < r.segs.length; s += 1) {
            const [s0, s1] = r.segs[s];
            const a0 = (s0 + drift) * Math.PI;
            const a1 = (s1 + drift) * Math.PI;
            if (r.hasTrough && !lowPerfMode) {
              drawBrokenArc(backCtx, r.x, r.y + 1.25, rx, ry, a0, a1, '5, 32, 40', alpha * 0.92, lwNow + 0.35);
            }
            drawBrokenArc(backCtx, r.x, r.y, rx, ry, a0 + 0.025, a1 - 0.025, r.colorRgb, alpha, lwNow);
          }
        }
      }
      backCtx.restore();
    };

    const drawWaterFront = (dt, tSec, agitation, tierRgb, glowStrength) => {
      frontHasContent = true;
      const waterCx = m.chestLeft + m.chestW * 0.5;
      const waterlineY = m.chestTop + m.chestH * 0.924;
      const wBase = m.chestW;

      frontCtx.save();
      const wispCount = lowPerfMode ? 3 : 6;
      const speedMul = 1 + agitation * 3.2;
      for (let i = 0; i < wispCount; i += 1) {
        const spread = wispCount > 1 ? i / (wispCount - 1) - 0.5 : 0;
        const wx = waterCx + spread * wBase * 0.52 + Math.sin(tSec * 0.9 * speedMul + i * 1.7) * (5 + agitation * 4);
        const wy = waterlineY + 0.4 + Math.sin(tSec * 1.3 * speedMul + i * 2.1) * (1.1 + agitation * 1.6) + Math.abs(spread) * -2.2;
        const rx = wBase * (0.065 + (i % 3) * 0.025 + agitation * 0.02);
        const ry = 1.7 + (i % 2) * 1.0 + agitation * 1.1;
        const a = 0.14 - Math.abs(spread) * 0.06;
        frontCtx.save();
        frontCtx.translate(wx, wy);
        frontCtx.scale(1, ry / rx);
        const wg = frontCtx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        wg.addColorStop(0, `rgba(20, 82, 88, ${a})`);
        wg.addColorStop(0.55, `rgba(14, 64, 72, ${a * 0.45})`);
        wg.addColorStop(1, 'rgba(14, 64, 72, 0)');
        frontCtx.fillStyle = wg;
        frontCtx.beginPath();
        frontCtx.arc(0, 0, rx, 0, Math.PI * 2);
        frontCtx.fill();
        frontCtx.restore();
      }

      // Soft churning foam & glistening waterline crescents when chest strains / shakes / opens
      frontCtx.globalCompositeOperation = 'screen';
      const foamBoost = Math.max(agitation, glowStrength * 0.7);
      if (foamBoost > 0.05) {
        const foamCount = lowPerfMode ? 3 : 5;
        for (let i = 0; i < foamCount; i += 1) {
          const frac = foamCount > 1 ? i / (foamCount - 1) - 0.5 : 0;
          const fx = waterCx + frac * wBase * 0.62 + Math.sin(tSec * (2.6 + agitation * 5) + i * 2.3) * 5;
          const fy = waterlineY + Math.cos(tSec * (3.1 + agitation * 5) + i * 1.9) * 1.6 - Math.abs(frac) * 2.4;
          const frx = wBase * (0.07 + (1 - Math.abs(frac)) * 0.055) * (0.85 + foamBoost * 0.35);
          const fry = 1.8 + foamBoost * 1.8;
          const fa = foamBoost * (0.24 - Math.abs(frac) * 0.12) * (0.78 + 0.22 * Math.sin(tSec * 6.5 + i * 1.7));
          frontCtx.save();
          frontCtx.translate(fx, fy);
          frontCtx.scale(1, fry / frx);
          const fg = frontCtx.createRadialGradient(0, 0, 1, 0, 0, frx);
          fg.addColorStop(0, `rgba(246, 254, 252, ${fa.toFixed(3)})`);
          fg.addColorStop(0.45, `rgba(${tierRgb}, ${(fa * 0.58).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          frontCtx.fillStyle = fg;
          frontCtx.beginPath();
          frontCtx.arc(0, 0, frx, 0, Math.PI * 2);
          frontCtx.fill();
          frontCtx.restore();
        }
      }

      [
        { ox: -0.05, oy: 0.2, rx: 0.082, a: 0.055 },
        { ox: 0.09, oy: 0.8, rx: 0.068, a: 0.045 },
      ].forEach((gl, idx) => {
        const gx = waterCx + gl.ox * wBase + Math.sin(tSec * 0.55 + idx * 2.4) * 3;
        const gy = waterlineY + gl.oy + Math.cos(tSec * 0.45 + idx * 1.8) * 0.4;
        const grx = wBase * gl.rx;
        const pulse = 0.94 + 0.06 * Math.sin(tSec * 0.7 + idx * 1.6);
        frontCtx.save();
        frontCtx.translate(gx, gy);
        frontCtx.scale(1, 1.8 / grx);
        const gg = frontCtx.createRadialGradient(0, 0, 1, 0, 0, grx);
        gg.addColorStop(0, `rgba(246, 232, 188, ${gl.a * pulse})`);
        gg.addColorStop(0.5, `rgba(142, 224, 218, ${gl.a * 0.45 * pulse})`);
        gg.addColorStop(1, 'rgba(142, 224, 218, 0)');
        frontCtx.fillStyle = gg;
        frontCtx.beginPath();
        frontCtx.arc(0, 0, grx, 0, Math.PI * 2);
        frontCtx.fill();
        frontCtx.restore();
      });

      // Ballistic water droplets with gravity + pinpoint splash-down rings on lake surface
      if (sim.waterDrops.length > 0) {
        frontCtx.globalCompositeOperation = 'source-over';
        for (let i = sim.waterDrops.length - 1; i >= 0; i -= 1) {
          const d = sim.waterDrops[i];
          d.life += dt;
          d.vy += 640 * dt;
          d.vx *= Math.pow(0.45, dt);
          d.x += d.vx * dt;
          d.y += d.vy * dt;

          // Splash back down into lake -> emit tiny realistic landing ring!
          if (d.vy > 0 && d.y >= d.landY) {
            spawnWaterRipple({
              x: d.x,
              y: d.landY,
              rxStart: 2.2,
              rxEnd: 13 + d.r * 6.5,
              aspect: 0.24,
              maxLife: 0.72,
              strength: 0.34,
              colorRgb: d.tintRgb,
              lw: 1.05,
              isFullRing: true,
              hasTrough: false,
            });
            sim.waterDrops.splice(i, 1);
            continue;
          }
          if (d.life >= d.maxLife) {
            sim.waterDrops.splice(i, 1);
            continue;
          }

          const speed = Math.hypot(d.vx, d.vy);
          const stretch = Math.min(2.3, 1 + speed / 260);
          const ang = Math.atan2(d.vy, d.vx);
          const fade = Math.min(1, d.life * 14) * Math.max(0, 1 - d.life / d.maxLife);

          frontCtx.save();
          frontCtx.translate(d.x, d.y);
          frontCtx.rotate(ang);
          frontCtx.globalAlpha = fade * 0.88;
          // Translucent water bead body
          frontCtx.fillStyle = `rgba(${d.tintRgb}, 0.78)`;
          frontCtx.beginPath();
          frontCtx.ellipse(0, 0, d.r * stretch, d.r * 0.78, 0, 0, Math.PI * 2);
          frontCtx.fill();
          // Crisp specular highlight pearl
          frontCtx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          frontCtx.beginPath();
          frontCtx.arc(d.r * 0.28, -d.r * 0.2, Math.max(0.6, d.r * 0.36), 0, Math.PI * 2);
          frontCtx.fill();
          frontCtx.restore();
        }
      }
      frontCtx.restore();
    };

    updateMetrics();
    TIER_ORDER.forEach((key) => {
      getBeamSprite(TIER_PALETTES[key].rgb);
      getFlameSprite(TIER_PALETTES[key].rgb);
    });
    getFlameSprite('255, 212, 108');
    getFlameSprite('255, 245, 212');
    warmBeamSpriteRef.current();
    resetToIdle();
    seedAmbientWaterRipples();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateMetrics) : null;
    if (ro) {
      ro.observe(stageEl);
      ro.observe(chestEl);
    }
    window.addEventListener('resize', updateMetrics);
    window.addEventListener('scroll', updateMetrics, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (sim.phase === 'charging') {
          if (sim.hasAscended) {
            audioCtrl.stopAll(0.03);
            sim.holdingPointerId = null;
            sim.holdingSource = null;
            setIsHolding(false);
            setPhase('awaiting_next');
          } else {
            resetToIdle();
          }
          return;
        }
        hiddenAtClock = getMasterClock();
        audioCtrl.stopAll(0.03);
      } else if (hiddenAtClock !== null) {
        const resumedClock = getMasterClock();
        const pausedDur = Math.max(0, resumedClock - hiddenAtClock);
        hiddenAtClock = null;
        sim.phaseStartClock += pausedDur;
        sim.stepStartClock += pausedDur;
        lastTime = performance.now();
        if (sim.phase === 'shaking') {
          audioCtrl.startShakingStep(sim.stepIdx);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const tick = (now) => {
      const rawDtMs = Math.max(1, now - lastTime);
      const rawDt = rawDtMs / 1000;
      const dt = Math.min(0.05, rawDt); // Clamped strictly for particle physics stability
      lastTime = now;
      const clockNow = getMasterClock();
      sim.elapsed += dt;
      sim.phaseTime = Math.max(0, clockNow - sim.phaseStartClock);

      // Runtime low-FPS auto-detection during initial idle frames
      if (!lowPerfMode && sim.phase === 'idle' && !document.hidden && idleFrameCount < 60) {
        if (rawDtMs < 250) {
          emaFrameMs = emaFrameMs * 0.88 + rawDtMs * 0.12;
          idleFrameCount += 1;
          if (idleFrameCount >= 36 && emaFrameMs > 30) {
            lowPerfMode = true;
            updateMetrics();
          }
        }
      }

      const budgets = getPerfBudgets();

      // Sync external isDrawing transitions cleanly
      const extDrawing = propsRef.current.isDrawing;
      if (extDrawing && !sim.prevIsDrawing && (sim.phase === 'idle' || sim.phase === 'charging')) {
        startReleaseBlast(false, true);
      } else if (!extDrawing && sim.prevIsDrawing && sim.phase !== 'idle') {
        resetToIdle();
      }
      sim.prevIsDrawing = extDrawing;

      if (backHasContent) {
        backCtx.clearRect(0, 0, m.stageW, m.stageH);
        backHasContent = false;
      }
      if (frontHasContent) {
        frontCtx.clearRect(0, 0, m.stageW, m.stageH);
        frontHasContent = false;
      }

      const t = propsRef.current.palette;
      const curKey = TIER_ORDER[sim.stepIdx] || 'tier1';
      const curPal = TIER_PALETTES[curKey] || TIER_PALETTES.tier1;
      const isWaterActivePhase =
        sim.phase === 'shaking' ||
        sim.phase === 'upgrading' ||
        sim.phase === 'awaiting_next' ||
        sim.phase === 'opened' ||
        (sim.phase === 'charging' && sim.hasAscended);
      const waterTierRgb = isWaterActivePhase ? curPal.rgb : t.rgb;
      const curLvl =
        sim.hasAscended ||
        sim.phase === 'burst' ||
        sim.phase === 'shaking' ||
        sim.phase === 'upgrading' ||
        sim.phase === 'opened'
          ? sim.stepIdx + 1
          : 0;
      const idleBobY =
        sim.phase === 'idle'
          ? Math.sin(sim.elapsed * 1.35) * 1.7
          : sim.phase === 'awaiting_next'
            ? Math.sin(sim.elapsed * (curLvl >= 3 ? 2.1 : 1.45)) * (curLvl >= 4 ? 4.2 : 2.4)
            : 0;
      const targetWaterAgitation =
        sim.phase === 'charging'
          ? 0.24 + sim.charge * 0.76
          : sim.phase === 'shaking'
            ? 0.42 + Math.min(1, sim.stepTime / SEG_STEP_DURATION) * 0.58
            : sim.phase === 'burst' || sim.phase === 'upgrading'
              ? 0.85
              : sim.phase === 'opened'
                ? 0.44
                : curLvl >= 3
                  ? 0.16
                  : 0;
      const targetWaterGlow =
        sim.phase === 'opened'
          ? 1.0
          : sim.phase === 'shaking'
            ? 0.25 + Math.min(1, sim.stepTime / SEG_STEP_DURATION) * 0.65
            : sim.phase === 'upgrading'
              ? 0.85
              : sim.phase === 'awaiting_next' && curLvl >= 2
                ? curLvl >= 4 ? 0.52 : curLvl === 3 ? 0.34 : 0.2
                : sim.phase === 'charging'
                  ? 0.14 + sim.charge * 0.36
                  : 0;
      sim.waterAgitation += (targetWaterAgitation - sim.waterAgitation) * Math.min(1, dt * 6);
      sim.waterGlowIntensity += (targetWaterGlow - sim.waterGlowIntensity) * Math.min(1, dt * 5);

      drawWaterBack(
        dt,
        sim.elapsed,
        idleBobY,
        sim.phase === 'opened',
        waterTierRgb,
        isWaterActivePhase,
        sim.waterAgitation,
        sim.waterGlowIntensity
      );
      let chiIntensity = 0;

      if (sim.phase === 'idle') {
        sim.charge = 0;
        if (chestBobRef.current) {
          chestBobRef.current.style.transform = `translate3d(0, ${idleBobY.toFixed(2)}px, 0)`;
        }
        if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0.36';
        if (auraTierRef.current) auraTierRef.current.style.opacity = '0';
        if (seamSvgRef.current) seamSvgRef.current.style.opacity = '0';
        if (lockFlareNeutralRef.current) {
          lockFlareNeutralRef.current.style.opacity = '0.06';
          lockFlareNeutralRef.current.style.transform = 'scale(0.45)';
        }
        if (lockFlareTierRef.current) lockFlareTierRef.current.style.opacity = '0';
      } else if (sim.phase === 'awaiting_next') {
        // Spectator auto-advance when BTC triggers the next step on Firebase
        const rStep = propsRef.current.remoteStep;
        if (!propsRef.current.canContinue && typeof rStep === 'number' && rStep >= sim.stepIdx) {
          startReleaseBlast(false, false);
        } else {
          if (chestBobRef.current) {
            chestBobRef.current.style.transform = `translate3d(0, ${idleBobY.toFixed(2)}px, 0)`;
          }
          if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0';
          if (lockFlareNeutralRef.current) lockFlareNeutralRef.current.style.opacity = '0';
          if (lockCrossHRef.current) lockCrossHRef.current.style.opacity = '0';
          if (lockCrossVRef.current) lockCrossVRef.current.style.opacity = '0';

          // Mẫu A (Customized): C2 Lam Ngọc motes · C3 Tử Tinh inward suction · C4 Kim Sắc inward suction + golden embers
          if (curLvl === 2) {
            if (auraTierRef.current) {
              auraTierRef.current.style.opacity = '0.54';
              auraTierRef.current.style.transform = 'translate(-50%, -50%) scale(1.03)';
            }
            if (seamSvgRef.current) {
              seamSvgRef.current.style.opacity = (0.48 + Math.sin(sim.elapsed * 3) * 0.08).toFixed(3);
            }
            if (lockFlareTierRef.current) {
              lockFlareTierRef.current.style.opacity = '0.38';
              lockFlareTierRef.current.style.transform = 'scale(0.94)';
            }
            if (sim.sparks.length < 28 && Math.random() < dt * (lowPerfMode ? 4 : 7)) {
              sim.sparks.push({
                x: m.cx + (Math.random() - 0.5) * m.cw * 0.85,
                y: m.cy + m.ch * 0.3,
                vx: (Math.random() - 0.5) * 18,
                vy: -(38 + Math.random() * 44),
                r: 1.6 + Math.random() * 1.8,
                color: curPal.light,
                life: 0,
                maxLife: 1.2 + Math.random() * 0.5,
                front: Math.random() < 0.6,
                star: Math.random() < 0.3,
              });
            }
          } else if (curLvl === 3) {
            if (auraTierRef.current) {
              auraTierRef.current.style.opacity = '0.76';
              auraTierRef.current.style.transform = 'translate(-50%, -50%) scale(1.1)';
            }
            if (seamSvgRef.current) {
              seamSvgRef.current.style.opacity = (0.66 + Math.sin(sim.elapsed * 4.2) * 0.1).toFixed(3);
            }
            if (lockFlareTierRef.current) {
              lockFlareTierRef.current.style.opacity = '0.56';
              lockFlareTierRef.current.style.transform = 'scale(1.06)';
            }
            spawnInwardSuction(dt, 3, curPal, 1);
          } else if (curLvl >= 4) {
            if (auraTierRef.current) {
              const pulse = Math.sin(sim.elapsed * 2.8);
              auraTierRef.current.style.opacity = (0.9 + pulse * 0.08).toFixed(3);
              auraTierRef.current.style.transform = `translate(-50%, -50%) scale(${(1.18 + pulse * 0.04).toFixed(3)})`;
            }
            if (seamSvgRef.current) {
              seamSvgRef.current.style.opacity = (0.84 + Math.sin(sim.elapsed * 5.2) * 0.1).toFixed(3);
            }
            if (lockFlareTierRef.current) {
              lockFlareTierRef.current.style.opacity = '0.74';
              lockFlareTierRef.current.style.transform = 'scale(1.14)';
            }
            spawnInwardSuction(dt, 4, curPal, 1);
            if (sim.sparks.length < 48 && Math.random() < dt * (lowPerfMode ? 9 : 16)) {
              sim.sparks.push({
                x: m.cx + (Math.random() - 0.5) * m.cw * 0.92,
                y: m.cy + m.ch * 0.35,
                vx: (Math.random() - 0.5) * 28,
                vy: -(60 + Math.random() * 88),
                r: 1.6 + Math.random() * 2.5,
                color: Math.random() < 0.4 ? '#ffffff' : curPal.light,
                life: 0,
                maxLife: 1.0 + Math.random() * 0.7,
                front: Math.random() < 0.68,
                star: Math.random() < 0.45,
              });
            }
          }
        }
      } else if (sim.phase === 'charging') {
        // Real-time charge build (unclamped up to 150ms per frame so slow devices don't charge in slow-mo)
        sim.charge = Math.min(1, sim.charge + Math.min(0.15, rawDt) / 2.2);
        chiIntensity = 0.25 + sim.charge * 0.78;

        // Gentle breathing surge when held past full charge
        let surge = 0;
        if (sim.charge >= 0.94) {
          sim.surgePhase += Math.min(0.15, rawDt) / 0.95;
          const srp = sim.surgePhase % 1;
          surge = Math.max(0, Math.sin(srp * Math.PI) * (1 - srp * 0.5));
        }
        audioCtrl.updateCharging(sim.charge, surge);

        const spawnRate = (lowPerfMode ? 7 : 10) + Math.pow(sim.charge, 1.3) * (lowPerfMode ? 28 : 48);
        sim.spawnAccum += dt * spawnRate;
        while (sim.spawnAccum >= 1 && sim.petals.length < budgets.maxPetals) {
          sim.spawnAccum -= 1;
          sim.petals.push(spawnSwirlPetal(sim.charge));
        }

        if (sim.flames.length < budgets.maxFlames && Math.random() < dt * (28 + sim.charge * 34)) {
          sim.flames.push(spawnChiFlame(sim.hasAscended ? curPal.rgb : null));
        }

        // Accelerated inward energy suction while charging on C3 & C4
        if (sim.hasAscended && curLvl >= 3) {
          spawnInwardSuction(dt, curLvl, curPal, 1.4 + sim.charge * 0.65);
        }

        // Realistic trembling capillary ripples & micro water beads while charging ("rặn")
        const chargeWaveInterval = Math.max(0.14, 0.42 - sim.charge * 0.26);
        sim.agitateRippleTimer += dt;
        if (sim.agitateRippleTimer >= chargeWaveInterval) {
          sim.agitateRippleTimer = 0;
          const wa = getWaterAnchor();
          spawnWaterRipple({
            x: wa.cx,
            y: wa.y,
            rxStart: wa.w * 0.32,
            rxEnd: wa.w * (0.64 + sim.charge * 0.34),
            aspect: 0.168,
            maxLife: 1.55 + sim.charge * 0.4,
            strength: 0.2 + sim.charge * 0.22,
            colorRgb: sim.hasAscended ? curPal.rgb : '204, 242, 234',
            lw: 1.2 + sim.charge * 0.55,
            hasTrough: true,
          });
        }
        if (sim.charge > 0.32) {
          sim.sprayTimer += dt;
          if (sim.sprayTimer >= Math.max(0.12, 0.34 - sim.charge * 0.2)) {
            sim.sprayTimer = 0;
            spawnWaterDrops(
              Math.round(1 + sim.charge * 3),
              52 + sim.charge * 55,
              75 + sim.charge * 85,
              135 + sim.charge * 115,
              sim.hasAscended ? curPal.rgb : '212, 245, 238'
            );
          }
        }

        if (chestBobRef.current) {
          const tx = Math.sin(sim.elapsed * 52) * sim.charge * 2.6;
          const ty = sim.charge * 6.5 + Math.cos(sim.elapsed * 46) * sim.charge * 1.4;
          const sc = 1 + sim.charge * 0.045 + surge * 0.025;
          chestBobRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(3)})`;
        }
        if (sim.hasAscended) {
          if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0';
          if (auraTierRef.current) {
            auraTierRef.current.style.opacity = Math.min(1, 0.45 + sim.charge * 0.52 + surge * 0.16).toFixed(3);
          }
          if (seamSvgRef.current) {
            seamSvgRef.current.style.opacity = Math.min(1, 0.35 + sim.charge * 0.62).toFixed(3);
          }
          if (lockFlareNeutralRef.current) lockFlareNeutralRef.current.style.opacity = '0';
          if (lockFlareTierRef.current) {
            lockFlareTierRef.current.style.opacity = Math.min(1, 0.32 + sim.charge * 0.58 + surge * 0.18).toFixed(3);
            lockFlareTierRef.current.style.transform = `scale(${(0.88 + sim.charge * 0.48 + surge * 0.18).toFixed(3)})`;
          }
        } else {
          if (auraNeutralRef.current) {
            auraNeutralRef.current.style.opacity = (0.4 + sim.charge * 0.52 + surge * 0.2).toFixed(3);
          }
          if (lockFlareNeutralRef.current) {
            lockFlareNeutralRef.current.style.opacity = (0.08 + sim.charge * 0.45 + surge * 0.25).toFixed(3);
            lockFlareNeutralRef.current.style.transform = `scale(${(0.5 + sim.charge * 0.58 + surge * 0.22).toFixed(3)})`;
          }
        }
      } else if (sim.phase === 'burst') {
        // Wall/Audio-clock anchored burst progress
        const bp = Math.min(1, Math.max(0, clockNow - sim.phaseStartClock) / BURST_DURATION);
        chiIntensity = Math.max(0, 1 - bp * 1.45);
        const ease = 1 - Math.pow(1 - bp, 3);
        if (chestBobRef.current) {
          const sx = 1 + Math.sin(bp * Math.PI) * 0.085;
          const sy = 1 - Math.sin(bp * Math.PI) * 0.065;
          chestBobRef.current.style.transform = `translate3d(0px, ${(-Math.sin(bp * Math.PI) * 10).toFixed(2)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
        }
        if (sim.hasAscended) {
          if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0';
          if (auraTierRef.current) {
            const burstAura = curLvl >= 4 ? 0.96 : curLvl === 3 ? 0.84 : 0.66;
            const burstScale = curLvl >= 4 ? 1.18 : curLvl === 3 ? 1.1 : 1.04;
            auraTierRef.current.style.opacity = burstAura.toFixed(3);
            auraTierRef.current.style.transform = `translate(-50%, -50%) scale(${burstScale})`;
          }
          if (seamSvgRef.current) {
            const burstSeam = curLvl >= 4 ? 0.96 : curLvl === 3 ? 0.86 : 0.74;
            seamSvgRef.current.style.opacity = burstSeam.toFixed(3);
          }
          if (lockFlareTierRef.current) {
            lockFlareTierRef.current.style.opacity = '0.78';
            lockFlareTierRef.current.style.transform = 'scale(1.18)';
          }
          if (curLvl === 2 && sim.sparks.length < 38 && Math.random() < dt * (lowPerfMode ? 6 : 12)) {
            sim.sparks.push({
              x: m.cx + (Math.random() - 0.5) * m.cw * 0.85,
              y: m.cy + m.ch * 0.3,
              vx: (Math.random() - 0.5) * 24,
              vy: -(48 + Math.random() * 54),
              r: 1.6 + Math.random() * 1.9,
              color: curPal.light,
              life: 0,
              maxLife: 1.0 + Math.random() * 0.5,
              front: Math.random() < 0.6,
              star: Math.random() < 0.35,
            });
          } else if (curLvl >= 3) {
            spawnInwardSuction(dt, curLvl, curPal, 1.85);
          }
        } else {
          if (auraNeutralRef.current) {
            auraNeutralRef.current.style.opacity = (0.65 * (1 - ease * 0.85)).toFixed(3);
          }
          if (auraTierRef.current) {
            auraTierRef.current.style.opacity = (0.42 + ease * 0.24).toFixed(3);
            auraTierRef.current.style.transform = 'translate(-50%, -50%) scale(1.03)';
          }
          if (seamSvgRef.current) {
            seamSvgRef.current.style.opacity = (0.46 + ease * 0.28).toFixed(3);
          }
          if (lockFlareNeutralRef.current) {
            lockFlareNeutralRef.current.style.opacity = (0.52 * (1 - ease * 0.7)).toFixed(3);
          }
          if (lockFlareTierRef.current) {
            lockFlareTierRef.current.style.opacity = (0.36 + ease * 0.32).toFixed(3);
            lockFlareTierRef.current.style.transform = `scale(${(0.95 + ease * 0.22).toFixed(3)})`;
          }
        }
        if (bp >= 1) {
          sim.flames.length = 0;
          sim.stepTime = 0;
          sim.stepStartClock = clockNow;
          setDisplayTierKey(TIER_ORDER[sim.stepIdx] || 'tier1');
          setVisualLevel(sim.stepIdx + 1);
          setPhase('shaking');
          audioCtrl.startShakingStep(sim.stepIdx);
        }
      } else if (sim.phase === 'shaking') {
        // Master-clock anchored so audio & visual climax stay 100% locked even on low-FPS devices
        sim.stepTime = Math.max(0, clockNow - sim.stepStartClock);
        const sp = Math.min(1, sim.stepTime / SEG_STEP_DURATION);
        const compStart = 0.88;
        const leak = Math.min(1, 0.08 + Math.pow(sp, 1.1) * 0.94);
        const tWave = sim.stepTime;

        audioCtrl.updateShaking(sp, sim.stepIdx);

        // Escalating tremor -> rattle -> hops -> anticipation compression
        if (chestBobRef.current) {
          if (sp < compStart) {
            const amp = Math.pow(sp / compStart, 1.75);
            const freq = 26 + amp * 34;
            const jx = Math.sin(tWave * freq * 1.13) * (1.4 + amp * 7.8);
            const jy =
              Math.cos(tWave * freq * 1.41) * (0.9 + amp * 4.2) -
              Math.abs(Math.sin(tWave * (6 + amp * 14))) * (amp * 6.0);
            const rot = Math.sin(tWave * freq * 0.92) * (0.45 + amp * 2.9);
            const sx = 1 + Math.sin(tWave * freq * 1.6) * (amp * 0.03);
            const sy = 1 - Math.sin(tWave * freq * 1.6) * (amp * 0.026);
            chestBobRef.current.style.transform = `translate3d(${jx.toFixed(2)}px, ${jy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          } else {
            const cp = (sp - compStart) / (1 - compStart);
            const sx = 1 + cp * 0.065;
            const sy = 1 - cp * 0.08;
            chestBobRef.current.style.transform = `translate3d(0px, ${(cp * 8).toFixed(2)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          }
        }

        if (auraNeutralRef.current) {
          auraNeutralRef.current.style.opacity =
            sim.stepIdx === 0 ? Math.max(0, 0.25 * (1 - sp * 3.0)).toFixed(3) : '0';
        }
        if (auraTierRef.current) {
          const minAura = sim.stepIdx >= 3 ? 0.9 : sim.stepIdx === 2 ? 0.78 : sim.stepIdx === 1 ? 0.58 : 0.44;
          const shakeScale = (sim.stepIdx >= 3 ? 1.18 : sim.stepIdx === 2 ? 1.1 : 1.04) + sp * 0.06;
          auraTierRef.current.style.opacity = Math.min(1, minAura + (1 - minAura) * leak).toFixed(3);
          auraTierRef.current.style.transform = `translate(-50%, -50%) scale(${shakeScale.toFixed(3)})`;
        }
        if (seamSvgRef.current) {
          const minSeam = sim.stepIdx >= 3 ? 0.86 : sim.stepIdx === 2 ? 0.74 : sim.stepIdx === 1 ? 0.62 : 0.48;
          seamSvgRef.current.style.opacity = Math.min(1, minSeam + (1 - minSeam) * leak).toFixed(3);
        }

        // Keep tier-specific ambient VFX alive during shaking (C2 motes · C3/C4 inward suction · C4 embers)
        if (curLvl === 2 && sim.sparks.length < 44 && Math.random() < dt * (lowPerfMode ? 4 : 8)) {
          sim.sparks.push({
            x: m.cx + (Math.random() - 0.5) * m.cw * 0.85,
            y: m.cy + m.ch * 0.3,
            vx: (Math.random() - 0.5) * 22,
            vy: -(44 + Math.random() * 52),
            r: 1.6 + Math.random() * 1.9,
            color: curPal.light,
            life: 0,
            maxLife: 1.0 + Math.random() * 0.5,
            front: Math.random() < 0.6,
            star: Math.random() < 0.35,
          });
        } else if (curLvl === 3) {
          spawnInwardSuction(dt, 3, curPal, 1.55 + sp * 0.6);
        } else if (curLvl >= 4) {
          spawnInwardSuction(dt, 4, curPal, 1.7 + sp * 0.7);
          if (sim.sparks.length < 64 && Math.random() < dt * (lowPerfMode ? 8 : 16)) {
            sim.sparks.push({
              x: m.cx + (Math.random() - 0.5) * m.cw * 0.92,
              y: m.cy + m.ch * 0.32,
              vx: (Math.random() - 0.5) * 32,
              vy: -(68 + Math.random() * 96),
              r: 1.6 + Math.random() * 2.5,
              color: Math.random() < 0.4 ? '#ffffff' : curPal.light,
              life: 0,
              maxLife: 0.9 + Math.random() * 0.6,
              front: Math.random() < 0.68,
              star: Math.random() < 0.45,
            });
          }
        }
        if (lockFlareNeutralRef.current) lockFlareNeutralRef.current.style.opacity = '0';
        if (lockFlareTierRef.current) {
          lockFlareTierRef.current.style.opacity = (leak * 0.82).toFixed(3);
          const pulse = 1.15 + Math.sin(tWave * 32) * 0.12 + sp * 0.16;
          lockFlareTierRef.current.style.transform = `scale(${pulse.toFixed(3)})`;
        }
        if (lockCrossHRef.current) {
          lockCrossHRef.current.style.opacity = (leak * 0.72).toFixed(3);
          lockCrossHRef.current.style.transform = `translate(-50%, -50%) scaleX(${Math.min(1, sp * 1.4).toFixed(3)})`;
        }
        if (lockCrossVRef.current) {
          lockCrossVRef.current.style.opacity = (leak * 0.72).toFixed(3);
          lockCrossVRef.current.style.transform = `translate(-50%, -50%) scaleY(${Math.min(1, sp * 1.4).toFixed(3)})`;
        }

        drawLeakSheets(frontCtx, leak, tWave, curPal.rgb);

        // Escalating trembling capillary ripples & splash spray while chest shakes violently
        const shakeWaveInterval = Math.max(0.1, 0.32 - sp * 0.21);
        sim.agitateRippleTimer += dt;
        if (sim.agitateRippleTimer >= shakeWaveInterval) {
          sim.agitateRippleTimer = 0;
          const wa = getWaterAnchor();
          spawnWaterRipple({
            x: wa.cx + (Math.random() - 0.5) * 4,
            y: wa.y,
            rxStart: wa.w * 0.33,
            rxEnd: wa.w * (0.76 + sp * 0.42),
            aspect: 0.17,
            maxLife: 1.45 + sp * 0.45,
            strength: 0.26 + sp * 0.24,
            colorRgb: curPal.rgb,
            lw: 1.35 + sp * 0.65,
            hasTrough: true,
          });
        }
        if (sp > 0.18) {
          sim.sprayTimer += dt;
          if (sim.sprayTimer >= Math.max(0.085, 0.26 - sp * 0.16)) {
            sim.sprayTimer = 0;
            spawnWaterDrops(
              Math.round(2 + sp * 4),
              68 + sp * 85,
              95 + sp * 110,
              165 + sp * 150,
              curPal.rgb
            );
          }
        }

        if (sim.sparks.length < budgets.maxSparks && Math.random() < dt * ((lowPerfMode ? 11 : 18) + sp * (lowPerfMode ? 36 : 62))) {
          const pick = Math.random();
          const sx =
            m.chestLeft +
            m.chestW *
              (pick < 0.35
                ? 0.5 + (Math.random() - 0.5) * 0.14
                : pick < 0.68
                  ? 0.22 + Math.random() * 0.56
                  : Math.random() < 0.5
                    ? 0.18
                    : 0.82);
          const sy = m.chestTop + m.chestH * (pick < 0.68 ? 0.625 : 0.495);
          sim.sparks.push({
            x: sx,
            y: sy,
            vx: (sx - m.cx) * 1.1 + (Math.random() - 0.5) * 60,
            vy: -(90 + Math.random() * (135 + sp * 180)),
            r: 1.4 + Math.random() * 2.3,
            color: Math.random() < 0.4 ? '#ffffff' : curPal.light,
            life: 0,
            maxLife: 0.42 + Math.random() * 0.32,
            front: true,
            star: Math.random() < 0.38,
          });
        }

        if (sp >= 1) {
          const liveTargetIdx = propsRef.current.targetTierIdx;
          if (sim.stepIdx < liveTargetIdx) {
            sim.stepIdx += 1;
            sim.hasAscended = true;
            const nextKey = TIER_ORDER[sim.stepIdx] || 'tier4';
            const nextPal = TIER_PALETTES[nextKey] || TIER_PALETTES.tier4;
            setDisplayTierKey(nextKey);
            setVisualLevel(sim.stepIdx + 1);
            setPhase('upgrading');
            audioCtrl.playTierUpgrade(sim.stepIdx);
            if (lockCrossHRef.current) lockCrossHRef.current.style.opacity = '0';
            if (lockCrossVRef.current) lockCrossVRef.current.style.opacity = '0';
            addRing(m.lx, m.ly, 16, m.cw * 1.95, 0.56, nextPal.light, 0.6, true, 5.6);
            addRing(m.cx, m.cy + m.ch * 0.45, 22, m.cw * 2.25, 0.48, nextPal.main, 0.3, true, 4.4);
            emitSparks(m.lx, m.ly, 38, nextPal.light, 95, 325, 0.78, true, 85);
            emitSparks(m.cx, m.cy, 18, '#ffffff', 75, 240, 0.65, false, 65);
            emitWaterSurge(1.0, nextPal.rgb, 14);
            triggerFlash(
              `radial-gradient(circle, #ffffff 8%, ${nextPal.light} 38%, rgba(${nextPal.rgb}, 0.4) 72%, transparent 100%)`,
              0.72,
              340,
              'tyhb-upgrade-flash-fade'
            );
          } else {
            enterOpened();
          }
        }
      } else if (sim.phase === 'upgrading') {
        const up = Math.min(1, Math.max(0, clockNow - sim.phaseStartClock) / UPGRADE_DURATION);
        const jump = Math.sin(up * Math.PI) * 24;
        const recoil = 1 + Math.sin(up * Math.PI * 1.4) * 0.095 * (1 - up);
        if (chestBobRef.current) {
          chestBobRef.current.style.transform = `translate3d(0px, ${(-jump).toFixed(2)}px, 0) scale(${recoil.toFixed(3)})`;
        }
        if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0';
        if (auraTierRef.current) {
          const upAura = curLvl >= 4 ? 0.92 : curLvl === 3 ? 0.8 : 0.64;
          auraTierRef.current.style.opacity = (upAura + Math.sin(up * Math.PI) * 0.08).toFixed(3);
        }
        if (seamSvgRef.current) {
          const upSeam = curLvl >= 4 ? 0.9 : curLvl === 3 ? 0.76 : 0.6;
          seamSvgRef.current.style.opacity = (upSeam + Math.sin(up * Math.PI) * 0.1).toFixed(3);
        }
        if (curLvl >= 3) {
          spawnInwardSuction(dt, curLvl, curPal, 1.4);
        }
        if (lockCrossHRef.current) lockCrossHRef.current.style.opacity = Math.max(0, 1 - up * 2.4).toFixed(3);
        if (lockCrossVRef.current) lockCrossVRef.current.style.opacity = Math.max(0, 1 - up * 2.4).toFixed(3);
        if (up >= 1) {
          if (chestBobRef.current) chestBobRef.current.style.transform = '';
          setPhase('awaiting_next');
        }
      } else if (sim.phase === 'opened') {
        const openedElapsed = Math.max(0, clockNow - sim.phaseStartClock);
        if (auraTierRef.current) {
          const openTierIdx = propsRef.current.targetTierIdx;
          const pulse = Math.sin(sim.elapsed * 3.1);
          const baseScale = openTierIdx >= 3 ? 1.18 : openTierIdx >= 2 ? 1.1 : 1.04;
          auraTierRef.current.style.opacity = (0.9 + pulse * 0.08).toFixed(3);
          auraTierRef.current.style.transform = `translate(-50%, -50%) scale(${(baseScale + pulse * 0.035).toFixed(3)})`;
        }
        if (openedElapsed < 0.38) {
          drawLeakSheets(frontCtx, 1 - openedElapsed / 0.38, sim.elapsed);
        }
        // Rhythmic radiant waves rippling outward across the lake while chest stays open
        sim.openWaveTimer += dt;
        if (sim.openWaveTimer >= 0.48) {
          sim.openWaveTimer = 0;
          const wa = getWaterAnchor();
          spawnWaterRipple({
            x: wa.cx,
            y: wa.y,
            rxStart: wa.w * 0.35,
            rxEnd: wa.w * 1.12,
            aspect: 0.168,
            maxLife: 2.35,
            strength: 0.32,
            colorRgb: t.rgb,
            lw: 1.45,
            hasTrough: true,
          });
        }
        if (openedElapsed < 0.75) {
          sim.sprayTimer += dt;
          if (sim.sprayTimer >= 0.16) {
            sim.sprayTimer = 0;
            spawnWaterDrops(3, 85, 110, 195, t.rgb);
          }
        }
        if (sim.sparks.length < budgets.maxSparks && Math.random() < dt * (lowPerfMode ? 14 : 24)) {
          sim.sparks.push({
            x: m.cx + (Math.random() - 0.5) * m.cw * 0.62,
            y: m.cy + m.ch * 0.04,
            vx: (Math.random() - 0.5) * 40,
            vy: -(65 + Math.random() * 140),
            r: 1.4 + Math.random() * 2.6,
            color: Math.random() < 0.45 ? '#ffffff' : Math.random() < 0.5 ? t.light : t.main,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.7,
            front: Math.random() < 0.65,
            star: Math.random() < 0.4,
          });
        }
        if (!sim.revealNotified && openedElapsed >= OPENED_HOLD_DURATION) {
          sim.revealNotified = true;
          propsRef.current.onRevealReady?.();
        }
      }

      // Render inward gravity suction motes (Mẫu A C3 Tử Tinh & C4 Kim Sắc)
      updateAndDrawInwardMotes(dt);

      // Render sculpted chest-hugging chi flames (charging/burst fade only)
      if (sim.flames.length > 0 && chiIntensity > 0.01) {
        const neutralFlame = getFlameSprite('255, 212, 108');
        const brightFlame = getFlameSprite('255, 245, 212');
        for (let i = sim.flames.length - 1; i >= 0; i -= 1) {
          const f = sim.flames[i];
          f.life += dt;
          if (f.life >= f.maxLife) {
            sim.flames.splice(i, 1);
            continue;
          }
          const p = f.life / f.maxLife;
          const env = Math.sin(p * Math.PI);
          f.y -= f.riseSpeed * (0.7 + chiIntensity * 0.8) * dt;
          const fx = f.x + Math.sin(sim.elapsed * 11 + f.swayPhase) * f.swayAmp;
          const fw = f.w * (0.85 + chiIntensity * 0.42);
          const fh = f.h * (0.45 + chiIntensity * 0.78);
          const ctx = f.isFront ? frontCtx : backCtx;
          if (f.isFront) frontHasContent = true;
          else backHasContent = true;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(fx, f.y);
          ctx.rotate(f.tilt || 0);
          ctx.globalAlpha = env * chiIntensity * (f.isFront ? 0.2 : 0.56);
          const flameSprite = f.rgb ? getFlameSprite(f.rgb) : f.isBright ? brightFlame : neutralFlame;
          ctx.drawImage(flameSprite, -fw * 0.5, -fh, fw, fh);
          ctx.restore();
        }
      }

      // Update & draw lotus petals with true 3D cylindrical foreshortening (no edge snap/flip)
      const steerAngle = (cur, target, rate) => {
        const diff = ((target - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        return cur + diff * Math.min(1, rate);
      };
      for (let i = sim.petals.length - 1; i >= 0; i -= 1) {
        const p = sim.petals[i];
        p.life += dt;
        if (p.mode === 'swirl') {
          p.alpha = Math.min(1, p.alpha + dt * 3.6);
          const spinBoost = 1 + sim.charge * 1.05;
          p.theta += p.omega * spinBoost * dt;
          p.yOff -= p.vyUp * (0.68 + sim.charge * 0.65) * dt;
          p.radius += (p.targetRadius - p.radius) * Math.min(1, dt * 1.8);
          p.tumble += p.vTumble * dt;

          if (p.yOff < -m.ch * 2.15) {
            p.yOff = m.ch * (0.58 + Math.random() * 0.36);
            p.radius = m.cw * (0.62 + Math.random() * 0.52);
          }
          const ct = Math.cos(p.tilt);
          const st = Math.sin(p.tilt);
          const x0 = Math.cos(p.theta) * p.radius;
          const z0 = Math.sin(p.theta);
          p.z = z0;
          p.x = m.cx + x0 * ct - z0 * m.ch * 0.36 * st;
          p.y = m.cy + p.yOff + x0 * st + z0 * m.ch * 0.36 * ct;

          // Smooth cylindrical turn around left/right orbit edges (never flips upside down!)
          p.scaleX = -Math.sin(p.theta);
          p.rot = p.tilt - Math.cos(p.theta) * 0.22 + Math.sin(p.tumble) * 0.12;
        } else {
          const drag = Math.pow(0.14, dt);
          p.vx *= drag;
          p.vy = p.vy * drag + 42 * dt;
          p.x += p.vx * dt + Math.sin(sim.elapsed * 2.6 + p.theta) * 28 * dt;
          p.y += p.vy * dt;
          p.z += p.zVel * dt;
          p.tumble += p.vTumble * dt;

          const targetScaleX = p.vx >= 0 ? 1 : -1;
          p.scaleX += (targetScaleX - p.scaleX) * Math.min(1, dt * 8);
          if (Math.hypot(p.vx, p.vy) > 12) {
            const targetRot =
              p.vx >= 0
                ? Math.atan2(p.vy, p.vx) + Math.sin(p.tumble) * 0.22
                : Math.atan2(-p.vy, Math.abs(p.vx)) - Math.sin(p.tumble) * 0.22;
            p.rot = steerAngle(p.rot, targetRot, dt * 8);
          }

          const frac = p.life / p.maxLife;
          p.alpha = frac > 0.58 ? Math.max(0, 1 - (frac - 0.58) / 0.42) : 1;
          if (p.life >= p.maxLife || p.x < -120 || p.x > m.stageW + 120 || p.y < -120 || p.y > m.stageH + 120) {
            sim.petals.splice(i, 1);
            continue;
          }
        }
        if (p.z < 0) {
          backHasContent = true;
          drawPetal(backCtx, p);
        } else {
          frontHasContent = true;
          drawPetal(frontCtx, p);
        }
      }

      // Soft foreground water wisps, churning foam & ballistic splash droplets
      drawWaterFront(dt, sim.elapsed, sim.waterAgitation, waterTierRgb, sim.waterGlowIntensity);

      // Shockwaves
      for (let i = sim.shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = sim.shockwaves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          sim.shockwaves.splice(i, 1);
          continue;
        }
        const f = sw.life / sw.maxLife;
        const ease = 1 - Math.pow(1 - f, 3);
        const r = sw.r + (sw.maxR - sw.r) * ease;
        const ctx = sw.front ? frontCtx : backCtx;
        if (sw.front) frontHasContent = true;
        else backHasContent = true;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = (1 - f) * 0.72;
        ctx.lineWidth = Math.max(1.2, (sw.width || 4.8) * (1 - f));
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, r, r * (sw.aspect || 0.56), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Sparks
      for (let i = sim.sparks.length - 1; i >= 0; i -= 1) {
        const p = sim.sparks[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          sim.sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.975;
        if (p.front) frontHasContent = true;
        else backHasContent = true;
        drawSpark(p.front ? frontCtx : backCtx, p);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const onKeyDown = (e) => {
      if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (document.querySelector('[role="dialog"]')) return;
      if (!canStartInteraction()) return;
      e.preventDefault();
      sim.holdingSource = 'key';
      enterChargingRef.current();
    };
    const onKeyUp = (e) => {
      if ((e.code === 'Space' || e.code === 'Enter') && sim.holdingSource === 'key') {
        releaseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      cancelAnimationFrame(rafId);
      audioCtrl.stopAll(0.03);
      if (audioCtrlRef.current === audioCtrl) {
        audioCtrlRef.current = null;
      }
      if (activeFlashAnim) {
        try {
          activeFlashAnim.cancel();
        } catch {
          // Ignore
        }
      }
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', updateMetrics);
      window.removeEventListener('scroll', updateMetrics);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handlePointerDown = (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    const sim = simRef.current;
    const allowed =
      (canInteract && sim.phase === 'idle') || (canContinue && sim.phase === 'awaiting_next');
    if (!allowed) return;
    ev.preventDefault();
    sim.holdingPointerId = ev.pointerId ?? 'mouse';
    sim.holdingSource = 'pointer';
    if (ev.currentTarget.setPointerCapture && ev.pointerId != null) {
      try {
        ev.currentTarget.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    }
    enterChargingRef.current();
  };

  const handlePointerUp = (ev) => {
    const sim = simRef.current;
    if (sim.holdingSource !== 'pointer') return;
    if (ev.pointerId != null && sim.holdingPointerId !== null && ev.pointerId !== sim.holdingPointerId) {
      return;
    }
    releaseRef.current();
  };

  const holdProps = {
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
    onContextMenu: (e) => e.preventDefault(),
    style: { touchAction: 'none', WebkitTouchCallout: 'none' },
  };

  const isOpened = uiPhase === 'opened';
  const isInteractiveNow =
    (canInteract && uiPhase === 'idle') || (canContinue && uiPhase === 'awaiting_next');
  const isBurstOrShaking =
    uiPhase === 'burst' || uiPhase === 'shaking' || uiPhase === 'upgrading';
  const showTierColor =
    visualLevel >= 1 || uiPhase === 'burst' || uiPhase === 'shaking' || uiPhase === 'upgrading' || isOpened;
  const activePalette = displayTierKey
    ? TIER_PALETTES[displayTierKey] || TIER_PALETTES.tier1
    : palette;
  const showTierBadge = visualLevel >= 1;
  const showContourLine = visualLevel >= 1;
  const contourTierNum = Math.min(4, Math.max(1, visualLevel || 1));
  const contourPx = contourTierNum >= 4 ? 2.3 : contourTierNum === 3 ? 2.05 : contourTierNum === 2 ? 1.85 : 1.65;
  const contourBlur = contourTierNum >= 4 ? 11 : contourTierNum === 3 ? 8.5 : contourTierNum === 2 ? 6.5 : 5;
  // GPU-native multi-directional crisp contour stroke (zero SVG filter dropout during burst/shake/scale!)
  const contourCssFilter = showContourLine
    ? `drop-shadow(${contourPx}px 0 0 ${activePalette.light}) drop-shadow(${-contourPx}px 0 0 ${activePalette.light}) drop-shadow(0 ${contourPx}px 0 ${activePalette.light}) drop-shadow(0 ${-contourPx}px 0 ${activePalette.light}) drop-shadow(0 0 2px ${activePalette.light}) drop-shadow(0 0 ${contourBlur}px rgba(${activePalette.rgb}, 0.92))`
    : 'none';
  const chestArtFilter =
    visualLevel >= 4 ? 'brightness(1.09)' : visualLevel === 3 ? 'brightness(1.04)' : undefined;
  const useWaterFeather = visualLevel < 3;

  return (
    <div
      ref={stageRef}
      className="relative flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center overflow-visible px-3 py-1 text-center select-none sm:px-5"
    >
      <style>{`
        @keyframes tyhbChestOpenRecoil {
          0% { transform: translate3d(0, 10px, 0) scale(1.06, 0.94); }
          45% { transform: translate3d(0, -6px, 0) scale(0.99, 1.03); }
          100% { transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes tyhbBlastFlashFade {
          0% { opacity: 0.6; }
          100% { opacity: 0; }
        }
        @keyframes tyhbUpgradeFlashFade {
          0% { opacity: 0.68; }
          100% { opacity: 0; }
        }
        @keyframes tyhbSheenSweep {
          0% { transform: translateX(-92%) skewX(-12deg); }
          55%, 100% { transform: translateX(96%) skewX(-12deg); }
        }
        @keyframes tyhbTierBadgePop {
          0% { transform: translate(-50%, 16px) scale(0.58) skewX(-10deg); opacity: 0; }
          48% { transform: translate(-50%, -4px) scale(1.14) skewX(-10deg); opacity: 1; }
          74% { transform: translate(-50%, 1px) scale(0.97) skewX(-10deg); opacity: 1; }
          100% { transform: translate(-50%, 0) scale(1) skewX(-10deg); opacity: 1; }
        }
        @keyframes tyhbTierFloat {
          0%, 100% { transform: translate(-50%, 0px) skewX(-10deg); }
          50% { transform: translate(-50%, -4px) skewX(-10deg); }
        }
        .tyhb-blast-flash-fade {
          animation: tyhbBlastFlashFade 0.34s ease-out forwards;
        }
        .tyhb-upgrade-flash-fade {
          animation: tyhbUpgradeFlashFade 0.34s ease-out forwards;
        }
        .tyhb-chest-wrap[data-state="opened"] .tyhb-chest-bob {
          animation: tyhbChestOpenRecoil 0.56s cubic-bezier(0.2, 1.15, 0.32, 1) forwards;
        }
        .tyhb-ascend-shell {
          position: relative;
          width: 100%;
          height: 100%;
          transform-origin: 50% 82%;
          transform: translate3d(0, var(--tyhb-lift, 0px), 0) scale(var(--tyhb-scale, 1));
          transition: transform 0.62s cubic-bezier(0.18, 1.24, 0.3, 1);
        }
        .tyhb-chest-wrap[data-level="3"] { --tyhb-lift: -8px; --tyhb-scale: 1.02; }
        .tyhb-chest-wrap[data-level="4"] { --tyhb-lift: -14px; --tyhb-scale: 1.05; }
        .tyhb-chest-feather {
          -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 90.8%, rgba(0, 0, 0, 0.8) 91.9%, rgba(0, 0, 0, 0.25) 92.8%, transparent 93.15%);
          mask-image: linear-gradient(180deg, #000 0%, #000 90.8%, rgba(0, 0, 0, 0.8) 91.9%, rgba(0, 0, 0, 0.25) 92.8%, transparent 93.15%);
        }
        .tyhb-chest-mask-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          -webkit-mask-size: contain;
          mask-size: contain;
          -webkit-mask-repeat: no-repeat;
          mask-repeat: no-repeat;
          -webkit-mask-position: center;
          mask-position: center;
          opacity: 0;
          transition: opacity 0.42s ease;
        }
        .tyhb-chest-mask-closed {
          -webkit-mask-image: url('/landing/img/gacha/chest-tft-closed.png');
          mask-image: url('/landing/img/gacha/chest-tft-closed.png');
        }
        .tyhb-chest-mask-open {
          -webkit-mask-image: url('/landing/img/gacha/chest-tft-open.png');
          mask-image: url('/landing/img/gacha/chest-tft-open.png');
        }
        .tyhb-chest-sheen {
          mix-blend-mode: screen;
          overflow: hidden;
        }
        .tyhb-chest-sheen::before {
          content: '';
          position: absolute;
          inset: -30%;
          background: linear-gradient(
            115deg,
            transparent 34%,
            rgba(255, 255, 255, 0.14) 44%,
            rgba(var(--tyhb-tier-rgb, 255, 226, 155), 0.58) 50%,
            rgba(255, 255, 255, 0.85) 52%,
            rgba(var(--tyhb-tier-rgb, 255, 226, 155), 0.35) 56%,
            transparent 66%
          );
          transform: translateX(-92%) skewX(-12deg);
        }
        .tyhb-chest-wrap[data-level="1"] .tyhb-chest-sheen { opacity: 0.34; }
        .tyhb-chest-wrap[data-level="1"] .tyhb-chest-sheen::before { animation: tyhbSheenSweep 3.6s ease-in-out infinite; }
        .tyhb-chest-wrap[data-level="2"] .tyhb-chest-sheen { opacity: 0.44; }
        .tyhb-chest-wrap[data-level="2"] .tyhb-chest-sheen::before { animation: tyhbSheenSweep 3.2s ease-in-out infinite; }
        .tyhb-chest-wrap[data-level="3"] .tyhb-chest-sheen { opacity: 0.66; }
        .tyhb-chest-wrap[data-level="3"] .tyhb-chest-sheen::before { animation: tyhbSheenSweep 2.5s ease-in-out infinite; }
        .tyhb-chest-wrap[data-level="4"] .tyhb-chest-sheen { opacity: 0.92; }
        .tyhb-chest-wrap[data-level="4"] .tyhb-chest-sheen::before { animation: tyhbSheenSweep 1.85s ease-in-out infinite; }
        .tyhb-tier-badge-pop {
          animation:
            tyhbTierBadgePop 0.54s cubic-bezier(0.18, 1.36, 0.28, 1) forwards,
            tyhbTierFloat 2.6s ease-in-out 0.54s infinite;
        }
        .tyhb-chest-wet-dark,
        .tyhb-chest-wet-tint,
        .tyhb-chest-wet-sheen {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 8;
          transition: opacity 0.4s ease;
          -webkit-mask-size: contain;
          -webkit-mask-repeat: no-repeat;
          -webkit-mask-position: center;
          mask-size: contain;
          mask-repeat: no-repeat;
          mask-position: center;
        }
        .tyhb-chest-wet-dark {
          mix-blend-mode: multiply;
          opacity: 0.9;
          background: linear-gradient(180deg, transparent 0%, transparent 82.5%, rgba(8, 34, 40, 0.28) 87.8%, rgba(4, 24, 30, 0.62) 91.2%, rgba(2, 16, 22, 0.85) 93.4%, rgba(2, 14, 18, 0.9) 100%);
        }
        .tyhb-chest-wet-tint {
          mix-blend-mode: color;
          opacity: 0.5;
          background: linear-gradient(180deg, transparent 0%, transparent 78%, rgba(42, 152, 152, 0.45) 89%, rgba(26, 114, 122, 0.82) 93.5%, rgba(18, 86, 98, 0.9) 100%);
        }
        .tyhb-chest-wet-sheen {
          mix-blend-mode: screen;
          opacity: 0.55;
          background: linear-gradient(180deg, transparent 0%, transparent 85%, rgba(132, 224, 218, 0.12) 90.2%, rgba(238, 222, 174, 0.18) 92.2%, transparent 93.5%);
        }
        .tyhb-chest-wrap[data-level="3"] .tyhb-chest-wet-dark,
        .tyhb-chest-wrap[data-level="3"] .tyhb-chest-wet-tint,
        .tyhb-chest-wrap[data-level="3"] .tyhb-chest-wet-sheen,
        .tyhb-chest-wrap[data-level="4"] .tyhb-chest-wet-dark,
        .tyhb-chest-wrap[data-level="4"] .tyhb-chest-wet-tint,
        .tyhb-chest-wrap[data-level="4"] .tyhb-chest-wet-sheen {
          opacity: 0;
        }
      `}</style>

      {/* Back koi layer (depth z < 0, occluded behind 3D chest) */}
      <canvas
        ref={backCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
      />

      {/* Main stacked stage content (header + 3D chest + controls) */}
      <div className="relative z-[15] flex w-full max-w-2xl flex-col items-center pt-6 sm:pt-10 xl:pt-14">
        {headerSlot}

        {/* Interactive 3D Chest */}
        <div
          ref={chestWrapRef}
          data-state={uiPhase}
          data-level={visualLevel}
          role={isInteractiveNow ? 'button' : undefined}
          tabIndex={isInteractiveNow ? 0 : -1}
          aria-label={
            isInteractiveNow
              ? visualLevel >= 2
                ? `Rương đã lên Cấp ${visualLevel}, nhấn giữ hoặc chạm để mở tiếp`
                : 'Nhấn giữ hoặc chạm rương để mở'
              : 'Rương báu Thịnh Yến'
          }
          className={`tyhb-chest-wrap relative -mt-2 aspect-square w-[min(66vw,34vh,300px)] sm:-mt-3 sm:w-[min(44vw,42vh,350px)] xl:w-[min(34vw,46vh,390px)] ${
            isInteractiveNow ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={{ '--tyhb-tier-rgb': activePalette.rgb }}
          {...(canInteract || canContinue ? holdProps : {})}
        >
          {/* Oversized Stylized Tier Emblem (T1 / T2 / T3 / T4) — frameless avant-garde display */}
          {showTierBadge && (
            <div
              key={`tier-badge-${visualLevel}`}
              aria-live="polite"
              className={`tyhb-tier-badge-pop pointer-events-none absolute left-1/2 z-[20] transition-[top] duration-500 ease-out ${
                isOpened ? '-top-[8%]' : 'top-[4%]'
              }`}
              style={{
                filter:
                  visualLevel >= 4
                    ? `drop-shadow(0 6px 14px rgba(0,0,0,0.88)) drop-shadow(0 0 26px rgba(${activePalette.rgb}, 0.95)) drop-shadow(0 0 48px rgba(${activePalette.rgb}, 0.55))`
                    : `drop-shadow(0 5px 12px rgba(0,0,0,0.85)) drop-shadow(0 0 20px rgba(${activePalette.rgb}, 0.82))`,
              }}
            >
              <svg
                viewBox="0 0 220 92"
                className={`overflow-visible ${
                  visualLevel >= 4
                    ? 'h-[66px] w-auto sm:h-[82px] xl:h-[94px]'
                    : visualLevel === 3
                      ? 'h-[60px] w-auto sm:h-[74px] xl:h-[86px]'
                      : 'h-[54px] w-auto sm:h-[68px] xl:h-[78px]'
                }`}
                aria-label={`Tier ${visualLevel}`}
              >
                <defs>
                  <linearGradient id={`${contourFilterId}-tgrad`} x1="15%" y1="0%" x2="85%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="34%" stopColor={activePalette.light} />
                    <stop offset="72%" stopColor={activePalette.main} />
                    <stop offset="100%" stopColor={activePalette.deep} />
                  </linearGradient>
                  <linearGradient id={`${contourFilterId}-slash`} x1="0%" y1="50%" x2="100%" y2="50%">
                    <stop offset="0%" stopColor={activePalette.main} stopOpacity="0" />
                    <stop offset="28%" stopColor={activePalette.light} stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                    <stop offset="72%" stopColor={activePalette.light} stopOpacity="0.9" />
                    <stop offset="100%" stopColor={activePalette.main} stopOpacity="0" />
                  </linearGradient>
                </defs>
                {/* Sharp kinetic light slash cutting behind the emblem */}
                <polygon points="8,74 212,68 196,75 24,78" fill={`url(#${contourFilterId}-slash)`} opacity="0.88" />
                {/* Side micro diamond sparks */}
                <polygon points="24,42 30,36 36,42 30,48" fill={activePalette.light} opacity="0.9" />
                <polygon points="184,30 190,24 196,30 190,36" fill="#ffffff" opacity="0.92" />
                {/* Deep dark sculpted outline for razor contrast over bright lake/rays */}
                <text
                  x="110"
                  y="66"
                  textAnchor="middle"
                  fill="none"
                  stroke="#051312"
                  strokeWidth="12"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  style={{
                    fontFamily: "'Unbounded', 'Chonburi', sans-serif",
                    fontWeight: 900,
                    fontSize: '66px',
                    letterSpacing: '-0.04em',
                  }}
                >
                  T{visualLevel}
                </text>
                {/* Metallic tier gradient fill + luminous rim */}
                <text
                  x="110"
                  y="66"
                  textAnchor="middle"
                  fill={`url(#${contourFilterId}-tgrad)`}
                  stroke={activePalette.light}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                  style={{
                    fontFamily: "'Unbounded', 'Chonburi', sans-serif",
                    fontWeight: 900,
                    fontSize: '66px',
                    letterSpacing: '-0.04em',
                  }}
                >
                  T{visualLevel}
                </text>
              </svg>
            </div>
          )}

          {/* Neutral warm-gold aura (tightened to hug the chest cleanly — zero spoiler) */}
          <div
            ref={auraNeutralRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-[58%] left-1/2 h-[96%] w-[96%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 232, 175, 0.24) 0%, rgba(233, 194, 122, 0.1) 36%, rgba(233, 194, 122, 0.03) 58%, transparent 74%)',
              willChange: 'opacity',
            }}
          />

          {/* True rarity aura (hidden until release / shaking / upgraded / opened) */}
          <div
            ref={auraTierRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-[57%] left-1/2 h-[138%] w-[148%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: `radial-gradient(circle, rgba(${activePalette.rgb}, 0.56) 0%, rgba(${activePalette.rgb}, 0.26) 38%, rgba(${activePalette.rgb}, 0.06) 62%, transparent 78%)`,
              willChange: 'opacity, transform',
            }}
          />

          <div
            ref={chestBobRef}
            className="tyhb-chest-bob relative h-full w-full origin-[50%_82%]"
            style={{ willChange: 'transform' }}
          >
            <div className="tyhb-ascend-shell">
              {/* Open chest crisp contour outline (moves in 100% pixel lockstep with open chest) */}
              <img
                src="/landing/img/gacha/chest-tft-open.png"
                alt=""
                draggable={false}
                loading="eager"
                decoding="sync"
                aria-hidden="true"
                className={`${useWaterFeather ? 'tyhb-chest-feather ' : ''}pointer-events-none absolute inset-0 z-[1] block h-full w-full object-contain transition-[opacity,transform] duration-500 ease-out`}
                style={{
                  opacity: isOpened && showContourLine ? 1 : 0,
                  filter: contourCssFilter,
                  transform: isOpened ? 'scale(1)' : 'scale(0.96)',
                  transformOrigin: '50% 82%',
                }}
              />

              {/* Closed chest crisp contour outline (GPU-native drop-shadow — NEVER drops during burst/shaking!) */}
              <img
                src="/landing/img/gacha/chest-tft-closed.png"
                alt=""
                draggable={false}
                loading="eager"
                decoding="sync"
                aria-hidden="true"
                className={`${useWaterFeather ? 'tyhb-chest-feather ' : ''}pointer-events-none absolute inset-0 z-[6] block h-full w-full object-contain transition-opacity duration-200 ease-out`}
                style={{
                  opacity: !isOpened && showContourLine ? 1 : 0,
                  filter: contourCssFilter,
                  transformOrigin: '50% 82%',
                }}
              />

              {/* Open 3D chest back layer (isolated so sheen stays intact when opened; giữ nguyên màu gốc rương) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[2] transition-transform duration-500 ease-out"
                style={{
                  isolation: 'isolate',
                  opacity: isOpened ? 1 : 0,
                  transform: isOpened ? 'scale(1)' : 'scale(0.96)',
                  transformOrigin: '50% 82%',
                }}
              >
                <img
                  src="/landing/img/gacha/chest-tft-open.png"
                  alt=""
                  draggable={false}
                  loading="eager"
                  decoding="sync"
                  className={`${useWaterFeather ? 'tyhb-chest-feather ' : ''}block h-full w-full object-contain`}
                  style={{ filter: chestArtFilter }}
                />
                <div className="tyhb-chest-mask-layer tyhb-chest-mask-open tyhb-chest-sheen" />
              </div>

              {/* Interior tier glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[50%] right-[22%] left-[22%] z-[3] h-[22%] rounded-[50%] mix-blend-screen transition-opacity duration-300"
                style={{
                  opacity: isOpened ? 0.96 : 0,
                  background: `radial-gradient(ellipse at 50% 62%, #ffffff 0%, ${palette.light} 28%, rgba(${palette.rgb}, 0.78) 58%, transparent 84%)`,
                }}
              />

              {/* Upward god rays on open */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[33%] left-1/2 z-[4] h-[185%] w-[240%] origin-[50%_100%] mix-blend-screen transition-[transform,opacity] duration-500 ease-out"
                style={{
                  opacity: isOpened ? 0.92 : 0,
                  transform: `translateX(-50%) scaleY(${isOpened ? 1 : 0.12})`,
                  willChange: 'transform, opacity',
                  background: `conic-gradient(from 180deg at 50% 100%, transparent 0deg, transparent 138deg, rgba(${palette.rgb}, 0.24) 150deg, rgba(255,255,255,0.38) 160deg, rgba(${palette.rgb}, 0.12) 168deg, ${palette.light} 177deg, #ffffff 180deg, ${palette.light} 183deg, rgba(${palette.rgb}, 0.12) 192deg, rgba(255,255,255,0.38) 200deg, rgba(${palette.rgb}, 0.24) 210deg, transparent 222deg, transparent 360deg)`,
                  maskImage: 'radial-gradient(ellipse 64% 92% at 50% 100%, #000 0%, #000 44%, transparent 100%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 64% 92% at 50% 100%, #000 0%, #000 44%, transparent 100%)',
                }}
              />

              {/* Open 3D chest clipped front wall (isolated so front rim keeps sheen too) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[6] transition-transform duration-500 ease-out"
                style={{
                  isolation: 'isolate',
                  opacity: isOpened ? 1 : 0,
                  transform: isOpened ? 'scale(1)' : 'scale(0.96)',
                  transformOrigin: '50% 82%',
                  clipPath:
                    'polygon(0% 60%, 24% 60%, 30% 68%, 38% 68%, 41% 65%, 50% 69%, 59% 65%, 62% 68%, 70% 68%, 76% 60%, 100% 60%, 100% 100%, 0% 100%)',
                }}
              >
                <img
                  src="/landing/img/gacha/chest-tft-open.png"
                  alt=""
                  draggable={false}
                  loading="eager"
                  decoding="sync"
                  className={`${useWaterFeather ? 'tyhb-chest-feather ' : ''}block h-full w-full object-contain`}
                  style={{ filter: chestArtFilter }}
                />
                <div className="tyhb-chest-mask-layer tyhb-chest-mask-open tyhb-chest-sheen" />
              </div>

              {/* Closed 3D chest + Animated Diagonal Sheen (giữ nguyên màu gốc của rương) */}
              <div
                className="pointer-events-none absolute inset-0 z-[7]"
                style={{
                  isolation: 'isolate',
                  opacity: isOpened ? 0 : 1,
                }}
              >
                <img
                  src="/landing/img/gacha/chest-tft-closed.png"
                  alt="Rương báu Thịnh Yến"
                  draggable={false}
                  loading="eager"
                  decoding="sync"
                  className={`${useWaterFeather ? 'tyhb-chest-feather ' : ''}block h-full w-full object-contain`}
                  style={{ filter: chestArtFilter }}
                />
                <div aria-hidden="true" className="tyhb-chest-mask-layer tyhb-chest-mask-closed tyhb-chest-sheen" />
              </div>

              {/* Painterly wet-absorption darkening, teal bounce tint & faint sheen masked to chest silhouette */}
              <div
                aria-hidden="true"
                className="tyhb-chest-wet-dark"
                style={{
                  WebkitMaskImage: `url(${isOpened ? '/landing/img/gacha/chest-tft-open.png' : '/landing/img/gacha/chest-tft-closed.png'})`,
                  maskImage: `url(${isOpened ? '/landing/img/gacha/chest-tft-open.png' : '/landing/img/gacha/chest-tft-closed.png'})`,
                }}
              />
              <div
                aria-hidden="true"
                className="tyhb-chest-wet-tint"
                style={{
                  WebkitMaskImage: `url(${isOpened ? '/landing/img/gacha/chest-tft-open.png' : '/landing/img/gacha/chest-tft-closed.png'})`,
                  maskImage: `url(${isOpened ? '/landing/img/gacha/chest-tft-open.png' : '/landing/img/gacha/chest-tft-closed.png'})`,
                }}
              />
              <div
                aria-hidden="true"
                className="tyhb-chest-wet-sheen"
                style={{
                  WebkitMaskImage: `url(${isOpened ? '/landing/img/gacha/chest-tft-open.png' : '/landing/img/gacha/chest-tft-closed.png'})`,
                  maskImage: `url(${isOpened ? '/landing/img/gacha/chest-tft-open.png' : '/landing/img/gacha/chest-tft-closed.png'})`,
                }}
              />

              {/* Glowing seam & upper-hole contours (kept alive across burst, shaking, upgrading, awaiting_next) */}
              <svg
                ref={seamSvgRef}
                viewBox="0 0 100 100"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[9] h-full w-full overflow-visible mix-blend-screen"
                style={{
                  willChange: 'opacity',
                }}
              >
                <path d="M 44 66 L 46.8 57.5 L 53.2 57.5 L 56 66 L 50 69 Z" fill={showTierColor ? activePalette.light : '#eef7ff'} opacity="0.72" />
                <path d="M 14.2 54.5 L 18.6 43.2 L 22.2 44.5 L 18.2 55.2 Z" fill={showTierColor ? activePalette.light : '#eef7ff'} opacity="0.72" />
                <path d="M 85.8 54.5 L 81.4 43.2 L 77.8 44.5 L 81.8 55.2 Z" fill={showTierColor ? activePalette.light : '#eef7ff'} opacity="0.72" />
                <g fill="none" stroke={showTierColor ? activePalette.main : '#d6ebff'} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.34">
                  <path d="M 15.5 61.5 L 22 62.5 L 37.5 63 L 41.5 69.5 L 50 67.2 L 58.5 69.5 L 62.5 63 L 78 62.5 L 84.5 61.5" />
                  <path d="M 44 66 L 46.8 57.5 L 53.2 57.5 L 56 66 L 50 69 Z" />
                  <path d="M 14.6 54.2 L 18.6 43.5 L 21.8 44.8" />
                  <path d="M 85.4 54.2 L 81.4 43.5 L 78.2 44.8" />
                  <path d="M 38.5 46 L 44.2 43.8 L 55.8 43.8 L 61.5 46" />
                </g>
                <g fill="none" stroke={showTierColor ? activePalette.main : '#d6ebff'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" opacity="0.88">
                  <path d="M 15.5 61.5 L 22 62.5 L 37.5 63 L 41.5 69.5 L 50 67.2 L 58.5 69.5 L 62.5 63 L 78 62.5 L 84.5 61.5" />
                  <path d="M 44 66 L 46.8 57.5 L 53.2 57.5 L 56 66 L 50 69 Z" />
                  <path d="M 14.6 54.2 L 18.6 43.5 L 21.8 44.8" />
                  <path d="M 85.4 54.2 L 81.4 43.5 L 78.2 44.8" />
                  <path d="M 38.5 46 L 44.2 43.8 L 55.8 43.8 L 61.5 46" />
                </g>
                <g fill="none" stroke="#ffffff" strokeWidth="0.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 15.5 61.5 L 22 62.5 L 37.5 63 L 41.5 69.5 L 50 67.2 L 58.5 69.5 L 62.5 63 L 78 62.5 L 84.5 61.5" />
                  <path d="M 44 66 L 46.8 57.5 L 53.2 57.5 L 56 66 L 50 69 Z" />
                  <path d="M 14.6 54.2 L 18.6 43.5 L 21.8 44.8" />
                  <path d="M 85.4 54.2 L 81.4 43.5 L 78.2 44.8" />
                  <path d="M 38.5 46 L 44.2 43.8 L 55.8 43.8 L 61.5 46" />
                </g>
              </svg>

                {/* Open-chest glowing front rim accent (viền trước rương vẫn giữ sáng khi rương đã mở nắp) */}
              <svg
                viewBox="0 0 100 100"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[9] h-full w-full overflow-visible mix-blend-screen transition-opacity duration-300"
                style={{
                  opacity: isOpened && showContourLine ? 0.88 : 0,
                }}
              >
                <g fill="none" stroke={activePalette.main} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.4">
                  <path d="M 15.5 62.5 L 25 63.5 L 36.5 70 L 42 69.5 L 44.5 66.5 L 50 70.5 L 55.5 66.5 L 58 69.5 L 63.5 70 L 75 63.5 L 84.5 62.5" />
                </g>
                <g fill="none" stroke={activePalette.light} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.92">
                  <path d="M 15.5 62.5 L 25 63.5 L 36.5 70 L 42 69.5 L 44.5 66.5 L 50 70.5 L 55.5 66.5 L 58 69.5 L 63.5 70 L 75 63.5 L 84.5 62.5" />
                </g>
                <g fill="none" stroke="#ffffff" strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M 15.5 62.5 L 25 63.5 L 36.5 70 L 42 69.5 L 44.5 66.5 L 50 70.5 L 55.5 66.5 L 58 69.5 L 63.5 70 L 75 63.5 L 84.5 62.5" />
                </g>
              </svg>

              {/* Keyhole anchor (no lotus emblem — neutral gold flare until shaking/upgraded) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[63.2%] left-1/2 z-[10] grid aspect-square w-[15%] -translate-x-1/2 -translate-y-1/2 place-items-center"
              >
                <div
                  ref={lockFlareNeutralRef}
                  className="absolute -inset-[95%] rounded-full mix-blend-screen"
                  style={{
                    transform: 'scale(0.5)',
                    willChange: 'opacity, transform',
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,238,185,0.62) 22%, rgba(233,194,122,0.22) 48%, transparent 70%)',
                  }}
                />
                <div
                  ref={lockFlareTierRef}
                  className="absolute -inset-[95%] rounded-full mix-blend-screen"
                  style={{
                    transform: 'scale(0.85)',
                    willChange: 'opacity, transform',
                    background: `radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(${activePalette.rgb}, 0.65) 26%, rgba(${activePalette.rgb}, 0.22) 52%, transparent 74%)`,
                  }}
                />
                <div
                  ref={lockCrossHRef}
                  className="pointer-events-none absolute top-1/2 left-1/2 h-[3.5px] w-[240%]"
                  style={{
                    transform: 'translate(-50%, -50%) scaleX(0)',
                    background: `linear-gradient(90deg, transparent, ${showTierColor ? activePalette.light : '#dff0ff'}, #ffffff, ${showTierColor ? activePalette.light : '#dff0ff'}, transparent)`,
                    willChange: 'opacity, transform',
                  }}
                />
                <div
                  ref={lockCrossVRef}
                  className="pointer-events-none absolute top-1/2 left-1/2 h-[210%] w-[3.5px]"
                  style={{
                    transform: 'translate(-50%, -50%) scaleY(0)',
                    background: `linear-gradient(180deg, transparent, ${showTierColor ? activePalette.light : '#dff0ff'}, #ffffff, ${showTierColor ? activePalette.light : '#dff0ff'}, transparent)`,
                    willChange: 'opacity, transform',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Controls slot (receives unified holdProps so button & chest behave identically) */}
        <div className="mt-4 sm:mt-5">
          {renderControls
            ? renderControls({ uiPhase, isHolding, holdProps, visualLevel, activePalette })
            : null}
        </div>
      </div>

      {/* Front petals + chi flames + inward energy suction + volumetric light sheets + shockwaves */}
      <canvas
        ref={frontCanvasRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 h-full w-full ${
          isBurstOrShaking || isOpened || visualLevel >= 3 ? 'z-[35]' : 'z-[25]'
        }`}
      />

      {/* Full-viewport burst flash right as chest lid swings open */}
      <div
        ref={flashRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[79] opacity-0"
      />
    </div>
  );
}
