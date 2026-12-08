import { useEffect, useRef, useState } from 'react';

const RADIUS = 27;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SHOW_SCROLL_Y = 280;

/**
 * Floating "Ngọc Bích Đăng Tiêu" scroll-to-top medallion with a live scroll-progress ring and hanging tassel.
 */
export default function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);
  const progressRef = useRef(null);

  useEffect(() => {
    let rafId = 0;
    let ticking = false;

    const updateProgress = () => {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));

      setVisible(scrollY > SHOW_SCROLL_Y);

      if (progressRef.current) {
        progressRef.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - progress));
      }
    };

    const onScrollOrResize = () => {
      if (!ticking) {
        ticking = true;
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const handleScrollTop = () => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      className={`stt-btn${visible ? ' is-visible' : ''}`}
      onClick={handleScrollTop}
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
    >
      <svg className="stt-medallion" viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <linearGradient id="stt-ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff4cc" />
            <stop offset="35%" stopColor="#f1c862" />
            <stop offset="70%" stopColor="#e9c27a" />
            <stop offset="100%" stopColor="#b07428" />
          </linearGradient>
          <radialGradient id="stt-core-bg" cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#1a5249" />
            <stop offset="60%" stopColor="#0f332e" />
            <stop offset="100%" stopColor="#071a17" />
          </radialGradient>
          <radialGradient id="stt-lantern-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#ff9c5a" stopOpacity="0.9" />
            <stop offset="48%" stopColor="#e0473a" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#e0473a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="stt-arrow-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fffdf3" />
            <stop offset="50%" stopColor="#fbe7ad" />
            <stop offset="100%" stopColor="#d9a552" />
          </linearGradient>
        </defs>

        <circle
          cx="30"
          cy="30"
          r={RADIUS}
          fill="none"
          stroke="rgba(233, 194, 122, 0.22)"
          strokeWidth="1.6"
        />
        <circle
          ref={progressRef}
          cx="30"
          cy="30"
          r={RADIUS}
          fill="none"
          stroke="url(#stt-ring-grad)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE}
          transform="rotate(-90 30 30)"
        />

        <g transform="translate(30 3) rotate(45)">
          <rect x="-1.7" y="-1.7" width="3.4" height="3.4" fill="#f6d27a" />
        </g>
        <g transform="translate(57 30) rotate(45)">
          <rect x="-1.7" y="-1.7" width="3.4" height="3.4" fill="#f6d27a" />
        </g>
        <g transform="translate(30 57) rotate(45)">
          <rect x="-1.7" y="-1.7" width="3.4" height="3.4" fill="#f6d27a" />
        </g>
        <g transform="translate(3 30) rotate(45)">
          <rect x="-1.7" y="-1.7" width="3.4" height="3.4" fill="#f6d27a" />
        </g>

        <circle
          cx="30"
          cy="30"
          r="22.5"
          fill="url(#stt-core-bg)"
          stroke="rgba(233, 194, 122, 0.58)"
          strokeWidth="1.1"
        />
        <circle className="stt-core-glow" cx="30" cy="30" r="21.5" fill="url(#stt-lantern-glow)" />
        <circle
          cx="30"
          cy="30"
          r="18.8"
          fill="none"
          stroke="rgba(233, 194, 122, 0.24)"
          strokeWidth="0.75"
        />

        <g className="stt-arrow">
          <g transform="translate(30 17.5) rotate(45)">
            <rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="#fff4cc" />
          </g>
          <path
            d="M30 22.5 V39.5"
            stroke="url(#stt-arrow-grad)"
            strokeOpacity="0.45"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M22.5 28 L30 20.5 L37.5 28"
            fill="none"
            stroke="url(#stt-arrow-grad)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M25.2 34.5 L30 29.7 L34.8 34.5"
            fill="none"
            stroke="url(#stt-arrow-grad)"
            strokeWidth="1.8"
            strokeOpacity="0.82"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      <svg className="stt-tassel" viewBox="0 0 24 26" aria-hidden="true">
        <defs>
          <linearGradient id="stt-tassel-silk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0473a" />
            <stop offset="55%" stopColor="#b52b20" />
            <stop offset="100%" stopColor="#7e1810" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="2.5" r="1.7" fill="none" stroke="#f4d488" strokeWidth="1" />
        <circle cx="12" cy="6" r="2.4" fill="#c3301f" stroke="#f4d488" strokeWidth="0.8" />
        <rect x="9" y="8.2" width="6" height="1.8" rx="0.9" fill="#e9c27a" />
        <path
          d="M10.2 10 L8 23.5 M11.1 10 L10 23.5 M12 10 V23.5 M12.9 10 L14 23.5 M13.8 10 L16 23.5"
          stroke="url(#stt-tassel-silk)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M11.3 10.5 L10.7 22 M12.7 10.5 L13.3 22"
          stroke="#f6d27a"
          strokeOpacity="0.55"
          strokeWidth="0.55"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
