import { useEffect, useRef } from 'react';

const THUMB_HEIGHT = 56;
const IDLE_DELAY_MS = 900;

/**
 * Minimalist glowing gold vertical scroll beam replacing the native scrollbar on the landing page.
 * Supports zero-reflow scroll tracking and direct pointer dragging without changing visual shape.
 */
export default function ScrollBeam({ lenis = null, visible = true }) {
  const railRef = useRef(null);
  const thumbRef = useRef(null);

  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!rail || !thumb) return undefined;

    let rafId = 0;
    let idleTimer = 0;
    let isActive = false;
    let isDragging = false;
    let railTop = 0;
    let railHeight = 0;
    let maxScroll = 0;
    let grabOffset = THUMB_HEIGHT / 2;
    let currentY = 0;

    const setThumbY = (progress) => {
      const travel = Math.max(0, railHeight - THUMB_HEIGHT);
      const clamped = Math.max(0, Math.min(1, progress));
      currentY = clamped * travel;
      thumb.style.transform = `translate3d(0, ${currentY.toFixed(2)}px, 0)`;
      return clamped;
    };

    const bumpActive = () => {
      if (!isActive) {
        isActive = true;
        rail.classList.add('is-active');
      }
      window.clearTimeout(idleTimer);
      if (!isDragging) {
        idleTimer = window.setTimeout(() => {
          isActive = false;
          rail.classList.remove('is-active');
        }, IDLE_DELAY_MS);
      }
    };

    const syncThumb = (rawProgress, activate = false) => {
      if (isDragging) return;
      if (maxScroll <= 4 || railHeight <= THUMB_HEIGHT) {
        rail.classList.add('is-hidden');
        return;
      }
      rail.classList.remove('is-hidden');

      const progress =
        typeof rawProgress === 'number'
          ? rawProgress
          : (window.scrollY || window.pageYOffset || 0) / maxScroll;

      setThumbY(progress);
      if (activate) bumpActive();
    };

    const measureAndSync = () => {
      const rect = rail.getBoundingClientRect();
      railTop = rect.top;
      railHeight = rect.height;
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      syncThumb(lenis ? lenis.progress : undefined, false);
    };

    measureAndSync();

    const scrollToProgress = (progress) => {
      const clamped = setThumbY(progress);
      if (lenis) {
        const limit = lenis.limit > 0 ? lenis.limit : maxScroll;
        lenis.scrollTo(clamped * limit, { immediate: true, force: true });
      } else {
        window.scrollTo(0, clamped * maxScroll);
      }
    };

    const onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const rect = rail.getBoundingClientRect();
      railTop = rect.top;
      railHeight = rect.height;
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (maxScroll <= 4 || railHeight <= THUMB_HEIGHT) return;

      e.preventDefault();
      isDragging = true;
      rail.classList.add('is-dragging');
      document.documentElement.classList.add('tyhb-beam-dragging');
      bumpActive();

      try {
        rail.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on unsupported pointers
      }

      const thumbTopViewport = railTop + currentY;
      if (e.clientY >= thumbTopViewport - 8 && e.clientY <= thumbTopViewport + THUMB_HEIGHT + 8) {
        grabOffset = e.clientY - thumbTopViewport;
      } else {
        grabOffset = THUMB_HEIGHT / 2;
        const travel = Math.max(1, railHeight - THUMB_HEIGHT);
        scrollToProgress((e.clientY - railTop - grabOffset) / travel);
      }
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const travel = Math.max(1, railHeight - THUMB_HEIGHT);
      scrollToProgress((e.clientY - railTop - grabOffset) / travel);
    };

    const finishDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      rail.classList.remove('is-dragging');
      document.documentElement.classList.remove('tyhb-beam-dragging');
      try {
        if (rail.hasPointerCapture?.(e.pointerId)) rail.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release failure
      }
      bumpActive();
    };

    rail.addEventListener('pointerdown', onPointerDown);
    rail.addEventListener('pointermove', onPointerMove);
    rail.addEventListener('pointerup', finishDrag);
    rail.addEventListener('pointercancel', finishDrag);

    let unsubScroll = null;
    if (lenis) {
      unsubScroll = lenis.on('scroll', (instance) => {
        syncThumb(instance.progress, true);
      });
    } else {
      const onNativeScroll = () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          syncThumb(undefined, true);
        });
      };
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      unsubScroll = () => window.removeEventListener('scroll', onNativeScroll);
    }

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measureAndSync);
      ro.observe(rail);
      ro.observe(document.documentElement);
    } else {
      window.addEventListener('resize', measureAndSync, { passive: true });
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(idleTimer);
      document.documentElement.classList.remove('tyhb-beam-dragging');
      rail.removeEventListener('pointerdown', onPointerDown);
      rail.removeEventListener('pointermove', onPointerMove);
      rail.removeEventListener('pointerup', finishDrag);
      rail.removeEventListener('pointercancel', finishDrag);
      unsubScroll?.();
      ro?.disconnect();
      if (!ro) window.removeEventListener('resize', measureAndSync);
    };
  }, [lenis]);

  return (
    <div
      ref={railRef}
      className={`tyhb-scroll-beam${visible ? '' : ' is-hidden'}`}
      aria-hidden="true"
    >
      <div className="tyhb-scroll-beam-track" />
      <div ref={thumbRef} className="tyhb-scroll-beam-thumb" />
    </div>
  );
}
