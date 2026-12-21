import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { GACHA_IMAGE_OPTIONS } from '../../data/mockData';
import {
  getSortedPlayers,
  syncPlayersFromStandings,
} from '../../utils/gachaGiveaway';
import { PrizeThumbnail } from './PrizeVisual';

export default function GachaConfigModal({
  open,
  onClose,
  tournament,
  gachaState,
  onSaveConfig,
  onOpenResetConfirm,
}) {
  const [activeTab, setActiveTab] = useState('players');
  const [draftPlayers, setDraftPlayers] = useState([]);
  const [draftPrizes, setDraftPrizes] = useState([]);
  const [draftRates, setDraftRates] = useState({ legendary: 12, epic: 28, common: 60 });
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (!open || !gachaState) return;
    setDraftPlayers(getSortedPlayers(gachaState.players).map((p) => ({ ...p })));
    setDraftPrizes((gachaState.prizes || []).map((p) => ({ ...p })));
    setDraftRates({
      legendary: Number(gachaState.rarityRates?.legendary) || 0,
      epic: Number(gachaState.rarityRates?.epic) || 0,
      common: Number(gachaState.rarityRates?.common) || 0,
    });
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
    );
    setDraftPlayers(synced);
    setSaveMessage('Đã đồng bộ thứ tự Top 1 → Top 8 theo Bảng điểm!');
  };

  const handleAddPrize = () => {
    setDraftPrizes((prev) => [
      ...prev,
      {
        id: `gift_${Date.now().toString(36)}`,
        name: 'Phần quà mới',
        rarity: 'common',
        total: 1,
        remaining: 1,
        image: '/landing/img/other-gifts.png',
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

  const handleSave = async () => {
    const cleanedPlayers = draftPlayers.map((p, idx) => ({
      ...p,
      rank: idx + 1,
      name: String(p.name || `Người chơi ${idx + 1}`).trim(),
    }));
    const cleanedPrizes = draftPrizes
      .filter((item) => String(item.name || '').trim().length > 0)
      .map((item) => {
        const total = Math.max(0, Number(item.total) || 0);
        const remaining = Math.max(0, Math.min(total, Number(item.remaining) || 0));
        return {
          ...item,
          name: String(item.name).trim(),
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
        legendary: Math.max(0, Number(draftRates.legendary) || 0),
        epic: Math.max(0, Number(draftRates.epic) || 0),
        common: Math.max(0, Number(draftRates.common) || 0),
      },
    });
    setSaveMessage('Đã lưu cấu hình thành công!');
  };

  const rateTotal =
    (Number(draftRates.legendary) || 0) +
    (Number(draftRates.epic) || 0) +
    (Number(draftRates.common) || 0);

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] border border-[#e9c27a]/45 bg-gradient-to-b from-[#103631] to-[#071b18] shadow-[0_28px_80px_rgba(0,0,0,0.7)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e9c27a]/20 px-6 py-4">
          <div>
            <p className="text-[10.5px] font-bold tracking-[0.22em] text-[#e9c27a] uppercase">
              Quản trị nhanh phút chót · Ban Tổ Chức
            </p>
            <h2 className="mt-0.5 font-['Playfair_Display',serif] text-xl font-bold tracking-wide text-[#fffdf7]">
              Cấu hình Người chơi · Kho quà · Tỉ lệ rơi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#e9c27a]/30 bg-black/30 text-[#fbefd2] transition hover:border-[#ffe29b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e9c27a]/15 bg-black/20 px-6 py-2.5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'players', label: '8 Người chơi' },
              { id: 'prizes', label: `Kho quà (${draftPrizes.length})` },
              { id: 'rates', label: 'Tỉ lệ rơi' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-bold tracking-wide transition ${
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
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d9452b]/55 bg-[#7e1810]/35 px-3.5 py-1.5 text-xs font-bold text-[#ffe9b0] transition hover:bg-[#7e1810]/65"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đặt lại phiên quay</span>
          </button>
        </div>

        {/* Nội dung */}
        <div className="tyhb-hide-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {activeTab === 'players' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-white/70">
                  Thứ tự Top 1 → Top 8 dùng cho lượt quay Giai đoạn 1.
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
                {draftPlayers.map((player, idx) => (
                  <div
                    key={player.id}
                    className="flex items-center gap-2.5 rounded-xl border border-[#e9c27a]/20 bg-black/25 p-2.5"
                  >
                    <span className="grid h-8 w-14 shrink-0 place-items-center rounded-lg bg-[#e9c27a]/18 text-xs font-extrabold text-[#ffe29b]">
                      Top {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={player.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftPlayers((prev) =>
                          prev.map((p) => (p.id === player.id ? { ...p, name: val } : p))
                        );
                      }}
                      className="min-w-0 flex-1 rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-3 py-1.5 text-sm font-semibold text-[#fffdf7] outline-none focus:border-[#ffe29b]"
                    />
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePlayer(idx, -1)}
                        className="cursor-pointer rounded-lg border border-white/15 bg-black/30 p-1.5 text-white/80 hover:border-[#ffe29b] disabled:opacity-30"
                        aria-label="Đưa lên"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftPlayers.length - 1}
                        onClick={() => movePlayer(idx, 1)}
                        className="cursor-pointer rounded-lg border border-white/15 bg-black/30 p-1.5 text-white/80 hover:border-[#ffe29b] disabled:opacity-30"
                        aria-label="Đưa xuống"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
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
                    className="flex flex-col gap-2.5 rounded-xl border border-[#e9c27a]/20 bg-black/25 p-3 sm:flex-row sm:items-center"
                  >
                    <PrizeThumbnail
                      image={item.image}
                      name={item.name}
                      rarity={item.rarity}
                      size="sm"
                    />
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updatePrize(item.id, { name: e.target.value })}
                        className="rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-2.5 py-1.5 text-xs font-semibold text-[#fffdf7] outline-none focus:border-[#ffe29b]"
                      />
                      <div className="flex gap-2">
                        <select
                          value={item.rarity}
                          onChange={(e) => updatePrize(item.id, { rarity: e.target.value })}
                          className="flex-1 rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-2 py-1.5 text-xs font-semibold text-[#fffdf7] outline-none"
                        >
                          <option value="legendary">Quà Lớn (Vàng)</option>
                          <option value="epic">Quà Vừa (Tím)</option>
                          <option value="common">Quà Nhỏ (Xanh)</option>
                        </select>
                        <select
                          value={item.image}
                          onChange={(e) => updatePrize(item.id, { image: e.target.value })}
                          className="flex-1 rounded-lg border border-[#e9c27a]/25 bg-[#051412] px-2 py-1.5 text-xs text-[#fffdf7] outline-none"
                        >
                          {GACHA_IMAGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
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
                ))}
              </div>
            </div>
          )}

          {activeTab === 'rates' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-white/70">
                Nhập trọng số tỉ lệ rơi cho từng bậc độ hiếm ở Giai đoạn 1. Nếu một bậc hết sạch quà, hệ thống tự động chia lại % cho các bậc còn quà (không bao giờ mất trắng).
              </p>

              {[
                { key: 'legendary', label: 'Quà Lớn · Vàng Kim', color: 'text-[#ffe69a]' },
                { key: 'epic', label: 'Quà Vừa · Tím Huyền', color: 'text-[#e9d5ff]' },
                { key: 'common', label: 'Quà Nhỏ · Xanh Ngọc', color: 'text-[#bae6fd]' },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#e9c27a]/20 bg-black/25 px-4 py-3"
                >
                  <span className={`text-sm font-bold ${row.color}`}>{row.label}</span>
                  <div className="flex items-center gap-2">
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
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e9c27a]/20 bg-black/25 px-6 py-3.5">
          <span className="text-xs font-semibold text-emerald-300">{saveMessage}</span>
          <div className="flex items-center gap-2">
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
