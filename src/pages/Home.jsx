import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import '../components/landing/landing.css';
import LandingDefs, { TftMarkSvg } from '../components/landing/LandingDefs';
import LanternCanvas from '../components/landing/LanternCanvas';
import ScrollBeam from '../components/landing/ScrollBeam';
import HeroSection from '../components/landing/HeroSection';
import PrizePoolSection from '../components/landing/PrizePoolSection';
import PrizeGallerySection from '../components/landing/PrizeGallerySection';
import FormatSection from '../components/landing/FormatSection';
import CreditsSection from '../components/landing/CreditsSection';
import { PRIZE_CARDS, PRIZE_POOL_DATA } from '../data/landingData';

const CRITICAL_SECONDARY_IMAGES = [
  ...new Set([
    '/landing/img/landing/bg-ext.webp',
    '/landing/img/landing/bg-card.webp',
    '/landing/img/landing/lantern-big.png',
    '/landing/img/landing/lantern-small.png',
    ...PRIZE_POOL_DATA.poros.map((p) => p.src),
    ...PRIZE_CARDS.map((c) => c.image).filter((src) => src.startsWith('/')),
  ]),
];

const GATE_RING_RADIUS = 56;
const GATE_RING_CIRCUMFERENCE = 2 * Math.PI * GATE_RING_RADIUS;

function isReducedMotionPreferred() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

function DoorCornerOrnament({ className }) {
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

function GateHalfDiscSvg() {
  return (
    <svg className="tyhb-door-disc" viewBox="0 0 180 180" fill="none" aria-hidden="true">
      <circle cx="90" cy="90" r="87" fill="#09211e" fillOpacity="0.86" />
      <circle cx="90" cy="90" r="85" stroke="url(#cg)" strokeWidth="2.4" />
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
      <circle cx="90" cy="90" r="66" stroke="url(#vgold)" strokeOpacity="0.52" strokeWidth="1.1" />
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

function PalaceGatePreloader({ progress, phase }) {
  const ringOffset = GATE_RING_CIRCUMFERENCE * (1 - Math.max(6, progress) / 100);

  return (
    <div
      className={`tyhb-preloader${progress >= 100 ? ' is-ready' : ''}${phase === 'opening' ? ' is-opening' : ''}`}
      role="status"
      aria-live="polite"
      aria-label={`Đang tải trang ${progress}%`}
    >
      <div className="tyhb-door tyhb-door--left" aria-hidden="true">
        <div className="tyhb-door-lattice" />
        <div className="tyhb-door-frame">
          <DoorCornerOrnament className="tyhb-door-corner is-tl" />
          <DoorCornerOrnament className="tyhb-door-corner is-bl" />
        </div>
        <div className="tyhb-door-stile">
          <span className="tyhb-door-stud is-top" />
          <span className="tyhb-door-stud is-bot" />
        </div>
        <div className="tyhb-door-disc-clip">
          <GateHalfDiscSvg />
        </div>
      </div>

      <div className="tyhb-door tyhb-door--right" aria-hidden="true">
        <div className="tyhb-door-lattice" />
        <div className="tyhb-door-frame">
          <DoorCornerOrnament className="tyhb-door-corner is-tr" />
          <DoorCornerOrnament className="tyhb-door-corner is-br" />
        </div>
        <div className="tyhb-door-stile">
          <span className="tyhb-door-stud is-top" />
          <span className="tyhb-door-stud is-bot" />
        </div>
        <div className="tyhb-door-disc-clip">
          <GateHalfDiscSvg />
        </div>
      </div>

      <div className="tyhb-preloader-seam" aria-hidden="true" />

      <div className="tyhb-preloader-core">
        <div className="tyhb-preloader-seal">
          <svg className="tyhb-preloader-ring" viewBox="0 0 132 132" aria-hidden="true">
            <defs>
              <linearGradient id="tyhb-ring-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff7dc" />
                <stop offset="50%" stopColor="#f1c862" />
                <stop offset="100%" stopColor="#c88a32" />
              </linearGradient>
            </defs>
            <circle
              cx="66"
              cy="66"
              r={GATE_RING_RADIUS}
              fill="none"
              stroke="rgba(233, 194, 122, 0.16)"
              strokeWidth="2.2"
            />
            <circle
              className="tyhb-preloader-ring-fill"
              cx="66"
              cy="66"
              r={GATE_RING_RADIUS}
              fill="none"
              stroke="url(#tyhb-ring-gold)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray={GATE_RING_CIRCUMFERENCE}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 66 66)"
            />
          </svg>
          <div className="tyhb-preloader-emblem">
            <TftMarkSvg className="tyhb-preloader-mark" />
          </div>
        </div>

        <div className="tyhb-preloader-meta">
          <div className="tyhb-preloader-rule" aria-hidden="true">
            <span />
            <i />
            <span />
          </div>
          <div className="tyhb-preloader-title">THỊNH YẾN HỢP BÍCH</div>
          <div className="tyhb-preloader-status">
            <span>{progress >= 100 ? 'KHAI YẾN' : 'ĐANG CHUẨN BỊ'}</span>
            <span className="tyhb-preloader-dot" aria-hidden="true" />
            <span className="tyhb-preloader-pct">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const containerRef = useRef(null);
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(0);
  const [fontsReady, setFontsReady] = useState(
    () => typeof document === 'undefined' || !document.fonts?.ready
  );
  const [timedOut, setTimedOut] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(() =>
    isReducedMotionPreferred() ? 100 : 0
  );
  const displayProgressRef = useRef(isReducedMotionPreferred() ? 100 : 0);
  const [doorPhase, setDoorPhase] = useState(() =>
    isReducedMotionPreferred() ? 'gone' : 'loading'
  );
  const [heroRevealed, setHeroRevealed] = useState(() => isReducedMotionPreferred());
  const [lenisInstance, setLenisInstance] = useState(null);
  const markHeroReady = useCallback(() => setHeroLoaded(true), []);

  const handleScrollDown = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();

      const root = containerRef.current;
      if (!root) return;

      const s1El = root.querySelector('.s1');
      const giftsEl = root.querySelector('.gifts');
      const s2El = root.querySelector('#s2');
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const currentScroll = window.scrollY || window.pageYOffset;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);

      let targetY = 0;
      if (giftsEl) {
        const giftsRect = giftsEl.getBoundingClientRect();
        const giftsTop = giftsRect.top + currentScroll;
        const giftsBottom = giftsRect.bottom + currentScroll;
        const s1Bottom = s1El ? s1El.getBoundingClientRect().bottom + currentScroll : 0;

        const fitGiftsBottom = Math.max(0, giftsBottom - vh + 16);
        const keepGiftsHeadVisible = Math.max(0, giftsTop - 24);
        targetY = Math.min(Math.max(s1Bottom, fitGiftsBottom), keepGiftsHeadVisible);
      } else if (s2El) {
        targetY = Math.max(0, s2El.getBoundingClientRect().top + currentScroll);
      }

      targetY = Math.max(0, Math.min(maxScroll, targetY));

      if (lenisInstance) {
        lenisInstance.scrollTo(targetY);
      } else {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: targetY, behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    },
    [lenisInstance]
  );

  const totalAssets = 2 + CRITICAL_SECONDARY_IMAGES.length;
  const loadedAssets = (heroLoaded ? 1 : 0) + secondaryLoaded + (fontsReady ? 1 : 0);
  const pageReady =
    timedOut ||
    (heroLoaded && fontsReady && secondaryLoaded >= CRITICAL_SECONDARY_IMAGES.length);
  const targetProgress = pageReady
    ? 100
    : Math.min(96, Math.round((loadedAssets / totalAssets) * 100));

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

  const progress = displayProgress;
  const progressComplete = pageReady && displayProgress >= 100;

  useEffect(() => {
    let cancelled = false;
    CRITICAL_SECONDARY_IMAGES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (!cancelled) setSecondaryLoaded((c) => c + 1);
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
    };
  }, []);

  useEffect(() => {
    if (pageReady) return undefined;
    const timer = window.setTimeout(() => setTimedOut(true), 3500);
    return () => window.clearTimeout(timer);
  }, [pageReady]);

  useEffect(() => {
    if (pageReady) {
      setHeroRevealed(true);
    }
  }, [pageReady]);

  useEffect(() => {
    if (!progressComplete) return undefined;
    if (isReducedMotionPreferred()) {
      setHeroRevealed(true);
      setDoorPhase('gone');
      return undefined;
    }

    let openTimer = 0;
    let doneTimer = 0;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        openTimer = window.setTimeout(() => setDoorPhase('opening'), 380);
        doneTimer = window.setTimeout(() => setDoorPhase('gone'), 1240);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(openTimer);
      window.clearTimeout(doneTimer);
    };
  }, [progressComplete]);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('tyhb-hide-scrollbar');

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      return () => {
        html.classList.remove('tyhb-hide-scrollbar');
      };
    }

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.17,
      smoothWheel: true,
      wheelMultiplier: 1.15,
      anchors: true,
      respectReducedMotion: true,
    });
    setLenisInstance(lenis);

    return () => {
      setLenisInstance(null);
      lenis.destroy();
      html.classList.remove('tyhb-hide-scrollbar');
    };
  }, []);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    const targets = [...root.querySelectorAll('.rv')];
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      targets.forEach((el) => el.classList.add('in'));
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -18% 0px' }
    );

    targets.forEach((el) => io.observe(el));

    const supportsViewTimeline =
      typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: view()');
    const scrubTargets = !supportsViewTimeline ? [...root.querySelectorAll('.rv-scrub')] : [];
    if (scrubTargets.length > 0) {
      root.classList.add('has-js-scrub');
    }

    let rafId = 0;
    let ticking = false;

    const updateScrollEffects = () => {
      ticking = false;
      const vh = window.innerHeight || 1;

      if (scrubTargets.length > 0) {
        scrubTargets.forEach((el) => {
          const rect = el.getBoundingClientRect();
          const endRatio = Number(el.dataset.scrubEnd) || 0.38;
          const total = (vh + rect.height) * endRatio;
          const progress = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(1, total)));
          el.style.setProperty('--scrub', progress.toFixed(3));
        });
      }

      if (vh + window.scrollY >= document.documentElement.scrollHeight - 48) {
        targets.forEach((el) => {
          if (!el.classList.contains('in') && el.getBoundingClientRect().top < vh) {
            el.classList.add('in');
            io.unobserve(el);
          }
        });
      }
    };

    const scheduleFrame = () => {
      if (ticking) return;
      ticking = true;
      rafId = requestAnimationFrame(updateScrollEffects);
    };

    window.addEventListener('scroll', scheduleFrame, { passive: true });
    window.addEventListener('resize', scheduleFrame, { passive: true });
    updateScrollEffects();

    return () => {
      io.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleFrame);
      window.removeEventListener('resize', scheduleFrame);
      root.classList.remove('has-js-scrub');
    };
  }, []);

  return (
    <div ref={containerRef} className="tyhb-landing">
      <div className="tyhb-bg" aria-hidden="true" />
      <LanternCanvas />
      <LandingDefs />
      <ScrollBeam lenis={lenisInstance} visible={heroRevealed} />

      {doorPhase !== 'gone' && <PalaceGatePreloader progress={progress} phase={doorPhase} />}

      <div className="tyhb-app">
        <HeroSection isReady={heroRevealed} onHeroReady={markHeroReady} onScrollDown={handleScrollDown} />
        <section className="s2" id="s2">
          <PrizePoolSection />
          <PrizeGallerySection />
          <FormatSection />
          <CreditsSection />
        </section>
      </div>
    </div>
  );
}
