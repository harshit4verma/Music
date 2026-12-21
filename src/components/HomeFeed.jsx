import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Plus,
  Heart,
  Star,
  Sparkles,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { MOODS } from '../services/YouTubeService';

function TrackCarousel({
  sectionKey,
  title,
  subtitle,
  tracks,
  nextPageToken,
  loadingMore,
  onLoadMore,
  currentTrack,
  onPlayTrack,
  onAddToQueue,
  onToggleLike,
  onMoreLikeThis,
  likedIds,
}) {
  if (!tracks || tracks.length === 0) return null;

  return (
    <section className="space-y-4">
      <div>
        {subtitle && (
          <p className="text-xs font-semibold uppercase tracking-wider text-[#FA233B]">
            {subtitle}
          </p>
        )}
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h2>
      </div>

      <div className="flex gap-5 overflow-x-auto pb-4 no-scrollbar items-start">
        {tracks.map((track) => {
          const isCurrent = currentTrack?.id === track.id;
          const isLiked = likedIds.includes(track.id);
          return (
            <div
              key={track.id}
              onClick={() => onPlayTrack(track, tracks)}
              className="group w-44 sm:w-48 shrink-0 cursor-pointer"
            >
              <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-2xl overflow-hidden bg-[var(--bg-card)] mb-3 shadow-lg shadow-black/20 group-hover:shadow-2xl group-hover:-translate-y-1 transition-all duration-300">
                <img
                  src={track.thumbnail}
                  alt={track.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-3">
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onToggleLike(track)}
                      className={`p-1.5 rounded-full bg-black/55 backdrop-blur-md hover:bg-black/75 cursor-pointer transition-transform hover:scale-105 ${
                        isLiked ? 'text-[#FA233B]' : 'text-white'
                      }`}
                      title="Like"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FA233B]' : ''}`} />
                    </button>
                    <button
                      onClick={() => onAddToQueue(track)}
                      className="p-1.5 rounded-full bg-black/55 backdrop-blur-md hover:bg-black/75 text-white cursor-pointer transition-transform hover:scale-105"
                      title="Add to queue"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    {onMoreLikeThis && (
                      <button
                        onClick={() => onMoreLikeThis(track)}
                        className="p-1.5 rounded-full bg-black/55 backdrop-blur-md hover:bg-black/75 text-white cursor-pointer transition-transform hover:scale-105"
                        title="More Like This"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <span className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md flex items-center justify-center shadow-xl">
                    <Play className="w-4 h-4 text-[#1D1D1F] fill-[#1D1D1F] ml-0.5" />
                  </span>
                </div>
              </div>
              <p
                className={`text-sm font-semibold truncate ${
                  isCurrent ? 'text-[#FA233B]' : 'text-[var(--text-primary)]'
                }`}
              >
                {track.title}
              </p>
              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                {track.artist}
              </p>
            </div>
          );
        })}

        {/* Section Pagination Card */}
        {sectionKey && nextPageToken && onLoadMore && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => onLoadMore(sectionKey, nextPageToken)}
            className="w-36 h-44 sm:h-48 shrink-0 rounded-2xl glass-panel hover:bg-white/30 flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[var(--text-primary)] transition-all cursor-pointer disabled:opacity-50"
          >
            {loadingMore ? (
              <div className="w-5 h-5 border-2 border-[#FA233B] border-t-transparent rounded-full animate-spin" />
            ) : (
              <ChevronRight className="w-6 h-6 text-[#FA233B]" />
            )}
            <span>{loadingMore ? 'Loading...' : 'Load More'}</span>
          </button>
        )}
      </div>
    </section>
  );
}

function LazySectionSentinel({ sectionMeta, loadedSection, isLoading, onVisible, children }) {
  const ref = useRef(null);

  useEffect(() => {
    if (loadedSection || isLoading) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      onVisible(sectionMeta.key);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onVisible(sectionMeta.key);
          observer.disconnect();
        }
      },
      { rootMargin: '350px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [sectionMeta.key, loadedSection, isLoading, onVisible]);

  if (loadedSection) {
    return children;
  }

  return (
    <section ref={ref} className="space-y-4">
      <div>
        {sectionMeta.subtitle && (
          <p className="text-xs font-semibold uppercase tracking-wider text-[#FA233B]">
            {sectionMeta.subtitle}
          </p>
        )}
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {sectionMeta.title}
        </h2>
      </div>
      <div className="flex gap-5 overflow-hidden pb-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="w-44 sm:w-48 shrink-0 space-y-2.5 animate-pulse">
            <div className="w-44 h-44 sm:w-48 sm:h-48 rounded-2xl glass-panel" />
            <div className="h-3.5 w-3/4 rounded-full glass-panel" />
            <div className="h-3 w-1/2 rounded-full glass-panel" />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomeFeed({
  sections,
  catalog = [],
  loadingSections = {},
  onLoadSection,
  recommendations,
  recentTracks,
  loading,
  error,
  onRetry,
  onPlayTrack,
  onAddToQueue,
  onToggleLike,
  onToggleFavouriteArtist,
  onMoreLikeThis,
  likedIds,
  favouriteArtists,
  currentTrack,
  isPlaying,
  title = 'Home',
}) {
  const [selectedMood, setSelectedMood] = useState('all');

  if (loading) {
    return (
      <div className="py-24 text-center text-[var(--text-secondary)]">
        <div className="w-9 h-9 border-2 border-[#FA233B] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        Loading music collections...
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto my-12 glass-elevated rounded-3xl p-8 text-center space-y-4 shadow-2xl">
        <AlertCircle className="w-10 h-10 text-[#FA233B] mx-auto" />
        <h2 className="text-xl font-bold text-[var(--text-primary)]">
          Music Catalog Not Connected
        </h2>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{error}</p>
        <div className="bg-[var(--bg-input)] rounded-xl p-3.5 text-left text-xs text-[var(--text-secondary)] font-mono border border-[var(--border-muted)]">
          YOUTUBE_API_KEY=your_youtube_data_api_v3_key
        </div>
        <button
          onClick={onRetry}
          className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 shadow-lg shadow-[#FA233B]/25 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Retry Connection
        </button>
      </div>
    );
  }

  const trendingIndia = sections?.trendingIndia?.tracks || [];
  const latestHindi = sections?.latestHindi?.tracks || [];
  const newReleases = sections?.newReleases?.tracks || [];

  const featuredPrimary = trendingIndia[0] || latestHindi[0];
  const featuredSecondary = latestHindi[0] || newReleases[0] || trendingIndia[1];

  const quickPicksSource =
    selectedMood === 'all'
      ? trendingIndia
      : sections?.[selectedMood]?.tracks || trendingIndia;

  const coreKeys = new Set([
    'trendingIndia',
    'globalHits',
    'latestHindi',
    'bollywood',
    'punjabi',
    'englishPop',
    'newReleases',
  ]);
  const lazyCatalog = catalog.filter((c) => !coreKeys.has(c.key));

  const handleSelectMood = (moodId) => {
    setSelectedMood(moodId);
    if (moodId !== 'all' && !sections?.[moodId] && onLoadSection) {
      onLoadSection(moodId);
    }
  };

  return (
    <div className="space-y-12 pb-36">
      {/* Page Hero Heading + Wrapped Mood Chips */}
      <div className="space-y-4 pt-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FA233B]">
            {title === 'Browse' ? 'Explore Collections' : 'Apple-Inspired Experience'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-primary)] mt-1 whitespace-nowrap">
            {title === 'Browse' ? 'Browse' : 'Listen Now'}
          </h1>
        </div>

        {/* Mood / Genre Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {MOODS.map((mood) => {
            const active = selectedMood === mood.id;
            return (
              <button
                key={mood.id}
                onClick={() => handleSelectMood(mood.id)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white shadow-md shadow-[#FA233B]/25'
                    : 'glass-panel text-[var(--text-primary)] hover:bg-white/30'
                }`}
              >
                {mood.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Featured Music Banners with Soft Gradients */}
      {(featuredPrimary || featuredSecondary) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {featuredPrimary && (
            <div
              onClick={() => onPlayTrack(featuredPrimary, trendingIndia)}
              className="group relative overflow-hidden rounded-3xl p-6 sm:p-7 cursor-pointer shadow-2xl border border-white/25 bg-gradient-to-br from-[#FA233B]/85 via-[#C026D3]/70 to-[#4F46E5]/80 text-white transition-transform duration-300 hover:-translate-y-0.5"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 relative z-10">
                <img
                  src={featuredPrimary.thumbnail}
                  alt={featuredPrimary.title}
                  className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover shadow-2xl ring-1 ring-white/25 shrink-0 group-hover:scale-105 transition-transform duration-500"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-widest bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full">
                    Featured • Trending India
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold leading-snug line-clamp-2">
                    {featuredPrimary.title}
                  </h3>
                  <p className="text-sm text-white/85 truncate">{featuredPrimary.artist}</p>
                  <div className="pt-1">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#1D1D1F] text-xs font-bold shadow-lg">
                      <Play className="w-3.5 h-3.5 fill-[#1D1D1F]" />
                      Play Now
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {featuredSecondary && (
            <div
              onClick={() =>
                onPlayTrack(
                  featuredSecondary,
                  latestHindi.length > 0 ? latestHindi : newReleases
                )
              }
              className="group relative overflow-hidden rounded-3xl p-6 sm:p-7 cursor-pointer shadow-2xl border border-white/25 bg-gradient-to-br from-[#0EA5E9]/85 via-[#6366F1]/75 to-[#EC4899]/75 text-white transition-transform duration-300 hover:-translate-y-0.5"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 relative z-10">
                <img
                  src={featuredSecondary.thumbnail}
                  alt={featuredSecondary.title}
                  className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover shadow-2xl ring-1 ring-white/25 shrink-0 group-hover:scale-105 transition-transform duration-500"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-widest bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full">
                    Spotlight • Latest Release
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold leading-snug line-clamp-2">
                    {featuredSecondary.title}
                  </h3>
                  <p className="text-sm text-white/85 truncate">{featuredSecondary.artist}</p>
                  <div className="pt-1">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#1D1D1F] text-xs font-bold shadow-lg">
                      <Play className="w-3.5 h-3.5 fill-[#1D1D1F]" />
                      Play Now
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Quick Picks Glass Grid */}
      {quickPicksSource.length > 0 && (
        <section className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FA233B]">
              Instant Station
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {selectedMood === 'all'
                ? 'Quick Picks'
                : MOODS.find((m) => m.id === selectedMood)?.label || 'Quick Picks'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {quickPicksSource.slice(0, 9).map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              const isLiked = likedIds.includes(track.id);
              const isFavArtist = favouriteArtists.includes(track.artist);
              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track, quickPicksSource)}
                  className={`group flex items-center gap-3.5 p-2.5 rounded-2xl transition-all cursor-pointer ${
                    isCurrent
                      ? 'glass-elevated ring-1 ring-[#FA233B]/40'
                      : 'glass-panel hover:scale-[1.01]'
                  }`}
                >
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 shadow-md">
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      className="w-full h-full object-cover"
                    />
                    <div
                      className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                        isCurrent && isPlaying
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <Play className="w-5 h-5 text-white fill-white" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isCurrent ? 'text-[#FA233B]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                      {track.artist}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {onMoreLikeThis && (
                      <button
                        onClick={() => onMoreLikeThis(track)}
                        className="p-1.5 rounded-full hover:bg-white/20 text-[var(--text-secondary)] hover:text-[#FA233B] cursor-pointer"
                        title="More Like This"
                      >
                        <Sparkles className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => onToggleFavouriteArtist(track.artist)}
                      className={`p-1.5 rounded-full hover:bg-white/20 cursor-pointer ${
                        isFavArtist
                          ? 'text-amber-400'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                      title={isFavArtist ? 'Favourite artist' : 'Add artist to favourites'}
                    >
                      <Star className={`w-4 h-4 ${isFavArtist ? 'fill-amber-400' : ''}`} />
                    </button>
                    <button
                      onClick={() => onToggleLike(track)}
                      className={`p-1.5 rounded-full hover:bg-white/20 cursor-pointer ${
                        isLiked
                          ? 'text-[#FA233B]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                      title={isLiked ? 'Remove from liked' : 'Like'}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#FA233B]' : ''}`} />
                    </button>
                    <button
                      onClick={() => onAddToQueue(track)}
                      className="p-1.5 rounded-full hover:bg-white/20 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="Add to queue"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Recently Played & Personalized Recommendations */}
      <TrackCarousel
        title="Recently Played"
        subtitle="Jump Back In"
        tracks={recentTracks}
        currentTrack={currentTrack}
        onPlayTrack={onPlayTrack}
        onAddToQueue={onAddToQueue}
        onToggleLike={onToggleLike}
        onMoreLikeThis={onMoreLikeThis}
        likedIds={likedIds}
      />

      <TrackCarousel
        title="Recommended for You"
        subtitle="Based on Your History & Likes"
        tracks={recommendations}
        currentTrack={currentTrack}
        onPlayTrack={onPlayTrack}
        onAddToQueue={onAddToQueue}
        onToggleLike={onToggleLike}
        onMoreLikeThis={onMoreLikeThis}
        likedIds={likedIds}
      />

      {/* Core Discovery Sections */}
      {[
        'trendingIndia',
        'globalHits',
        'latestHindi',
        'bollywood',
        'punjabi',
        'englishPop',
        'newReleases',
      ].map((key) => {
        const sec = sections?.[key];
        if (!sec) return null;
        return (
          <TrackCarousel
            key={key}
            sectionKey={key}
            title={sec.title}
            subtitle={sec.subtitle}
            tracks={sec.tracks}
            nextPageToken={sec.nextPageToken}
            loadingMore={Boolean(loadingSections[key])}
            onLoadMore={onLoadSection}
            currentTrack={currentTrack}
            onPlayTrack={onPlayTrack}
            onAddToQueue={onAddToQueue}
            onToggleLike={onToggleLike}
            onMoreLikeThis={onMoreLikeThis}
            likedIds={likedIds}
          />
        );
      })}

      {/* Lazy-Loaded Discovery Sections (Bengali, K-Pop, Indie, Hip-Hop, Classics, Workout, Devotional, Romantic, Lo-fi) */}
      {lazyCatalog.map((meta) => {
        const sec = sections?.[meta.key];
        return (
          <LazySectionSentinel
            key={meta.key}
            sectionMeta={meta}
            loadedSection={sec}
            isLoading={Boolean(loadingSections[meta.key])}
            onVisible={(k) => onLoadSection && onLoadSection(k)}
          >
            {sec && (
              <TrackCarousel
                sectionKey={meta.key}
                title={sec.title}
                subtitle={sec.subtitle}
                tracks={sec.tracks}
                nextPageToken={sec.nextPageToken}
                loadingMore={Boolean(loadingSections[meta.key])}
                onLoadMore={onLoadSection}
                currentTrack={currentTrack}
                onPlayTrack={onPlayTrack}
                onAddToQueue={onAddToQueue}
                onToggleLike={onToggleLike}
                onMoreLikeThis={onMoreLikeThis}
                likedIds={likedIds}
              />
            )}
          </LazySectionSentinel>
        );
      })}
    </div>
  );
}
