import {
  getSortedPlayers,
  getStage2EligiblePlayers,
  getTotalRemainingPrizes,
  validateStage2Guesses,
} from '../../utils/gachaGiveaway';
import { PrizeThumbnail, RarityBadge } from './PrizeVisual';

// Vị trí 8 người chơi xoay quanh con số GA nằm chính giữa (lưới 3x3)
const ORBIT_GRID_CLASS = [
  'lg:col-start-1 lg:row-start-1 lg:justify-self-end lg:self-end',       // Top 1: trên trái
  'lg:col-start-2 lg:row-start-1 lg:justify-self-center lg:self-start',  // Top 2: trên giữa
  'lg:col-start-3 lg:row-start-1 lg:justify-self-start lg:self-end',     // Top 3: trên phải
  'lg:col-start-3 lg:row-start-2 lg:justify-self-start lg:self-center',  // Top 4: phải giữa
  'lg:col-start-3 lg:row-start-3 lg:justify-self-start lg:self-start',   // Top 5: dưới phải
  'lg:col-start-2 lg:row-start-3 lg:justify-self-center lg:self-end',    // Top 6: dưới giữa
  'lg:col-start-1 lg:row-start-3 lg:justify-self-end lg:self-start',     // Top 7: dưới trái
  'lg:col-start-1 lg:row-start-2 lg:justify-self-end lg:self-center',    // Top 8: trái giữa
];

export default function Stage2GiveawayStage({
  gachaState,
  isAdmin,
  isRollingNumber,
  rollingDisplayNumber,
  isSpotlightRunning,
  spotlightPlayerId,
  onSelectPrize,
  onToggleInputUnlocked,
  onToggleExcludeWinners,
  onToggleKeepNumbers,
  onUpdateGuess,
  onFillRandom,
  onClearGuesses,
  onRollNumber,
  onRunSpotlightTieBreak,
  onCancelTieReroll,
  onNextRound,
  onOpenAdminUnlock,
}) {
  const players = getSortedPlayers(gachaState?.players);
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const availablePrizes = prizes.filter((p) => (Number(p.remaining) || 0) > 0);
  const totalRemaining = getTotalRemainingPrizes(prizes);
  const stage2 = gachaState?.stage2 || {};
  const guesses = stage2.guesses || {};
  const submittedMeta = stage2.submittedMeta || {};
  const lastRoll = stage2.lastRoll || null;

  const selectedPrize =
    prizes.find((p) => p.id === stage2.selectedPrizeId && (Number(p.remaining) || 0) > 0) ||
    availablePrizes[0] ||
    null;

  const eligiblePlayers = getStage2EligiblePlayers(players, stage2);
  const eligibleIdSet = new Set(eligiblePlayers.map((p) => String(p.id)));
  const excludedIdSet = new Set(
    (Array.isArray(stage2.excludedPlayerIds) ? stage2.excludedPlayerIds : []).map(String)
  );
  const validation = validateStage2Guesses(eligiblePlayers, guesses);
  const duplicateIdSet = new Set((validation.duplicatePlayerIds || []).map(String));

  const diffByPlayerId = new Map();
  if (lastRoll && Array.isArray(lastRoll.diffs)) {
    lastRoll.diffs.forEach((d) => {
      diffByPlayerId.set(String(d.playerId), d);
    });
  }

  const tiedIdSet = new Set(
    lastRoll?.status === 'tie' ? (lastRoll.tiedPlayerIds || []).map(String) : []
  );

  const submittedCount = eligiblePlayers.filter(
    (p) => guesses[p.id] !== undefined && guesses[p.id] !== null && guesses[p.id] !== ''
  ).length;

  const isTieState = lastRoll?.status === 'tie';
  const isResolvedState = lastRoll?.status === 'resolved';
  const displayBigNumber = isRollingNumber
    ? rollingDisplayNumber
    : lastRoll?.rolledNumber ?? null;

  const canRoll =
    isAdmin &&
    !isRollingNumber &&
    !isSpotlightRunning &&
    !isTieState &&
    !isResolvedState &&
    Boolean(selectedPrize) &&
    validation.isValid;

  const renderPlayerSlot = (player, index) => {
    const isEligible = eligibleIdSet.has(String(player.id));
    const isExcludedThisCycle =
      stage2.excludeStage2Winners && !isEligible && excludedIdSet.has(String(player.id));
    const isDuplicate = isEligible && duplicateIdSet.has(String(player.id));
    const rawVal = guesses[player.id];
    const hasValue = rawVal !== undefined && rawVal !== null && rawVal !== '';
    const meta = submittedMeta[player.id];
    const diffInfo = diffByPlayerId.get(String(player.id));
    const isWinner =
      isResolvedState && String(lastRoll.winnerId) === String(player.id);
    const isTied = isTieState && tiedIdSet.has(String(player.id));
    const isSpotlightActive =
      isSpotlightRunning && String(spotlightPlayerId) === String(player.id);

    const canEdit =
      isAdmin &&
      isEligible &&
      !isRollingNumber &&
      !isSpotlightRunning &&
      !isTieState &&
      !isResolvedState;

    const orbitClass = ORBIT_GRID_CLASS[index] || '';

    return (
      <div
        key={player.id}
        className={`relative flex w-full max-w-[210px] flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition-all duration-300 lg:px-4 lg:py-3 ${orbitClass} ${
          isWinner
            ? 'gacha-winner-ultra-glow z-20 scale-[1.08] border-[#fff6c7] bg-[#e9c27a]/18'
            : isSpotlightActive
              ? 'z-20 scale-[1.08] border-white bg-[#a855f7]/30 shadow-[0_0_40px_rgba(216,180,254,0.8)]'
              : isTied
                ? 'border-[#c084fc]/70 bg-[#2e1065]/35'
                : isDuplicate
                  ? 'border-[#e05240] bg-[#5c1610]/35'
                  : isResolvedState && !isWinner
                    ? 'border-[#e9c27a]/10 bg-[#04110f]/35 opacity-40'
                    : isExcludedThisCycle
                      ? 'border-white/8 bg-black/20 opacity-30'
                      : hasValue
                        ? 'border-[#e9c27a]/26 bg-[#061816]/60'
                        : 'border-[#e9c27a]/12 bg-[#04110f]/45'
        }`}
      >
        {/* Tên + số thứ tự */}
        <div className="flex w-full items-center justify-center gap-1.5 text-[11px] leading-none">
          <span className="font-semibold text-[#e9c27a]/65 tabular-nums">
            {String(player.rank).padStart(2, '0')}
          </span>
          <span
            className={`max-w-[130px] truncate font-semibold ${
              isWinner ? 'text-white' : 'text-[#fbefd2]/90'
            }`}
          >
            {player.name}
          </span>
          {meta?.source === 'player' && hasValue && (
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
              title="Từ thiết bị người chơi"
            />
          )}
        </div>

        {/* Con số của người chơi */}
        {canEdit ? (
          <input
            type="number"
            min={1}
            max={100}
            step={1}
            inputMode="numeric"
            value={hasValue ? rawVal : ''}
            onChange={(e) => onUpdateGuess(player.id, e.target.value)}
            placeholder="—"
            className={`mt-1 w-full bg-transparent text-center font-['Playfair_Display',serif] text-4xl leading-none font-extrabold lining-nums tabular-nums outline-none transition placeholder:text-white/18 sm:text-5xl xl:text-[54px] ${
              isDuplicate
                ? 'text-[#ff8b7a]'
                : 'text-[#fffdf7] focus:text-[#f3cb72]'
            }`}
          />
        ) : (
          <div
            className={`mt-1 font-['Playfair_Display',serif] text-4xl leading-none font-extrabold lining-nums tabular-nums sm:text-5xl xl:text-[54px] ${
              isWinner
                ? 'text-white [text-shadow:0_0_24px_rgba(255,235,150,0.95)]'
                : isSpotlightActive
                  ? 'text-white [text-shadow:0_0_22px_#fff]'
                  : isTied
                    ? 'text-[#f3d8ff]'
                    : hasValue
                      ? 'text-[#fbefd2]'
                      : 'text-white/20'
            }`}
          >
            {hasValue ? String(rawVal) : '—'}
          </div>
        )}

        {/* Độ lệch / trạng thái tối giản */}
        <div className="mt-1 min-h-[14px] text-[10.5px] font-bold tracking-[0.14em] tabular-nums uppercase">
          {isWinner ? (
            <span className="text-[#ffe69a]">
              {lastRoll.isExact ? '±0 · Thắng' : `±${lastRoll.winnerDiff} · Thắng`}
            </span>
          ) : isTied ? (
            <span className="text-[#e9d5ff]">Hòa ±{lastRoll.minDiff}</span>
          ) : diffInfo ? (
            <span className="text-[#fbefd2]/60">±{diffInfo.diff}</span>
          ) : isDuplicate ? (
            <span className="text-[#ff8b7a]">Trùng</span>
          ) : isExcludedThisCycle ? (
            <span className="text-white/35">Nghỉ vòng</span>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Thanh trên gọn: hình quà lớn + chọn quà + công tắc chữ ngắn */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9c27a]/14 px-2 pb-2.5">
        <div className="flex min-w-0 items-center gap-3.5">
          {selectedPrize ? (
            <>
              <PrizeThumbnail
                image={selectedPrize.image}
                name={selectedPrize.name}
                rarity={selectedPrize.rarity}
                size="lg"
                frameless
                className="h-16 w-16 xl:h-20 xl:w-20"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] font-bold tracking-[0.2em] text-[#e9c27a]/75 uppercase tabular-nums">
                    Lượt {stage2.roundId || 1}
                  </span>
                  <RarityBadge rarity={selectedPrize.rarity} />
                </div>
                <p className="mt-0.5 truncate font-['Playfair_Display',serif] text-xl leading-[1.25] font-extrabold tracking-wide text-[#fffdf7] xl:text-2xl">
                  {selectedPrize.name}
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#fbefd2]/65">Đã hết quà</p>
          )}
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-1.5">
            {availablePrizes.length > 0 && (
              <select
                id="stage2-prize-select"
                aria-label="Chọn quà"
                disabled={isRollingNumber || isSpotlightRunning || isTieState}
                value={selectedPrize?.id || ''}
                onChange={(e) => onSelectPrize(e.target.value)}
                className="max-w-[210px] cursor-pointer rounded-full border border-[#e9c27a]/28 bg-[#051412] px-3 py-1.5 text-xs font-medium text-[#fbefd2] outline-none focus:border-[#e9c27a] disabled:opacity-45"
              >
                {availablePrizes.map((prize) => (
                  <option key={prize.id} value={prize.id}>
                    {prize.name} ({prize.remaining})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={isRollingNumber || isSpotlightRunning || isTieState || isResolvedState || !selectedPrize}
              onClick={onToggleInputUnlocked}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-[0.1em] uppercase transition disabled:opacity-40 ${
                stage2.inputUnlocked
                  ? 'gacha-unlock-pulse border-emerald-300 bg-emerald-500/20 text-emerald-200'
                  : 'border-[#e9c27a]/35 text-[#e9c27a] hover:border-[#e9c27a]'
              }`}
            >
              {stage2.inputUnlocked ? `Khóa (${submittedCount}/${eligiblePlayers.length})` : 'Mở nhập'}
            </button>

            <button
              type="button"
              onClick={onToggleExcludeWinners}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                stage2.excludeStage2Winners
                  ? 'border-[#e9c27a]/45 text-[#fbefd2]'
                  : 'border-white/12 text-white/45 hover:text-white/80'
              }`}
              title="Loại người đã trúng GĐ2 trong cùng vòng"
            >
              {stage2.excludeStage2Winners
                ? `V${stage2.cycleCount || 1}: ${excludedIdSet.size}/${players.length}`
                : 'Trúng lại'}
            </button>

            <button
              type="button"
              onClick={onToggleKeepNumbers}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                stage2.keepNumbersAfterRound
                  ? 'border-[#7dd3fc]/45 text-[#bae6fd]'
                  : 'border-white/12 text-white/45 hover:text-white/80'
              }`}
            >
              {stage2.keepNumbersAfterRound ? 'Giữ số' : 'Xóa sau lượt'}
            </button>

            <button
              type="button"
              disabled={isRollingNumber || isSpotlightRunning || isTieState || isResolvedState}
              onClick={onFillRandom}
              className="cursor-pointer rounded-full border border-white/14 px-2.5 py-1.5 text-[11px] font-semibold text-[#fbefd2]/75 transition hover:border-[#e9c27a]/55 hover:text-[#fffdf7] disabled:opacity-35"
            >
              Ngẫu nhiên
            </button>

            <button
              type="button"
              disabled={isRollingNumber || isSpotlightRunning || isTieState || isResolvedState}
              onClick={onClearGuesses}
              className="cursor-pointer rounded-full border border-white/12 px-2.5 py-1.5 text-[11px] font-semibold text-white/50 transition hover:border-[#d9452b]/60 hover:text-[#ff9b8a] disabled:opacity-35"
            >
              Xóa
            </button>
          </div>
        )}
      </div>

      {/* Đấu trường trung tâm: CON SỐ GA TO NHẤT Ở GIỮA · 8 SỐ NGƯỜI CHƠI XUNG QUANH */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden py-3 lg:py-4">
        {/* Vòng tròn quỹ đạo mảnh phía sau */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 hidden h-[min(68vh,560px)] w-[min(68vh,560px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e9c27a]/10 lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 hidden h-[min(42vh,340px)] w-[min(42vh,340px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e9c27a]/12 lg:block"
        />

        <div className="relative z-10 grid w-full max-w-[1060px] grid-cols-2 items-center justify-items-center gap-3 lg:h-full lg:grid-cols-[minmax(0,1fr)_minmax(260px,1.25fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-4">
          {/* Ô TRUNG TÂM: SỐ GA QUAY RA — TO NHẤT & NỔI BẬT NHẤT */}
          <div className="col-span-2 flex flex-col items-center justify-center text-center lg:col-span-1 lg:col-start-2 lg:row-start-2">
            {/* Hào quang sau con số trung tâm */}
            <div className="relative flex flex-col items-center justify-center">
              {(isRollingNumber || isResolvedState || isTieState) && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[70px] transition-all duration-500 xl:h-72 xl:w-72"
                  style={{
                    background: isTieState
                      ? 'radial-gradient(circle, rgba(192,132,252,0.5) 0%, transparent 72%)'
                      : isResolvedState
                        ? 'radial-gradient(circle, rgba(255,222,120,0.55) 0%, transparent 72%)'
                        : 'radial-gradient(circle, rgba(233,194,122,0.38) 0%, transparent 72%)',
                  }}
                />
              )}

              <div
                className={`relative font-['Playfair_Display',serif] leading-none font-extrabold lining-nums tabular-nums select-none transition-all duration-300 ${
                  isResolvedState
                    ? 'gacha-number-supernova text-white'
                    : isTieState
                      ? 'text-[#f3d8ff] [text-shadow:0_0_48px_rgba(192,132,252,0.85)]'
                      : isRollingNumber
                        ? 'text-[#fff7d6] [text-shadow:0_0_40px_rgba(233,194,122,0.75)]'
                        : 'text-[#e9c27a]/45'
                }`}
                style={{ fontSize: 'clamp(92px, 11.5vw, 176px)' }}
              >
                {displayBigNumber !== null ? String(displayBigNumber).padStart(2, '0') : '--'}
              </div>
            </div>

            {/* Trạng thái ngắn gọn dưới số */}
            <div className="mt-1 min-h-[22px]">
              {isRollingNumber ? (
                <p className="text-[11px] font-bold tracking-[0.26em] text-[#e9c27a] uppercase">
                  Đang quay
                </p>
              ) : isTieState ? (
                <p className="text-xs font-bold tracking-[0.2em] text-[#e9d5ff] uppercase">
                  Hòa {tiedIdSet.size} người · ±{lastRoll.minDiff}
                </p>
              ) : isResolvedState ? (
                <p className="text-sm font-bold tracking-[0.1em] text-[#ffe69a]">
                  {lastRoll.winnerName} · {lastRoll.isExact ? '±0' : `±${lastRoll.winnerDiff}`}
                </p>
              ) : !validation.isValid && eligiblePlayers.length > 0 ? (
                <p className="text-[11px] font-semibold text-[#ff9382]">
                  {duplicateIdSet.size > 0
                    ? 'Trùng số'
                    : `Cần ${eligiblePlayers.length} số (1–100)`}
                </p>
              ) : null}
            </div>

            {/* Nút hành động chính */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {!isAdmin ? (
                <button
                  type="button"
                  onClick={onOpenAdminUnlock}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/40 px-6 py-2 text-[11px] font-bold tracking-[0.18em] text-[#e9c27a] uppercase transition hover:border-[#e9c27a]"
                >
                  Mở khóa BTC
                </button>
              ) : isTieState ? (
                <>
                  <button
                    type="button"
                    disabled={isSpotlightRunning}
                    onClick={onRunSpotlightTieBreak}
                    className="cursor-pointer rounded-full border border-[#e9d5ff]/80 bg-[#7e22ce] px-5 py-2 text-xs font-bold tracking-[0.14em] text-white uppercase transition hover:bg-[#9333ea] disabled:opacity-50"
                  >
                    {isSpotlightRunning ? 'Đang chọn...' : 'Đèn định đoạt'}
                  </button>
                  <button
                    type="button"
                    disabled={isSpotlightRunning}
                    onClick={onCancelTieReroll}
                    className="cursor-pointer rounded-full border border-[#e9c27a]/45 px-5 py-2 text-xs font-semibold tracking-[0.12em] text-[#fbefd2] uppercase transition hover:border-[#e9c27a] disabled:opacity-45"
                  >
                    Quay lại
                  </button>
                </>
              ) : isResolvedState ? (
                <button
                  type="button"
                  disabled={totalRemaining === 0}
                  onClick={onNextRound}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/85 bg-[#e9c27a] px-8 py-2.5 text-xs font-bold tracking-[0.2em] text-[#141008] uppercase transition hover:brightness-105 disabled:opacity-40"
                >
                  {totalRemaining > 0 ? 'Lượt tiếp' : 'Hết quà'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canRoll}
                  onClick={onRollNumber}
                  className="cursor-pointer rounded-full border border-[#e9c27a]/85 bg-[#b83825] px-9 py-2.5 text-xs font-bold tracking-[0.22em] text-[#fff6e0] uppercase transition hover:bg-[#cf422c] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {isRollingNumber ? 'Đang quay...' : 'Quay số'}
                </button>
              )}
            </div>
          </div>

          {/* 8 NGƯỜI CHƠI NẰM XUNG QUANH CON SỐ GA */}
          {players.map((player, index) => renderPlayerSlot(player, index))}
        </div>
      </div>
    </div>
  );
}
