import { useCallback, useEffect, useRef, useState } from 'react';
import '../components/landing/landing.css';
import LandingDefs, { TftMarkSvg } from '../components/landing/LandingDefs';
import LanternCanvas from '../components/landing/LanternCanvas';
import HeroSection from '../components/landing/HeroSection';
import PrizePoolSection from '../components/landing/PrizePoolSection';
import PrizeGallerySection from '../components/landing/PrizeGallerySection';
import FormatSection from '../components/landing/FormatSection';
import CreditsSection from '../components/landing/CreditsSection';

export default function Home() {
  const containerRef = useRef(null);
  const [heroReady, setHeroReady] = useState(false);
  const [preloaderGone, setPreloaderGone] = useState(false);
  const markHeroReady = useCallback(() => setHeroReady(true), []);

  useEffect(() => {
    if (heroReady) return undefined;
    const timer = window.setTimeout(() => setHeroReady(true), 2800);
    return () => window.clearTimeout(timer);
  }, [heroReady]);

  useEffect(() => {
    if (!heroReady) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPreloaderGone(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setPreloaderGone(true), 420);
    return () => window.clearTimeout(timer);
  }, [heroReady]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    const targets = [...root.querySelectorAll('.rv')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
      { threshold: 0.2, rootMargin: '0px 0px -6% 0px' }
    );

    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="tyhb-landing">
      <div className="tyhb-bg" aria-hidden="true" />
      <LanternCanvas />
      <LandingDefs />

      {!preloaderGone && (
        <div
          className={`tyhb-preloader${heroReady ? ' is-done' : ''}`}
          role="status"
          aria-live="polite"
          aria-label="Đang tải trang"
        >
          <div className="tyhb-preloader-inner">
            <TftMarkSvg className="tyhb-preloader-mark" />
            <div className="tyhb-preloader-bar" aria-hidden="true">
              <span />
            </div>
          </div>
        </div>
      )}

      <div className="tyhb-app">
        <HeroSection isReady={heroReady} onHeroReady={markHeroReady} />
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
