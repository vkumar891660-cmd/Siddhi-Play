import { useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import type { Playlist, Track } from '../types/music';

interface PlaylistModalProps {
  isOpen: boolean;
  playlists: Playlist[];
  targetTrack: Track | null;
  onClose: () => void;
  onCreatePlaylist: (name: string, description: string, initialTrackId?: string) => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
}

export function PlaylistModal({
  isOpen,
  playlists,
  targetTrack,
  onClose,
  onCreatePlaylist,
  onToggleTrackInPlaylist,
}: PlaylistModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, description.trim(), targetTrack?.id);
    setName('');
    setDescription('');
    if (!targetTrack) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Playlist Manager"
    >
      <div className="glass-surface w-full max-w-md rounded-3xl p-6 text-slate-900 dark:text-slate-100 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold truncate">
              {targetTrack ? 'Add to Playlist' : 'Create Playlist'}
            </h2>
            {targetTrack && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {targetTrack.title} · {targetTrack.artist}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
            aria-label="Close playlist modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {targetTrack && playlists.length > 0 && (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {playlists.map((pl) => {
              const hasTrack = pl.trackIds.includes(targetTrack.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onToggleTrackInPlaylist(pl.id, targetTrack.id)}
                  className={`w-full min-h-[48px] px-3.5 py-2 rounded-2xl flex items-center justify-between gap-3 border transition-colors ${
                    hasTrack
                      ? 'bg-blue-600/15 border-blue-500/40 text-blue-600 dark:text-sky-300'
                      : 'border-slate-200/80 dark:border-blue-400/15 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 text-left">
                    <ListMusic className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{pl.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {pl.trackIds.length} songs
                      </p>
                    </div>
                  </div>
                  {hasTrack && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-blue-400/15">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            New Playlist
          </p>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name (e.g. Morning Focus)"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#08122B] border border-slate-300 dark:border-blue-400/20 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#08122B] border border-slate-300 dark:border-blue-400/20 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="btn-3d-primary w-full min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {targetTrack ? 'Create & Add Song' : 'Create Playlist'}
          </button>
        </form>
      </div>
    </div>
  );
}
