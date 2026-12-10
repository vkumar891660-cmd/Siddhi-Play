import type {
  EqualizerSettings,
  Playlist,
  RecentPlay,
  SavedPlaybackState,
  Track,
} from '../types/music';

const DB_NAME = 'siddhi_play_offline_db';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';
const STORE_BLOBS = 'audioBlobs';
const STORE_ARTWORKS = 'artworks';

const LS_PLAYLISTS = 'siddhi_play_playlists_v1';
const LS_FAVORITES = 'siddhi_play_favorites_v1';
const LS_RECENT = 'siddhi_play_recent_v1';
const LS_EQ = 'siddhi_play_eq_v1';
const LS_PLAYBACK = 'siddhi_play_playback_v1';
const LS_THEME = 'siddhi_play_theme_v1';

export const DEFAULT_EQ: EqualizerSettings = {
  enabled: true,
  preset: 'Balanced',
  bands: [1, 0, 0, 1, 2],
  bassBoost: 2,
  trebleBoost: 1,
};

export const EQ_PRESETS: Record<string, { bands: [number, number, number, number, number]; bassBoost: number; trebleBoost: number }> = {
  Flat: { bands: [0, 0, 0, 0, 0], bassBoost: 0, trebleBoost: 0 },
  Balanced: { bands: [1, 0, 0, 1, 2], bassBoost: 2, trebleBoost: 1 },
  'Deep Bass': { bands: [7, 5, 1, 0, 1], bassBoost: 8, trebleBoost: 0 },
  'Electric Club': { bands: [6, 3, -1, 4, 6], bassBoost: 6, trebleBoost: 5 },
  'Vocal Clarity': { bands: [-2, 1, 5, 4, 2], bassBoost: -1, trebleBoost: 3 },
  'Late Night': { bands: [3, 2, 0, 1, -2], bassBoost: 3, trebleBoost: -1 },
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_ARTWORKS)) {
        db.createObjectStore(STORE_ARTWORKS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveUserTrack(track: Track, audioBlob?: Blob): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const stores = audioBlob ? [STORE_TRACKS, STORE_BLOBS] : [STORE_TRACKS];
    const tx = db.transaction(stores, 'readwrite');
    tx.objectStore(STORE_TRACKS).put(track);
    if (audioBlob) {
      tx.objectStore(STORE_BLOBS).put(audioBlob, track.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadUserTracks(): Promise<Track[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).getAll();
      req.onsuccess = () => resolve((req.result as Track[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteUserTrack(trackId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_TRACKS, STORE_BLOBS, STORE_ARTWORKS], 'readwrite');
    tx.objectStore(STORE_TRACKS).delete(trackId);
    tx.objectStore(STORE_BLOBS).delete(trackId);
    tx.objectStore(STORE_ARTWORKS).delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getTrackAudioBlob(trackId: string): Promise<Blob | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).get(trackId);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCustomArtwork(key: string, dataUrl: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ARTWORKS, 'readwrite');
    tx.objectStore(STORE_ARTWORKS).put(dataUrl, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllCustomArtworks(): Promise<Record<string, string>> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ARTWORKS, 'readonly');
      const store = tx.objectStore(STORE_ARTWORKS);
      const result: Record<string, string> = {};
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          result[String(cursor.key)] = String(cursor.value);
          cursor.continue();
        } else {
          resolve(result);
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
  } catch {
    return {};
  }
}

export async function getStorageUsageBytes(): Promise<number> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction([STORE_BLOBS, STORE_ARTWORKS], 'readonly');
      let total = 0;
      const blobReq = tx.objectStore(STORE_BLOBS).openCursor();
      blobReq.onsuccess = () => {
        const cursor = blobReq.result;
        if (cursor) {
          const val = cursor.value as Blob;
          if (val && typeof val.size === 'number') total += val.size;
          cursor.continue();
        }
      };
      const artReq = tx.objectStore(STORE_ARTWORKS).openCursor();
      artReq.onsuccess = () => {
        const cursor = artReq.result;
        if (cursor) {
          const val = cursor.value as string;
          if (typeof val === 'string') total += val.length;
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve(total);
      tx.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

// LocalStorage JSON helpers
function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export function loadPlaylists(): Playlist[] {
  return readJson<Playlist[]>(LS_PLAYLISTS, [
    {
      id: 'pl-night-drive',
      name: 'Midnight Drive',
      description: 'Deep electric ambience for late-night listening',
      trackIds: ['builtin-midnight-ocean', 'builtin-electric-horizon'],
      createdAt: 1700000000000,
    },
  ]);
}

export function savePlaylists(playlists: Playlist[]): void {
  writeJson(LS_PLAYLISTS, playlists);
}

export function loadFavorites(): string[] {
  return readJson<string[]>(LS_FAVORITES, ['builtin-midnight-ocean', 'builtin-cosmic-pulse']);
}

export function saveFavorites(ids: string[]): void {
  writeJson(LS_FAVORITES, ids);
}

export function loadRecentPlays(): RecentPlay[] {
  return readJson<RecentPlay[]>(LS_RECENT, []);
}

export function saveRecentPlays(items: RecentPlay[]): void {
  writeJson(LS_RECENT, items.slice(0, 24));
}

export function loadEqSettings(): EqualizerSettings {
  return readJson<EqualizerSettings>(LS_EQ, DEFAULT_EQ);
}

export function saveEqSettings(eq: EqualizerSettings): void {
  writeJson(LS_EQ, eq);
}

export function loadPlaybackState(): SavedPlaybackState {
  return readJson<SavedPlaybackState>(LS_PLAYBACK, {
    trackId: 'builtin-midnight-ocean',
    position: 0,
    volume: 0.85,
    shuffle: false,
    repeat: 'all',
  });
}

export function savePlaybackState(state: SavedPlaybackState): void {
  writeJson(LS_PLAYBACK, state);
}

export function loadTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(LS_THEME);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(LS_THEME, theme);
  } catch {
    // Ignore storage restriction errors
  }
}
