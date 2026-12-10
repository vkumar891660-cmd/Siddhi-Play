import { Heart, Image, ListPlus, Pause, Play, Trash2 } from 'lucide-react';
import type { Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface TrackRowProps {
  track: Track;
  artworkUrl: string;
  isCurrent: boolean;
  isPlaying: boolean;
  isFavorite: boolean;
  onPlayPause: () => void;
  onToggleFavorite: () => void;
  onEditArtwork: () => void;
  onAddToPlaylist: () => void;
  onDelete?: () => void;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function TrackRow({
  track,
  artworkUrl,
  isCurrent,
  isPlaying,
  isFavorite,
  onPlayPause,
  onToggleFavorite,
  onEditArtwork,
  onAddToPlaylist,
  onDelete,
}: TrackRowProps) {
  const sourceLabel =
    track.source === 'stream' ? 'Online' : track.source === 'local' ? 'Device' : 'Offline';

  return (
    <div
      className={`group flex items-center gap-3 px-3 py-2 rounded-2xl transition-colors border ${
        isCurrent
          ? 'bg-blue-600/12 dark:bg-blue-500/15 border-blue-500/35'
          : 'border-transparent hover:bg-slate-200/60 dark:hover:bg-slate-800/45'
      }`}
    >
      <button
        type="button"
        onClick={onPlayPause}
        className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
      >
        <ArtworkImage
          src={artworkUrl}
          fallbackSrc={track.fallbackArtworkUrl}
          alt={track.title}
          className="w-full h-full"
        />
        <div
          className={`absolute inset-0 flex items-center justify-center bg-slate-950/50 transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-5 h-5 text-white fill-white" />
          ) : (
            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={onPlayPause}
        className="flex-1 min-w-0 text-left py-1 focus-visible:outline-none"
      >
        <p
          className={`text-sm font-semibold truncate ${
            isCurrent ? 'text-blue-600 dark:text-sky-400' : ''
          }`}
        >
          {track.title}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
          <span>{track.artist}</span>
          <span aria-hidden="true"> · </span>
          <span>{track.album}</span>
          <span aria-hidden="true"> · </span>
          <span>{track.format || 'AUDIO'}</span>
          <span aria-hidden="true"> · </span>
          <span>{sourceLabel}</span>
        </p>
      </button>

      <div className="flex items-center gap-0.5 shrink-0">
        <span className="hidden sm:inline-block font-mono-tabular text-xs text-slate-500 dark:text-slate-400 mr-2">
          {track.duration > 0 ? formatDuration(track.duration) : 'LIVE'}
        </span>

        <button
          type="button"
          onClick={onToggleFavorite}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Heart
            className={`w-4 h-4 ${
              isFavorite ? 'text-sky-500 fill-sky-500' : 'text-slate-400'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={onEditArtwork}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-sky-500 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
          aria-label={`Set custom thumbnail for ${track.title}`}
          title="Custom Thumbnail"
        >
          <Image className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onAddToPlaylist}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-sky-500 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
          aria-label={`Add ${track.title} to playlist`}
          title="Add to Playlist"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
            aria-label={`Delete ${track.title}`}
            title="Remove Track"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
