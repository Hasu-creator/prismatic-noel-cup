import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  Crown,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Lock,
  LogOut,
  Minus,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import '../components/leaderboard/leaderboard.css';
import { TftMarkSvg } from '../components/landing/LandingDefs';
import { teams as defaultTeams } from '../data/mockData';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  downloadBackupJson,
  getSyncClientId,
  parseBackupJsonFile,
  saveTournamentData,
  signInAdmin,
  signOutAdmin,
  subscribeAdminSession,
  subscribeSyncStatus,
  subscribeTournamentData,
} from '../services/tournamentService';
import {
  CHECKMATE_THRESHOLD,
  MAX_CHECKMATE_THRESHOLD,
  MIN_CHECKMATE_THRESHOLD,
  STAGE2_POINTS,
  WARMUP_MATCH_COUNT,
  WARMUP_POINTS,
  calculateStandings,
  estimateMinGamesForCheckmate,
  normalizeCheckmateThreshold,
  validateMatchPlacements,
} from '../utils/scoring';
import {
  DEFAULT_AVATAR_IMAGE,
  composeTeamAvatar,
  compressAvatarFile,
  getCachedDualTeamAvatar,
  getDualAvatarKey,
  normalizeAvatarValue,
} from '../utils/avatarUpload';
import { buildGachaPlayersFromTeams } from '../utils/gachaGiveaway';

const CRITICAL_LB_IMAGES = [
  ...new Set([
    '/landing/img/leaderboard/arena-stage-bg.jpeg',
    '/landing/img/leaderboard/yunara-birds-cutout.png',
    '/landing/img/leaderboard/1st.png',
    '/landing/img/leaderboard/2nd.png',
    '/landing/img/leaderboard/3rd.png',
    '/landing/img/leaderboard/4th.png',
    DEFAULT_AVATAR_IMAGE,
  ]),
];

const PRELOADER_RING_R = 56;
const PRELOADER_RING_C = 2 * Math.PI * PRELOADER_RING_R;

function isReducedMotionPreferred() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

function getTeamVisual(teamOrEntry, dualAvatarMap = null) {
  const manualAvatar = normalizeAvatarValue(teamOrEntry?.avatar);
  const p1Avatar = normalizeAvatarValue(teamOrEntry?.player1Avatar);
  const p2Avatar = normalizeAvatarValue(teamOrEntry?.player2Avatar);
  const dualKey = manualAvatar ? null : getDualAvatarKey(p1Avatar, p2Avatar);
  const autoAvatar = manualAvatar
    ? null
    : (dualKey && dualAvatarMap?.[dualKey]) ||
      getCachedDualTeamAvatar(p1Avatar, p2Avatar) ||
      p1Avatar ||
      p2Avatar;
  const resolvedAvatar = manualAvatar || autoAvatar || DEFAULT_AVATAR_IMAGE;
  const isDefault = resolvedAvatar === DEFAULT_AVATAR_IMAGE;
  return {
    id: isDefault ? 'default:river-sprite' : `custom:${resolvedAvatar.slice(-24)}`,
    name: teamOrEntry?.teamName || 'Thủy Thần',
    image: resolvedAvatar,
    isCustom: !isDefault,
    source: manualAvatar ? 'manual' : autoAvatar ? 'auto' : 'default',
  };
}

function playSoundCue(type, audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const playTone = (freq, startOffset, duration, gainPeak = 0.06, wave = 'triangle') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration + 0.02);
    };

    if (type === 'save') {
      playTone(587.33, 0, 0.14, 0.045);
      playTone(880, 0.08, 0.18, 0.05);
      return;
    }

    if (type === 'checkmate') {
      playTone(440, 0, 0.18, 0.06, 'sawtooth');
      playTone(587.33, 0.1, 0.22, 0.06, 'triangle');
      playTone(880, 0.22, 0.38, 0.07, 'triangle');
      return;
    }

    if (type === 'champion') {
      playTone(523.25, 0, 0.2, 0.06);
      playTone(659.25, 0.12, 0.2, 0.06);
      playTone(783.99, 0.24, 0.24, 0.065);
      playTone(1046.5, 0.38, 0.65, 0.08);
      return;
    }

    if (type === 'soft') {
      playTone(523.25, 0, 0.12, 0.032, 'triangle');
      playTone(659.25, 0.07, 0.16, 0.035, 'triangle');
      return;
    }

    if (type === 'delete') {
      playTone(523.25, 0, 0.12, 0.038, 'triangle');
      playTone(392.0, 0.08, 0.18, 0.04, 'triangle');
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn autoplay Web Audio
  }
}

function getPlacementBadgeClass(rank, isChampionShot = false) {
  if (isChampionShot) {
    return 'border-[#ffe296]/85 bg-gradient-to-b from-[#ff6347]/90 to-[#b52414]/90 text-[#fffdf4] shadow-[0_0_12px_rgba(224,77,52,0.45)]';
  }
  if (rank === 1) {
    return 'border-[#f7d06b]/70 bg-gradient-to-b from-[#ffe080]/25 to-[#d49222]/20 text-[#fffef2] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]';
  }
  if (rank === 2) {
    return 'border-[#5ef2d6]/55 bg-gradient-to-b from-[#40ecd0]/20 to-[#127a6e]/35 text-[#ebfffc] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]';
  }
  if (rank === 3) {
    return 'border-[#be7240]/55 bg-[#be7240]/18 text-[#e4ac84]';
  }
  return 'border-white/15 bg-white/5 text-[#d6ebe6]/75';
}

function RoundChip({
  label,
  points,
  rank,
  isWin,
  title,
  isFresh = false,
  freshDelay = 0,
  freshSeq = 0,
  settled = true,
}) {
  const prevStateRef = useRef({ points, rank, isWin });
  const [popped, setPopped] = useState(false);
  const [valAnimSeq, setValAnimSeq] = useState(0);
  const [exitingCell, setExitingCell] = useState(null);

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = { points, rank, isWin };

    const hadValue = prev.points !== null && prev.points !== undefined;
    const hasValue = points !== null && points !== undefined;

    if (hadValue && !hasValue) {
      if (!settled || isReducedMotionPreferred()) {
        setExitingCell(null);
        return undefined;
      }
      setPopped(false);
      setExitingCell({
        points: prev.points,
        rank: prev.rank,
        isWin: prev.isWin,
      });
      const exitTimer = window.setTimeout(() => setExitingCell(null), 380);
      return () => window.clearTimeout(exitTimer);
    }

    if (hasValue) {
      setExitingCell(null);
      if (isReducedMotionPreferred()) {
        return undefined;
      }
      if (!hadValue || prev.points !== points || prev.rank !== rank || prev.isWin !== isWin) {
        setValAnimSeq((s) => s + 1);
        setPopped(true);
        const timer = window.setTimeout(() => setPopped(false), 650);
        return () => window.clearTimeout(timer);
      }
    }

    return undefined;
  }, [points, rank, isWin, settled]);

  if (points === null || points === undefined) {
    const ghostEffectiveRank = exitingCell?.isWin ? (exitingCell.rank ?? 1) : exitingCell?.rank;
    const ghostStateClass = exitingCell
      ? exitingCell.isWin
        ? 'lb-cell--win'
        : `lb-cell--p${ghostEffectiveRank}`
      : '';
    return (
      <div
        className={`lb-cell lb-cell--empty${exitingCell ? ' is-clearing' : ''}`}
        data-round={label}
        title={title}
      >
        <span className={`lb-cell-dash${exitingCell ? ' is-dash-in' : ''}`}>—</span>
        {exitingCell && (
          <span
            key={`ghost-${exitingCell.points}-${exitingCell.rank ?? 0}`}
            className={`lb-cell-ghost ${ghostStateClass}`}
            aria-hidden="true"
          >
            +{exitingCell.points}
          </span>
        )}
      </div>
    );
  }

  const effectiveRank = isWin ? (rank ?? 1) : rank;
  const stateClass = isWin ? 'lb-cell--win' : `lb-cell--p${effectiveRank}`;
  const activeFreshSeq = isFresh ? freshSeq : 0;
  return (
    <div
      className={`lb-cell ${stateClass}${popped ? ' lb-cell--pop' : ''}${isFresh ? ' lb-cell--fresh' : ''}`}
      style={isFresh ? { '--fresh-d': `${freshDelay}ms` } : undefined}
      data-round={label}
      data-fresh-seq={activeFreshSeq || undefined}
      title={title}
    >
      {isFresh && activeFreshSeq > 0 && (
        <span
          key={`fresh-ring-${activeFreshSeq}`}
          className="lb-cell-fresh-ring"
          style={{ '--fresh-d': `${freshDelay}ms` }}
          aria-hidden="true"
        />
      )}
      <span
        key={valAnimSeq > 0 || activeFreshSeq > 0 ? `${points}-${valAnimSeq}-${activeFreshSeq}` : 'static'}
        className={`lb-cell-main${valAnimSeq > 0 || activeFreshSeq > 0 ? ' is-val-slide-in' : ''}`}
      >
        +{points}
      </span>
    </div>
  );
}

const RANK_ORDINALS = { 1: 'ST', 2: 'ND', 3: 'RD', 4: 'TH' };

const RANK_BADGE_IMAGES = {
  1: '/landing/img/leaderboard/1st.png',
  2: '/landing/img/leaderboard/2nd.png',
  3: '/landing/img/leaderboard/3rd.png',
  4: '/landing/img/leaderboard/4th.png',
};

function AnimatedScore({ value, prefix = '', suffix = '', active = true, instant = false }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const elRef = useRef(null);
  const currentRef = useRef(
    instant || isReducedMotionPreferred() ? target : active ? 0 : 0
  );

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!active) {
      currentRef.current = 0;
      if (el) el.textContent = `${prefix}0${suffix}`;
      return undefined;
    }
    if (instant || isReducedMotionPreferred()) {
      currentRef.current = target;
      if (el) el.textContent = `${prefix}${target}${suffix}`;
      return undefined;
    }
    const from = currentRef.current;
    if (el) el.textContent = `${prefix}${from}${suffix}`;
    if (from === target) {
      return undefined;
    }

    let rafId = 0;
    const duration = 640;
    const start = performance.now();

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (target - from) * eased);
      if (next !== currentRef.current) {
        currentRef.current = next;
        if (el) el.textContent = `${prefix}${next}${suffix}`;
      }
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        if (el) el.textContent = `${prefix}${target}${suffix}`;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, prefix, suffix, active, instant]);

  return <data ref={elRef} value={target} />;
}

function RankBadge({ rank, settled, unranked = false }) {
  const effectiveRank = unranked ? null : rank;
  const prevRankRef = useRef(effectiveRank);
  const [swapping, setSwapping] = useState(false);

  useEffect(() => {
    const prev = prevRankRef.current;
    prevRankRef.current = effectiveRank;
    if (!settled || unranked || prev === effectiveRank || isReducedMotionPreferred()) {
      return undefined;
    }
    setSwapping(true);
    const timer = window.setTimeout(() => setSwapping(false), 520);
    return () => window.clearTimeout(timer);
  }, [effectiveRank, settled, unranked]);

  if (unranked) {
    return (
      <div className="lb-rank lb-rank--unranked" aria-label="Chưa xếp hạng">
        <span className="lb-rank-dash" aria-hidden="true">—</span>
      </div>
    );
  }

  return (
    <div
      className={`lb-rank${swapping ? ' lb-rank-swap' : ''}`}
      aria-label={`Hạng ${rank}`}
    >
      {RANK_BADGE_IMAGES[rank] ? (
        <img
          src={RANK_BADGE_IMAGES[rank]}
          alt={`${rank}${RANK_ORDINALS[rank] || 'TH'}`}
          className="lb-rank-img"
          draggable={false}
        />
      ) : (
        <>
          <span className="lb-rank-num">{rank}</span>
          <sup className="lb-rank-ord">{RANK_ORDINALS[rank] || 'TH'}</sup>
        </>
      )}
    </div>
  );
}

function AnimatedSwapText({
  as: Tag = 'span',
  text,
  settled = true,
  tone = 'gold',
  className = '',
  title,
}) {
  const prevTextRef = useRef(text);
  const seqRef = useRef(0);
  const [swapping, setSwapping] = useState(null);

  useEffect(() => {
    const prev = prevTextRef.current;
    prevTextRef.current = text;
    if (!settled || prev === text || isReducedMotionPreferred()) {
      return undefined;
    }
    seqRef.current += 1;
    setSwapping({ prev, next: text, seq: seqRef.current });
    const timer = window.setTimeout(() => setSwapping(null), 560);
    return () => window.clearTimeout(timer);
  }, [text, settled]);

  if (!swapping) {
    return (
      <Tag className={className || undefined} title={title}>
        {text}
      </Tag>
    );
  }

  return (
    <Tag
      className={`${className ? `${className} ` : ''}lb-swap-host lb-swap-host--${tone}`}
      title={title}
    >
      <span key={`swap-${swapping.seq}`} className="lb-swap-stack">
        <span className="lb-swap-out" aria-hidden="true">
          {swapping.prev}
        </span>
        <span className="lb-swap-in">{swapping.next}</span>
      </span>
    </Tag>
  );
}

const SCORE_RING_R = 37;
const SCORE_RING_C = 2 * Math.PI * SCORE_RING_R;

function ScoreRingSvg({ pct, arcClassName }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = SCORE_RING_C * (1 - clamped / 100);
  return (
    <svg viewBox="0 0 88 88" aria-hidden="true">
      <circle className="lb-ring-track" cx="44" cy="44" r={SCORE_RING_R} />
      <circle
        className={arcClassName}
        cx="44"
        cy="44"
        r={SCORE_RING_R}
        strokeDasharray={SCORE_RING_C.toFixed(2)}
        strokeDashoffset={offset.toFixed(2)}
        strokeOpacity={clamped > 0 ? 1 : 0}
      />
    </svg>
  );
}

// Canvas phủ rộng hơn vòng điểm (inset -55% => scale 2.1) để lửa & tia sét thoát hẳn ra ngoài viền
const FLAME_CANVAS_SCALE = 2.1;

// Sinh đường gấp khúc kiểu tia sét (midpoint displacement)
function buildBoltPath(x1, y1, x2, y2, roughness, iterations) {
  let pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  let disp = Math.hypot(x2 - x1, y2 - y1) * roughness;
  for (let it = 0; it < iterations; it++) {
    const next = [pts[0]];
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const off = (Math.random() * 2 - 1) * disp;
      next.push(
        { x: (a.x + b.x) / 2 - (dy / len) * off, y: (a.y + b.y) / 2 + (dx / len) * off },
        b
      );
    }
    pts = next;
    disp *= 0.55;
  }
  return pts;
}

// Cắt một đoạn con [u0, u1] (0..1) dọc theo đường gấp khúc để tia sét chạy mượt từ đầu đến cuối
function slicePolyline(pts, u0, u1) {
  if (!pts || pts.length < 2) return [];
  const start = Math.max(0, Math.min(1, u0));
  const end = Math.max(0, Math.min(1, u1));
  if (end <= start) return [];

  const n = pts.length - 1;
  const f0 = start * n;
  const f1 = end * n;
  const i0 = Math.floor(f0);
  const i1 = Math.min(n - 1, Math.floor(f1));
  const t0 = f0 - i0;
  const t1 = f1 - i1;

  const lerpPt = (a, b, k) => ({
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
  });

  const out = [lerpPt(pts[i0], pts[i0 + 1], t0)];
  for (let i = i0 + 1; i <= i1; i++) {
    out.push(pts[i]);
  }
  out.push(lerpPt(pts[i1], pts[i1 + 1], t1));
  return out;
}

// Rung nhẹ các điểm bên trong đường sét quanh đường gốc để giữ chuyển động điện sống
function jitterBoltPts(basePts, amp) {
  if (!basePts || basePts.length < 3) return basePts;
  return basePts.map((pt, idx) => {
    if (idx === 0 || idx === basePts.length - 1) return pt;
    return {
      x: pt.x + (Math.random() * 2 - 1) * amp,
      y: pt.y + (Math.random() * 2 - 1) * amp,
    };
  });
}

function Top1FlameAura() {
  const wrapRef = useRef(null);
  const boltRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const boltCv = boltRef.current;
    if (!wrap || !boltCv) return undefined;
    const bctx = boltCv.getContext('2d');
    if (!bctx) return undefined;

    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

    let size = 0;
    let cx = 0;
    let cy = 0;
    let innerR = 0;
    let hasDrawnContent = false;
    const resize = () => {
      const w = wrap.clientWidth;
      if (!w) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      size = w;
      cx = w / 2;
      cy = w / 2;
      // Viền vàng strokeWidth=5.5 trên viewBox 88 -> sét chạy trong innerR
      innerR = (w / FLAME_CANVAS_SCALE) * ((SCORE_RING_R - 2.75) / 88);
      boltCv.width = Math.round(w * dpr);
      boltCv.height = Math.round(w * dpr);
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hasDrawnContent = false;
    };
    resize();

    const bolts = [];
    const FRAME_INTERVAL = 25;
    let t = 0;
    let last = performance.now();
    let lastDraw = 0;
    let raf = 0;
    let spawnTimer = 0;
    let disposed = false;

    const makeBranches = (main, count, w) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        const idx = Math.floor(main.length * (0.2 + Math.random() * 0.55));
        const p = main[idx];
        const q = main[Math.min(main.length - 1, idx + 4)];
        const ang =
          Math.atan2(q.y - p.y, q.x - p.x) +
          (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.55);
        const len = innerR * (0.2 + Math.random() * 0.14);
        const basePts = buildBoltPath(
          p.x,
          p.y,
          p.x + Math.cos(ang) * len,
          p.y + Math.sin(ang) * len,
          0.26,
          3
        );
        out.push({
          basePts,
          pts: basePts,
          w: w * 0.65,
          branch: true,
          attachU: idx / Math.max(1, main.length - 1),
        });
      }
      return out;
    };

    // Sét chạy xuyên ngang bên trong lòng ô điểm theo hướng ngẫu nhiên
    const makeCrossBolt = () => {
      const th = Math.random() * Math.PI * 2;
      const th2 = th + Math.PI * (0.55 + Math.random() * 0.9);
      const r1 = innerR * (0.82 + Math.random() * 0.12);
      const r2 = innerR * (0.82 + Math.random() * 0.12);
      const x1 = cx + Math.cos(th) * r1;
      const y1 = cy + Math.sin(th) * r1;
      const x2 = cx + Math.cos(th2) * r2;
      const y2 = cy + Math.sin(th2) * r2;
      const mainBase = buildBoltPath(x1, y1, x2, y2, 0.22, 5);
      const w = 1.05 + Math.random() * 0.2;
      return [
        { basePts: mainBase, pts: mainBase, w, branch: false },
        ...makeBranches(mainBase, 1 + Math.floor(Math.random() * 2), w),
      ];
    };

    // Sét chạy vòng cung bên trong lòng ô điểm
    const makeInnerArcBolt = () => {
      const a0 = Math.random() * Math.PI * 2;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const span = 1.2 + Math.random() * 1.0;
      const n = 5;
      const way = Array.from({ length: n + 1 }, (_, i) => {
        const a = a0 + dir * span * (i / n);
        const r = innerR * (0.56 + Math.random() * 0.28);
        return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
      });
      const mainBase = [way[0]];
      for (let i = 0; i < n; i++) {
        const seg = buildBoltPath(way[i].x, way[i].y, way[i + 1].x, way[i + 1].y, 0.24, 3);
        mainBase.push(...seg.slice(1));
      }
      const w = 1.0;
      return [
        { basePts: mainBase, pts: mainBase, w, branch: false },
        ...makeBranches(mainBase, 1 + Math.floor(Math.random() * 2), w),
      ];
    };

    const spawnBolt = (delay = 0) => {
      const paths = Math.random() < 0.65 ? makeCrossBolt() : makeInnerArcBolt();
      bolts.push({
        paths,
        born: t + delay,
        life: 0.36 + Math.random() * 0.18,
        nextJitterAt: t + delay + 0.04,
      });
    };

    const strokePath = (pts) => {
      if (!pts || pts.length < 2) return;
      bctx.beginPath();
      bctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) bctx.lineTo(pts[i].x, pts[i].y);
      bctx.stroke();
    };

    const drawElectricSegment = (pts, w, alpha) => {
      if (!pts || pts.length < 2 || alpha <= 0.01) return;
      bctx.strokeStyle = `rgba(60, 130, 255, ${0.18 * alpha})`;
      bctx.lineWidth = w * 4.5;
      strokePath(pts);
      bctx.strokeStyle = `rgba(120, 195, 255, ${0.45 * alpha})`;
      bctx.lineWidth = w * 2.2;
      strokePath(pts);
      bctx.strokeStyle = `rgba(140, 205, 255, ${0.5 * alpha})`;
      bctx.lineWidth = w * 1.5;
      strokePath(pts);
      bctx.strokeStyle = `rgba(245, 252, 255, ${0.95 * alpha})`;
      bctx.lineWidth = w;
      strokePath(pts);
    };

    const drawBolts = () => {
      if (bolts.length === 0 || innerR <= 0) {
        if (hasDrawnContent && size) {
          bctx.clearRect(0, 0, size, size);
          hasDrawnContent = false;
        }
        return;
      }
      bctx.clearRect(0, 0, size, size);
      bctx.save();
      bctx.beginPath();
      bctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      bctx.clip();
      bctx.globalCompositeOperation = 'lighter';
      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';

      const jitterAmp = Math.max(0.8, innerR * 0.035);
      let drewAny = false;

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        const age = t - b.born;
        if (age < 0) continue;
        const k = age / b.life;
        if (k >= 1) {
          bolts.splice(i, 1);
          continue;
        }
        if (t >= b.nextJitterAt) {
          b.paths.forEach((p) => {
            p.pts = jitterBoltPts(p.basePts, jitterAmp);
          });
          b.nextJitterAt = t + 0.04;
        }

        const head = Math.min(1, k / 0.56);
        const tail = Math.max(0, (k - 0.24) / 0.76);
        if (head <= tail) continue;

        drewAny = true;
        const fade = Math.min(1, k / 0.08) * Math.min(1, (1 - k) / 0.15);
        const main = b.paths[0];
        const mainSlice = slicePolyline(main.pts, tail, head);
        drawElectricSegment(mainSlice, main.w, fade);

        if (head > 0.02 && head < 0.99 && mainSlice.length > 0) {
          const tip = mainSlice[mainSlice.length - 1];
          bctx.fillStyle = `rgba(245, 252, 255, ${0.95 * fade})`;
          bctx.beginPath();
          bctx.arc(tip.x, tip.y, 2, 0, Math.PI * 2);
          bctx.fill();
        }

        for (let j = 1; j < b.paths.length; j++) {
          const br = b.paths[j];
          const bHead = Math.min(1, (head - br.attachU) / 0.22);
          const bTail = Math.max(0, (tail - br.attachU) / 0.22);
          if (bHead <= bTail || bHead <= 0) continue;
          const brSlice = slicePolyline(br.pts, bTail, bHead);
          drawElectricSegment(brSlice, br.w, fade * 0.8);
        }
      }

      bctx.restore();
      hasDrawnContent = drewAny;
    };

    const scheduleNextSpawn = (delayMs = 2000 + Math.random() * 2600) => {
      window.clearTimeout(spawnTimer);
      if (disposed || reduceMotion || document.hidden) {
        spawnTimer = 0;
        return;
      }
      spawnTimer = window.setTimeout(() => {
        spawnTimer = 0;
        if (disposed || reduceMotion || document.hidden) return;
        if (size) {
          spawnBolt();
          if (Math.random() < 0.2) spawnBolt(0.14 + Math.random() * 0.1);
        }
        if (!raf) {
          last = performance.now();
          lastDraw = 0;
          raf = requestAnimationFrame(frame);
        }
      }, delayMs);
    };

    const frame = (now) => {
      if (disposed || reduceMotion || document.hidden) {
        raf = 0;
        return;
      }
      if (lastDraw && now - lastDraw < FRAME_INTERVAL) {
        raf = requestAnimationFrame(frame);
        return;
      }
      lastDraw = now;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      t += dt;
      if (size) {
        drawBolts();
      }
      if (bolts.length > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
        scheduleNextSpawn();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        window.clearTimeout(spawnTimer);
        spawnTimer = 0;
        bolts.length = 0;
        if (hasDrawnContent && size) {
          bctx.clearRect(0, 0, size, size);
          hasDrawnContent = false;
        }
      } else if (!reduceMotion && !disposed) {
        last = performance.now();
        if (!raf && !spawnTimer) {
          scheduleNextSpawn();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onResize = () => {
      resize();
      if (reduceMotion && size) {
        bctx.clearRect(0, 0, size, size);
        hasDrawnContent = false;
      }
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(wrap);

    if (!reduceMotion && !document.hidden) {
      scheduleNextSpawn(1200 + Math.random() * 1600);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(spawnTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro?.disconnect();
    };
  }, []);

  return (
    <div className="lb-flame" ref={wrapRef} aria-hidden="true">
      <canvas ref={boltRef} className="lb-flame-canvas lb-flame-canvas--bolt" />
    </div>
  );
}

function createFlameSprite(c0, c1) {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 32;
  const gctx = cv.getContext('2d');
  if (!gctx) return cv;
  const grad = gctx.createLinearGradient(4, 16, 60, 16);
  grad.addColorStop(0, `rgba(${c0}, 0)`);
  grad.addColorStop(0.28, `rgba(${c0}, 0.85)`);
  grad.addColorStop(0.65, `rgba(${c1}, 1)`);
  grad.addColorStop(1, `rgba(${c1}, 0)`);
  gctx.fillStyle = grad;
  gctx.beginPath();
  gctx.moveTo(4, 16);
  gctx.quadraticCurveTo(26, 2, 60, 16);
  gctx.quadraticCurveTo(26, 30, 4, 16);
  gctx.fill();
  return cv;
}

function createEmberSprite() {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 16;
  const gctx = cv.getContext('2d');
  if (!gctx) return cv;
  const grad = gctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(255, 240, 185, 1)');
  grad.addColorStop(0.45, 'rgba(255, 232, 160, 0.85)');
  grad.addColorStop(1, 'rgba(255, 232, 160, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 16, 16);
  return cv;
}

export function initRank1FlameVFX(stage, card, canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let width = 1080;
  let height = 148;
  let cardBox = { x: 80, y: 32, w: 920, h: 80 };

  // 5 lớp lửa đan xen với đuôi tỉa mảnh dần lên hai bên sườn (pre-render sprite 1 lần)
  const layers = [
    { items: [], target: 28, speed: 26, len: [16, 26], thick: [6.4, 11.0], life: [0.44, 0.66], alpha: 0.15, c0: '196, 48, 22',  c1: '235, 88, 30'  },
    { items: [], target: 36, speed: 34, len: [14, 24], thick: [4.8, 8.6],  life: [0.36, 0.56], alpha: 0.21, c0: '228, 72, 26',  c1: '255, 128, 38' },
    { items: [], target: 44, speed: 44, len: [12, 20], thick: [3.8, 6.8],  life: [0.28, 0.46], alpha: 0.29, c0: '255, 136, 36', c1: '255, 192, 72' },
    { items: [], target: 34, speed: 52, len: [10, 17], thick: [2.8, 5.2],  life: [0.22, 0.36], alpha: 0.35, c0: '255, 184, 68', c1: '255, 232, 148' },
    { items: [], target: 24, speed: 60, len: [8, 14],  thick: [2.1, 3.7],  life: [0.16, 0.28], alpha: 0.44, c0: '255, 212, 108', c1: '255, 248, 210' },
  ].map((layer) => ({ ...layer, sprite: createFlameSprite(layer.c0, layer.c1) }));
  const emberSprite = createEmberSprite();
  const embers = [];
  let time = 0;

  function measure() {
    const sr = stage.getBoundingClientRect();
    const cr = card.getBoundingClientRect();
    width = Math.max(1, Math.round(sr.width));
    height = Math.max(1, Math.round(sr.height));
    canvas.width = width;
    canvas.height = height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    cardBox = {
      x: cr.left - sr.left,
      y: cr.top - sr.top,
      w: cr.width,
      h: cr.height,
    };
  }

  function sampleFlameOrigin(u) {
    const absU = Math.abs(u);
    const dir = u >= 0 ? 1 : -1;
    const bottomY = cardBox.y + cardBox.h;
    const halfW = cardBox.w * 0.5;
    const centerX = cardBox.x + halfW;

    if (absU <= 0.78) {
      const span = absU / 0.78;
      return {
        x: centerX + dir * span * (halfW - 6),
        y: bottomY + (Math.random() - 0.5) * 6,
        dir,
        wing: 0,
        dist: span,
      };
    } else {
      const wingT = (absU - 0.78) / 0.22;
      const hugX = Math.pow(wingT, 1.1) * 14 + (Math.random() - 0.5) * 7;
      const riseY = Math.pow(wingT, 0.95) * (cardBox.h * 0.38) + (Math.random() - 0.5) * 6;
      return {
        x: centerX + dir * (halfW - 4 + hugX),
        y: bottomY - riseY,
        dir,
        wing: 0.35 + wingT * 0.65,
        dist: 1,
      };
    }
  }

  function spawnInLayer(layer) {
    const u = Math.random() * 2 - 1;
    const o = sampleFlameOrigin(u);

    const baseAngle = o.wing > 0
      ? (o.dir > 0 ? -1.14 : -Math.PI + 1.14)
      : (o.dir > 0 ? -0.45 - o.dist * 0.32 : -Math.PI + 0.45 + o.dist * 0.32);

    const angleJitter = (Math.random() - 0.5) * (o.wing > 0 ? 0.65 : 0.85);
    const angle = baseAngle + angleJitter;
    const speedMag = 0.65 + o.dist * 0.65 + o.wing * 0.35 + Math.random() * 0.55;
    const wingSlim = o.wing > 0 ? (0.72 - o.wing * 0.28) : 1.0;

    layer.items.push({
      x: o.x,
      y: o.y,
      vx: Math.cos(angle) * speedMag,
      vy: Math.sin(angle) * speedMag,
      len: (layer.len[0] + Math.random() * (layer.len[1] - layer.len[0])) * (o.wing > 0 ? 0.85 : 1.0),
      thick: (layer.thick[0] + Math.random() * (layer.thick[1] - layer.thick[0])) * wingSlim,
      age: 0,
      life: layer.life[0] + Math.random() * (layer.life[1] - layer.life[0]),
      phase: Math.random() * Math.PI * 2,
      freq: 4.5 + Math.random() * 5.5,
      bend: (Math.random() - 0.5) * 1.4,
      wing: o.wing,
    });
  }

  function spawnEmber() {
    const u = Math.random() * 2 - 1;
    const o = sampleFlameOrigin(u);
    const baseAngle = o.wing > 0
      ? (o.dir > 0 ? -1.05 : -Math.PI + 1.05)
      : (o.dir > 0 ? -0.65 : -Math.PI + 0.65);
    const angle = baseAngle + (Math.random() - 0.5) * 0.9;
    const mag = 0.75 + o.dist * 0.85 + Math.random() * 0.75;
    embers.push({
      x: o.x + (Math.random() - 0.5) * 10,
      y: o.y + (Math.random() - 0.5) * 6,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      size: 0.9 + Math.random() * 1.3,
      age: 0,
      life: 0.36 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function step(dt) {
    time += dt;

    for (let l = 0; l < layers.length; l++) {
      const layer = layers[l];
      while (layer.items.length < layer.target) spawnInLayer(layer);

      for (let i = layer.items.length - 1; i >= 0; i--) {
        const f = layer.items[i];
        f.age += dt;
        if (f.age >= f.life) {
          layer.items[i] = layer.items[layer.items.length - 1];
          layer.items.pop();
          continue;
        }
        const curl = Math.sin(time * f.freq + f.phase) * 0.52;
        f.x += (f.vx + curl * 0.24) * dt * layer.speed;
        f.y += (f.vy + curl * 0.14) * dt * (layer.speed * 0.85);
        f.vy -= (0.55 + f.wing * 0.45) * dt;
      }
    }

    while (embers.length < 36) spawnEmber();
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.age += dt;
      if (e.age >= e.life) {
        embers[i] = embers[embers.length - 1];
        embers.pop();
        continue;
      }
      e.x += (e.vx + Math.sin(time * 5 + e.phase) * 0.25) * dt * 42;
      e.y += (e.vy - 0.32) * dt * 38;
    }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    for (let l = 0; l < layers.length; l++) {
      const layer = layers[l];
      const sprite = layer.sprite;
      for (let i = 0; i < layer.items.length; i++) {
        const f = layer.items[i];
        const p = f.age / f.life;
        const alpha = Math.sin(p * Math.PI) * layer.alpha;
        if (alpha <= 0.005) continue;

        const sway = Math.sin(time * f.freq + f.phase + p * 3.2) * (0.14 + Math.abs(f.bend) * 0.08);
        const angle = Math.atan2(f.vy, f.vx) + sway;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const len = f.len * (0.78 + Math.sin(p * Math.PI) * 0.42);
        const thick = f.thick * (1 - p * 0.42);

        ctx.setTransform(cos, sin, -sin, cos, f.x, f.y);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, -len * 0.48, -thick * 1.15, len * 1.42, thick * 2.3);
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const p = e.age / e.life;
      const alpha = Math.sin(p * Math.PI) * 0.88;
      if (alpha <= 0.01) continue;
      const r = e.size * (1 - p * 0.4) * 2.4;
      ctx.globalAlpha = alpha;
      ctx.drawImage(emberSprite, e.x - r, e.y - r, r * 2, r * 2);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  measure();
  for (let i = 0; i < 80; i++) step(0.016);
  draw();

  const FRAME_INTERVAL = 1000 / 30;
  let rafId = 0;
  let last = performance.now();
  let lastDraw = last;
  let disposed = false;

  function loop(now) {
    if (disposed || document.hidden) {
      rafId = 0;
      return;
    }
    if (now - lastDraw >= FRAME_INTERVAL) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      lastDraw = now;
      step(dt);
      draw();
    }
    rafId = requestAnimationFrame(loop);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!reducedMotion && !disposed && !rafId) {
      last = performance.now();
      lastDraw = last - FRAME_INTERVAL;
      rafId = requestAnimationFrame(loop);
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (!reducedMotion && !document.hidden) {
    rafId = requestAnimationFrame(loop);
  }

  const ro = new ResizeObserver(() => {
    measure();
    if (reducedMotion) draw();
  });
  ro.observe(stage);
  ro.observe(card);

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    ro.disconnect();
  };
}

function Top1RowFireAura() {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const card = stage?.parentElement;
    if (!stage || !card || !canvas) return undefined;

    return initRank1FlameVFX(stage, card, canvas, {
      reducedMotion: isReducedMotionPreferred(),
    });
  }, []);

  return (
    <>
      <div className="rank1-ambient-glow" aria-hidden="true" />
      <div className="lb-r1-fire" ref={stageRef} aria-hidden="true">
        <canvas ref={canvasRef} className="lb-r1-fire-canvas" />
      </div>
    </>
  );
}

function Top1CuteCrownSvg({ className }) {
  return (
    <svg viewBox="0 0 64 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="lb-cute-crown-gold" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="52%" stopColor="#ffd24d" />
          <stop offset="100%" stopColor="#e5941d" />
        </linearGradient>
        <linearGradient id="lb-cute-crown-gem" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ff8a7a" />
          <stop offset="100%" stopColor="#d62828" />
        </linearGradient>
      </defs>
      <path
        d="M12 36 L8 18 C7.5 16 9.5 15 11.2 16.5 L21 25 L30.2 11 C31.2 9.4 32.8 9.4 33.8 11 L43 25 L52.8 16.5 C54.5 15 56.5 16 56 18 L52 36 C42 39.5 22 39.5 12 36 Z"
        fill="url(#lb-cute-crown-gold)"
        stroke="#6e3a0a"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 34.2 C22.5 37.5 41.5 37.5 51.5 34.2 L50.6 38.2 C41 41.6 23 41.6 13.4 38.2 Z"
        fill="#ea961e"
        stroke="#6e3a0a"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="14" r="3.8" fill="#ffe78c" stroke="#6e3a0a" strokeWidth="2.2" />
      <circle cx="32" cy="8.2" r="4.4" fill="#fff0a8" stroke="#6e3a0a" strokeWidth="2.2" />
      <circle cx="54.5" cy="14" r="3.8" fill="#ffe78c" stroke="#6e3a0a" strokeWidth="2.2" />
      <circle cx="8.5" cy="12.8" r="1.1" fill="#ffffff" />
      <circle cx="30.8" cy="6.8" r="1.3" fill="#ffffff" />
      <circle cx="53.5" cy="12.8" r="1.1" fill="#ffffff" />
      <ellipse cx="32" cy="30.5" rx="4.2" ry="4.8" fill="url(#lb-cute-crown-gem)" stroke="#6e3a0a" strokeWidth="1.9" />
      <circle cx="30.8" cy="28.8" r="1.2" fill="#ffd8d4" />
      <circle cx="20.5" cy="31.2" r="2.6" fill="#72f4de" stroke="#6e3a0a" strokeWidth="1.7" />
      <circle cx="43.5" cy="31.2" r="2.6" fill="#72f4de" stroke="#6e3a0a" strokeWidth="1.7" />
    </svg>
  );
}

function MascotMedallion({
  mascot,
  isChampion,
  isCheckmate,
  large = false,
  isTop1 = false,
  settled = true,
}) {
  const prevMascotRef = useRef(mascot);
  const seqRef = useRef(0);
  const [swappingMascot, setSwappingMascot] = useState(null);

  useEffect(() => {
    const prev = prevMascotRef.current;
    prevMascotRef.current = mascot;
    if (!settled || !prev || prev.id === mascot.id || isReducedMotionPreferred()) {
      return undefined;
    }
    seqRef.current += 1;
    setSwappingMascot({ prev, seq: seqRef.current });
    const timer = window.setTimeout(() => setSwappingMascot(null), 560);
    return () => window.clearTimeout(timer);
  }, [mascot, settled]);

  const modClass = isChampion
    ? 'is-champ'
    : isCheckmate
      ? 'is-cm'
      : '';
  return (
    <div
      className={`lb-mascot${large ? ' lb-mascot--lg' : ''}${modClass ? ` ${modClass}` : ''}${
        swappingMascot ? ' is-mascot-swapping' : ''
      }`}
    >
      {large && isChampion && (
        <span className="lb-mascot-crown" aria-hidden="true">
          <Crown />
        </span>
      )}
      {!large && isTop1 && <Top1CuteCrownSvg className="lb-r1-crown" />}
      {swappingMascot && (
        <span
          key={`m-burst-${swappingMascot.seq}`}
          className="lb-mascot-burst"
          aria-hidden="true"
        />
      )}
      {swappingMascot ? (
        <span className="lb-mascot-img">
          <span
            key={`m-out-${swappingMascot.seq}`}
            className="lb-mascot-layer lb-mascot-layer--out"
            aria-hidden="true"
          >
            <img
              src={swappingMascot.prev.image}
              alt=""
              className="object-cover object-center"
            />
          </span>
          <span
            key={`m-in-${swappingMascot.seq}`}
            className="lb-mascot-layer lb-mascot-layer--in"
          >
            <img
              src={mascot.image}
              alt={mascot.name}
              className="object-cover object-center"
            />
          </span>
        </span>
      ) : (
        <span className="lb-mascot-img">
          <img
            src={mascot.image}
            alt={mascot.name}
            className="object-cover object-center"
          />
        </span>
      )}
    </div>
  );
}

function PreloaderDoorCorner({ className }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M2 34V6C2 3.8 3.8 2 6 2H34" stroke="#e9c27a" strokeOpacity="0.65" strokeWidth="1.4" />
      <path d="M7 28V9C7 7.9 7.9 7 9 7H28" stroke="#e9c27a" strokeOpacity="0.34" strokeWidth="1" />
      <path d="M12 2V12H2" stroke="#e9c27a" strokeOpacity="0.45" strokeWidth="1" />
      <rect
        x="10.2"
        y="10.2"
        width="3.6"
        height="3.6"
        transform="rotate(45 12 12)"
        fill="#f6d27a"
        fillOpacity="0.85"
      />
    </svg>
  );
}

function PreloaderHalfDiscSvg() {
  return (
    <svg className="lb-pre-disc" viewBox="0 0 180 180" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="lb-pre-cg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff3c8" />
          <stop offset="28%" stopColor="#f1c862" />
          <stop offset="56%" stopColor="#a86d1d" />
          <stop offset="82%" stopColor="#f0c45a" />
          <stop offset="100%" stopColor="#8a5814" />
        </linearGradient>
        <linearGradient id="lb-pre-vgold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="50%" stopColor="#f6e2b0" />
          <stop offset="100%" stopColor="#d9a552" />
        </linearGradient>
      </defs>
      <circle cx="90" cy="90" r="87" fill="#09211e" fillOpacity="0.88" />
      <circle cx="90" cy="90" r="85" stroke="url(#lb-pre-cg)" strokeWidth="2.4" />
      <circle cx="90" cy="90" r="78" stroke="#e9c27a" strokeOpacity="0.32" strokeWidth="1" />
      <circle
        cx="90"
        cy="90"
        r="72.5"
        stroke="#c3301f"
        strokeOpacity="0.62"
        strokeWidth="2.4"
        strokeDasharray="16 8"
      />
      <circle cx="90" cy="90" r="66" stroke="url(#lb-pre-vgold)" strokeOpacity="0.52" strokeWidth="1.1" />
      <circle cx="90" cy="90" r="57" stroke="#e9c27a" strokeOpacity="0.18" strokeWidth="0.9" />
      <g transform="translate(90 5) rotate(45)">
        <rect x="-3" y="-3" width="6" height="6" fill="#f6d27a" stroke="#5a3410" strokeWidth="0.8" />
      </g>
      <g transform="translate(175 90) rotate(45)">
        <rect x="-3" y="-3" width="6" height="6" fill="#f6d27a" stroke="#5a3410" strokeWidth="0.8" />
      </g>
      <g transform="translate(90 175) rotate(45)">
        <rect x="-3" y="-3" width="6" height="6" fill="#f6d27a" stroke="#5a3410" strokeWidth="0.8" />
      </g>
      <g transform="translate(5 90) rotate(45)">
        <rect x="-3" y="-3" width="6" height="6" fill="#f6d27a" stroke="#5a3410" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

function LeaderboardPreloader({ progress, phase }) {
  const ringOffset = PRELOADER_RING_C * (1 - Math.max(6, progress) / 100);

  return (
    <div
      className={`lb-preloader${progress >= 100 ? ' is-ready' : ''}${phase === 'opening' ? ' is-opening' : ''}`}
      role="status"
      aria-live="polite"
      aria-label={`Đang tải bảng điểm ${progress}%`}
    >
      <div className="lb-pre-door lb-pre-door--left" aria-hidden="true">
        <div className="lb-pre-lattice" />
        <div className="lb-pre-frame">
          <PreloaderDoorCorner className="lb-pre-corner is-tl" />
          <PreloaderDoorCorner className="lb-pre-corner is-bl" />
        </div>
        <div className="lb-pre-stile">
          <span className="lb-pre-stud is-top" />
          <span className="lb-pre-stud is-bot" />
        </div>
        <div className="lb-pre-disc-clip">
          <PreloaderHalfDiscSvg />
        </div>
      </div>

      <div className="lb-pre-door lb-pre-door--right" aria-hidden="true">
        <div className="lb-pre-lattice" />
        <div className="lb-pre-frame">
          <PreloaderDoorCorner className="lb-pre-corner is-tr" />
          <PreloaderDoorCorner className="lb-pre-corner is-br" />
        </div>
        <div className="lb-pre-stile">
          <span className="lb-pre-stud is-top" />
          <span className="lb-pre-stud is-bot" />
        </div>
        <div className="lb-pre-disc-clip">
          <PreloaderHalfDiscSvg />
        </div>
      </div>

      <div className="lb-pre-seam" aria-hidden="true" />

      <div className="lb-pre-core">
        <div className="lb-pre-seal">
          <svg className="lb-pre-ring" viewBox="0 0 132 132" aria-hidden="true">
            <defs>
              <linearGradient id="lb-pre-ring-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff7dc" />
                <stop offset="50%" stopColor="#f1c862" />
                <stop offset="100%" stopColor="#c88a32" />
              </linearGradient>
              <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fffdf7" />
                <stop offset=".45" stopColor="#f6e2b0" />
                <stop offset="1" stopColor="#d9a552" />
              </linearGradient>
            </defs>
            <circle
              cx="66"
              cy="66"
              r={PRELOADER_RING_R}
              fill="none"
              stroke="rgba(233, 194, 122, 0.16)"
              strokeWidth="2.2"
            />
            <circle
              className="lb-pre-ring-fill"
              cx="66"
              cy="66"
              r={PRELOADER_RING_R}
              fill="none"
              stroke="url(#lb-pre-ring-gold)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray={PRELOADER_RING_C}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 66 66)"
            />
          </svg>
          <div className="lb-pre-emblem">
            <TftMarkSvg className="lb-pre-mark" />
          </div>
        </div>

        <div className="lb-pre-meta">
          <div className="lb-pre-rule" aria-hidden="true">
            <span />
            <i />
            <span />
          </div>
          <div className="lb-pre-title">THỊNH YẾN HỢP BÍCH</div>
          <div className="lb-pre-status">
            <span>{progress >= 100 ? 'KHAI BẢNG' : 'ĐANG TẢI BẢNG ĐIỂM'}</span>
            <span className="lb-pre-dot" aria-hidden="true" />
            <span className="lb-pre-pct">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function useAnimatedPresence(open, exitDuration = 220) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return undefined;
    }
    if (!mounted) return undefined;
    if (isReducedMotionPreferred()) {
      setMounted(false);
      setClosing(false);
      return undefined;
    }
    setClosing(true);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, exitDuration);
    return () => window.clearTimeout(timer);
  }, [open, mounted, exitDuration]);

  return { mounted, closing };
}

export default function Leaderboard() {
  const [tournamentData, setTournamentData] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [viewStage, setViewStage] = useState(null); // null = tự động | 'warmup' | 'stage2'
  const [activeMemeRank, setActiveMemeRank] = useState(null); // null | 1 | 4

  // Admin modal & drawer state
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('matches'); // 'matches' | 'teams' | 'system'
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  // Form nhập/sửa ván đấu
  const [entryStage, setEntryStage] = useState('warmup'); // 'warmup' | 'stage2'
  const [editingMatch, setEditingMatch] = useState(null); // { stage, index } | null
  const [placementsDraft, setPlacementsDraft] = useState([null, null, null, null]);
  const [pendingDelete, setPendingDelete] = useState(null); // { stage, index } | null
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [undoStack, setUndoStack] = useState([]);
  const [undoModalOpen, setUndoModalOpen] = useState(false);
  const [checkmateDraft, setCheckmateDraft] = useState(String(CHECKMATE_THRESHOLD));

  // Form chỉnh sửa đội
  const [teamsDraft, setTeamsDraft] = useState([]);
  const [dualAvatarMap, setDualAvatarMap] = useState({});

  // Broadcast notifications & celebration
  const [checkmateAlert, setCheckmateAlert] = useState(null);
  const [showChampionOverlay, setShowChampionOverlay] = useState(false);

  // Real-time sync status & live score-update reveal choreography
  const [syncStatus, setSyncStatus] = useState(() => ({
    state: isFirebaseConfigured ? 'reconnecting' : 'local',
    mode: isFirebaseConfigured ? 'firebase' : 'local',
  }));
  const [syncPulse, setSyncPulse] = useState(false);
  const [scoreReveal, setScoreReveal] = useState(null);

  // Preloader & stage entrance choreography
  const [assetsLoaded, setAssetsLoaded] = useState(0);
  const [fontsReady, setFontsReady] = useState(() =>
    typeof document === 'undefined' || !document.fonts?.ready
  );
  const [timedOut, setTimedOut] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(() =>
    isReducedMotionPreferred() ? 100 : 0
  );
  const displayProgressRef = useRef(isReducedMotionPreferred() ? 100 : 0);
  const [preloaderPhase, setPreloaderPhase] = useState(() =>
    isReducedMotionPreferred() ? 'gone' : 'loading'
  );
  const [stagePhase, setStagePhase] = useState(() =>
    isReducedMotionPreferred() ? 'settled' : 'waiting'
  );
  const [stageTransition, setStageTransition] = useState({ seq: 0, dir: 'fwd' });

  const audioCtxRef = useRef(null);
  const fileInputRef = useRef(null);
  const initializedRef = useRef(false);
  const prevCheckmateIdsRef = useRef(new Set());
  const prevChampionIdRef = useRef(null);
  const lastCheckmateAlertRef = useRef(null);
  const rowNodesRef = useRef(new Map());
  const prevRowTopsRef = useRef(new Map());
  const prevOrderRef = useRef('');
  const flipCleanupRef = useRef(new Map());
  const prevBoardTabRef = useRef(null);
  const syncInitializedRef = useRef(false);
  const syncPulseTimerRef = useRef(0);
  const prevScoreSnapshotRef = useRef(null);
  const scoreRevealTimerRef = useRef(0);
  const scoreRevealSeqRef = useRef(0);
  const lastBannerRef = useRef(null);
  const lastStatusMessageRef = useRef(null);
  const boardRef = useRef(null);

  const showUpdateBanner = Boolean(
    scoreReveal && scoreReveal.bannerText && !checkmateAlert && !showChampionOverlay
  );
  const toastPresence = useAnimatedPresence(Boolean(checkmateAlert), 240);
  const updateBannerPresence = useAnimatedPresence(showUpdateBanner, 240);
  const champPresence = useAnimatedPresence(showChampionOverlay, 240);
  const loginPresence = useAnimatedPresence(loginModalOpen, 220);
  const undoPresence = useAnimatedPresence(isAdmin && undoModalOpen, 220);
  const drawerPresence = useAnimatedPresence(isAdmin && drawerOpen, 240);
  const drawerToastPresence = useAnimatedPresence(Boolean(statusMessage), 200);

  if (checkmateAlert) {
    lastCheckmateAlertRef.current = checkmateAlert;
  }
  if (showUpdateBanner) {
    lastBannerRef.current = scoreReveal;
  }
  if (statusMessage) {
    lastStatusMessageRef.current = statusMessage;
  }

  useEffect(() => {
    let cancelled = false;
    let loadedCount = 0;
    let flushRaf = 0;
    const flushLoaded = () => {
      if (flushRaf) return;
      flushRaf = window.requestAnimationFrame(() => {
        flushRaf = 0;
        if (!cancelled) setAssetsLoaded(loadedCount);
      });
    };

    CRITICAL_LB_IMAGES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        loadedCount += 1;
        flushLoaded();
      };
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {}).finally(finish);
        } else {
          finish();
        }
      };
      img.onerror = finish;
      img.src = src;
      if (img.complete) {
        if (img.naturalWidth > 0 && typeof img.decode === 'function') {
          img.decode().catch(() => {}).finally(finish);
        } else {
          finish();
        }
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(flushRaf);
    };
  }, []);

  useEffect(() => {
    if (fontsReady || typeof document === 'undefined' || !document.fonts?.ready) {
      return undefined;
    }
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) setFontsReady(true);
    });
    const fallback = window.setTimeout(() => {
      if (!cancelled) setFontsReady(true);
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [fontsReady]);

  const totalUnits = CRITICAL_LB_IMAGES.length + 2;
  const loadedUnits =
    assetsLoaded + (tournamentData !== null ? 1 : 0) + (fontsReady ? 1 : 0);
  const assetsReady =
    timedOut ||
    (tournamentData !== null &&
      fontsReady &&
      assetsLoaded >= CRITICAL_LB_IMAGES.length);
  const targetProgress = assetsReady
    ? 100
    : Math.min(96, Math.round((loadedUnits / totalUnits) * 100));

  useEffect(() => {
    if (isReducedMotionPreferred()) {
      displayProgressRef.current = 100;
      setDisplayProgress(100);
      return undefined;
    }

    let rafId = 0;
    let last = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const cur = displayProgressRef.current;
      if (cur >= targetProgress) return;

      const speed = targetProgress >= 100 ? 220 : 180;
      const next = Math.min(targetProgress, cur + speed * dt);
      displayProgressRef.current = next;
      const nextDisplay = next >= 100 ? 100 : Math.floor(next);
      setDisplayProgress((prev) => (prev === nextDisplay ? prev : nextDisplay));

      if (next < targetProgress) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    if (displayProgressRef.current < targetProgress) {
      rafId = window.requestAnimationFrame(step);
    }

    return () => window.cancelAnimationFrame(rafId);
  }, [targetProgress]);

  const preloaderProgress = displayProgress;
  const progressComplete = assetsReady && displayProgress >= 100;

  useEffect(() => {
    if (assetsReady) return undefined;
    const timer = window.setTimeout(() => setTimedOut(true), 3200);
    return () => window.clearTimeout(timer);
  }, [assetsReady]);

  useEffect(() => {
    if (assetsReady) {
      setStagePhase('settled');
    }
  }, [assetsReady]);

  useEffect(() => {
    if (!progressComplete) return undefined;
    if (isReducedMotionPreferred()) {
      setPreloaderPhase('gone');
      setStagePhase('settled');
      return undefined;
    }

    let openTimer = 0;
    let goneTimer = 0;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        openTimer = window.setTimeout(() => setPreloaderPhase('opening'), 380);
        goneTimer = window.setTimeout(() => setPreloaderPhase('gone'), 1160);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(openTimer);
      window.clearTimeout(goneTimer);
    };
  }, [progressComplete]);

  useEffect(() => {
    document.documentElement.classList.add('lb-no-scroll');
    document.body.classList.add('lb-no-scroll');
    return () => {
      document.documentElement.classList.remove('lb-no-scroll');
      document.body.classList.remove('lb-no-scroll');
    };
  }, []);

  useEffect(() => {
    const unsubData = subscribeTournamentData((data) => {
      setTournamentData(data);
      if (syncInitializedRef.current) {
        setSyncPulse(true);
        window.clearTimeout(syncPulseTimerRef.current);
        syncPulseTimerRef.current = window.setTimeout(() => {
          setSyncPulse(false);
        }, 1300);
      } else {
        syncInitializedRef.current = true;
      }
    });
    const unsubStatus = subscribeSyncStatus(setSyncStatus);
    const unsubAuth = subscribeAdminSession((loggedIn) => {
      setIsAdmin(loggedIn);
      if (!loggedIn) {
        setDrawerOpen(false);
      }
    });
    return () => {
      unsubData();
      unsubStatus();
      unsubAuth();
      window.clearTimeout(syncPulseTimerRef.current);
      window.clearTimeout(scoreRevealTimerRef.current);
    };
  }, []);

  // Giải cố định 4 đội: bỏ qua dữ liệu cũ (vd. 6 đội) còn lưu trên Firebase/LocalStorage
  const storedTeams = tournamentData?.teams;
  const teams =
    Array.isArray(storedTeams) && storedTeams.length === defaultTeams.length
      ? storedTeams
      : defaultTeams;
  const warmupMatches = tournamentData?.warmupMatches || [];
  const stage2Matches = tournamentData?.stage2Matches || [];
  const phase = tournamentData?.phase || 'warmup';
  const checkmateThreshold = normalizeCheckmateThreshold(
    tournamentData?.checkmateThreshold
  );

  const standings = useMemo(
    () =>
      calculateStandings(
        teams,
        warmupMatches,
        stage2Matches,
        phase,
        checkmateThreshold
      ),
    [teams, warmupMatches, stage2Matches, phase, checkmateThreshold]
  );

  const isWarmupView = phase === 'warmup' && stage2Matches.length === 0;
  const championEntry = useMemo(
    () => standings.find((entry) => entry.isChampion) || null,
    [standings]
  );

  const parsedCheckmateDraft = Number(checkmateDraft);
  const isCheckmateDraftValid =
    String(checkmateDraft).trim() !== '' &&
    Number.isInteger(parsedCheckmateDraft) &&
    parsedCheckmateDraft >= MIN_CHECKMATE_THRESHOLD &&
    parsedCheckmateDraft <= MAX_CHECKMATE_THRESHOLD;
  const previewCheckmateThreshold = isCheckmateDraftValid
    ? parsedCheckmateDraft
    : checkmateThreshold;
  const hasCheckmateDraftChange =
    isCheckmateDraftValid && previewCheckmateThreshold !== checkmateThreshold;
  const checkmatePreviewStandings = useMemo(() => {
    if (!hasCheckmateDraftChange || stage2Matches.length === 0) return null;
    return calculateStandings(
      teams,
      warmupMatches,
      stage2Matches,
      phase,
      previewCheckmateThreshold
    );
  }, [
    hasCheckmateDraftChange,
    stage2Matches,
    teams,
    warmupMatches,
    phase,
    previewCheckmateThreshold,
  ]);

  const teamById = useMemo(() => {
    const map = new Map();
    teams.forEach((team, idx) => {
      map.set(Number(team.id), { ...team, index: idx });
    });
    return map;
  }, [teams]);

  // Đồng bộ tab nhập mặc định theo tiến độ ván đấu
  useEffect(() => {
    if (!tournamentData || editingMatch) return;
    if (phase === 'stage2' || warmupMatches.length >= WARMUP_MATCH_COUNT) {
      setEntryStage('stage2');
    } else {
      setEntryStage('warmup');
    }
  }, [phase, warmupMatches.length, tournamentData, editingMatch]);

  // Đồng bộ draft mốc Checkmate khi dữ liệu thay đổi từ cloud/undo
  useEffect(() => {
    setCheckmateDraft(String(checkmateThreshold));
  }, [checkmateThreshold]);

  // Đồng bộ draft đội khi mở tab đội
  useEffect(() => {
    setTeamsDraft(teams.map((t) => ({ ...t })));
  }, [teams]);

  // Tự động ghép 2 ảnh tuyển thủ chung đội làm team avatar trên Bảng điểm
  useEffect(() => {
    let cancelled = false;
    const pendingPairs = new Map();
    const syncHits = {};

    [...teams, ...teamsDraft].forEach((team) => {
      const key = getDualAvatarKey(team?.player1Avatar, team?.player2Avatar);
      if (!key) return;
      const cached = getCachedDualTeamAvatar(team?.player1Avatar, team?.player2Avatar);
      if (cached) {
        syncHits[key] = cached;
      } else if (!pendingPairs.has(key)) {
        pendingPairs.set(key, [team.player1Avatar, team.player2Avatar]);
      }
    });

    const applyResolved = (resolved) => {
      if (cancelled || Object.keys(resolved).length === 0) return;
      setDualAvatarMap((prev) => {
        let changed = false;
        const next = { ...prev };
        Object.entries(resolved).forEach(([k, v]) => {
          if (v && prev[k] !== v) {
            next[k] = v;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    };

    if (Object.keys(syncHits).length > 0) {
      applyResolved(syncHits);
    }

    if (pendingPairs.size === 0) {
      return () => {
        cancelled = true;
      };
    }

    Promise.all(
      Array.from(pendingPairs.entries()).map(async ([key, [a1, a2]]) => {
        const composed = await composeTeamAvatar(a1, a2).catch(() => null);
        return [key, composed];
      })
    ).then((entries) => {
      const resolved = {};
      entries.forEach(([key, composed]) => {
        if (composed) resolved[key] = composed;
      });
      applyResolved(resolved);
    });

    return () => {
      cancelled = true;
    };
  }, [teams, teamsDraft]);

  // Phát hiện đội mới mở Checkmate hoặc Vô địch theo thời gian thực
  useEffect(() => {
    if (!tournamentData) return;
    const currentCheckmates = new Set(
      standings.filter((s) => s.isCheckmate && !s.isChampion).map((s) => s.teamId)
    );
    const currentChampionId = championEntry?.teamId ?? null;

    if (!initializedRef.current) {
      initializedRef.current = true;
      prevCheckmateIdsRef.current = currentCheckmates;
      prevChampionIdRef.current = currentChampionId;
      return;
    }

    if (currentChampionId && currentChampionId !== prevChampionIdRef.current) {
      setCheckmateAlert(null);
      setShowChampionOverlay(true);
      if (soundEnabled) playSoundCue('champion', audioCtxRef);
    } else if (!currentChampionId) {
      if (prevChampionIdRef.current) {
        setShowChampionOverlay(false);
      }
      const newlyCheckmated = standings.filter(
        (s) =>
          s.isCheckmate &&
          !s.isChampion &&
          !prevCheckmateIdsRef.current.has(s.teamId)
      );
      if (newlyCheckmated.length > 0) {
        setCheckmateAlert({
          text: newlyCheckmated.map((t) => t.teamName).join(', '),
          threshold: checkmateThreshold,
        });
        if (soundEnabled) playSoundCue('checkmate', audioCtxRef);
      } else if (currentCheckmates.size === 0 && prevCheckmateIdsRef.current.size > 0) {
        setCheckmateAlert(null);
      }
    }

    prevCheckmateIdsRef.current = currentCheckmates;
    prevChampionIdRef.current = currentChampionId;
  }, [standings, championEntry, tournamentData, soundEnabled, checkmateThreshold]);

  // Phát hiện mọi thay đổi real-time (điểm, chặng, mốc Checkmate, đội, backup, reset) và kích hoạt chuỗi animation
  useEffect(() => {
    if (!tournamentData) return;

    const warmupSig = JSON.stringify(warmupMatches);
    const stage2Sig = JSON.stringify(stage2Matches);
    const teamsSig = JSON.stringify(teams);
    const scoreSignature = `${warmupSig}|${stage2Sig}`;
    const lastEventId = tournamentData.lastScoreEvent?.id ?? null;

    const warmupMap = new Map();
    const stage2Map = new Map();
    standings.forEach((entry) => {
      warmupMap.set(entry.teamId, {
        score: entry.warmupPoints,
        rank: entry.warmupRank,
        seedBonus: entry.seedBonus,
      });
      stage2Map.set(entry.teamId, {
        score: entry.totalStage2Score,
        rank: entry.rank,
      });
    });

    const teamsMap = new Map();
    teams.forEach((team) => {
      teamsMap.set(Number(team.id), {
        teamName: String(team.teamName || ''),
        player1: String(team.player1 || ''),
        player2: String(team.player2 || ''),
        avatar: String(team.avatar || ''),
        player1Avatar: String(team.player1Avatar || ''),
        player2Avatar: String(team.player2Avatar || ''),
      });
    });

    const currentCheckmateIds = new Set(
      standings.filter((s) => s.isCheckmate && !s.isChampion).map((s) => s.teamId)
    );
    const currentChampionId = championEntry?.teamId ?? null;

    const nextSnapshot = {
      scoreSignature,
      warmupSig,
      stage2Sig,
      teamsSig,
      phase,
      checkmateThreshold,
      championId: currentChampionId,
      checkmateIds: currentCheckmateIds,
      warmupMatches,
      stage2Matches,
      warmupMap,
      stage2Map,
      teamsMap,
      lastEventId,
    };

    const prev = prevScoreSnapshotRef.current;
    if (!prev) {
      prevScoreSnapshotRef.current = nextSnapshot;
      return;
    }

    const scoresChanged = scoreSignature !== prev.scoreSignature;
    const teamsChanged = teamsSig !== prev.teamsSig;
    const phaseChanged = phase !== prev.phase;
    const thresholdChanged = checkmateThreshold !== prev.checkmateThreshold;
    const eventChanged = lastEventId !== prev.lastEventId;

    if (
      !scoresChanged &&
      !teamsChanged &&
      !phaseChanged &&
      !thresholdChanged &&
      !eventChanged
    ) {
      prevScoreSnapshotRef.current = nextSnapshot;
      return;
    }

    const evt = tournamentData.lastScoreEvent;
    const isNewEvent = Boolean(evt && eventChanged);

    let eventType = '';
    if (isNewEvent && evt.type) {
      eventType = evt.type;
    } else if (scoresChanged) {
      if (warmupMatches.length === 0 && stage2Matches.length === 0) {
        eventType = 'reset';
      } else if (
        warmupMatches.length < prev.warmupMatches.length ||
        stage2Matches.length < prev.stage2Matches.length
      ) {
        eventType = 'match_delete';
      } else if (
        warmupMatches.length > prev.warmupMatches.length ||
        stage2Matches.length > prev.stage2Matches.length
      ) {
        eventType = 'match_add';
      } else {
        eventType = 'match_edit';
      }
    } else if (teamsChanged && phaseChanged) {
      eventType = 'backup_restore';
    } else if (teamsChanged) {
      eventType = 'teams_edit';
    } else if (thresholdChanged) {
      eventType = 'checkmate_threshold';
    } else if (phaseChanged) {
      eventType = 'phase_switch';
    } else {
      prevScoreSnapshotRef.current = nextSnapshot;
      return;
    }

    let updatedStage = phase === 'stage2' ? 'stage2' : 'warmup';
    if (eventType === 'phase_switch') {
      updatedStage = phase === 'stage2' ? 'stage2' : 'warmup';
    } else if (isNewEvent && (evt.stage === 'warmup' || evt.stage === 'stage2')) {
      updatedStage = evt.stage;
    } else if (stage2Sig !== prev.stage2Sig) {
      updatedStage = 'stage2';
    } else if (warmupSig !== prev.warmupSig) {
      updatedStage = 'warmup';
    }

    let matchLabel = isNewEvent && evt.label ? evt.label : null;
    let placements = isNewEvent && Array.isArray(evt.placements) ? evt.placements : [];

    if (
      (eventType === 'match_add' ||
        eventType === 'match_edit' ||
        eventType === 'match_delete') &&
      (!matchLabel || placements.length === 0)
    ) {
      const prevArr = updatedStage === 'warmup' ? prev.warmupMatches : prev.stage2Matches;
      const currArr = updatedStage === 'warmup' ? warmupMatches : stage2Matches;
      const maxLen = Math.max(prevArr.length, currArr.length);
      let diffIdx = -1;
      for (let i = maxLen - 1; i >= 0; i -= 1) {
        if (JSON.stringify(prevArr[i]) !== JSON.stringify(currArr[i])) {
          diffIdx = i;
          break;
        }
      }
      if (diffIdx !== -1) {
        if (!matchLabel) {
          matchLabel =
            updatedStage === 'warmup'
              ? `V${diffIdx + 1}`
              : `V${WARMUP_MATCH_COUNT + diffIdx + 1}`;
        }
        if (placements.length === 0 && currArr[diffIdx]) {
          const raw = currArr[diffIdx];
          placements = (Array.isArray(raw) ? raw : raw?.placements || []).map(Number);
        }
      }
    }

    const nextAutoStage =
      phase === 'stage2' ||
      stage2Matches.length > 0 ||
      warmupMatches.length >= WARMUP_MATCH_COUNT
        ? 'stage2'
        : 'warmup';

    if (
      eventType === 'match_add' ||
      eventType === 'match_edit' ||
      eventType === 'match_delete'
    ) {
      if (updatedStage === nextAutoStage) {
        setViewStage(null);
      } else {
        setViewStage(updatedStage);
      }
    } else if (eventType === 'phase_switch') {
      setViewStage(phase);
    } else if (
      eventType === 'reset' ||
      eventType === 'normalize_teams' ||
      eventType === 'undo'
    ) {
      setViewStage(null);
    } else if (eventType === 'backup_restore') {
      setViewStage(phase === nextAutoStage ? null : phase);
    }

    const prevMap = updatedStage === 'warmup' ? prev.warmupMap : prev.stage2Map;
    const currMap = updatedStage === 'warmup' ? warmupMap : stage2Map;
    const deltasByTeam = {};

    currMap.forEach((currItem, teamId) => {
      const prevItem = prevMap.get(teamId) || { score: 0, rank: currItem.rank };
      const currW = warmupMap.get(teamId) || { score: 0, rank: currItem.rank, seedBonus: 0 };
      const prevW = prev.warmupMap.get(teamId) || { score: 0, rank: currW.rank, seedBonus: 0 };
      const currS2 = stage2Map.get(teamId) || { score: 0, rank: currItem.rank };
      const prevS2 = prev.stage2Map.get(teamId) || { score: 0, rank: currS2.rank };
      deltasByTeam[teamId] = {
        scoreDelta: currItem.score - prevItem.score,
        rankDelta: prevItem.rank - currItem.rank,
        warmupDelta: currW.score - prevW.score,
        seedBonusDelta: currW.seedBonus - prevW.seedBonus,
        stage2Delta: currS2.score - prevS2.score,
        isMatchWinner:
          (eventType === 'match_add' || eventType === 'match_edit') &&
          placements[0] != null &&
          Number(placements[0]) === teamId,
      };
    });

    const teamChangesById = {};
    const changedTeams = [];
    teams.forEach((team) => {
      const tid = Number(team.id);
      const prevT = prev.teamsMap.get(tid);
      const nameChanged = prevT ? prevT.teamName !== String(team.teamName || '') : false;
      const playersChanged = prevT
        ? prevT.player1 !== String(team.player1 || '') ||
          prevT.player2 !== String(team.player2 || '') ||
          prevT.player1Avatar !== String(team.player1Avatar || '') ||
          prevT.player2Avatar !== String(team.player2Avatar || '')
        : false;
      const avatarChanged = prevT
        ? prevT.avatar !== String(team.avatar || '')
        : false;
      const anyChanged = nameChanged || playersChanged || avatarChanged;
      teamChangesById[tid] = {
        nameChanged,
        playersChanged,
        avatarChanged,
        anyChanged,
      };
      if (anyChanged) {
        changedTeams.push({
          teamName: team.teamName,
          nameChanged,
          playersChanged,
          avatarChanged,
        });
      }
    });

    let bannerTone = 'gold';
    let bannerText = '';
    if (eventType === 'match_add' || eventType === 'match_edit') {
      const winnerId = placements[0] != null ? Number(placements[0]) : null;
      const winnerName =
        winnerId != null
          ? standings.find((s) => s.teamId === winnerId)?.teamName || ''
          : '';
      const topPts = updatedStage === 'warmup' ? WARMUP_POINTS[0] : STAGE2_POINTS[0];
      const actionLabel = eventType === 'match_edit' ? 'Điều chỉnh' : 'Cập nhật';
      const labelPart = matchLabel ? ` ${matchLabel}` : '';
      bannerText = winnerName
        ? `${actionLabel}${labelPart} · Top 1: ${winnerName} (+${topPts}đ)`
        : `${actionLabel}${labelPart}`;
      bannerTone = 'gold';
    } else if (eventType === 'match_delete') {
      bannerText = `Đã xóa kết quả ${matchLabel || 'ván đấu'}`;
      bannerTone = 'warn';
    } else if (eventType === 'reset') {
      bannerText = 'Đã đặt lại bảng điểm về 0';
      bannerTone = 'warn';
    } else if (eventType === 'phase_switch') {
      bannerText =
        updatedStage === 'stage2'
          ? `Chuyển sang Chặng 2 · Checkmate ${checkmateThreshold}đ`
          : 'Chuyển sang Chặng 1 · Warm up';
      bannerTone = updatedStage === 'stage2' ? 'gold' : 'jade';
    } else if (eventType === 'checkmate_threshold') {
      bannerText = `Cập nhật mốc Checkmate · ${checkmateThreshold}đ`;
      bannerTone = 'gold';
    } else if (eventType === 'teams_edit') {
      bannerTone = 'jade';
      if (changedTeams.length === 1) {
        const ct = changedTeams[0];
        if (ct.avatarChanged && !ct.nameChanged && !ct.playersChanged) {
          bannerText = `Cập nhật ảnh đội · ${ct.teamName}`;
        } else if (ct.nameChanged && !ct.avatarChanged && !ct.playersChanged) {
          bannerText = `Đổi tên đội · ${ct.teamName}`;
        } else if (ct.playersChanged && !ct.nameChanged && !ct.avatarChanged) {
          bannerText = `Cập nhật tuyển thủ · ${ct.teamName}`;
        } else {
          bannerText = `Cập nhật đội · ${ct.teamName}`;
        }
      } else if (changedTeams.length > 1) {
        bannerText = `Cập nhật thông tin ${changedTeams.length} đội thi đấu`;
      } else {
        bannerText = 'Đã đồng bộ danh sách 4 đội';
      }
    } else if (eventType === 'backup_restore') {
      bannerText = 'Đã khôi phục dữ liệu từ bản sao lưu';
      bannerTone = 'jade';
    } else if (eventType === 'normalize_teams') {
      bannerText = 'Đã chuẩn hóa danh sách 4 đội thi đấu';
      bannerTone = 'jade';
    } else if (eventType === 'undo') {
      bannerText = matchLabel
        ? `Hoàn tác · ${matchLabel}`
        : 'Đã hoàn tác thao tác gần nhất';
      bannerTone = 'warn';
    }

    if (stagePhase === 'settled') {
      scoreRevealSeqRef.current += 1;
      const seq = scoreRevealSeqRef.current;
      const isRemote = !isNewEvent || evt.clientId !== getSyncClientId();
      const triggeredMajorCue =
        (currentChampionId && currentChampionId !== prev.championId) ||
        (!currentChampionId &&
          standings.some(
            (s) =>
              s.isCheckmate &&
              !s.isChampion &&
              !prev.checkmateIds?.has(s.teamId)
          ));

      setScoreReveal({
        seq,
        type: eventType,
        stage: updatedStage,
        matchLabel,
        deltasByTeam,
        teamChangesById,
        bannerText,
        bannerTone,
        isRemote,
      });

      if (isRemote && soundEnabled && !triggeredMajorCue) {
        if (eventType === 'match_add' || eventType === 'match_edit') {
          playSoundCue('save', audioCtxRef);
        } else if (
          eventType === 'match_delete' ||
          eventType === 'reset' ||
          eventType === 'undo'
        ) {
          playSoundCue('delete', audioCtxRef);
        } else if (
          eventType === 'phase_switch' ||
          eventType === 'checkmate_threshold' ||
          eventType === 'teams_edit' ||
          eventType === 'backup_restore' ||
          eventType === 'normalize_teams'
        ) {
          playSoundCue('soft', audioCtxRef);
        }
      }

      window.clearTimeout(scoreRevealTimerRef.current);
      scoreRevealTimerRef.current = window.setTimeout(() => {
        setScoreReveal(null);
      }, 3200);
    }

    prevScoreSnapshotRef.current = nextSnapshot;
  }, [
    tournamentData,
    teams,
    standings,
    championEntry,
    warmupMatches,
    stage2Matches,
    phase,
    checkmateThreshold,
    stagePhase,
    soundEnabled,
  ]);

  useEffect(() => {
    if (!checkmateAlert) return undefined;
    const timer = window.setTimeout(() => setCheckmateAlert(null), 5000);
    return () => window.clearTimeout(timer);
  }, [checkmateAlert]);

  useEffect(() => {
    if (activeMemeRank === null) return undefined;
    const timer = window.setTimeout(() => setActiveMemeRank(null), 3000);
    const handlePointerDown = (event) => {
      if (
        event.target instanceof Element &&
        !event.target.closest('.lb-total--meme')
      ) {
        setActiveMemeRank(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [activeMemeRank]);

  useEffect(() => {
    const hasOverlay =
      drawerPresence.mounted ||
      loginPresence.mounted ||
      undoPresence.mounted ||
      champPresence.mounted;
    document.documentElement.classList.toggle('lb-overlay-open', hasOverlay);
    document.body.classList.toggle('lb-overlay-open', hasOverlay);
    return () => {
      document.documentElement.classList.remove('lb-overlay-open');
      document.body.classList.remove('lb-overlay-open');
    };
  }, [
    drawerPresence.mounted,
    loginPresence.mounted,
    undoPresence.mounted,
    champPresence.mounted,
  ]);

  useEffect(() => {
    if (!drawerOpen && !loginModalOpen && !undoModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (undoModalOpen) {
        setUndoModalOpen(false);
        return;
      }
      if (drawerOpen) setDrawerOpen(false);
      if (loginModalOpen) {
        setLoginModalOpen(false);
        setAuthError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, loginModalOpen, undoModalOpen]);

  const showToast = useCallback((type, text) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const cloneSafe = (val) => JSON.parse(JSON.stringify(val));

  const captureUndoEntry = useCallback((sourceData, scope, label) => {
    if (!sourceData || !scope) return null;
    let snapshot = null;
    if (scope === 'scores') {
      snapshot = {
        phase: sourceData.phase === 'stage2' ? 'stage2' : 'warmup',
        warmupMatches: cloneSafe(Array.isArray(sourceData.warmupMatches) ? sourceData.warmupMatches : []),
        stage2Matches: cloneSafe(Array.isArray(sourceData.stage2Matches) ? sourceData.stage2Matches : []),
      };
    } else if (scope === 'teams') {
      snapshot = {
        teams: cloneSafe(Array.isArray(sourceData.teams) ? sourceData.teams : []),
        players: cloneSafe(Array.isArray(sourceData.players) ? sourceData.players : []),
        gachaPlayers: Array.isArray(sourceData.gachaState?.players)
          ? cloneSafe(sourceData.gachaState.players)
          : null,
      };
    } else if (scope === 'normalize') {
      snapshot = {
        phase: sourceData.phase === 'stage2' ? 'stage2' : 'warmup',
        warmupMatches: cloneSafe(Array.isArray(sourceData.warmupMatches) ? sourceData.warmupMatches : []),
        stage2Matches: cloneSafe(Array.isArray(sourceData.stage2Matches) ? sourceData.stage2Matches : []),
        teams: cloneSafe(Array.isArray(sourceData.teams) ? sourceData.teams : []),
        players: cloneSafe(Array.isArray(sourceData.players) ? sourceData.players : []),
        gachaPlayers: Array.isArray(sourceData.gachaState?.players)
          ? cloneSafe(sourceData.gachaState.players)
          : null,
      };
    } else if (scope === 'rules') {
      snapshot = {
        checkmateThreshold: normalizeCheckmateThreshold(sourceData.checkmateThreshold),
      };
    } else if (scope === 'full') {
      snapshot = {
        phase: sourceData.phase === 'stage2' ? 'stage2' : 'warmup',
        checkmateThreshold: normalizeCheckmateThreshold(sourceData.checkmateThreshold),
        warmupMatches: cloneSafe(Array.isArray(sourceData.warmupMatches) ? sourceData.warmupMatches : []),
        stage2Matches: cloneSafe(Array.isArray(sourceData.stage2Matches) ? sourceData.stage2Matches : []),
        teams: cloneSafe(Array.isArray(sourceData.teams) ? sourceData.teams : []),
        players: cloneSafe(Array.isArray(sourceData.players) ? sourceData.players : []),
        gachaState: sourceData.gachaState ? cloneSafe(sourceData.gachaState) : null,
        wheelState: sourceData.wheelState ? cloneSafe(sourceData.wheelState) : null,
      };
    }
    if (!snapshot) return null;
    return {
      id: `undo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      scope,
      snapshot,
    };
  }, []);

  const persistData = useCallback(
    async (nextPartial, successText, undoMeta = null) => {
      if (!isAdmin || !tournamentData) return false;
      const undoEntry =
        undoMeta && !undoMeta.skipUndo
          ? captureUndoEntry(tournamentData, undoMeta.scope, undoMeta.label)
          : null;
      setSaving(true);
      try {
        const payload = {
          ...tournamentData,
          ...nextPartial,
        };
        if (
          !nextPartial.teams &&
          tournamentData.teams?.length !== defaultTeams.length
        ) {
          payload.teams = teams;
        }
        await saveTournamentData(payload);
        if (undoEntry) {
          setUndoStack((prev) => [...prev, undoEntry].slice(-15));
        }
        if (successText) showToast('success', successText);
        return true;
      } catch (err) {
        showToast('error', err?.message || 'Không thể lưu dữ liệu.');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [isAdmin, tournamentData, teams, showToast, captureUndoEntry]
  );

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInAdmin(pinInput);
      setIsAdmin(true);
      setPinInput('');
      setLoginModalOpen(false);
      setDrawerOpen(true);
    } catch (err) {
      setAuthError(err?.message || 'Đăng nhập thất bại.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleTeamPlacement = (teamId) => {
    const idNum = Number(teamId);
    setPlacementsDraft((prev) => {
      const existingIdx = prev.indexOf(idNum);
      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = null;
        return next;
      }
      const emptyIdx = prev.indexOf(null);
      if (emptyIdx === -1) return prev;
      const next = [...prev];
      next[emptyIdx] = idNum;
      return next;
    });
  };

  const handlePlacementSelect = (posIndex, value) => {
    const parsed = value === '' ? null : Number(value);
    setPlacementsDraft((prev) => {
      const next = [...prev];
      if (parsed !== null) {
        const dupIdx = next.indexOf(parsed);
        if (dupIdx !== -1 && dupIdx !== posIndex) {
          next[dupIdx] = next[posIndex];
        }
      }
      next[posIndex] = parsed;
      return next;
    });
  };

  const buildScoreEvent = (type, stage, matchNumber, label, placements = []) => ({
    id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    stage,
    matchNumber,
    label,
    placements,
    updatedAt: new Date().toISOString(),
    clientId: getSyncClientId(),
  });

  const handleSaveMatch = async (event) => {
    event.preventDefault();
    const validIds = teams.map((t) => t.id);
    const check = validateMatchPlacements(placementsDraft, validIds);
    if (!check.valid) {
      showToast('error', check.error);
      return;
    }

    const normalizedPlacements = placementsDraft.map(Number);
    const targetStage = editingMatch ? editingMatch.stage : entryStage;

    if (targetStage === 'warmup') {
      const nextWarmup = [...warmupMatches];
      if (editingMatch) {
        nextWarmup[editingMatch.index] = { placements: normalizedPlacements };
      } else {
        nextWarmup.push({ placements: normalizedPlacements });
      }
      const nextPhase =
        nextWarmup.length >= WARMUP_MATCH_COUNT ? 'stage2' : phase;
      const matchNumber = editingMatch ? editingMatch.index + 1 : nextWarmup.length;
      const label = `V${matchNumber}`;

      const ok = await persistData(
        {
          warmupMatches: nextWarmup,
          phase: nextPhase,
          lastScoreEvent: buildScoreEvent(
            editingMatch ? 'match_edit' : 'match_add',
            'warmup',
            matchNumber,
            label,
            normalizedPlacements
          ),
        },
        editingMatch
          ? `Đã cập nhật Ván ${editingMatch.index + 1} (Warm up).`
          : `Đã lưu kết quả Ván ${nextWarmup.length} (Warm up).`,
        {
          scope: 'scores',
          label: editingMatch ? `Sửa ${label}` : `Lưu ${label}`,
        }
      );
      if (ok) {
        if (soundEnabled) playSoundCue('save', audioCtxRef);
        setPlacementsDraft([null, null, null, null]);
        setEditingMatch(null);
        if (
          typeof window !== 'undefined' &&
          window.matchMedia?.('(max-width: 960px)')?.matches
        ) {
          setDrawerOpen(false);
        }
      }
      return;
    }

    const nextStage2 = [...stage2Matches];
    if (editingMatch) {
      nextStage2[editingMatch.index] = { placements: normalizedPlacements };
    } else {
      nextStage2.push({ placements: normalizedPlacements });
    }
    const matchNumber = editingMatch ? editingMatch.index + 1 : nextStage2.length;
    const label = `V${WARMUP_MATCH_COUNT + matchNumber}`;

    const ok = await persistData(
      {
        stage2Matches: nextStage2,
        phase: 'stage2',
        lastScoreEvent: buildScoreEvent(
          editingMatch ? 'match_edit' : 'match_add',
          'stage2',
          matchNumber,
          label,
          normalizedPlacements
        ),
      },
      editingMatch
        ? `Đã cập nhật Ván ${WARMUP_MATCH_COUNT + editingMatch.index + 1} (Chặng 2).`
        : `Đã lưu kết quả Ván ${WARMUP_MATCH_COUNT + nextStage2.length} (Chặng 2).`,
      {
        scope: 'scores',
        label: editingMatch ? `Sửa ${label}` : `Lưu ${label}`,
      }
    );
    if (ok) {
      if (soundEnabled) playSoundCue('save', audioCtxRef);
      setPlacementsDraft([null, null, null, null]);
      setEditingMatch(null);
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(max-width: 960px)')?.matches
      ) {
        setDrawerOpen(false);
      }
    }
  };

  const handleStartEditMatch = (stage, index) => {
    const source = stage === 'warmup' ? warmupMatches : stage2Matches;
    const raw = source[index];
    const arr = Array.isArray(raw) ? raw : raw?.placements || [];
    setEditingMatch({ stage, index });
    setEntryStage(stage);
    setPlacementsDraft([
      arr[0] != null ? Number(arr[0]) : null,
      arr[1] != null ? Number(arr[1]) : null,
      arr[2] != null ? Number(arr[2]) : null,
      arr[3] != null ? Number(arr[3]) : null,
    ]);
  };

  const handleDeleteMatch = async (stage, index) => {
    if (stage === 'warmup') {
      const nextWarmup = warmupMatches.filter((_, i) => i !== index);
      const nextPhase =
        stage2Matches.length === 0 && nextWarmup.length < WARMUP_MATCH_COUNT
          ? 'warmup'
          : phase;
      await persistData(
        {
          warmupMatches: nextWarmup,
          phase: nextPhase,
          lastScoreEvent: buildScoreEvent(
            'match_delete',
            'warmup',
            index + 1,
            `V${index + 1}`,
            []
          ),
        },
        `Đã xóa Ván ${index + 1} (Warm up).`,
        {
          scope: 'scores',
          label: `Xóa V${index + 1}`,
        }
      );
    } else {
      const nextStage2 = stage2Matches.filter((_, i) => i !== index);
      await persistData(
        {
          stage2Matches: nextStage2,
          lastScoreEvent: buildScoreEvent(
            'match_delete',
            'stage2',
            index + 1,
            `V${WARMUP_MATCH_COUNT + index + 1}`,
            []
          ),
        },
        `Đã xóa Ván ${WARMUP_MATCH_COUNT + index + 1} (Chặng 2).`,
        {
          scope: 'scores',
          label: `Xóa V${WARMUP_MATCH_COUNT + index + 1}`,
        }
      );
    }
    if (editingMatch?.stage === stage && editingMatch?.index === index) {
      setEditingMatch(null);
      setPlacementsDraft([null, null, null, null]);
    }
    setPendingDelete(null);
  };

  const handlePhaseSwitch = async (nextPhase) => {
    await persistData(
      {
        phase: nextPhase,
        lastScoreEvent: buildScoreEvent(
          'phase_switch',
          nextPhase,
          null,
          nextPhase === 'stage2' ? 'Chặng 2' : 'Chặng 1',
          []
        ),
      },
      nextPhase === 'stage2'
        ? `Đã chuyển hiển thị sang Chặng 2 · Checkmate ${checkmateThreshold}đ.`
        : 'Đã chuyển hiển thị về Chặng 1 · Warm up.',
      {
        scope: 'scores',
        label: nextPhase === 'stage2' ? 'Chuyển Chặng 2' : 'Chuyển Chặng 1',
      }
    );
  };

  const handleSaveCheckmateThreshold = async (event, overrideValue = null) => {
    event?.preventDefault?.();
    const rawValue = overrideValue !== null ? overrideValue : checkmateDraft;
    const numeric = Number(rawValue);
    if (
      String(rawValue).trim() === '' ||
      !Number.isInteger(numeric) ||
      numeric < MIN_CHECKMATE_THRESHOLD ||
      numeric > MAX_CHECKMATE_THRESHOLD
    ) {
      showToast(
        'error',
        `Mốc Checkmate phải là số nguyên từ ${MIN_CHECKMATE_THRESHOLD} đến ${MAX_CHECKMATE_THRESHOLD} điểm.`
      );
      return;
    }

    const nextThreshold = normalizeCheckmateThreshold(numeric);
    if (nextThreshold === checkmateThreshold) {
      showToast('success', `Mốc Checkmate hiện tại đã là ${nextThreshold}đ.`);
      return;
    }

    const prevStandings = standings;
    const nextStandings = calculateStandings(
      teams,
      warmupMatches,
      stage2Matches,
      phase,
      nextThreshold
    );
    const prevChampId = prevStandings.find((s) => s.isChampion)?.teamId ?? null;
    const nextChampId = nextStandings.find((s) => s.isChampion)?.teamId ?? null;
    const prevCmIds = new Set(
      prevStandings.filter((s) => s.isCheckmate && !s.isChampion).map((s) => s.teamId)
    );
    const triggersMajorCue =
      (nextChampId && nextChampId !== prevChampId) ||
      (!nextChampId &&
        nextStandings.some(
          (s) => s.isCheckmate && !s.isChampion && !prevCmIds.has(s.teamId)
        ));

    const minGames = estimateMinGamesForCheckmate(nextThreshold);
    const ok = await persistData(
      {
        checkmateThreshold: nextThreshold,
        lastScoreEvent: buildScoreEvent(
          'checkmate_threshold',
          phase === 'stage2' ? 'stage2' : 'warmup',
          null,
          `${nextThreshold}đ`,
          []
        ),
      },
      `Đã cập nhật mốc Checkmate thành ${nextThreshold}đ (tối thiểu ${minGames} ván).`,
      {
        scope: 'rules',
        label: `Mốc Checkmate ${nextThreshold}đ`,
      }
    );
    if (ok) {
      setCheckmateDraft(String(nextThreshold));
      if (soundEnabled && !triggersMajorCue) {
        playSoundCue('soft', audioCtxRef);
      }
    }
  };

  const handleTeamAvatarUpload = async (teamIndex, field, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setTeamsDraft((prev) =>
        prev.map((item, i) => (i === teamIndex ? { ...item, [field]: dataUrl } : item))
      );
      showToast('success', 'Đã tải ảnh lên. Bấm "Lưu 4 đội" để cập nhật.');
    } catch (error) {
      showToast('error', error?.message || 'Không thể xử lý ảnh đại diện.');
    }
  };

  const handleClearTeamAvatar = (teamIndex, field) => {
    setTeamsDraft((prev) =>
      prev.map((item, i) => (i === teamIndex ? { ...item, [field]: null } : item))
    );
  };

  const handleSaveTeams = async (event) => {
    event.preventDefault();
    const cleaned = teamsDraft.map((t, idx) => {
      const { mascotId: _ignoredMascot, ...rest } = t || {};
      return {
        ...rest,
        id: Number(rest.id ?? idx + 1),
        teamName: String(rest.teamName || `Đội ${idx + 1}`).trim(),
        player1: String(rest.player1 || 'Tuyển thủ 1').trim(),
        player2: String(rest.player2 || 'Tuyển thủ 2').trim(),
        avatar: normalizeAvatarValue(rest.avatar),
        player1Avatar: normalizeAvatarValue(rest.player1Avatar),
        player2Avatar: normalizeAvatarValue(rest.player2Avatar),
      };
    });

    // Đồng bộ tên tuyển thủ sang danh sách vòng quay nếu khớp id slot (1..8) mà giữ nguyên spinLeft
    const existingPlayers = Array.isArray(tournamentData?.players)
      ? tournamentData.players
      : [];
    const updatedPlayers = existingPlayers.map((player) => {
      const teamIdx = cleaned.findIndex((t) => Number(t.id) === Number(player.teamId));
      if (teamIdx === -1) return player;
      const team = cleaned[teamIdx];
      const expectedSlot1 = teamIdx * 2 + 1;
      const expectedSlot2 = teamIdx * 2 + 2;
      if (Number(player.id) === expectedSlot1) {
        return { ...player, name: team.player1, teamName: team.teamName, avatar: team.player1Avatar || null };
      }
      if (Number(player.id) === expectedSlot2) {
        return { ...player, name: team.player2, teamName: team.teamName, avatar: team.player2Avatar || null };
      }
      return { ...player, teamName: team.teamName };
    });

    // Đồng bộ tên tuyển thủ, tên đội & ảnh đại diện sang danh sách trang Rút thăm (giữ nguyên id & rank)
    const prevTeams = Array.isArray(teams) ? teams : [];
    const existingGachaPlayers = Array.isArray(tournamentData?.gachaState?.players)
      ? tournamentData.gachaState.players
      : [];
    const updatedGachaPlayers =
      existingGachaPlayers.length === 0
        ? buildGachaPlayersFromTeams(cleaned)
        : existingGachaPlayers.map((p) => ({ ...p }));
    const claimedGachaIndices = new Set();
    if (existingGachaPlayers.length > 0) {
      cleaned.forEach((team, teamIdx) => {
        const prevTeam = prevTeams.find((pt) => Number(pt.id) === Number(team.id));
        const oldP1 = String(prevTeam?.player1 || '').trim().toLowerCase();
        const oldP2 = String(prevTeam?.player2 || '').trim().toLowerCase();
        const slot1Id = `p${teamIdx * 2 + 1}`;
        const slot2Id = `p${teamIdx * 2 + 2}`;

        const memberIndices = [];
        updatedGachaPlayers.forEach((p, idx) => {
          if (
            !claimedGachaIndices.has(idx) &&
            p?.teamId != null &&
            Number(p.teamId) === Number(team.id)
          ) {
            memberIndices.push(idx);
          }
        });
        if (memberIndices.length < 2) {
          updatedGachaPlayers.forEach((p, idx) => {
            if (
              !claimedGachaIndices.has(idx) &&
              !memberIndices.includes(idx) &&
              (p?.id === slot1Id || p?.id === slot2Id)
            ) {
              memberIndices.push(idx);
            }
          });
        }

        let idx1 = memberIndices.find(
          (i) => oldP1 !== '' && String(updatedGachaPlayers[i].name || '').trim().toLowerCase() === oldP1
        );
        let idx2 = memberIndices.find(
          (i) =>
            i !== idx1 &&
            oldP2 !== '' &&
            String(updatedGachaPlayers[i].name || '').trim().toLowerCase() === oldP2
        );
        if (idx1 === undefined) {
          idx1 = memberIndices.find((i) => i !== idx2 && updatedGachaPlayers[i].id === slot1Id);
        }
        if (idx2 === undefined) {
          idx2 = memberIndices.find((i) => i !== idx1 && updatedGachaPlayers[i].id === slot2Id);
        }
        if (idx1 === undefined) {
          idx1 = memberIndices.find((i) => i !== idx2);
        }
        if (idx2 === undefined) {
          idx2 = memberIndices.find((i) => i !== idx1);
        }

        if (idx1 !== undefined) {
          claimedGachaIndices.add(idx1);
          const { mascotId: _ignoredMascot1, ...rest1 } = updatedGachaPlayers[idx1] || {};
          updatedGachaPlayers[idx1] = {
            ...rest1,
            name: team.player1,
            teamId: team.id,
            teamName: team.teamName,
            avatar: normalizeAvatarValue(team.player1Avatar),
          };
        }
        if (idx2 !== undefined) {
          claimedGachaIndices.add(idx2);
          const { mascotId: _ignoredMascot2, ...rest2 } = updatedGachaPlayers[idx2] || {};
          updatedGachaPlayers[idx2] = {
            ...rest2,
            name: team.player2,
            teamId: team.id,
            teamName: team.teamName,
            avatar: normalizeAvatarValue(team.player2Avatar),
          };
        }
      });
    }

    await persistData(
      {
        teams: cleaned,
        players: updatedPlayers,
        ...(tournamentData?.gachaState
          ? {
              gachaState: {
                ...tournamentData.gachaState,
                players: updatedGachaPlayers,
              },
            }
          : {}),
        lastScoreEvent: buildScoreEvent(
          'teams_edit',
          phase === 'stage2' ? 'stage2' : 'warmup',
          null,
          'Đội thi đấu',
          []
        ),
      },
      'Đã lưu 4 đội & đồng bộ sang trang Rút thăm.',
      {
        scope: 'teams',
        label: 'Cập nhật 4 đội',
      }
    );
  };

  const handleNormalizeFourTeams = async () => {
    const freshFour = defaultTeams.map((t) => ({
      ...t,
      avatar: null,
      player1Avatar: null,
      player2Avatar: null,
    }));
    const existingPlayers = Array.isArray(tournamentData?.players)
      ? tournamentData.players
      : [];
    const syncedPlayers = existingPlayers.map((player) => {
      const teamIdx = freshFour.findIndex((t) => Number(t.id) === Number(player.teamId));
      if (teamIdx === -1) return player;
      const team = freshFour[teamIdx];
      if (Number(player.id) === teamIdx * 2 + 1) {
        return { ...player, name: team.player1, teamName: team.teamName, avatar: null };
      }
      if (Number(player.id) === teamIdx * 2 + 2) {
        return { ...player, name: team.player2, teamName: team.teamName, avatar: null };
      }
      return { ...player, teamName: team.teamName };
    });
    setTeamsDraft(freshFour);
    await persistData(
      {
        teams: freshFour,
        players: syncedPlayers,
        ...(tournamentData?.gachaState
          ? {
              gachaState: {
                ...tournamentData.gachaState,
                players: buildGachaPlayersFromTeams(freshFour),
              },
            }
          : {}),
        warmupMatches: [],
        stage2Matches: [],
        phase: 'warmup',
        lastScoreEvent: buildScoreEvent(
          'normalize_teams',
          'warmup',
          null,
          'Chuẩn hóa 4 đội',
          []
        ),
      },
      'Đã chuẩn hóa danh sách về 4 đội – 8 người chơi.',
      {
        scope: 'normalize',
        label: 'Chuẩn hóa 4 đội',
      }
    );
  };

  const handleResetScoresOnly = async () => {
    await persistData(
      {
        phase: 'warmup',
        warmupMatches: [],
        stage2Matches: [],
        lastScoreEvent: buildScoreEvent('reset', 'warmup', null, 'Reset', []),
      },
      'Đã xóa toàn bộ ván đấu & điểm về 0.',
      {
        scope: 'scores',
        label: 'Reset bảng điểm',
      }
    );
    setConfirmResetOpen(false);
    setEditingMatch(null);
    setPlacementsDraft([null, null, null, null]);
  };

  const handleImportBackup = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseBackupJsonFile(file);
      const prevUndoEntry = captureUndoEntry(tournamentData, 'full', 'Nhập Backup');
      await saveTournamentData({
        ...parsed,
        lastScoreEvent: buildScoreEvent(
          'backup_restore',
          parsed.phase === 'stage2' ? 'stage2' : 'warmup',
          null,
          'Backup',
          []
        ),
      });
      if (prevUndoEntry) {
        setUndoStack((prev) => [...prev, prevUndoEntry].slice(-15));
      }
      showToast('success', 'Đã khôi phục dữ liệu từ file backup.');
    } catch (err) {
      showToast('error', err?.message || 'File backup không hợp lệ.');
    } finally {
      event.target.value = '';
    }
  };

  const leaderboardUndoTarget = useMemo(() => {
    if (undoStack.length > 0) {
      const entry = undoStack[undoStack.length - 1];
      return {
        source: 'stack',
        entry,
        label: entry.label,
        detail: `Khôi phục trạng thái bảng điểm ngay trước thao tác "${entry.label}".`,
      };
    }
    if (stage2Matches.length > 0) {
      const label = `Ván ${WARMUP_MATCH_COUNT + stage2Matches.length} (Chặng 2)`;
      return {
        source: 'fallback_match',
        stage: 'stage2',
        index: stage2Matches.length - 1,
        label,
        detail: `Xóa kết quả ván gần nhất V${WARMUP_MATCH_COUNT + stage2Matches.length} (Chặng 2) khỏi bảng điểm.`,
      };
    }
    if (warmupMatches.length > 0) {
      const label = `Ván ${warmupMatches.length} (Warm up)`;
      return {
        source: 'fallback_match',
        stage: 'warmup',
        index: warmupMatches.length - 1,
        label,
        detail: `Xóa kết quả ván gần nhất V${warmupMatches.length} (Warm up) khỏi bảng điểm.`,
      };
    }
    return null;
  }, [undoStack, stage2Matches.length, warmupMatches.length]);

  const handleConfirmLeaderboardUndo = async () => {
    if (!isAdmin || !tournamentData || !leaderboardUndoTarget || saving) return;
    setUndoModalOpen(false);

    if (leaderboardUndoTarget.source === 'stack') {
      const { entry } = leaderboardUndoTarget;
      const snap = entry.snapshot;
      let nextPartial = {};
      if (entry.scope === 'scores') {
        nextPartial = {
          phase: snap.phase,
          warmupMatches: snap.warmupMatches,
          stage2Matches: snap.stage2Matches,
        };
      } else if (entry.scope === 'teams') {
        nextPartial = {
          teams: snap.teams,
          players: snap.players,
          ...(tournamentData.gachaState && Array.isArray(snap.gachaPlayers)
            ? {
                gachaState: {
                  ...tournamentData.gachaState,
                  players: snap.gachaPlayers,
                },
              }
            : {}),
        };
      } else if (entry.scope === 'normalize') {
        nextPartial = {
          phase: snap.phase,
          warmupMatches: snap.warmupMatches,
          stage2Matches: snap.stage2Matches,
          teams: snap.teams,
          players: snap.players,
          ...(tournamentData.gachaState && Array.isArray(snap.gachaPlayers)
            ? {
                gachaState: {
                  ...tournamentData.gachaState,
                  players: snap.gachaPlayers,
                },
              }
            : {}),
        };
      } else if (entry.scope === 'rules') {
        nextPartial = {
          checkmateThreshold: normalizeCheckmateThreshold(snap.checkmateThreshold),
        };
      } else if (entry.scope === 'full') {
        nextPartial = {
          phase: snap.phase,
          checkmateThreshold: normalizeCheckmateThreshold(snap.checkmateThreshold),
          warmupMatches: snap.warmupMatches,
          stage2Matches: snap.stage2Matches,
          teams: snap.teams,
          players: snap.players,
          ...(snap.gachaState ? { gachaState: snap.gachaState } : {}),
          ...(snap.wheelState ? { wheelState: snap.wheelState } : {}),
        };
      }

      const targetPhase = nextPartial.phase || phase;
      const ok = await persistData(
        {
          ...nextPartial,
          lastScoreEvent: buildScoreEvent(
            'undo',
            targetPhase === 'stage2' ? 'stage2' : 'warmup',
            null,
            entry.label,
            []
          ),
        },
        `Đã hoàn tác: ${entry.label}.`,
        { skipUndo: true }
      );
      if (ok) {
        setUndoStack((prev) => prev.slice(0, -1));
        setEditingMatch(null);
        setPendingDelete(null);
        if (soundEnabled) playSoundCue('delete', audioCtxRef);
      }
      return;
    }

    const { stage, index, label } = leaderboardUndoTarget;
    if (stage === 'stage2') {
      const nextStage2 = stage2Matches.filter((_, i) => i !== index);
      const ok = await persistData(
        {
          stage2Matches: nextStage2,
          lastScoreEvent: buildScoreEvent('undo', 'stage2', index + 1, label, []),
        },
        `Đã hoàn tác: ${label}.`,
        { skipUndo: true }
      );
      if (ok) {
        setEditingMatch(null);
        setPendingDelete(null);
        if (soundEnabled) playSoundCue('delete', audioCtxRef);
      }
      return;
    }

    const nextWarmup = warmupMatches.filter((_, i) => i !== index);
    const nextPhase =
      stage2Matches.length === 0 && nextWarmup.length < WARMUP_MATCH_COUNT
        ? 'warmup'
        : phase;
    const ok = await persistData(
      {
        warmupMatches: nextWarmup,
        phase: nextPhase,
        lastScoreEvent: buildScoreEvent('undo', 'warmup', index + 1, label, []),
      },
      `Đã hoàn tác: ${label}.`,
      { skipUndo: true }
    );
    if (ok) {
      setEditingMatch(null);
      setPendingDelete(null);
      if (soundEnabled) playSoundCue('delete', audioCtxRef);
    }
  };

  const nextWarmupNumber = warmupMatches.length + 1;
  const nextStage2Number = WARMUP_MATCH_COUNT + stage2Matches.length + 1;
  const currentPointsScale = entryStage === 'warmup' ? WARMUP_POINTS : STAGE2_POINTS;
  const warmupSlotsCount = Math.max(WARMUP_MATCH_COUNT, warmupMatches.length);
  const stage2SlotsCount = Math.max(
    5,
    stage2Matches.length + (championEntry ? 0 : 1)
  );
  const hasWarmupPlayed = warmupMatches.length > 0;
  const hasChampion = Boolean(championEntry);
  const autoStage =
    phase === 'stage2' || stage2Matches.length > 0 || warmupMatches.length >= WARMUP_MATCH_COUNT
      ? 'stage2'
      : 'warmup';
  const activeBoardTab = viewStage ?? autoStage;
  const isStage1Tab = activeBoardTab === 'warmup';

  useEffect(() => {
    if (!scoreReveal?.matchLabel || scoreReveal.stage !== activeBoardTab) {
      return undefined;
    }
    const boardEl = boardRef.current;
    if (!boardEl) return undefined;
    const rafId = window.requestAnimationFrame(() => {
      const strips = boardEl.querySelectorAll('.lb-row .lb-flat-cols');
      const behavior = isReducedMotionPreferred() ? 'auto' : 'smooth';
      strips.forEach((strip) => {
        if (strip.scrollWidth <= strip.clientWidth + 2) return;
        const cell = strip.querySelector(`[data-round="${scoreReveal.matchLabel}"]`);
        if (!cell) return;
        const stripRect = strip.getBoundingClientRect();
        const cellRect = cell.getBoundingClientRect();
        const targetLeft =
          strip.scrollLeft +
          (cellRect.left - stripRect.left) -
          Math.max(0, (strip.clientWidth - cellRect.width) / 2);
        strip.scrollTo({ left: Math.max(0, targetLeft), behavior });
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [scoreReveal, activeBoardTab]);

  useEffect(() => {
    setActiveMemeRank(null);
  }, [activeBoardTab]);

  useEffect(() => {
    const prev = prevBoardTabRef.current;
    prevBoardTabRef.current = activeBoardTab;
    if (!prev || prev === activeBoardTab) return;
    const dir = activeBoardTab === 'stage2' ? 'fwd' : 'bwd';
    setStageTransition((s) => ({ seq: s.seq + 1, dir }));
  }, [activeBoardTab]);

  const handleSelectStage = useCallback(
    (nextStage) => {
      if (nextStage === activeBoardTab) return;
      setViewStage(nextStage);
    },
    [activeBoardTab]
  );

  const boardRows = useMemo(
    () =>
      isStage1Tab
        ? [...standings].sort((a, b) => a.warmupRank - b.warmupRank)
        : standings,
    [standings, isStage1Tab]
  );
  const celebratedTeam = championEntry || standings[0] || null;
  const rowOrderSignature = boardRows.map((r) => r.teamId).join(',');

  useLayoutEffect(() => {
    const nodes = rowNodesRef.current;
    const nextTops = new Map();
    nodes.forEach((el, id) => {
      if (el) nextTops.set(id, el.offsetTop);
    });

    const canFlip =
      stagePhase === 'settled' &&
      !isReducedMotionPreferred() &&
      prevOrderRef.current !== '' &&
      prevOrderRef.current !== rowOrderSignature;

    if (canFlip) {
      nodes.forEach((el, id) => {
        if (!el) return;
        const prevTop = prevRowTopsRef.current.get(id);
        const nextTop = nextTops.get(id);
        if (prevTop === undefined || nextTop === undefined) return;

        const existing = flipCleanupRef.current.get(id);
        if (existing) {
          existing();
          flipCleanupRef.current.delete(id);
        }

        const dy = prevTop - nextTop;
        if (Math.abs(dy) <= 1) return;

        el.classList.remove('is-rank-up', 'is-rank-down');
        el.style.transition = 'none';
        el.style.transform = `translate3d(0, ${dy}px, 0)`;
        el.getBoundingClientRect();

        if (dy > 2) {
          el.classList.add('is-rank-up');
        } else if (dy < -2) {
          el.classList.add('is-rank-down');
        }

        el.style.transition = 'transform 660ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translate3d(0, 0, 0)';

        let cleaned = false;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          el.style.transition = '';
          el.style.transform = '';
          el.classList.remove('is-rank-up', 'is-rank-down');
          el.removeEventListener('transitionend', onEnd);
          window.clearTimeout(fallbackTimer);
          flipCleanupRef.current.delete(id);
        };
        const onEnd = (e) => {
          if (e.target === el && e.propertyName === 'transform') cleanup();
        };
        el.addEventListener('transitionend', onEnd);
        const fallbackTimer = window.setTimeout(cleanup, 740);
        flipCleanupRef.current.set(id, cleanup);
      });
    }

    prevRowTopsRef.current = nextTops;
    prevOrderRef.current = rowOrderSignature;
  }, [rowOrderSignature, stagePhase, isStage1Tab]);

  const stagePhaseClass =
    stagePhase === 'waiting'
      ? 'is-preload'
      : stagePhase === 'entering'
        ? 'is-entering'
        : 'is-settled';
  const wipeDirClass =
    stageTransition.seq > 0
      ? stageTransition.dir === 'fwd'
        ? 'lb-stage-wipe--fwd'
        : 'lb-stage-wipe--bwd'
      : '';
  const wipeKey = `${activeBoardTab}-${stageTransition.seq}`;

  const toastAlert = checkmateAlert ?? lastCheckmateAlertRef.current;
  const syncLabel =
    syncStatus.state === 'live'
      ? 'LIVE · Cloud'
      : syncStatus.state === 'reconnecting'
        ? 'Đang kết nối lại...'
        : syncStatus.state === 'offline'
          ? 'Ngoại tuyến'
          : 'LIVE · Local';
  const isBoardScoreUpdating = Boolean(
    scoreReveal && (scoreReveal.type === 'match_add' || scoreReveal.type === 'match_edit')
  );
  const isBoardScoreDeleting = Boolean(
    scoreReveal &&
      (scoreReveal.type === 'match_delete' ||
        scoreReveal.type === 'reset' ||
        scoreReveal.type === 'undo')
  );
  const isBoardTeamsUpdating = Boolean(scoreReveal && scoreReveal.type === 'teams_edit');
  const isBoardPhaseSwitching = Boolean(scoreReveal && scoreReveal.type === 'phase_switch');
  const isBoardRefreshing = Boolean(
    scoreReveal &&
      (scoreReveal.type === 'backup_restore' ||
        scoreReveal.type === 'normalize_teams' ||
        scoreReveal.type === 'checkmate_threshold')
  );
  const isRevealForCurrentTab = Boolean(
    scoreReveal && scoreReveal.stage === activeBoardTab
  );

  return (
    <section className={`lb ${stagePhaseClass}`}>
      {preloaderPhase !== 'gone' && (
        <LeaderboardPreloader progress={preloaderProgress} phase={preloaderPhase} />
      )}
      <svg width="0" height="0" className="lb-svg-defs" aria-hidden="true">
        <defs>
          <linearGradient id="lb-grad-r1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff0b8" />
            <stop offset="100%" stopColor="#f5cb6c" />
          </linearGradient>
          <linearGradient id="lb-grad-r2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c8fff4" />
            <stop offset="100%" stopColor="#2cb59d" />
          </linearGradient>
          <linearGradient id="lb-grad-r3" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e4ac84" />
            <stop offset="100%" stopColor="#944d24" />
          </linearGradient>
          <linearGradient id="lb-grad-r4" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7be3ce" />
            <stop offset="100%" stopColor="#327a6d" />
          </linearGradient>
          <linearGradient id="lb-grad-cm" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffe296" />
            <stop offset="50%" stopColor="#ff6b4a" />
            <stop offset="100%" stopColor="#c73220" />
          </linearGradient>
          <linearGradient id="lb-grad-champ" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fffdf4" />
            <stop offset="55%" stopColor="#f5cb6c" />
            <stop offset="100%" stopColor="#e04d34" />
          </linearGradient>
        </defs>
      </svg>

      {/* Stage Backdrop: Bright TFT Gufeng Lantern Festival + Vignette + Warm Glow */}
      <div className="lb-bg" aria-hidden="true">
        <img className="lb-bg-arena" src="/landing/img/leaderboard/arena-stage-bg.jpeg" alt="" />
        <div className="lb-bg-v" />
        <div className="lb-bg-h" />
        <div className="lb-bg-glow" />
        <svg className="lb-corner lb-corner--tl" viewBox="0 0 48 48" fill="none">
          <path d="M2 24V6C2 3.8 3.8 2 6 2H24M10 10H18M10 10V18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        <svg className="lb-corner lb-corner--tr" viewBox="0 0 48 48" fill="none">
          <path d="M2 24V6C2 3.8 3.8 2 6 2H24M10 10H18M10 10V18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        <svg className="lb-corner lb-corner--bl" viewBox="0 0 48 48" fill="none">
          <path d="M2 24V6C2 3.8 3.8 2 6 2H24M10 10H18M10 10V18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        <svg className="lb-corner lb-corner--br" viewBox="0 0 48 48" fill="none">
          <path d="M2 24V6C2 3.8 3.8 2 6 2H24M10 10H18M10 10V18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </div>

      {/* Checkmate Toast Notification */}
      {toastPresence.mounted && toastAlert?.text && (
        <div
          className={`lb-toast${toastPresence.closing ? ' is-closing' : ''}`}
          role="status"
          aria-live="polite"
        >
          <div className="lb-toast-inner">
            <Flame aria-hidden="true" />
            <span>
              {toastAlert.text} vừa mở khóa Checkmate {toastAlert.threshold ?? checkmateThreshold}đ!
            </span>
          </div>
        </div>
      )}

      {/* Real-time Score Update Broadcast Banner */}
      {updateBannerPresence.mounted && lastBannerRef.current?.bannerText && (
        <div
          key={`update-banner-${lastBannerRef.current.seq}`}
          className={`lb-update-banner lb-update-banner--${lastBannerRef.current.bannerTone || 'gold'}${
            updateBannerPresence.closing ? ' is-closing' : ''
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="lb-update-banner-inner">
            <span className="lb-update-banner-dot" aria-hidden="true" />
            <Sparkles aria-hidden="true" />
            <span>{lastBannerRef.current.bannerText}</span>
          </div>
        </div>
      )}

      {/* Top Floating Bar */}
      <header className="lb-top">
        <div className="lb-top-left">
          <div
            className={`lb-sync-pill is-${syncStatus.state}${syncPulse ? ' is-pulse' : ''}`}
            role="status"
            aria-live="polite"
            title={
              syncStatus.mode === 'firebase'
                ? 'Đồng bộ trực tiếp qua Firebase Realtime Database'
                : 'Đồng bộ trực tiếp giữa các tab (Local Demo)'
            }
          >
            <span className="lb-sync-dot" aria-hidden="true" />
            <span className="lb-sync-label">{syncLabel}</span>
          </div>
        </div>

        <div className="lb-top-right">
          {isAdmin && (
            <button
              type="button"
              disabled={!leaderboardUndoTarget || saving}
              onClick={() => setUndoModalOpen(true)}
              aria-label="Hoàn tác thao tác vừa rồi"
              title={
                leaderboardUndoTarget
                  ? `Hoàn tác: ${leaderboardUndoTarget.label}`
                  : 'Chưa có thao tác để hoàn tác'
              }
              className="lb-icon-btn disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Undo2 aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? 'Tắt âm thanh sân khấu' : 'Bật âm thanh sân khấu'}
            title={soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
            className="lb-icon-btn"
          >
            {soundEnabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => (isAdmin ? setDrawerOpen(true) : setLoginModalOpen(true))}
            aria-label={isAdmin ? 'Mở điều khiển Ban Tổ Chức' : 'Mở cổng Ban Tổ Chức'}
            data-tooltip={isAdmin ? 'Điều khiển BTC' : 'Cổng BTC'}
            className={`lb-icon-btn lb-icon-btn--btc${isAdmin ? ' is-active' : ''}`}
          >
            <Settings2 aria-hidden="true" />
            {isAdmin && <span className="lb-btc-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Main Stage Content */}
      <main className="lb-stage-main">
        {/* Stage Hero */}
        <section className="lb-hero">
          <div className="lb-hero-row">
            <h1 className="lb-headline">Thịnh Yến Hợp Bích</h1>
          </div>

          <div className="lb-sub" aria-hidden="true">
            <span className="lb-sub-line" aria-hidden="true" />
            <span className="lb-sub-dot" aria-hidden="true" />
            <span className="lb-sub-line lb-sub-line--right" aria-hidden="true" />
          </div>
        </section>

        {/* Centered Board: Bảng điểm trung tâm */}
        <div className="lb-split">
          {/* Mẫu C: Tabbed Flat Broadcast Leaderboard Card */}
          <section
            ref={boardRef}
            aria-label="Bảng xếp hạng 4 đội"
            className={[
              'lb-board',
              isStage1Tab ? 'is-s1' : 'is-s2',
              isBoardScoreUpdating ? 'is-score-updating' : '',
              isBoardScoreDeleting ? 'is-score-deleting' : '',
              isBoardTeamsUpdating ? 'is-teams-updating' : '',
              isBoardPhaseSwitching ? 'is-phase-switching' : '',
              isBoardRefreshing ? 'is-board-refresh' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              '--s1-cols': warmupSlotsCount,
              '--s2-cols': stage2SlotsCount,
            }}
          >
          <div
            key={scoreReveal ? `sheen-${scoreReveal.seq}` : 'sheen-idle'}
            className="lb-board-sheen"
            aria-hidden="true"
          />
          <div className="lb-head">
            <span className="lb-head-col" aria-hidden="true" />
            <span className="lb-head-col">Đội thi đấu</span>
            <div key={`head-cols-${wipeKey}`} className={`lb-flat-cols ${wipeDirClass}`.trim()}>
              {isStage1Tab ? (
                <>
                  {Array.from({ length: warmupSlotsCount }).map((_, wIdx) => (
                    <span key={`h-w-${wIdx}`} className="lb-col-lbl">
                      V{wIdx + 1}
                    </span>
                  ))}
                  <span className="lb-col-sep" aria-hidden="true" />
                  <span className="lb-col-lbl lb-col-lbl--kd">Tổng C1</span>
                </>
              ) : (
                <>
                  <span className="lb-col-lbl lb-col-lbl--kd">KĐ</span>
                  <span className="lb-col-sep" aria-hidden="true" />
                  {Array.from({ length: stage2SlotsCount }).map((_, sIdx) => (
                    <span key={`h-s2-${sIdx}`} className="lb-col-lbl">
                      V{WARMUP_MATCH_COUNT + sIdx + 1}
                    </span>
                  ))}
                </>
              )}
            </div>
            <span
              key={`head-total-${wipeKey}`}
              className={`lb-head-col lb-head-col--center ${wipeDirClass}`.trim()}
            >
              {isStage1Tab ? 'Điểm KĐ' : 'Tổng điểm'}
            </span>
          </div>

          <ol className="lb-rows">
            {boardRows.map((entry, idx) => {
              const mascot = getTeamVisual(entry, dualAvatarMap);
              const displayRank = isStage1Tab ? entry.warmupRank : entry.rank;
              const isStage1Unplayed = isStage1Tab && !hasWarmupPlayed;
              const rankMeme =
                displayRank === 1
                  ? {
                      type: 'top1',
                      src: '/landing/img/leaderboard/cat-top1.png',
                    }
                  : displayRank === 4
                    ? {
                        type: 'top4',
                        src: '/landing/img/leaderboard/cat-top4.png',
                      }
                    : null;
              const isMemeActive = Boolean(rankMeme && activeMemeRank === displayRank);
              const meterPct = isStage1Tab
                ? Math.min(100, Math.round((entry.warmupPoints / 10) * 100))
                : Math.min(100, Math.round((entry.totalStage2Score / checkmateThreshold) * 100));
              const isCheckmateFlame =
                !isStage1Tab && entry.isCheckmate && !entry.isChampion && !hasChampion;
              const teamReveal = isRevealForCurrentTab
                ? scoreReveal.deltasByTeam?.[entry.teamId] || null
                : null;
              const teamChange = scoreReveal?.teamChangesById?.[entry.teamId] || null;
              const allDeltas = scoreReveal?.deltasByTeam?.[entry.teamId] || null;
              const hasScoreFlash = Boolean(
                teamReveal &&
                  (teamReveal.scoreDelta !== 0 ||
                    teamReveal.rankDelta !== 0 ||
                    teamReveal.isMatchWinner)
              );
              const isRowNegFlash = Boolean(
                (teamReveal && teamReveal.scoreDelta < 0) || scoreReveal?.type === 'reset'
              );
              const isRowJadeFlash = Boolean(
                !hasScoreFlash &&
                  !isRowNegFlash &&
                  (teamChange?.anyChanged ||
                    scoreReveal?.type === 'backup_restore' ||
                    scoreReveal?.type === 'normalize_teams')
              );
              const hasRowFlash = hasScoreFlash || isRowNegFlash || isRowJadeFlash;
              const isRowRefresh = Boolean(
                scoreReveal &&
                  (scoreReveal.type === 'backup_restore' ||
                    scoreReveal.type === 'normalize_teams' ||
                    scoreReveal.type === 'reset')
              );

              const rowClasses = [
                'lb-row',
                `r${displayRank}`,
                !isStage1Tab && entry.isCheckmate && !entry.isChampion ? 'is-cm' : '',
                !isStage1Tab && entry.isChampion ? 'is-champ' : '',
                isMemeActive ? 'is-meme-active' : '',
                hasScoreFlash ? 'is-score-flash' : '',
                teamReveal?.isMatchWinner ? 'is-match-winner' : '',
                teamReveal && teamReveal.rankDelta > 0 ? 'is-rank-climbed' : '',
                teamChange?.anyChanged ? 'is-team-updated' : '',
                teamReveal && teamReveal.scoreDelta < 0 ? 'is-score-neg' : '',
                isRowRefresh ? 'is-row-refresh' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <li
                  key={entry.teamId}
                  data-team-id={entry.teamId}
                  ref={(node) => {
                    if (node) {
                      rowNodesRef.current.set(entry.teamId, node);
                    } else {
                      rowNodesRef.current.delete(entry.teamId);
                    }
                  }}
                  className={rowClasses}
                  style={{ '--d': `${idx * 60}ms` }}
                >
                  {hasRowFlash && (
                    <span
                      key={`flash-${scoreReveal.seq}-${entry.teamId}`}
                      className={`lb-row-flash-layer${
                        isRowNegFlash ? ' is-neg' : isRowJadeFlash ? ' is-jade' : ''
                      }`}
                      aria-hidden="true"
                      style={{ '--flash-d': `${idx * 75}ms` }}
                    />
                  )}
                  {displayRank === 1 && !isStage1Unplayed && (
                    <div className="lb-r1-border" aria-hidden="true" />
                  )}
                  {displayRank === 1 && (
                    <div className="lb-r1-filigree" aria-hidden="true">
                      <svg className="lb-r1-corner lb-r1-corner--tl" viewBox="0 0 36 36" fill="none">
                        <path d="M2 24V6C2 3.8 3.8 2 6 2H24M7 17V9C7 7.9 7.9 7 9 7H17M12 12H15M12 12V15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                      <svg className="lb-r1-corner lb-r1-corner--tr" viewBox="0 0 36 36" fill="none">
                        <path d="M2 24V6C2 3.8 3.8 2 6 2H24M7 17V9C7 7.9 7.9 7 9 7H17M12 12H15M12 12V15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                      <svg className="lb-r1-corner lb-r1-corner--bl" viewBox="0 0 36 36" fill="none">
                        <path d="M2 24V6C2 3.8 3.8 2 6 2H24M7 17V9C7 7.9 7.9 7 9 7H17M12 12H15M12 12V15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                      <svg className="lb-r1-corner lb-r1-corner--br" viewBox="0 0 36 36" fill="none">
                        <path d="M2 24V6C2 3.8 3.8 2 6 2H24M7 17V9C7 7.9 7.9 7 9 7H17M12 12H15M12 12V15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                    </div>
                  )}
                  {displayRank === 1 && isCheckmateFlame && <Top1RowFireAura />}

                  <RankBadge
                    rank={displayRank}
                    settled={stagePhase === 'settled'}
                    unranked={isStage1Unplayed}
                  />

                  <div className="lb-team">
                    <MascotMedallion
                      mascot={mascot}
                      isChampion={!isStage1Tab && entry.isChampion}
                      isCheckmate={!isStage1Tab && entry.isCheckmate}
                      isTop1={displayRank === 1 && !isStage1Unplayed}
                      settled={stagePhase === 'settled'}
                    />
                    <div className="lb-team-txt">
                      <div className="lb-team-name-row">
                        <AnimatedSwapText
                          as="b"
                          text={entry.teamName}
                          settled={stagePhase === 'settled'}
                          tone="gold"
                          title={entry.teamName}
                        />
                        {!isStage1Tab && entry.isChampion ? (
                          <span className="lb-row-badge lb-row-badge--champ">Quán Quân</span>
                        ) : null}
                        {teamReveal && teamReveal.rankDelta !== 0 ? (
                          <span
                            key={`rdelta-${scoreReveal.seq}-${entry.teamId}`}
                            className={`lb-rank-delta ${teamReveal.rankDelta > 0 ? 'is-up' : 'is-down'}`}
                            aria-label={
                              teamReveal.rankDelta > 0
                                ? `Tăng ${teamReveal.rankDelta} hạng`
                                : `Giảm ${Math.abs(teamReveal.rankDelta)} hạng`
                            }
                          >
                            {teamReveal.rankDelta > 0
                              ? `▲ +${teamReveal.rankDelta}`
                              : `▼ ${teamReveal.rankDelta}`}
                          </span>
                        ) : null}
                      </div>
                      <small className="flex min-w-0 max-w-full items-center gap-1 sm:gap-1.5">
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <img
                            src={normalizeAvatarValue(entry.player1Avatar) || DEFAULT_AVATAR_IMAGE}
                            alt={entry.player1}
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#e9c27a]/60 object-cover sm:h-4 sm:w-4"
                          />
                          <span className="truncate">{entry.player1}</span>
                        </span>
                        <span aria-hidden="true" className="shrink-0 opacity-65">·</span>
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <img
                            src={normalizeAvatarValue(entry.player2Avatar) || DEFAULT_AVATAR_IMAGE}
                            alt={entry.player2}
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#e9c27a]/60 object-cover sm:h-4 sm:w-4"
                          />
                          <span className="truncate">{entry.player2}</span>
                        </span>
                      </small>
                    </div>
                  </div>

                  <div
                    key={`row-cols-${entry.teamId}-${wipeKey}`}
                    className={`lb-flat-cols ${wipeDirClass}`.trim()}
                    style={wipeDirClass ? { '--wipe-d': `${idx * 35}ms` } : undefined}
                  >
                    {isStage1Tab ? (
                      <>
                        {Array.from({ length: warmupSlotsCount }).map((_, wIdx) => {
                          const m = entry.warmupMatchScores.find(
                            (item) => item.matchNumber === wIdx + 1
                          );
                          const isFreshWarmup = Boolean(
                            isRevealForCurrentTab &&
                              scoreReveal.matchLabel === `V${wIdx + 1}` &&
                              (scoreReveal.type === 'match_add' || scoreReveal.type === 'match_edit')
                          );
                          return (
                            <RoundChip
                              key={`c-w-${wIdx}`}
                              label={`V${wIdx + 1}`}
                              points={m?.points ?? null}
                              rank={m?.rank ?? null}
                              isWin={false}
                              isFresh={isFreshWarmup}
                              freshSeq={isFreshWarmup ? scoreReveal.seq : 0}
                              freshDelay={idx * 70}
                              settled={stagePhase === 'settled'}
                              title={
                                m
                                  ? `V${wIdx + 1} · Top ${m.rank} (+${m.points}đ)`
                                  : `V${wIdx + 1} · Chưa đấu`
                              }
                            />
                          );
                        })}
                        <span className="lb-row-sep" aria-hidden="true" />
                        <div
                          key={
                            allDeltas && allDeltas.warmupDelta !== 0
                              ? `s1t-${scoreReveal.seq}-${entry.teamId}`
                              : `s1t-${entry.teamId}`
                          }
                          className={`lb-c-s1-total${!hasWarmupPlayed ? ' is-dim' : ''}${
                            allDeltas && allDeltas.warmupDelta !== 0 ? ' is-metric-pop' : ''
                          }`}
                        >
                          {hasWarmupPlayed ? (
                            <AnimatedScore
                              value={entry.warmupPoints}
                              suffix="đ"
                              active
                              instant={preloaderPhase === 'loading'}
                            />
                          ) : (
                            '—'
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          key={
                            allDeltas && allDeltas.seedBonusDelta !== 0
                              ? `kd-${scoreReveal.seq}-${entry.teamId}`
                              : `kd-${entry.teamId}`
                          }
                          className={`lb-cell-kd${!hasWarmupPlayed ? ' is-dim' : ''}${
                            allDeltas && allDeltas.seedBonusDelta !== 0 ? ' is-metric-pop' : ''
                          }`}
                          title={
                            hasWarmupPlayed
                              ? `Điểm Khởi đầu: +${entry.seedBonus}đ`
                              : 'Chưa có KĐ'
                          }
                        >
                          {hasWarmupPlayed ? (
                            <AnimatedScore
                              value={entry.seedBonus}
                              prefix="+"
                              active
                              instant={preloaderPhase === 'loading'}
                            />
                          ) : (
                            '—'
                          )}
                        </div>
                        <span className="lb-row-sep" aria-hidden="true" />
                        {Array.from({ length: stage2SlotsCount }).map((_, sIdx) => {
                          const matchNo = sIdx + 1;
                          const label = `V${WARMUP_MATCH_COUNT + matchNo}`;
                          const m = entry.stage2MatchScores.find(
                            (item) => item.matchNumber === matchNo
                          );
                          const isChampShot =
                            entry.isChampion && entry.championMatchIndex === matchNo;
                          const isFreshStage2 = Boolean(
                            isRevealForCurrentTab &&
                              scoreReveal.matchLabel === label &&
                              (scoreReveal.type === 'match_add' || scoreReveal.type === 'match_edit')
                          );

                          return (
                            <RoundChip
                              key={`c-s2-${sIdx}`}
                              label={label}
                              points={
                                isChampShot
                                  ? (m?.points ?? STAGE2_POINTS[0])
                                  : (m?.points ?? null)
                              }
                              rank={m?.rank ?? null}
                              isWin={isChampShot}
                              isFresh={isFreshStage2}
                              freshSeq={isFreshStage2 ? scoreReveal.seq : 0}
                              freshDelay={idx * 70}
                              settled={stagePhase === 'settled'}
                              title={
                                isChampShot
                                  ? `${label} · Chốt hạ Vô địch (+${m?.points ?? STAGE2_POINTS[0]}đ)`
                                  : m
                                    ? `${label} · Top ${m.rank} (+${m.points}đ)`
                                    : `${label} · Chưa đấu`
                              }
                            />
                          );
                        })}
                      </>
                    )}
                  </div>

                  <div
                    className={
                      rankMeme
                        ? `lb-total lb-total--meme lb-total--meme-${rankMeme.type}${isMemeActive ? ' is-meme-active' : ''}`
                        : 'lb-total'
                    }
                    role={rankMeme ? 'button' : undefined}
                    tabIndex={rankMeme ? 0 : undefined}
                    onClick={
                      rankMeme
                        ? () =>
                            setActiveMemeRank((prev) =>
                              prev === displayRank ? null : displayRank
                            )
                        : undefined
                    }
                    onKeyDown={
                      rankMeme
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setActiveMemeRank((prev) =>
                                prev === displayRank ? null : displayRank
                              );
                            }
                          }
                        : undefined
                    }
                  >
                    {rankMeme && (
                      <span className="lb-total-meme" aria-hidden="true">
                        <img
                          src={rankMeme.src}
                          alt=""
                          className="lb-total-meme-img"
                          draggable={false}
                        />
                      </span>
                    )}
                    <div
                      className={`lb-total-ring${isCheckmateFlame ? ' is-top1-flame' : ''}${
                        teamReveal && teamReveal.scoreDelta > 0 ? ' is-ring-pulse' : ''
                      }`}
                    >
                      {teamReveal && teamReveal.scoreDelta > 0 && (
                        <span
                          key={`rpulse-${scoreReveal.seq}-${entry.teamId}`}
                          className="lb-ring-shockwave"
                          aria-hidden="true"
                        />
                      )}
                      {((teamReveal && teamReveal.scoreDelta < 0) ||
                        scoreReveal?.type === 'reset') && (
                        <span
                          key={`rpulse-neg-${scoreReveal.seq}-${entry.teamId}`}
                          className="lb-ring-shockwave lb-ring-shockwave--neg"
                          aria-hidden="true"
                        />
                      )}
                      {isCheckmateFlame && <Top1FlameAura />}
                      <ScoreRingSvg
                        pct={meterPct}
                        arcClassName="lb-ring-arc"
                      />
                      <div className="lb-total-ring-inner">
                        <strong>
                          {isStage1Tab ? (
                            hasWarmupPlayed ? (
                              <AnimatedScore
                                value={entry.seedBonus}
                                prefix="+"
                                active
                                instant={preloaderPhase === 'loading'}
                              />
                            ) : (
                              '—'
                            )
                          ) : (
                            <AnimatedScore
                              value={entry.totalStage2Score}
                              active
                              instant={preloaderPhase === 'loading'}
                            />
                          )}
                        </strong>
                        {(!isStage1Tab || hasWarmupPlayed) && (
                          <span
                            key={`ring-sub-${entry.teamId}-${wipeKey}`}
                            className={wipeDirClass || undefined}
                            style={wipeDirClass ? { '--wipe-d': `${idx * 35}ms` } : undefined}
                          >
                            {isStage1Tab
                              ? `Hạng ${entry.warmupRank}`
                              : `/ ${checkmateThreshold}đ`}
                          </span>
                        )}
                      </div>
                    </div>
                    {teamReveal && teamReveal.scoreDelta !== 0 && (
                      <span
                        key={`sdelta-${scoreReveal.seq}-${entry.teamId}`}
                        className={`lb-score-delta${
                          teamReveal.scoreDelta > 0 ? ' is-pos' : ' is-neg'
                        }${teamReveal.isMatchWinner ? ' is-winner' : ''}`}
                        style={{ '--delta-d': `${idx * 70}ms` }}
                        aria-hidden="true"
                      >
                        {teamReveal.scoreDelta > 0
                          ? `+${teamReveal.scoreDelta}đ`
                          : `${teamReveal.scoreDelta}đ`}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          <img
            src="/landing/img/leaderboard/yunara-birds-cutout.png"
            alt=""
            className="lb-board-irelia"
            aria-hidden="true"
            draggable={false}
          />
        </section>
        </div>

        {/* Bottom Floating Dock: 2D Capsule Stage Toggle | Champion Trigger */}
        <section className="lb-legend-bar" aria-label="Điều khiển bảng điểm">
          <div className="lb-dock-center">
            <div
              className={`lb-cap-pill ${isStage1Tab ? 'is-s1' : 'is-s2'}${
                isBoardPhaseSwitching ? ' is-sync-switch' : ''
              }`}
              role="tablist"
              aria-label="Chọn chặng thi đấu"
            >
              <span className="lb-cap-thumb" aria-hidden="true" />
              <button
                type="button"
                role="tab"
                aria-selected={isStage1Tab}
                onClick={() => handleSelectStage('warmup')}
                className={`lb-cap-half lb-cap-half--s1${isStage1Tab ? ' is-active' : ''}`}
              >
                <span>Chặng 1</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isStage1Tab}
                onClick={() => handleSelectStage('stage2')}
                className={`lb-cap-half lb-cap-half--s2${!isStage1Tab ? ' is-active' : ''}`}
              >
                <span>Chặng 2</span>
              </button>
            </div>
          </div>

          <div className="lb-dock-right">
            <button
              type="button"
              disabled={!hasChampion}
              onClick={() => {
                if (!hasChampion) return;
                if (soundEnabled) playSoundCue('champion', audioCtxRef);
                setShowChampionOverlay(true);
              }}
              title={
                hasChampion
                  ? `Mở màn hình vinh danh ${championEntry.teamName}`
                  : `Chưa xác định đội vô địch — Mở khóa khi có đội chốt hạ Checkmate ${checkmateThreshold}đ`
              }
              className={`lb-champ-trigger${hasChampion ? ' is-ready' : ''}`}
            >
              {!hasChampion && <Lock aria-hidden="true" />}
              <span>Vinh danh Quán Quân</span>
            </button>
          </div>
        </section>
      </main>

      <footer className="lb-stage-footer">
        <p>TFT Double Up 2v2 · Thịnh Yến Hợp Bích 2026</p>
      </footer>

      {/* Champion Overlay Modal */}
      {champPresence.mounted && celebratedTeam && (
        <div
          className={`lb-champ${champPresence.closing ? ' is-closing' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="champ-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChampionOverlay(false);
          }}
        >
          <div className="lb-champ-card">
            <div className="lb-sparks" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, i) => (
                <i
                  key={i}
                  style={{
                    left: `${(i * 23 + 8) % 92}%`,
                    '--c':
                      i % 4 === 0
                        ? '#f0ca7d'
                        : i % 4 === 1
                          ? '#e04d34'
                          : i % 4 === 2
                            ? '#fff9e8'
                            : '#7be3ce',
                    '--dl': `${(i % 5) * 0.55}s`,
                  }}
                />
              ))}
            </div>

            <div className="lb-champ-content">
              <div className="lb-champ-pill">
                <Award aria-hidden="true" />
                <span>
                  {championEntry
                    ? 'Quán Quân Thịnh Yến Hợp Bích'
                    : 'Đội Dẫn Đầu Thịnh Yến Hợp Bích'}
                </span>
              </div>

              <div className="lb-champ-art">
                <img
                  src="/landing/img/leaderboard/trophy-crest.png"
                  alt="Cúp Vô Địch Song Long"
                  className="lb-champ-trophy"
                />
                <MascotMedallion
                  mascot={getTeamVisual(celebratedTeam, dualAvatarMap)}
                  isChampion
                  isCheckmate={false}
                  large
                />
              </div>

              <div>
                <h2 id="champ-title">{celebratedTeam.teamName}</h2>
                <p>
                  {celebratedTeam.player1} · {celebratedTeam.player2}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowChampionOverlay(false)}
                className="lb-champ-close-btn"
              >
                Đóng vinh danh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Login Modal */}
      {loginPresence.mounted && (
        <div
          className={`lb-modal-backdrop${loginPresence.closing ? ' is-closing' : ''}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLoginModalOpen(false);
              setAuthError('');
            }
          }}
        >
          <div className="lb-modal-card">
            <div className="lb-modal-bar">
              <div className="lb-mac-lights">
                <button
                  type="button"
                  onClick={() => {
                    setLoginModalOpen(false);
                    setAuthError('');
                  }}
                  aria-label="Đóng"
                  className="lb-mac-dot lb-mac-dot--close"
                />
                <span className="lb-mac-dot lb-mac-dot--min" aria-hidden="true" />
                <span className="lb-mac-dot lb-mac-dot--max" aria-hidden="true" />
              </div>
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="lb-modal-emblem mb-3">
                <ShieldCheck className="h-6 w-6 text-[#ffe296]" />
              </div>
              <h2 className="lb-drawer-heading text-xl text-[#fffdf4]">
                Ban Tổ Chức
              </h2>
              <p className="mt-1 text-xs text-[#c8fff4]/75">
                {isFirebaseConfigured
                  ? 'Mật khẩu điều hành giải'
                  : 'Local Demo · PIN mặc định: 2026'}
              </p>
            </div>

            <form onSubmit={handleAdminLogin} className="mt-5 space-y-3.5">
              <div className="relative flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#ffe296]/75" />
                <input
                  type={showPin ? 'text' : 'password'}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Mật khẩu / PIN..."
                  autoFocus
                  className="lb-drawer-input w-full py-2.5 pr-10 pl-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="lb-drawer-eye-btn absolute right-2.5 flex h-7 w-7 cursor-pointer items-center justify-center text-[#ffe296]/75 transition hover:text-[#fffdf4]"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {authError && (
                <p className="rounded-xl border border-[#f06c50]/65 bg-[#e04d34]/20 px-3 py-2 text-xs text-[#fffdf4]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="lb-drawer-btn-primary w-full cursor-pointer rounded-full py-2.5 text-xs font-extrabold tracking-[0.14em] uppercase disabled:opacity-60"
              >
                {authLoading ? 'Đang xác thực...' : 'Đăng nhập'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Undo Confirmation Modal */}
      {undoPresence.mounted && leaderboardUndoTarget && (
        <div
          className={`lb-modal-backdrop${undoPresence.closing ? ' is-closing' : ''}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setUndoModalOpen(false);
          }}
        >
          <div className="lb-modal-card">
            <div className="lb-modal-bar">
              <div className="lb-mac-lights">
                <button
                  type="button"
                  onClick={() => setUndoModalOpen(false)}
                  aria-label="Đóng"
                  className="lb-mac-dot lb-mac-dot--close"
                />
                <span className="lb-mac-dot lb-mac-dot--min" aria-hidden="true" />
                <span className="lb-mac-dot lb-mac-dot--max" aria-hidden="true" />
              </div>
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="lb-modal-emblem mb-3">
                <Undo2 className="h-6 w-6 text-[#ffe296]" />
              </div>
              <h2 className="lb-drawer-heading text-xl text-[#fffdf4]">
                Hoàn tác thao tác?
              </h2>
              <p className="mt-2.5 w-full rounded-xl border border-[#f5cb6c]/35 bg-black/30 px-3.5 py-2 text-sm font-bold text-[#ffe69a]">
                {leaderboardUndoTarget.label}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#c8fff4]/75">
                {leaderboardUndoTarget.detail}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmLeaderboardUndo}
                className="lb-drawer-btn-primary w-full cursor-pointer rounded-full py-2.5 text-xs font-extrabold tracking-[0.14em] uppercase disabled:opacity-55"
              >
                Xác nhận hoàn tác
              </button>
              <button
                type="button"
                onClick={() => setUndoModalOpen(false)}
                className="lb-drawer-btn-ghost w-full cursor-pointer rounded-full py-2 text-xs font-semibold"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BTC Control Slide-over Drawer */}
      {drawerPresence.mounted && (
        <div
          className={`lb-drawer-backdrop${drawerPresence.closing ? ' is-closing' : ''}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="lb-drawer">
            <div className="lb-ios-grabber" aria-hidden="true" />
            {/* Drawer Header */}
            <div className="lb-drawer-header">
              <div className="lb-mac-lights">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Đóng ngăn BTC"
                  className="lb-mac-dot lb-mac-dot--close"
                />
                <span className="lb-mac-dot lb-mac-dot--min" aria-hidden="true" />
                <span className="lb-mac-dot lb-mac-dot--max" aria-hidden="true" />
              </div>

              <div className="lb-drawer-title-group">
                <h2 className="lb-drawer-title">
                  Bảng điều khiển
                </h2>
                <span className="lb-drawer-num rounded-full border border-[#f5cb6c]/45 bg-[#f5cb6c]/15 px-2 py-0.5 text-[10px] font-bold text-[#ffe296]">
                  BTC
                </span>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!leaderboardUndoTarget || saving}
                  onClick={() => setUndoModalOpen(true)}
                  title={
                    leaderboardUndoTarget
                      ? `Hoàn tác: ${leaderboardUndoTarget.label}`
                      : 'Chưa có thao tác để hoàn tác'
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#f5cb6c]/45 bg-[#3b280c]/75 px-2.5 py-1 text-[10.5px] font-bold text-[#ffe69a] transition hover:border-[#ffe296] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Undo2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Hoàn tác</span>
                </button>
              </div>
            </div>

            {/* Drawer Tabs */}
            <div className="lb-drawer-tabs">
              {[
                { id: 'matches', label: 'Điểm', icon: Award },
                { id: 'teams', label: 'Đội', icon: Users },
                { id: 'system', label: 'Hệ thống', icon: Settings2 },
              ].map((t) => {
                const Icon = t.icon;
                const active = drawerTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrawerTab(t.id)}
                    className={`lb-drawer-tab${active ? ' is-active' : ''}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Toast feedback */}
            {drawerToastPresence.mounted && lastStatusMessageRef.current && (
              <div
                key={lastStatusMessageRef.current.text}
                className={`lb-drawer-toast mx-[22px] mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  lastStatusMessageRef.current.type === 'error'
                    ? 'border-[#f06c50]/65 bg-[#e04d34]/20 text-[#fffdf4]'
                    : 'border-[#6beed6]/50 bg-[#6beed6]/15 text-[#c8fff4]'
                }${drawerToastPresence.closing ? ' is-closing' : ''}`}
              >
                {lastStatusMessageRef.current.text}
              </div>
            )}

            {/* Drawer Body */}
            <div className="lb-drawer-body">
              {drawerTab === 'matches' && (
                <div key="tab-matches" className="lb-drawer-panel space-y-4">
                  {/* Slim Phase Strip */}
                  <div className="lb-drawer-phase-strip">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold tracking-[0.12em] text-[#ffe296] uppercase">
                        Hiển thị
                      </span>
                      <span className="lb-drawer-num rounded-full border border-white/12 bg-black/25 px-2 py-0.5 text-[10.5px] font-bold text-[#c8fff4]/85">
                        C1 {warmupMatches.length}/{WARMUP_MATCH_COUNT}
                      </span>
                    </div>
                    <div className="lb-drawer-seg text-[11.5px]">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handlePhaseSwitch('warmup')}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                          phase === 'warmup'
                            ? 'bg-[#6beed6]/25 text-[#ebfffc] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                            : 'text-[#fff9eb]/65 hover:text-[#fffdf4]'
                        }`}
                      >
                        Chặng 1
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handlePhaseSwitch('stage2')}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                          phase === 'stage2'
                            ? 'bg-[#f5cb6c]/25 text-[#fffdf4] shadow-[inset_0_1px_0_rgba(255,248,224,0.28)]'
                            : 'text-[#fff9eb]/65 hover:text-[#fffdf4]'
                        }`}
                      >
                        Chặng 2
                      </button>
                    </div>
                  </div>

                  {/* Checkmate Threshold Control */}
                  <form
                    onSubmit={handleSaveCheckmateThreshold}
                    className="lb-drawer-card space-y-2.5 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Flame className="h-3.5 w-3.5 text-[#ff8a65]" aria-hidden="true" />
                        <span className="text-[11px] font-bold tracking-[0.12em] text-[#ffe296] uppercase">
                          Mốc Checkmate
                        </span>
                      </div>
                      <span className="lb-drawer-num rounded-full border border-[#ff8a65]/40 bg-[#e04d34]/18 px-2 py-0.5 text-[10.5px] font-bold text-[#ffd7c8]">
                        {checkmateThreshold}đ · từ {estimateMinGamesForCheckmate(checkmateThreshold)} ván
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={saving || previewCheckmateThreshold <= MIN_CHECKMATE_THRESHOLD}
                          onClick={() =>
                            setCheckmateDraft(
                              String(
                                Math.max(
                                  MIN_CHECKMATE_THRESHOLD,
                                  previewCheckmateThreshold - 1
                                )
                              )
                            )
                          }
                          aria-label="Giảm mốc Checkmate 1 điểm"
                          className="lb-drawer-btn-ghost flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={MIN_CHECKMATE_THRESHOLD}
                          max={MAX_CHECKMATE_THRESHOLD}
                          step={1}
                          value={checkmateDraft}
                          onChange={(e) => setCheckmateDraft(e.target.value)}
                          aria-label="Điểm giới hạn Checkmate"
                          className="lb-drawer-input lb-drawer-num h-8 w-16 px-2 text-center text-xs font-extrabold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          disabled={saving || previewCheckmateThreshold >= MAX_CHECKMATE_THRESHOLD}
                          onClick={() =>
                            setCheckmateDraft(
                              String(
                                Math.min(
                                  MAX_CHECKMATE_THRESHOLD,
                                  previewCheckmateThreshold + 1
                                )
                              )
                            )
                          }
                          aria-label="Tăng mốc Checkmate 1 điểm"
                          className="lb-drawer-btn-ghost flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {[
                          { val: 12, tip: '12đ · 4 ván (tính cả 2 ván vòng loại)' },
                          { val: 14, tip: '14đ · 4–5 ván (gắt hơn)' },
                          { val: 18, tip: '18đ · 5–6 ván (chuẩn cũ)' },
                        ].map((preset) => {
                          const isDraftSelected =
                            isCheckmateDraftValid && parsedCheckmateDraft === preset.val;
                          return (
                            <button
                              key={preset.val}
                              type="button"
                              disabled={saving}
                              title={preset.tip}
                              onClick={() => setCheckmateDraft(String(preset.val))}
                              className={`lb-drawer-num cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                                isDraftSelected
                                  ? 'border-[#f5cb6c]/70 bg-[#f5cb6c]/22 text-[#fffdf4]'
                                  : 'border-white/12 bg-black/25 text-[#c8fff4]/75 hover:border-[#f5cb6c]/45 hover:text-[#fffdf4]'
                              }`}
                            >
                              {preset.val}đ
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="submit"
                        disabled={saving || !hasCheckmateDraftChange}
                        className="lb-drawer-btn-primary ml-auto inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-extrabold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Lưu</span>
                      </button>
                    </div>

                    <p
                      className={`text-[11px] leading-relaxed ${
                        !isCheckmateDraftValid
                          ? 'text-[#ff9c87]'
                          : hasCheckmateDraftChange
                            ? 'text-[#ffe69a]'
                            : 'text-[#c8fff4]/70'
                      }`}
                    >
                      {!isCheckmateDraftValid ? (
                        <>
                          Nhập số nguyên từ {MIN_CHECKMATE_THRESHOLD} đến{' '}
                          {MAX_CHECKMATE_THRESHOLD} điểm.
                        </>
                      ) : checkmatePreviewStandings ? (
                        (() => {
                          const previewChamp = checkmatePreviewStandings.find(
                            (s) => s.isChampion
                          );
                          const previewCm = checkmatePreviewStandings.filter(
                            (s) => s.isCheckmate && !s.isChampion
                          );
                          if (previewChamp) {
                            return `Dự kiến mốc ${previewCheckmateThreshold}đ: ${previewChamp.teamName} vô địch tại V${
                              WARMUP_MATCH_COUNT + previewChamp.championMatchIndex
                            }.`;
                          }
                          if (previewCm.length > 0) {
                            return `Dự kiến mốc ${previewCheckmateThreshold}đ: ${previewCm.length} đội bật Checkmate (${previewCm
                              .map((t) => t.teamName)
                              .join(', ')}).`;
                          }
                          return `Dự kiến mốc ${previewCheckmateThreshold}đ: chưa có đội nào bật Checkmate.`;
                        })()
                      ) : (
                        <>
                          Tính cả {WARMUP_MATCH_COUNT} ván vòng loại: tối thiểu{' '}
                          {estimateMinGamesForCheckmate(previewCheckmateThreshold)} ván
                          {' '}(giới hạn {MIN_CHECKMATE_THRESHOLD}–{MAX_CHECKMATE_THRESHOLD}đ).
                        </>
                      )}
                    </p>
                  </form>

                  {/* Visual Match Entry Card */}
                  <form
                    onSubmit={handleSaveMatch}
                    className="lb-drawer-card lb-drawer-card--accent p-4"
                  >
                    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          key={
                            editingMatch
                              ? `edit-${editingMatch.stage}-${editingMatch.index}`
                              : `new-${entryStage}-${
                                  entryStage === 'warmup' ? nextWarmupNumber : nextStage2Number
                                }`
                          }
                          className="lb-drawer-no"
                        >
                          V
                          {editingMatch
                            ? editingMatch.stage === 'warmup'
                              ? editingMatch.index + 1
                              : WARMUP_MATCH_COUNT + editingMatch.index + 1
                            : entryStage === 'warmup'
                              ? nextWarmupNumber
                              : nextStage2Number}
                        </span>
                        <div>
                          <span className="block text-[10px] font-bold tracking-[0.16em] text-[#ffe296]/85 uppercase">
                            {editingMatch ? 'Đang chỉnh sửa' : 'Chấm điểm'}
                          </span>
                          <h3 className="lb-drawer-heading text-sm">
                            {editingMatch
                              ? editingMatch.stage === 'warmup'
                                ? 'Warm up'
                                : 'Chung kết'
                              : entryStage === 'warmup'
                                ? 'Warm up'
                                : 'Chung kết'}
                          </h3>
                        </div>
                      </div>

                      {!editingMatch && (
                        <div className="lb-drawer-seg text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              setEntryStage('warmup');
                              setPlacementsDraft([null, null, null, null]);
                            }}
                            className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                              entryStage === 'warmup'
                                ? 'bg-[#6beed6]/25 text-[#c8fff4] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                                : 'text-[#fff9eb]/60 hover:text-[#fffdf4]'
                            }`}
                          >
                            C1
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEntryStage('stage2');
                              setPlacementsDraft([null, null, null, null]);
                            }}
                            className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                              entryStage === 'stage2'
                                ? 'bg-gradient-to-b from-[#ff6347]/90 to-[#b52414]/90 text-[#fffdf4] shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                                : 'text-[#fff9eb]/60 hover:text-[#fffdf4]'
                            }`}
                          >
                            C2
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Visual 4-Slot Podium Strip */}
                    <div className="lb-podium-strip">
                      {[0, 1, 2, 3].map((pos) => {
                        const pickedId = placementsDraft[pos];
                        const pickedTeam =
                          pickedId !== null ? teamById.get(Number(pickedId)) : null;
                        const pickedMascot = pickedTeam
                          ? getTeamVisual(pickedTeam, dualAvatarMap)
                          : null;
                        return (
                          <button
                            key={pos}
                            type="button"
                            disabled={!pickedTeam}
                            onClick={() => {
                              if (pickedTeam) handlePlacementSelect(pos, '');
                            }}
                            title={
                              pickedTeam
                                ? `${pickedTeam.teamName} — bấm để bỏ chọn`
                                : `Hạng #${pos + 1}`
                            }
                            className={`lb-podium-slot p${pos + 1}${pickedTeam ? ' is-filled' : ''}`}
                          >
                            {pickedMascot ? (
                              <img
                                key={pickedTeam.id}
                                src={pickedMascot.image}
                                alt={pickedTeam.teamName}
                                className="lb-podium-avatar"
                              />
                            ) : (
                              <span className="lb-podium-empty">+</span>
                            )}
                            <span
                              className={`lb-drawer-num lb-podium-badge inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${getPlacementBadgeClass(
                                pos + 1
                              )}`}
                            >
                              <span>#{pos + 1}</span>
                              <span className="opacity-80">+{currentPointsScale[pos]}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 4 Visual Mascot Tap Cards */}
                    <div className="lb-drawer-team-grid grid grid-cols-2 gap-2">
                      {teams.map((team) => {
                        const assignedPos = placementsDraft.indexOf(Number(team.id));
                        const mascot = getTeamVisual(team, dualAvatarMap);
                        return (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => handleToggleTeamPlacement(team.id)}
                            title={`${team.teamName} (${team.player1} · ${team.player2})`}
                            className={`lb-drawer-team-chip flex cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left${
                              assignedPos !== -1 ? ' is-picked' : ''
                            }`}
                          >
                            <img
                              src={mascot.image}
                              alt={mascot.name}
                              className="h-8 w-8 shrink-0 rounded-full border border-[#f5cb6c]/60 object-cover"
                            />
                            <span className="lb-drawer-team-name min-w-0 flex-1 truncate text-[12.5px] text-[#fffdf4]">
                              {team.teamName}
                            </span>
                            {assignedPos !== -1 && (
                              <span className="lb-drawer-num lb-drawer-pick-badge shrink-0 rounded-full bg-[#f5cb6c] px-1.5 py-0.5 text-[10.5px] font-bold text-[#0a241f]">
                                #{assignedPos + 1}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="lb-drawer-form-actions mt-3.5 flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="lb-drawer-btn-primary inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold tracking-wider uppercase disabled:opacity-55"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {editingMatch
                            ? 'Cập nhật'
                            : `Lưu Ván ${
                                entryStage === 'warmup' ? nextWarmupNumber : nextStage2Number
                              }`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlacementsDraft([null, null, null, null]);
                          setEditingMatch(null);
                        }}
                        className="lb-drawer-btn-ghost cursor-pointer rounded-full px-4 py-2.5 text-xs font-semibold"
                      >
                        {editingMatch ? 'Hủy' : 'Đặt lại'}
                      </button>
                    </div>
                  </form>

                  {/* Compact Visual Match History */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <h4 className="text-[11px] font-bold tracking-[0.14em] text-[#ffe296] uppercase">
                        Lịch sử
                      </h4>
                      <span className="lb-drawer-num rounded-full border border-white/12 bg-black/20 px-2 py-0.5 text-[10.5px] font-bold text-[#c8fff4]/80">
                        {warmupMatches.length + stage2Matches.length} ván
                      </span>
                    </div>

                    {warmupMatches.length === 0 && stage2Matches.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-white/18 bg-white/4 p-3.5 text-center text-xs text-[#c8fff4]/60">
                        Chưa có ván đấu
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {[
                          ...warmupMatches.map((m, i) => ({
                            stage: 'warmup',
                            index: i,
                            code: `V${i + 1}`,
                            stageTag: 'Warm up',
                            match: m,
                          })),
                          ...stage2Matches.map((m, i) => ({
                            stage: 'stage2',
                            index: i,
                            code: `V${WARMUP_MATCH_COUNT + i + 1}`,
                            stageTag: 'Chung kết',
                            match: m,
                          })),
                        ].map((item, rowIdx) => {
                          const arr = Array.isArray(item.match)
                            ? item.match
                            : item.match?.placements || [];
                          const isDeleting =
                            pendingDelete?.stage === item.stage &&
                            pendingDelete?.index === item.index;
                          const isRecentlySyncedMatch = Boolean(
                            scoreReveal &&
                              (scoreReveal.type === 'match_add' ||
                                scoreReveal.type === 'match_edit') &&
                              scoreReveal.stage === item.stage &&
                              scoreReveal.matchLabel === item.code
                          );
                          const summaryTitle = `${item.code} (${item.stageTag}): ${arr
                            .slice(0, 4)
                            .map(
                              (tid, p) =>
                                `#${p + 1} ${teamById.get(Number(tid))?.teamName || tid}`
                            )
                            .join(' • ')}`;

                          return (
                            <div
                              key={`${item.stage}-${item.index}`}
                              title={summaryTitle}
                              style={{ '--d': `${Math.min(rowIdx, 6) * 40}ms` }}
                              className={`lb-drawer-match-row${
                                isRecentlySyncedMatch ? ' is-match-synced' : ''
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`lb-drawer-num shrink-0 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                                    item.stage === 'warmup'
                                      ? 'border-[#6beed6]/45 bg-[#6beed6]/15 text-[#c8fff4]'
                                      : 'border-[#f5cb6c]/55 bg-[#f5cb6c]/18 text-[#ffe296]'
                                  }`}
                                >
                                  {item.code}
                                </span>

                                <div className="lb-drawer-history-mascots flex items-center gap-1.5">
                                  {arr.slice(0, 4).map((tid, p) => {
                                    const tInfo = teamById.get(Number(tid));
                                    const mInfo = getTeamVisual(tInfo, dualAvatarMap);
                                    return (
                                      <img
                                        key={`${tid}-${p}`}
                                        src={mInfo.image}
                                        alt={tInfo?.teamName || mInfo.name}
                                        title={`#${p + 1} ${tInfo?.teamName || tid}`}
                                        className={`h-7 w-7 rounded-full object-cover ${
                                          p === 0
                                            ? 'border-2 border-[#f5cb6c] shadow-[0_0_8px_rgba(245,203,108,0.45)]'
                                            : 'border border-white/25 opacity-85'
                                        }`}
                                      />
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Sửa ${item.code}`}
                                  title={`Sửa ${item.code}`}
                                  onClick={() =>
                                    handleStartEditMatch(item.stage, item.index)
                                  }
                                  className="lb-drawer-icon-act"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                {isDeleting ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteMatch(item.stage, item.index)
                                    }
                                    className="lb-drawer-btn-danger cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold"
                                  >
                                    Xóa?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Xóa ${item.code}`}
                                    title={`Xóa ${item.code}`}
                                    onClick={() =>
                                      setPendingDelete({
                                        stage: item.stage,
                                        index: item.index,
                                      })
                                    }
                                    className="lb-drawer-icon-act lb-drawer-icon-act--del"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {drawerTab === 'teams' && (
                <form key="tab-teams" onSubmit={handleSaveTeams} className="lb-drawer-panel space-y-3">
                  {(tournamentData?.teams?.length ?? defaultTeams.length) !== defaultTeams.length && (
                    <div className="lb-drawer-card lb-drawer-card--accent flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs text-[#fffdf4]">
                      <span className="font-semibold">
                        Đang có {tournamentData?.teams?.length} đội (chuẩn 4 đội)
                      </span>
                      <button
                        type="button"
                        onClick={handleNormalizeFourTeams}
                        className="lb-drawer-btn-primary shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-extrabold"
                      >
                        Chuẩn hóa 4 đội
                      </button>
                    </div>
                  )}

                  {teamsDraft.map((team, idx) => {
                    const teamVisual = getTeamVisual(team, dualAvatarMap);
                    const sourceLabel =
                      teamVisual.source === 'manual'
                        ? 'Ảnh đội thủ công'
                        : teamVisual.source === 'auto'
                          ? 'Tự ghép 2 tuyển thủ'
                          : 'Mặc định · Thủy Thần';
                    return (
                      <div
                        key={team.id ?? idx}
                        className="lb-drawer-card space-y-2.5 p-3.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="lb-drawer-no lb-drawer-no--sm">
                              0{idx + 1}
                            </span>
                            <div className="relative shrink-0">
                              <img
                                src={teamVisual.image}
                                alt={team.teamName || 'Thủy Thần'}
                                className="h-10 w-10 rounded-full border border-[#f5cb6c]/60 object-cover sm:h-9 sm:w-9"
                              />
                              {team.avatar && (
                                <button
                                  type="button"
                                  aria-label={`Xóa ảnh đội ${idx + 1}`}
                                  title="Xóa ảnh đội (dùng ảnh tự động / Thủy Thần)"
                                  onClick={() => handleClearTeamAvatar(idx, 'avatar')}
                                  className="absolute -top-1 -right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#ffb2a4]/70 bg-[#5c1610] text-[#ffe9d6] hover:bg-[#7e1f17] sm:h-4 sm:w-4"
                                >
                                  <X className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <label
                            title="Tải ảnh đại diện đội"
                            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#e9c27a]/45 bg-black/30 px-2.5 py-1.5 text-[11px] font-semibold text-[#ffe6a8] transition hover:border-[#ffe29b] hover:bg-[#164a42] sm:min-h-0 sm:py-1 sm:text-[10.5px]"
                          >
                            <Camera className="h-3 w-3" />
                            <span>Ảnh đội</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleTeamAvatarUpload(idx, 'avatar', e)}
                            />
                          </label>
                          <span className="truncate text-[11px] font-medium text-[#c8fff4]/70">
                            {sourceLabel}
                          </span>
                        </div>

                        <input
                          type="text"
                          value={team.teamName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTeamsDraft((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, teamName: val } : item
                              )
                            );
                          }}
                          placeholder="Tên đội"
                          className="lb-drawer-input lb-drawer-team-name w-full px-3 py-1.5 text-xs"
                        />

                        <div className="lb-drawer-players-grid grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div className="flex min-w-0 items-center gap-2 sm:gap-1.5">
                            <div className="relative shrink-0">
                              <label
                                title="Tải ảnh Tuyển thủ 1"
                                className="relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#e9c27a]/45 bg-black/35 text-[#e9c27a]/75 transition hover:border-[#ffe29b] hover:text-[#ffe29b] sm:h-7 sm:w-7"
                              >
                                <img
                                  src={normalizeAvatarValue(team.player1Avatar) || DEFAULT_AVATAR_IMAGE}
                                  alt={team.player1 || 'Tuyển thủ 1'}
                                  className="h-full w-full object-cover"
                                />
                                <span className="absolute right-0 bottom-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/75 text-[#ffe29b] ring-1 ring-[#e9c27a]/45">
                                  <Camera className="h-2 w-2" />
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleTeamAvatarUpload(idx, 'player1Avatar', e)}
                                />
                              </label>
                              {team.player1Avatar && (
                                <button
                                  type="button"
                                  aria-label="Xóa ảnh Tuyển thủ 1"
                                  title="Xóa ảnh"
                                  onClick={() => handleClearTeamAvatar(idx, 'player1Avatar')}
                                  className="absolute -top-1 -right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#ffb2a4]/70 bg-[#5c1610] text-[#ffe9d6] hover:bg-[#7e1f17] sm:h-4 sm:w-4"
                                >
                                  <X className="h-2.5 w-2.5 sm:h-2 sm:w-2" />
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={team.player1}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTeamsDraft((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, player1: val } : item
                                  )
                                );
                              }}
                              placeholder="Tuyển thủ 1"
                              className="lb-drawer-input min-w-0 flex-1 px-2.5 py-2 text-sm sm:py-1.5 sm:text-xs"
                            />
                          </div>
                          <div className="flex min-w-0 items-center gap-2 sm:gap-1.5">
                            <div className="relative shrink-0">
                              <label
                                title="Tải ảnh Tuyển thủ 2"
                                className="relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#e9c27a]/45 bg-black/35 text-[#e9c27a]/75 transition hover:border-[#ffe29b] hover:text-[#ffe29b] sm:h-7 sm:w-7"
                              >
                                <img
                                  src={normalizeAvatarValue(team.player2Avatar) || DEFAULT_AVATAR_IMAGE}
                                  alt={team.player2 || 'Tuyển thủ 2'}
                                  className="h-full w-full object-cover"
                                />
                                <span className="absolute right-0 bottom-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/75 text-[#ffe29b] ring-1 ring-[#e9c27a]/45">
                                  <Camera className="h-2 w-2" />
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleTeamAvatarUpload(idx, 'player2Avatar', e)}
                                />
                              </label>
                              {team.player2Avatar && (
                                <button
                                  type="button"
                                  aria-label="Xóa ảnh Tuyển thủ 2"
                                  title="Xóa ảnh"
                                  onClick={() => handleClearTeamAvatar(idx, 'player2Avatar')}
                                  className="absolute -top-1 -right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#ffb2a4]/70 bg-[#5c1610] text-[#ffe9d6] hover:bg-[#7e1f17] sm:h-4 sm:w-4"
                                >
                                  <X className="h-2.5 w-2.5 sm:h-2 sm:w-2" />
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={team.player2}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTeamsDraft((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, player2: val } : item
                                  )
                                );
                              }}
                              placeholder="Tuyển thủ 2"
                              className="lb-drawer-input min-w-0 flex-1 px-2.5 py-2 text-sm sm:py-1.5 sm:text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="submit"
                    disabled={saving}
                    className="lb-drawer-btn-primary w-full cursor-pointer rounded-full py-2.5 text-xs font-extrabold tracking-wider uppercase disabled:opacity-55"
                  >
                    Lưu 4 đội
                  </button>
                </form>
              )}

              {drawerTab === 'system' && (
                <div key="tab-system" className="lb-drawer-panel space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => downloadBackupJson(tournamentData)}
                      className="lb-drawer-tile text-xs font-bold"
                    >
                      <span className="lb-drawer-tile-icon lb-drawer-tile-icon--gold">
                        <Download className="h-4 w-4" />
                      </span>
                      <span>Xuất Backup</span>
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="lb-drawer-tile text-xs font-bold"
                    >
                      <span className="lb-drawer-tile-icon lb-drawer-tile-icon--jade">
                        <Upload className="h-4 w-4" />
                      </span>
                      <span>Nhập Backup</span>
                    </button>
                  </div>

                  <div className="lb-drawer-card lb-drawer-card--danger lb-drawer-reset-card flex items-center justify-between gap-3 p-3.5">
                    <div>
                      <p className="lb-drawer-heading text-xs">
                        Reset điểm
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#ffd7cf]/80">
                        Giữ nguyên 4 đội
                      </p>
                    </div>
                    {confirmResetOpen ? (
                      <div className="lb-drawer-reset-actions flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          onClick={handleResetScoresOnly}
                          className="lb-drawer-btn-danger cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-extrabold"
                        >
                          Xác nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetOpen(false)}
                          className="lb-drawer-btn-ghost cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetOpen(true)}
                        className="lb-drawer-btn-danger inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await signOutAdmin();
                      setIsAdmin(false);
                      setUndoModalOpen(false);
                      setDrawerOpen(false);
                    }}
                    className="lb-drawer-btn-ghost flex w-full cursor-pointer items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold text-[#c8fff4] hover:border-[#f06c50]/60 hover:text-[#ffd7cf]"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
