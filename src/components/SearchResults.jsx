import React, { useState } from 'react';
import {
  Play,
  Plus,
  ListPlus,
  Heart,
  Star,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { LANGUAGES, formatTime } from '../services/YouTubeService';

const TABS = ['All', 'Songs', 'Playlists'];

export default function SearchResults({
  query,
  language,
  onLanguageChange,
  results,
  nextPageToken,
  prevPageToken,
  onPageChange,
  loading,
  error,
  onRetrySearch,
  playlists,
  likedIds,
  favouriteArtists,
  onPlayTrack,
  onAddToQueue,
  onAddToPlaylist,
  onToggleLike,
  onToggleFavouriteArtist,
  onMoreLikeThis,
}) {
  const [activeTab, setActiveTab] = useState('All');
  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState(null);

  if (!query.trim() && results.length === 0 && !loading && !error) {
    return (
      <div className="py-24 text-center space-y-3 pb-36">
        <div className="w-16 h-16 rounded-2xl glass-elevated flex items-center justify-center mx-auto text-[#FA233B]">
          <Search className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-bold text-[var(--text-primary)]">Search Music</h2>
        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
          Search by song name, artist, movie, or filter across Hindi, English, Bengali, Punjabi,
          Tamil, Telugu, and International music.
        </p>
      </div>
    );
  }

  if (loading && results.length === 0) {
    return (
      <div className="py-24 text-center text-[var(--text-secondary)]">
        <div className="w-9 h-9 border-2 border-[#FA233B] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        Searching for &ldquo;{query}&rdquo;...
      </div>
    );
  }

  if (error && results.length === 0) {
    return (
      <div className="max-w-xl mx-auto my-12 glass-elevated rounded-3xl p-8 text-center space-y-4 shadow-xl">
        <AlertCircle className="w-9 h-9 text-[#FA233B] mx-auto" />
        <h3 className="text-lg font-bold text-[var(--text-primary)]">Search Paused</h3>
        <p className="text-sm text-[var(--text-secondary)]">{error}</p>
        {onRetrySearch && (
          <button
            onClick={onRetrySearch}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Retry Search
          </button>
        )}
      </div>
    );
  }

  const topResult = results[0];

  return (
    <div className="space-y-8 pb-36 pt-2">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#FA233B]">
          Search Results
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mt-1">
          {query ? `“${query}”` : 'Search'}
        </h1>
      </div>

      {/* Inline graceful 429 / error banner when previous results are still shown */}
      {error && results.length > 0 && (
        <div className="glass-elevated border-amber-500/40 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5 text-amber-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetrySearch && (
            <button
              onClick={onRetrySearch}
              className="px-3.5 py-1.5 rounded-full bg-[#FA233B] text-white text-xs font-semibold hover:opacity-90 shrink-0 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Category & Language Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab
                  ? 'bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white shadow-md shadow-[#FA233B]/20'
                  : 'glass-panel text-[var(--text-primary)] hover:bg-white/15'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              onClick={() => onLanguageChange(lang)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                language === lang
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow'
                  : 'glass-panel text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {/* Top Result Featured Card */}
      {topResult && activeTab !== 'Playlists' && (
        <section>
          <h2 className="text-xl font-bold text-[var(--text-primary)] mb-3">Top Result</h2>
          <div
            onClick={() => onPlayTrack(topResult, results)}
            className="glass-elevated hover:scale-[1.01] transition-all rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5 cursor-pointer max-w-2xl shadow-xl"
          >
            <img
              src={topResult.thumbnail}
              alt={topResult.title}
              className="w-24 h-24 rounded-2xl object-cover shrink-0 shadow-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xl font-bold text-[var(--text-primary)] truncate">
                {topResult.title}
              </p>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Song • {topResult.artist} • {formatTime(topResult.duration)}
              </p>
              <div className="flex items-center gap-3 mt-4" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => onPlayTrack(topResult, results)}
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-sm font-semibold flex items-center gap-2 shadow-md shadow-[#FA233B]/25 hover:opacity-95 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Play
                </button>
                <button
                  onClick={() => onAddToQueue(topResult)}
                  className="px-4 py-2 rounded-full glass-panel text-[var(--text-primary)] text-sm font-medium flex items-center gap-2 hover:bg-white/15 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add to Queue
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* User Playlists Tab */}
      {activeTab === 'Playlists' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => pl.tracks[0] && onPlayTrack(pl.tracks[0], pl.tracks)}
              className="glass-elevated hover:scale-[1.01] rounded-2xl p-5 cursor-pointer transition-all shadow-md"
            >
              <p className="text-base font-bold text-[var(--text-primary)]">{pl.name}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Songs List */}
      {activeTab !== 'Playlists' && (
        <section>
          <h2 className="text-xl font-bold text-[var(--text-primary)] mb-3">Songs</h2>

          {results.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-8">
              No music tracks matched &ldquo;{query}&rdquo;. Try another query or language.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] glass-panel rounded-3xl overflow-hidden shadow-xl">
              {results.map((track) => {
                const isLiked = likedIds.includes(track.id);
                const isFavArtist = favouriteArtists.includes(track.artist);
                return (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, results)}
                    className="group flex items-center gap-3.5 px-4 py-3 hover:bg-white/10 transition-colors cursor-pointer relative"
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
                      <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                        {track.artist}
                      </p>
                    </div>
                    <span className="hidden sm:inline text-xs text-[var(--text-secondary)] mr-2 tabular-nums">
                      {formatTime(track.duration)}
                    </span>

                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => onToggleFavouriteArtist(track.artist)}
                        className={`p-2 rounded-full hover:bg-white/10 cursor-pointer ${
                          isFavArtist
                            ? 'text-amber-400'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                        title="Favourite artist"
                      >
                        <Star className={`w-4 h-4 ${isFavArtist ? 'fill-amber-400' : ''}`} />
                      </button>
                      {onMoreLikeThis && (
                        <button
                          onClick={() => onMoreLikeThis(track)}
                          className="p-2 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[#FA233B] cursor-pointer"
                          title="More Like This"
                        >
                          <Sparkles className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => onToggleLike(track)}
                        className={`p-2 rounded-full hover:bg-white/10 cursor-pointer ${
                          isLiked
                            ? 'text-[#FA233B]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                        title="Like"
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FA233B]' : ''}`} />
                      </button>
                      <button
                        onClick={() => onAddToQueue(track)}
                        className="p-2 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        title="Add to queue"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <div className="relative">
                        <button
                          onClick={() =>
                            setPlaylistMenuTrackId(
                              playlistMenuTrackId === track.id ? null : track.id
                            )
                          }
                          className="p-2 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                          title="Add to playlist"
                        >
                          <ListPlus className="w-4 h-4" />
                        </button>
                        {playlistMenuTrackId === track.id && (
                          <div className="absolute right-0 mt-1 w-48 glass-elevated rounded-2xl shadow-2xl z-30 py-1.5">
                            <p className="px-3 py-1 text-xs text-[var(--text-secondary)] font-semibold">
                              Add to playlist
                            </p>
                            {playlists.map((pl) => (
                              <button
                                key={pl.id}
                                onClick={() => {
                                  onAddToPlaylist(pl.id, track);
                                  setPlaylistMenuTrackId(null);
                                }}
                                className="w-full text-left px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[#FA233B]/15 truncate cursor-pointer"
                              >
                                {pl.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {(prevPageToken || nextPageToken) && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                disabled={!prevPageToken}
                onClick={() => onPageChange(prevPageToken)}
                className="px-4 py-2 rounded-full glass-panel hover:bg-white/15 disabled:opacity-40 text-sm text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <button
                disabled={!nextPageToken}
                onClick={() => onPageChange(nextPageToken)}
                className="px-4 py-2 rounded-full glass-panel hover:bg-white/15 disabled:opacity-40 text-sm text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
