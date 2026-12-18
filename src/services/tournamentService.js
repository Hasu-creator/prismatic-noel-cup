import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { get, onValue, ref, set } from 'firebase/database';
import { initialTournamentData } from '../data/mockData';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';

const LOCAL_STORAGE_KEY = 'prismatic_noel_tournament_v2';
const ADMIN_SESSION_KEY = 'prismatic_noel_admin_session';
const BROADCAST_CHANNEL_NAME = 'prismatic-noel-realtime';
const TOURNAMENT_DB_PATH = 'tournament';
const SYNC_CLIENT_ID = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const localListeners = new Set();

export function getSyncClientId() {
  return SYNC_CLIENT_ID;
}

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

  const rawEvent = raw.lastScoreEvent;
  const lastScoreEvent =
    rawEvent && typeof rawEvent === 'object' && rawEvent.id
      ? {
          id: String(rawEvent.id),
          type: String(rawEvent.type || 'match_add'),
          stage: rawEvent.stage === 'stage2' ? 'stage2' : 'warmup',
          matchNumber: Number.isFinite(Number(rawEvent.matchNumber))
            ? Number(rawEvent.matchNumber)
            : null,
          label: rawEvent.label ? String(rawEvent.label) : null,
          placements: Array.isArray(rawEvent.placements)
            ? rawEvent.placements.map(Number)
            : [],
          updatedAt: rawEvent.updatedAt ?? raw.updatedAt ?? null,
          clientId: rawEvent.clientId ? String(rawEvent.clientId) : null,
        }
      : null;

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
    lastScoreEvent,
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

  localListeners.forEach((listener) => {
    listener(normalized);
  });

  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.postMessage({
      type: 'TOURNAMENT_UPDATE',
      senderId: SYNC_CLIENT_ID,
      payload: normalized,
    });
    channel.close();
  }
  return normalized;
}

/**
 * Lắng nghe dữ liệu giải đấu theo thời gian thực (Firebase RTDB hoặc Local BroadcastChannel).
 */
export function subscribeTournamentData(onChange, onError) {
  let lastDeliveredFingerprint = null;
  let disposed = false;

  const deliver = (data) => {
    if (disposed) return;
    const fp = JSON.stringify(data);
    if (fp === lastDeliveredFingerprint) return;
    lastDeliveredFingerprint = fp;
    onChange(data);
  };

  if (isFirebaseConfigured && db) {
    const tournamentRef = ref(db, TOURNAMENT_DB_PATH);
    const unsubValue = onValue(
      tournamentRef,
      (snapshot) => {
        const data = snapshot.exists()
          ? normalizeTournamentData(snapshot.val())
          : cloneDefaultData();
        deliver(data);
      },
      (error) => {
        if (typeof onError === 'function') onError(error);
      }
    );

    const resyncFromCloud = () => {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      get(tournamentRef)
        .then((snapshot) => {
          const data = snapshot.exists()
            ? normalizeTournamentData(snapshot.val())
            : cloneDefaultData();
          deliver(data);
        })
        .catch((error) => {
          if (typeof onError === 'function') onError(error);
        });
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', resyncFromCloud);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pageshow', resyncFromCloud);
      window.addEventListener('online', resyncFromCloud);
    }

    return () => {
      disposed = true;
      unsubValue();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', resyncFromCloud);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('pageshow', resyncFromCloud);
        window.removeEventListener('online', resyncFromCloud);
      }
    };
  }

  // Fallback Local Realtime: phát ngay dữ liệu hiện tại + đồng bộ tức thì cùng tab và giữa các tab
  localListeners.add(deliver);
  deliver(readLocalTournamentData());

  const handleStorage = (event) => {
    if (event.key === LOCAL_STORAGE_KEY) {
      deliver(readLocalTournamentData());
    }
  };

  window.addEventListener('storage', handleStorage);

  let channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (
        event.data?.type === 'TOURNAMENT_UPDATE' &&
        event.data?.senderId !== SYNC_CLIENT_ID
      ) {
        deliver(normalizeTournamentData(event.data.payload));
      }
    };
  }

  const resyncFromLocal = () => {
    if (disposed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    deliver(readLocalTournamentData());
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', resyncFromLocal);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', resyncFromLocal);
    window.addEventListener('focus', resyncFromLocal);
    window.addEventListener('online', resyncFromLocal);
  }

  return () => {
    disposed = true;
    localListeners.delete(deliver);
    window.removeEventListener('storage', handleStorage);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', resyncFromLocal);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pageshow', resyncFromLocal);
      window.removeEventListener('focus', resyncFromLocal);
      window.removeEventListener('online', resyncFromLocal);
    }
    if (channel) channel.close();
  };
}

/**
 * Theo dõi trạng thái kết nối đồng bộ thời gian thực (Firebase RTDB hoặc Local Demo).
 */
export function subscribeSyncStatus(onStatus) {
  const isOffline = () =>
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (isFirebaseConfigured && db) {
    let connected = false;
    const emitFirebaseStatus = () => {
      onStatus({
        state: connected ? 'live' : isOffline() ? 'offline' : 'reconnecting',
        mode: 'firebase',
      });
    };

    emitFirebaseStatus();
    const unsubConn = onValue(ref(db, '.info/connected'), (snapshot) => {
      connected = Boolean(snapshot.val());
      emitFirebaseStatus();
    });

    const handleNetworkChange = () => emitFirebaseStatus();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleNetworkChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleNetworkChange);
      window.addEventListener('offline', handleNetworkChange);
      window.addEventListener('pageshow', handleNetworkChange);
    }

    return () => {
      unsubConn();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleNetworkChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleNetworkChange);
        window.removeEventListener('offline', handleNetworkChange);
        window.removeEventListener('pageshow', handleNetworkChange);
      }
    };
  }

  const emitLocalStatus = () => {
    onStatus({
      state: isOffline() ? 'offline' : 'local',
      mode: 'local',
    });
  };

  emitLocalStatus();
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', emitLocalStatus);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', emitLocalStatus);
    window.addEventListener('offline', emitLocalStatus);
    window.addEventListener('pageshow', emitLocalStatus);
  }

  return () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', emitLocalStatus);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', emitLocalStatus);
      window.removeEventListener('offline', emitLocalStatus);
      window.removeEventListener('pageshow', emitLocalStatus);
    }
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
