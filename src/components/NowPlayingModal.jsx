import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  Volume2,
  VolumeX,
  Trash2,
  ArrowUp,
  ArrowDown,
  Music,
  Film,
  Sparkles,
} from 'lucide-react';
import { fetchRelatedTracks, formatTime } from '../services/YouTubeService';
import AnimatedMeshBackground from './AnimatedMeshBackground';

export default function NowPlayingModal({
  isOpen,
  onClose,
  theme,
  currentTrack,
  activeDisplayTrack,
  playbackMode,
  onChangePlaybackMode,
  videoAvailable,
  resolvingVersions,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  isLiked,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat,
  onToggleLike,
  queue,
  onPlayTrack,
  onRemoveFromQueue,
  onMoveQueueItem,
  onMoreLikeThis,
}) {
  const [activeTab, setActiveTab] = useState('upnext');
  const [relatedState, setRelatedState] = useState({ trackId: null, tracks: [] });

  useEffect(() => {
    if (!isOpen || !currentTrack || activeTab !== 'related') return;
    let active = true;
    fetchRelatedTracks(currentTrack)
      .then((res) => {
        if (active) {
          setRelatedState({
            trackId: currentTrack.id,
            tracks: (res.tracks || []).filter((t) => t.id !== currentTrack.id),
          });
        }
      })
      .catch(() => {
        if (active) setRelatedState({ trackId: currentTrack.id, tracks: [] });
      });
    return () => {
      active = false;
    };
  }, [isOpen, currentTrack, activeTab]);

  if (!isOpen || !currentTrack) return null;

  const shownTrack = activeDisplayTrack || currentTrack;
  const loadingRelated = activeTab === 'related' && relatedState.trackId !== currentTrack.id;
  const relatedTracks = relatedState.trackId === currentTrack.id ? relatedState.tracks : [];
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isLight = theme === 'light';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${
        isLight ? 'text-[#1D1D1F]' : 'text-white'
      }`}
    >
      {/* Animated Mesh Gradient adapted to current track artwork */}
      <AnimatedMeshBackground
        thumbnail={shownTrack.thumbnail}
        theme={theme}
        className="absolute inset-0"
      />

      {/* Soft Artwork Ambient Aura (never heavy black) */}
      <div
        className="absolute inset-0 opacity-30 blur-[85px] saturate-150 scale-125 pointer-events-none transition-all duration-700"
        style={{
          backgroundImage: `url(${shownTrack.thumbnail})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      {/* Header with Frosted Song / Video Segmented Toggle */}
      <div className="relative z-10 h-16 px-4 sm:px-8 flex items-center justify-between">
        <button
          onClick={onClose}
          className="p-2.5 rounded-full glass-elevated hover:scale-105 transition-transform cursor-pointer"
          title="Minimize Now Playing"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        {/* Song / Video Toggle */}
        <div
          className="inline-flex items-center glass-elevated p-1 rounded-full shadow-lg"
          role="tablist"
          aria-label="Playback mode"
        >
          <button
            type="button"
            onClick={() => onChangePlaybackMode('song')}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              playbackMode === 'song'
                ? 'bg-[#FA233B] text-white shadow'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            Song
          </button>
          <button
            type="button"
            disabled={!videoAvailable}
            onClick={() => videoAvailable && onChangePlaybackMode('video')}
            title={
              resolvingVersions
                ? 'Checking for official music video...'
                : videoAvailable
                  ? 'Switch to official music video'
                  : 'Official music video not available'
            }
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all ${
              !videoAvailable
                ? 'opacity-35 cursor-not-allowed'
                : playbackMode === 'video'
                  ? 'bg-[#FA233B] text-white shadow cursor-pointer'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            Video
          </button>
        </div>

        <button
          onClick={onToggleLike}
          className={`p-2.5 rounded-full glass-elevated hover:scale-105 transition-transform cursor-pointer ${
            isLiked ? 'text-[#FA233B]' : ''
          }`}
          title="Like"
        >
          <Heart className={`w-5 h-5 ${isLiked ? 'fill-[#FA233B]' : ''}`} />
        </button>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-4 pb-10 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Centered Artwork (or Video Stage in Video Mode) + Playback Controls */}
        <div className="lg:col-span-6 flex flex-col items-center">
          {playbackMode === 'video' ? (
            <div
              data-yt-slot="nowplaying-video"
              className="w-full max-w-[440px] aspect-video rounded-3xl overflow-hidden shadow-2xl ring-1 ring-white/40 bg-white/10"
            />
          ) : (
            <div
              className={`w-full max-w-[290px] sm:max-w-[350px] aspect-square rounded-3xl overflow-hidden ring-1 ring-white/40 transition-all duration-500 ease-out ${
                isPlaying
                  ? 'scale-100 shadow-[0_28px_65px_rgba(29,29,31,0.28)]'
                  : 'scale-[0.91] opacity-95 shadow-[0_14px_30px_rgba(29,29,31,0.16)]'
              }`}
            >
              <img
                src={shownTrack.thumbnail}
                alt={shownTrack.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="mt-6 w-full max-w-[380px] space-y-5">
            {/* Title & Artist */}
            <div className="text-center">
              <h2 className="text-xl sm:text-2xl font-bold truncate">{shownTrack.title}</h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] truncate mt-1">
                {shownTrack.artist}
              </p>
              {!resolvingVersions && !videoAvailable && (
                <p className="text-xs text-[var(--text-secondary)] mt-1 opacity-80">
                  Official music video unavailable — playing Song mode
                </p>
              )}
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div
                className={`relative h-1.5 rounded-full overflow-hidden cursor-pointer ${
                  isLight ? 'bg-[#1D1D1F]/15' : 'bg-white/25'
                }`}
              >
                <div
                  className="h-full bg-[#FA233B] rounded-full transition-all duration-150"
                  style={{ width: `${progressPercent}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  aria-label="Seek"
                />
              </div>
              <div className="flex justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center justify-between px-2">
              <button
                onClick={onToggleShuffle}
                className={`p-2 rounded-full hover:bg-white/20 transition-colors cursor-pointer ${
                  shuffle ? 'text-[#FA233B]' : 'text-[var(--text-secondary)]'
                }`}
                title="Shuffle"
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                onClick={onPrev}
                className="p-2.5 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
                title="Previous"
              >
                <SkipBack className="w-6 h-6 fill-current" />
              </button>

              <button
                onClick={onTogglePlay}
                className="w-14 h-14 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center shadow-xl hover:scale-105 transition-transform cursor-pointer ring-1 ring-black/5"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-[#1D1D1F]" />
                ) : (
                  <Play className="w-6 h-6 fill-[#1D1D1F] ml-0.5" />
                )}
              </button>

              <button
                onClick={onNext}
                className="p-2.5 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
                title="Next"
              >
                <SkipForward className="w-6 h-6 fill-current" />
              </button>

              <button
                onClick={onToggleRepeat}
                className={`p-2 rounded-full hover:bg-white/20 transition-colors cursor-pointer ${
                  repeat ? 'text-[#FA233B]' : 'text-[var(--text-secondary)]'
                }`}
                title="Repeat"
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            {/* Volume Slider */}
            <div className="flex items-center gap-3 px-2">
              <button
                onClick={onToggleMute}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                title={muted ? 'Unmute' : 'Mute'}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="flex-1 accent-[#FA233B] cursor-pointer"
                aria-label="Volume"
              />
            </div>

              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onMoreLikeThis?.(shownTrack);
                  }}
                  className="px-3.5 py-1.5 rounded-full glass-elevated text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text-primary)] hover:text-[#FA233B] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FA233B]" />
                  More Like This
                </button>
              </div>
              <p className="text-center text-[11px] text-[var(--text-secondary)]">
                Audio &amp; video streamed via YouTube
              </p>
          </div>
        </div>

        {/* Right: Visible Official Player (in Song Mode) + Frosted Up Next / Related */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          {playbackMode === 'song' && (
            <div className="glass-elevated rounded-2xl p-2.5 flex items-center gap-3">
              <div
                data-yt-slot="nowplaying-song"
                className="w-[180px] sm:w-[210px] aspect-video rounded-xl overflow-hidden shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#FA233B] uppercase tracking-wider">
                  Official Player
                </p>
                <p className="text-sm font-semibold truncate mt-0.5">{shownTrack.title}</p>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  {shownTrack.artist}
                </p>
              </div>
            </div>
          )}

          <div className="glass-elevated rounded-3xl overflow-hidden flex flex-col max-h-[50vh] shadow-2xl">
            <div className="flex border-b border-[var(--border-muted)]">
              <button
                onClick={() => setActiveTab('upnext')}
                className={`flex-1 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'upnext'
                    ? 'text-[var(--text-primary)] border-b-2 border-[#FA233B]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Up Next ({queue.length})
              </button>
              <button
                onClick={() => setActiveTab('related')}
                className={`flex-1 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'related'
                    ? 'text-[var(--text-primary)] border-b-2 border-[#FA233B]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Related Tracks
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-muted)]">
              {activeTab === 'upnext' ? (
                queue.length === 0 ? (
                  <p className="p-6 text-sm text-[var(--text-secondary)] text-center">
                    Queue is empty.
                  </p>
                ) : (
                  queue.map((track, idx) => {
                    const isCurrent = track.id === currentTrack.id;
                    return (
                      <div
                        key={`${track.id}-${idx}`}
                        onClick={() => onPlayTrack(track, queue)}
                        className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                          isCurrent ? 'bg-[#FA233B]/15' : 'hover:bg-white/25'
                        }`}
                      >
                        <img
                          src={track.thumbnail}
                          alt={track.title}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold truncate ${
                              isCurrent ? 'text-[#FA233B]' : ''
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            {track.artist}
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => onMoveQueueItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onMoveQueueItem(idx, 1)}
                            disabled={idx === queue.length - 1}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onRemoveFromQueue(idx)}
                            className="p-1.5 text-[var(--text-secondary)] hover:text-[#FA233B] cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : loadingRelated ? (
                <p className="p-6 text-sm text-[var(--text-secondary)] text-center">
                  Loading related tracks...
                </p>
              ) : relatedTracks.length === 0 ? (
                <p className="p-6 text-sm text-[var(--text-secondary)] text-center">
                  No related tracks available right now.
                </p>
              ) : (
                relatedTracks.map((track) => (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, relatedTracks)}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-white/25 cursor-pointer"
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{track.title}</p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {track.artist}
                      </p>
                    </div>
                    <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatTime(track.duration)}
                    </span>
                    <Play className="w-4 h-4 text-[var(--text-secondary)]" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
