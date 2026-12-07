import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PRIZE_CARDS } from '../../data/landingData';

function PrizeCardArt({ card }) {
  if (card.artType === 'duo-img') {
    return (
      <div className="art duo">
        <img src={card.image} alt="" />
        <img src={card.image} alt={card.alt} />
      </div>
    );
  }

  if (card.artType === 'duo-pk') {
    return (
      <div className="art duo pk">
        <img src={card.image} alt="" />
        <img src={card.image} alt={card.alt} />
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
      <img src={card.image} alt={card.alt} />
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
    <article className="pcard" style={{ '--bp': card.bgPos }} aria-hidden={isClone ? 'true' : undefined}>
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
  const cardsCount = PRIZE_CARDS.length;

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

  const getStep = useCallback(() => {
    const g = galleryRef.current;
    if (!g) return 270;
    const cards = g.querySelectorAll('.pcard');
    if (cards.length < 2) return 270;
    const step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
    return step > 0 ? step : 270;
  }, []);

  const go = useCallback(
    (dir) => {
      const g = galleryRef.current;
      if (!g) return;
      const step = getStep();
      const idx = Math.round(g.scrollLeft / step);
      g.scrollTo({ left: (idx + dir) * step, behavior: 'smooth' });
    },
    [getStep]
  );

  useEffect(() => {
    const g = galleryRef.current;
    if (!g) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cards = [...g.querySelectorAll('.pcard')];
    const n = cardsCount;

    const idx = () => Math.round(g.scrollLeft / getStep());

    const jump = (i) => {
      g.style.scrollSnapType = 'none';
      g.scrollLeft = i * getStep();
      void g.offsetWidth;
      g.style.scrollSnapType = '';
    };

    const depth = () => {
      const r = g.getBoundingClientRect();
      const c = r.left + r.width / 2;
      // Pure read pass first to prevent layout thrashing
      const rects = cards.map((el) => el.getBoundingClientRect());
      // Pure write pass
      cards.forEach((el, idxCard) => {
        const b = rects[idxCard];
        const d = (b.left + b.width / 2 - c) / Math.max(1, b.width);
        const absD = Math.abs(d);
        const isNear = absD <= 1.8;
        el.classList.toggle('is-near', isNear);
        const a = Math.min(absD, 1.6);
        el.style.transform = reduce
          ? ''
          : `translate3d(0, ${a * 18}px, 0) scale(${1 - a * 0.1})`;
        el.style.opacity = String(1 - a * 0.28);
        el.style.zIndex = String(10 - Math.round(a * 3));
      });
    };

    let gt = false;
    let rafScroll = 0;
    let settleTimer = 0;
    let vis = false;

    const onScroll = () => {
      if (!gt) {
        gt = true;
        rafScroll = requestAnimationFrame(() => {
          gt = false;
          depth();
        });
      }
      clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        const i = idx();
        if (i < n) jump(i + n);
        else if (i >= 2 * n) jump(i - n);
        depth();
      }, 140);
    };

    const onResize = () => {
      jump(n + (((idx() % n) + n) % n));
      depth();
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

    const cardListeners = cards.map((el, i) => {
      const onClick = () => {
        if (i !== idx()) {
          g.scrollTo({ left: i * getStep(), behavior: 'smooth' });
        }
      };
      el.addEventListener('click', onClick);
      return () => el.removeEventListener('click', onClick);
    });

    const idleEvents = ['pointerdown', 'touchstart', 'wheel', 'keydown'];
    idleEvents.forEach((ev) => g.addEventListener(ev, markIdle, { passive: true }));
    g.addEventListener('scroll', onScroll, { passive: true });
    g.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    const initRaf = requestAnimationFrame(() => {
      jump(n);
      depth();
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
          if (vis && Date.now() - idleRef.current > 6000) go(1);
        }, 3800)
      : 0;

    return () => {
      cancelAnimationFrame(initRaf);
      cancelAnimationFrame(rafScroll);
      clearTimeout(settleTimer);
      if (autoTimer) clearInterval(autoTimer);
      io.disconnect();
      g.removeEventListener('scroll', onScroll);
      g.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      idleEvents.forEach((ev) => g.removeEventListener(ev, markIdle));
      cardListeners.forEach((cleanup) => cleanup());
    };
  }, [cardsCount, getStep, go]);

  return (
    <div className="gifts">
      <span className="lbl rv">Phần quà</span>
      <div className="gallery-wrap">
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

        <div className="gallery rv" ref={galleryRef} tabIndex={0} aria-label="Danh sách phần quà">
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
