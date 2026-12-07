import { useEffect, useRef } from 'react';
import '../components/landing/landing.css';
import LandingDefs from '../components/landing/LandingDefs';
import LanternCanvas from '../components/landing/LanternCanvas';
import HeroSection from '../components/landing/HeroSection';
import PrizePoolSection from '../components/landing/PrizePoolSection';
import PrizeGallerySection from '../components/landing/PrizeGallerySection';
import FormatSection from '../components/landing/FormatSection';
import CreditsSection from '../components/landing/CreditsSection';

export default function Home() {
  const containerRef = useRef(null);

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

      <div className="tyhb-app">
        <HeroSection />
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
