import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PRIZE_CARDS } from '../../data/landingData';

const UNIQUE_PRIZE_IMAGES = [
  ...new Set(PRIZE_CARDS.map((card) => card.image).filter((src) => src.startsWith('/'))),
];

function PrizeCardArt({ card, eager = false }) {
  const imgLoading = eager ? 'eager' : 'lazy';

  if (card.artType === 'duo-img') {
    return (
      <div className="art duo">
        <img src={card.image} alt="" loading={imgLoading} decoding="async" draggable={false} />
        <img src={card.image} alt={card.alt} loading={imgLoading} decoding="async" draggable={false} />
      </div>
    );
  }

  if (card.artType === 'duo-pk') {
    return (
      <div className="art duo pk">
        <img src={card.image} alt="" loading={imgLoading} decoding="async" draggable={false} />
        <img src={card.image} alt={card.alt} loading={imgLoading} decoding="async" draggable={false} />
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

  return (
    <div className="art">
      <img src={card.image} alt={card.alt} loading={imgLoading} decoding="async" draggable={false} />
    </div>
  );
}

function ChampCard({ card, isClone, eager = false }) {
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
      <PrizeCardArt card={card} eager={eager} />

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

function StandardCard({ card, isClone, eager = false }) {
  return (
    <article className="pcard" style={{ '--bp': card.bgPos }} aria-hidden={isClone ? 'true' : undefined}>
      <div className="in" />
      <div className="tab">{card.tab}</div>
      <PrizeCardArt card={card} eager={eager} />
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
  const [eagerImages, setEagerImages] = useState(false);
  const cardsCount = PRIZE_CARDS.length;

  useEffect(() => {
    const g = galleryRef.current;
    if (!g) return undefined;

    let warmed = false;
    let io = null;
    let timer = 0;

    const triggerWarmup = () => {
      if (warmed) return;
      warmed = true;
      setEagerImages(true);
      io?.disconnect();
      if (timer) window.clearTimeout(timer);
      UNIQUE_PRIZE_IMAGES.forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        img.decode?.().catch(() => {});
      });
    };

    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) triggerWarmup();
        },
        { rootMargin: '700px 0px' }
      );
      io.observe(g);
    }

    timer = window.setTimeout(triggerWarmup, 1400);

    return () => {
      io?.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const loopedCards = useMemo(
    () =>
      [0, 1, 2].flatMap((copyIdx) =>
        PRIZE_CARDS.map((card) => ({
          card,
          copyIdx,
          isClone: copyIdx !== 1,
          key: `${copyIdx}-${card.id}`,
        }))
      ),
    []
  );

  const go = useCallback((dir) => {
    const g = galleryRef.current;
    if (!g) return;
    const step = stepRef.current || 270;
    const idx = Math.round(g.scrollLeft / step);
    g.scrollTo({ left: (idx + dir) * step, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const g = galleryRef.current;
    if (!g) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const supportsScrollEnd = 'onscrollend' in window;
    const cards = [...g.querySelectorAll('.pcard')];
    const n = cardsCount;

    const measureMetrics = () => {
      if (cards.length >= 2) {
        const step = cards[1].offsetLeft - cards[0].offsetLeft;
        stepRef.current = step > 0 ? step : 270;
      }
      widthRef.current = g.clientWidth;
    };

    const idx = () => Math.round(g.scrollLeft / stepRef.current);

    let snapRestoreRaf = 0;
    let lastScrollLeft = -1;

    const jump = (i) => {
      if (snapRestoreRaf) {
        cancelAnimationFrame(snapRestoreRaf);
        snapRestoreRaf = 0;
      }
      g.style.scrollSnapType = 'none';
      g.scrollLeft = i * stepRef.current;
      lastScrollLeft = g.scrollLeft;
      snapRestoreRaf = requestAnimationFrame(() => {
        snapRestoreRaf = 0;
        g.style.scrollSnapType = '';
      });
    };

    const updateActive = (nextIdx) => {
      const clamped = Math.max(0, Math.min(cards.length - 1, nextIdx));
      if (clamped === activeIdxRef.current) return;
      if (activeIdxRef.current >= 0 && cards[activeIdxRef.current]) {
        cards[activeIdxRef.current].classList.remove('is-active');
      }
      if (cards[clamped]) {
        cards[clamped].classList.add('is-active');
      }
      activeIdxRef.current = clamped;
    };

    const cardCache = cards.map(() => ({ transform: '', opacity: '', willChange: '' }));
    let prevStart = 0;
    let prevEnd = cards.length - 1;

    const writeCardStyle = (el, cache, transform, opacity, willChange) => {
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
    };

    const depth = (forceAll = false) => {
      const step = stepRef.current || 270;
      const centerPos = g.scrollLeft / step;
      const centerIdx = Math.round(centerPos);
      updateActive(centerIdx);

      if (reduce) return;

      const viewWidth = widthRef.current || g.clientWidth;
      const isMobile = viewWidth < 768;
      const halfSpan = Math.ceil(viewWidth / step / 2) + (isMobile ? 1 : 2);
      const start = Math.max(0, centerIdx - halfSpan);
      const end = Math.min(cards.length - 1, centerIdx + halfSpan);
      const offTransform = isMobile ? 'translate3d(0, 22px, 0) scale(0.87)' : 'translate3d(0, 38px, 0) scale(0.78)';
      const offOpacity = isMobile ? '0.62' : '0.25';

      if (forceAll) {
        for (let k = 0; k < start; k += 1) {
          writeCardStyle(cards[k], cardCache[k], offTransform, offOpacity, '');
        }
        for (let k = end + 1; k < cards.length; k += 1) {
          writeCardStyle(cards[k], cardCache[k], offTransform, offOpacity, '');
        }
      } else {
        for (let k = prevStart; k < start && k <= prevEnd; k += 1) {
          writeCardStyle(cards[k], cardCache[k], offTransform, offOpacity, '');
        }
        for (let k = Math.max(prevStart, end + 1); k <= prevEnd; k += 1) {
          writeCardStyle(cards[k], cardCache[k], offTransform, offOpacity, '');
        }
      }

      for (let k = start; k <= end; k += 1) {
        const absD = Math.abs(k - centerPos);
        const y = isMobile ? +(Math.min(absD, 1.8) * 14).toFixed(2) : +(Math.min(absD, 2.7) * 14).toFixed(2);
        const sc = isMobile
          ? +Math.max(0.87, 1 - Math.min(absD, 1.8) * 0.08).toFixed(4)
          : +Math.max(0.78, 1 - Math.min(absD, 2.5) * 0.088).toFixed(4);
        const op = isMobile
          ? +Math.max(0.62, 1 - absD * 0.28).toFixed(3)
          : +Math.max(0.25, 1 - absD * 0.24).toFixed(3);
        writeCardStyle(
          cards[k],
          cardCache[k],
          `translate3d(0, ${y}px, 0) scale(${sc})`,
          String(op),
          'transform, opacity'
        );
      }

      prevStart = start;
      prevEnd = end;
    };

    let settleTimer = 0;
    let dragResetTimer = 0;
    let scrollRaf = 0;
    let vis = false;
    let isTouchInteracting = false;
    let isMouseDown = false;
    let isMouseDragging = false;
    let didDrag = false;
    let pendingSettle = false;
    let dragStartX = 0;
    let dragStartScroll = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let velocity = 0;

    const isInteracting = () => isTouchInteracting || isMouseDown;

    const settleLoop = () => {
      if (isInteracting()) {
        pendingSettle = true;
        return;
      }
      pendingSettle = false;
      const i = idx();
      if (i < n || i >= 2 * n) {
        const wrapped = n + (((i % n) + n) % n);
        jump(wrapped);
        depth(true);
      }
    };

    const onScroll = () => {
      const sl = g.scrollLeft;
      if (sl !== lastScrollLeft) {
        lastScrollLeft = sl;
        if (!scrollRaf) {
          scrollRaf = requestAnimationFrame(() => {
            scrollRaf = 0;
            depth();
          });
        }
      }
      if (!supportsScrollEnd) {
        clearTimeout(settleTimer);
        settleTimer = window.setTimeout(settleLoop, 180);
      }
    };

    const onScrollEnd = () => {
      settleLoop();
    };

    const handleResize = () => {
      const prevWidth = widthRef.current;
      const prevStep = stepRef.current;
      measureMetrics();
      if (widthRef.current !== prevWidth || stepRef.current !== prevStep) {
        jump(n + (((idx() % n) + n) % n));
        depth(true);
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(-1);
      }
    };

    const markIdle = () => {
      idleRef.current = Date.now();
    };

    const onTouchStart = () => {
      isTouchInteracting = true;
      markIdle();
    };

    const onTouchEnd = () => {
      isTouchInteracting = false;
      markIdle();
      if (pendingSettle) {
        pendingSettle = false;
        clearTimeout(settleTimer);
        settleTimer = window.setTimeout(settleLoop, 140);
      }
    };

    const onPointerDown = (e) => {
      markIdle();
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      isMouseDown = true;
      isMouseDragging = false;
      didDrag = false;
      dragStartX = e.clientX;
      dragStartScroll = g.scrollLeft;
      lastPointerX = e.clientX;
      lastPointerTime = performance.now();
      velocity = 0;
    };

    const onPointerMove = (e) => {
      if (!isMouseDown) return;
      const dx = e.clientX - dragStartX;
      if (!isMouseDragging) {
        if (Math.abs(dx) <= 4) return;
        isMouseDragging = true;
        didDrag = true;
        g.classList.add('is-dragging');
        try {
          g.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failure on detached nodes
        }
      }
      const now = performance.now();
      const dt = now - lastPointerTime;
      if (dt > 0) {
        velocity = (e.clientX - lastPointerX) / dt;
        lastPointerX = e.clientX;
        lastPointerTime = now;
      }
      g.scrollLeft = dragStartScroll - dx;
    };

    const finishMouseDrag = (e) => {
      if (!isMouseDown) return;
      isMouseDown = false;
      markIdle();
      if (isMouseDragging) {
        isMouseDragging = false;
        g.classList.remove('is-dragging');
        try {
          if (g.hasPointerCapture?.(e.pointerId)) g.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release failure
        }
        const step = stepRef.current || 270;
        const flingCards = Math.max(-2, Math.min(2, Math.round((-velocity * 180) / step)));
        const currentIdx = Math.round(g.scrollLeft / step);
        const targetIdx = Math.max(0, Math.min(cards.length - 1, currentIdx + flingCards));
        g.scrollTo({ left: targetIdx * step, behavior: 'smooth' });
        clearTimeout(dragResetTimer);
        dragResetTimer = window.setTimeout(() => {
          didDrag = false;
        }, 0);
        if (pendingSettle && !supportsScrollEnd) {
          pendingSettle = false;
          clearTimeout(settleTimer);
          settleTimer = window.setTimeout(settleLoop, 180);
        }
      } else if (pendingSettle) {
        pendingSettle = false;
        clearTimeout(settleTimer);
        settleTimer = window.setTimeout(settleLoop, 140);
      }
    };

    const cardListeners = cards.map((el, i) => {
      const onClick = () => {
        if (didDrag) {
          didDrag = false;
          return;
        }
        if (i !== idx()) {
          g.scrollTo({ left: i * stepRef.current, behavior: 'smooth' });
        }
      };
      el.addEventListener('click', onClick);
      return () => el.removeEventListener('click', onClick);
    });

    const idleEvents = ['wheel', 'keydown'];
    idleEvents.forEach((ev) => g.addEventListener(ev, markIdle, { passive: true }));
    g.addEventListener('touchstart', onTouchStart, { passive: true });
    g.addEventListener('touchend', onTouchEnd, { passive: true });
    g.addEventListener('touchcancel', onTouchEnd, { passive: true });
    g.addEventListener('pointerdown', onPointerDown);
    g.addEventListener('pointermove', onPointerMove);
    g.addEventListener('pointerup', finishMouseDrag);
    g.addEventListener('pointercancel', finishMouseDrag);
    g.addEventListener('scroll', onScroll, { passive: true });
    if (supportsScrollEnd) g.addEventListener('scrollend', onScrollEnd);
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
      jump(n);
      depth(true);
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
          if (vis && !isInteracting() && Date.now() - idleRef.current > 6000) go(1);
        }, 3800)
      : 0;

    return () => {
      cancelAnimationFrame(initRaf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      if (snapRestoreRaf) cancelAnimationFrame(snapRestoreRaf);
      clearTimeout(settleTimer);
      clearTimeout(dragResetTimer);
      if (autoTimer) clearInterval(autoTimer);
      io.disconnect();
      ro?.disconnect();
      if (!ro) window.removeEventListener('resize', handleResize);
      g.removeEventListener('touchstart', onTouchStart);
      g.removeEventListener('touchend', onTouchEnd);
      g.removeEventListener('touchcancel', onTouchEnd);
      g.removeEventListener('pointerdown', onPointerDown);
      g.removeEventListener('pointermove', onPointerMove);
      g.removeEventListener('pointerup', finishMouseDrag);
      g.removeEventListener('pointercancel', finishMouseDrag);
      g.removeEventListener('scroll', onScroll);
      if (supportsScrollEnd) g.removeEventListener('scrollend', onScrollEnd);
      g.removeEventListener('keydown', onKeyDown);
      idleEvents.forEach((ev) => g.removeEventListener(ev, markIdle));
      cardListeners.forEach((cleanup) => cleanup());
    };
  }, [cardsCount, go]);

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
              <ChampCard key={key} card={card} isClone={isClone} eager={eagerImages} />
            ) : (
              <StandardCard key={key} card={card} isClone={isClone} eager={eagerImages} />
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
