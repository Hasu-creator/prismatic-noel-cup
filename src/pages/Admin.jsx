import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Download,
  Flame,
  Lock,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  downloadBackupJson,
  parseBackupJsonFile,
  resetTournamentData,
  saveTournamentData,
  signInAdmin,
  signOutAdmin,
  subscribeAdminSession,
  subscribeTournamentData,
} from '../services/tournamentService';
import { calculateStandings, validateMatchPlacements } from '../utils/scoring';

const EMPTY_PLACEMENTS = ['', '', '', ''];

export default function Admin() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tournament, setTournament] = useState(null);
  const [placements, setPlacements] = useState(EMPTY_PLACEMENTS);
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const unsubAuth = subscribeAdminSession((loggedIn) => {
      setIsAuthenticated(loggedIn);
    });
    const unsubData = subscribeTournamentData((data) => {
      setTournament(data);
    });

    return () => {
      unsubAuth();
      unsubData();
    };
  }, []);

  const standings = useMemo(() => {
    if (!tournament) return [];
    return calculateStandings(
      tournament.teams,
      tournament.warmupMatches,
      tournament.stage2Matches,
      tournament.phase
    );
  }, [tournament]);

  const activeMatches = useMemo(() => {
    if (!tournament) return [];
    return tournament.phase === 'stage2'
      ? tournament.stage2Matches
      : tournament.warmupMatches;
  }, [tournament]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInAdmin(pinInput);
      setPinInput('');
    } catch (error) {
      setAuthError(error?.message || 'Đăng nhập thất bại.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOutAdmin();
    setIsAuthenticated(false);
  };

  const handlePlacementChange = (slotIndex, value) => {
    setFormError('');
    setStatusMessage('');
    setPlacements((prev) => {
      const next = [...prev];
      next[slotIndex] = value;
      return next;
    });
  };

  const handlePhaseChange = async (nextPhase) => {
    if (!tournament || tournament.phase === nextPhase) return;
    setIsSaving(true);
    setFormError('');
    setStatusMessage('');
    try {
      await saveTournamentData({
        ...tournament,
        phase: nextPhase,
      });
      setStatusMessage(
        nextPhase === 'stage2'
          ? 'Đã chuyển sang Chặng 2 (Checkmate >= 18 điểm).'
          : 'Đã chuyển về giai đoạn Warm up.'
      );
    } catch (error) {
      setFormError(error?.message || 'Không thể chuyển giai đoạn.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitMatch = async (event) => {
    event.preventDefault();
    if (!tournament) return;

    const validIds = tournament.teams.map((t) => t.id);
    const validation = validateMatchPlacements(placements, validIds);
    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }

    const numericPlacements = placements.map(Number);
    const isStage2 = tournament.phase === 'stage2';
    const currentList = isStage2
      ? tournament.stage2Matches
      : tournament.warmupMatches;

    const newMatch = {
      id: `${tournament.phase}-${Date.now()}`,
      matchNumber: currentList.length + 1,
      placements: numericPlacements,
      createdAt: new Date().toISOString(),
    };

    const nextData = {
      ...tournament,
      warmupMatches: isStage2
        ? tournament.warmupMatches
        : [...tournament.warmupMatches, newMatch],
      stage2Matches: isStage2
        ? [...tournament.stage2Matches, newMatch]
        : tournament.stage2Matches,
    };

    setIsSaving(true);
    setFormError('');
    setStatusMessage('');
    try {
      await saveTournamentData(nextData);
      setPlacements(EMPTY_PLACEMENTS);
      setStatusMessage(
        `Đã lưu Ván ${newMatch.matchNumber} (${isStage2 ? 'Chặng 2' : 'Warm up'}) và đồng bộ realtime.`
      );
    } catch (error) {
      setFormError(error?.message || 'Lỗi khi lưu ván đấu.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUndoLastMatch = async () => {
    if (!tournament || activeMatches.length === 0) return;
    const isStage2 = tournament.phase === 'stage2';
    const label = isStage2 ? 'Chặng 2' : 'Warm up';
    if (
      !window.confirm(
        `Xác nhận xóa Ván ${activeMatches.length} của ${label}? Điểm sẽ tự tính lại ngay lập tức.`
      )
    ) {
      return;
    }

    setIsSaving(true);
    setFormError('');
    setStatusMessage('');
    try {
      await saveTournamentData({
        ...tournament,
        warmupMatches: isStage2
          ? tournament.warmupMatches
          : tournament.warmupMatches.slice(0, -1),
        stage2Matches: isStage2
          ? tournament.stage2Matches.slice(0, -1)
          : tournament.stage2Matches,
      });
      setStatusMessage(`Đã xóa ván gần nhất của ${label}.`);
    } catch (error) {
      setFormError(error?.message || 'Không thể xóa ván gần nhất.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAll = async () => {
    if (
      !window.confirm(
        'CẢNH BÁO: Thao tác này sẽ xóa toàn bộ điểm các ván và lịch sử vòng quay về mặc định. Bạn chắc chắn muốn Reset?'
      )
    ) {
      return;
    }
    setIsSaving(true);
    try {
      await resetTournamentData();
      setPlacements(EMPTY_PLACEMENTS);
      setStatusMessage('Đã khôi phục toàn bộ dữ liệu giải đấu về mặc định.');
    } catch (error) {
      setFormError(error?.message || 'Không thể reset dữ liệu.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportBackup = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const restored = await parseBackupJsonFile(file);
      await saveTournamentData(restored);
      setStatusMessage(`Đã khôi phục dữ liệu từ file ${file.name}.`);
      setFormError('');
    } catch (error) {
      setFormError(error?.message || 'Không thể đọc file backup JSON.');
    }
  };

  if (!isAuthenticated) {
    return (
      <section className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border border-purple-500/30 bg-slate-900/80 p-8 shadow-[0_0_40px_rgba(168,85,247,0.2)]">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/40 bg-gradient-to-br from-purple-600/30 to-cyan-500/30 text-cyan-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Cổng Nhập Liệu BTC</h1>
              <p className="text-xs text-slate-400">
                {isFirebaseConfigured
                  ? 'Chế độ: Firebase Cloud Realtime'
                  : 'Chế độ: Local Realtime Demo (PIN mặc định: 2026)'}
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-pin"
                className="mb-1.5 block text-sm font-medium text-slate-300"
              >
                {isFirebaseConfigured ? 'Mật khẩu tài khoản Admin' : 'Mã PIN Ban Tổ Chức'}
              </label>
              <input
                id="admin-pin"
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Nhập mã PIN..."
                className="w-full rounded-xl border border-purple-500/30 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400"
              />
            </div>

            {authError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-purple-600 via-violet-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(168,85,247,0.35)] transition hover:brightness-110 disabled:opacity-50"
            >
              {authLoading ? 'Đang xác thực...' : 'Mở khóa trang Admin'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Backup Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-purple-500/30 bg-slate-900/75 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <h1 className="text-xl font-bold text-white">
              Bảng Điều Khiển BTC — THỊNH YẾN HỢP BÍCH
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Trạng thái đồng bộ:{' '}
            <span className="font-medium text-cyan-300">
              {isFirebaseConfigured
                ? 'Firebase Cloud Realtime'
                : 'Local Realtime (BroadcastChannel + localStorage)'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => tournament && downloadBackupJson(tournament)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            Tải Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-purple-400/40 bg-purple-500/10 px-3 py-2 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/20"
          >
            <Upload className="h-3.5 w-3.5" />
            Khôi phục (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleResetAll}
            disabled={isSaving}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset giải
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Khóa lại
          </button>
        </div>
      </div>

      {/* Form nhập kết quả 4 thứ hạng */}
      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmitMatch}
          className="space-y-4 rounded-2xl border border-purple-500/30 bg-slate-900/75 p-6 lg:col-span-2"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">Nhập kết quả ván đấu</h2>
            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-medium text-cyan-300">
              Ván #{activeMatches.length + 1}
            </span>
          </div>

          {/* Chuyển chặng */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => handlePhaseChange('warmup')}
              className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tournament?.phase === 'warmup'
                  ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Warm up (5-4-3-2)
            </button>
            <button
              type="button"
              onClick={() => handlePhaseChange('stage2')}
              className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tournament?.phase === 'stage2'
                  ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Chặng 2 (7-5-3-2)
            </button>
          </div>

          {[0, 1, 2, 3].map((slot) => {
            const pts = tournament?.phase === 'stage2' ? [7, 5, 3, 2][slot] : [5, 4, 3, 2][slot];
            return (
              <div key={slot}>
                <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-300">
                  <span>Top {slot + 1}</span>
                  <span className="text-cyan-300">+{pts} điểm</span>
                </label>
                <select
                  value={placements[slot]}
                  onChange={(e) => handlePlacementChange(slot, e.target.value)}
                  className="w-full rounded-xl border border-purple-500/30 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400"
                >
                  <option value="">-- Chọn đội Top {slot + 1} --</option>
                  {tournament?.teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.teamName} ({team.player1} &amp; {team.player2})
                    </option>
                  ))}
                </select>
              </div>
            );
          })}

          {formError && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {formError}
            </p>
          )}

          {statusMessage && (
            <p className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 cursor-pointer rounded-xl bg-gradient-to-r from-purple-600 via-violet-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(168,85,247,0.35)] transition hover:brightness-110 disabled:opacity-50"
            >
              {isSaving ? 'Đang lưu...' : 'Lưu ván đấu'}
            </button>

            <button
              type="button"
              onClick={handleUndoLastMatch}
              disabled={isSaving || activeMatches.length === 0}
              title="Xóa ván vừa lưu gần nhất"
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-rose-400/50 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              Hoàn tác
            </button>
          </div>
        </form>

        {/* Bảng đối chiếu nhanh kết quả Realtime */}
        <div className="rounded-2xl border border-purple-500/30 bg-slate-900/75 p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              Bảng đối chiếu điểm &amp; Checkmate (Realtime)
            </h2>
            <span className="text-xs text-slate-400">
              Warm up: {tournament?.warmupMatches.length ?? 0} ván • Chặng 2:{' '}
              {tournament?.stage2Matches.length ?? 0} ván
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Đội</th>
                  <th className="py-2 pr-3 text-right">Warm up</th>
                  <th className="py-2 pr-3 text-right">Điểm khởi đầu</th>
                  <th className="py-2 pr-3 text-right">Tổng Chặng 2</th>
                  <th className="py-2 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {standings.map((row) => (
                  <tr key={row.teamId} className="text-slate-200">
                    <td className="py-2.5 pr-3 font-semibold text-cyan-300">
                      {row.rank}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white">{row.teamName}</div>
                      <div className="text-xs text-slate-400">
                        {row.player1} &amp; {row.player2}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {row.warmupPoints}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-purple-300 tabular-nums">
                      +{row.seedBonus}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold text-white tabular-nums">
                      {row.totalStage2Score}
                    </td>
                    <td className="py-2.5 text-right">
                      {row.isChampion ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                          <Crown className="h-3.5 w-3.5" />
                          VÔ ĐỊCH
                        </span>
                      ) : row.isCheckmate ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/15 px-2.5 py-0.5 text-xs font-bold text-rose-300">
                          <Flame className="h-3.5 w-3.5" />
                          CHECKMATE
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Đang thi đấu</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
