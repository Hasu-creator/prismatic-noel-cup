import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  getStage2AllPlayers,
  getStage2EligiblePlayers,
} from '../../utils/gachaGiveaway';
import { submitPlayerGiveawayGuess } from '../../services/tournamentService';
import { PrizeThumbnail } from './PrizeVisual';

const PLAYER_DRAFT_KEY = 'prismatic_noel_player_ga_draft_v1';

export default function PlayerGiveawayPortal({ gachaState, onWinnerCelebrate }) {
  const [showForm, setShowForm] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [numberInput, setNumberInput] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sau khi Enter: số sẽ phóng to gần full màn hình (blur/dark xung quanh)
  const [spotlightEntry, setSpotlightEntry] = useState(null);
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const [celebratedRoundKey, setCelebratedRoundKey] = useState('');

  const stage2 = gachaState?.stage2 || {};
  const players = getStage2AllPlayers(gachaState?.players, stage2);
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const inputUnlocked = Boolean(stage2.inputUnlocked);
  const lastRoll = stage2.lastRoll || null;
  const roundId = Number(stage2.roundId) || 1;
  const guesses = stage2.guesses || {};

  const eligiblePlayers = useMemo(
    () => getStage2EligiblePlayers(players, stage2),
    [players, stage2]
  );
  const eligibleIdSet = useMemo(
    () => new Set(eligiblePlayers.map((p) => String(p.id))),
    [eligiblePlayers]
  );

  const selectedPrize = useMemo(
    () =>
      prizes.find((p) => p.id === stage2.selectedPrizeId && (Number(p.remaining) || 0) > 0) ||
      prizes.find((p) => (Number(p.remaining) || 0) > 0) ||
      null,
    [prizes, stage2.selectedPrizeId]
  );

  // Khôi phục thông tin người chơi gần nhất từ localStorage (nếu reload trang)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PLAYER_DRAFT_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed?.playerId) setSelectedPlayerId(String(parsed.playerId));
      if (parsed?.displayName) setDisplayName(String(parsed.displayName));
      if (parsed?.roundId === roundId && parsed?.number) {
        setSpotlightEntry({
          playerId: String(parsed.playerId),
          playerName: String(parsed.displayName),
          number: Number(parsed.number),
          roundId: Number(parsed.roundId),
          synced: true,
        });
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
    }
  }, [roundId]);

  // Kiểm tra trạng thái của số người chơi trong kết quả quay
  const myResult = useMemo(() => {
    if (!spotlightEntry || !lastRoll) return null;
    const isMeWinner =
      lastRoll.status === 'resolved' &&
      String(lastRoll.winnerId) === String(spotlightEntry.playerId);
    const isMeTied =
      lastRoll.status === 'tie' &&
      (lastRoll.tiedPlayerIds || []).map(String).includes(String(spotlightEntry.playerId));
    const myDiffObj = (lastRoll.diffs || []).find(
      (d) => String(d.playerId) === String(spotlightEntry.playerId)
    );
    return {
      isMeWinner,
      isMeTied,
      isExact: Boolean(isMeWinner && lastRoll.isExact),
      diff: myDiffObj ? Number(myDiffObj.diff) : Math.abs(spotlightEntry.number - lastRoll.rolledNumber),
      rolledNumber: lastRoll.rolledNumber,
      winnerName: lastRoll.winnerName,
      prizeName: lastRoll.prizeName,
    };
  }, [spotlightEntry, lastRoll]);

  // Tự mở hiệu ứng ăn mừng nếu đúng người chơi này trúng giải
  useEffect(() => {
    if (myResult?.isMeWinner && lastRoll?.timestamp) {
      const key = `${roundId}_${lastRoll.timestamp}`;
      if (celebratedRoundKey !== key) {
        setCelebratedRoundKey(key);
        setIsSpotlightOpen(true);
        onWinnerCelebrate?.();
      }
    }
  }, [myResult, lastRoll, roundId, celebratedRoundKey, onWinnerCelebrate]);

  const handleSelectPlayerChip = (player) => {
    setSelectedPlayerId(String(player.id));
    setDisplayName(player.name);
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setFormError('Vui lòng chọn hoặc nhập tên của bạn.');
      return;
    }

    const numStr = String(numberInput).trim();
    if (!/^\d+$/.test(numStr)) {
      setFormError('Vui lòng nhập số nguyên từ 1 đến 99.');
      return;
    }
    const num = Number(numStr);
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      setFormError('Số Giveaway phải nằm trong khoảng từ 1 đến 99.');
      return;
    }

    let resolvedId = selectedPlayerId;
    if (!resolvedId) {
      const matchedByName = players.find(
        (p) => p.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (!matchedByName) {
        setFormError('Vui lòng chọn đúng tên của bạn trong danh sách người chơi phía trên.');
        return;
      }
      resolvedId = String(matchedByName.id);
      setSelectedPlayerId(resolvedId);
    }

    if (!eligibleIdSet.has(String(resolvedId))) {
      setFormError('Bạn đã trúng quà ở vòng này và đang tạm nghỉ chờ vòng chia đều tiếp theo.');
      return;
    }

    // Kiểm tra trùng số cục bộ trước khi gửi
    const dupEntry = Object.entries(guesses).find(
      ([otherId, otherVal]) =>
        otherId !== String(resolvedId) &&
        eligibleIdSet.has(otherId) &&
        Number(otherVal) === num
    );
    if (dupEntry) {
      const other = players.find((p) => String(p.id) === dupEntry[0]);
      setFormError(`Số ${num} đã có ${other?.name || 'người khác'} chọn! Vui lòng chọn số khác.`);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitPlayerGiveawayGuess({
        playerId: resolvedId,
        playerName: trimmedName,
        guessNumber: num,
      });
      if (!result.ok) {
        setFormError(result.error || 'Không thể gửi số dự đoán.');
        return;
      }

      const entry = {
        playerId: String(resolvedId),
        playerName: trimmedName,
        number: num,
        roundId,
        synced: Boolean(result.synced),
      };
      setSpotlightEntry(entry);
      setShowForm(false);
      setIsSpotlightOpen(true);

      try {
        window.localStorage.setItem(
          PLAYER_DRAFT_KEY,
          JSON.stringify({
            playerId: entry.playerId,
            displayName: entry.playerName,
            number: entry.number,
            roundId,
          })
        );
      } catch {
        // Bỏ qua lỗi lưu localStorage
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Thanh nút bấm trên thiết bị người rút */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9c27a]/15 px-1 pb-2.5">
        <div className="flex items-center gap-3">
          {selectedPrize && (
            <PrizeThumbnail
              image={selectedPrize.image}
              name={selectedPrize.name}
              rarity={selectedPrize.rarity}
              size="sm"
              frameless
            />
          )}
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-[#e9c27a]/75 uppercase">
              Lượt {roundId}
            </p>
            <p className="text-sm font-semibold text-[#fffdf7]">
              {spotlightEntry && spotlightEntry.roundId === roundId
                ? `${spotlightEntry.playerName} · ${spotlightEntry.number}`
                : inputUnlocked
                  ? 'Nhập số GA'
                  : 'Chờ mở khóa'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {spotlightEntry && spotlightEntry.roundId === roundId && (
            <button
              type="button"
              onClick={() => setIsSpotlightOpen(true)}
              className="cursor-pointer rounded-full border border-[#e9c27a]/45 px-4 py-1.5 text-xs font-bold tracking-[0.14em] text-[#e9c27a] uppercase transition hover:border-[#e9c27a]"
            >
              Mở số {spotlightEntry.number}
            </button>
          )}

          <button
            type="button"
            disabled={!inputUnlocked}
            onClick={() => {
              setFormError('');
              setShowForm(true);
            }}
            className={`rounded-full border px-5 py-2 text-xs font-bold tracking-[0.16em] uppercase transition ${
              inputUnlocked
                ? 'gacha-player-glow-btn cursor-pointer border-[#fff5c2] bg-emerald-400 text-[#041b17]'
                : 'cursor-not-allowed border-white/12 text-white/35'
            }`}
          >
            {inputUnlocked ? 'Nhập số' : 'Đã khóa'}
          </button>
        </div>
      </div>

      {/* Modal nhập Tên & Số GA */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020a09]/85 p-4 backdrop-blur-xl">
          <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#e9c27a]/35 bg-[#071b18] p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Đóng"
              className="absolute top-4 right-4 cursor-pointer text-white/55 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="font-['Maitree',serif] text-xl font-bold tracking-wide text-[#fffdf7]">
              Chọn số 1–99
            </h3>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-1.5">
                {players.map((p) => {
                  const eligible = eligibleIdSet.has(String(p.id));
                  const active = String(selectedPlayerId) === String(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!eligible}
                      onClick={() => handleSelectPlayerChip(p)}
                      className={`cursor-pointer truncate rounded-xl border px-3 py-2 text-left text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-30 ${
                        active
                          ? 'border-[#6ee7b7] bg-emerald-500/20 text-[#d1fae5]'
                          : 'border-white/10 bg-black/20 text-[#fbefd2]/80 hover:border-[#e9c27a]/45'
                      }`}
                    >
                      {p.isGuest ? `KM${p.guestIndex}` : `${p.rank}.`} {p.name}
                    </button>
                  );
                })}
              </div>

              <input
                id="player-ga-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tên"
                className="w-full rounded-xl border border-[#e9c27a]/25 bg-[#04110f] px-3.5 py-2.5 text-base text-[#fffdf7] outline-none focus:border-[#6ee7b7] sm:text-sm"
              />

              <input
                id="player-ga-number"
                type="number"
                min={1}
                max={99}
                step={1}
                inputMode="numeric"
                autoFocus
                value={numberInput}
                onChange={(e) => {
                  setNumberInput(e.target.value);
                  setFormError('');
                }}
                placeholder="1–99"
                className="w-full rounded-2xl border border-[#6ee7b7]/45 bg-[#04110f] px-4 py-3 text-center font-['Chonburi','Maitree',serif] text-5xl font-normal text-[#fffdf7] lining-nums tabular-nums outline-none [appearance:textfield] focus:border-[#e9c27a] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
              />

              {formError && (
                <p className="text-xs font-medium text-[#ff9382]">{formError}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full cursor-pointer rounded-full bg-emerald-400 py-3 text-xs font-bold tracking-[0.2em] text-[#041b17] uppercase transition hover:brightness-105 disabled:opacity-50"
              >
                {submitting ? '...' : 'Xác nhận'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Overlay phóng to gần full màn hình sau khi Enter (blur/dark xung quanh) */}
      {isSpotlightOpen && spotlightEntry && (
        <div
          className={`fixed inset-0 z-[70] flex flex-col items-center justify-between p-6 backdrop-blur-2xl transition-all duration-500 ${
            myResult?.isMeWinner
              ? 'bg-[#090700]/88'
              : myResult?.isMeTied
                ? 'bg-[#120622]/90'
                : 'bg-[#020a09]/90'
          }`}
        >
          {myResult?.isMeWinner && (
            <div
              aria-hidden="true"
              className="gacha-mega-radiance pointer-events-none fixed top-1/2 left-1/2 h-[min(92vw,760px)] w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2 rounded-full"
            />
          )}

          <div className="relative z-10 flex w-full max-w-4xl items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-[0.2em] text-[#e9c27a] uppercase">
              {spotlightEntry.playerName}
            </span>

            <div className="flex items-center gap-3">
              {inputUnlocked && !lastRoll && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSpotlightOpen(false);
                    setNumberInput(String(spotlightEntry.number));
                    setShowForm(true);
                  }}
                  className="cursor-pointer text-xs font-semibold text-[#fbefd2]/75 hover:text-white"
                >
                  Đổi số
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSpotlightOpen(false)}
                className="cursor-pointer rounded-full border border-white/20 px-4 py-1 text-xs text-white/80 hover:text-white"
              >
                Đóng
              </button>
            </div>
          </div>

          <div className="relative z-10 flex flex-col items-center text-center">
            {myResult?.isMeWinner ? (
              <p className="mb-2 text-sm font-bold tracking-[0.28em] text-[#ffe69a] uppercase">
                {myResult.isExact ? '±0 · Thắng' : 'Thắng'}
              </p>
            ) : myResult?.isMeTied ? (
              <p className="mb-2 text-sm font-bold tracking-[0.28em] text-[#e9d5ff] uppercase">
                Hòa ±{myResult.diff}
              </p>
            ) : null}

            <div
              className={`font-['Chonburi','Maitree',serif] leading-none font-normal lining-nums tabular-nums select-none transition-all duration-500 ${
                myResult?.isMeWinner
                  ? 'gacha-number-supernova text-white'
                  : myResult?.isMeTied
                    ? 'text-[#f5d0fe] [text-shadow:0_0_40px_rgba(192,132,252,0.95)]'
                    : myResult
                      ? 'text-[#fbefd2]/50'
                      : 'text-[#fffdf7] [text-shadow:0_0_36px_rgba(233,194,122,0.3)]'
              }`}
              style={{
                fontSize: 'clamp(132px, 36vw, 330px)',
              }}
            >
              {spotlightEntry.number}
            </div>

            {myResult && (
              <p className="mt-4 text-sm font-semibold text-[#fbefd2]/80 tabular-nums">
                GA {myResult.rolledNumber} · ±{myResult.diff}
                {myResult.isMeWinner && myResult.prizeName ? ` · ${myResult.prizeName}` : ''}
              </p>
            )}
          </div>

          <div />
        </div>
      )}
    </>
  );
}
