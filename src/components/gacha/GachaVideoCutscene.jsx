import { useEffect, useRef, useState } from 'react';
import { FastForward } from 'lucide-react';
import { getRarityMeta } from '../../utils/gachaGiveaway';

const RARITIES = ['common', 'epic', 'legendary'];
const EXTENSIONS = ['mp4', 'webm'];

/**
 * Tự động kiểm tra các file video có sẵn trong public/gacha-clips/.
 * Bắt buộc kiểm tra Content-Type là video/* để tránh bẫy SPA fallback (200 OK text/html).
 */
export async function detectAvailableGachaClips() {
  const result = { common: null, epic: null, legendary: null };

  await Promise.all(
    RARITIES.map(async (rarity) => {
      for (const ext of EXTENSIONS) {
        const url = `/gacha-clips/${rarity}.${ext}`;
        try {
          const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
          const contentType = String(res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && contentType.startsWith('video/')) {
            result[rarity] = url;
            break;
          }
        } catch {
          // Bỏ qua nếu không tồn tại hoặc lỗi mạng cục bộ
        }
      }
    })
  );

  return result;
}

/**
 * Preload ẩn các video hợp lệ để bấm nút quay là phát tức thì không khựng frame.
 */
export function GachaVideoPreloader({ clipMap }) {
  const urls = Array.from(
    new Set(
      [clipMap?.common, clipMap?.epic, clipMap?.legendary].filter(Boolean)
    )
  );

  if (urls.length === 0) return null;

  return (
    <div className="pointer-events-none fixed -z-10 h-0 w-0 overflow-hidden opacity-0" aria-hidden="true">
      {urls.map((url) => (
        <video
          key={url}
          src={url}
          preload="auto"
          muted
          playsInline
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

/**
 * Overlay phát video cutscene Gacha toàn màn hình kèm hiệu ứng lóe sáng cuối clip
 * để chuyển mượt sang thẻ công bố món quà.
 */
export default function GachaVideoCutscene({
  src,
  rarity = 'common',
  playerName = '',
  rank = 1,
  soundEnabled = true,
  onComplete,
  onFallback,
}) {
  const videoRef = useRef(null);
  const finishedRef = useRef(false);
  const fallbackRef = useRef(false);
  const [isFlashing, setIsFlashing] = useState(false);

  const meta = getRarityMeta(rarity);

  const triggerComplete = () => {
    if (finishedRef.current || fallbackRef.current) return;
    finishedRef.current = true;
    setIsFlashing(true);
    window.setTimeout(() => {
      onComplete?.();
    }, 150);
  };

  const triggerFallback = () => {
    if (finishedRef.current || fallbackRef.current) return;
    fallbackRef.current = true;
    onFallback?.();
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      triggerFallback();
      return undefined;
    }

    video.currentTime = 0;
    video.muted = !soundEnabled;

    const startPlayback = async () => {
      try {
        await video.play();
      } catch {
        // Nếu trình duyệt chặn autoplay có tiếng, tự động tắt tiếng rồi phát tiếp để không đứng hình
        try {
          video.muted = true;
          await video.play();
        } catch {
          triggerFallback();
        }
      }
    };

    startPlayback();

    // Guard an toàn: quá 2.2s vẫn chưa tải được frame thì chuyển về rương mặc định
    const guardTimer = window.setTimeout(() => {
      if (video.readyState < 2 && !finishedRef.current && !fallbackRef.current) {
        triggerFallback();
      }
    }, 2200);

    return () => {
      window.clearTimeout(guardTimer);
      video.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0.6) return;
    if (video.currentTime >= video.duration - 0.36 && !isFlashing) {
      setIsFlashing(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[78] flex items-center justify-center overflow-hidden bg-black">
      <video
        ref={videoRef}
        src={src}
        preload="auto"
        playsInline
        muted={!soundEnabled}
        onTimeUpdate={handleTimeUpdate}
        onEnded={triggerComplete}
        onError={triggerFallback}
        className="h-full w-full object-cover"
      />

      {/* Thông tin người đang mở rương góc trái trên */}
      <div className="pointer-events-none absolute top-5 left-5 z-10 inline-flex items-center gap-2 rounded-full border border-[#e9c27a]/45 bg-black/55 px-4 py-1.5 backdrop-blur-md">
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: meta.glowColor, boxShadow: `0 0 8px ${meta.glowColor}` }}
        />
        <span className="text-xs font-extrabold tracking-[0.16em] text-[#ffe9b0] uppercase">
          Top {rank} · {playerName}
        </span>
      </div>

      {/* Nút bỏ qua cutscene góc phải trên */}
      <button
        type="button"
        onClick={triggerComplete}
        className="absolute top-5 right-5 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/30 bg-black/55 px-4 py-1.5 text-xs font-bold tracking-wider text-white/90 uppercase backdrop-blur-md transition hover:border-[#ffe29b] hover:bg-black/75 hover:text-[#ffe9b0]"
      >
        <span>Bỏ qua</span>
        <FastForward className="h-3.5 w-3.5" />
      </button>

      {/* Lớp lóe sáng cuối clip kiểu Genshin / TFT */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-300 ${
          isFlashing ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            meta.key === 'tier4'
              ? 'radial-gradient(circle, #ffffff 15%, #fff6cc 55%, #ffd24d 100%)'
              : meta.key === 'tier3'
                ? 'radial-gradient(circle, #ffffff 18%, #f5d0fe 60%, #c084fc 100%)'
                : meta.key === 'tier2'
                  ? 'radial-gradient(circle, #ffffff 12%, #7dd3fc 52%, #0ea5e9 100%)'
                  : 'radial-gradient(circle, #ffffff 22%, #d1fae5 65%, #6ee7b7 100%)',
        }}
      />
    </div>
  );
}
