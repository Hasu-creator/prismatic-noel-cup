import { useEffect, useRef, useState } from 'react';
import { normalizeRarity } from '../../utils/gachaGiveaway';

const TIER_PALETTES = {
  tier1: { main: '#6ee7b7', deep: '#34d399', light: '#d1fae5', rgb: '110, 231, 183' },
  tier2: { main: '#7dd3fc', deep: '#38bdf8', light: '#e0f2fe', rgb: '125, 211, 252' },
  tier3: { main: '#c084fc', deep: '#a855f7', light: '#f5d0fe', rgb: '192, 132, 252' },
  tier4: { main: '#ffe29b', deep: '#ffd24d', light: '#fff6cc', rgb: '255, 226, 155' },
};

const ORBIT_TILT = -0.44;
const MAX_KOI = 12;
const CONVERGE_DURATION = 0.72;
const SHAKE_DURATION = 1.65;
const OPENED_HOLD_DURATION = 0.85;
const DEG2RAD = Math.PI / 180;
const KOI_SPRITE_FRAMES = 12;
const SPRITE_W = 144;
const SPRITE_H = 84;
const SPRITE_CX = 80;
const SPRITE_CY = 42;
const SPRITE_BASE_S = 16.5;

// 6 physical apertures aligned strictly to real gaps on chest-tft-closed.png (768x768)
const LIGHT_APERTURES = [
  { p1: [0.455, 0.615], p2: [0.545, 0.615], ang1: -114, ang2: -66, lenMul: 0.96, delay: 0.0, str: 1.0 },
  { p1: [0.17, 0.618], p2: [0.38, 0.63], ang1: -162, ang2: -124, lenMul: 0.9, delay: 0.04, str: 0.92 },
  { p1: [0.62, 0.63], p2: [0.83, 0.618], ang1: -56, ang2: -18, lenMul: 0.9, delay: 0.04, str: 0.92 },
  { p1: [0.195, 0.445], p2: [0.158, 0.54], ang1: -156, ang2: -124, lenMul: 0.86, delay: 0.14, str: 0.88 },
  { p1: [0.805, 0.445], p2: [0.842, 0.54], ang1: -56, ang2: -24, lenMul: 0.86, delay: 0.14, str: 0.88 },
  { p1: [0.41, 0.445], p2: [0.59, 0.445], ang1: -106, ang2: -74, lenMul: 0.82, delay: 0.24, str: 0.82 },
];

const BACK_SPAWN_OFFSETS = [-0.95, 0.05, -0.52, 0.48, -0.74, 0.26, -0.32, 0.68, -0.14, 0.85];

function createKoi(index, isInitial) {
  const isWarm = index % 2 === 0;
  const backAngle = -Math.PI * 0.5 + (BACK_SPAWN_OFFSETS[(index - 2) % BACK_SPAWN_OFFSETS.length] || 0);
  const theta = isInitial ? (index === 0 ? -0.35 : Math.PI - 0.35) : backAngle;
  return {
    id: index,
    isWarm,
    theta,
    tiltOffset: isInitial ? 0 : (Math.random() - 0.5) * 0.18,
    rxFactor: isInitial ? 1.06 : 0.9 + Math.random() * 0.3,
    ryFactor: isInitial ? 0.42 : 0.33 + Math.random() * 0.2,
    speedMult: isInitial ? 1.0 : 0.86 + Math.random() * 0.3,
    size: isInitial ? 1.02 : 0.72 + Math.random() * 0.32,
    swimPhase: Math.random() * Math.PI * 2,
    radiusMult: isInitial ? 1.0 : 1.48,
    spawnAlpha: isInitial ? 1.0 : 0.0,
    active: isInitial,
    startAngle: 0,
    startDist: 0,
    absorbed: false,
    trail: [],
    x: 0,
    y: 0,
    z: -1,
    scale: 1,
    heading: 0,
    alpha: 1,
  };
}

export default function Stage1KoiChest({
  rarity = 'tier1',
  canInteract = false,
  isDrawing = false,
  onTriggerDraw,
  onRevealReady,
  headerSlot = null,
  renderControls = null,
}) {
  const normalizedRarity = normalizeRarity(rarity);
  const palette = TIER_PALETTES[normalizedRarity] || TIER_PALETTES.tier1;

  const [uiPhase, setUiPhase] = useState('idle');
  const [isHolding, setIsHolding] = useState(false);

  const stageRef = useRef(null);
  const chestWrapRef = useRef(null);
  const chestBobRef = useRef(null);
  const backCanvasRef = useRef(null);
  const frontCanvasRef = useRef(null);
  const auraNeutralRef = useRef(null);
  const auraTierRef = useRef(null);
  const rippleRefs = useRef([]);
  const seamSvgRef = useRef(null);
  const lockFlareNeutralRef = useRef(null);
  const lockFlareTierRef = useRef(null);
  const lockCrossHRef = useRef(null);
  const lockCrossVRef = useRef(null);
  const flashRef = useRef(null);

  // Live props mirrored into refs for zero-rebind rAF loop
  const propsRef = useRef({
    palette,
    canInteract,
    isDrawing,
    onTriggerDraw,
    onRevealReady,
  });
  propsRef.current = {
    palette,
    canInteract,
    isDrawing,
    onTriggerDraw,
    onRevealReady,
  };

  // Simulation state in ref (zero per-frame React state updates)
  const simRef = useRef({
    phase: 'idle', // 'idle' | 'charging' | 'converging' | 'shaking' | 'opened'
    charge: 0,
    phaseTime: 0,
    elapsed: 0,
    lastSpawnedCount: 2,
    revealNotified: false,
    holdingPointerId: null,
    holdingSource: null, // 'pointer' | 'key'
    koiList: Array.from({ length: MAX_KOI }, (_, i) => createKoi(i, i < 2)),
    sparks: [],
    shockwaves: [],
    seeded: false,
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
    const backKoi = [];
    const frontKoi = [];
    const trailPool = [];

    const pushTrailPoint = (trail, x, y, maxLen) => {
      let pt = trailPool.length > 0 ? trailPool.pop() : { x: 0, y: 0 };
      pt.x = x;
      pt.y = y;
      trail.unshift(pt);
      while (trail.length > maxLen) {
        trailPool.push(trail.pop());
      }
    };

    const setPhase = (nextPhase) => {
      if (sim.phase === nextPhase) return;
      sim.phase = nextPhase;
      sim.phaseTime = 0;
      if (chestWrapRef.current) {
        chestWrapRef.current.dataset.state = nextPhase;
      }
      setUiPhase(nextPhase);
    };

    const updateMetrics = () => {
      const cRect = chestEl.getBoundingClientRect();
      const stageW = Math.max(1, window.innerWidth);
      const stageH = Math.max(1, window.innerHeight);
      const dpr = stageW >= 900 ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);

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
      m.cy = m.chestTop + m.chestH * 0.64;
      m.cw = Math.max(140, m.chestW * 0.78);
      m.ch = Math.max(115, m.chestH * 0.58);
      m.lx = m.chestLeft + m.chestW * 0.5;
      m.ly = m.chestTop + m.chestH * 0.632;
    };
    measureRef.current = updateMetrics;

    const computeOrbitPoint = (k, thetaOverride, radiusMultOverride) => {
      const theta = thetaOverride !== undefined ? thetaOverride : k.theta;
      const rMult = radiusMultOverride !== undefined ? radiusMultOverride : k.radiusMult;
      const rx = m.cw * k.rxFactor * rMult;
      const ry = m.ch * k.ryFactor * rMult;
      const z = Math.sin(theta);
      const x0 = Math.cos(theta) * rx;
      const y0 = z * ry;
      const tilt = ORBIT_TILT + k.tiltOffset;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      return {
        x: m.cx + x0 * ct - y0 * st,
        y: m.cy + x0 * st + y0 * ct,
        z,
      };
    };

    const emitSparks = (x, y, count, color, speedMin = 40, speedMax = 210, lifeMax = 0.85, front = true, upBias = 0) => {
      if (sim.sparks.length > 180) return;
      for (let i = 0; i < count; i += 1) {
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
      if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0.42';
      if (auraTierRef.current) auraTierRef.current.style.opacity = '0';
      if (seamSvgRef.current) seamSvgRef.current.style.opacity = '0';
      if (lockFlareNeutralRef.current) {
        lockFlareNeutralRef.current.style.opacity = '0.08';
        lockFlareNeutralRef.current.style.transform = 'scale(0.5)';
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
    };

    const resetToIdle = () => {
      sim.charge = 0;
      sim.lastSpawnedCount = 2;
      sim.revealNotified = false;
      sim.holdingPointerId = null;
      sim.holdingSource = null;
      sim.sparks.length = 0;
      sim.shockwaves.length = 0;
      setIsHolding(false);
      setPhase('idle');
      resetChestVisuals();
      for (let i = 0; i < MAX_KOI; i += 1) {
        const k = createKoi(i, i < 2);
        if (k.active) {
          for (let s = 10; s >= 0; s -= 1) {
            const pt = computeOrbitPoint(k, k.theta - s * 0.06);
            k.trail.unshift({ x: pt.x, y: pt.y });
          }
          const pt = computeOrbitPoint(k);
          k.x = pt.x;
          k.y = pt.y;
          k.z = pt.z;
          const look = computeOrbitPoint(k, k.theta + 0.05);
          k.heading = Math.atan2(look.y - k.y, look.x - k.x);
        }
        sim.koiList[i] = k;
      }
    };

    const startConverging = () => {
      updateMetrics();
      setIsHolding(false);
      setPhase('converging');
      if (chestBobRef.current) chestBobRef.current.style.transform = '';
      sim.koiList.forEach((k) => {
        if (!k.active) return;
        const dx = k.x - m.lx;
        const dy = k.y - m.ly;
        k.startAngle = Math.atan2(dy, dx);
        k.startDist = Math.hypot(dx, dy);
        k.absorbed = false;
      });
    };

    const enterCharging = () => {
      if (!propsRef.current.canInteract || sim.phase !== 'idle') return;
      setIsHolding(true);
      setPhase('charging');
      if (chestBobRef.current) chestBobRef.current.style.transform = '';
    };
    enterChargingRef.current = enterCharging;

    const releaseToOpen = () => {
      if (sim.phase !== 'charging') return;
      sim.holdingPointerId = null;
      sim.holdingSource = null;
      setIsHolding(false);
      if (typeof propsRef.current.onTriggerDraw === 'function') {
        propsRef.current.onTriggerDraw();
      }
      startConverging();
    };
    releaseRef.current = releaseToOpen;

    const enterShaking = () => {
      updateMetrics();
      setPhase('shaking');
      emitSparks(m.lx, m.ly, 22, '#fff3d6', 45, 210, 0.56, true, 90);
    };

    const enterOpened = () => {
      const t = propsRef.current.palette;
      setPhase('opened');
      sim.revealNotified = false;
      if (chestBobRef.current) chestBobRef.current.style.transform = '';
      if (seamSvgRef.current) seamSvgRef.current.style.opacity = '0';
      if (lockFlareNeutralRef.current) lockFlareNeutralRef.current.style.opacity = '0';
      if (lockFlareTierRef.current) lockFlareTierRef.current.style.opacity = '0';
      if (lockCrossHRef.current) lockCrossHRef.current.style.opacity = '0';
      if (lockCrossVRef.current) lockCrossVRef.current.style.opacity = '0';
      if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = '0';
      if (auraTierRef.current) auraTierRef.current.style.opacity = '0.96';

      if (flashRef.current) {
        flashRef.current.style.background = `radial-gradient(circle, #ffffff 10%, ${t.light} 42%, rgba(${t.rgb}, 0.42) 72%, transparent 100%)`;
        flashRef.current.classList.remove('gacha-flash-fade');
        // Force reflow once on discrete burst transition
        void flashRef.current.offsetWidth;
        flashRef.current.classList.add('gacha-flash-fade');
      }

      const maxR = Math.max(m.stageW, m.stageH) * 0.55;
      sim.shockwaves.push({ x: m.cx, y: m.cy - m.ch * 0.05, r: 20, maxR, life: 0, maxLife: 0.72, color: t.light });
      sim.shockwaves.push({ x: m.cx, y: m.cy - m.ch * 0.05, r: 12, maxR: maxR * 0.78, life: 0, maxLife: 0.58, color: t.main });
      emitSparks(m.cx, m.cy - m.ch * 0.08, 48, t.light, 85, 360, 1.1, true, 110);
      emitSparks(m.cx, m.cy - m.ch * 0.08, 28, t.main, 65, 270, 1.15, false, 90);
      emitSparks(m.cx, m.cy - m.ch * 0.08, 20, '#ffffff', 55, 310, 0.85, true, 130);
    };

    // Pre-baked soft Gaussian volumetric sheet sprite (built ONCE per tier color — ZERO ctx.filter inside rAF!)
    const beamSpriteCache = { rgb: null, canvas: null };

    const getBeamSprite = (rgb) => {
      if (beamSpriteCache.rgb === rgb && beamSpriteCache.canvas) {
        return beamSpriteCache.canvas;
      }
      const sw = 128;
      const sh = 128;
      const c = beamSpriteCache.canvas || document.createElement('canvas');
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

      beamSpriteCache.rgb = rgb;
      beamSpriteCache.canvas = c;
      return c;
    };
    warmBeamSpriteRef.current = () => getBeamSprite(propsRef.current.palette.rgb);

    // Pre-baked Koi Sprite Frames (2 colors x 12 wag phases) — 1 drawImage per koi instead of ~30 vector ops + 3 gradients
    const buildKoiSprites = () => {
      const renderColorSet = (warm) => {
        const bodyPrimary = warm ? '#ff7a3c' : '#58e3d6';
        const bodyDeep = warm ? '#d94520' : '#1b9e96';
        const bodyCream = warm ? '#fff4d6' : '#eafffc';
        const glowColor = warm ? 'rgba(255, 148, 72, 0.72)' : 'rgba(96, 240, 224, 0.72)';
        const frames = [];
        const s = SPRITE_BASE_S;

        for (let f = 0; f < KOI_SPRITE_FRAMES; f += 1) {
          const phase = (f / KOI_SPRITE_FRAMES) * Math.PI * 2;
          const wag = Math.sin(phase);
          const wag2 = Math.sin(phase - 1.0);
          const c = document.createElement('canvas');
          c.width = SPRITE_W;
          c.height = SPRITE_H;
          const ctx = c.getContext('2d');
          ctx.translate(SPRITE_CX, SPRITE_CY);

          const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.85);
          aura.addColorStop(0, glowColor);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.85, 0, Math.PI * 2);
          ctx.fill();

          const tailBaseX = -s * 1.05;
          const tailBaseY = wag * s * 0.16;
          const tipShift = wag2 * s * 0.54;
          const tg = ctx.createLinearGradient(tailBaseX, tailBaseY, -s * 2.5, tipShift);
          tg.addColorStop(0, bodyCream);
          tg.addColorStop(0.55, warm ? '#ffad66' : '#8ef5eb');
          tg.addColorStop(1, warm ? 'rgba(255,120,60,0.08)' : 'rgba(90,235,220,0.08)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(tailBaseX, tailBaseY);
          ctx.quadraticCurveTo(-s * 1.72, tailBaseY - s * 0.55 + tipShift * 0.35, -s * 2.5, -s * 0.6 + tipShift);
          ctx.quadraticCurveTo(-s * 2.0, tipShift * 0.72, -s * 1.8, tipShift * 0.6);
          ctx.quadraticCurveTo(-s * 2.0, tipShift * 0.72, -s * 2.5, s * 0.6 + tipShift);
          ctx.quadraticCurveTo(-s * 1.72, tailBaseY + s * 0.55 + tipShift * 0.35, tailBaseX, tailBaseY);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = warm ? 'rgba(255, 224, 172, 0.78)' : 'rgba(210, 255, 248, 0.78)';
          const finFlutter = wag * 0.18;
          ctx.save();
          ctx.translate(s * 0.32, -s * 0.24);
          ctx.rotate(-0.48 + finFlutter);
          ctx.beginPath();
          ctx.ellipse(-s * 0.28, -s * 0.36, s * 0.56, s * 0.22, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.translate(s * 0.32, s * 0.24);
          ctx.rotate(0.48 - finFlutter);
          ctx.beginPath();
          ctx.ellipse(-s * 0.28, s * 0.36, s * 0.56, s * 0.22, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.beginPath();
          ctx.moveTo(s * 1.15, 0);
          ctx.bezierCurveTo(s * 0.92, -s * 0.44, s * 0.18, -s * 0.46, -s * 0.35, -s * 0.26 + wag * s * 0.08);
          ctx.quadraticCurveTo(-s * 0.78, -s * 0.14 + wag * s * 0.14, tailBaseX, tailBaseY - s * 0.07);
          ctx.lineTo(tailBaseX, tailBaseY + s * 0.07);
          ctx.quadraticCurveTo(-s * 0.78, s * 0.14 + wag * s * 0.14, -s * 0.35, s * 0.26 + wag * s * 0.08);
          ctx.bezierCurveTo(s * 0.18, s * 0.46, s * 0.92, s * 0.44, s * 1.15, 0);
          ctx.closePath();

          const bg = ctx.createLinearGradient(s * 1.1, -s * 0.2, -s * 1.0, s * 0.2);
          bg.addColorStop(0, bodyCream);
          bg.addColorStop(0.32, bodyPrimary);
          bg.addColorStop(0.8, bodyDeep);
          bg.addColorStop(1, bodyCream);
          ctx.fillStyle = bg;
          ctx.fill();

          ctx.fillStyle = warm ? '#ff5722' : '#0f8c8c';
          ctx.beginPath();
          ctx.ellipse(s * 0.38, -s * 0.06, s * 0.32, s * 0.19, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = warm ? '#fff5dc' : '#f0fffe';
          ctx.beginPath();
          ctx.ellipse(-s * 0.12, s * 0.06, s * 0.28, s * 0.16, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = warm ? '#ffd166' : '#7ef5e8';
          ctx.beginPath();
          ctx.ellipse(s * 0.76, 0, s * 0.18, s * 0.13, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
          ctx.lineWidth = Math.max(1, s * 0.08);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s * 0.65, 0);
          ctx.quadraticCurveTo(0, wag * s * 0.06, -s * 0.85, tailBaseY);
          ctx.stroke();

          ctx.fillStyle = '#0d1d24';
          ctx.beginPath();
          ctx.arc(s * 0.78, -s * 0.2, Math.max(1.1, s * 0.075), 0, Math.PI * 2);
          ctx.arc(s * 0.78, s * 0.2, Math.max(1.1, s * 0.075), 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = bodyCream;
          ctx.lineWidth = Math.max(0.8, s * 0.045);
          ctx.beginPath();
          ctx.moveTo(s * 1.05, -s * 0.12);
          ctx.quadraticCurveTo(s * 1.32, -s * 0.28, s * 1.48, -s * 0.42);
          ctx.moveTo(s * 1.05, s * 0.12);
          ctx.quadraticCurveTo(s * 1.32, s * 0.28, s * 1.48, s * 0.42);
          ctx.stroke();

          frames.push(c);
        }
        return frames;
      };
      return { warm: renderColorSet(true), cool: renderColorSet(false) };
    };
    const koiSprites = buildKoiSprites();

    // Ultra-fast silky volumetric light sheets (6 sprite blits/frame, < 0.5ms total, 100% GPU-friendly!)
    const drawLeakSheets = (ctx, intensity, time) => {
      if (intensity <= 0.01) return;
      frontHasContent = true;
      const t = propsRef.current.palette;
      const sprite = getBeamSprite(t.rgb);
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

    const strokeTrailSegment = (ctx, trail, endIdx) => {
      const limit = Math.min(endIdx, trail.length - 1);
      if (limit < 1) return;
      ctx.beginPath();
      ctx.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i < limit; i += 1) {
        const p1 = trail[i];
        const p2 = trail[i + 1];
        ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
      }
      ctx.lineTo(trail[limit].x, trail[limit].y);
      ctx.stroke();
    };

    const drawKoi = (ctx, k) => {
      if (!k.active || k.alpha <= 0.02 || k.trail.length < 2) return;

      const warm = k.isWarm;
      const bodyCream = warm ? '#fff4d6' : '#eafffc';
      const glowColor = warm ? 'rgba(255, 148, 72, 0.72)' : 'rgba(96, 240, 224, 0.72)';
      const scaleMul = k.scale * k.size;

      // 3-pass batched translucent ribbon wake (instead of up to 21 strokes per koi)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const len = k.trail.length;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = Math.max(1.0, 5.5 * scaleMul);
      ctx.globalAlpha = k.alpha * 0.16;
      strokeTrailSegment(ctx, k.trail, len - 1);

      const midEnd = Math.max(2, Math.floor(len * 0.65));
      ctx.lineWidth = Math.max(1.2, 8.2 * scaleMul);
      ctx.globalAlpha = k.alpha * 0.2;
      strokeTrailSegment(ctx, k.trail, midEnd);

      const frontEnd = Math.max(2, Math.floor(len * 0.35));
      ctx.strokeStyle = bodyCream;
      ctx.lineWidth = Math.max(1.2, 9.5 * scaleMul);
      ctx.globalAlpha = k.alpha * 0.26;
      strokeTrailSegment(ctx, k.trail, frontEnd);
      ctx.restore();

      const normPhase = ((k.swimPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const frameIdx = Math.floor((normPhase / (Math.PI * 2)) * KOI_SPRITE_FRAMES) % KOI_SPRITE_FRAMES;
      const sprite = (warm ? koiSprites.warm : koiSprites.cool)[frameIdx];

      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.heading);
      ctx.globalAlpha = k.alpha;
      ctx.drawImage(
        sprite,
        -SPRITE_CX * scaleMul,
        -SPRITE_CY * scaleMul,
        SPRITE_W * scaleMul,
        SPRITE_H * scaleMul
      );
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

    updateMetrics();
    warmBeamSpriteRef.current();
    if (!sim.seeded) {
      sim.seeded = true;
      resetToIdle();
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateMetrics) : null;
    if (ro) {
      ro.observe(stageEl);
      ro.observe(chestEl);
    }
    window.addEventListener('resize', updateMetrics);
    window.addEventListener('scroll', updateMetrics, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      sim.elapsed += dt;
      sim.phaseTime += dt;

      // Sync external isDrawing transitions cleanly
      const extDrawing = propsRef.current.isDrawing;
      if (extDrawing && !sim.prevIsDrawing && (sim.phase === 'idle' || sim.phase === 'charging')) {
        startConverging();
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

      let omega = 0.92;
      const t = propsRef.current.palette;

      if (sim.phase === 'idle') {
        sim.charge = Math.max(0, sim.charge - dt * 1.4);
        omega = 0.92;
        if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = (0.4 + sim.charge * 0.45).toFixed(3);
        if (lockFlareNeutralRef.current) {
          lockFlareNeutralRef.current.style.opacity = (0.06 + sim.charge * 0.35).toFixed(3);
          lockFlareNeutralRef.current.style.transform = `scale(${(0.45 + sim.charge * 0.45).toFixed(3)})`;
        }
      } else if (sim.phase === 'charging') {
        sim.charge = Math.min(1, sim.charge + dt / 2.6);
        omega = 0.9 + Math.pow(sim.charge, 1.35) * 2.8;
        const targetCount = Math.min(MAX_KOI, 2 + Math.floor(sim.charge * 10 + 0.0001));

        if (targetCount > sim.lastSpawnedCount) {
          for (let i = sim.lastSpawnedCount; i < targetCount; i += 1) {
            const k = createKoi(i, false);
            k.active = true;
            const pt = computeOrbitPoint(k);
            k.x = pt.x;
            k.y = pt.y;
            k.z = pt.z;
            sim.koiList[i] = k;
            emitSparks(pt.x, pt.y, 5, k.isWarm ? '#ffbb77' : '#8cf5e8', 18, 65, 0.52, false, 15);
          }
          sim.lastSpawnedCount = targetCount;
        }

        // Direct GPU-composited neutral warm-gold glow updates (zero rarity spoiler)
        if (chestBobRef.current) {
          chestBobRef.current.style.transform = `translateY(${(sim.charge * 4).toFixed(2)}px) scale(${(1 + sim.charge * 0.045).toFixed(3)})`;
        }
        if (auraNeutralRef.current) {
          auraNeutralRef.current.style.opacity = (0.42 + sim.charge * 0.46).toFixed(3);
        }
        if (lockFlareNeutralRef.current) {
          lockFlareNeutralRef.current.style.opacity = (0.08 + sim.charge * 0.42).toFixed(3);
          lockFlareNeutralRef.current.style.transform = `scale(${(0.48 + sim.charge * 0.5).toFixed(3)})`;
        }

        if (Math.random() < dt * (7 + sim.charge * 22)) {
          const ang = Math.random() * Math.PI * 2;
          const dist = m.cw * (0.62 + Math.random() * 0.36);
          const px = m.lx + Math.cos(ang) * dist;
          const py = m.ly + Math.sin(ang) * dist * 0.6;
          sim.sparks.push({
            x: px,
            y: py,
            vx: (m.lx - px) * 1.6,
            vy: (m.ly - py) * 1.6,
            r: 1.5 + Math.random() * 1.8,
            color: sim.charge > 0.7 ? '#ffffff' : '#ffe69a',
            life: 0,
            maxLife: 0.45,
            front: true,
            star: false,
          });
        }
      } else if (sim.phase === 'converging') {
        const p = Math.min(1, sim.phaseTime / CONVERGE_DURATION);
        const ease = p * p * (3 - 2 * p);
        if (lockFlareNeutralRef.current) {
          lockFlareNeutralRef.current.style.opacity = (0.48 + ease * 0.24).toFixed(3);
          lockFlareNeutralRef.current.style.transform = `scale(${(0.92 + ease * 0.16).toFixed(3)})`;
        }
        sim.koiList.forEach((k) => {
          if (!k.active || k.absorbed) return;
          const prevP = Math.max(0, (sim.phaseTime - dt) / CONVERGE_DURATION);
          for (let s = 1; s <= 3; s += 1) {
            const sp = prevP + (p - prevP) * (s / 3);
            const se = sp * sp * (3 - 2 * sp);
            const sDist = k.startDist * Math.pow(1 - se, 1.35);
            const sAng = k.startAngle + se * Math.PI * 2.1 * (k.isWarm ? 1 : -1);
            const sx = m.lx + Math.cos(sAng) * sDist;
            const sy = m.ly + Math.sin(sAng) * sDist * 0.72;
            if (s === 3) {
              const dx = sx - k.x;
              const dy = sy - k.y;
              if (Math.hypot(dx, dy) > 0.5) k.heading = Math.atan2(dy, dx);
              k.x = sx;
              k.y = sy;
            }
            pushTrailPoint(k.trail, sx, sy, 14);
          }
          k.z = 1;
          k.scale = Math.max(0.28, 1 - ease * 0.55);
          k.alpha = Math.min(1, 1 - ease * 0.42);
          k.swimPhase += dt * 18;
          if (p >= 0.94 && !k.absorbed) {
            k.absorbed = true;
            emitSparks(m.lx, m.ly, 7, k.isWarm ? '#ffd280' : '#9cf8ef', 50, 200, 0.45, true, 0);
          }
        });
        if (p >= 1) {
          enterShaking();
        }
      } else if (sim.phase === 'shaking') {
        const sp = Math.min(1, sim.phaseTime / SHAKE_DURATION);
        const leak = Math.min(1, 0.08 + Math.pow(sp, 1.15) * 0.95);

        // Escalating tremor -> rattle -> hops -> brief anticipation compression
        if (chestBobRef.current) {
          if (sp < 0.94) {
            const amp = Math.pow(sp / 0.94, 1.55);
            const freq = 26 + amp * 34;
            const jx = Math.sin(sim.elapsed * freq * 1.13) * (1.4 + amp * 7.8);
            const jy =
              Math.cos(sim.elapsed * freq * 1.41) * (0.9 + amp * 4.2) -
              Math.abs(Math.sin(sim.elapsed * (6 + amp * 14))) * (amp * 6.0);
            const rot = Math.sin(sim.elapsed * freq * 0.92) * (0.45 + amp * 2.9);
            const sx = 1 + Math.sin(sim.elapsed * freq * 1.6) * (amp * 0.03);
            const sy = 1 - Math.sin(sim.elapsed * freq * 1.6) * (amp * 0.026);
            chestBobRef.current.style.transform = `translate3d(${jx.toFixed(2)}px, ${jy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          } else {
            const cp = (sp - 0.94) / 0.06;
            const sx = 1 + cp * 0.065;
            const sy = 1 - cp * 0.08;
            chestBobRef.current.style.transform = `translate3d(0px, ${(cp * 8).toFixed(2)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          }
        }

        // Cross-fade neutral glow -> true rarity color as light leaks out
        if (auraNeutralRef.current) auraNeutralRef.current.style.opacity = Math.max(0, 0.5 * (1 - sp * 1.8)).toFixed(3);
        if (auraTierRef.current) auraTierRef.current.style.opacity = (leak * 0.92).toFixed(3);
        if (seamSvgRef.current) seamSvgRef.current.style.opacity = leak.toFixed(3);
        if (lockFlareNeutralRef.current) lockFlareNeutralRef.current.style.opacity = Math.max(0, 0.45 * (1 - sp * 2.2)).toFixed(3);
        if (lockFlareTierRef.current) {
          lockFlareTierRef.current.style.opacity = (leak * 0.78).toFixed(3);
          const pulse = 1.15 + Math.sin(sim.elapsed * 32) * 0.12 + sp * 0.16;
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

        // Zero-blur broad volumetric light sheets!
        drawLeakSheets(frontCtx, sp, sim.elapsed);

        if (Math.random() < dt * (18 + sp * 62)) {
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
            color: sp > 0.08 ? (Math.random() < 0.4 ? '#ffffff' : t.light) : '#fff3d6',
            life: 0,
            maxLife: 0.42 + Math.random() * 0.32,
            front: true,
            star: Math.random() < 0.38,
          });
        }

        if (sim.phaseTime >= SHAKE_DURATION) {
          enterOpened();
        }
      } else if (sim.phase === 'opened') {
        if (sim.phaseTime < 0.38) {
          drawLeakSheets(frontCtx, 1 - sim.phaseTime / 0.38, sim.elapsed);
        }
        if (Math.random() < dt * 24) {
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
        if (!sim.revealNotified && sim.phaseTime >= OPENED_HOLD_DURATION) {
          sim.revealNotified = true;
          propsRef.current.onRevealReady?.();
        }
      }

      // Orbit update for idle & charging
      if (sim.phase === 'idle' || sim.phase === 'charging') {
        const swimSpeed = 6.2 + sim.charge * 13.5;
        sim.koiList.forEach((k) => {
          if (!k.active) return;
          k.radiusMult += (1.0 - k.radiusMult) * Math.min(1, dt * 2.2);
          k.spawnAlpha = Math.min(1, k.spawnAlpha + dt * 2.6);
          k.theta += omega * (k.speedMult || 1.0) * dt;
          const pt = computeOrbitPoint(k);
          k.x = pt.x;
          k.y = pt.y;
          k.z = pt.z;
          const look = computeOrbitPoint(k, k.theta + 0.05);
          k.heading = Math.atan2(look.y - k.y, look.x - k.x);
          const depth01 = (k.z + 1) * 0.5;
          k.scale = 0.66 + 0.46 * depth01;
          k.alpha = k.spawnAlpha * (0.72 + 0.28 * depth01);
          k.swimPhase += dt * swimSpeed;
          const maxTrail = sim.phase === 'charging' ? 12 : 10;
          pushTrailPoint(k.trail, k.x, k.y, maxTrail);
        });

        backKoi.length = 0;
        frontKoi.length = 0;
        for (let i = 0; i < sim.koiList.length; i += 1) {
          const k = sim.koiList[i];
          if (!k.active || k.absorbed) continue;
          if (k.z < 0) backKoi.push(k);
          else frontKoi.push(k);
        }
        if (backKoi.length > 0) {
          backHasContent = true;
          backKoi.sort((a, b) => a.z - b.z);
          for (let i = 0; i < backKoi.length; i += 1) drawKoi(backCtx, backKoi[i]);
        }
        if (frontKoi.length > 0) {
          frontHasContent = true;
          frontKoi.sort((a, b) => a.z - b.z);
          for (let i = 0; i < frontKoi.length; i += 1) drawKoi(frontCtx, frontKoi[i]);
        }
      } else if (sim.phase === 'converging') {
        for (let i = 0; i < sim.koiList.length; i += 1) {
          const k = sim.koiList[i];
          if (!k.active || k.absorbed) continue;
          frontHasContent = true;
          drawKoi(frontCtx, k);
        }
      }

      // Shockwaves
      if (sim.shockwaves.length > 0) frontHasContent = true;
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
        frontCtx.save();
        frontCtx.strokeStyle = sw.color;
        frontCtx.globalAlpha = (1 - f) * 0.72;
        frontCtx.lineWidth = Math.max(1.2, 5.5 * (1 - f));
        frontCtx.beginPath();
        frontCtx.ellipse(sw.x, sw.y, r, r * 0.56, 0, 0, Math.PI * 2);
        frontCtx.stroke();
        frontCtx.restore();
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
      if (!propsRef.current.canInteract || sim.phase !== 'idle') return;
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
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateMetrics);
      window.removeEventListener('scroll', updateMetrics);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handlePointerDown = (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    if (!canInteract || simRef.current.phase !== 'idle') return;
    ev.preventDefault();
    simRef.current.holdingPointerId = ev.pointerId ?? 'mouse';
    simRef.current.holdingSource = 'pointer';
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
  const isShaking = uiPhase === 'shaking';
  const phaseHint =
    uiPhase === 'charging'
      ? 'Thả để mở'
      : uiPhase === 'converging' || uiPhase === 'shaking'
        ? 'Hợp Bích'
        : null;

  return (
    <div
      ref={stageRef}
      className="relative flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center overflow-visible px-3 py-1 text-center select-none sm:px-5"
    >
      <style>{`
        @keyframes tyhbChestFloat {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -6px, 0); }
        }
        @keyframes tyhbChestGather {
          0% { transform: translate3d(0, 4px, 0) scale(1.04); }
          70% { transform: translate3d(0, 6px, 0) scale(0.97); }
          100% { transform: translate3d(0, 8px, 0) scale(0.95); }
        }
        @keyframes tyhbChestOpenRecoil {
          0% { transform: translate3d(0, 10px, 0) scale(1.06, 0.94); }
          45% { transform: translate3d(0, -6px, 0) scale(0.99, 1.03); }
          100% { transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes tyhbWaterRipple {
          0% { transform: scale(0.56); opacity: 0; }
          22% { opacity: 0.7; }
          100% { transform: scale(1.26); opacity: 0; }
        }
        .tyhb-chest-wrap[data-state="idle"] .tyhb-chest-bob {
          animation: tyhbChestFloat 3.6s ease-in-out infinite;
        }
        .tyhb-chest-wrap[data-state="converging"] .tyhb-chest-bob {
          animation: tyhbChestGather 0.72s cubic-bezier(0.3, 0, 0.6, 1) forwards;
        }
        .tyhb-chest-wrap[data-state="opened"] .tyhb-chest-bob {
          animation: tyhbChestOpenRecoil 0.56s cubic-bezier(0.2, 1.15, 0.32, 1) forwards;
        }
        .tyhb-ripple-ring {
          animation: tyhbWaterRipple 3.6s ease-out infinite;
        }
        .tyhb-chest-wrap[data-state="charging"] .tyhb-ripple-ring {
          animation-duration: 1.6s;
        }
        .tyhb-chest-wrap[data-state="shaking"] .tyhb-ripple-ring {
          animation-duration: 1.2s;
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
          role={canInteract ? 'button' : undefined}
          tabIndex={canInteract ? 0 : -1}
          aria-label={canInteract ? 'Nhấn giữ rương để tụ lực và thả để mở' : 'Rương báu Thịnh Yến'}
          className={`tyhb-chest-wrap relative -mt-2 aspect-square w-[min(66vw,34vh,300px)] sm:-mt-3 sm:w-[min(44vw,42vh,350px)] xl:w-[min(34vw,46vh,390px)] ${
            canInteract ? 'cursor-pointer' : 'cursor-default'
          }`}
          {...(canInteract ? holdProps : {})}
        >
          {/* Neutral warm-gold aura (visible in idle / charging / converging — zero spoiler) */}
          <div
            ref={auraNeutralRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-[63%] left-1/2 h-[110%] w-[122%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              opacity: 0.42,
              background:
                'radial-gradient(circle, rgba(255, 232, 175, 0.24) 0%, rgba(233, 194, 122, 0.11) 36%, rgba(233, 194, 122, 0.03) 58%, transparent 74%)',
              willChange: 'opacity',
            }}
          />

          {/* True rarity aura (hidden until shaking / opened) */}
          <div
            ref={auraTierRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-[58%] left-1/2 h-[126%] w-[138%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              opacity: 0,
              background: `radial-gradient(circle, rgba(${palette.rgb}, 0.44) 0%, rgba(${palette.rgb}, 0.18) 40%, rgba(${palette.rgb}, 0.04) 62%, transparent 78%)`,
              willChange: 'opacity',
            }}
          />

          {/* Water ripples beneath chest feet */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[2%] left-1/2 h-[24%] w-[94%] -translate-x-1/2"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                ref={(el) => {
                  rippleRefs.current[idx] = el;
                }}
                className="tyhb-ripple-ring absolute inset-0 rounded-[50%] border opacity-0"
                style={{
                  animationDelay: `${idx * 1.2}s`,
                  borderColor:
                    isShaking || isOpened
                      ? `rgba(${palette.rgb}, 0.62)`
                      : 'rgba(244, 214, 138, 0.42)',
                }}
              />
            ))}
          </div>

          {/* Contact shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[4.5%] left-1/2 h-[9%] w-[70%] -translate-x-1/2 rounded-[50%]"
            style={{
              background:
                'radial-gradient(ellipse, rgba(2, 10, 12, 0.92) 0%, rgba(2, 10, 12, 0.42) 56%, transparent 80%)',
            }}
          />

          <div
            ref={chestBobRef}
            className="tyhb-chest-bob relative h-full w-full origin-[50%_82%]"
            style={{ willChange: 'transform' }}
          >
            {/* Open 3D chest back layer */}
            <img
              src="/landing/img/gacha/chest-tft-open.png"
              alt=""
              draggable={false}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[2] block h-full w-full object-contain transition-transform duration-500 ease-out"
              style={{
                opacity: isOpened ? 1 : 0,
                transform: isOpened ? 'scale(1)' : 'scale(0.96)',
                transformOrigin: '50% 82%',
              }}
            />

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

            {/* Open 3D chest clipped front wall */}
            <img
              src="/landing/img/gacha/chest-tft-open.png"
              alt=""
              draggable={false}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[6] block h-full w-full object-contain transition-transform duration-500 ease-out"
              style={{
                opacity: isOpened ? 1 : 0,
                transform: isOpened ? 'scale(1)' : 'scale(0.96)',
                transformOrigin: '50% 82%',
                clipPath:
                  'polygon(0% 60%, 24% 60%, 30% 68%, 38% 68%, 41% 65%, 50% 69%, 59% 65%, 62% 68%, 70% 68%, 76% 60%, 100% 60%, 100% 100%, 0% 100%)',
              }}
            />

            {/* Closed 3D chest (zero filter repaint during shake) */}
            <img
              src="/landing/img/gacha/chest-tft-closed.png"
              alt="Rương báu Thịnh Yến"
              draggable={false}
              className="pointer-events-none absolute inset-0 z-[7] block h-full w-full object-contain"
              style={{
                opacity: isOpened ? 0 : 1,
              }}
            />

            {/* Glowing seam & upper-hole contours (hidden until shaking reveals true tier) */}
            <svg
              ref={seamSvgRef}
              viewBox="0 0 100 100"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[8] h-full w-full overflow-visible mix-blend-screen"
              style={{
                opacity: 0,
                willChange: 'opacity',
              }}
            >
              <path d="M 44 66 L 46.8 57.5 L 53.2 57.5 L 56 66 L 50 69 Z" fill={palette.light} opacity="0.72" />
              <path d="M 14.2 54.5 L 18.6 43.2 L 22.2 44.5 L 18.2 55.2 Z" fill={palette.light} opacity="0.72" />
              <path d="M 85.8 54.5 L 81.4 43.2 L 77.8 44.5 L 81.8 55.2 Z" fill={palette.light} opacity="0.72" />
              <g fill="none" stroke={palette.main} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.34">
                <path d="M 15.5 61.5 L 22 62.5 L 37.5 63 L 41.5 69.5 L 50 67.2 L 58.5 69.5 L 62.5 63 L 78 62.5 L 84.5 61.5" />
                <path d="M 44 66 L 46.8 57.5 L 53.2 57.5 L 56 66 L 50 69 Z" />
                <path d="M 14.6 54.2 L 18.6 43.5 L 21.8 44.8" />
                <path d="M 85.4 54.2 L 81.4 43.5 L 78.2 44.8" />
                <path d="M 38.5 46 L 44.2 43.8 L 55.8 43.8 L 61.5 46" />
              </g>
              <g fill="none" stroke={palette.main} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" opacity="0.88">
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

            {/* Keyhole anchor (no lotus emblem — neutral gold flare until shaking) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[63.2%] left-1/2 z-[9] grid aspect-square w-[15%] -translate-x-1/2 -translate-y-1/2 place-items-center"
            >
              <div
                ref={lockFlareNeutralRef}
                className="absolute -inset-[95%] rounded-full mix-blend-screen"
                style={{
                  opacity: 0.08,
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
                  opacity: 0,
                  transform: 'scale(0.85)',
                  willChange: 'opacity, transform',
                  background: `radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(${palette.rgb}, 0.65) 26%, rgba(${palette.rgb}, 0.22) 52%, transparent 74%)`,
                }}
              />
              <div
                ref={lockCrossHRef}
                className="pointer-events-none absolute top-1/2 left-1/2 h-[3.5px] w-[240%]"
                style={{
                  opacity: 0,
                  transform: 'translate(-50%, -50%) scaleX(0)',
                  background: `linear-gradient(90deg, transparent, ${palette.light}, #ffffff, ${palette.light}, transparent)`,
                  willChange: 'opacity, transform',
                }}
              />
              <div
                ref={lockCrossVRef}
                className="pointer-events-none absolute top-1/2 left-1/2 h-[210%] w-[3.5px]"
                style={{
                  opacity: 0,
                  transform: 'translate(-50%, -50%) scaleY(0)',
                  background: `linear-gradient(180deg, transparent, ${palette.light}, #ffffff, ${palette.light}, transparent)`,
                  willChange: 'opacity, transform',
                }}
              />
            </div>
          </div>
        </div>

        {/* Phase status caption */}
        <p
          className={`mt-1 h-4 text-[11px] font-bold tracking-[0.26em] uppercase [text-shadow:0_1px_8px_rgba(0,0,0,0.9)] transition-opacity duration-200 ${
            phaseHint ? 'text-[#ffe69a] opacity-100' : 'opacity-0'
          }`}
        >
          {phaseHint || ' '}
        </p>

        {/* Controls slot (receives unified holdProps so button & chest behave identically) */}
        <div className="mt-1 sm:mt-1.5">
          {renderControls ? renderControls({ uiPhase, isHolding, holdProps }) : null}
        </div>
      </div>

      {/* Front koi + zero-blur volumetric light sheets + shockwaves */}
      <canvas
        ref={frontCanvasRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 h-full w-full ${
          isShaking || isOpened ? 'z-[35]' : 'z-[25]'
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
