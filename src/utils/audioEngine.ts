import type { EqualizerSettings, Track } from '../types/music';
import { getTrackAudioBlob } from './storage';
import { getSynthTrackBlobUrl } from './synthTracks';

const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000];

export class SiddhiAudioEngine {
  private webAudioEl: HTMLAudioElement;
  private directEl: HTMLAudioElement;
  private activeMode: 'webaudio' | 'direct' = 'webaudio';

  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private bassFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private currentBlobUrl: string | null = null;
  private webAudioConnected = false;

  private listeners: {
    timeupdate: Set<() => void>;
    durationchange: Set<() => void>;
    ended: Set<() => void>;
    waiting: Set<() => void>;
    playing: Set<() => void>;
    pause: Set<() => void>;
  } = {
    timeupdate: new Set(),
    durationchange: new Set(),
    ended: new Set(),
    waiting: new Set(),
    playing: new Set(),
    pause: new Set(),
  };

  constructor() {
    this.webAudioEl = new Audio();
    this.webAudioEl.preload = 'metadata';
    this.webAudioEl.crossOrigin = 'anonymous';

    this.directEl = new Audio();
    this.directEl.preload = 'metadata';

    this.bindInternalEvents(this.webAudioEl, 'webaudio');
    this.bindInternalEvents(this.directEl, 'direct');
  }

  private bindInternalEvents(el: HTMLAudioElement, mode: 'webaudio' | 'direct') {
    const emit = (type: keyof typeof this.listeners) => {
      if (this.activeMode !== mode) return;
      this.listeners[type].forEach((fn) => fn());
    };
    el.addEventListener('timeupdate', () => emit('timeupdate'));
    el.addEventListener('durationchange', () => emit('durationchange'));
    el.addEventListener('ended', () => emit('ended'));
    el.addEventListener('waiting', () => emit('waiting'));
    el.addEventListener('playing', () => emit('playing'));
    el.addEventListener('pause', () => emit('pause'));
  }

  subscribe(
    event: keyof typeof this.listeners,
    handler: () => void
  ): () => void {
    this.listeners[event].add(handler);
    return () => {
      this.listeners[event].delete(handler);
    };
  }

  get element(): HTMLAudioElement {
    return this.activeMode === 'webaudio' ? this.webAudioEl : this.directEl;
  }

  get isAnalyserReady(): boolean {
    return (
      this.activeMode === 'webaudio' &&
      this.webAudioConnected &&
      this.analyser !== null
    );
  }

  private ensureAudioGraph() {
    if (this.webAudioConnected) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }

      if (!this.sourceNode) {
        this.sourceNode = this.audioCtx.createMediaElementSource(this.webAudioEl);

        this.filters = EQ_FREQUENCIES.map((freq, idx) => {
          const filter = this.audioCtx!.createBiquadFilter();
          filter.type =
            idx === 0
              ? 'lowshelf'
              : idx === EQ_FREQUENCIES.length - 1
              ? 'highshelf'
              : 'peaking';
          filter.frequency.value = freq;
          filter.Q.value = 1.1;
          filter.gain.value = 0;
          return filter;
        });

        this.bassFilter = this.audioCtx.createBiquadFilter();
        this.bassFilter.type = 'lowshelf';
        this.bassFilter.frequency.value = 95;
        this.bassFilter.gain.value = 0;

        this.trebleFilter = this.audioCtx.createBiquadFilter();
        this.trebleFilter.type = 'highshelf';
        this.trebleFilter.frequency.value = 8500;
        this.trebleFilter.gain.value = 0;

        this.gainNode = this.audioCtx.createGain();
        this.gainNode.gain.value = 1;

        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.78;

        let node: AudioNode = this.sourceNode;
        for (const f of this.filters) {
          node.connect(f);
          node = f;
        }
        node.connect(this.bassFilter);
        this.bassFilter.connect(this.trebleFilter);
        this.trebleFilter.connect(this.gainNode);
        this.gainNode.connect(this.analyser);
        this.analyser.connect(this.audioCtx.destination);

        this.webAudioConnected = true;
      }
    } catch {
      // Fallback handled cleanly
    }
  }

  applyEqualizer(eq: EqualizerSettings) {
    if (!this.webAudioConnected) return;
    const active = eq.enabled;
    this.filters.forEach((f, idx) => {
      f.gain.value = active ? eq.bands[idx] ?? 0 : 0;
    });
    if (this.bassFilter) {
      this.bassFilter.gain.value = active ? eq.bassBoost : 0;
    }
    if (this.trebleFilter) {
      this.trebleFilter.gain.value = active ? eq.trebleBoost : 0;
    }
  }

  setVolume(volume: number) {
    const clamped = Math.max(0, Math.min(1, volume));
    this.webAudioEl.volume = clamped;
    this.directEl.volume = clamped;
    if (this.gainNode) {
      this.gainNode.gain.value = 1;
    }
  }

  setFadeGain(multiplier: number) {
    const clamped = Math.max(0, Math.min(1, multiplier));
    if (this.activeMode === 'webaudio' && this.gainNode) {
      this.gainNode.gain.value = clamped;
    } else {
      this.directEl.volume = this.webAudioEl.volume * clamped;
    }
  }

  async loadTrack(
    track: Track,
    startPosition = 0
  ): Promise<{ ok: boolean; error?: string }> {
    this.webAudioEl.pause();
    this.directEl.pause();

    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }

    let src = '';
    if (track.source === 'builtin') {
      src = getSynthTrackBlobUrl(track.synthPreset ?? 0);
      this.activeMode = 'webaudio';
    } else if (track.source === 'local') {
      const blob = await getTrackAudioBlob(track.id);
      if (!blob) {
        return { ok: false, error: 'Offline audio file missing from local storage.' };
      }
      this.currentBlobUrl = URL.createObjectURL(blob);
      src = this.currentBlobUrl;
      this.activeMode = 'webaudio';
    } else if (track.source === 'stream') {
      if (!track.streamUrl) {
        return { ok: false, error: 'Stream URL is empty.' };
      }
      src = track.streamUrl;
      // Use directEl for external online streams so cross-origin audio without CORS headers always outputs sound
      this.activeMode = 'direct';
    }

    const targetEl = this.element;

    return await new Promise((resolve) => {
      let settled = false;

      const cleanup = () => {
        targetEl.removeEventListener('canplay', onReady);
        targetEl.removeEventListener('loadedmetadata', onReady);
        targetEl.removeEventListener('error', onError);
      };

      const onReady = () => {
        if (settled) return;
        settled = true;
        cleanup();
        if (
          startPosition > 0 &&
          Number.isFinite(targetEl.duration) &&
          startPosition < targetEl.duration
        ) {
          targetEl.currentTime = startPosition;
        }
        resolve({ ok: true });
      };

      const onError = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({
          ok: false,
          error:
            track.source === 'stream'
              ? 'Unable to load online audio stream. Check internet connection or link.'
              : 'Unsupported or corrupted audio file.',
        });
      };

      targetEl.addEventListener('canplay', onReady);
      targetEl.addEventListener('loadedmetadata', onReady);
      targetEl.addEventListener('error', onError);
      targetEl.src = src;
      targetEl.load();
    });
  }

  async play(): Promise<void> {
    if (this.activeMode === 'webaudio') {
      this.ensureAudioGraph();
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
    }
    await this.element.play();
  }

  pause() {
    this.webAudioEl.pause();
    this.directEl.pause();
  }

  seek(seconds: number) {
    const el = this.element;
    if (!Number.isFinite(el.duration)) return;
    el.currentTime = Math.max(0, Math.min(el.duration, seconds));
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (this.activeMode !== 'webaudio' || !this.analyser || !this.webAudioConnected) {
      return false;
    }
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  updateMediaSession(
    track: Track,
    artwork: string,
    handlers: {
      onPlay: () => void;
      onPause: () => void;
      onPrev: () => void;
      onNext: () => void;
      onSeek: (time: number) => void;
    }
  ) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: [{ src: artwork, sizes: '512x512', type: 'image/jpeg' }],
      });
      navigator.mediaSession.setActionHandler('play', handlers.onPlay);
      navigator.mediaSession.setActionHandler('pause', handlers.onPause);
      navigator.mediaSession.setActionHandler('previoustrack', handlers.onPrev);
      navigator.mediaSession.setActionHandler('nexttrack', handlers.onNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          handlers.onSeek(details.seekTime);
        }
      });
    } catch {
      // Ignore browser restrictions
    }
  }
}
