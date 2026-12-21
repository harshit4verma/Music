import React, { useState } from 'react';
import { Play, Heart, Clock, Trash2, ListMusic, Star, Pencil, Check, X, Sparkles } from 'lucide-react';
import { formatTime } from '../services/YouTubeService';

export default function LibraryView({
  likedTracks,
  recentTracks,
  favouriteArtists,
  playlists,
  selectedPlaylist,
  onSelectPlaylist,
  onPlayTrack,
  onToggleLike,
  onToggleFavouriteArtist,
  onSearchArtist,
  onRenamePlaylist,
  onRemoveTrackFromPlaylist,
  onDeletePlaylist,
  onMoreLikeThis,
}) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  if (selectedPlaylist) {
    return (
      <div className="space-y-6 pb-36 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 glass-elevated p-6 sm:p-7 rounded-3xl shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#FA233B] to-[#FB5C74] flex items-center justify-center shadow-lg shadow-[#FA233B]/25 shrink-0">
              <ListMusic className="w-9 h-9 text-white" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FA233B]">
                Playlist
              </p>
              {editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (draftName.trim()) {
                      onRenamePlaylist(selectedPlaylist.id, draftName.trim());
                    }
                    setEditingName(false);
                  }}
                  className="flex items-center gap-2 mt-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="bg-[var(--bg-input)] text-[var(--text-primary)] text-xl font-bold rounded-xl px-3 py-1 border border-[var(--border-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-full bg-[#FA233B] text-white cursor-pointer"
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="p-1.5 rounded-full glass-panel text-[var(--text-primary)] cursor-pointer"
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2 mt-1">
                  <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">
                    {selectedPlaylist.name}
                  </h1>
                  <button
                    onClick={() => {
                      setDraftName(selectedPlaylist.name);
                      setEditingName(true);
                    }}
                    className="p-1.5 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    title="Rename playlist"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              )}
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                {selectedPlaylist.tracks.length}{' '}
                {selectedPlaylist.tracks.length === 1 ? 'song' : 'songs'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {selectedPlaylist.tracks.length > 0 && (
              <button
                onClick={() =>
                  onPlayTrack(selectedPlaylist.tracks[0], selectedPlaylist.tracks)
                }
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-[#FA233B]/25 hover:opacity-95 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Play All
              </button>
            )}
            <button
              onClick={() => onDeletePlaylist(selectedPlaylist.id)}
              className="p-2.5 rounded-full glass-panel text-[var(--text-secondary)] hover:text-[#FA233B] transition-colors cursor-pointer"
              title="Delete playlist"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {selectedPlaylist.tracks.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] py-8 text-center">
            This playlist is empty. Search for songs and click &ldquo;Add to playlist&rdquo; to
            populate it.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] glass-panel rounded-3xl overflow-hidden shadow-xl">
            {selectedPlaylist.tracks.map((track) => (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, selectedPlaylist.tracks)}
                className="flex items-center gap-3.5 px-4 py-3 hover:bg-white/10 cursor-pointer"
              >
                <img
                  src={track.thumbnail}
                  alt={track.title}
                  className="w-11 h-11 rounded-xl object-cover shadow"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {track.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{track.artist}</p>
                </div>
                <span className="text-xs text-[var(--text-secondary)] mr-2 tabular-nums">
                  {formatTime(track.duration)}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveTrackFromPlaylist(selectedPlaylist.id, track.id);
                  }}
                  className="p-1.5 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[#FA233B] cursor-pointer"
                  title="Remove from playlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-36 pt-2">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#FA233B]">
          Your Collection
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-primary)] mt-1">
          Library
        </h1>
      </div>

      {/* Favourite Artists */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Favourite Artists</h2>
          <span className="text-sm text-[var(--text-secondary)]">
            ({favouriteArtists.length})
          </span>
        </div>

        {favouriteArtists.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-sm text-[var(--text-secondary)]">
            No favourite artists yet. Click the star icon on any song to save its artist and
            personalize your recommendations.
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {favouriteArtists.map((artist) => (
              <div
                key={artist}
                onClick={() => onSearchArtist(artist)}
                className="flex items-center gap-2.5 glass-elevated hover:scale-[1.02] rounded-full pl-4 pr-2 py-2 cursor-pointer transition-transform"
              >
                <span className="text-sm font-semibold text-[var(--text-primary)]">{artist}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavouriteArtist(artist);
                  }}
                  className="p-1 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[#FA233B] cursor-pointer"
                  title="Remove artist"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Liked Songs */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Heart className="w-5 h-5 text-[#FA233B] fill-[#FA233B]" />
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Liked Songs</h2>
          <span className="text-sm text-[var(--text-secondary)]">({likedTracks.length})</span>
        </div>

        {likedTracks.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-sm text-[var(--text-secondary)]">
            No liked songs yet. Tap the heart icon on any track to save it here.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] glass-panel rounded-3xl overflow-hidden shadow-xl">
            {likedTracks.map((track) => (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, likedTracks)}
                className="flex items-center gap-3.5 px-4 py-3 hover:bg-white/10 cursor-pointer"
              >
                <img
                  src={track.thumbnail}
                  alt={track.title}
                  className="w-11 h-11 rounded-xl object-cover shadow"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {track.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{track.artist}</p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLike(track);
                  }}
                  className="p-2 text-[#FA233B] hover:bg-white/10 rounded-full cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-[#FA233B]" />
                </button>
                {onMoreLikeThis && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoreLikeThis(track);
                    }}
                    className="p-2 text-[var(--text-secondary)] hover:text-[#FA233B] hover:bg-white/10 rounded-full cursor-pointer"
                    title="More Like This"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Listening History */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-[var(--text-secondary)]" />
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Listening History</h2>
        </div>

        {recentTracks.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-sm text-[var(--text-secondary)]">
            Your listening history will appear here once you play a track.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recentTracks.map((track) => (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, recentTracks)}
                className="flex items-center gap-3 p-2.5 rounded-2xl glass-panel hover:scale-[1.01] cursor-pointer transition-transform"
              >
                <img
                  src={track.thumbnail}
                  alt={track.title}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 shadow"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {track.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{track.artist}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Your Playlists */}
      <section>
        <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-4">Your Playlists</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => onSelectPlaylist(pl.id)}
              className="glass-elevated hover:scale-[1.01] rounded-2xl p-5 cursor-pointer transition-all shadow-md"
            >
              <p className="text-base font-bold text-[var(--text-primary)]">{pl.name}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
