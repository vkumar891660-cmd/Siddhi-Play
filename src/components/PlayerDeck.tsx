import {
  Camera,
  ChevronDown,
  Heart,
  ListPlus,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types/music';
import type { SiddhiAudioEngine } from '../utils/audioEngine';
import { ArtworkImage } from './ArtworkImage';
import { SoundWaveVisualizer } from './SoundWaveVisualizer';
import { formatDuration } from './TrackRow';

interface PlayerDeckProps {
  track: Track | null;
  artworkUrl: string;
  engine: SiddhiAudioEngine;
  isPlaying: boolean;
  isBuffering: boolean;
  errorMessage: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  isFavorite: boolean;
  sleepSecondsLeft: number | null;
  compactHeader?: boolean;
  onClose?: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: () => void;
  onEditArtwork: () => void;
  onAddToPlaylist: () => void;
  onOpenSleepTimer: () => void;
}

export function PlayerDeck({
  track,
  artworkUrl,
  engine,
  isPlaying,
  isBuffering,
  errorMessage,
  currentTime,
  duration,
  volume,
  shuffle,
  repeat,
  isFavorite,
  sleepSecondsLeft,
  compactHeader,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onEditArtwork,
  onAddToPlaylist,
  onOpenSleepTimer,
}: PlayerDeckProps) {
  const effectiveDuration = duration > 0 ? duration : track?.duration || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div className="flex flex-col justify-between h-full">
      {onClose && (
        <div className="flex items-center justify-between gap-3 mb-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
            aria-label="Minimize player"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
          <div className="text-center min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Now Playing
            </p>
            <p className="text-xs font-semibold truncate max-w-[180px]">
              {track?.album || 'Siddhi Play'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSleepTimer}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors text-slate-500 dark:text-slate-300"
            aria-label="Sleep Timer"
            title="Sleep Timer"
          >
            <Moon className={`w-5 h-5 ${sleepSecondsLeft ? 'text-sky-400' : ''}`} />
          </button>
        </div>
      )}

      {!onClose && !compactHeader && (
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold truncate">3D Sound Stage</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {track ? `${track.album} · ${track.format || 'AUDIO'}` : 'Select a song'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSleepTimer}
            className="min-h-[44px] px-3 rounded-xl btn-3d-glass text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            title="Sleep Timer"
          >
            <Moon className={`w-4 h-4 ${sleepSecondsLeft ? 'text-sky-400' : 'text-slate-400'}`} />
            <span className="font-mono-tabular">
              {sleepSecondsLeft !== null ? formatDuration(sleepSecondsLeft) : 'Timer'}
            </span>
          </button>
        </div>
      )}

      {/* Rotating 3D Disc Artwork */}
      <div className="flex flex-col items-center my-3">
        <div className="relative group">
          {/* Ambient Electric Blue Aura */}
          <div
            className={`absolute -inset-3 rounded-full blur-2xl transition-opacity duration-500 pointer-events-none ${
              isPlaying ? 'bg-blue-500/35 opacity-100' : 'bg-blue-500/15 opacity-60'
            }`}
          />

          {/* Glass Disc Frame */}
          <div className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full p-2.5 bg-gradient-to-br from-slate-200/90 via-blue-100/70 to-slate-300/80 dark:from-[#1B336B] dark:via-[#0B1736] dark:to-[#060C1E] shadow-[0_24px_50px_-12px_rgba(14,75,205,0.55)] border border-white/60 dark:border-sky-400/25">
            <div
              className={`w-full h-full rounded-full overflow-hidden relative border-2 border-blue-400/30 ${
                isPlaying ? 'disc-spin' : 'disc-spin-paused'
              }`}
            >
              <ArtworkImage
                src={artworkUrl}
                fallbackSrc={track?.fallbackArtworkUrl}
                alt={track?.title || 'Siddhi Play Disc'}
                className="w-full h-full"
              />
              {/* Vinyl grooves subtle overlay */}
              <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/20 bg-[radial-gradient(circle,transparent_38%,rgba(3,7,18,0.22)_72%,rgba(3,7,18,0.45)_100%)]" />
              {/* Center Spindle */}
              <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#09122B] border-2 border-sky-400/50 shadow-inner flex items-center justify-center">
                <div className="w-3.5 h-3.5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.9)]" />
              </div>
            </div>

            {track && (
              <button
                type="button"
                onClick={onEditArtwork}
                className="absolute bottom-2 right-2 min-h-[44px] min-w-[44px] rounded-full btn-3d-glass flex items-center justify-center text-slate-700 dark:text-sky-300 shadow-lg"
                aria-label="Upload custom thumbnail"
                title="Change song thumbnail"
              >
                <Camera className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Song Metadata */}
        <div className="w-full text-center mt-5 px-2">
          <h3 className="text-xl font-bold tracking-tight truncate">
            {track ? track.title : 'Siddhi Play'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {track ? `${track.artist} · ${track.album}` : 'Feel The Music'}
          </p>
          {isBuffering && (
            <p className="text-xs text-sky-500 mt-1 font-medium">
              Buffering audio stream...
            </p>
          )}
          {errorMessage && (
            <p className="text-xs text-rose-500 mt-1 font-medium" role="alert">
              {errorMessage}
            </p>
          )}
        </div>
      </div>

      {/* Sound Wave Visualizer */}
      <div className="my-2 px-1">
        <SoundWaveVisualizer engine={engine} isPlaying={isPlaying} height={48} />
      </div>

      {/* Glowing Seek Bar */}
      <div className="space-y-1.5 mt-2">
        <div className="relative flex items-center">
          <input
            type="range"
            min={0}
            max={effectiveDuration || 100}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration || 100)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            disabled={!track}
            aria-label="Seek audio position"
            style={{
              background: `linear-gradient(to right, #38bdf8 0%, #2563eb ${progressPct}%, rgba(148,163,184,0.28) ${progressPct}%)`,
            }}
            className="siddhi-slider w-full rounded-full"
          />
        </div>
        <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
          <span>{formatDuration(currentTime)}</span>
          <span>{effectiveDuration > 0 ? formatDuration(effectiveDuration) : '--:--'}</span>
        </div>
      </div>

      {/* 3D Transport Controls */}
      <div className="flex items-center justify-between gap-2 my-4">
        <button
          type="button"
          onClick={onToggleShuffle}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl transition-colors ${
            shuffle
              ? 'text-blue-600 dark:text-sky-400 bg-blue-500/15'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
          aria-label="Toggle shuffle"
          title="Shuffle"
        >
          <Shuffle className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onPrev}
          disabled={!track}
          className="btn-3d-glass min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center disabled:opacity-40"
          aria-label="Previous song"
        >
          <SkipBack className="w-5 h-5 fill-current" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!track}
          className="btn-3d-primary w-16 h-16 rounded-full flex items-center justify-center text-white disabled:opacity-40"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <Pause className="w-7 h-7 fill-white" />
          ) : (
            <Play className="w-7 h-7 fill-white ml-1" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!track}
          className="btn-3d-glass min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center disabled:opacity-40"
          aria-label="Next song"
        >
          <SkipForward className="w-5 h-5 fill-current" />
        </button>

        <button
          type="button"
          onClick={onCycleRepeat}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl transition-colors ${
            repeat !== 'off'
              ? 'text-blue-600 dark:text-sky-400 bg-blue-500/15'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
          aria-label={`Repeat mode: ${repeat}`}
          title={`Repeat: ${repeat}`}
        >
          {repeat === 'one' ? (
            <Repeat1 className="w-5 h-5" />
          ) : (
            <Repeat className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Volume + Quick Track Actions */}
      <div className="flex items-center gap-3 pt-2 border-t border-slate-200/70 dark:border-blue-400/15">
        <button
          type="button"
          onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-300 hover:text-sky-400"
          aria-label={volume === 0 ? 'Unmute' : 'Mute'}
        >
          {volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          aria-label="Volume"
          style={{
            background: `linear-gradient(to right, #38bdf8 0%, #2563eb ${volume * 100}%, rgba(148,163,184,0.28) ${volume * 100}%)`,
          }}
          className="siddhi-slider flex-1 rounded-full"
        />

        {track && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleFavorite}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
              aria-label="Toggle favorite"
            >
              <Heart
                className={`w-5 h-5 ${
                  isFavorite ? 'text-sky-500 fill-sky-500' : 'text-slate-400'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onAddToPlaylist}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-sky-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
              aria-label="Add to playlist"
            >
              <ListPlus className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
