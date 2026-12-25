import { useEffect, useRef, useState } from 'react';
import {
  getRarityMeta,
  getSortedPlayers,
  getStage2AllPlayers,
  getStage2EligiblePlayers,
  getTotalRemainingPrizes,
  MAX_STAGE2_EXTRA_PLAYERS,
  validateStage2Guesses,
} from '../../utils/gachaGiveaway';
import { PrizeThumbnail, RarityBadge } from './PrizeVisual';
import { getPlayerMascot, GufengActionButton } from './Stage1GachaBanner';

// Vị trí 8 người chơi xoay theo quỹ đạo elip quanh Ấn Ngọc chính giữa (lưới 3x3 trên màn hình xl+)
const ORBIT_GRID_CLASS = [
  'xl:col-start-1 xl:row-start-1 xl:justify-self-end xl:self-end xl:translate-x-2 xl:translate-y-1',        // Top 1: trên trái
  'xl:col-start-2 xl:row-start-1 xl:justify-self-center xl:self-start',                                     // Top 2: trên giữa
  'xl:col-start-3 xl:row-start-1 xl:justify-self-start xl:self-end xl:-translate-x-2 xl:translate-y-1',     // Top 3: trên phải
  'xl:col-start-3 xl:row-start-2 xl:justify-self-start xl:self-center xl:translate-x-4 2xl:translate-x-10', // Top 4: phải giữa
  'xl:col-start-3 xl:row-start-3 xl:justify-self-start xl:self-start xl:-translate-x-2 xl:-translate-y-1',  // Top 5: dưới phải
  'xl:col-start-2 xl:row-start-3 xl:justify-self-center xl:self-end',                                       // Top 6: dưới giữa
  'xl:col-start-1 xl:row-start-3 xl:justify-self-end xl:self-start xl:translate-x-2 xl:-translate-y-1',     // Top 7: dưới trái
  'xl:col-start-1 xl:row-start-2 xl:justify-self-end xl:self-center xl:-translate-x-4 2xl:-translate-x-10', // Top 8: trái giữa
];

function CornerFiligree({ colorClass = 'text-[#e9c27a]/60', sizeClass = 'h-3 w-3' }) {
  return (
    <>
      <svg
        viewBox="0 0 14 14"
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 left-1 ${sizeClass} ${colorClass}`}
      >
        <path d="M1 12 V3 Q1 1 3 1 H12" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        <circle cx="3.2" cy="3.2" r="0.9" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 14 14"
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 right-1 ${sizeClass} ${colorClass}`}
      >
        <path d="M13 12 V3 Q13 1 11 1 H2" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        <circle cx="10.8" cy="3.2" r="0.9" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 14 14"
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1 left-1 ${sizeClass} ${colorClass}`}
      >
        <path d="M1 2 V11 Q1 13 3 13 H12" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        <circle cx="3.2" cy="10.8" r="0.9" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 14 14"
        aria-hidden="true"
        className={`pointer-events-none absolute right-1 bottom-1 ${sizeClass} ${colorClass}`}
      >
        <path d="M13 2 V11 Q13 13 11 13 H2" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        <circle cx="10.8" cy="10.8" r="0.9" fill="currentColor" />
      </svg>
    </>
  );
}

function evalCatmullRom(pts, t) {
  const count = pts.length - 1;
  if (count <= 0) return pts[0] || { x: 0, y: 0 };
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * count;
  const idx = Math.min(count - 1, Math.floor(scaled));
  const u = scaled - idx;

  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[Math.min(count, idx + 1)];
  const p3 = pts[Math.min(count, idx + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * u +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * u +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
  };
}

function evalQuadratic(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawStarGlint(ctx, x, y, outerR, rotation, color, alpha) {
  const innerR = outerR * 0.24;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpiritTail(ctx, trail, glowRgb, coreColor) {
  if (trail.length < 2) return;
  for (let i = 1; i < trail.length; i += 1) {
    const frac = i / (trail.length - 1);
    const p0 = trail[i - 1];
    const p1 = trail[i];
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${glowRgb}, ${frac * 0.42})`;
    ctx.lineWidth = 1.5 + frac * 11;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = coreColor;
    ctx.globalAlpha = frac * frac * 0.9;
    ctx.lineWidth = 0.8 + frac * 3.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawSpiritOrb(ctx, x, y, timeMs, primaryRgb, secondaryRgb, coreColor, scale = 1) {
  const glowR = 26 * scale;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, glowR);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.24, `rgba(${primaryRgb}, 0.92)`);
  grad.addColorStop(0.58, `rgba(${secondaryRgb}, 0.34)`);
  grad.addColorStop(1, `rgba(${secondaryRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(x, y, 4.4 * scale, 0, Math.PI * 2);
  ctx.fill();

  drawStarGlint(ctx, x, y, 13 * scale, timeMs * 0.005, coreColor, 0.88);
}

function Stage2SeekerCanvas({ arenaRef, centerSealRef, slotRefs, seeker, onComplete }) {
  const canvasRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!seeker) return undefined;
    let cancelled = false;
    let done = false;
    let rafId = null;
    let fallbackTimer = null;

    const finishOnce = () => {
      if (cancelled || done) return;
      done = true;
      onCompleteRef.current?.();
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const arenaEl = arenaRef?.current;
    const centerEl = centerSealRef?.current;
    const canvas = canvasRef.current;

    if (reducedMotion || !arenaEl || !centerEl || !canvas) {
      fallbackTimer = setTimeout(finishOnce, 450);
      return () => {
        cancelled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
      };
    }

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      fallbackTimer = setTimeout(finishOnce, 450);
      return () => {
        cancelled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
      };
    }

    const toLocalCenter = (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
      };
    };

    const origin = toLocalCenter(centerEl);
    const allSlotCenters = new Map();
    Object.entries(slotRefs.current || {}).forEach(([id, el]) => {
      if (el) allSlotCenters.set(String(id), toLocalCenter(el));
    });

    const targetIds = (seeker.targetPlayerIds || []).map(String);
    const targetPoints = targetIds
      .map((id) => allSlotCenters.get(id))
      .filter(Boolean);

    if (targetPoints.length === 0) {
      fallbackTimer = setTimeout(finishOnce, 450);
      return () => {
        cancelled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
      };
    }

    const targetSet = new Set(targetIds);
    const eligiblePoints = (seeker.eligiblePlayerIds || [])
      .map((id) => ({ id: String(id), pt: allSlotCenters.get(String(id)) }))
      .filter((item) => item.pt);

    const rawDecoys = eligiblePoints
      .filter((item) => !targetSet.has(item.id))
      .map((item) => item.pt);

    // Xáo trộn & chọn 3 điểm mồi nằm lệch góc nhau quanh tâm để đường bay uốn lượn khó đoán
    const shuffled = [...rawDecoys];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const chosenDecoys = [];
    const angleOf = (pt) => Math.atan2(pt.y - origin.y, pt.x - origin.x);
    const angleDiff = (a, b) => {
      const d = Math.abs(a - b) % (Math.PI * 2);
      return d > Math.PI ? Math.PI * 2 - d : d;
    };

    for (const pt of shuffled) {
      if (chosenDecoys.length >= 3) break;
      const ang = angleOf(pt);
      if (chosenDecoys.every((d) => angleDiff(ang, angleOf(d)) > 0.72)) {
        chosenDecoys.push(pt);
      }
    }
    for (const pt of shuffled) {
      if (chosenDecoys.length >= 3) break;
      if (!chosenDecoys.includes(pt)) chosenDecoys.push(pt);
    }

    const baseOrbitR = Math.min(width, height) * 0.35;
    while (chosenDecoys.length < 3) {
      const fallbackAngle =
        (chosenDecoys.length * 2.1 + Math.random() * 0.7) % (Math.PI * 2);
      chosenDecoys.push({
        x: origin.x + Math.cos(fallbackAngle) * baseOrbitR,
        y: origin.y + Math.sin(fallbackAngle) * baseOrbitR,
      });
    }

    const dirSign = Math.random() < 0.5 ? 1 : -1;
    const isTieSplit = seeker.status === 'tie' && targetPoints.length >= 2;
    const mainTarget = targetPoints[0];

    const feintPoints = chosenDecoys.map((pt) => {
      const vx = pt.x - origin.x;
      const vy = pt.y - origin.y;
      const len = Math.hypot(vx, vy) || 1;
      const tx = -vy / len;
      const ty = vx / len;
      const ratio = 0.82 + Math.random() * 0.1;
      const side = (Math.random() < 0.5 ? 1 : -1) * (14 + Math.random() * 14);
      return {
        x: origin.x + vx * ratio + tx * side,
        y: origin.y + vy * ratio + ty * side,
      };
    });

    const launchAngle = angleOf(feintPoints[0]) - dirSign * 0.85;
    const launchPoint = {
      x: origin.x + Math.cos(launchAngle) * Math.min(width, height) * 0.2,
      y: origin.y + Math.sin(launchAngle) * Math.min(width, height) * 0.2,
    };

    let endAnchor = mainTarget;
    if (isTieSplit) {
      const splitAngle = Math.random() * Math.PI * 2;
      endAnchor = {
        x: origin.x + Math.cos(splitAngle) * Math.min(width, height) * 0.14,
        y: origin.y + Math.sin(splitAngle) * Math.min(width, height) * 0.14,
      };
    }

    const preAngle = angleOf(endAnchor) + dirSign * (55 * Math.PI) / 180;
    const preRadius = Math.max(
      Math.hypot(endAnchor.x - origin.x, endAnchor.y - origin.y) * 0.86,
      Math.min(width, height) * 0.26
    );
    const preApproachPoint = {
      x: origin.x + Math.cos(preAngle) * preRadius,
      y: origin.y + Math.sin(preAngle) * preRadius,
    };

    const splinePoints = [
      origin,
      launchPoint,
      feintPoints[0],
      feintPoints[1],
      feintPoints[2],
      preApproachPoint,
      endAnchor,
    ];

    const wavePhase = Math.random() * Math.PI * 2;
    const waveAmp = Math.min(26, Math.max(12, Math.min(width, height) * 0.032));

    const sampleMainPath = (u) => {
      const p = evalCatmullRom(splinePoints, u);
      const eps = 0.008;
      const pA = evalCatmullRom(splinePoints, Math.max(0, u - eps));
      const pB = evalCatmullRom(splinePoints, Math.min(1, u + eps));
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offset =
        waveAmp * Math.sin(u * Math.PI * 3.5 + wavePhase) * Math.sin(u * Math.PI);
      return { x: p.x + nx * offset, y: p.y + ny * offset };
    };

    // Chuẩn bị đường tách tia Bézier cho trường hợp hòa
    const splitArcs = isTieSplit
      ? targetPoints.map((tgt, idx) => {
          const mx = (endAnchor.x + tgt.x) / 2;
          const my = (endAnchor.y + tgt.y) / 2;
          const dx = tgt.x - endAnchor.x;
          const dy = tgt.y - endAnchor.y;
          const len = Math.hypot(dx, dy) || 1;
          const bend = (idx % 2 === 0 ? 1 : -1) * Math.min(72, len * 0.36);
          return {
            p0: endAnchor,
            p1: { x: mx - (dy / len) * bend, y: my + (dx / len) * bend },
            p2: tgt,
            trail: [],
          };
        })
      : [];

    const mainTrail = [];
    const sparks = [];
    const MAX_TRAIL = 28;
    const ARRIVE_MS = 2450;
    const SPLIT_MS = 1880;
    const TOTAL_MS = 2650;
    const startMs = performance.now();
    let lastSparkAt = 0;

    const spawnSpark = (x, y, color, speedScale = 1) => {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 1.15) * speedScale;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.18,
        size: 1.4 + Math.random() * 2.4,
        alpha: 0.9,
        decay: 0.022 + Math.random() * 0.02,
        color,
      });
    };

    const spawnImpactBurst = (pt, colors) => {
      for (let i = 0; i < 18; i += 1) {
        const a = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.2;
        const spd = 1.6 + Math.random() * 3.8;
        sparks.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 1.8 + Math.random() * 2.6,
          alpha: 1,
          decay: 0.04 + Math.random() * 0.02,
          color: colors[i % colors.length],
        });
      }
    };

    let burstSpawned = false;
    let splitFlashAt = -1;

    const frame = (now) => {
      if (cancelled) return;
      const elapsed = now - startMs;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const mainDuration = isTieSplit ? SPLIT_MS : ARRIVE_MS;
      const uMainRaw = Math.min(1, elapsed / mainDuration);
      const uMain = easeInOutCubic(uMainRaw);

      if (elapsed <= mainDuration) {
        const head = sampleMainPath(uMain);
        mainTrail.push(head);
        if (mainTrail.length > MAX_TRAIL) mainTrail.shift();

        // Hào quang thoáng qua khi Linh Quang bay sượt gần ô người chơi (không lộ kết quả trước)
        if (uMain < 0.8) {
          eligiblePoints.forEach(({ pt }) => {
            const dist = Math.hypot(head.x - pt.x, head.y - pt.y);
            if (dist < 95) {
              const strength = (1 - dist / 95) * 0.24;
              const hGrad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 76);
              hGrad.addColorStop(0, `rgba(255, 232, 150, ${strength})`);
              hGrad.addColorStop(0.55, `rgba(126, 240, 214, ${strength * 0.55})`);
              hGrad.addColorStop(1, 'rgba(126, 240, 214, 0)');
              ctx.fillStyle = hGrad;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 76, 0, Math.PI * 2);
              ctx.fill();
            }
          });
        }

        drawSpiritTail(ctx, mainTrail, '126, 240, 214', '#fff5cc');
        drawSpiritOrb(ctx, head.x, head.y, elapsed, '255, 230, 140', '126, 240, 214', '#fffdf2', 1);

        if (elapsed - lastSparkAt > 28) {
          lastSparkAt = elapsed;
          spawnSpark(head.x, head.y, Math.random() < 0.55 ? '#ffe69a' : '#7ef0d6');
        }
      } else if (isTieSplit && elapsed <= ARRIVE_MS) {
        if (splitFlashAt < 0) {
          splitFlashAt = elapsed;
          spawnImpactBurst(endAnchor, ['#fff3c4', '#f3d8ff', '#c084fc']);
        }
        if (mainTrail.length > 0) {
          mainTrail.shift();
          drawSpiritTail(ctx, mainTrail, '126, 240, 214', '#fff5cc');
        }

        const uSplitRaw = Math.min(1, (elapsed - SPLIT_MS) / (ARRIVE_MS - SPLIT_MS));
        const uSplit = easeInOutCubic(uSplitRaw);

        // Chớp sáng khoảnh khắc tách tia
        const flashAge = elapsed - splitFlashAt;
        if (flashAge < 220) {
          const fa = (1 - flashAge / 220) * 0.55;
          const fg = ctx.createRadialGradient(endAnchor.x, endAnchor.y, 0, endAnchor.x, endAnchor.y, 58);
          fg.addColorStop(0, `rgba(255,245,220,${fa})`);
          fg.addColorStop(0.5, `rgba(192,132,252,${fa * 0.6})`);
          fg.addColorStop(1, 'rgba(192,132,252,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(endAnchor.x, endAnchor.y, 58, 0, Math.PI * 2);
          ctx.fill();
        }

        splitArcs.forEach((arc) => {
          const pt = evalQuadratic(arc.p0, arc.p1, arc.p2, uSplit);
          arc.trail.push(pt);
          if (arc.trail.length > 22) arc.trail.shift();
          drawSpiritTail(ctx, arc.trail, '192, 132, 252', '#f8edff');
          drawSpiritOrb(ctx, pt.x, pt.y, elapsed, '243, 216, 255', '192, 132, 252', '#ffffff', 0.92);
        });
      } else {
        // Khoảnh khắc chạm đích: vòng xung kích lan tỏa 200ms trước khi bùng thẻ thắng / hòa
        if (!burstSpawned) {
          burstSpawned = true;
          const colors = isTieSplit
            ? ['#ffffff', '#f3d8ff', '#c084fc', '#ffe69a']
            : ['#ffffff', '#fff3c4', '#ffd24d', '#7ef0d6'];
          targetPoints.forEach((pt) => spawnImpactBurst(pt, colors));
        }

        const impactP = Math.min(1, (elapsed - ARRIVE_MS) / (TOTAL_MS - ARRIVE_MS));
        const easeOut = 1 - Math.pow(1 - impactP, 3);
        const fade = 1 - impactP;

        if (mainTrail.length > 0) {
          mainTrail.shift();
          drawSpiritTail(ctx, mainTrail, '255, 224, 128', '#fffdf2');
        }
        splitArcs.forEach((arc) => {
          if (arc.trail.length > 0) {
            arc.trail.shift();
            drawSpiritTail(ctx, arc.trail, '192, 132, 252', '#f8edff');
          }
        });

        targetPoints.forEach((pt) => {
          const ringR = 16 + easeOut * 86;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = isTieSplit
            ? `rgba(216, 180, 254, ${fade * 0.92})`
            : `rgba(255, 232, 148, ${fade * 0.95})`;
          ctx.lineWidth = 4 * fade + 1;
          ctx.stroke();

          const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 68 * easeOut + 14);
          g.addColorStop(0, isTieSplit ? `rgba(243,216,255,${fade * 0.68})` : `rgba(255,246,196,${fade * 0.72})`);
          g.addColorStop(1, 'rgba(255,232,148,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 68 * easeOut + 14, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Cập nhật & vẽ hạt bụi sao đom đóm
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.97;
        sp.vy *= 0.97;
        sp.alpha -= sp.decay;
        if (sp.alpha <= 0.02) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }
        ctx.globalAlpha = sp.alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (elapsed >= TOTAL_MS) {
        finishOnce();
        return;
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, [seeker?.seq]);

  if (!seeker) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[55] h-full w-full"
    />
  );
}

export default function Stage2GiveawayStage({
  gachaState,
  isAdmin,
  isRollingNumber,
  rollingDisplayNumber,
  stage2Seeker = null,
  onSeekerComplete,
  isSpotlightRunning,
  spotlightPlayerId,
  onSelectPrize,
  onToggleInputUnlocked,
  onToggleExcludeWinners,
  onToggleKeepNumbers,
  onUpdateGuess,
  onUpdateExtraPlayers,
  onFillRandom,
  onClearGuesses,
  onRollNumber,
  onRunSpotlightTieBreak,
  onCancelTieReroll,
  onNextRound,
  onOpenAdminUnlock,
}) {
  const players = getSortedPlayers(gachaState?.players);
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const availablePrizes = prizes.filter((p) => (Number(p.remaining) || 0) > 0);
  const totalRemaining = getTotalRemainingPrizes(prizes);
  const stage2 = gachaState?.stage2 || {};
  const allPlayers = getStage2AllPlayers(players, stage2);
  const extraPlayers = allPlayers.filter((p) => p.isGuest);
  const guesses = stage2.guesses || {};
  const submittedMeta = stage2.submittedMeta || {};
  const lastRoll = stage2.lastRoll || null;

  const selectedPrize =
    prizes.find((p) => p.id === stage2.selectedPrizeId && (Number(p.remaining) || 0) > 0) ||
    availablePrizes[0] ||
    null;
  const selectedPrizeMeta = selectedPrize ? getRarityMeta(selectedPrize.rarity) : null;

  const eligiblePlayers = getStage2EligiblePlayers(players, stage2);
  const eligibleIdSet = new Set(eligiblePlayers.map((p) => String(p.id)));
  const excludedIdSet = new Set(
    (Array.isArray(stage2.excludedPlayerIds) ? stage2.excludedPlayerIds : []).map(String)
  );
  const validation = validateStage2Guesses(eligiblePlayers, guesses);
  const duplicateIdSet = new Set((validation.duplicatePlayerIds || []).map(String));

  const isSeeking = Boolean(stage2Seeker);
  const isAnimatingRoll = isRollingNumber || isSeeking;
  const activeLastRoll = isAnimatingRoll ? null : lastRoll;

  const diffByPlayerId = new Map();
  if (activeLastRoll && Array.isArray(activeLastRoll.diffs)) {
    activeLastRoll.diffs.forEach((d) => {
      diffByPlayerId.set(String(d.playerId), d);
    });
  }

  const tiedIdSet = new Set(
    activeLastRoll?.status === 'tie' ? (activeLastRoll.tiedPlayerIds || []).map(String) : []
  );

  const submittedCount = eligiblePlayers.filter(
    (p) => guesses[p.id] !== undefined && guesses[p.id] !== null && guesses[p.id] !== ''
  ).length;

  const arenaRef = useRef(null);
  const centerSealRef = useRef(null);
  const slotRefs = useRef({});
  const guestMenuRef = useRef(null);

  const [showGuestMenu, setShowGuestMenu] = useState(false);
  const [draftGuests, setDraftGuests] = useState([]);

  useEffect(() => {
    if (!showGuestMenu) return undefined;
    const handleOutside = (e) => {
      if (guestMenuRef.current && !guestMenuRef.current.contains(e.target)) {
        setShowGuestMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setShowGuestMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showGuestMenu]);

  const openGuestPopover = () => {
    if (!showGuestMenu) {
      setDraftGuests(
        extraPlayers.map((g, idx) => ({
          id: g.id,
          name: g.name,
          isGuest: true,
          teamName: 'Khách mời GA',
          guestIndex: idx + 1,
        }))
      );
    }
    setShowGuestMenu((prev) => !prev);
  };

  const handleAddDraftGuest = () => {
    setDraftGuests((prev) => {
      if (prev.length >= MAX_STAGE2_EXTRA_PLAYERS) return prev;
      const usedIds = new Set(prev.map((g) => String(g.id)));
      const nextId =
        ['ga_guest_1', 'ga_guest_2'].find((id) => !usedIds.has(id)) ||
        `ga_guest_${prev.length + 1}`;
      const nextIdx = nextId === 'ga_guest_2' ? 2 : prev.length + 1;
      return [
        ...prev,
        {
          id: nextId,
          name: `Khách mời ${nextIdx}`,
          isGuest: true,
          teamName: 'Khách mời GA',
          guestIndex: nextIdx,
        },
      ];
    });
  };

  const handleApplyGuests = () => {
    onUpdateExtraPlayers?.(draftGuests);
    setShowGuestMenu(false);
  };

  const isTieState = activeLastRoll?.status === 'tie';
  const isResolvedState = activeLastRoll?.status === 'resolved';
  const displayBigNumber = isRollingNumber
    ? rollingDisplayNumber
    : isSeeking
      ? stage2Seeker.finalNumber
      : activeLastRoll?.rolledNumber ?? null;

  const canRoll =
    isAdmin &&
    !isRollingNumber &&
    !isSeeking &&
    !isSpotlightRunning &&
    !isTieState &&
    !isResolvedState &&
    Boolean(selectedPrize) &&
    validation.isValid;

  const renderPlayerSlot = (player, index, { compact = false, extraClass = '' } = {}) => {
    const isEligible = eligibleIdSet.has(String(player.id));
    const isExcludedThisCycle =
      stage2.excludeStage2Winners && !isEligible && excludedIdSet.has(String(player.id));
    const isDuplicate = isEligible && duplicateIdSet.has(String(player.id));
    const rawVal = guesses[player.id];
    const hasValue = rawVal !== undefined && rawVal !== null && rawVal !== '';
    const meta = submittedMeta[player.id];
    const diffInfo = diffByPlayerId.get(String(player.id));
    const isWinner =
      isResolvedState && String(lastRoll.winnerId) === String(player.id);
    const isTied = isTieState && tiedIdSet.has(String(player.id));
    const isSpotlightActive =
      isSpotlightRunning && String(spotlightPlayerId) === String(player.id);

    const canEdit =
      isAdmin &&
      isEligible &&
      !isRollingNumber &&
      !isSeeking &&
      !isSpotlightRunning &&
      !isTieState &&
      !isResolvedState;

    const orbitClass = extraClass || ORBIT_GRID_CLASS[index] || '';
    const mascot = player.isGuest ? null : getPlayerMascot(player, index);

    const filigreeColor = isWinner
      ? 'text-[#fff0b3]'
      : isSpotlightActive
        ? 'text-white'
        : isTied
          ? 'text-[#d8b4fe]'
          : isDuplicate
            ? 'text-[#ff8b7a]'
            : isExcludedThisCycle
              ? 'text-[#e9c27a]/22'
              : player.isGuest
                ? 'text-[#7ef0d6]/65'
                : hasValue
                  ? 'text-[#e9c27a]/68'
                  : 'text-[#e9c27a]/42';

    return (
      <div
        key={player.id}
        className={`relative flex w-full justify-center ${
          compact ? 'max-w-[194px] 2xl:max-w-[216px]' : 'max-w-[206px] 2xl:max-w-[224px]'
        } ${orbitClass} ${isWinner || isSpotlightActive ? 'z-20' : 'z-10'}`}
      >
        {isWinner && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-5 -z-10 rounded-full opacity-90 blur-xl"
            style={{
              background:
                'radial-gradient(circle, rgba(255,224,130,0.48) 0%, rgba(233,194,122,0.18) 52%, transparent 75%)',
            }}
          />
        )}

        <div
          ref={(el) => {
            if (el) slotRefs.current[String(player.id)] = el;
            else delete slotRefs.current[String(player.id)];
          }}
          className={`relative flex w-full min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border text-center transition-all duration-300 ${
            compact
              ? 'px-2.5 py-1.5 sm:px-3 sm:py-2 xl:px-3.5 xl:py-2'
              : 'px-3 py-2.5 sm:px-3.5 sm:py-3 xl:px-4 xl:py-3'
          } ${
            isWinner
              ? 'gacha-winner-ultra-glow scale-[1.04] border-[#fff3be] bg-gradient-to-b from-[#3d2e10]/88 via-[#261b08]/88 to-[#171104]/92 shadow-[0_14px_34px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,244,196,0.55)] backdrop-blur-md xl:scale-[1.07]'
              : isSpotlightActive
                ? 'scale-[1.04] border-white bg-gradient-to-b from-[#6b21a8]/75 via-[#4c1d95]/78 to-[#2e1065]/88 shadow-[0_0_38px_rgba(216,180,254,0.88),inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-md xl:scale-[1.07]'
                : isTied
                  ? 'border-[#d8b4fe]/75 bg-[#240d45]/75 shadow-[0_10px_28px_rgba(0,0,0,0.46),0_0_22px_rgba(192,132,252,0.28),inset_0_1px_0_rgba(233,213,255,0.3)] backdrop-blur-md'
                  : isDuplicate
                    ? 'border-[#ff6b57]/85 bg-[#4a120d]/78 shadow-[0_10px_26px_rgba(0,0,0,0.45),0_0_18px_rgba(224,82,64,0.32),inset_0_1px_0_rgba(255,155,138,0.28)] backdrop-blur-md'
                    : isExcludedThisCycle
                      ? 'border-dashed border-[#e9c27a]/24 bg-[#041a1d]/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-[3px]'
                      : isResolvedState && !isWinner
                        ? 'border-[#e9c27a]/22 bg-gradient-to-b from-[#041c1f]/70 to-[#021114]/78 opacity-55 shadow-[0_8px_22px_rgba(0,0,0,0.36)] backdrop-blur-md'
                        : player.isGuest
                          ? 'border-[#7ef0d6]/40 bg-gradient-to-b from-[#052326]/86 to-[#021316]/92 shadow-[0_12px_28px_rgba(0,0,0,0.46),inset_0_1px_0_rgba(126,240,214,0.22)] backdrop-blur-md hover:border-[#7ef0d6]/70'
                          : hasValue
                            ? 'border-[#e9c27a]/45 bg-gradient-to-b from-[#041c1f]/84 to-[#021114]/90 shadow-[0_12px_28px_rgba(0,0,0,0.46),inset_0_1px_0_rgba(255,234,174,0.24)] backdrop-blur-md hover:border-[#f5d88c]/65'
                            : 'border-[#e9c27a]/28 bg-gradient-to-b from-[#041c1f]/80 to-[#021114]/86 shadow-[0_10px_24px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,234,174,0.16)] backdrop-blur-md hover:border-[#e9c27a]/48'
          }`}
        >
          <CornerFiligree colorClass={filigreeColor} sizeClass="h-3 w-3" />

          {/* Hàng định danh: huy hiệu linh vật / khách mời + hạng + tên */}
          <div className="relative z-10 flex w-full min-w-0 items-center justify-center gap-1.5 text-[11px] leading-none sm:gap-2">
            {player.isGuest ? (
              <span
                className={`flex shrink-0 items-center justify-center rounded-full border bg-[#062426] transition ${
                  compact ? 'h-6 w-6 sm:h-7 sm:w-7' : 'h-7 w-7 sm:h-8 sm:w-8'
                } ${
                  isWinner
                    ? 'border-[#fff0b3] text-[#fff0b3] shadow-[0_0_12px_rgba(255,230,154,0.65)]'
                    : isSpotlightActive
                      ? 'border-white text-white shadow-[0_0_12px_rgba(255,255,255,0.7)]'
                      : isTied
                        ? 'border-[#d8b4fe]/85 text-[#f3e8ff]'
                        : isExcludedThisCycle
                          ? 'border-white/20 text-[#7ef0d6]/35 opacity-55'
                          : 'border-[#7ef0d6]/65 text-[#7ef0d6] shadow-[0_2px_8px_rgba(0,0,0,0.5)]'
                }`}
              >
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
                  <path
                    d="M10 1.8 L11.9 7.6 L18 9.6 L11.9 11.6 L10 17.4 L8.1 11.6 L2 9.6 L8.1 7.6 Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
            ) : (
              mascot && (
                <span
                  className={`shrink-0 overflow-hidden rounded-full border bg-[#041513] transition ${
                    compact ? 'h-6 w-6 sm:h-7 sm:w-7' : 'h-7 w-7 sm:h-8 sm:w-8'
                  } ${
                    isWinner
                      ? 'border-[#fff0b3] shadow-[0_0_12px_rgba(255,230,154,0.65)]'
                      : isSpotlightActive
                        ? 'border-white shadow-[0_0_12px_rgba(255,255,255,0.7)]'
                        : isTied
                          ? 'border-[#d8b4fe]/85'
                          : isExcludedThisCycle
                            ? 'border-white/20 opacity-50 grayscale'
                            : 'border-[#e9c27a]/55 shadow-[0_2px_8px_rgba(0,0,0,0.5)]'
                  }`}
                >
                  <img
                    src={mascot.image}
                    alt={mascot.name}
                    className="h-full w-full scale-[1.42] object-cover object-center"
                  />
                </span>
              )
            )}
            <div className="flex min-w-0 flex-col items-start text-left">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    isExcludedThisCycle
                      ? 'text-[#d4e6e0]/45'
                      : isWinner
                        ? 'text-[#ffe89e]'
                        : player.isGuest
                          ? 'text-[#7ef0d6]'
                          : 'text-[#e9c27a]/85'
                  }`}
                >
                  {player.isGuest ? `KM${player.guestIndex}` : String(player.rank).padStart(2, '0')}
                </span>
                {meta?.source === 'player' && hasValue && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]"
                    title="Từ thiết bị người chơi"
                  />
                )}
              </div>
              <span
                title={player.name}
                className={`tyhb-s2-stroke max-w-[122px] min-w-0 truncate text-[12px] font-semibold tracking-[0.01em] sm:text-[12.5px] ${
                  isWinner
                    ? 'text-[#fffdf5]'
                    : isExcludedThisCycle
                      ? 'text-[#d4e6e0]/52'
                      : isTied
                        ? 'text-[#f3e8ff]'
                        : 'text-[#fbefd2]/95'
                }`}
              >
                {player.name}
              </span>
            </div>
          </div>

          {/* Đường chỉ vàng mảnh ngăn cách */}
          <div
            aria-hidden="true"
            className={`relative z-10 mt-2 h-px w-full bg-gradient-to-r from-transparent ${
              isWinner
                ? 'via-[#ffe89e]/65'
                : isTied
                  ? 'via-[#d8b4fe]/45'
                  : isDuplicate
                    ? 'via-[#ff8b7a]/55'
                    : isExcludedThisCycle
                      ? 'via-[#e9c27a]/18'
                      : 'via-[#e9c27a]/32'
            } to-transparent`}
          />

          {/* Con số của người chơi */}
          {canEdit ? (
            <input
              type="number"
              min={1}
              max={99}
              step={1}
              inputMode="numeric"
              value={hasValue ? rawVal : ''}
              onChange={(e) => onUpdateGuess(player.id, e.target.value)}
              placeholder="—"
              className={`tyhb-s2-stroke relative z-10 w-full border-b border-transparent bg-transparent text-center font-['Chonburi','Maitree',serif] leading-none font-normal lining-nums tabular-nums outline-none transition [appearance:textfield] placeholder:text-[#e9c27a]/22 [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none ${
                compact
                  ? 'mt-1 text-2xl sm:text-3xl xl:text-[38px] 2xl:text-[44px]'
                  : 'mt-1.5 text-3xl sm:text-4xl xl:text-[44px] 2xl:text-[50px]'
              } ${
                isDuplicate
                  ? 'text-[#ff8b7a] focus:border-[#ff8b7a]/65'
                  : 'text-[#fffdf7] hover:text-[#fff3c4] focus:border-[#e9c27a]/60 focus:text-[#f5d27a]'
              }`}
            />
          ) : (
            <div
              className={`relative z-10 font-['Chonburi','Maitree',serif] leading-none font-normal lining-nums tabular-nums ${
                compact
                  ? 'mt-1 text-2xl sm:text-3xl xl:text-[38px] 2xl:text-[44px]'
                  : 'mt-1.5 text-3xl sm:text-4xl xl:text-[44px] 2xl:text-[50px]'
              } ${
                isWinner
                  ? 'tyhb-s2-stroke text-white [text-shadow:0_0_24px_rgba(255,235,150,0.95)]'
                  : isSpotlightActive
                    ? 'tyhb-s2-stroke text-white [text-shadow:0_0_22px_#fff]'
                    : isTied
                      ? 'tyhb-s2-stroke text-[#f3d8ff]'
                      : isExcludedThisCycle
                        ? 'text-[#e5f0ec]/26'
                        : hasValue
                          ? 'tyhb-s2-stroke text-[#fbefd2]'
                          : 'text-[#e9c27a]/22'
              }`}
            >
              {hasValue ? String(rawVal) : '—'}
            </div>
          )}

          {/* Nhãn độ lệch / trạng thái */}
          <div className="relative z-10 mt-1.5 flex min-h-[20px] items-center justify-center">
            {isWinner ? (
              <span className="inline-flex items-center rounded-full border border-[#ffe89e]/75 bg-[#e9c27a]/22 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#fff2c2] tabular-nums uppercase shadow-[0_0_12px_rgba(255,222,120,0.35)]">
                {lastRoll.isExact ? '±0 · Thắng' : `±${lastRoll.winnerDiff} · Thắng`}
              </span>
            ) : isTied ? (
              <span className="inline-flex items-center rounded-full border border-[#d8b4fe]/60 bg-[#581c87]/55 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#f3e8ff] tabular-nums uppercase">
                Hòa ±{lastRoll.minDiff}
              </span>
            ) : diffInfo ? (
              <span className="inline-flex items-center rounded-full border border-[#e9c27a]/24 bg-[#031417]/60 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#fbefd2]/75 tabular-nums uppercase">
                ±{diffInfo.diff}
              </span>
            ) : isDuplicate ? (
              <span className="inline-flex items-center rounded-full border border-[#ff6b57]/70 bg-[#5c1610]/70 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#ffb2a4] uppercase">
                Trùng số
              </span>
            ) : isExcludedThisCycle ? (
              <span className="inline-flex items-center rounded-full border border-white/12 bg-[#031417]/45 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-[#d4e6e0]/58 uppercase">
                Nghỉ vòng
              </span>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <style>{`
        @keyframes tyhbS2CompassSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes tyhbS2CompassRoll {
          from { transform: rotate(0deg); }
          to { transform: rotate(-360deg); }
        }
        @keyframes tyhbS2DialBreath {
          0%, 100% { transform: scale(0.96); opacity: 0.72; }
          50% { transform: scale(1.06); opacity: 1; }
        }
        @keyframes tyhbS2WinnerRays {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
        .tyhb-s2-compass-slow {
          transform-origin: 300px 300px;
          animation: tyhbS2CompassSlow 90s linear infinite;
        }
        .tyhb-s2-compass-roll {
          transform-origin: 110px 110px;
          animation: tyhbS2CompassRoll 3.2s linear infinite;
        }
        .tyhb-s2-dial-breath {
          animation: tyhbS2DialBreath 3.4s ease-in-out infinite;
        }
        .tyhb-s2-winner-rays {
          animation: tyhbS2WinnerRays 14s linear infinite;
        }
        .tyhb-s2-stroke {
          paint-order: stroke fill;
          -webkit-text-stroke: 2px rgba(2, 16, 19, 0.9);
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
        }
        @media (prefers-reduced-motion: reduce) {
          .tyhb-s2-compass-slow,
          .tyhb-s2-compass-roll,
          .tyhb-s2-dial-breath,
          .tyhb-s2-winner-rays {
            animation: none;
          }
        }
      `}</style>

      {/* Ngự Bảng Phần Thưởng: dải ngọc cổ phong mảnh, sang, không đóng hộp nặng */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-2.5 overflow-visible rounded-2xl border border-[#e9c27a]/30 bg-gradient-to-r from-[#041a1d]/80 via-[#052326]/72 to-[#041a1d]/80 px-3.5 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,232,168,0.22)] backdrop-blur-md sm:gap-3 sm:px-4">
        <CornerFiligree colorClass="text-[#e9c27a]/55" sizeClass="h-2.5 w-2.5" />

        <div className="relative z-10 flex min-w-0 items-center gap-3 sm:gap-3.5">
          {selectedPrize ? (
            <>
              <div className="relative shrink-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -m-2 rounded-full opacity-55 blur-xl"
                  style={{
                    background: `radial-gradient(circle, ${selectedPrizeMeta?.glowColor || 'rgba(233,194,122,0.5)'} 0%, transparent 72%)`,
                  }}
                />
                <PrizeThumbnail
                  image={selectedPrize.image}
                  name={selectedPrize.name}
                  rarity={selectedPrize.rarity}
                  size="lg"
                  frameless
                  className="relative h-12 w-12 shrink-0 sm:h-16 sm:w-16 xl:h-[72px] xl:w-[72px]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#e9c27a]/38 bg-[#e9c27a]/12 px-2 py-0.5 text-[10px] font-bold tracking-[0.18em] text-[#ffe69a] uppercase tabular-nums">
                    Lượt {stage2.roundId || 1}
                  </span>
                  <RarityBadge rarity={selectedPrize.rarity} />
                </div>
                <p className="tyhb-s2-stroke mt-0.5 truncate font-['Maitree',serif] text-lg leading-[1.25] font-bold tracking-wide text-[#fffdf7] sm:text-xl xl:text-2xl">
                  {selectedPrize.name}
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#fbefd2]/65">Đã hết quà</p>
          )}
        </div>

        {isAdmin && (
          <div className="relative z-10 flex w-full flex-wrap items-center gap-1.5 lg:w-auto">
            {availablePrizes.length > 0 && (
              <select
                id="stage2-prize-select"
                aria-label="Chọn quà"
                disabled={isRollingNumber || isSeeking || isSpotlightRunning || isTieState}
                value={selectedPrize?.id || ''}
                onChange={(e) => onSelectPrize(e.target.value)}
                className="min-w-0 max-w-full flex-1 cursor-pointer rounded-full border border-[#e9c27a]/38 bg-[#031517]/88 px-3 py-1.5 text-xs font-medium text-[#fbefd2] shadow-[inset_0_1px_0_rgba(255,232,168,0.12)] outline-none transition hover:border-[#e9c27a]/65 focus:border-[#ffe69a] disabled:opacity-45 sm:max-w-[220px] sm:flex-none"
              >
                {availablePrizes.map((prize) => (
                  <option key={prize.id} value={prize.id}>
                    {prize.name} ({prize.remaining})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={isRollingNumber || isSeeking || isSpotlightRunning || isTieState || isResolvedState || !selectedPrize}
              onClick={onToggleInputUnlocked}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-[0.1em] uppercase transition disabled:opacity-40 ${
                stage2.inputUnlocked
                  ? 'gacha-unlock-pulse border-emerald-300/90 bg-emerald-500/22 text-emerald-100 shadow-[inset_0_1px_0_rgba(209,250,229,0.3)]'
                  : 'border-[#e9c27a]/42 bg-[#062426]/65 text-[#ffe69a] hover:border-[#ffe69a] hover:bg-[#093235]/80'
              }`}
            >
              {stage2.inputUnlocked ? `Khóa (${submittedCount}/${eligiblePlayers.length})` : 'Mở nhập'}
            </button>

            <button
              type="button"
              onClick={onToggleExcludeWinners}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                stage2.excludeStage2Winners
                  ? 'border-[#e9c27a]/50 bg-[#e9c27a]/12 text-[#fff0c4]'
                  : 'border-white/15 bg-black/20 text-[#d8e3df]/65 hover:border-[#e9c27a]/35 hover:text-[#fbefd2]'
              }`}
              title="Loại người đã trúng GĐ2 trong cùng vòng"
            >
              {stage2.excludeStage2Winners
                ? `V${stage2.cycleCount || 1}: ${excludedIdSet.size}/${allPlayers.length}`
                : 'Trúng lại'}
            </button>

            {/* Nút & Popover Khách mời đặc biệt (1–2 người) */}
            <div ref={guestMenuRef} className="relative">
              <button
                type="button"
                disabled={isRollingNumber || isSeeking || isSpotlightRunning || isTieState || isResolvedState}
                onClick={openGuestPopover}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition disabled:opacity-40 ${
                  extraPlayers.length > 0
                    ? 'border-[#7ef0d6]/60 bg-[#0d4640]/65 text-[#b9ffec] hover:border-[#b9ffec]'
                    : 'border-white/15 bg-black/20 text-[#d8e3df]/75 hover:border-[#7ef0d6]/45 hover:text-[#d8fff5]'
                }`}
                title="Thêm tối đa 2 khách mời đặc biệt chỉ tham gia Giveaway"
              >
                Khách ({extraPlayers.length}/{MAX_STAGE2_EXTRA_PLAYERS})
              </button>

              {showGuestMenu && (
                <div className="absolute top-full left-0 z-50 mt-2 w-[min(300px,calc(100vw-2rem))] rounded-2xl border border-[#7ef0d6]/40 bg-[#041a1d]/96 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.72)] backdrop-blur-xl sm:right-0 sm:left-auto">
                  <div className="flex items-center justify-between gap-2 border-b border-[#7ef0d6]/18 pb-2">
                    <span className="font-['Maitree',serif] text-sm font-bold text-[#e6fffa]">
                      Khách mời GA ({draftGuests.length}/{MAX_STAGE2_EXTRA_PLAYERS})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowGuestMenu(false)}
                      aria-label="Đóng"
                      className="cursor-pointer rounded-full px-1.5 text-sm text-white/55 hover:text-white"
                    >
                      ×
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    {draftGuests.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#7ef0d6]/25 bg-black/25 px-3 py-2 text-[11px] text-[#b8e6dc]/65">
                        Chỉ dùng cho màn Giveaway, không ảnh hưởng 8 tuyển thủ chính.
                      </p>
                    ) : (
                      draftGuests.map((guest, idx) => (
                        <div key={guest.id} className="flex items-center gap-1.5">
                          <span className="inline-flex shrink-0 items-center rounded-full border border-[#7ef0d6]/45 bg-[#0e423d]/70 px-1.5 py-0.5 text-[10px] font-bold text-[#9bfbe6]">
                            KM{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={guest.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftGuests((prev) =>
                                prev.map((g) => (g.id === guest.id ? { ...g, name: val } : g))
                              );
                            }}
                            placeholder={`Khách mời ${idx + 1}`}
                            className="min-w-0 flex-1 rounded-lg border border-[#7ef0d6]/25 bg-[#021214] px-2.5 py-1.5 text-xs text-[#fffdf7] outline-none focus:border-[#7ef0d6]"
                          />
                          <button
                            type="button"
                            aria-label={`Xóa khách mời ${idx + 1}`}
                            onClick={() =>
                              setDraftGuests((prev) => prev.filter((g) => g.id !== guest.id))
                            }
                            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-[#ffb2a4]/80 hover:border-[#ff6b57]/70 hover:bg-[#4a120d]/60 hover:text-white"
                          >
                            ×
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    {draftGuests.length < MAX_STAGE2_EXTRA_PLAYERS ? (
                      <button
                        type="button"
                        onClick={handleAddDraftGuest}
                        className="cursor-pointer rounded-full border border-[#7ef0d6]/45 bg-[#0c3d39]/55 px-3 py-1.5 text-[11px] font-semibold text-[#c5fff1] transition hover:border-[#b9ffec]"
                      >
                        + Thêm khách mời
                      </button>
                    ) : (
                      <span className="text-[10.5px] text-[#7ef0d6]/70">Tối đa 2 khách</span>
                    )}
                    <button
                      type="button"
                      onClick={handleApplyGuests}
                      className="cursor-pointer rounded-full border border-[#ffe29b]/80 bg-gradient-to-b from-[#e9c27a] to-[#b57a29] px-3.5 py-1.5 text-[11px] font-bold text-[#1c1208] transition hover:brightness-110"
                    >
                      Áp dụng
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleKeepNumbers}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                stage2.keepNumbersAfterRound
                  ? 'border-[#7dd3fc]/55 bg-[#0ea5e9]/15 text-[#cceeff]'
                  : 'border-white/15 bg-black/20 text-[#d8e3df]/65 hover:border-[#e9c27a]/35 hover:text-[#fbefd2]'
              }`}
            >
              {stage2.keepNumbersAfterRound ? 'Giữ số' : 'Xóa sau lượt'}
            </button>

            <button
              type="button"
              disabled={isRollingNumber || isSeeking || isSpotlightRunning || isTieState || isResolvedState}
              onClick={onFillRandom}
              className="cursor-pointer rounded-full border border-[#e9c27a]/24 bg-[#041b1e]/55 px-2.5 py-1.5 text-[11px] font-semibold text-[#fbefd2]/82 transition hover:border-[#e9c27a]/60 hover:text-[#fffdf7] disabled:opacity-35"
            >
              Ngẫu nhiên
            </button>

            <button
              type="button"
              disabled={isRollingNumber || isSeeking || isSpotlightRunning || isTieState || isResolvedState}
              onClick={onClearGuesses}
              className="cursor-pointer rounded-full border border-white/15 bg-black/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#fbefd2]/60 transition hover:border-[#ff6b57]/70 hover:bg-[#4a120d]/45 hover:text-[#ffb2a4] disabled:opacity-35"
            >
              Xóa
            </button>
          </div>
        )}
      </div>

      {/* Đấu trường trung tâm: NGUYỆT LUÂN BÁT PHƯƠNG · 8 NGỌC BÀI XUNG QUANH */}
      <div
        ref={arenaRef}
        className="tyhb-hide-scrollbar relative flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-1 py-2.5 sm:py-3 xl:items-center xl:py-4"
      >
        {/* La bàn thiên văn cổ phong phía sau */}
        <svg
          viewBox="0 0 600 600"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 hidden h-[min(74vh,610px)] w-[min(74vh,610px)] -translate-x-1/2 -translate-y-1/2 overflow-visible xl:block"
        >
          <defs>
            <linearGradient id="tyhbS2ArenaRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#f3cf7c" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#7ef0d6" stopOpacity="0.45" />
            </linearGradient>
          </defs>

          {/* 4 trục tứ phương mảnh */}
          <line x1="300" y1="24" x2="300" y2="576" stroke="#e9c27a" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 8" />
          <line x1="24" y1="300" x2="576" y2="300" stroke="#e9c27a" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 8" />

          {/* Vòng quỹ đạo lớn nét đứt chuyển sắc ngọc–vàng */}
          <circle
            cx="300"
            cy="300"
            r="268"
            fill="none"
            stroke="url(#tyhbS2ArenaRing)"
            strokeWidth="1.25"
            strokeDasharray="6 10"
            opacity="0.58"
          />

          {/* 8 chấm sao hình thoi chỉ về 8 ngọc bài */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const sx = 300 + Math.cos(rad) * 268;
            const sy = 300 + Math.sin(rad) * 268;
            return (
              <rect
                key={deg}
                x={sx - 3.2}
                y={sy - 3.2}
                width="6.4"
                height="6.4"
                fill={deg % 90 === 0 ? '#ffe7a3' : '#7ef0d6'}
                fillOpacity="0.62"
                transform={`rotate(45 ${sx} ${sy})`}
              />
            );
          })}

          {/* Vòng bát giác thiên văn xoay chậm */}
          <g className="tyhb-s2-compass-slow">
            <circle cx="300" cy="300" r="196" fill="none" stroke="#e9c27a" strokeOpacity="0.22" strokeWidth="1" />
            <polygon
              points="300,108 436,164 492,300 436,436 300,492 164,436 108,300 164,164"
              fill="none"
              stroke="#ffe6a3"
              strokeOpacity="0.16"
              strokeWidth="0.9"
            />
            {[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <circle
                  key={deg}
                  cx={300 + Math.cos(rad) * 196}
                  cy={300 + Math.sin(rad) * 196}
                  r="1.9"
                  fill="#ffe7a3"
                  fillOpacity="0.4"
                />
              );
            })}
          </g>
        </svg>

        {(() => {
          const isExtended = allPlayers.length > 8;
          const centerEl = (
            <div
              className={`col-span-full flex flex-col items-center justify-center py-1 text-center xl:col-span-1 xl:col-start-2 xl:py-0 ${
                isExtended ? 'xl:row-start-2 xl:row-span-2' : 'xl:row-start-2'
              }`}
            >
            <div className="relative flex flex-col items-center justify-center">
              {/* Tia sáng vàng xoay chậm phía sau khi đã có kết quả */}
              {isResolvedState && (
                <div
                  aria-hidden="true"
                  className="tyhb-s2-winner-rays pointer-events-none absolute top-1/2 left-1/2 h-[290px] w-[290px] rounded-full opacity-55 blur-[2px] xl:h-[340px] xl:w-[340px]"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(255,228,140,0.34) 0deg 8deg, transparent 8deg 30deg)',
                    WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 18%, transparent 72%)',
                    maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 18%, transparent 72%)',
                  }}
                />
              )}

              {/* Hào quang hô hấp sau Ấn Ngọc */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[56px] transition-all duration-500 xl:h-72 xl:w-72 ${
                  isRollingNumber || isSeeking || isResolvedState || isTieState ? '' : 'tyhb-s2-dial-breath'
                }`}
                style={{
                  background: isTieState
                    ? 'radial-gradient(circle, rgba(192,132,252,0.52) 0%, transparent 72%)'
                    : isResolvedState
                      ? 'radial-gradient(circle, rgba(255,222,120,0.58) 0%, transparent 72%)'
                      : isRollingNumber || isSeeking
                        ? 'radial-gradient(circle, rgba(233,194,122,0.5) 0%, transparent 72%)'
                        : 'radial-gradient(circle, rgba(126,240,214,0.22) 0%, rgba(233,194,122,0.14) 45%, transparent 72%)',
                }}
              />

              {/* Ấn Ngọc tròn */}
              <div
                ref={centerSealRef}
                className={`relative flex flex-col items-center justify-center rounded-full backdrop-blur-md ${
                  isExtended
                    ? 'h-[156px] w-[156px] sm:h-[172px] sm:w-[172px] xl:h-[186px] xl:w-[186px] 2xl:h-[224px] 2xl:w-[224px]'
                    : 'h-[164px] w-[164px] sm:h-[184px] sm:w-[184px] xl:h-[204px] xl:w-[204px] 2xl:h-[232px] 2xl:w-[232px]'
                }`}
                style={{
                  background: isTieState
                    ? 'radial-gradient(circle, rgba(46,16,101,0.92) 0%, rgba(29,11,64,0.82) 66%, rgba(16,6,36,0.46) 90%, transparent 100%)'
                    : isResolvedState
                      ? 'radial-gradient(circle, rgba(48,32,8,0.90) 0%, rgba(22,24,18,0.82) 66%, rgba(4,26,29,0.48) 90%, transparent 100%)'
                      : 'radial-gradient(circle, rgba(3,21,24,0.90) 0%, rgba(4,26,29,0.78) 65%, rgba(5,32,35,0.42) 88%, transparent 100%)',
                  boxShadow: isTieState
                    ? '0 16px 46px rgba(0,0,0,0.58), 0 0 36px rgba(192,132,252,0.34), inset 0 1px 0 rgba(233,213,255,0.32)'
                    : isResolvedState || isSeeking
                      ? '0 18px 50px rgba(0,0,0,0.6), 0 0 42px rgba(255,222,120,0.38), inset 0 1px 0 rgba(255,244,196,0.45)'
                      : '0 16px 44px rgba(0,0,0,0.56), inset 0 1px 0 rgba(255,234,174,0.28)',
                }}
              >
                {/* Viền kim hoàn SVG của Ấn Ngọc */}
                <svg
                  viewBox="0 0 220 220"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                >
                  <circle
                    cx="110"
                    cy="110"
                    r="104"
                    fill="none"
                    stroke={isTieState ? '#d8b4fe' : isResolvedState || isSeeking ? '#fff0b3' : '#e9c27a'}
                    strokeOpacity={isResolvedState || isTieState || isSeeking ? '0.88' : '0.62'}
                    strokeWidth="1.6"
                  />
                  <circle
                    cx="110"
                    cy="110"
                    r="94"
                    fill="none"
                    stroke={isTieState ? '#c084fc' : '#f3cf7c'}
                    strokeOpacity={isRollingNumber ? '0.85' : '0.42'}
                    strokeWidth={isRollingNumber ? '1.8' : '1.1'}
                    strokeDasharray="3 6"
                    className={isRollingNumber ? 'tyhb-s2-compass-roll' : undefined}
                  />
                  {/* 4 chốt ngọc tứ phương */}
                  {[0, 90, 180, 270].map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    const px = 110 + Math.cos(rad) * 104;
                    const py = 110 + Math.sin(rad) * 104;
                    return (
                      <rect
                        key={deg}
                        x={px - 3.4}
                        y={py - 3.4}
                        width="6.8"
                        height="6.8"
                        fill={isTieState ? '#f3e8ff' : '#ffe69a'}
                        stroke="#04181b"
                        strokeWidth="1"
                        transform={`rotate(45 ${px} ${py})`}
                      />
                    );
                  })}
                  {/* Đóa sen nhỏ trên đỉnh 12 giờ */}
                  <g transform="translate(110 6)" className={isTieState ? 'text-[#e9d5ff]' : 'text-[#ffe69a]'}>
                    <path d="M0 -11 C-2.6 -7.2 -2.6 -2.4 0 1 C2.6 -2.4 2.6 -7.2 0 -11 Z" fill="currentColor" />
                    <path d="M-0.8 0.5 C-5.2 -0.5 -7.8 -3.6 -8.4 -7.2 C-4.8 -6.2 -2.2 -3.2 -0.8 0.5 Z" fill="currentColor" fillOpacity="0.88" />
                    <path d="M0.8 0.5 C5.2 -0.5 7.8 -3.6 8.4 -7.2 C4.8 -6.2 2.2 -3.2 0.8 0.5 Z" fill="currentColor" fillOpacity="0.88" />
                  </g>
                </svg>

                {/* Con số chính */}
                <div
                  className={`relative font-['Chonburi','Maitree',serif] leading-none font-normal lining-nums tabular-nums select-none transition-all duration-300 ${
                    isResolvedState
                      ? 'gacha-number-supernova tyhb-s2-stroke text-white'
                      : isTieState
                        ? 'tyhb-s2-stroke text-[#f3d8ff] [text-shadow:0_0_40px_rgba(192,132,252,0.85)]'
                        : isRollingNumber || isSeeking
                          ? 'tyhb-s2-stroke text-[#fff7d6] [text-shadow:0_0_34px_rgba(233,194,122,0.8)]'
                          : 'tyhb-s2-stroke text-[#f5d88c]/75'
                  }`}
                  style={{ fontSize: 'clamp(62px, 7.6vw, 118px)' }}
                >
                  {displayBigNumber !== null ? String(displayBigNumber).padStart(2, '0') : '--'}
                </div>
              </div>
            </div>

            {/* Nhãn trạng thái dưới Ấn Ngọc */}
            <div className="mt-2.5 flex min-h-[26px] items-center justify-center">
              {isRollingNumber || isSeeking ? null : isTieState ? (
                <p className="rounded-full border border-[#d8b4fe]/60 bg-[#2e1065]/75 px-3.5 py-0.5 text-xs font-bold tracking-[0.18em] text-[#f3e8ff] uppercase backdrop-blur-sm">
                  Hòa {tiedIdSet.size} người · ±{lastRoll.minDiff}
                </p>
              ) : isResolvedState ? (
                <p className="rounded-full border border-[#ffe89e]/70 bg-[#2c1f06]/82 px-4 py-1 text-xs font-bold tracking-[0.1em] text-[#fff0bf] shadow-[0_0_18px_rgba(255,222,120,0.3)] backdrop-blur-sm sm:text-sm">
                  {lastRoll.winnerName} · {lastRoll.isExact ? '±0' : `±${lastRoll.winnerDiff}`}
                </p>
              ) : !validation.isValid && eligiblePlayers.length > 0 ? (
                <p className="rounded-full border border-[#ff6b57]/55 bg-[#4a120d]/72 px-3.5 py-0.5 text-[11px] font-semibold text-[#ffb2a4] backdrop-blur-sm">
                  {duplicateIdSet.size > 0
                    ? 'Trùng số'
                    : `Cần ${eligiblePlayers.length} số (1–99)`}
                </p>
              ) : null}
            </div>

            {/* Nút hành động chính */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {!isAdmin ? (
                <button
                  type="button"
                  onClick={onOpenAdminUnlock}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/65 bg-gradient-to-b from-[#083033]/88 to-[#041a1d]/92 px-6 py-2 text-[11px] font-bold tracking-[0.2em] text-[#ffe69a] uppercase shadow-[0_8px_22px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,234,174,0.3)] backdrop-blur-sm transition hover:border-[#fff0bd] hover:text-white"
                >
                  Mở khóa BTC
                </button>
              ) : isTieState ? (
                <>
                  <button
                    type="button"
                    disabled={isSpotlightRunning}
                    onClick={onRunSpotlightTieBreak}
                    className="cursor-pointer rounded-full border border-[#f3e8ff]/85 bg-gradient-to-b from-[#9333ea] to-[#581c87] px-5 py-2 text-xs font-bold tracking-[0.14em] text-white uppercase shadow-[0_8px_24px_rgba(88,28,135,0.55),inset_0_1px_0_rgba(255,255,255,0.4)] transition hover:brightness-110 disabled:opacity-50"
                  >
                    {isSpotlightRunning ? 'Đang chọn...' : 'Đèn định đoạt'}
                  </button>
                  <button
                    type="button"
                    disabled={isSpotlightRunning}
                    onClick={onCancelTieReroll}
                    className="cursor-pointer rounded-full border border-[#e9c27a]/55 bg-[#051f22]/82 px-5 py-2 text-xs font-semibold tracking-[0.14em] text-[#fbefd2] uppercase shadow-[0_8px_20px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,234,174,0.22)] transition hover:border-[#ffe69a] hover:text-white disabled:opacity-45"
                  >
                    Quay lại
                  </button>
                </>
              ) : isResolvedState ? (
                <GufengActionButton
                  variant="gold"
                  size="sm"
                  disabled={totalRemaining === 0}
                  onClick={onNextRound}
                >
                  {totalRemaining > 0 ? 'Lượt tiếp' : 'Hết quà'}
                </GufengActionButton>
              ) : (
                <GufengActionButton
                  variant="crimson"
                  size="sm"
                  disabled={!canRoll}
                  onClick={onRollNumber}
                >
                  {isRollingNumber ? 'Đang quay...' : 'Quay số'}
                </GufengActionButton>
              )}
            </div>
            </div>
          );

          if (!isExtended) {
            return (
              <div className="relative z-10 my-auto grid w-full max-w-[1080px] grid-cols-2 items-center justify-items-center gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-4 xl:h-full xl:grid-cols-[minmax(0,1fr)_minmax(240px,1.15fr)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] xl:gap-4">
                {centerEl}
                {allPlayers.map((player, index) => renderPlayerSlot(player, index))}
              </div>
            );
          }

          // Bố cục đối xứng 1 DOM node duy nhất cho 9 người (1 trên + 4 trái + 4 phải) & 10 người (1 trên + 1 dưới + 4 trái + 4 phải)
          const extendedPosByIndex =
            allPlayers.length === 9
              ? {
                  1: 'xl:col-start-2 xl:row-start-1 xl:justify-self-center xl:self-start',
                  0: 'xl:col-start-1 xl:row-start-1 xl:justify-self-end xl:self-end xl:translate-x-5',
                  7: 'xl:col-start-1 xl:row-start-2 xl:justify-self-end xl:self-center xl:-translate-x-2',
                  6: 'xl:col-start-1 xl:row-start-3 xl:justify-self-end xl:self-center xl:-translate-x-2',
                  8: 'xl:col-start-1 xl:row-start-4 xl:justify-self-end xl:self-start xl:translate-x-5',
                  2: 'xl:col-start-3 xl:row-start-1 xl:justify-self-start xl:self-end xl:-translate-x-5',
                  3: 'xl:col-start-3 xl:row-start-2 xl:justify-self-start xl:self-center xl:translate-x-2',
                  4: 'xl:col-start-3 xl:row-start-3 xl:justify-self-start xl:self-center xl:translate-x-2',
                  5: 'xl:col-start-3 xl:row-start-4 xl:justify-self-start xl:self-start xl:-translate-x-5',
                }
              : {
                  1: 'xl:col-start-2 xl:row-start-1 xl:justify-self-center xl:self-start',
                  5: 'xl:col-start-2 xl:row-start-4 xl:justify-self-center xl:self-end',
                  0: 'xl:col-start-1 xl:row-start-1 xl:justify-self-end xl:self-end xl:translate-x-5',
                  7: 'xl:col-start-1 xl:row-start-2 xl:justify-self-end xl:self-center xl:-translate-x-2',
                  6: 'xl:col-start-1 xl:row-start-3 xl:justify-self-end xl:self-center xl:-translate-x-2',
                  8: 'xl:col-start-1 xl:row-start-4 xl:justify-self-end xl:self-start xl:translate-x-5',
                  2: 'xl:col-start-3 xl:row-start-1 xl:justify-self-start xl:self-end xl:-translate-x-5',
                  3: 'xl:col-start-3 xl:row-start-2 xl:justify-self-start xl:self-center xl:translate-x-2',
                  4: 'xl:col-start-3 xl:row-start-3 xl:justify-self-start xl:self-center xl:translate-x-2',
                  9: 'xl:col-start-3 xl:row-start-4 xl:justify-self-start xl:self-start xl:-translate-x-5',
                };

          return (
            <div className="relative z-10 my-auto grid w-full max-w-[1140px] grid-cols-2 items-center justify-items-center gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-4 xl:h-full xl:grid-cols-[minmax(0,1fr)_minmax(236px,1.05fr)_minmax(0,1fr)] xl:grid-rows-4 xl:gap-x-3 xl:gap-y-2">
              {centerEl}
              {allPlayers.map((player, index) =>
                renderPlayerSlot(player, index, {
                  compact: true,
                  extraClass: extendedPosByIndex[index] || '',
                })
              )}
            </div>
          );
        })()}

        {/* Hiệu ứng Linh Quang uốn lượn dò tìm số gần đúng trong 2.65s sau khi số khóa */}
        {stage2Seeker && (
          <Stage2SeekerCanvas
            arenaRef={arenaRef}
            centerSealRef={centerSealRef}
            slotRefs={slotRefs}
            seeker={stage2Seeker}
            onComplete={onSeekerComplete}
          />
        )}
      </div>
    </div>
  );
}
