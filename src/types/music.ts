export type TrackSource = 'builtin' | 'local' | 'stream';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  artworkUrl: string;
  fallbackArtworkUrl?: string;
  artworkSource?: 'embedded' | 'poster' | 'custom' | 'generated';
  source: TrackSource;
  streamUrl?: string;
  format?: string;
  addedAt: number;
  synthPreset?: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  coverUrl?: string;
  createdAt: number;
}

export interface RecentPlay {
  trackId: string;
  playedAt: number;
}

export interface EqualizerSettings {
  enabled: boolean;
  preset: string;
  bands: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz in dB (-12 to +12)
  bassBoost: number; // -6 to +12 dB
  trebleBoost: number; // -6 to +12 dB
}

export type RepeatMode = 'off' | 'all' | 'one';

export type NavTab = 'home' | 'music' | 'playlists' | 'favorites' | 'settings';

export interface SavedPlaybackState {
  trackId: string | null;
  position: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
}
