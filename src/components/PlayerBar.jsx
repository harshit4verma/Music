import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  Volume2,
  VolumeX,
  ListMusic,
  Maximize2,
} from 'lucide-react';
import { formatTime } from '../services/YouTubeService';

export default function PlayerBar({
  currentTrack,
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
  onToggleQueue,
  onOpenNowPlaying,
}) {
  if (!currentTrack) return null;

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="absolute bottom-16 md:bottom-4 left-3 right-3 md:left-6 md:right-6 z-40 pointer-events-none">
      <footer className="pointer-events-auto glass-elevated rounded-2xl px-3 sm:px-5 h-[72px] flex items-center justify-between gap-2 sm:gap-5 shadow-2xl shadow-black/15 relative overflow-hidden">
        {/* Top Sleek Progress Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#1D1D1F]/10 cursor-pointer group">
          <div
            className="h-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] transition-all duration-150"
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

        {/* Left: Track Artwork & Info */}
        <div
          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
          onClick={onOpenNowPlaying}
        >
          <img
            src={currentTrack.thumbnail}
            alt={currentTrack.title}
            className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-md ring-1 ring-white/15"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {currentTrack.title}
            </p>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {currentTrack.artist}
            </p>
          </div>
        </div>

        {/* Center: Playback Controls */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            onClick={onToggleShuffle}
            className={`hidden md:inline-flex p-2 rounded-full hover:bg-white/10 cursor-pointer transition-colors ${
              shuffle
                ? 'text-[#FA233B]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
            title="Shuffle"
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            onClick={onPrev}
            className="p-2 text-[var(--text-primary)] hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            title="Previous"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={onTogglePlay}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FA233B] to-[#FB5C74] text-white flex items-center justify-center shadow-lg shadow-[#FA233B]/30 hover:scale-105 transition-transform cursor-pointer"
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white ml-0.5" />
            )}
          </button>

          <button
            onClick={onNext}
            className="p-2 text-[var(--text-primary)] hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            title="Next"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={onToggleRepeat}
            className={`hidden md:inline-flex p-2 rounded-full hover:bg-white/10 cursor-pointer transition-colors ${
              repeat
                ? 'text-[#FA233B]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
            title="Repeat"
          >
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Time, Like, Volume, Queue, Expand */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <span className="hidden lg:inline text-xs text-[var(--text-secondary)] tabular-nums mr-1">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <button
            onClick={onToggleLike}
            className={`hidden sm:inline-flex p-2 rounded-full hover:bg-white/10 cursor-pointer transition-colors ${
              isLiked
                ? 'text-[#FA233B]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
            title="Like"
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FA233B]' : ''}`} />
          </button>

          <div className="hidden xl:flex items-center gap-1.5 mr-1">
            <button
              onClick={onToggleMute}
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full hover:bg-white/10 cursor-pointer"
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
              className="w-20 accent-[#FA233B] cursor-pointer"
              aria-label="Volume"
            />
          </div>

          <button
            onClick={onToggleQueue}
            className="hidden sm:inline-flex p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full hover:bg-white/20 cursor-pointer"
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            onClick={onOpenNowPlaying}
            className="p-1.5 sm:p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full hover:bg-white/20 cursor-pointer"
            title="Now Playing"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
