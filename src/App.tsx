import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  FolderPlus,
  HardDrive,
  Heart,
  Home,
  ImagePlus,
  ListMusic,
  Loader2,
  Moon,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Settings,
  Shuffle,
  SkipForward,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ArtworkImage } from './components/ArtworkImage';
import { EqualizerPanel } from './components/EqualizerPanel';
import { PlayerDeck } from './components/PlayerDeck';
import { PlaylistModal } from './components/PlaylistModal';
import { SleepTimerModal } from './components/SleepTimerModal';
import { ThumbnailCropModal } from './components/ThumbnailCropModal';
import { TrackRow, formatDuration } from './components/TrackRow';
import type {
  EqualizerSettings,
  NavTab,
  Playlist,
  RecentPlay,
  RepeatMode,
  Track,
} from './types/music';
import { SiddhiAudioEngine } from './utils/audioEngine';
import {
  canDecodeImageUrl,
  cleanTrackLabel,
  extractEmbeddedAudioMeta,
  generateSongThumbnailDataUrl,
} from './utils/id3Artwork';
import {
  ONLINE_CATEGORIES,
  type OnlineCategoryId,
  fetchCategorySongs,
  fetchSongPoster,
  searchOnlineSongs,
} from './utils/onlineMusicApi';
import {
  deleteUserTrack,
  getStorageUsageBytes,
  getTrackAudioBlob,
  loadAllCustomArtworks,
  loadEqSettings,
  loadFavorites,
  loadPlaybackState,
  loadPlaylists,
  loadRecentPlays,
  loadTheme,
  loadUserTracks,
  saveCustomArtwork,
  saveEqSettings,
  saveFavorites,
  savePlaybackState,
  savePlaylists,
  saveRecentPlays,
  saveTheme,
  saveUserTrack,
} from './utils/storage';
import { BUILTIN_TRACKS, SIDDHI_LOGO_URL } from './utils/synthTracks';

type MusicFilter = 'all' | 'offline' | 'online' | 'albums' | 'artists';

export default function App() {
  const engineRef = useRef<SiddhiAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SiddhiAudioEngine();
  }
  const engine = engineRef.current;

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Navigation & Theme
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [musicFilter, setMusicFilter] = useState<MusicFilter>('all');
  const [selectedAlbumFilter, setSelectedAlbumFilter] = useState<string | null>(null);
  const [selectedArtistFilter, setSelectedArtistFilter] = useState<string | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Library & User Data
  const [userTracks, setUserTracks] = useState<Track[]>([]);
  const [customArtworks, setCustomArtworks] = useState<Record<string, string>>({});
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [recentPlays, setRecentPlays] = useState<RecentPlay[]>(() => loadRecentPlays());
  const [eq, setEq] = useState<EqualizerSettings>(() => loadEqSettings());
  const [storageBytes, setStorageBytes] = useState<number>(0);

  // Online Discovery & Search State
  const [selectedOnlineCategory, setSelectedOnlineCategory] =
    useState<OnlineCategoryId>('latest');
  const [onlineCategoryTracks, setOnlineCategoryTracks] = useState<Track[]>([]);
  const [onlineCategoryLoading, setOnlineCategoryLoading] = useState(false);
  const [onlineCategoryError, setOnlineCategoryError] = useState<string | null>(null);
  const [onlineSearchTracks, setOnlineSearchTracks] = useState<Track[]>([]);
  const [onlineSearchLimit, setOnlineSearchLimit] = useState(60);
  const [onlineSearchLoading, setOnlineSearchLoading] = useState(false);
  const [onlineSearchError, setOnlineSearchError] = useState<string | null>(null);

  // Playback State
  const initialPlayback = useMemo(() => loadPlaybackState(), []);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(initialPlayback.trackId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(initialPlayback.position);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(initialPlayback.volume);
  const [shuffle, setShuffle] = useState(initialPlayback.shuffle);
  const [repeat, setRepeat] = useState<RepeatMode>(initialPlayback.repeat);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals & Full Player Sheet
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [playlistModalState, setPlaylistModalState] = useState<{
    open: boolean;
    track: Track | null;
  }>({ open: false, track: null });
  const [cropModalState, setCropModalState] = useState<{
    open: boolean;
    key: string;
    label: string;
    initialUrl?: string;
  }>({ open: false, key: '', label: '' });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Apply Dark/Light theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Network connectivity listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Load IndexedDB tracks & artworks on mount
  const refreshStorageStats = useCallback(async () => {
    const bytes = await getStorageUsageBytes();
    setStorageBytes(bytes);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [tracks, artworks] = await Promise.all([
        loadUserTracks(),
        loadAllCustomArtworks(),
      ]);
      if (!active) return;
      setUserTracks(tracks);
      setCustomArtworks(artworks);
      void refreshStorageStats();
    })();
    return () => {
      active = false;
    };
  }, [refreshStorageStats]);

  // Fetch Online Category Songs (Latest / Hindi / Punjabi / Bhojpuri / Haryanvi - up to 60 songs)
  useEffect(() => {
    const cat = ONLINE_CATEGORIES.find((c) => c.id === selectedOnlineCategory);
    if (!cat) return;
    if (!isOnline) {
      setOnlineCategoryError('Connect to the internet to browse online songs.');
      setOnlineCategoryLoading(false);
      return;
    }

    let cancelled = false;
    setOnlineCategoryLoading(true);
    setOnlineCategoryError(null);
    fetchCategorySongs(cat)
      .then((tracks) => {
        if (cancelled) return;
        setOnlineCategoryTracks(tracks);
        if (tracks.length === 0) {
          setOnlineCategoryError('No online songs found for this category right now.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOnlineCategoryError('Unable to reach online music catalog. Check connection.');
        }
      })
      .finally(() => {
        if (!cancelled) setOnlineCategoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOnline, selectedOnlineCategory]);

  // Reset search limit when search query changes
  useEffect(() => {
    setOnlineSearchLimit(60);
  }, [searchQuery]);

  // Live Online Song Search (60 to 120+ songs with real movie/album posters)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setOnlineSearchTracks([]);
      setOnlineSearchError(null);
      setOnlineSearchLoading(false);
      return;
    }
    if (!isOnline) {
      setOnlineSearchTracks([]);
      setOnlineSearchError('You are offline. Connect to search online songs.');
      setOnlineSearchLoading(false);
      return;
    }

    let cancelled = false;
    setOnlineSearchLoading(true);
    setOnlineSearchError(null);
    const timer = window.setTimeout(() => {
      searchOnlineSongs(trimmed, onlineSearchLimit)
        .then((tracks) => {
          if (cancelled) return;
          setOnlineSearchTracks(tracks);
          if (tracks.length === 0) {
            setOnlineSearchError(`No online songs found for "${trimmed}".`);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setOnlineSearchError('Could not search online songs right now.');
          }
        })
        .finally(() => {
          if (!cancelled) setOnlineSearchLoading(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOnline, onlineSearchLimit, searchQuery]);

  // Auto-enrich ALL uploaded device songs so not a single song lacks a real poster thumbnail
  const attemptedIdsRef = useRef<Set<string>>(new Set());
  const offlinePendingIdsRef = useRef<Set<string>>(new Set());
  const enrichingRunningRef = useRef(false);
  const enrichPendingRescanRef = useRef(false);
  const mountedRef = useRef(true);
  const userTracksRef = useRef<Track[]>(userTracks);
  userTracksRef.current = userTracks;
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;
  const [posterMatching, setPosterMatching] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const enrichSingleLocalTrack = useCallback(
    async (
      track: Track,
      allowNetwork: boolean,
      preferOnlinePoster = false
    ): Promise<Track | null> => {
      let cleanTitle = cleanTrackLabel(track.title) || track.title;
      let cleanArtist =
        track.artist && track.artist !== 'Local Device'
          ? cleanTrackLabel(track.artist) || track.artist
          : track.artist;
      let cleanAlbum = track.album;

      const titleWasCleaned = cleanTitle !== track.title || cleanArtist !== track.artist;

      // Check whether existing embedded/poster artwork actually decodes
      let currentArtworkValid = false;
      if (
        track.artworkUrl &&
        track.artworkUrl !== SIDDHI_LOGO_URL &&
        !track.artworkUrl.startsWith('data:image/svg+xml') &&
        (track.artworkSource === 'custom' ||
          track.artworkSource === 'embedded' ||
          track.artworkSource === 'poster')
      ) {
        currentArtworkValid = await canDecodeImageUrl(track.artworkUrl);
      }

      if (track.artworkSource === 'custom') {
        return null;
      }

      // 1) Try embedded cover art from stored Blob if missing or broken (unless user explicitly wants online movie posters)
      if (!preferOnlinePoster && !currentArtworkValid && track.artworkSource !== 'poster') {
        const blob = await getTrackAudioBlob(track.id);
        if (blob) {
          const embedded = await extractEmbeddedAudioMeta(
            new File([blob], `${cleanTitle}.${(track.format || 'mp3').toLowerCase()}`)
          );
          if (embedded.title) cleanTitle = embedded.title;
          if (embedded.artist) cleanArtist = embedded.artist;
          if (embedded.album) cleanAlbum = embedded.album;

          if (embedded.artworkDataUrl) {
            return {
              ...track,
              title: cleanTitle,
              artist: cleanArtist,
              album: cleanAlbum,
              artworkUrl: embedded.artworkDataUrl,
              fallbackArtworkUrl:
                generateSongThumbnailDataUrl(cleanTitle, cleanArtist) || undefined,
              artworkSource: 'embedded',
            };
          }
        }
      }

      // 2) Try online movie/album poster match if needed or explicitly requested
      if (
        allowNetwork &&
        (preferOnlinePoster ||
          !currentArtworkValid ||
          track.artworkSource === 'generated' ||
          !track.artworkSource)
      ) {
        const poster = await fetchSongPoster(cleanTitle, cleanArtist, cleanAlbum);
        if (poster) {
          const generatedFallback =
            generateSongThumbnailDataUrl(cleanTitle, cleanArtist) || poster.fallback;
          return {
            ...track,
            title: cleanTitle,
            artist: cleanArtist,
            album: cleanAlbum,
            artworkUrl: poster.dataUrl || poster.primary,
            fallbackArtworkUrl: poster.dataUrl
              ? generatedFallback
              : poster.fallback || generatedFallback,
            artworkSource: 'poster',
          };
        }
      }

      // 3) If valid poster/embedded already exists but title/artist had messy tags (e.g. "128 Kbps"), update metadata
      if (currentArtworkValid) {
        if (titleWasCleaned) {
          return {
            ...track,
            title: cleanTitle,
            artist: cleanArtist,
            album: cleanAlbum,
          };
        }
        return null;
      }

      // 4) Guarantee crisp song-specific JPEG canvas thumbnail (never empty or SVG XML)
      if (
        !track.artworkUrl ||
        track.artworkUrl === SIDDHI_LOGO_URL ||
        track.artworkUrl.startsWith('data:image/svg+xml') ||
        titleWasCleaned ||
        track.artworkSource !== 'generated'
      ) {
        const generated = generateSongThumbnailDataUrl(cleanTitle, cleanArtist);
        if (generated) {
          return {
            ...track,
            title: cleanTitle,
            artist: cleanArtist,
            album: cleanAlbum,
            artworkUrl: generated,
            artworkSource: 'generated',
          };
        }
      }
      return null;
    },
    []
  );

  const runPosterEnrichment = useCallback(
    async (preferOnlinePoster = false) => {
      if (enrichingRunningRef.current) {
        enrichPendingRescanRef.current = true;
        return;
      }
      enrichingRunningRef.current = true;
      if (mountedRef.current) setPosterMatching(true);

      try {
        do {
          enrichPendingRescanRef.current = false;
          const onlineNow = isOnlineRef.current;
          const snapshot = userTracksRef.current;

          const candidates = snapshot.filter((t) => {
            if (t.source !== 'local') return false;
            if (t.artworkSource === 'custom') return false;
            if (attemptedIdsRef.current.has(t.id)) return false;

            const hasMessyLabel = cleanTrackLabel(t.title) !== t.title;
            const needsPoster =
              preferOnlinePoster ||
              !t.artworkUrl ||
              t.artworkUrl === SIDDHI_LOGO_URL ||
              t.artworkUrl.startsWith('data:image/svg+xml') ||
              t.artworkSource === undefined ||
              t.artworkSource === 'generated' ||
              hasMessyLabel ||
              (onlineNow && t.artworkSource === 'poster' && t.artworkUrl.startsWith('http'));

            return needsPoster;
          });

          if (candidates.length === 0) break;

          const batchSize = 4;
          for (let i = 0; i < candidates.length; i += batchSize) {
            if (!mountedRef.current) break;
            const batch = candidates.slice(i, i + batchSize);
            await Promise.all(
              batch.map(async (track) => {
                const allowNet = isOnlineRef.current;
                const updated = await enrichSingleLocalTrack(
                  track,
                  allowNet,
                  preferOnlinePoster
                );
                if (!mountedRef.current) return;

                if (updated) {
                  await saveUserTrack(updated);
                  if (!mountedRef.current) return;
                  setUserTracks((prev) =>
                    prev.map((u) => (u.id === updated.id ? updated : u))
                  );
                  if (updated.artworkSource === 'generated' && !allowNet) {
                    offlinePendingIdsRef.current.add(track.id);
                  } else {
                    attemptedIdsRef.current.add(track.id);
                    offlinePendingIdsRef.current.delete(track.id);
                  }
                } else {
                  if (!allowNet) {
                    offlinePendingIdsRef.current.add(track.id);
                  } else {
                    attemptedIdsRef.current.add(track.id);
                  }
                }
              })
            );
          }
        } while (enrichPendingRescanRef.current && mountedRef.current);
      } finally {
        enrichingRunningRef.current = false;
        if (mountedRef.current) setPosterMatching(false);
      }
    },
    [enrichSingleLocalTrack]
  );

  // Re-try any offline-generated tracks as soon as internet reconnects
  useEffect(() => {
    if (isOnline && offlinePendingIdsRef.current.size > 0) {
      for (const id of offlinePendingIdsRef.current) {
        attemptedIdsRef.current.delete(id);
      }
      offlinePendingIdsRef.current.clear();
    }
    if (userTracks.length > 0) {
      void runPosterEnrichment(false);
    }
  }, [isOnline, runPosterEnrichment, userTracks.length]);

  const handleRefreshLocalPosters = useCallback(() => {
    if (!isOnline) {
      showToast('Connect to the internet to match movie posters.');
      return;
    }
    attemptedIdsRef.current.clear();
    offlinePendingIdsRef.current.clear();
    setUserTracks((prev) => {
      const next = prev.map((t) =>
        t.source === 'local' && t.artworkSource !== 'custom' && t.artworkSource !== 'poster'
          ? { ...t, artworkSource: undefined }
          : t
      );
      userTracksRef.current = next;
      return next;
    });
    showToast('Matching movie & album posters for your songs...');
    void runPosterEnrichment(true);
  }, [isOnline, runPosterEnrichment, showToast]);

  // Combined Library (Local + Builtin + Active Online Tracks)
  const allTracks = useMemo<Track[]>(() => {
    const map = new Map<string, Track>();
    for (const t of userTracks) map.set(t.id, t);
    for (const t of BUILTIN_TRACKS) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    for (const t of onlineCategoryTracks) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    for (const t of onlineSearchTracks) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    return Array.from(map.values());
  }, [onlineCategoryTracks, onlineSearchTracks, userTracks]);

  const getTrackArtwork = useCallback(
    (track: Track | null): string => {
      if (!track) return SIDDHI_LOGO_URL;
      return (
        customArtworks[`track:${track.id}`] ||
        customArtworks[`album:${track.album}`] ||
        track.artworkUrl ||
        SIDDHI_LOGO_URL
      );
    },
    [customArtworks]
  );

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) || allTracks[0] || null,
    [allTracks, currentTrackId]
  );

  // Sync EQ & volume to engine
  useEffect(() => {
    engine.applyEqualizer(eq);
    saveEqSettings(eq);
  }, [engine, eq]);

  useEffect(() => {
    engine.setVolume(volume);
  }, [engine, volume]);

  // Persist playback preferences & position
  useEffect(() => {
    savePlaybackState({
      trackId: currentTrack?.id ?? null,
      position: currentTime,
      volume,
      shuffle,
      repeat,
    });
  }, [currentTrack?.id, currentTime, volume, shuffle, repeat]);

  const recordRecentPlay = useCallback((trackId: string) => {
    setRecentPlays((prev) => {
      const filtered = prev.filter((item) => item.trackId !== trackId);
      const next = [{ trackId, playedAt: Date.now() }, ...filtered].slice(0, 20);
      saveRecentPlays(next);
      return next;
    });
  }, []);

  // Load & Play Track
  const loadedTrackIdRef = useRef<string | null>(null);

  const playTrack = useCallback(
    async (track: Track, startPos = 0) => {
      setPlayerError(null);
      if (track.source === 'stream' && !navigator.onLine) {
        setPlayerError('You are offline. Connect to the internet to play online streams.');
        return;
      }

      const artwork = getTrackArtwork(track);
      setCurrentTrackId(track.id);
      setIsBuffering(true);

      const res = await engine.loadTrack(track, startPos);
      setIsBuffering(false);

      if (!res.ok) {
        setIsPlaying(false);
        setPlayerError(res.error || 'Unable to play this track.');
        return;
      }

      loadedTrackIdRef.current = track.id;
      engine.applyEqualizer(eq);
      engine.setVolume(volume);

      try {
        await engine.play();
        setIsPlaying(true);
        recordRecentPlay(track.id);
        if (Number.isFinite(engine.element.duration) && engine.element.duration > 0) {
          setDuration(engine.element.duration);
        } else {
          setDuration(track.duration);
        }
        engine.updateMediaSession(track, artwork, {
          onPlay: () => void engine.play().then(() => setIsPlaying(true)),
          onPause: () => {
            engine.pause();
            setIsPlaying(false);
          },
          onPrev: () => handlePrevRef.current(),
          onNext: () => handleNextRef.current(),
          onSeek: (t) => engine.seek(t),
        });
      } catch {
        setIsPlaying(false);
        setPlayerError('Tap Play to start audio playback.');
      }
    },
    [engine, eq, getTrackArtwork, recordRecentPlay, volume]
  );

  // Preload saved track silently on initial mount so Seek bar shows saved position
  useEffect(() => {
    if (!currentTrack || loadedTrackIdRef.current) return;
    loadedTrackIdRef.current = currentTrack.id;
    void engine.loadTrack(currentTrack, initialPlayback.position).then((res) => {
      if (res.ok && Number.isFinite(engine.element.duration)) {
        setDuration(engine.element.duration || currentTrack.duration);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  // Queue Navigation
  const activeQueue = useMemo(() => {
    if (onlineSearchTracks.length > 0 && onlineSearchTracks.some((t) => t.id === currentTrack?.id)) {
      return onlineSearchTracks;
    }
    if (onlineCategoryTracks.length > 0 && onlineCategoryTracks.some((t) => t.id === currentTrack?.id)) {
      return onlineCategoryTracks;
    }
    if (activeTab === 'favorites') {
      const favList = allTracks.filter((t) => favorites.includes(t.id));
      return favList.length > 0 ? favList : allTracks;
    }
    if (activeTab === 'playlists' && selectedPlaylistId) {
      const pl = playlists.find((p) => p.id === selectedPlaylistId);
      if (pl) {
        const list = pl.trackIds
          .map((id) => allTracks.find((t) => t.id === id))
          .filter((t): t is Track => Boolean(t));
        if (list.length > 0) return list;
      }
    }
    return allTracks;
  }, [
    activeTab,
    allTracks,
    currentTrack?.id,
    favorites,
    onlineCategoryTracks,
    onlineSearchTracks,
    playlists,
    selectedPlaylistId,
  ]);

  const handleNext = useCallback(() => {
    if (activeQueue.length === 0) return;
    if (repeat === 'one' && currentTrack) {
      void playTrack(currentTrack, 0);
      return;
    }
    if (shuffle && activeQueue.length > 1) {
      const candidates = activeQueue.filter((t) => t.id !== currentTrack?.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) void playTrack(next, 0);
      return;
    }
    const idx = activeQueue.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = idx + 1;
    if (nextIdx < activeQueue.length) {
      void playTrack(activeQueue[nextIdx], 0);
    } else if (repeat === 'all') {
      void playTrack(activeQueue[0], 0);
    } else {
      engine.pause();
      setIsPlaying(false);
    }
  }, [activeQueue, currentTrack, engine, playTrack, repeat, shuffle]);

  const handlePrev = useCallback(() => {
    if (activeQueue.length === 0) return;
    if (engine.element.currentTime > 3) {
      engine.seek(0);
      setCurrentTime(0);
      return;
    }
    const idx = activeQueue.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx <= 0 ? activeQueue.length - 1 : idx - 1;
    void playTrack(activeQueue[prevIdx], 0);
  }, [activeQueue, currentTrack?.id, engine, playTrack]);

  const handleNextRef = useRef(handleNext);
  const handlePrevRef = useRef(handlePrev);
  handleNextRef.current = handleNext;
  handlePrevRef.current = handlePrev;

  // Audio Engine Event Listeners (works seamlessly across WebAudio & Direct Stream elements)
  useEffect(() => {
    const unsubTime = engine.subscribe('timeupdate', () => {
      setCurrentTime(engine.element.currentTime);
    });
    const unsubDuration = engine.subscribe('durationchange', () => {
      if (Number.isFinite(engine.element.duration) && engine.element.duration > 0) {
        setDuration(engine.element.duration);
      }
    });
    const unsubEnded = engine.subscribe('ended', () => {
      handleNextRef.current();
    });
    const unsubWaiting = engine.subscribe('waiting', () => setIsBuffering(true));
    const unsubPlaying = engine.subscribe('playing', () => {
      setIsBuffering(false);
      setIsPlaying(true);
    });
    const unsubPause = engine.subscribe('pause', () => setIsPlaying(false));

    return () => {
      unsubTime();
      unsubDuration();
      unsubEnded();
      unsubWaiting();
      unsubPlaying();
      unsubPause();
    };
  }, [engine]);

  // Sleep Timer Countdown
  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    if (sleepSecondsLeft <= 0) {
      engine.pause();
      engine.setFadeGain(1);
      setIsPlaying(false);
      setSleepSecondsLeft(null);
      showToast('Sleep timer ended — playback paused.');
      return;
    }
    if (sleepSecondsLeft <= 5 && isPlaying) {
      engine.setFadeGain(sleepSecondsLeft / 5);
    }
    const timer = setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [engine, isPlaying, showToast, sleepSecondsLeft]);

  const togglePlayPause = useCallback(async () => {
    if (!currentTrack) return;
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
      return;
    }
    if (loadedTrackIdRef.current !== currentTrack.id || !engine.element.src) {
      await playTrack(currentTrack, currentTime);
      return;
    }
    try {
      await engine.play();
      setIsPlaying(true);
      recordRecentPlay(currentTrack.id);
    } catch {
      await playTrack(currentTrack, currentTime);
    }
  }, [currentTime, currentTrack, engine, isPlaying, playTrack, recordRecentPlay]);

  const ensureTrackPersisted = useCallback(
    async (trackId: string) => {
      const alreadyStored = userTracks.some((t) => t.id === trackId);
      if (alreadyStored) return;
      const track = allTracks.find((t) => t.id === trackId);
      if (track && track.source === 'stream') {
        await saveUserTrack(track);
        setUserTracks((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
      }
    },
    [allTracks, userTracks]
  );

  const handleToggleFavorite = useCallback(
    (trackId: string) => {
      void ensureTrackPersisted(trackId);
      setFavorites((prev) => {
        const exists = prev.includes(trackId);
        const next = exists ? prev.filter((id) => id !== trackId) : [trackId, ...prev];
        saveFavorites(next);
        return next;
      });
    },
    [ensureTrackPersisted]
  );

  // Import Local Audio Files (MP3, WAV, FLAC, AAC, M4A, OGG) with Embedded ID3 Cover Extraction
  const importAudioFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      const audioFiles = list.filter(
        (f) =>
          f.type.startsWith('audio/') ||
          /\.(mp3|wav|flac|aac|m4a|ogg|opus)$/i.test(f.name)
      );
      if (audioFiles.length === 0) {
        showToast('Select audio files (MP3, WAV, FLAC, AAC, M4A).');
        return;
      }

      let importedCount = 0;
      let firstImported: Track | null = null;

      for (const file of audioFiles) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        const parts = cleanName.split(' - ');
        const rawFallbackArtist = parts.length > 1 ? parts[0].trim() : 'Local Device';
        const rawFallbackTitle =
          parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
        const fallbackArtist =
          rawFallbackArtist === 'Local Device'
            ? 'Local Device'
            : cleanTrackLabel(rawFallbackArtist) || rawFallbackArtist;
        const fallbackTitle = cleanTrackLabel(rawFallbackTitle) || rawFallbackTitle;
        const ext = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';

        const embedded = await extractEmbeddedAudioMeta(file);
        const title = embedded.title || fallbackTitle;
        const artist = embedded.artist || fallbackArtist;
        const album = embedded.album || 'Device Imports';

        // Read audio duration via temporary object URL
        const tempUrl = URL.createObjectURL(file);
        const audioDuration = await new Promise<number>((resolve) => {
          const tempAudio = new Audio();
          tempAudio.preload = 'metadata';
          tempAudio.onloadedmetadata = () => {
            const d = Number.isFinite(tempAudio.duration) ? Math.round(tempAudio.duration) : 0;
            URL.revokeObjectURL(tempUrl);
            resolve(d);
          };
          tempAudio.onerror = () => {
            URL.revokeObjectURL(tempUrl);
            resolve(0);
          };
          tempAudio.src = tempUrl;
        });

        let songArtwork = embedded.artworkDataUrl || '';
        const generatedThumb =
          generateSongThumbnailDataUrl(title, artist) || SIDDHI_LOGO_URL;
        let fallbackArtwork: string | undefined = generatedThumb;
        let artworkSource: Track['artworkSource'] = embedded.artworkDataUrl
          ? 'embedded'
          : 'generated';

        if (!songArtwork && navigator.onLine && audioFiles.length <= 10) {
          const poster = await fetchSongPoster(title, artist, album);
          if (poster) {
            songArtwork = poster.dataUrl || poster.primary;
            fallbackArtwork = poster.dataUrl
              ? generatedThumb
              : poster.fallback || generatedThumb;
            artworkSource = 'poster';
          }
        }
        if (!songArtwork) {
          songArtwork = generatedThumb;
          artworkSource = 'generated';
        }

        const trackId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        if (artworkSource === 'embedded' || artworkSource === 'poster') {
          attemptedIdsRef.current.add(trackId);
        }

        const track: Track = {
          id: trackId,
          title,
          artist,
          album,
          duration: audioDuration,
          artworkUrl: songArtwork,
          fallbackArtworkUrl: fallbackArtwork,
          artworkSource,
          source: 'local',
          format: ext,
          addedAt: Date.now(),
        };

        await saveUserTrack(track, file);
        setUserTracks((prev) => [track, ...prev]);
        if (!firstImported) firstImported = track;
        importedCount++;
      }

      void refreshStorageStats();
      void runPosterEnrichment();
      showToast(
        importedCount === 1
          ? `Imported "${firstImported?.title}" with poster thumbnail.`
          : `Imported ${importedCount} songs with thumbnails.`
      );
      if (firstImported && importedCount === 1) {
        void playTrack(firstImported, 0);
      }
    },
    [playTrack, refreshStorageStats, runPosterEnrichment, showToast]
  );

  const handleDeleteTrack = useCallback(
    async (track: Track) => {
      if (track.source === 'builtin') return;
      await deleteUserTrack(track.id);
      setUserTracks((prev) => prev.filter((t) => t.id !== track.id));
      if (currentTrack?.id === track.id) {
        engine.pause();
        setIsPlaying(false);
        setCurrentTrackId(BUILTIN_TRACKS[0].id);
      }
      void refreshStorageStats();
      showToast(`Removed "${track.title}".`);
    },
    [currentTrack?.id, engine, refreshStorageStats, showToast]
  );

  // Playlists
  const handleCreatePlaylist = useCallback(
    (name: string, description: string, initialTrackId?: string) => {
      if (initialTrackId) {
        void ensureTrackPersisted(initialTrackId);
      }
      const newPl: Playlist = {
        id: `pl-${Date.now()}`,
        name,
        description: description || 'Custom playlist',
        trackIds: initialTrackId ? [initialTrackId] : [],
        createdAt: Date.now(),
      };
      setPlaylists((prev) => {
        const next = [newPl, ...prev];
        savePlaylists(next);
        return next;
      });
      showToast(`Playlist "${name}" created.`);
    },
    [ensureTrackPersisted, showToast]
  );

  const handleToggleTrackInPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      void ensureTrackPersisted(trackId);
      setPlaylists((prev) => {
        const next = prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const exists = pl.trackIds.includes(trackId);
          return {
            ...pl,
            trackIds: exists
              ? pl.trackIds.filter((id) => id !== trackId)
              : [...pl.trackIds, trackId],
          };
        });
        savePlaylists(next);
        return next;
      });
    },
    [ensureTrackPersisted]
  );

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => {
        const next = prev.filter((p) => p.id !== playlistId);
        savePlaylists(next);
        return next;
      });
      if (selectedPlaylistId === playlistId) {
        setSelectedPlaylistId(null);
      }
    },
    [selectedPlaylistId]
  );

  // Save Custom Cropped Artwork
  const handleSaveCustomArtwork = useCallback(
    async (dataUrl: string) => {
      const key = cropModalState.key;
      if (!key) return;
      await saveCustomArtwork(key, dataUrl);
      setCustomArtworks((prev) => ({ ...prev, [key]: dataUrl }));
      void refreshStorageStats();
      showToast('Custom artwork saved locally.');
    },
    [cropModalState.key, refreshStorageStats, showToast]
  );

  // Filtered Local & Saved Tracks (for library sections)
  const localLibraryTracks = useMemo<Track[]>(() => {
    return [...userTracks, ...BUILTIN_TRACKS];
  }, [userTracks]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchedTracks = useMemo(() => {
    return localLibraryTracks.filter((t) => {
      if (!normalizedQuery) return true;
      return (
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.artist.toLowerCase().includes(normalizedQuery) ||
        t.album.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [localLibraryTracks, normalizedQuery]);

  const musicScreenTracks = useMemo(() => {
    let list = searchedTracks;
    if (musicFilter === 'offline') {
      list = list.filter((t) => t.source === 'builtin' || t.source === 'local');
    } else if (musicFilter === 'online') {
      // Combine saved online streams + active online category tracks
      const savedStreams = searchedTracks.filter((t) => t.source === 'stream');
      const merged = new Map<string, Track>();
      for (const t of onlineCategoryTracks) merged.set(t.id, t);
      for (const t of savedStreams) merged.set(t.id, t);
      list = Array.from(merged.values());
    }
    if (selectedAlbumFilter) {
      list = list.filter((t) => t.album === selectedAlbumFilter);
    }
    if (selectedArtistFilter) {
      list = list.filter((t) => t.artist === selectedArtistFilter);
    }
    return list;
  }, [musicFilter, onlineCategoryTracks, searchedTracks, selectedAlbumFilter, selectedArtistFilter]);

  const albums = useMemo(() => {
    const map = new Map<string, { name: string; artist: string; tracks: Track[]; artwork: string }>();
    for (const t of searchedTracks) {
      const existing = map.get(t.album);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(t.album, {
          name: t.album,
          artist: t.artist,
          tracks: [t],
          artwork: customArtworks[`album:${t.album}`] || getTrackArtwork(t),
        });
      }
    }
    return Array.from(map.values());
  }, [customArtworks, getTrackArtwork, searchedTracks]);

  const artists = useMemo(() => {
    const map = new Map<string, { name: string; tracks: Track[]; artwork: string }>();
    for (const t of searchedTracks) {
      const existing = map.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(t.artist, {
          name: t.artist,
          tracks: [t],
          artwork: getTrackArtwork(t),
        });
      }
    }
    return Array.from(map.values());
  }, [getTrackArtwork, searchedTracks]);

  const favoriteTracks = useMemo(
    () => allTracks.filter((t) => favorites.includes(t.id)),
    [allTracks, favorites]
  );

  const recentTracks = useMemo(() => {
    return recentPlays
      .map((r) => allTracks.find((t) => t.id === r.trackId))
      .filter((t): t is Track => Boolean(t));
  }, [allTracks, recentPlays]);

  const renderOnlineCategoryCards = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
      {ONLINE_CATEGORIES.map((cat) => {
        const isActive = selectedOnlineCategory === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedOnlineCategory(cat.id);
              if (activeTab === 'music') {
                setMusicFilter('online');
              }
            }}
            className={`group relative rounded-2xl overflow-hidden text-left aspect-[4/3] transition-all border ${
              isActive
                ? 'border-sky-400 ring-2 ring-blue-500/60 shadow-lg shadow-blue-600/25'
                : 'border-slate-200/70 dark:border-blue-400/20 hover:border-sky-400/60'
            }`}
          >
            <ArtworkImage
              src={cat.coverUrl}
              alt={cat.title}
              className="w-full h-full group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#040919]/90 via-[#040919]/35 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-3">
              <p className="text-sm font-bold text-white leading-tight">{cat.title}</p>
              <p className="text-[11px] text-sky-200/90 truncate mt-0.5">{cat.subtitle}</p>
            </div>
          </button>
        );
      })}
    </div>
  );

  const navItems: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'music', label: 'Music', icon: Music2 },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'favorites', label: 'Favorites', icon: Heart },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderTrackList = (list: Track[], emptyText: string) => {
    if (list.length === 0) {
      return (
        <div className="glass-surface rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">{emptyText}</p>
        </div>
      );
    }
    return (
      <div className="space-y-1">
        {list.map((track) => (
          <TrackRow
            key={track.id}
            track={track}
            artworkUrl={getTrackArtwork(track)}
            isCurrent={currentTrack?.id === track.id}
            isPlaying={currentTrack?.id === track.id && isPlaying}
            isFavorite={favorites.includes(track.id)}
            onPlayPause={() => {
              if (currentTrack?.id === track.id) {
                void togglePlayPause();
              } else {
                void playTrack(track, 0);
              }
            }}
            onToggleFavorite={() => handleToggleFavorite(track.id)}
            onEditArtwork={() =>
              setCropModalState({
                open: true,
                key: `track:${track.id}`,
                label: `${track.title} — ${track.artist}`,
                initialUrl: getTrackArtwork(track),
              })
            }
            onAddToPlaylist={() => setPlaylistModalState({ open: true, track })}
            onDelete={
              userTracks.some((u) => u.id === track.id)
                ? () => void handleDeleteTrack(track)
                : undefined
            }
          />
        ))}
      </div>
    );
  };

  return (
    <div
      className="min-h-screen bg-[#F2F6FC] dark:bg-[#050A18] text-slate-900 dark:text-slate-100 transition-colors"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFiles(true);
      }}
      onDragLeave={() => setIsDraggingFiles(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        if (e.dataTransfer.files.length > 0) {
          void importAudioFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden Audio File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.aac,.m4a,.ogg"
        multiple
        onChange={(e) => {
          if (e.target.files) {
            void importAudioFiles(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Ambient Navy Radial Backlight */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-blue-600/10 dark:bg-blue-600/18 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[440px] h-[440px] rounded-full bg-sky-400/10 dark:bg-sky-500/12 blur-[120px]" />
      </div>

      {/* Drag & Drop Overlay */}
      {isDraggingFiles && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-6">
          <div className="glass-surface rounded-3xl p-10 text-center max-w-md border-2 border-dashed border-sky-400">
            <Upload className="w-12 h-12 text-sky-400 mx-auto mb-3" />
            <h2 className="text-xl font-bold">Drop Audio Files to Import</h2>
            <p className="text-sm text-slate-400 mt-1">
              Supports MP3, WAV, FLAC, AAC, and M4A for offline playback
            </p>
          </div>
        </div>
      )}

      {/* Main Responsive Shell */}
      <div className="relative z-10 flex min-h-screen max-w-[1600px] mx-auto">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 p-5 border-r border-slate-200/80 dark:border-blue-400/15 bg-white/55 dark:bg-[#070E22]/75 backdrop-blur-xl sticky top-0 h-screen">
          <div className="space-y-7">
            {/* Brand Zone */}
            <div className="flex items-center gap-3 px-1">
              <div className="w-10 h-10 rounded-2xl overflow-hidden shadow-lg shadow-blue-600/30 border border-blue-400/30 shrink-0">
                <ArtworkImage src={SIDDHI_LOGO_URL} alt="Siddhi Play" className="w-full h-full" />
              </div>
              <div className="min-w-0">
                <span className="font-display text-lg font-bold tracking-tight block truncate">
                  Siddhi Play
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                  Feel The Music
                </span>
              </div>
            </div>

            {/* Primary Nav */}
            <nav className="space-y-1.5" aria-label="Primary Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSelectedAlbumFilter(null);
                      setSelectedArtistFilter(null);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition-all whitespace-nowrap ${
                      active
                        ? 'btn-3d-primary text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Library Actions */}
            <div className="space-y-2 pt-4 border-t border-slate-200/80 dark:border-blue-400/15">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-3d-glass w-full min-h-[44px] px-3.5 py-2 rounded-2xl flex items-center gap-2.5 text-xs font-semibold whitespace-nowrap"
              >
                <FolderPlus className="w-4 h-4 text-sky-500 shrink-0" />
                <span>Import Music</span>
              </button>
            </div>
          </div>

          {/* Connection Indicator */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-blue-400/15 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span className="inline-flex items-center gap-2">
              {isOnline ? (
                <>
                  <Wifi className="w-4 h-4 text-sky-500" />
                  <span>Online Ready</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-amber-500" />
                  <span>Offline Mode</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
              aria-label="Toggle color theme"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </aside>

        {/* Center Main Content Area */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-4 pb-36 lg:pb-10 space-y-7">
          {/* Mobile Header & Universal Search Bar (Non-sticky to preserve mobile viewport) */}
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl overflow-hidden shadow-md border border-blue-400/30">
                  <ArtworkImage src={SIDDHI_LOGO_URL} alt="Siddhi Play" className="w-full h-full" />
                </div>
                <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
                  Siddhi Play
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl btn-3d-glass"
                  aria-label="Import local music"
                  title="Import Music"
                >
                  <FolderPlus className="w-5 h-5 text-sky-500" />
                </button>
              </div>
            </div>

            {/* Search Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = searchQuery.trim();
                if (trimmed.length >= 2 && isOnline) {
                  setOnlineSearchLoading(true);
                  void searchOnlineSongs(trimmed, onlineSearchLimit)
                    .then((tracks) => {
                      setOnlineSearchTracks(tracks);
                      setOnlineSearchError(
                        tracks.length === 0 ? `No online songs found for "${trimmed}".` : null
                      );
                    })
                    .catch(() => setOnlineSearchError('Could not search online songs right now.'))
                    .finally(() => setOnlineSearchLoading(false));
                }
              }}
              className="relative flex-1 max-w-xl"
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any Hindi, Punjabi, Bhojpuri, Haryanvi or offline song..."
                aria-label="Search online and offline music"
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-2xl glass-surface text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </form>

            {/* Desktop Secondary Quick Controls */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPlaylistModalState({ open: true, track: null })}
                className="btn-3d-glass min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-sky-500" />
                <span>Create Playlist</span>
              </button>
              {currentTrack && (
                <button
                  type="button"
                  onClick={() => setFullPlayerOpen(true)}
                  className="xl:hidden btn-3d-primary min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Disc3 className="w-4 h-4" />
                  <span>Open 3D Player</span>
                </button>
              )}
            </div>
          </header>

          {/* LIVE ONLINE SEARCH RESULTS (Visible on any tab when searching) */}
          {searchQuery.trim().length >= 2 && (
            <section className="glass-surface rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Radio className="w-5 h-5 text-sky-500 shrink-0" />
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold truncate">
                      Online Results for "{searchQuery.trim()}"
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {onlineSearchTracks.length} songs found · Tap any song to play
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-blue-600 dark:text-sky-400 hover:bg-blue-500/10 shrink-0"
                >
                  Clear
                </button>
              </div>

              {onlineSearchLoading && onlineSearchTracks.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
                  <span>Searching online music...</span>
                </div>
              ) : onlineSearchError && onlineSearchTracks.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  {onlineSearchError}
                </p>
              ) : (
                <div className="space-y-4">
                  {renderTrackList(
                    onlineSearchTracks,
                    'Type a song or artist name to stream online music.'
                  )}
                  {onlineSearchTracks.length >= 25 && onlineSearchLimit < 120 && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setOnlineSearchLimit((l) => Math.min(120, l + 60))}
                        disabled={onlineSearchLoading}
                        className="btn-3d-glass min-h-[44px] px-6 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-2"
                      >
                        {onlineSearchLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                            <span>Loading more songs...</span>
                          </>
                        ) : (
                          <span>Load More Songs</span>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* HOME TAB */}
          {activeTab === 'home' && (
            <div className="space-y-8">
              {/* Featured Hero Banner */}
              <section className="glass-surface rounded-3xl p-6 sm:p-8 relative overflow-hidden">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2 max-w-xl">
                    <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                      Siddhi Play · Offline & Online Audio
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                      Feel The Music in 3D Depth
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Import MP3, WAV, FLAC, or M4A songs from device storage, attach custom
                      gallery artwork, stream authorized URLs, and tune every frequency with the
                      live 5-band equalizer.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (currentTrack) {
                            void togglePlayPause();
                          } else if (allTracks[0]) {
                            void playTrack(allTracks[0], 0);
                          }
                        }}
                        className="btn-3d-primary min-h-[44px] px-5 py-2.5 rounded-2xl text-sm font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 fill-white" />
                            <span>Pause Playback</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-white" />
                            <span>Play Now</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-3d-glass min-h-[44px] px-4 py-2.5 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <Upload className="w-4 h-4 text-sky-500" />
                        <span>Import Music</span>
                      </button>
                    </div>
                  </div>

                  {currentTrack && (
                    <button
                      type="button"
                      onClick={() => setFullPlayerOpen(true)}
                      className="hidden sm:flex items-center gap-4 p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/60 dark:border-blue-400/20 hover:border-blue-400/50 transition-colors text-left shrink-0 max-w-xs"
                    >
                      <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 border-2 border-sky-400/40 shadow-lg">
                        <ArtworkImage
                          src={getTrackArtwork(currentTrack)}
                          fallbackSrc={currentTrack.fallbackArtworkUrl}
                          alt={currentTrack.title}
                          className={`w-full h-full ${isPlaying ? 'disc-spin' : 'disc-spin-paused'}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                          {isPlaying ? 'Playing Now' : 'Ready to Play'}
                        </p>
                        <p className="text-sm font-bold truncate">{currentTrack.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {currentTrack.artist}
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              </section>

              {/* Online Music Categories (Latest, Hindi, Punjabi, Bhojpuri, Haryanvi) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold">Online Music Channels</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tap a channel to browse and play songs with movie & album posters
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('music');
                      setMusicFilter('online');
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline min-h-[40px] px-2 whitespace-nowrap"
                  >
                    Open Online Hub ({onlineCategoryTracks.length})
                  </button>
                </div>

                {renderOnlineCategoryCards()}

                {/* Active Category Songs Preview */}
                <div className="glass-surface rounded-3xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">
                      {ONLINE_CATEGORIES.find((c) => c.id === selectedOnlineCategory)?.title}{' '}
                      Songs · {onlineCategoryTracks.length} tracks
                    </h3>
                    {onlineCategoryTracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void playTrack(onlineCategoryTracks[0], 0)}
                        className="btn-3d-primary min-h-[36px] px-3.5 py-1 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Play Top</span>
                      </button>
                    )}
                  </div>

                  {onlineCategoryLoading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
                      <span>Loading songs...</span>
                    </div>
                  ) : onlineCategoryError ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                      {onlineCategoryError}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {renderTrackList(
                        onlineCategoryTracks.slice(0, 15),
                        'No online tracks loaded yet.'
                      )}
                      {onlineCategoryTracks.length > 15 && (
                        <div className="flex justify-center pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('music');
                              setMusicFilter('online');
                            }}
                            className="btn-3d-glass min-h-[42px] px-5 py-2 rounded-2xl text-xs font-semibold"
                          >
                            View All {onlineCategoryTracks.length} Songs
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* Recently Played */}
              {recentTracks.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Recently Played</h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {recentTracks.length} tracks
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {recentTracks.slice(0, 4).map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => void playTrack(track, 0)}
                        className="glass-surface rounded-2xl p-3 text-left group hover:border-blue-400/40 transition-all"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden mb-3 relative shadow-md">
                          <ArtworkImage
                            src={getTrackArtwork(track)}
                            fallbackSrc={track.fallbackArtworkUrl}
                            alt={track.title}
                            className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <p className="text-sm font-semibold truncate">{track.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {track.artist}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Albums & Artists Preview */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Albums</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('music');
                      setMusicFilter('albums');
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline min-h-[40px] px-2"
                  >
                    View All Albums
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {albums.slice(0, 4).map((alb) => (
                    <div
                      key={alb.name}
                      className="glass-surface rounded-2xl p-3 group relative"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAlbumFilter(alb.name);
                          setSelectedArtistFilter(null);
                          setMusicFilter('all');
                          setActiveTab('music');
                        }}
                        className="w-full text-left"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden mb-3 shadow-md">
                          <ArtworkImage
                            src={alb.artwork}
                            alt={alb.name}
                            className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <p className="text-sm font-semibold truncate">{alb.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {alb.artist} · {alb.tracks.length}{' '}
                          {alb.tracks.length === 1 ? 'song' : 'songs'}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCropModalState({
                            open: true,
                            key: `album:${alb.name}`,
                            label: `Album Cover: ${alb.name}`,
                            initialUrl: alb.artwork,
                          })
                        }
                        className="absolute top-4 right-4 min-h-[36px] min-w-[36px] rounded-xl bg-slate-950/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                        aria-label={`Change cover for ${alb.name}`}
                        title="Customize album cover"
                      >
                        <ImagePlus className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* All Songs + Favorite Songs */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">All Songs</h2>
                  <div className="flex items-center gap-2">
                    {userTracks.some((t) => t.source === 'local') && (
                      <button
                        type="button"
                        disabled={posterMatching}
                        onClick={handleRefreshLocalPosters}
                        className="btn-3d-glass min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                      >
                        {posterMatching ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
                            <span>Matching Posters...</span>
                          </>
                        ) : (
                          <>
                            <ImagePlus className="w-3.5 h-3.5 text-sky-500" />
                            <span>Refresh Posters</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (searchedTracks.length > 0) {
                          setShuffle(true);
                          const pick =
                            searchedTracks[Math.floor(Math.random() * searchedTracks.length)];
                          void playTrack(pick, 0);
                        }
                      }}
                      className="btn-3d-glass min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-sky-500" />
                      <span>Shuffle All</span>
                    </button>
                  </div>
                </div>
                {renderTrackList(
                  searchedTracks,
                  'No songs match your search. Import audio files or search online songs above.'
                )}
              </section>
            </div>
          )}

          {/* MUSIC LIBRARY TAB */}
          {activeTab === 'music' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">Music Library</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {allTracks.length} songs · {userTracks.filter((t) => t.source === 'local').length}{' '}
                    device offline · {userTracks.filter((t) => t.source === 'stream').length}{' '}
                    online streams
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {userTracks.some((t) => t.source === 'local') && (
                    <button
                      type="button"
                      disabled={posterMatching}
                      onClick={handleRefreshLocalPosters}
                      className="btn-3d-glass min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                    >
                      {posterMatching ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                          <span>Matching Posters...</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-4 h-4 text-sky-500" />
                          <span>Refresh Posters</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-3d-primary min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>Import Audio</span>
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-[#0A132B] w-fit">
                {(
                  [
                    ['all', 'All Songs'],
                    ['offline', 'Offline'],
                    ['online', 'Online Streams'],
                    ['albums', 'Albums'],
                    ['artists', 'Artists'],
                  ] as [MusicFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setMusicFilter(key);
                      setSelectedAlbumFilter(null);
                      setSelectedArtistFilter(null);
                    }}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      musicFilter === key
                        ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {(selectedAlbumFilter || selectedArtistFilter) && (
                <div className="flex items-center justify-between glass-surface rounded-2xl px-4 py-2.5">
                  <p className="text-sm font-medium">
                    {selectedAlbumFilter
                      ? `Album: ${selectedAlbumFilter}`
                      : `Artist: ${selectedArtistFilter}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAlbumFilter(null);
                      setSelectedArtistFilter(null);
                    }}
                    className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-blue-600 dark:text-sky-400 hover:bg-blue-500/10"
                  >
                    Clear Filter
                  </button>
                </div>
              )}

              {musicFilter === 'online' ? (
                <div className="space-y-5">
                  {renderOnlineCategoryCards()}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold">
                        {ONLINE_CATEGORIES.find((c) => c.id === selectedOnlineCategory)?.title}{' '}
                        Online Songs
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {musicScreenTracks.length} tracks
                      </span>
                    </div>

                    {onlineCategoryLoading ? (
                      <div className="glass-surface rounded-2xl flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
                        <span>Loading online songs...</span>
                      </div>
                    ) : onlineCategoryError && musicScreenTracks.length === 0 ? (
                      <div className="glass-surface rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        {onlineCategoryError}
                      </div>
                    ) : (
                      renderTrackList(
                        musicScreenTracks,
                        'No online songs found. Try searching above or choosing another category.'
                      )
                    )}
                  </div>
                </div>
              ) : musicFilter === 'albums' && !selectedAlbumFilter ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {albums.map((alb) => (
                    <div key={alb.name} className="glass-surface rounded-2xl p-3 group relative">
                      <button
                        type="button"
                        onClick={() => setSelectedAlbumFilter(alb.name)}
                        className="w-full text-left"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden mb-3 shadow-md">
                          <ArtworkImage src={alb.artwork} alt={alb.name} className="w-full h-full" />
                        </div>
                        <p className="text-sm font-semibold truncate">{alb.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {alb.artist} · {alb.tracks.length} songs
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCropModalState({
                            open: true,
                            key: `album:${alb.name}`,
                            label: `Album Cover: ${alb.name}`,
                            initialUrl: alb.artwork,
                          })
                        }
                        className="min-h-[40px] w-full mt-2 rounded-xl btn-3d-glass text-xs font-medium inline-flex items-center justify-center gap-1.5"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-sky-500" />
                        <span>Set Cover</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : musicFilter === 'artists' && !selectedArtistFilter ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {artists.map((art) => (
                    <button
                      key={art.name}
                      type="button"
                      onClick={() => setSelectedArtistFilter(art.name)}
                      className="glass-surface rounded-2xl p-4 text-center hover:border-blue-400/40 transition-colors"
                    >
                      <div className="w-20 h-20 rounded-full overflow-hidden mx-auto mb-3 shadow-md border border-blue-400/30">
                        <ArtworkImage src={art.artwork} alt={art.name} className="w-full h-full" />
                      </div>
                      <p className="text-sm font-semibold truncate">{art.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {art.tracks.length} {art.tracks.length === 1 ? 'song' : 'songs'}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                renderTrackList(
                  musicScreenTracks,
                  'No songs found in this view.'
                )
              )}
            </div>
          )}

          {/* PLAYLISTS TAB */}
          {activeTab === 'playlists' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">Playlists</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {playlists.length} saved locally on your device
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlaylistModalState({ open: true, track: null })}
                  className="btn-3d-primary min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Playlist</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {playlists.map((pl) => {
                  const firstTrack = pl.trackIds
                    .map((id) => allTracks.find((t) => t.id === id))
                    .find(Boolean);
                  const isSelected = selectedPlaylistId === pl.id;
                  return (
                    <div
                      key={pl.id}
                      className={`glass-surface rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors ${
                        isSelected ? 'ring-2 ring-blue-500' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPlaylistId(isSelected ? null : pl.id)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                      >
                        <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 shadow-md">
                          <ArtworkImage
                            src={firstTrack ? getTrackArtwork(firstTrack) : SIDDHI_LOGO_URL}
                            alt={pl.name}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{pl.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {pl.trackIds.length} songs · {pl.description}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePlaylist(pl.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500"
                        aria-label={`Delete playlist ${pl.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {selectedPlaylistId && (() => {
                const pl = playlists.find((p) => p.id === selectedPlaylistId);
                if (!pl) return null;
                const tracksInPl = pl.trackIds
                  .map((id) => allTracks.find((t) => t.id === id))
                  .filter((t): t is Track => Boolean(t));
                return (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold">{pl.name}</h2>
                      {tracksInPl.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void playTrack(tracksInPl[0], 0)}
                          className="btn-3d-primary min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Play Playlist</span>
                        </button>
                      )}
                    </div>
                    {renderTrackList(
                      tracksInPl,
                      'This playlist is empty. Tap the + icon on any song to add it here.'
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* FAVORITES TAB */}
          {activeTab === 'favorites' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">Favorite Songs</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {favoriteTracks.length} loved tracks saved locally
                  </p>
                </div>
                {favoriteTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void playTrack(favoriteTracks[0], 0)}
                    className="btn-3d-primary min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Play Favorites</span>
                  </button>
                )}
              </div>
              {renderTrackList(
                favoriteTracks,
                'No favorite songs yet. Tap the heart icon on any song to save it here.'
              )}
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h1 className="font-display text-2xl font-bold">Settings & Sound Lab</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Equalizer, Sleep Timer, Appearance, and Offline Library Storage
                </p>
              </div>

              <EqualizerPanel eq={eq} onChange={setEq} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Sleep Timer Card */}
                <div className="glass-surface rounded-3xl p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">Sleep Timer</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                      {sleepSecondsLeft !== null
                        ? `Pausing in ${formatDuration(sleepSecondsLeft)}`
                        : 'Timer off'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSleepModalOpen(true)}
                    className="btn-3d-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap"
                  >
                    Configure
                  </button>
                </div>

                {/* Theme Card */}
                <div className="glass-surface rounded-3xl p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">Appearance</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {theme === 'dark' ? 'Dark Navy Glass' : 'Light Frost'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                    className="btn-3d-glass min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-4 h-4 text-sky-400" />
                        <span>Switch Light</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4 text-blue-600" />
                        <span>Switch Dark</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Offline Storage & Media Session Status */}
              <div className="glass-surface rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <HardDrive className="w-5 h-5 text-sky-500" />
                    <div>
                      <h3 className="text-sm font-semibold">Offline Library Storage</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Audio files and custom thumbnails are persisted in IndexedDB
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-semibold text-sky-600 dark:text-sky-400">
                    {(storageBytes / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-blue-400/15 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Imported Audio: {userTracks.filter((t) => t.source === 'local').length}</span>
                  <span>Online Streams: {userTracks.filter((t) => t.source === 'stream').length}</span>
                  <span>Custom Artworks: {Object.keys(customArtworks).length}</span>
                  <span>
                    Lock Screen Controls:{' '}
                    {'mediaSession' in navigator ? 'Supported' : 'Standard Browser'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Desktop Right Persistent 3D Player Dock */}
        <aside className="hidden xl:flex flex-col w-[380px] shrink-0 p-5 border-l border-slate-200/80 dark:border-blue-400/15 bg-white/55 dark:bg-[#070E22]/75 backdrop-blur-xl sticky top-0 h-screen overflow-y-auto">
          <PlayerDeck
            track={currentTrack}
            artworkUrl={getTrackArtwork(currentTrack)}
            engine={engine}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            errorMessage={playerError}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            shuffle={shuffle}
            repeat={repeat}
            isFavorite={currentTrack ? favorites.includes(currentTrack.id) : false}
            sleepSecondsLeft={sleepSecondsLeft}
            onTogglePlay={() => void togglePlayPause()}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={(t) => {
              engine.seek(t);
              setCurrentTime(t);
            }}
            onVolumeChange={setVolume}
            onToggleShuffle={() => setShuffle((s) => !s)}
            onCycleRepeat={() =>
              setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
            }
            onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
            onEditArtwork={() =>
              currentTrack &&
              setCropModalState({
                open: true,
                key: `track:${currentTrack.id}`,
                label: `${currentTrack.title} — ${currentTrack.artist}`,
                initialUrl: getTrackArtwork(currentTrack),
              })
            }
            onAddToPlaylist={() =>
              currentTrack && setPlaylistModalState({ open: true, track: currentTrack })
            }
            onOpenSleepTimer={() => setSleepModalOpen(true)}
          />
        </aside>
      </div>

      {/* Mobile & Tablet Fixed Bottom Dock (Mini-Player + 5-Tab Bottom Navigation) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#060C1D]/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-blue-400/18 pb-safe">
        {currentTrack && (
          <div className="flex items-center justify-between gap-2 px-3 h-12 border-b border-slate-200/60 dark:border-blue-400/12">
            <button
              type="button"
              onClick={() => setFullPlayerOpen(true)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left h-full"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-sky-400/40">
                <ArtworkImage
                  src={getTrackArtwork(currentTrack)}
                  fallbackSrc={currentTrack.fallbackArtworkUrl}
                  alt={currentTrack.title}
                  className={`w-full h-full ${isPlaying ? 'disc-spin' : 'disc-spin-paused'}`}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{currentTrack.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {currentTrack.artist}
                </p>
              </div>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-blue-600 dark:text-sky-400"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300"
                aria-label="Next song"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <nav className="grid grid-cols-5 items-center h-14" aria-label="Bottom Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight mt-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Full-Screen 3D Music Player Sheet (Mobile / Tablet / Expandable) */}
      {fullPlayerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#F2F6FC] dark:bg-[#050A18] flex flex-col justify-center p-4 sm:p-8 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Full 3D Music Player"
        >
          <div className="max-w-md w-full mx-auto glass-surface rounded-3xl p-6">
            <PlayerDeck
              track={currentTrack}
              artworkUrl={getTrackArtwork(currentTrack)}
              engine={engine}
              isPlaying={isPlaying}
              isBuffering={isBuffering}
              errorMessage={playerError}
              currentTime={currentTime}
              duration={duration}
              volume={volume}
              shuffle={shuffle}
              repeat={repeat}
              isFavorite={currentTrack ? favorites.includes(currentTrack.id) : false}
              sleepSecondsLeft={sleepSecondsLeft}
              onClose={() => setFullPlayerOpen(false)}
              onTogglePlay={() => void togglePlayPause()}
              onPrev={handlePrev}
              onNext={handleNext}
              onSeek={(t) => {
                engine.seek(t);
                setCurrentTime(t);
              }}
              onVolumeChange={setVolume}
              onToggleShuffle={() => setShuffle((s) => !s)}
              onCycleRepeat={() =>
                setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
              }
              onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
              onEditArtwork={() =>
                currentTrack &&
                setCropModalState({
                  open: true,
                  key: `track:${currentTrack.id}`,
                  label: `${currentTrack.title} — ${currentTrack.artist}`,
                  initialUrl: getTrackArtwork(currentTrack),
                })
              }
              onAddToPlaylist={() =>
                currentTrack && setPlaylistModalState({ open: true, track: currentTrack })
              }
              onOpenSleepTimer={() => setSleepModalOpen(true)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <ThumbnailCropModal
        isOpen={cropModalState.open}
        targetLabel={cropModalState.label}
        initialImageUrl={cropModalState.initialUrl}
        onClose={() => setCropModalState((s) => ({ ...s, open: false }))}
        onSave={(dataUrl) => void handleSaveCustomArtwork(dataUrl)}
      />

      <PlaylistModal
        isOpen={playlistModalState.open}
        playlists={playlists}
        targetTrack={playlistModalState.track}
        onClose={() => setPlaylistModalState({ open: false, track: null })}
        onCreatePlaylist={handleCreatePlaylist}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
      />

      <SleepTimerModal
        isOpen={sleepModalOpen}
        secondsLeft={sleepSecondsLeft}
        onClose={() => setSleepModalOpen(false)}
        onSelectMinutes={(mins) => {
          engine.setFadeGain(1);
          setSleepSecondsLeft(mins !== null ? mins * 60 : null);
          showToast(mins !== null ? `Sleep timer set for ${mins} minutes.` : 'Sleep timer off.');
        }}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className="fixed top-4 right-4 z-50 glass-surface rounded-2xl px-4 py-3 flex items-center gap-3 shadow-xl max-w-sm"
          role="status"
        >
          <span className="text-xs font-medium">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
