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
    '/landing/img/bg-ext.webp',
    '/landing/img/bg-card.webp',
    ...PRIZE_POOL_DATA.poros.map((p) => p.src),
    ...PRIZE_CARDS.map((c) => c.image).filter((src) => src.startsWith('/')),
  ]),
];

export default function Home() {
  const containerRef = useRef(null);
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [preloaderGone, setPreloaderGone] = useState(false);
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

  const totalAssets = 1 + CRITICAL_SECONDARY_IMAGES.length;
  const loadedAssets = (heroLoaded ? 1 : 0) + secondaryLoaded;
  const pageReady = timedOut || (heroLoaded && secondaryLoaded >= CRITICAL_SECONDARY_IMAGES.length);
  const progress = pageReady ? 100 : Math.min(99, Math.round((loadedAssets / totalAssets) * 100));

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
    if (!pageReady) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPreloaderGone(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setPreloaderGone(true), 420);
    return () => window.clearTimeout(timer);
  }, [pageReady]);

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
      <ScrollBeam lenis={lenisInstance} visible={pageReady} />

      {!preloaderGone && (
        <div
          className={`tyhb-preloader${pageReady ? ' is-done' : ''}`}
          role="status"
          aria-live="polite"
          aria-label={`Đang tải trang ${progress}%`}
        >
          <div className="tyhb-preloader-inner">
            <TftMarkSvg className="tyhb-preloader-mark" />
            <div className="tyhb-preloader-bar" aria-hidden="true">
              <span style={{ width: `${Math.max(8, progress)}%` }} />
            </div>
            <span className="tyhb-preloader-pct">{progress}%</span>
          </div>
        </div>
      )}

      <div className="tyhb-app">
        <HeroSection isReady={pageReady} onHeroReady={markHeroReady} onScrollDown={handleScrollDown} />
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
