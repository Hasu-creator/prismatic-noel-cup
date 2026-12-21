import { useEffect, useMemo, useState } from 'react';
import {
  getEffectiveRarityRates,
  getNextStage1Player,
  getRarityMeta,
  getSortedPlayers,
  getTotalRemainingPrizes,
} from '../../utils/gachaGiveaway';
import { PrizeThumbnail, RarityBadge } from './PrizeVisual';

export default function Stage1GachaBanner({
  gachaState,
  isAdmin,
  isDrawing,
  drawingRarity,
  revealResult,
  onDraw,
  onOpenAdminUnlock,
  onDismissReveal,
  onGoToStage2,
}) {
  const players = getSortedPlayers(gachaState?.players);
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const stage1 = gachaState?.stage1 || { rolledPlayerIds: [], history: [] };
  const rolledSet = new Set((stage1.rolledPlayerIds || []).map(String));
  const nextPlayer = getNextStage1Player(players, stage1);
  const totalRemaining = getTotalRemainingPrizes(prizes);
  const effectiveRates = getEffectiveRarityRates(prizes, gachaState?.rarityRates);
  const stage1Done = !nextPlayer || totalRemaining === 0;

  const remainingPrizes = useMemo(
    () => prizes.filter((p) => (Number(p.remaining) || 0) > 0),
    [prizes]
  );

  // Xoay nhẹ ảnh các phần quà còn lại để sân khấu luôn nổi bật hình ảnh thật
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  useEffect(() => {
    if (remainingPrizes.length <= 1 || revealResult) return;
    const ms = isDrawing ? 130 : 2800;
    const timer = setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % remainingPrizes.length);
    }, ms);
    return () => clearInterval(timer);
  }, [remainingPrizes.length, isDrawing, revealResult]);

  const featuredPrize =
    remainingPrizes[spotlightIndex % Math.max(1, remainingPrizes.length)] || prizes[0] || null;

  const activeRarity = isDrawing
    ? drawingRarity
    : revealResult?.rarity || featuredPrize?.rarity || 'legendary';
  const activeRarityMeta = getRarityMeta(activeRarity);

  const glowTint =
    activeRarity === 'legendary'
      ? 'rgba(233, 194, 122, 0.34)'
      : activeRarity === 'epic'
        ? 'rgba(182, 132, 245, 0.32)'
        : 'rgba(125, 211, 252, 0.25)';

  return (
    <div className="flex h-full min-h-0 flex-col justify-between">
      {/* Thanh thứ tự 01 -> 08 tối giản */}
      <div className="grid grid-cols-4 border-b border-[#e9c27a]/15 sm:grid-cols-8">
        {players.map((player) => {
          const done = rolledSet.has(String(player.id));
          const isCurrent = nextPlayer && String(nextPlayer.id) === String(player.id);
          const wonEntry = (stage1.history || []).find(
            (h) => String(h.playerId) === String(player.id)
          );
          const barColor = wonEntry
            ? wonEntry.rarity === 'legendary'
              ? '#e9c27a'
              : wonEntry.rarity === 'epic'
                ? '#c084fc'
                : '#7dd3fc'
            : undefined;

          return (
            <div
              key={player.id}
              className={`relative flex flex-col items-center px-2 py-2.5 text-center transition-all duration-300 ${
                isCurrent
                  ? 'bg-[#e9c27a]/[0.08]'
                  : done
                    ? 'opacity-45'
                    : 'opacity-70'
              }`}
            >
              <span
                className={`text-[10px] font-bold tracking-[0.18em] tabular-nums ${
                  isCurrent ? 'text-[#e9c27a]' : 'text-[#fbefd2]/50'
                }`}
              >
                {String(player.rank).padStart(2, '0')}
              </span>
              <span
                className={`mt-0.5 w-full truncate text-xs font-semibold ${
                  isCurrent ? 'text-[#fffdf7]' : 'text-[#fbefd2]/85'
                }`}
              >
                {player.name}
              </span>
              <span
                className="absolute right-3 bottom-0 left-3 h-[2px] transition-all"
                style={{
                  backgroundColor: isCurrent
                    ? '#e9c27a'
                    : barColor || 'transparent',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Sân khấu trung tâm */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-4 py-6 text-center">
        {/* Vầng sáng mềm duy nhất sau ảnh */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[90px] transition-all duration-500 xl:h-[480px] xl:w-[480px] ${
            isDrawing || revealResult ? 'scale-110 opacity-90' : 'scale-95 opacity-55'
          }`}
          style={{
            background: `radial-gradient(circle, ${glowTint} 0%, transparent 70%)`,
          }}
        />

        {stage1Done && !revealResult && !isDrawing ? (
          <div className="relative z-10 flex flex-col items-center">
            <p className="text-[11px] font-bold tracking-[0.28em] text-[#e9c27a] uppercase">
              8 / 8
            </p>
            <h2 className="mt-2 font-['Playfair_Display',serif] text-4xl leading-[1.2] font-extrabold tracking-wide text-[#fffdf7] xl:text-6xl">
              Hoàn tất Giai đoạn 1
            </h2>
            {totalRemaining > 0 && (
              <>
                <p className="mt-3 text-sm text-[#fbefd2]/60 tabular-nums">
                  Còn {totalRemaining} món quà
                </p>
                <button
                  type="button"
                  onClick={onGoToStage2}
                  className="mt-8 cursor-pointer rounded-full border border-[#e9c27a]/70 bg-[#b83825] px-10 py-3.5 text-sm font-bold tracking-[0.2em] text-[#fff6e0] uppercase transition hover:bg-[#cf422c] active:scale-[0.98]"
                >
                  Sang Giai đoạn 2
                </button>
              </>
            )}
          </div>
        ) : revealResult && !isDrawing ? (
          /* Kết quả mở thưởng — Hình rất lớn, chữ tối thiểu */
          <div
            className={`relative z-10 flex flex-col items-center ${
              revealResult.rarity === 'legendary' ? 'gacha-legendary-pop' : 'gacha-reveal-pop'
            }`}
          >
            <div className="flex items-center gap-3 text-xs tracking-[0.22em] text-[#fbefd2]/70 uppercase">
              <span>Top {revealResult.rank}</span>
              <span>·</span>
              <span className="font-semibold text-[#fffdf7]">{revealResult.playerName}</span>
            </div>

            <div className="my-5 xl:my-6">
              <PrizeThumbnail
                image={revealResult.image}
                name={revealResult.prizeName}
                rarity={revealResult.rarity}
                size="2xl"
                frameless
              />
            </div>

            <RarityBadge rarity={revealResult.rarity} className="mb-1.5" />

            <h3
              className={`max-w-2xl font-['Playfair_Display',serif] text-3xl leading-[1.25] font-extrabold tracking-wide xl:text-5xl ${activeRarityMeta.textClass}`}
            >
              {revealResult.prizeName}
            </h3>

            <div className="mt-7">
              {stage1Done && totalRemaining > 0 ? (
                <button
                  type="button"
                  onClick={onGoToStage2}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/80 bg-[#b83825] px-10 py-3.5 text-sm font-bold tracking-[0.2em] text-[#fff6e0] uppercase transition hover:bg-[#cf422c] active:scale-[0.98]"
                >
                  Sang Giai đoạn 2
                </button>
              ) : (
                isAdmin && (
                  <button
                    type="button"
                    onClick={onDismissReveal}
                    className="cursor-pointer rounded-full border border-[#e9c27a]/80 bg-[#e9c27a] px-10 py-3.5 text-sm font-bold tracking-[0.2em] text-[#141008] uppercase transition hover:brightness-105 active:scale-[0.98]"
                  >
                    Lượt tiếp
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          /* Trạng thái chờ / đang mở — Trình chiếu ảnh quà lớn thay icon */
          <div className="relative z-10 flex w-full max-w-2xl flex-col items-center">
            {nextPlayer && (
              <div className="mb-3">
                <p className="text-[11px] font-bold tracking-[0.26em] text-[#e9c27a]/85 uppercase tabular-nums">
                  Top {nextPlayer.rank}
                </p>
                <p className="mt-0.5 font-['Playfair_Display',serif] text-4xl leading-[1.2] font-extrabold tracking-wide text-[#fffdf7] xl:text-6xl">
                  {nextPlayer.name}
                </p>
              </div>
            )}

            {/* Hình quà lớn trung tâm */}
            <div className="relative my-4 flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64 xl:h-80 xl:w-80">
              <div
                aria-hidden="true"
                className={`absolute inset-2 rounded-full border transition-all duration-300 ${
                  isDrawing ? 'scale-105 border-[#fff3c4]/75' : 'border-[#e9c27a]/22'
                }`}
                style={{
                  boxShadow: isDrawing ? `0 0 60px ${glowTint}` : 'none',
                }}
              />
              {isDrawing && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 animate-spin rounded-full border-t-2 border-r-2 border-transparent"
                  style={{
                    borderTopColor:
                      drawingRarity === 'legendary'
                        ? '#f3cb72'
                        : drawingRarity === 'epic'
                          ? '#c084fc'
                          : '#7dd3fc',
                    animationDuration: '0.9s',
                  }}
                />
              )}

              <div className={isDrawing ? 'gacha-chest-shake opacity-85 blur-[1px]' : 'transition-opacity duration-500'}>
                {featuredPrize && (
                  <PrizeThumbnail
                    key={featuredPrize.id}
                    image={featuredPrize.image}
                    name={featuredPrize.name}
                    rarity={featuredPrize.rarity}
                    size="2xl"
                    frameless
                    className="h-44 w-44 sm:h-52 sm:w-52 xl:h-64 xl:w-64"
                  />
                )}
              </div>
            </div>

            {!isDrawing && featuredPrize && (
              <p className="mb-5 text-xs tracking-[0.14em] text-[#fbefd2]/55 uppercase">
                {featuredPrize.name}
              </p>
            )}
            {isDrawing && (
              <p className="mb-5 text-xs font-semibold tracking-[0.26em] text-[#e9c27a] uppercase">
                Đang mở...
              </p>
            )}

            <div>
              {isAdmin ? (
                <button
                  type="button"
                  disabled={isDrawing || stage1Done}
                  onClick={onDraw}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/85 bg-[#b83825] px-12 py-4 text-sm font-bold tracking-[0.22em] text-[#fff6e0] uppercase transition hover:bg-[#cf422c] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isDrawing ? 'Đang mở...' : 'Mở rương'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAdminUnlock}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/40 px-7 py-2.5 text-xs font-semibold tracking-[0.18em] text-[#e9c27a] uppercase transition hover:border-[#e9c27a]"
                >
                  Mở khóa BTC
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tỉ lệ dạng chữ thuần, không pill màu */}
      <div className="flex items-center justify-center gap-6 border-t border-[#e9c27a]/12 py-2 text-[11px] tracking-[0.12em] text-[#fbefd2]/50 tabular-nums uppercase">
        <span>Lớn {effectiveRates.legendary}%</span>
        <span>Vừa {effectiveRates.epic}%</span>
        <span>Nhỏ {effectiveRates.common}%</span>
      </div>
    </div>
  );
}
