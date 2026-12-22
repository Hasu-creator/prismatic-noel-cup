import { useCallback, useEffect, useRef } from 'react';
import { HERO_DATA } from '../../data/landingData';
import { HeroTitleSvg, TftMarkSvg } from './LandingDefs';

/**
 * Full-bleed hero section with key visual, scroll-fade fallback, event meta, and register CTA.
 */
export default function HeroSection({ isReady = true, onHeroReady, onScrollDown }) {
  const sectionRef = useRef(null);
  const dimRef = useRef(null);
  const contentRef = useRef(null);
  const logoRef = useRef(null);
  const kvImgRef = useRef(null);
  const notifiedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const done = () => {
      if (cancelled || notifiedRef.current) return;
      notifiedRef.current = true;
      onHeroReady?.();
    };

    const img = kvImgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0 && typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(done);
      } else {
        done();
      }
    }

    return () => {
      cancelled = true;
    };
  }, [onHeroReady]);

  const handleKvLoad = useCallback(() => {
    if (notifiedRef.current) return;
    const img = kvImgRef.current;
    const done = () => {
      if (notifiedRef.current) return;
      notifiedRef.current = true;
      onHeroReady?.();
    };
    if (img && typeof img.decode === 'function') {
      img.decode().catch(() => {}).finally(done);
    } else {
      done();
    }
  }, [onHeroReady]);

  const handleKvError = useCallback(() => {
    if (notifiedRef.current) return;
    notifiedRef.current = true;
    onHeroReady?.();
  }, [onHeroReady]);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return undefined;

    const riseCleanups = [];
    root.querySelectorAll('.rise').forEach((el) => {
      const onEnd = (e) => {
        if (e.target === el) el.classList.remove('rise');
      };
      el.addEventListener('animationend', onEnd, { once: true });
      riseCleanups.push(() => el.removeEventListener('animationend', onEnd));
    });

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const supportsTimeline = typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: scroll()');
    if (reduce || supportsTimeline) {
      return () => riseCleanups.forEach((fn) => fn());
    }

    let vh = window.innerHeight;
    let ticking = false;
    let rafId = 0;

    const frame = () => {
      ticking = false;
      const y = Math.min(window.scrollY, vh * 1.2);
      const p = y / vh;
      if (dimRef.current) dimRef.current.style.opacity = String(Math.min(0.85, p * 1.1));
      if (contentRef.current) contentRef.current.style.opacity = String(Math.max(0, 1 - p * 1.4));
      if (logoRef.current) logoRef.current.style.opacity = String(Math.max(0, 1 - p * 2.2));
    };

    const onResize = () => {
      vh = window.innerHeight;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        rafId = requestAnimationFrame(frame);
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    frame();

    return () => {
      riseCleanups.forEach((fn) => fn());
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className={`s1${isReady ? ' is-ready' : ''}`} id="top">
      <div className="kv">
        <img
          ref={kvImgRef}
          src={HERO_DATA.keyVisual}
          srcSet={`${HERO_DATA.keyVisualMobile} 780w, ${HERO_DATA.keyVisual} 1440w`}
          sizes="100vw"
          alt={HERO_DATA.keyVisualAlt}
          fetchPriority="high"
          decoding="sync"
          onLoad={handleKvLoad}
          onError={handleKvError}
        />
        <div className="tint" />
        <div className="dim" ref={dimRef} />
      </div>

      <div ref={logoRef} className="logo rise" role="img" aria-label="Teamfight Tactics">
        <TftMarkSvg className="mark" />
        <span>
          TEAMFIGHT
          <br />
          TACTICS
        </span>
      </div>

      <div ref={contentRef} className="content">
        <div className="game rise" style={{ animationDelay: '.05s' }}>
          {HERO_DATA.eyebrow}
        </div>

        <h1 style={{ display: 'contents' }}>
          <HeroTitleSvg
            className="title-svg rise"
            style={{ animationDelay: '.15s' }}
            label={HERO_DATA.titleLabel}
          />
        </h1>

        <div className="card rise" style={{ animationDelay: '.3s' }}>
          {HERO_DATA.infoCards.map((item) => (
            <div key={item.label}>
              <b>{item.value}</b>
              <small>{item.label}</small>
            </div>
          ))}
        </div>

        <a
          href={HERO_DATA.registerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cta rise"
          style={{ animationDelay: '.55s' }}
        >
          <svg viewBox="0 0 320 60" aria-hidden="true">
            <path
              d="M19 5 H301 A12 12 0 0 0 313 17 L318 30.0 L313 43 A12 12 0 0 0 301 55 H19 A12 12 0 0 0 7 43 L2 30.0 L7 17 A12 12 0 0 0 19 5 Z"
              fill="url(#pr)"
            />
            <path
              d="M19 5 H301 A12 12 0 0 0 313 17 L318 30.0 L313 43 A12 12 0 0 0 301 55 H19 A12 12 0 0 0 7 43 L2 30.0 L7 17 A12 12 0 0 0 19 5 Z"
              fill="none"
              stroke="#4a2606"
              strokeWidth="5"
            />
            <path
              d="M19 5 H301 A12 12 0 0 0 313 17 L318 30.0 L313 43 A12 12 0 0 0 301 55 H19 A12 12 0 0 0 7 43 L2 30.0 L7 17 A12 12 0 0 0 19 5 Z"
              fill="none"
              stroke="url(#cg)"
              strokeWidth="3.2"
            />
            <path
              d="M21 10 H299 A8 8 0 0 0 307 18 L310 30.0 L307 42 A8 8 0 0 0 299 50 H21 A8 8 0 0 0 13 42 L10 30.0 L13 18 A8 8 0 0 0 21 10 Z"
              fill="none"
              stroke="#f6d27a"
              strokeOpacity=".5"
              strokeWidth=".9"
            />
            <g transform="translate(22 30.0) rotate(45)">
              <rect x="-4" y="-4" width="8" height="8" fill="#a3271b" stroke="url(#cg)" strokeWidth="1.6" />
              <rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="#f6d27a" />
            </g>
            <g transform="translate(298 30.0) rotate(45)">
              <rect x="-4" y="-4" width="8" height="8" fill="#a3271b" stroke="url(#cg)" strokeWidth="1.6" />
              <rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="#f6d27a" />
            </g>
            <g clipPath="url(#ctaClip)">
              <rect
                className="csh"
                x="-90"
                y="-10"
                width="70"
                height="80"
                fill="url(#ctaSh)"
                transform="skewX(-20)"
              />
            </g>
          </svg>
          <span>{HERO_DATA.ctaText}</span>
          <div className="cta-poro" aria-hidden="true">
            <img
              src="/landing/img/landing/cta-poro.webp"
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
        </a>

        <a
          className="scroll rise"
          style={{ animationDelay: '.6s' }}
          href="#s2"
          aria-label="Cuộn xuống"
          onClick={onScrollDown}
        >
          <svg
            viewBox="0 0 30 9"
            fill="none"
            stroke="#fff"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 1.5L15 7.5L28 1.5" />
          </svg>
        </a>
      </div>
    </section>
  );
}
