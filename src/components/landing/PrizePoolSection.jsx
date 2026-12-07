import { useEffect, useRef } from 'react';
import { PRIZE_POOL_DATA } from '../../data/landingData';

/**
 * Total prize pool showcase with auto-fit 3D gold typography, count-up animation, and bobbing Poros.
 */
export default function PrizePoolSection() {
  const numRef = useRef(null);
  const extRef = useRef(null);
  const faceRef = useRef(null);

  useEffect(() => {
    const N = numRef.current;
    const ex = extRef.current;
    const sp = faceRef.current;
    if (!N || !ex || !sp) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const fitRows = () => {
      const cur = sp.textContent;
      sp.textContent = PRIZE_POOL_DATA.formatted;
      ex.textContent = PRIZE_POOL_DATA.formatted;
      N.style.fontSize = '100px';
      const parentWidth = N.parentNode.clientWidth;
      const targetWidth = parentWidth * 0.84;
      const maxSize = parentWidth >= 520 ? 104 : 72;
      const measured = Math.max(1, sp.offsetWidth - 16);
      N.style.fontSize = `${Math.min(maxSize, (100 * targetWidth) / measured)}px`;
      sp.textContent = cur;
      ex.textContent = cur;
    };

    fitRows();
    window.addEventListener('resize', fitRows);
    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) fitRows();
      });
    }

    const fmt = (v) => v.toLocaleString('vi-VN');
    const setVal = (v) => {
      const text = fmt(v);
      ex.textContent = text;
      sp.textContent = text;
    };

    let io = null;
    if (!reduce) {
      setVal(0);
      let done = false;
      io = new IntersectionObserver(
        (entries) => {
          if (done || !entries[0]?.isIntersecting) return;
          done = true;
          io.disconnect();
          const t0 = performance.now() + 250;
          const duration = 2200;
          const end = PRIZE_POOL_DATA.amount;
          const step = (t) => {
            if (cancelled) return;
            const q = Math.max(0, Math.min(1, (t - t0) / duration));
            const ease = q === 1 ? 1 : 1 - Math.pow(2, -10 * q);
            setVal(q < 1 ? Math.round((end * ease) / 10000) * 10000 : end);
            if (q < 1) {
              rafId = requestAnimationFrame(step);
            }
          };
          rafId = requestAnimationFrame(step);
        },
        { threshold: 0.5 }
      );
      io.observe(N);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', fitRows);
      io?.disconnect();
    };
  }, []);

  return (
    <div className="blk pool">
      <div className="total rv" aria-label={`Tổng giải thưởng ${PRIZE_POOL_DATA.formatted}`}>
        <div className="t-lbl">
          <i />
          <span>{PRIZE_POOL_DATA.label}</span>
          <i />
        </div>
        <div className="t-num" ref={numRef}>
          <span className="ext" ref={extRef} aria-hidden="true">
            {PRIZE_POOL_DATA.formatted}
          </span>
          <span className="face">
            <span ref={faceRef}>{PRIZE_POOL_DATA.formatted}</span>
          </span>
          <i className="t-shine" />
        </div>
        <div className="t-base">
          <i />
          <b />
          <i />
        </div>
        {PRIZE_POOL_DATA.poros.map((poro) => (
          <div
            key={poro.className}
            className={`ch ${poro.className} rv pop`}
            style={{ '--d': poro.delay }}
          >
            <div className="bob">
              <img src={poro.src} alt="" loading="lazy" decoding="async" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
