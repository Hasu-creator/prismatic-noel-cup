import { useEffect, useRef } from 'react';
import { PRIZE_POOL_DATA } from '../../data/landingData';

/**
 * Total prize pool showcase with auto-fit 3D gold typography, count-up animation, and bobbing Poros.
 */
export default function PrizePoolSection() {
  const totalRef = useRef(null);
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
      const maxSize = parentWidth >= 520 ? Math.min(136, Math.round(parentWidth * 0.16)) : 72;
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

    const targetDigits = String(PRIZE_POOL_DATA.amount).length;
    const fmt = (v) =>
      String(v)
        .padStart(targetDigits, '0')
        .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    let lastText = '';
    const setVal = (v) => {
      const text = fmt(v);
      if (text === lastText) return;
      lastText = text;
      ex.textContent = text;
      sp.textContent = text;
    };

    totalRef.current?.classList.remove('is-peaked', 'is-counting');

    let io = null;
    if (!reduce) {
      setVal(0);
      let done = false;
      io = new IntersectionObserver(
        (entries) => {
          if (done || !entries[0]?.isIntersecting) return;
          done = true;
          io.disconnect();
          let t0 = 0;
          const duration = 1650;
          const end = PRIZE_POOL_DATA.amount;
          totalRef.current?.classList.add('is-counting');
          const step = (t) => {
            if (cancelled) return;
            if (!t0) t0 = t;
            const q = Math.max(0, Math.min(1, (t - t0) / duration));
            const ease = q === 1 ? 1 : 1 - Math.pow(1 - Math.pow(q, 1.25), 2.5);
            const nextVal = q < 1 ? Math.round((end * ease) / 1000) * 1000 : end;
            if (q >= 1) {
              setVal(end);
              totalRef.current?.classList.remove('is-counting');
              totalRef.current?.classList.add('is-peaked');
            } else {
              setVal(nextVal);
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
      totalRef.current?.classList.remove('is-peaked', 'is-counting');
    };
  }, []);

  return (
    <div className="blk pool rv-scrub rv-scrub-scale" data-scrub-end="0.38">
      <div className="total" ref={totalRef} aria-label={`Tổng giải thưởng ${PRIZE_POOL_DATA.formatted}`}>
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
          <span className="t-sparks" aria-hidden="true">
            <i className="t-spark t-spark-1" />
            <i className="t-spark t-spark-2" />
            <i className="t-spark t-spark-3" />
            <i className="t-spark t-spark-4" />
          </span>
        </div>
        <div className="t-base">
          <i />
          <b />
          <i />
        </div>
        {PRIZE_POOL_DATA.poros.map((poro) => {
          const poroReveal =
            poro.className === 'poro1'
              ? 'rv rv-left pop'
              : poro.className === 'poro2'
                ? 'rv rv-right pop'
                : 'rv rv-drop pop';
          return (
            <div
              key={poro.className}
              className={`ch ${poro.className} ${poroReveal}`}
              style={{ '--d': poro.delay }}
            >
              <div className="bob">
                <img src={poro.src} alt="" loading="lazy" decoding="async" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
