import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Gift,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GACHA_IMAGE_OPTIONS } from '../../data/mockData';
import { compressAvatarFile } from '../../utils/avatarUpload';
import {
  getPlayerTotalRolls,
  getPlayerUsedRolls,
  getSortedPlayers,
  MAX_STAGE1_EXTRA_PLAYERS,
  normalizeRarity,
  normalizeStage1ExtraPlayers,
  syncPlayersFromStandings,
} from '../../utils/gachaGiveaway';
import { PrizeThumbnail } from './PrizeVisual';
import { getPlayerMascot } from './Stage1GachaBanner';

export default function GachaConfigModal({
  open,
  onClose,
  tournament,
  gachaState,
  onSaveConfig,
  onOpenResetConfirm,
  onToggleGiveawayUnlocked,
}) {
  const [activeTab, setActiveTab] = useState('players');
  const [draftPlayers, setDraftPlayers] = useState([]);
  const [draftPrizes, setDraftPrizes] = useState([]);
  const [draftRates, setDraftRates] = useState({ tier4: 5, tier3: 15, tier2: 28, tier1: 52 });
  const [draftExtraPlayers, setDraftExtraPlayers] = useState([]);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (!open || !gachaState) return;
    setDraftPlayers(
      getSortedPlayers(gachaState.players).map((p) => ({
        ...p,
        totalRolls: getPlayerTotalRolls(p),
      }))
    );
    setDraftPrizes(
      (gachaState.prizes || []).map((p) => ({ ...p, rarity: normalizeRarity(p.rarity) }))
    );
    setDraftRates({
      tier4: Number(gachaState.rarityRates?.tier4) || 0,
      tier3: Number(gachaState.rarityRates?.tier3) || 0,
      tier2: Number(gachaState.rarityRates?.tier2) || 0,
      tier1: Number(gachaState.rarityRates?.tier1) || 0,
    });
    setDraftExtraPlayers(normalizeStage1ExtraPlayers(gachaState.stage1?.extraPlayers));
    setSaveMessage('');
  }, [open, gachaState]);

  if (!open) return null;

  const movePlayer = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draftPlayers.length) return;
    const copy = [...draftPlayers];
    const temp = copy[index];
    copy[index] = copy[nextIndex];
    copy[nextIndex] = temp;
    setDraftPlayers(copy.map((p, idx) => ({ ...p, rank: idx + 1 })));
  };

  const handleSyncFromLeaderboard = () => {
    const synced = syncPlayersFromStandings(
      tournament?.teams,
      tournament?.warmupMatches,
      tournament?.stage2Matches,
      tournament?.phase,
      draftPlayers
    ).map((p) => {
      const prev = draftPlayers.find((d) => String(d.id) === String(p.id));
      return { ...p, totalRolls: getPlayerTotalRolls(prev) };
    });
    setDraftPlayers(synced);
    setSaveMessage('Đã đồng bộ thứ tự Top 1 → Top 8 theo Bảng điểm!');
  };

  const handleAddPrize = () => {
    setDraftPrizes((prev) => [
      ...prev,
      {
        id: `gift_${Date.now().toString(36)}`,
        name: 'Phần quà mới',
        rarity: 'tier1',
        total: 1,
        remaining: 1,
        image: '/landing/img/prizes/other-gifts.png',
      },
    ]);
  };

  const updatePrize = (id, patch) => {
    setDraftPrizes((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        merged.total = Math.max(0, Number(merged.total) || 0);
        merged.remaining = Math.max(0, Math.min(merged.total, Number(merged.remaining) || 0));
        return merged;
      })
    );
  };

  const adjustPrizeRemaining = (id, delta) => {
    setDraftPrizes((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextRem = Math.max(0, (Number(item.remaining) || 0) + delta);
        const nextTotal = Math.max(Number(item.total) || 0, nextRem);
        return { ...item, remaining: nextRem, total: nextTotal };
      })
    );
  };

  const removePrize = (id) => {
    setDraftPrizes((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUploadPlayerAvatar = async (playerId, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setDraftPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, avatar: dataUrl } : p))
      );
      setSaveMessage('Đã tải ảnh người chơi. Bấm "Lưu thay đổi" để áp dụng.');
    } catch (err) {
      setSaveMessage(err?.message || 'Không thể xử lý ảnh người chơi.');
    }
  };

  const handleUploadGuestAvatar = async (guestId, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setDraftExtraPlayers((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, avatar: dataUrl } : g))
      );
      setSaveMessage('Đã tải ảnh khách mời. Bấm "Lưu thay đổi" để áp dụng.');
    } catch (err) {
      setSaveMessage(err?.message || 'Không thể xử lý ảnh khách mời.');
    }
  };

  const handleSave = async () => {
    const cleanedPlayers = draftPlayers.map((p, idx) => ({
      ...p,
      rank: idx + 1,
      name: String(p.name || `Người chơi ${idx + 1}`).trim(),
      avatar: p.avatar || null,
      totalRolls: getPlayerTotalRolls(p),
    }));
    const cleanedPrizes = draftPrizes
      .filter((item) => String(item.name || '').trim().length > 0)
      .map((item) => {
        const total = Math.max(0, Number(item.total) || 0);
        const remaining = Math.max(0, Math.min(total, Number(item.remaining) || 0));
        return {
          ...item,
          name: String(item.name).trim(),
          rarity: normalizeRarity(item.rarity),
          total,
          remaining,
        };
      });

    if (cleanedPrizes.length === 0) {
      setSaveMessage('Kho quà phải có ít nhất 1 món quà.');
      return;
    }

    await onSaveConfig({
      players: cleanedPlayers,
      prizes: cleanedPrizes,
      rarityRates: {
        tier4: Math.max(0, Number(draftRates.tier4) || 0),
        tier3: Math.max(0, Number(draftRates.tier3) || 0),
        tier2: Math.max(0, Number(draftRates.tier2) || 0),
        tier1: Math.max(0, Number(draftRates.tier1) || 0),
      },
      stage1ExtraPlayers: normalizeStage1ExtraPlayers(draftExtraPlayers),
    });
    setSaveMessage('Đã lưu cấu hình thành công!');
  };

  const rateTotal =
    (Number(draftRates.tier4) || 0) +
    (Number(draftRates.tier3) || 0) +
    (Number(draftRates.tier2) || 0) +
    (Number(draftRates.tier1) || 0);

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-2.5 backdrop-blur-md sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e9c27a]/45 bg-gradient-to-b from-[#103631] to-[#071b18] shadow-[0_28px_80px_rgba(0,0,0,0.7)] sm:max-h-[90vh] sm:rounded-[28px]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e9c27a]/20 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.2em] text-[#e9c27a] uppercase sm:text-[10.5px] sm:tracking-[0.22em]">
              Quản trị nhanh phút chót · Ban Tổ Chức
            </p>
            <h2 className="mt-0.5 font-['Maitree',serif] text-base font-bold tracking-wide text-[#fffdf7] sm:text-xl">
              Cấu hình Người chơi · Kho quà · Tỉ lệ rơi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e9c27a]/30 bg-black/30 text-[#fbefd2] transition hover:border-[#ffe29b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e9c27a]/15 bg-black/20 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {[
              { id: 'players', label: `Người chơi (${draftPlayers.length + draftExtraPlayers.length})` },
              { id: 'prizes', label: `Kho quà (${draftPrizes.length})` },
              { id: 'rates', label: 'Tỉ lệ rơi' },
              {
                id: 'giveaway',
                label: gachaState?.giveawayUnlocked ? 'Giveaway · Đang mở' : 'Giveaway · Đang khóa',
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-wide transition sm:px-4 sm:text-xs ${
                  activeTab === tab.id
                    ? 'border-[#ffe29b] bg-gradient-to-b from-[#f1ca78] to-[#b57a29] text-[#1c1208]'
                    : 'border-[#e9c27a]/25 bg-black/25 text-[#fbefd2]/80 hover:border-[#e9c27a]/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenResetConfirm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d9452b]/55 bg-[#7e1810]/35 px-3 py-1.5 text-[11px] font-bold text-[#ffe9b0] transition hover:bg-[#7e1810]/65 sm:px-3.5 sm:text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đặt lại phiên quay</span>
          </button>
        </div>

        {/* Nội dung */}
        <div className="tyhb-hide-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
          {activeTab === 'players' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-white/70">
                  Cấp số lượt quay cho từng tuyển thủ (tổng:{' '}
                  <span className="font-bold text-[#ffe29b] tabular-nums">
                    {draftPlayers.reduce((s, p) => s + getPlayerTotalRolls(p), 0) +
                      draftExtraPlayers.reduce((s, g) => s + getPlayerTotalRolls(g), 0)}
                  </span>{' '}
                  lượt).
                </p>
                <button
                  type="button"
                  onClick={handleSyncFromLeaderboard}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#6ee7b7]/50 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Đồng bộ thứ tự từ Bảng điểm</span>
                </button>
              </div>

              <div className="space-y-2">
                {draftPlayers.map((player, idx) => {
                  const usedRolls = getPlayerUsedRolls(
                    player.id,
                    gachaState?.stage1?.history || []
                  );
                  const totalRolls = getPlayerTotalRolls(player);
                  const mascot = getPlayerMascot(player, idx);
                  return (
                    <div
                      key={player.id}
                      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#e9c27a]/20 bg-black/25 p-2.5 sm:flex-nowrap"
                    >
                      <div className="flex w-full min-w-0 items-center gap-2 sm:flex-1">
                        <span className="grid h-8 w-11 shrink-0 place-items-center rounded-lg bg-[#e9c27a]/18 text-[11px] font-extrabold text-[#ffe29b] sm:w-14 sm:text-xs">
                          Top {idx + 1}
                        </span>
                        <div className="relative shrink-0">
                          <label
                            title="Tải ảnh người chơi"
                            className="relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#e9c27a]/55 bg-[#051412] transition hover:border-[#ffe29b] sm:h-9 sm:w-9"
                          >
                            {player.avatar ? (
                              <img
                                src={player.avatar}
                                alt={player.name}
                                className="h-full w-full object-cover"
                              />
                            ) : mascot ? (
                              <img
                                src={mascot.image}
                                alt={mascot.name}
                                className="h-full w-full scale-[1.42] object-cover object-center opacity-85"
                              />
                            ) : (
                              <Camera className="h-3.5 w-3.5 text-[#e9c27a]/75" />
                            )}
                            <span className="absolute right-0 bottom-0 flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-[#ffe29b] ring-1 ring-[#e9c27a]/45">
                              <Camera className="h-2.5 w-2.5" />
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleUploadPlayerAvatar(player.id, e)}
                            />
                          </label>
                          {player.avatar && (
                            <button
                              type="button"
                              aria-label={`Xóa ảnh ${player.name}`}
                              title="Xóa ảnh (quay về linh thú)"
                              onClick={() =>
                                setDraftPlayers((prev) =>
                                  prev.map((p) => (p.id === player.id ? { ...p, avatar: null } : p))
                                )
                              }
                              className="absolute -top-1 -right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#ffb2a4]/70 bg-[#5c1610] text-[#ffe9d6] hover:bg-[#7e1f17] sm:h-4 sm:w-4"
                            >
                              <X className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={player.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftPlayers((prev) =>
                              prev.map((p) => (p.id === player.id ? { ...p, name: val } : p))
                            );
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-2.5 py-2 text-sm font-semibold text-[#fffdf7] outline-none focus:border-[#ffe29b] sm:px-3 sm:py-1.5"
                        />
                      </div>
                      <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-end">
                        <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#e9c27a]/20 bg-[#051412]/80 px-2 py-1">
                          <span className="text-[10px] font-semibold text-white/50">Lượt</span>
                          <button
                            type="button"
                            disabled={totalRolls <= usedRolls}
                            onClick={() =>
                              setDraftPlayers((prev) =>
                                prev.map((p) =>
                                  p.id === player.id
                                    ? { ...p, totalRolls: Math.max(usedRolls, getPlayerTotalRolls(p) - 1) }
                                    : p
                                )
                              )
                            }
                            className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-black/40 text-xs font-bold text-white disabled:opacity-30 sm:h-6 sm:w-6"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-xs font-extrabold text-[#ffe29b] tabular-nums">
                            {totalRolls}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPlayers((prev) =>
                                prev.map((p) =>
                                  p.id === player.id
                                    ? { ...p, totalRolls: getPlayerTotalRolls(p) + 1 }
                                    : p
                                )
                              )
                            }
                            className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-black/40 text-xs font-bold text-white sm:h-6 sm:w-6"
                          >
                            +
                          </button>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePlayer(idx, -1)}
                            className="cursor-pointer rounded-lg border border-white/15 bg-black/30 p-2 text-white/80 hover:border-[#ffe29b] disabled:opacity-30 sm:p-1.5"
                            aria-label="Đưa lên"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftPlayers.length - 1}
                            onClick={() => movePlayer(idx, 1)}
                            className="cursor-pointer rounded-lg border border-white/15 bg-black/30 p-2 text-white/80 hover:border-[#ffe29b] disabled:opacity-30 sm:p-1.5"
                            aria-label="Đưa xuống"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Người được thêm vào Rút thăm (tối đa 4 người, rút sau 8 tuyển thủ bảng điểm) */}
              <div className="mt-4 rounded-2xl border border-[#7ef0d6]/30 bg-[#041f21]/65 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-['Maitree',serif] text-sm font-bold text-[#e6fffa] sm:text-base">
                      Người được thêm vào Rút thăm (tối đa {MAX_STAGE1_EXTRA_PLAYERS} người)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#b8e6dc]/75">
                      Chỉ tham gia Rút thăm (GĐ1) và mặc định rút sau 8 tuyển thủ trong bảng điểm. Giveaway (GĐ2) cố định 8 tuyển thủ.
                    </p>
                  </div>
                  {draftExtraPlayers.length < MAX_STAGE1_EXTRA_PLAYERS && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftExtraPlayers((prev) => {
                          if (prev.length >= MAX_STAGE1_EXTRA_PLAYERS) return prev;
                          const usedIds = new Set(prev.map((g) => String(g.id)));
                          const slotIds = ['s1_guest_1', 's1_guest_2', 's1_guest_3', 's1_guest_4'];
                          const nextId =
                            slotIds.find((id) => !usedIds.has(id)) || `s1_guest_${Date.now().toString(36)}`;
                          const nextSlotNum = slotIds.indexOf(nextId);
                          const nextIdx = nextSlotNum >= 0 ? nextSlotNum + 1 : prev.length + 1;
                          return [
                            ...prev,
                            {
                              id: nextId,
                              name: `Khách mời ${nextIdx}`,
                              isGuest: true,
                              teamName: 'Khách mời Rút thăm',
                              avatar: null,
                              totalRolls: 1,
                            },
                          ];
                        });
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7ef0d6]/55 bg-[#0f4a45]/60 px-3.5 py-1.5 text-xs font-bold text-[#d8fff5] transition hover:border-[#b9ffec] hover:bg-[#135c56]/75"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Thêm người rút thăm</span>
                    </button>
                  )}
                </div>

                {draftExtraPlayers.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-dashed border-[#7ef0d6]/25 bg-black/20 px-3.5 py-2.5 text-xs text-[#b8e6dc]/60">
                    Chưa có người được thêm. Hiện chỉ có 8 tuyển thủ bảng điểm tham gia Rút thăm.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {draftExtraPlayers.map((guest, idx) => {
                      const guestUsedRolls = getPlayerUsedRolls(
                        guest.id,
                        gachaState?.stage1?.history || []
                      );
                      const guestTotalRolls = getPlayerTotalRolls(guest);
                      return (
                        <div
                          key={guest.id}
                          className="flex flex-wrap items-center gap-2 rounded-xl border border-[#7ef0d6]/30 bg-black/28 p-2.5 sm:flex-nowrap"
                        >
                          <div className="flex w-full min-w-0 items-center gap-2 sm:flex-1">
                            <span
                              title={`Rút mặc định ở lượt #${draftPlayers.length + idx + 1}`}
                              className="inline-flex h-8 w-11 shrink-0 items-center justify-center rounded-lg border border-[#7ef0d6]/45 bg-[#0e423d]/70 text-[11px] font-bold text-[#9bfbe6] sm:w-14"
                            >
                              KM{idx + 1}
                            </span>
                            <div className="relative shrink-0">
                              <label
                                title={`Tải ảnh khách mời ${idx + 1}`}
                                className="relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#7ef0d6]/55 bg-[#031314] text-[#7ef0d6]/80 transition hover:border-[#b9ffec] hover:text-[#d8fff5] sm:h-9 sm:w-9"
                              >
                                {guest.avatar ? (
                                  <img
                                    src={guest.avatar}
                                    alt={guest.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                                )}
                                {guest.avatar && (
                                  <span className="absolute right-0 bottom-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/75 text-[#9bfbe6] ring-1 ring-[#7ef0d6]/45">
                                    <Camera className="h-2 w-2" />
                                  </span>
                                )}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleUploadGuestAvatar(guest.id, e)}
                                />
                              </label>
                              {guest.avatar && (
                                <button
                                  type="button"
                                  aria-label={`Xóa ảnh khách mời ${idx + 1}`}
                                  title="Xóa ảnh"
                                  onClick={() =>
                                    setDraftExtraPlayers((prev) =>
                                      prev.map((g) => (g.id === guest.id ? { ...g, avatar: null } : g))
                                    )
                                  }
                                  className="absolute -top-1 -right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#ffb2a4]/70 bg-[#5c1610] text-[#ffe9d6] hover:bg-[#7e1f17] sm:h-4 sm:w-4"
                                >
                                  <X className="h-2.5 w-2.5 sm:h-2 sm:w-2" />
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={guest.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftExtraPlayers((prev) =>
                                  prev.map((g) => (g.id === guest.id ? { ...g, name: val } : g))
                                );
                              }}
                              placeholder={`Khách mời ${idx + 1}`}
                              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#031314] px-2.5 py-2 text-sm font-medium text-[#fffdf7] outline-none focus:border-[#7ef0d6] sm:py-1.5 sm:text-xs"
                            />
                          </div>
                          <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-end">
                            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#7ef0d6]/25 bg-[#031314]/85 px-2 py-1">
                              <span className="text-[10px] font-semibold text-[#b8e6dc]/60">Lượt</span>
                              <button
                                type="button"
                                disabled={guestTotalRolls <= guestUsedRolls}
                                onClick={() =>
                                  setDraftExtraPlayers((prev) =>
                                    prev.map((g) =>
                                      g.id === guest.id
                                        ? {
                                            ...g,
                                            totalRolls: Math.max(
                                              guestUsedRolls,
                                              getPlayerTotalRolls(g) - 1
                                            ),
                                          }
                                        : g
                                    )
                                  )
                                }
                                className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-black/40 text-xs font-bold text-white disabled:opacity-30 sm:h-6 sm:w-6"
                              >
                                -
                              </button>
                              <span className="w-8 text-center text-xs font-extrabold text-[#9bfbe6] tabular-nums">
                                {guestTotalRolls}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftExtraPlayers((prev) =>
                                    prev.map((g) =>
                                      g.id === guest.id
                                        ? { ...g, totalRolls: getPlayerTotalRolls(g) + 1 }
                                        : g
                                    )
                                  )
                                }
                                className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-black/40 text-xs font-bold text-white sm:h-6 sm:w-6"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label={`Xóa khách mời ${idx + 1}`}
                              onClick={() =>
                                setDraftExtraPlayers((prev) => prev.filter((g) => g.id !== guest.id))
                              }
                              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 text-[#ffb2a4]/75 transition hover:border-[#ff6b57]/70 hover:bg-[#4a120d]/60 hover:text-white sm:h-7 sm:w-7"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'prizes' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-white/70">
                  Thêm, xóa hoặc tăng/giảm nhanh số lượng quà còn lại.
                </p>
                <button
                  type="button"
                  onClick={handleAddPrize}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#ffe29b]/60 bg-[#e9c27a]/20 px-3.5 py-1.5 text-xs font-bold text-[#ffe9b0] hover:bg-[#e9c27a]/30"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm món quà</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {draftPrizes.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2.5 rounded-xl border border-[#e9c27a]/20 bg-black/25 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                      <PrizeThumbnail
                        image={item.image}
                        name={item.name}
                        rarity={item.rarity}
                        size="sm"
                        className="shrink-0"
                      />
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updatePrize(item.id, { name: e.target.value })}
                        className="min-w-0 flex-1 rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-3 py-2 text-xs font-semibold text-[#fffdf7] outline-none focus:border-[#ffe29b] sm:text-sm"
                      />
                      <div className="flex w-full shrink-0 items-center justify-between gap-1.5 border-t border-white/8 pt-2 sm:w-auto sm:justify-end sm:border-t-0 sm:pt-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-white/55">Còn:</span>
                          <button
                            type="button"
                            onClick={() => adjustPrizeRemaining(item.id, -1)}
                            className="h-7 w-7 cursor-pointer rounded-lg border border-white/15 bg-black/40 text-sm font-bold text-white"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-sm font-extrabold text-[#ffe29b] tabular-nums">
                            {item.remaining}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustPrizeRemaining(item.id, 1)}
                            className="h-7 w-7 cursor-pointer rounded-lg border border-white/15 bg-black/40 text-sm font-bold text-white"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePrize(item.id)}
                          className="ml-1 cursor-pointer rounded-lg border border-[#d9452b]/45 bg-[#7e1810]/30 p-1.5 text-[#ff9f8e] hover:bg-[#7e1810]/65"
                          aria-label="Xóa món quà"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        value={normalizeRarity(item.rarity)}
                        onChange={(e) => updatePrize(item.id, { rarity: e.target.value })}
                        className="w-full min-w-0 truncate rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-2.5 py-1.5 text-xs font-semibold text-[#fffdf7] outline-none focus:border-[#ffe29b]"
                      >
                        <option value="tier4">Tier 4 · Cực Hiếm (Vàng)</option>
                        <option value="tier3">Tier 3 · Hiếm (Tím)</option>
                        <option value="tier2">Tier 2 · Khá (Xanh dương)</option>
                        <option value="tier1">Tier 1 · Thường (Xanh lá)</option>
                      </select>
                      <select
                        value={item.image}
                        onChange={(e) => updatePrize(item.id, { image: e.target.value })}
                        className="w-full min-w-0 truncate rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-2.5 py-1.5 text-xs text-[#fffdf7] outline-none focus:border-[#ffe29b]"
                      >
                        {GACHA_IMAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'rates' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-white/70">
                Nhập trọng số tỉ lệ gốc cho từng bậc độ hiếm. Nếu một bậc hết sạch quà, hệ thống tự động chia lại % cho các bậc còn quà (không bao giờ mất trắng).
              </p>

              {[
                { key: 'tier4', label: 'Tier 4 · Cực Hiếm (Pack Pokémon)', color: 'text-[#ffe69a]' },
                { key: 'tier3', label: 'Tier 3 · Hiếm (Kê tay / 2 Áo)', color: 'text-[#e9d5ff]' },
                { key: 'tier2', label: 'Tier 2 · Khá (Dây đeo / Gấu bông / Ví)', color: 'text-[#bae6fd]' },
                { key: 'tier1', label: 'Tier 1 · Thường (Card / Thẻ / Code)', color: 'text-[#a7f3d0]' },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex flex-col gap-2.5 rounded-xl border border-[#e9c27a]/20 bg-black/25 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4"
                >
                  <span className={`text-sm font-bold ${row.color}`}>{row.label}</span>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={draftRates[row.key]}
                      onChange={(e) =>
                        setDraftRates((prev) => ({
                          ...prev,
                          [row.key]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-24 rounded-lg border border-[#e9c27a]/35 bg-[#051412] px-3 py-1.5 text-center text-base font-bold text-[#fffdf7] tabular-nums outline-none focus:border-[#ffe29b]"
                    />
                    <span className="text-xs font-semibold text-white/60">
                      ({rateTotal > 0 ? ((Number(draftRates[row.key]) / rateTotal) * 100).toFixed(1) : '0.0'}%)
                    </span>
                  </div>
                </div>
              ))}

              <p className="text-right text-xs font-semibold text-[#e9c27a]">
                Tổng trọng số: {rateTotal}
              </p>
            </div>
          )}

          {activeTab === 'giveaway' && (() => {
            const unlocked = Boolean(gachaState?.giveawayUnlocked);
            return (
              <div className="space-y-4">
                <div
                  className={`rounded-2xl border p-4 transition sm:p-5 ${
                    unlocked
                      ? 'border-[#ffe29b]/55 bg-gradient-to-br from-[#7e1810]/35 via-[#183831]/70 to-[#08211e]/85 shadow-[0_0_28px_rgba(233,194,122,0.18)]'
                      : 'border-[#e9c27a]/22 bg-black/28'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border ${
                            unlocked
                              ? 'border-[#ffe29b]/70 bg-[#b52b20]/45 text-[#ffe9a8]'
                              : 'border-white/20 bg-white/5 text-white/55'
                          }`}
                        >
                          {unlocked ? <Gift className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                        </span>
                        <h3 className="font-['Maitree',serif] text-lg font-bold text-[#fff5d8]">
                          {unlocked ? 'Giveaway đang mở khóa' : 'Giveaway đang khóa kín'}
                        </h3>
                      </div>

                      <p className="text-xs leading-relaxed text-white/75">
                        {unlocked
                          ? 'Đã mở khóa — nút Giveaway đang hiện nổi bật trên đầu trang để mọi người thấy và BTC vào sân khấu.'
                          : 'Đang ẩn hoàn toàn trên web — không hiện nút, không hiện sân khấu nhập số và không hiện lịch sử Giveaway.'}
                      </p>

                      <p className="text-[11px] leading-relaxed text-[#e9c27a]/75">
                        Lưu ý: Toàn bộ logic và dữ liệu Giveaway phía backend/Firebase (số dự đoán, lịch sử, quà còn lại) vẫn được giữ nguyên bất kể trạng thái khóa hay mở.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleGiveawayUnlocked?.()}
                      className={`inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-xs font-extrabold tracking-[0.14em] uppercase transition sm:w-auto ${
                        unlocked
                          ? 'border-[#ff7a66]/65 bg-[#6b1610]/85 text-[#ffe9d6] hover:border-[#ffa090] hover:bg-[#821c14]'
                          : 'border-[#ffe69a] bg-gradient-to-b from-[#d9452b] via-[#a8271c] to-[#74140d] text-[#fff4d1] shadow-[0_0_24px_rgba(233,194,122,0.42)] hover:brightness-110'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>Khóa &amp; Ẩn Giveaway</span>
                        </>
                      ) : (
                        <>
                          <LockOpen className="h-3.5 w-3.5" />
                          <Sparkles className="h-3.5 w-3.5 text-[#ffe69a]" />
                          <span>Mở khóa Giveaway</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="rounded-xl border border-[#e9c27a]/18 bg-black/22 px-3.5 py-2.5 text-xs text-[#fbefd2]/75">
                  Giveaway (GA) cố định <span className="font-bold text-[#ffe29b]">8 tuyển thủ</span> trong bảng điểm. Nếu cần thêm người tham gia (tối đa {MAX_STAGE1_EXTRA_PLAYERS} khách mời), hãy thêm ở tab <span className="font-bold text-[#9bfbe6]">Người chơi</span> (chỉ áp dụng cho Rút thăm GĐ1).
                </p>
              </div>
            );
          })()}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e9c27a]/20 bg-black/25 px-4 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
          <span className="text-xs font-semibold text-emerald-300">{saveMessage}</span>
          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white/80 hover:text-white"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#ffe29b] bg-gradient-to-b from-[#f1ca78] to-[#b57a29] px-5 py-2 text-xs font-extrabold tracking-wider text-[#1c1208] uppercase shadow-[0_0_20px_rgba(233,194,122,0.35)] hover:brightness-110"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Lưu thay đổi</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
