import { getRarityMeta } from '../../utils/gachaGiveaway';

export function PrizeThumbnail({
  image = '/landing/img/prizes/other-gifts.png',
  name = 'Phần quà',
  size = 'md',
  rarity = 'common',
  frameless = false,
  className = '',
}) {
  const meta = getRarityMeta(rarity);
  const src = String(image || '/landing/img/prizes/other-gifts.png');
  const isSvgSymbol = src.startsWith('#');

  const sizeClass =
    size === 'xs'
      ? 'h-10 w-10'
      : size === 'sm'
        ? 'h-14 w-14'
        : size === 'md'
          ? 'h-16 w-16'
          : size === 'lg'
            ? 'h-24 w-24'
            : size === 'xl'
              ? 'h-40 w-40'
              : size === '2xl'
                ? 'h-60 w-60 sm:h-72 sm:w-72 xl:h-80 xl:w-80'
                : size === 'gallery'
                  ? 'h-24 w-full sm:h-28'
                  : 'h-16 w-16';

  const frameClass = frameless
    ? 'bg-transparent'
    : `rounded-xl border border-white/10 bg-[#041210]/55 p-1.5`;

  return (
    <div
      className={`flex shrink-0 items-center justify-center ${frameless ? 'overflow-visible' : 'overflow-hidden'} ${frameClass} ${sizeClass} ${className}`}
      style={
        !frameless && (size === 'xl' || size === '2xl')
          ? { boxShadow: `0 18px 48px rgba(0,0,0,0.45), 0 0 36px ${meta.glowColor.replace(/[\d.]+\)$/, '0.24)')}` }
          : undefined
      }
    >
      {isSvgSymbol ? (
        <svg viewBox="0 0 300 190" className="h-full w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]" aria-label={name}>
          <use href={src} />
        </svg>
      ) : (
        <img
          src={src}
          alt={name}
          className="h-full w-full object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.52)]"
        />
      )}
    </div>
  );
}

export function RarityBadge({ rarity = 'tier1', className = '' }) {
  const meta = getRarityMeta(rarity);
  const dotColor =
    meta.key === 'tier4'
      ? '#f3cb72'
      : meta.key === 'tier3'
        ? '#c79cf7'
        : meta.key === 'tier2'
          ? '#7dd3fc'
          : '#6ee7b7';

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] uppercase ${meta.textClass} ${className}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: dotColor }}
      />
      {meta.label}
    </span>
  );
}
