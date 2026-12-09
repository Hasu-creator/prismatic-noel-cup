import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PRIZE_CARDS } from '../../data/landingData';

function PrizeCardArt({ card }) {
  if (card.artType === 'duo-img') {
    return (
      <div className="art duo">
        <img src={card.image} alt="" decoding="async" draggable={false} />
        <img src={card.image} alt={card.alt} decoding="async" draggable={false} />
      </div>
    );
  }

  if (card.artType === 'duo-pk') {
    return (
      <div className="art duo pk">
        <img src={card.image} alt="" decoding="async" draggable={false} />
        <img src={card.image} alt={card.alt} decoding="async" draggable={false} />
      </div>
    );
  }

  if (card.artType === 'duo-voucher') {
    return (
      <div className="art duo">
        <svg className="vch" viewBox="0 0 300 190" aria-hidden="true">
          <use href={card.image} />
        </svg>
        <svg className="vch" viewBox="0 0 300 190" role="img" aria-label={card.alt}>
          <use href={card.image} />
        </svg>
      </div>
    );
  }

  if (card.artType === 'trio-vsj') {
    return (
      <div className="art trio">
        <svg className="vch" viewBox="0 0 300 190" aria-hidden="true">
          <use href={card.image} />
        </svg>
        <svg className="vch" viewBox="0 0 300 190" aria-hidden="true">
          <use href={card.image} />
        </svg>
        <svg className="vch" viewBox="0 0 300 190" role="img" aria-label={card.alt}>
          <use href={card.image} />
        </svg>
      </div>
    );
  }

  if (card.artType === 'quad-voucher') {
    return (
      <div className="art quad">
        <svg className="vch" viewBox="0 0 300 190" aria-hidden="true">
          <use href={card.image} />
        </svg>
        <svg className="vch" viewBox="0 0 300 190" aria-hidden="true">
          <use href={card.image} />
        </svg>
        <svg className="vch" viewBox="0 0 300 190" aria-hidden="true">
          <use href={card.image} />
        </svg>
        <svg className="vch" viewBox="0 0 300 190" role="img" aria-label={card.alt}>
          <use href={card.image} />
        </svg>
      </div>
    );
  }

  return (
    <div className="art">
      <img src={card.image} alt={card.alt} decoding="async" draggable={false} />
    </div>
  );
}

function ChampCard({ card, isClone }) {
  return (
    <article
      className="pcard champ"
      style={{ '--bp': card.bgPos }}
      aria-hidden={isClone ? 'true' : undefined}
    >
      <svg className="cframe" viewBox="0 0 256 392" aria-hidden="true">
        <path
          d="M25 5 H231 A20 20 0 0 0 251 25 L254 196.0 L251 367 A20 20 0 0 0 231 387 H25 A20 20 0 0 0 5 367 L2 196.0 L5 25 A20 20 0 0 0 25 5 Z"
          fill="url(#cr)"
        />
        <path
          d="M25 5 H231 A20 20 0 0 0 251 25 L254 196.0 L251 367 A20 20 0 0 0 231 387 H25 A20 20 0 0 0 5 367 L2 196.0 L5 25 A20 20 0 0 0 25 5 Z"
          fill="none"
          stroke="#5a3108"
          strokeWidth="7"
        />
        <path
          d="M25 5 H231 A20 20 0 0 0 251 25 L254 196.0 L251 367 A20 20 0 0 0 231 387 H25 A20 20 0 0 0 5 367 L2 196.0 L5 25 A20 20 0 0 0 25 5 Z"
          fill="none"
          stroke="url(#cg)"
          strokeWidth="5"
        />
        <path
          d="M25 5 H231 A20 20 0 0 0 251 25 L254 196.0 L251 367 A20 20 0 0 0 231 387 H25 A20 20 0 0 0 5 367 L2 196.0 L5 25 A20 20 0 0 0 25 5 Z"
          fill="none"
          stroke="#fff4cc"
          strokeOpacity=".55"
          strokeWidth="1"
          transform="translate(0 .8)"
        />
        <path
          d="M27 13 H229 A14 14 0 0 0 243 27 L245 196.0 L243 365 A14 14 0 0 0 229 379 H27 A14 14 0 0 0 13 365 L11 196.0 L13 27 A14 14 0 0 0 27 13 Z"
          fill="none"
          stroke="url(#cg)"
          strokeWidth="1.4"
          opacity=".9"
        />
        <g transform="translate(13 196.0) rotate(45)">
          <rect x="-5" y="-5" width="10" height="10" fill="#a3271b" stroke="url(#cg)" strokeWidth="2" />
          <rect x="-2.25" y="-2.25" width="4.5" height="4.5" fill="#f6d27a" />
        </g>
        <g transform="translate(243 196.0) rotate(45)">
          <rect x="-5" y="-5" width="10" height="10" fill="#a3271b" stroke="url(#cg)" strokeWidth="2" />
          <rect x="-2.25" y="-2.25" width="4.5" height="4.5" fill="#f6d27a" />
        </g>
      </svg>

      <div className="ctop">
        <svg className="tplq" viewBox="0 0 176 32" aria-hidden="true">
          <path
            d="M13 4 H163 A8 8 0 0 0 171 12 L175 16.0 L171 20 A8 8 0 0 0 163 28 H13 A8 8 0 0 0 5 20 L1 16.0 L5 12 A8 8 0 0 0 13 4 Z"
            fill="url(#pr)"
          />
          <path
            d="M13 4 H163 A8 8 0 0 0 171 12 L175 16.0 L171 20 A8 8 0 0 0 163 28 H13 A8 8 0 0 0 5 20 L1 16.0 L5 12 A8 8 0 0 0 13 4 Z"
            fill="none"
            stroke="#4a2606"
            strokeWidth="4"
          />
          <path
            d="M13 4 H163 A8 8 0 0 0 171 12 L175 16.0 L171 20 A8 8 0 0 0 163 28 H13 A8 8 0 0 0 5 20 L1 16.0 L5 12 A8 8 0 0 0 13 4 Z"
            fill="none"
            stroke="url(#cg)"
            strokeWidth="2.6"
          />
        </svg>
        <span>{card.tab}</span>
      </div>

      <i className="moon" />
      <i className="dust" />
      <PrizeCardArt card={card} />

      <div className="name">
        <svg className="plq" viewBox="0 0 228 70" aria-hidden="true">
          <path
            d="M19 6 H209 A13 13 0 0 0 222 19 L226 35.0 L222 51 A13 13 0 0 0 209 64 H19 A13 13 0 0 0 6 51 L2 35.0 L6 19 A13 13 0 0 0 19 6 Z"
            fill="url(#pr)"
          />
          <path
            d="M19 6 H209 A13 13 0 0 0 222 19 L226 35.0 L222 51 A13 13 0 0 0 209 64 H19 A13 13 0 0 0 6 51 L2 35.0 L6 19 A13 13 0 0 0 19 6 Z"
            fill="none"
            stroke="#4a2606"
            strokeWidth="5"
          />
          <path
            d="M19 6 H209 A13 13 0 0 0 222 19 L226 35.0 L222 51 A13 13 0 0 0 209 64 H19 A13 13 0 0 0 6 51 L2 35.0 L6 19 A13 13 0 0 0 19 6 Z"
            fill="none"
            stroke="url(#cg)"
            strokeWidth="3.4"
          />
          <path
            d="M20 11 H208 A9 9 0 0 0 217 20 L219 35.0 L217 50 A9 9 0 0 0 208 59 H20 A9 9 0 0 0 11 50 L9 35.0 L11 20 A9 9 0 0 0 20 11 Z"
            fill="none"
            stroke="#f6d27a"
            strokeOpacity=".55"
            strokeWidth=".9"
          />
          <path d="M74.0 6 Q114.0 -3 154.0 6" fill="url(#cg)" />
          <g transform="translate(16 35.0) rotate(45)">
            <rect x="-3.5" y="-3.5" width="7.0" height="7.0" fill="#a3271b" stroke="url(#cg)" strokeWidth="2" />
            <rect x="-1.575" y="-1.575" width="3.15" height="3.15" fill="#f6d27a" />
          </g>
          <g transform="translate(212 35.0) rotate(45)">
            <rect x="-3.5" y="-3.5" width="7.0" height="7.0" fill="#a3271b" stroke="url(#cg)" strokeWidth="2" />
            <rect x="-1.575" y="-1.575" width="3.15" height="3.15" fill="#f6d27a" />
          </g>
        </svg>
        <b>{card.title}</b>
        <small>{card.value}</small>
      </div>
      <i className="sheen" />
    </article>
  );
}

function StandardCard({ card, isClone }) {
  return (
    <article
      className={`pcard${card.variant ? ` ${card.variant}` : ''}`}
      style={{ '--bp': card.bgPos }}
      aria-hidden={isClone ? 'true' : undefined}
    >
      <div className="in" />
      <div className="tab">{card.tab}</div>
      <PrizeCardArt card={card} />
      <div className="name">
        <b>{card.title}</b>
        {card.value && <small>{card.value}</small>}
      </div>
    </article>
  );
}

/**
 * Infinite-loop coverflow prize gallery with keyboard, wheel/touch, desktop nav buttons, and auto-advance.
 */
export default function PrizeGallerySection() {
  const galleryRef = useRef(null);
  const idleRef = useRef(Date.now());
  const stepRef = useRef(270);
  const widthRef = useRef(0);
  const activeIdxRef = useRef(-1);
  const goRef = useRef(null);

  const copyCount = Math.max(2, Math.ceil(12 / Math.max(1, PRIZE_CARDS.length)));

  const loopedCards = useMemo(
    () =>
      Array.from({ length: copyCount }, (_, copyIdx) =>
        PRIZE_CARDS.map((card) => ({
          card,
          copyIdx,
          isClone: copyIdx !== 0,
          key: `${copyIdx}-${card.id}`,
        }))
      ).flat(),
    [copyCount]
  );

  const go = useCallback((dir) => {
    goRef.current?.(dir);
  }, []);

  useEffect(() => {
    const g = galleryRef.current;
    if (!g) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cards = [...g.querySelectorAll('.pcard')];
    const totalCards = cards.length;
    if (totalCards === 0) return undefined;

    const measureMetrics = () => {
      const cardW = cards[0]?.offsetWidth || 256;
      const gap = parseFloat(window.getComputedStyle(g).columnGap) || 14;
      stepRef.current = cardW + gap;
      widthRef.current = g.clientWidth;
    };

    const updateActive = (nextIdx) => {
      const normalized = ((nextIdx % totalCards) + totalCards) % totalCards;
      if (normalized === activeIdxRef.current) return;
      if (activeIdxRef.current >= 0 && cards[activeIdxRef.current]) {
        cards[activeIdxRef.current].classList.remove('is-active');
      }
      if (cards[normalized]) {
        cards[normalized].classList.add('is-active');
      }
      activeIdxRef.current = normalized;
    };

    const cardCache = cards.map(() => ({
      transform: '',
      opacity: '',
      willChange: '',
      visibility: '',
      zIndex: '',
    }));

    const writeCardStyle = (el, cache, transform, opacity, willChange, visibility, zIndex) => {
      if (cache.transform !== transform) {
        cache.transform = transform;
        el.style.transform = transform;
      }
      if (cache.opacity !== opacity) {
        cache.opacity = opacity;
        el.style.opacity = opacity;
      }
      if (cache.willChange !== willChange) {
        cache.willChange = willChange;
        el.style.willChange = willChange;
      }
      if (cache.visibility !== visibility) {
        cache.visibility = visibility;
        el.style.visibility = visibility;
      }
      if (cache.zIndex !== zIndex) {
        cache.zIndex = zIndex;
        el.style.zIndex = zIndex;
      }
    };

    let pos = 0;
    let targetPos = 0;
    let animRaf = 0;
    let lastFrameTime = 0;
    let dragResetTimer = 0;
    let wheelSnapTimer = 0;
    let vis = false;
    let activePointerId = null;
    let isDragging = false;
    let didDrag = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartPos = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let velocity = 0;

    const markIdle = () => {
      idleRef.current = Date.now();
    };

    const renderCards = () => {
      const step = stepRef.current || 270;
      const viewWidth = widthRef.current || g.clientWidth || 1024;
      const isMobile = viewWidth < 768;
      const halfSpan = Math.ceil(viewWidth / step / 2) + (isMobile ? 1.2 : 1.8);
      const centerSlot = Math.round(pos);
      updateActive(centerSlot);

      for (let k = 0; k < totalCards; k += 1) {
        let d = (((k - pos) % totalCards) + totalCards) % totalCards;
        if (d >= totalCards / 2) d -= totalCards;
        const absD = Math.abs(d);

        if (absD > halfSpan) {
          writeCardStyle(
            cards[k],
            cardCache[k],
            'translate3d(-9999px, 0, 0)',
            '0',
            '',
            'hidden',
            '0'
          );
          continue;
        }

        const x = +(d * step).toFixed(2);
        const y = reduce
          ? 0
          : isMobile
            ? +(Math.min(absD, 1.8) * 14).toFixed(2)
            : +(Math.min(absD, 2.7) * 14).toFixed(2);
        const sc = reduce
          ? 1
          : isMobile
            ? +Math.max(0.87, 1 - Math.min(absD, 1.8) * 0.08).toFixed(4)
            : +Math.max(0.78, 1 - Math.min(absD, 2.5) * 0.088).toFixed(4);
        const op = reduce
          ? 1
          : isMobile
            ? +Math.max(0.62, 1 - absD * 0.28).toFixed(3)
            : +Math.max(0.25, 1 - absD * 0.24).toFixed(3);
        const z = absD < 0.5 ? '10' : String(Math.max(1, 9 - Math.floor(absD)));

        writeCardStyle(
          cards[k],
          cardCache[k],
          `translate3d(${x}px, ${y}px, 0) scale(${sc})`,
          String(op),
          'transform, opacity',
          'visible',
          z
        );
      }
    };

    const tick = (now) => {
      animRaf = 0;
      if (isDragging) return;

      const dt = lastFrameTime ? Math.min(64, Math.max(1, now - lastFrameTime)) : 16;
      lastFrameTime = now;

      const diff = targetPos - pos;
      if (Math.abs(diff) < 0.0008) {
        pos = targetPos;
        if (Math.abs(pos) > totalCards * 100) {
          const shift = Math.trunc(pos / totalCards) * totalCards;
          pos -= shift;
          targetPos -= shift;
        }
        renderCards();
        lastFrameTime = 0;
        return;
      }

      const alpha = 1 - Math.exp(-dt / 85);
      pos += diff * alpha;
      renderCards();
      animRaf = requestAnimationFrame(tick);
    };

    const startAnim = () => {
      if (reduce) {
        pos = targetPos;
        renderCards();
        return;
      }
      if (!animRaf) {
        lastFrameTime = 0;
        animRaf = requestAnimationFrame(tick);
      }
    };

    goRef.current = (dir) => {
      clearTimeout(wheelSnapTimer);
      targetPos = Math.round(targetPos) + dir;
      startAnim();
    };

    const handleResize = () => {
      const prevWidth = widthRef.current;
      const prevStep = stepRef.current;
      measureMetrics();
      if (widthRef.current !== prevWidth || stepRef.current !== prevStep) {
        renderCards();
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        markIdle();
        go(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        markIdle();
        go(-1);
      }
    };

    const onPointerDown = (e) => {
      markIdle();
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointerId !== null) return;
      if (animRaf) {
        cancelAnimationFrame(animRaf);
        animRaf = 0;
      }
      clearTimeout(wheelSnapTimer);
      activePointerId = e.pointerId;
      isDragging = false;
      didDrag = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartPos = pos;
      lastPointerX = e.clientX;
      lastPointerTime = performance.now();
      velocity = 0;
    };

    const onPointerMove = (e) => {
      if (e.pointerId !== activePointerId) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;

      if (!isDragging) {
        if (Math.abs(dx) <= 6 && Math.abs(dy) <= 6) return;
        if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) {
          activePointerId = null;
          return;
        }
        if (Math.abs(dx) <= 6) return;
        isDragging = true;
        didDrag = true;
        g.classList.add('is-dragging');
        try {
          g.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failure on detached nodes
        }
      }

      const step = stepRef.current || 270;
      const now = performance.now();
      const dt = now - lastPointerTime;
      if (dt > 0) {
        const instantVel = (e.clientX - lastPointerX) / step / dt;
        velocity = velocity * 0.45 + instantVel * 0.55;
        lastPointerX = e.clientX;
        lastPointerTime = now;
      }

      pos = dragStartPos - dx / step;
      targetPos = pos;
      renderCards();
    };

    const finishDrag = (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      markIdle();

      if (isDragging) {
        isDragging = false;
        g.classList.remove('is-dragging');
        try {
          if (g.hasPointerCapture?.(e.pointerId)) g.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release failure
        }
        const flingCards = Math.max(-3, Math.min(3, Math.round(-velocity * 220)));
        targetPos = Math.round(pos) + flingCards;
        startAnim();
        clearTimeout(dragResetTimer);
        dragResetTimer = window.setTimeout(() => {
          didDrag = false;
        }, 0);
      } else if (Math.abs(targetPos - pos) >= 0.0008) {
        startAnim();
      }
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) <= 2) return;
      e.preventDefault();
      markIdle();
      const step = stepRef.current || 270;
      targetPos += e.deltaX / step;
      startAnim();
      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = window.setTimeout(() => {
        targetPos = Math.round(targetPos);
        startAnim();
      }, 120);
    };

    const cardListeners = cards.map((el, k) => {
      const onClick = () => {
        if (didDrag) {
          didDrag = false;
          return;
        }
        let d = (((k - pos) % totalCards) + totalCards) % totalCards;
        if (d >= totalCards / 2) d -= totalCards;
        if (Math.abs(d) > 0.25) {
          markIdle();
          clearTimeout(wheelSnapTimer);
          targetPos = Math.round(pos + d);
          startAnim();
        }
      };
      el.addEventListener('click', onClick);
      return () => el.removeEventListener('click', onClick);
    });

    g.addEventListener('pointerdown', onPointerDown);
    g.addEventListener('pointermove', onPointerMove);
    g.addEventListener('pointerup', finishDrag);
    g.addEventListener('pointercancel', finishDrag);
    g.addEventListener('wheel', onWheel, { passive: false });
    g.addEventListener('keydown', onKeyDown);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(g);
    } else {
      window.addEventListener('resize', handleResize);
    }

    const initRaf = requestAnimationFrame(() => {
      measureMetrics();
      renderCards();
    });

    const io = new IntersectionObserver(
      (entries) => {
        const v = Boolean(entries[0]?.isIntersecting);
        if (v && !vis) idleRef.current = Date.now() - 2500;
        vis = v;
      },
      { threshold: 0.6 }
    );
    io.observe(g);

    const autoTimer = !reduce
      ? window.setInterval(() => {
          if (vis && !isDragging && activePointerId === null && Date.now() - idleRef.current > 6000) {
            go(1);
          }
        }, 3800)
      : 0;

    return () => {
      goRef.current = null;
      cancelAnimationFrame(initRaf);
      if (animRaf) cancelAnimationFrame(animRaf);
      clearTimeout(dragResetTimer);
      clearTimeout(wheelSnapTimer);
      if (autoTimer) clearInterval(autoTimer);
      io.disconnect();
      ro?.disconnect();
      if (!ro) window.removeEventListener('resize', handleResize);
      g.removeEventListener('pointerdown', onPointerDown);
      g.removeEventListener('pointermove', onPointerMove);
      g.removeEventListener('pointerup', finishDrag);
      g.removeEventListener('pointercancel', finishDrag);
      g.removeEventListener('wheel', onWheel);
      g.removeEventListener('keydown', onKeyDown);
      cardListeners.forEach((cleanup) => cleanup());
    };
  }, [go]);

  return (
    <div className="gifts">
      <div className="gifts-head rv rv-plaque">
        <span className="gifts-wing" aria-hidden="true">
          <i className="gifts-line" />
          <i className="gifts-gem" />
        </span>

        <div className="gifts-plaque">
          <svg
            className="gifts-plaque-svg"
            viewBox="0 0 212 42"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="gifts-plaque-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1b544b" />
                <stop offset="55%" stopColor="#0f342e" />
                <stop offset="100%" stopColor="#09211d" />
              </linearGradient>
              <linearGradient id="gifts-plaque-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff4cc" />
                <stop offset="30%" stopColor="#f1c862" />
                <stop offset="65%" stopColor="#e9c27a" />
                <stop offset="100%" stopColor="#a86d1d" />
              </linearGradient>
            </defs>
            <path
              d="M15 3 H197 A9 9 0 0 0 206 12 L210 21 L206 30 A9 9 0 0 0 197 39 H15 A9 9 0 0 0 6 30 L2 21 L6 12 A9 9 0 0 0 15 3 Z"
              fill="url(#gifts-plaque-bg)"
            />
            <path
              d="M15 3 H197 A9 9 0 0 0 206 12 L210 21 L206 30 A9 9 0 0 0 197 39 H15 A9 9 0 0 0 6 30 L2 21 L6 12 A9 9 0 0 0 15 3 Z"
              fill="none"
              stroke="#4a2606"
              strokeWidth="3.6"
            />
            <path
              d="M15 3 H197 A9 9 0 0 0 206 12 L210 21 L206 30 A9 9 0 0 0 197 39 H15 A9 9 0 0 0 6 30 L2 21 L6 12 A9 9 0 0 0 15 3 Z"
              fill="none"
              stroke="url(#gifts-plaque-gold)"
              strokeWidth="2"
            />
            <path
              d="M17 7.5 H195 A6 6 0 0 0 201 13.5 L204 21 L201 28.5 A6 6 0 0 0 195 34.5 H17 A6 6 0 0 0 11 28.5 L8 21 L11 13.5 A6 6 0 0 0 17 7.5 Z"
              fill="none"
              stroke="#f6d27a"
              strokeOpacity="0.42"
              strokeWidth="0.9"
            />
          </svg>
          <i className="gifts-star" aria-hidden="true" />
          <span className="gifts-title">Phần quà</span>
          <i className="gifts-star" aria-hidden="true" />
        </div>

        <span className="gifts-wing is-right" aria-hidden="true">
          <i className="gifts-line" />
          <i className="gifts-gem" />
        </span>
      </div>
      <div className="gallery-wrap rv-scrub rv-scrub-rise" data-scrub-end="0.34">
        <button
          type="button"
          className="gal-nav prev"
          aria-label="Thẻ quà trước"
          onClick={() => {
            idleRef.current = Date.now();
            go(-1);
          }}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="gallery" ref={galleryRef} tabIndex={0} aria-label="Danh sách phần quà">
          {loopedCards.map(({ card, isClone, key }) =>
            card.isChamp ? (
              <ChampCard key={key} card={card} isClone={isClone} />
            ) : (
              <StandardCard key={key} card={card} isClone={isClone} />
            )
          )}
        </div>

        <button
          type="button"
          className="gal-nav next"
          aria-label="Thẻ quà tiếp theo"
          onClick={() => {
            idleRef.current = Date.now();
            go(1);
          }}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
