import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { onValue, ref, set } from 'firebase/database';
import { initialTournamentData } from '../data/mockData';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';

const LOCAL_STORAGE_KEY = 'prismatic_noel_tournament_v2';
const ADMIN_SESSION_KEY = 'prismatic_noel_admin_session';
const BROADCAST_CHANNEL_NAME = 'prismatic-noel-realtime';
const TOURNAMENT_DB_PATH = 'tournament';

function cloneDefaultData() {
  return JSON.parse(JSON.stringify(initialTournamentData));
}

export function getStorageModeLabel() {
  if (isFirebaseConfigured) return 'Firebase Cloud';
  return 'Local Demo';
}

/**
 * Chuẩn hóa dữ liệu đọc từ Firebase RTDB (vì Firebase bỏ qua mảng rỗng []).
 */
export function normalizeTournamentData(raw) {
  const fallback = cloneDefaultData();
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) {
    return fallback;
  }

  const rawStage = raw.wheelState?.stage;
  const stage =
    rawStage === 'mythic_wheel' || rawStage === 'finished'
      ? rawStage
      : 'blind_bag';

  return {
    phase: raw.phase === 'stage2' ? 'stage2' : 'warmup',
    teams: Array.isArray(raw.teams) && raw.teams.length > 0 ? raw.teams : fallback.teams,
    warmupMatches: Array.isArray(raw.warmupMatches) ? raw.warmupMatches : [],
    stage2Matches: Array.isArray(raw.stage2Matches) ? raw.stage2Matches : [],
    players:
      Array.isArray(raw.players) && raw.players.length > 0
        ? raw.players
        : fallback.players,
    wheelState: {
      stage,
      blindBagDeck: Array.isArray(raw.wheelState?.blindBagDeck)
        ? raw.wheelState.blindBagDeck
        : fallback.wheelState.blindBagDeck,
      blindBagHistory: Array.isArray(raw.wheelState?.blindBagHistory)
        ? raw.wheelState.blindBagHistory
        : [],
      mythicStep: Number.isFinite(Number(raw.wheelState?.mythicStep))
        ? Number(raw.wheelState.mythicStep)
        : 0,
      mythicHistory: Array.isArray(raw.wheelState?.mythicHistory)
        ? raw.wheelState.mythicHistory
        : [],
      currentTurn: raw.wheelState?.currentTurn ?? 1,
      smallPrizeDeck: Array.isArray(raw.wheelState?.smallPrizeDeck)
        ? raw.wheelState.smallPrizeDeck
        : fallback.wheelState.smallPrizeDeck,
      activeStatus: raw.wheelState?.activeStatus ?? 'idle',
      currentPrize: raw.wheelState?.currentPrize ?? null,
      lastWinnerIds: Array.isArray(raw.wheelState?.lastWinnerIds)
        ? raw.wheelState.lastWinnerIds
        : [],
      history: Array.isArray(raw.wheelState?.history) ? raw.wheelState.history : [],
    },
    updatedAt: raw.updatedAt ?? null,
  };
}

function readLocalTournamentData() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return cloneDefaultData();
    return normalizeTournamentData(JSON.parse(raw));
  } catch {
    return cloneDefaultData();
  }
}

function writeLocalTournamentData(data) {
  const normalized = normalizeTournamentData({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalized));

  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.postMessage({ type: 'TOURNAMENT_UPDATE', payload: normalized });
    channel.close();
  }
  return normalized;
}

/**
 * Lắng nghe dữ liệu giải đấu theo thời gian thực (Firebase RTDB hoặc Local BroadcastChannel).
 */
export function subscribeTournamentData(onChange) {
  if (isFirebaseConfigured && db) {
    const tournamentRef = ref(db, TOURNAMENT_DB_PATH);
    return onValue(tournamentRef, (snapshot) => {
      const data = snapshot.exists()
        ? normalizeTournamentData(snapshot.val())
        : cloneDefaultData();
      onChange(data);
    });
  }

  // Fallback Local Realtime: phát ngay dữ liệu hiện tại + đồng bộ tức thì giữa các tab
  onChange(readLocalTournamentData());

  const handleStorage = (event) => {
    if (event.key === LOCAL_STORAGE_KEY) {
      onChange(readLocalTournamentData());
    }
  };

  window.addEventListener('storage', handleStorage);

  let channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (event.data?.type === 'TOURNAMENT_UPDATE') {
        onChange(normalizeTournamentData(event.data.payload));
      }
    };
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (channel) channel.close();
  };
}

/**
 * Lưu trạng thái giải đấu lên Firebase RTDB (hoặc Local Store khi dev).
 */
export async function saveTournamentData(nextData) {
  const payload = normalizeTournamentData({
    ...nextData,
    updatedAt: new Date().toISOString(),
  });

  if (isFirebaseConfigured && db) {
    await set(ref(db, TOURNAMENT_DB_PATH), payload);
    return payload;
  }

  return writeLocalTournamentData(payload);
}

/**
 * Khôi phục toàn bộ dữ liệu giải đấu về mặc định ban đầu.
 */
export async function resetTournamentData() {
  return saveTournamentData(cloneDefaultData());
}

/**
 * Xuất bản sao lưu dự phòng (.json) về máy BTC.
 */
export function downloadBackupJson(data) {
  const normalized = normalizeTournamentData(data);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const blob = new Blob([JSON.stringify(normalized, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `thinh-yen-hop-bich-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Đọc và kiểm tra cấu trúc file backup .json trước khi khôi phục.
 */
export async function parseBackupJsonFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.teams)) {
    throw new Error('File backup không đúng định dạng giải đấu Thịnh Yến Hợp Bích.');
  }
  return normalizeTournamentData(parsed);
}

/**
 * Đăng nhập trang quản trị /admin (Firebase Auth hoặc PIN Local Demo).
 */
export async function signInAdmin(pinOrPassword) {
  const trimmed = String(pinOrPassword ?? '').trim();
  if (!trimmed) {
    throw new Error('Vui lòng nhập mã PIN hoặc mật khẩu BTC.');
  }

  if (isFirebaseConfigured && auth) {
    const adminEmail =
      import.meta.env.VITE_ADMIN_EMAIL || 'admin@prismatic-noel.local';
    await signInWithEmailAndPassword(auth, adminEmail, trimmed);
    return true;
  }

  const expectedPin = String(import.meta.env.VITE_ADMIN_PIN || '2026');
  if (trimmed !== expectedPin) {
    throw new Error('Mã PIN không chính xác.');
  }
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  return true;
}

export async function signOutAdmin() {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }
  window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
}

export function subscribeAdminSession(onChange) {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (user) => {
      onChange(Boolean(user));
    });
  }

  onChange(window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1');
  return () => {};
}
