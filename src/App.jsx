import React, { useState, useEffect, useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import HomeFeed from './components/HomeFeed';
import SearchResults from './components/SearchResults';
import LibraryView from './components/LibraryView';
import PlayerBar from './components/PlayerBar';
import NowPlayingModal from './components/NowPlayingModal';
import AuthModal from './components/AuthModal';
import AnimatedMeshBackground from './components/AnimatedMeshBackground';
import {
  checkBackendHealth,
  searchMusic,
  fetchHomeSections,
  fetchDiscoverySection,
  fetchMoreLikeThis,
  fetchRecommendations,
  hydrateTracksByIds,
  fetchTrackVersions,
} from './services/YouTubeService';
import {
  subscribeAuth,
  logoutUser,
  loadUserPreferences,
  saveUserPreferences,
} from './services/firebaseService';
import { X, Trash2, Home, LayoutGrid, Library, Search, Sparkles, Play, Plus } from 'lucide-react';

const STORAGE_KEYS = {
  LIKED_IDS: 'ytm_liked_video_ids',
  RECENT_IDS: 'ytm_recent_video_ids',
  FAV_ARTISTS: 'ytm_favourite_artists',
  PLAYLISTS: 'ytm_playlists_v2',
  THEME: 'ytm_theme_v2',
};

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState(() => loadStorage(STORAGE_KEYS.THEME, 'light'));
  const [activeView, setActiveView] = useState('home'); // home | browse | library | search | playlist
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(theme));
    document.documentElement.classList.toggle('theme-dark', theme === 'dark');
  }, [theme]);

  // Clear outdated Service Worker / PWA caches if any exist
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const reg of regs) reg.unregister();
      }).catch(() => {});
    }
    if ('caches' in window) {
      caches.keys().then((keys) => {
        for (const k of keys) caches.delete(k);
      }).catch(() => {});
    }
  }, []);

  // Backend health & home sections
  const [backendStatus, setBackendStatus] = useState({ configured: false, quota: null });
  const [homeSections, setHomeSections] = useState(null);
  const [homeCatalog, setHomeCatalog] = useState([]);
  const [loadingSections, setLoadingSections] = useState({});
  const inFlightSectionsRef = useRef(new Set());
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState('');
  const [recommendations, setRecommendations] = useState([]);

  // More Like This state
  const [moreLikeThisState, setMoreLikeThisState] = useState({
    open: false,
    seedTrack: null,
    tracks: [],
    nextPageToken: null,
    loading: false,
    error: '',
  });

  // Search state with debouncing, language filter & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLanguage, setSearchLanguage] = useState('All');
  const [searchResults, setSearchResults] = useState([]);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [prevPageToken, setPrevPageToken] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Auth & User Preferences (video IDs only for YouTube API retention compliance)
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [likedVideoIds, setLikedVideoIds] = useState(() =>
    loadStorage(STORAGE_KEYS.LIKED_IDS, [])
  );
  const [recentVideoIds, setRecentVideoIds] = useState(() =>
    loadStorage(STORAGE_KEYS.RECENT_IDS, [])
  );
  const [favouriteArtists, setFavouriteArtists] = useState(() =>
    loadStorage(STORAGE_KEYS.FAV_ARTISTS, [])
  );
  const [rawPlaylists, setRawPlaylists] = useState(() =>
    loadStorage(STORAGE_KEYS.PLAYLISTS, [
      { id: 'pl-1', name: 'Favorites Mix', videoIds: [] },
      { id: 'pl-2', name: 'Late Night Focus', videoIds: [] },
    ])
  );

  // Hydrated track cache in memory (never stored permanently)
  const [trackMap, setTrackMap] = useState({});

  // New Playlist Modal
  const [showNewPlaylistModal, setShowNewPlaylistModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // Player state
  const [queue, setQueue] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [playbackMode, setPlaybackMode] = useState('song'); // 'song' (default) | 'video'
  const [trackVersionsMap, setTrackVersionsMap] = useState({});
  const [resolvingTrackId, setResolvingTrackId] = useState(null);

  // YouTube IFrame Player refs & request deduplication refs
  const ytPlayerRef = useRef(null);
  const ytReadyRef = useRef(false);
  const pendingVideoRef = useRef(null);
  const [embedError, setEmbedError] = useState(null);
  const isPlayingRef = useRef(false);
  const versionsRequestedRef = useRef(new Set());
  const trackVersionsRef = useRef({});

  const trackMapRef = useRef({});
  const hydratedRequestedRef = useRef(new Set());
  const lastRecKeyRef = useRef('');
  const searchAbortRef = useRef(null);
  const lastSearchKeyRef = useRef('');

  // Helper to cache track metadata transiently in React state
  const registerTracks = useCallback((tracks = []) => {
    if (!tracks || tracks.length === 0) return;
    setTrackMap((prev) => {
      const next = { ...prev };
      for (const t of tracks) {
        if (t?.id) next[t.id] = t;
      }
      trackMapRef.current = next;
      return next;
    });
  }, []);

  // Load Home & Backend Health
  const [reloadNonce, setReloadNonce] = useState(0);
  const loadHomeData = useCallback(() => {
    setHomeLoading(true);
    setHomeError('');
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await checkBackendHealth();
        if (!active) return;
        setBackendStatus(health);
        if (!health.configured) {
          setHomeError(
            'YOUTUBE_API_KEY is not set in the backend .env file. Add your YouTube Data API v3 key to load real-time music.'
          );
          setHomeLoading(false);
          return;
        }

        const res = await fetchHomeSections();
        if (!active) return;
        setHomeSections(res.sections || {});
        setHomeCatalog(res.catalog || []);
        if (res.quota) {
          setBackendStatus((prev) => ({ ...prev, quota: res.quota }));
        }

        const allTracks = Object.values(res.sections || {}).flatMap((s) => s.tracks || []);
        registerTracks(allTracks);

        if (allTracks.length > 0) {
          setQueue((prevQ) =>
            prevQ.length > 0 ? prevQ : res.sections?.trendingIndia?.tracks || allTracks.slice(0, 12)
          );
          setCurrentTrack((prevT) => prevT || allTracks[0]);
          setDuration((prevD) => (prevD > 0 ? prevD : allTracks[0].duration || 210));
        }
      } catch (err) {
        if (active) setHomeError(err.message || 'Failed to connect to YouTube Music backend.');
      } finally {
        if (active) setHomeLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadNonce, registerTracks]);

  // Hydrate stored video IDs (liked, recent, playlists) from backend API without looping on trackMap
  useEffect(() => {
    if (!backendStatus.configured) return;
    const allStoredIds = Array.from(
      new Set([
        ...likedVideoIds,
        ...recentVideoIds,
        ...rawPlaylists.flatMap((pl) => pl.videoIds || []),
      ])
    ).filter((id) => !trackMapRef.current[id] && !hydratedRequestedRef.current.has(id));

    if (allStoredIds.length === 0) return;
    const batch = allStoredIds.slice(0, 50);
    for (const id of batch) hydratedRequestedRef.current.add(id);

    hydrateTracksByIds(batch)
      .then((res) => registerTracks(res.tracks || []))
      .catch(() => {
        for (const id of batch) hydratedRequestedRef.current.delete(id);
      });
  }, [backendStatus.configured, likedVideoIds, recentVideoIds, rawPlaylists, registerTracks]);

  // Personalized recommendations based on favourite artists, liked songs & local listening history
  useEffect(() => {
    if (!backendStatus.configured) return;
    const recentTitles = recentVideoIds
      .map((id) => trackMapRef.current[id]?.title)
      .filter(Boolean)
      .slice(0, 3);
    const likedTitles = likedVideoIds
      .map((id) => trackMapRef.current[id]?.title)
      .filter(Boolean)
      .slice(0, 3);
    const likedArtists = likedVideoIds
      .map((id) => trackMapRef.current[id]?.artist)
      .filter(Boolean);
    const combinedArtists = Array.from(new Set([...favouriteArtists, ...likedArtists])).slice(0, 4);

    const recKey = `${combinedArtists.join(',')}|${likedTitles.join(',')}|${recentTitles.join(',')}`;
    if (recKey === lastRecKeyRef.current) return;
    lastRecKeyRef.current = recKey;

    fetchRecommendations({
      artists: combinedArtists,
      likedTitles,
      recentTitles,
      excludeIds: [...recentVideoIds.slice(0, 10), ...likedVideoIds.slice(0, 10)],
    })
      .then((res) => {
        const tracks = res.tracks || [];
        registerTracks(tracks);
        setRecommendations(tracks);
      })
      .catch(() => {
        lastRecKeyRef.current = '';
      });
  }, [backendStatus.configured, favouriteArtists, likedVideoIds, recentVideoIds, registerTracks]);

  // Lazy load or paginate a discovery section (deduplicating across sections)
  const handleLoadSection = useCallback(
    async (sectionKey, pageToken = '') => {
      if (!backendStatus.configured || !sectionKey) return;
      const lockKey = `${sectionKey}:${pageToken}`;
      if (inFlightSectionsRef.current.has(lockKey)) return;
      inFlightSectionsRef.current.add(lockKey);

      setLoadingSections((prev) => ({ ...prev, [sectionKey]: true }));
      try {
        const existingIds = Object.values(homeSections || {})
          .flatMap((s) => (s?.tracks || []).map((t) => t.id))
          .filter(Boolean);

        const res = await fetchDiscoverySection({
          sectionKey,
          pageToken,
          excludeIds: existingIds,
        });

        const newTracks = res.tracks || [];
        registerTracks(newTracks);

        setHomeSections((prev) => {
          const current = prev?.[sectionKey];
          const existingSectionIds = new Set((current?.tracks || []).map((t) => t.id));
          const mergedTracks = pageToken
            ? [
                ...(current?.tracks || []),
                ...newTracks.filter((t) => !existingSectionIds.has(t.id)),
              ]
            : newTracks;
          return {
            ...(prev || {}),
            [sectionKey]: {
              key: sectionKey,
              title: res.title || current?.title || sectionKey,
              subtitle: res.subtitle || current?.subtitle || '',
              tracks: mergedTracks,
              nextPageToken: res.nextPageToken || null,
            },
          };
        });

        if (res.quota) {
          setBackendStatus((prev) => ({ ...prev, quota: res.quota }));
        }
      } catch {
        // leave section unloaded or retryable
      } finally {
        inFlightSectionsRef.current.delete(lockKey);
        setLoadingSections((prev) => ({ ...prev, [sectionKey]: false }));
      }
    },
    [backendStatus.configured, homeSections, registerTracks]
  );

  // Open or paginate "More Like This"
  const openMoreLikeThis = useCallback(
    async (track, pageToken = '') => {
      if (!track?.id) return;
      setMoreLikeThisState((prev) => ({
        open: true,
        seedTrack: track,
        tracks: pageToken ? prev.tracks : [],
        nextPageToken: pageToken ? prev.nextPageToken : null,
        loading: true,
        error: '',
      }));

      try {
        const res = await fetchMoreLikeThis({ track, pageToken });
        const incoming = res.tracks || [];
        registerTracks(incoming);

        setMoreLikeThisState((prev) => {
          const seen = new Set(pageToken ? prev.tracks.map((t) => t.id) : []);
          const merged = pageToken
            ? [...prev.tracks, ...incoming.filter((t) => !seen.has(t.id))]
            : incoming;
          return {
            open: true,
            seedTrack: track,
            tracks: merged,
            nextPageToken: res.nextPageToken || null,
            loading: false,
            error: '',
          };
        });
      } catch (err) {
        setMoreLikeThisState((prev) => ({
          ...prev,
          loading: false,
          error: err.message || 'Failed to load similar tracks.',
        }));
      }
    },
    [registerTracks]
  );

  // Firebase Auth subscription & Firestore load
  useEffect(() => {
    return subscribeAuth(async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const prefs = await loadUserPreferences(firebaseUser.uid);
          if (prefs) {
            if (Array.isArray(prefs.likedVideoIds)) setLikedVideoIds(prefs.likedVideoIds);
            if (Array.isArray(prefs.recentVideoIds)) setRecentVideoIds(prefs.recentVideoIds);
            if (Array.isArray(prefs.favouriteArtists)) setFavouriteArtists(prefs.favouriteArtists);
            if (Array.isArray(prefs.playlists)) setRawPlaylists(prefs.playlists);
          }
        } catch (err) {
          console.warn('Firestore load failed:', err);
        }
      }
    });
  }, []);

  // Persist video IDs & preferences to localStorage + Firestore
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LIKED_IDS, JSON.stringify(likedVideoIds));
    localStorage.setItem(STORAGE_KEYS.RECENT_IDS, JSON.stringify(recentVideoIds));
    localStorage.setItem(STORAGE_KEYS.FAV_ARTISTS, JSON.stringify(favouriteArtists));
    localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(rawPlaylists));

    if (user) {
      saveUserPreferences(user.uid, {
        likedVideoIds,
        recentVideoIds,
        favouriteArtists,
        playlists: rawPlaylists,
      }).catch(() => {});
    }
  }, [user, likedVideoIds, recentVideoIds, favouriteArtists, rawPlaylists]);

  // Execute search with deduplication, request cancellation, and graceful 429 handling
  const executeSearch = useCallback(
    async (q, lang = searchLanguage, pageToken = '', { force = false } = {}) => {
      const trimmed = q.trim();
      if (!trimmed) return;

      const searchKey = `${trimmed.toLowerCase()}|${lang}|${pageToken}`;
      if (!force && searchKey === lastSearchKeyRef.current) {
        return;
      }
      lastSearchKeyRef.current = searchKey;

      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
      const controller = new AbortController();
      searchAbortRef.current = controller;

      setActiveView('search');
      setSearchLoading(true);
      setSearchError('');
      try {
        const res = await searchMusic({
          query: trimmed,
          language: lang,
          pageToken,
          maxResults: 12,
          signal: controller.signal,
        });
        const tracks = res.tracks || [];
        registerTracks(tracks);
        setSearchResults(tracks);
        setNextPageToken(res.nextPageToken || null);
        setPrevPageToken(res.prevPageToken || null);
        if (res.quota) {
          setBackendStatus((prev) => ({ ...prev, quota: res.quota }));
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        lastSearchKeyRef.current = '';
        if (err.status === 429) {
          const wait = err.retryAfterSeconds || 15;
          setSearchError(
            err.code === 'QUOTA_BUDGET_EXCEEDED' || err.code === 'quotaExceeded'
              ? 'Daily YouTube API quota reached. Please try again later.'
              : `Too many search requests right now. Please wait ~${wait}s and click Retry.`
          );
        } else {
          setSearchError(err.message || 'Search failed.');
          setSearchResults([]);
        }
      } finally {
        if (searchAbortRef.current === controller) {
          setSearchLoading(false);
        }
      }
    },
    [searchLanguage, registerTracks]
  );

  // Debounced real-time search when typing (600ms)
  useEffect(() => {
    if (activeView !== 'search' || !searchQuery.trim()) return;
    const timer = setTimeout(() => {
      executeSearch(searchQuery, searchLanguage, '');
    }, 600);
    return () => clearTimeout(timer);
  }, [searchQuery, searchLanguage, activeView, executeSearch]);

  // Load YouTube IFrame Player API
  useEffect(() => {
    if (window.YT && window.YT.Player) {
      initPlayer();
      return;
    }
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.body.appendChild(tag);

    window.onYouTubeIframeAPIReady = () => {
      initPlayer();
    };

    function initPlayer() {
      if (ytPlayerRef.current) return;
      ytPlayerRef.current = new window.YT.Player('yt-iframe-player', {
        height: '112',
        width: '200',
        videoId: pendingVideoRef.current || '',
        playerVars: {
          autoplay: 0,
          controls: 1,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: (e) => {
            ytReadyRef.current = true;
            e.target.setVolume(volume);
            if (pendingVideoRef.current) {
              e.target.loadVideoById(pendingVideoRef.current);
              pendingVideoRef.current = null;
            }
          },
          onStateChange: (e) => {
            if (e.data === window.YT.PlayerState.ENDED) {
              window.dispatchEvent(new CustomEvent('ytm:track-ended'));
            } else if (e.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              setEmbedError(null);
              const d = e.target.getDuration();
              if (d > 0) setDuration(d);
            } else if (e.data === window.YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            }
          },
          onError: (e) => {
            if ([2, 5, 100, 101, 150].includes(e.data)) {
              setEmbedError({
                code: e.data,
                message:
                  e.data === 101 || e.data === 150
                    ? 'Embedding is disabled by the video owner for this track.'
                    : 'This video is unavailable or region-restricted.',
              });
              setIsPlaying(false);
            }
          },
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync progress timer
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (!isPlaying) return;
    const interval = setInterval(() => {
      if (ytReadyRef.current && ytPlayerRef.current?.getCurrentTime) {
        const t = ytPlayerRef.current.getCurrentTime();
        const d = ytPlayerRef.current.getDuration();
        if (Number.isFinite(t)) setCurrentTime(t);
        if (Number.isFinite(d) && d > 0) setDuration(d);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Resolve Song (Topic/Official Audio) & Official Music Video pair once per track
  useEffect(() => {
    if (!backendStatus.configured || !currentTrack?.id) return;
    if (
      trackVersionsRef.current[currentTrack.id] ||
      versionsRequestedRef.current.has(currentTrack.id)
    ) {
      return;
    }

    let active = true;
    versionsRequestedRef.current.add(currentTrack.id);

    (async () => {
      if (active) setResolvingTrackId(currentTrack.id);
      try {
        const res = await fetchTrackVersions(currentTrack);
        if (!active) return;
        const pair = {
          songTrack: res.songTrack || currentTrack,
          videoTrack: res.videoTrack || null,
        };
        trackVersionsRef.current[currentTrack.id] = pair;
        setTrackVersionsMap((prev) => ({ ...prev, [currentTrack.id]: pair }));
        if (res.quota) {
          setBackendStatus((prev) => ({ ...prev, quota: res.quota }));
        }

        // If Song mode is active and a better Topic/Official Audio version was resolved, switch cleanly
        if (
          pair.songTrack?.id &&
          pair.songTrack.id !== currentTrack.id &&
          pair.songTrack.isTopicOrAudio
        ) {
          if (isPlayingRef.current && ytReadyRef.current && ytPlayerRef.current?.loadVideoById) {
            const sec = Math.floor(ytPlayerRef.current.getCurrentTime?.() || 0);
            ytPlayerRef.current.loadVideoById({
              videoId: pair.songTrack.id,
              startSeconds: sec,
            });
          } else if (ytReadyRef.current && ytPlayerRef.current?.cueVideoById) {
            ytPlayerRef.current.cueVideoById(pair.songTrack.id);
          }
        }
      } catch {
        versionsRequestedRef.current.delete(currentTrack.id);
      } finally {
        if (active) setResolvingTrackId((id) => (id === currentTrack.id ? null : id));
      }
    })();

    return () => {
      active = false;
    };
  }, [backendStatus.configured, currentTrack]);

  const playTrack = useCallback(
    (track, newQueue = null) => {
      if (!track) return;
      registerTracks([track]);
      setEmbedError(null);
      setPlaybackMode('song');
      if (newQueue) {
        registerTracks(newQueue);
        setQueue(newQueue);
      }
      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(track.duration || 210);
      setIsPlaying(true);

      setRecentVideoIds((prev) => {
        const filtered = prev.filter((id) => id !== track.id);
        return [track.id, ...filtered].slice(0, 20);
      });

      const cachedSongId = trackVersionsRef.current[track.id]?.songTrack?.id || track.id;

      if (ytReadyRef.current && ytPlayerRef.current?.loadVideoById) {
        ytPlayerRef.current.loadVideoById(cachedSongId);
        ytPlayerRef.current.playVideo();
      } else {
        pendingVideoRef.current = cachedSongId;
      }
    },
    [registerTracks]
  );

  const handleChangePlaybackMode = useCallback(
    (nextMode) => {
      if (!currentTrack || nextMode === playbackMode) return;
      const versions = trackVersionsRef.current[currentTrack.id];
      const targetTrack =
        nextMode === 'video' ? versions?.videoTrack : versions?.songTrack || currentTrack;

      if (nextMode === 'video' && !targetTrack) return;

      setPlaybackMode(nextMode);
      setEmbedError(null);

      const resumeSec = Math.floor(
        (ytReadyRef.current && ytPlayerRef.current?.getCurrentTime?.()) || currentTime || 0
      );

      if (targetTrack?.id && ytReadyRef.current && ytPlayerRef.current) {
        if (isPlaying) {
          ytPlayerRef.current.loadVideoById({
            videoId: targetTrack.id,
            startSeconds: resumeSec,
          });
        } else if (ytPlayerRef.current.cueVideoById) {
          ytPlayerRef.current.cueVideoById({
            videoId: targetTrack.id,
            startSeconds: resumeSec,
          });
        }
      }
    },
    [currentTrack, playbackMode, currentTime, isPlaying]
  );

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    setIsPlaying((prev) => {
      const next = !prev;
      if (ytReadyRef.current && ytPlayerRef.current) {
        if (next) ytPlayerRef.current.playVideo();
        else ytPlayerRef.current.pauseVideo();
      }
      return next;
    });
  }, [currentTrack]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    if (repeat && currentTrack) {
      playTrack(currentTrack);
      return;
    }
    if (shuffle) {
      const randomIdx = Math.floor(Math.random() * queue.length);
      playTrack(queue[randomIdx]);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = idx >= 0 && idx + 1 < queue.length ? idx + 1 : 0;
    playTrack(queue[nextIdx]);
  }, [queue, currentTrack, repeat, shuffle, playTrack]);

  useEffect(() => {
    const onEnded = () => handleNext();
    window.addEventListener('ytm:track-ended', onEnded);
    return () => window.removeEventListener('ytm:track-ended', onEnded);
  }, [handleNext]);

  const handlePrev = useCallback(() => {
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx > 0 ? idx - 1 : queue.length - 1;
    playTrack(queue[prevIdx]);
  }, [queue, currentTrack, playTrack]);

  const handleSeek = useCallback((seconds) => {
    setCurrentTime(seconds);
    if (ytReadyRef.current && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(seconds, true);
    }
  }, []);

  const handleVolumeChange = useCallback((val) => {
    const clamped = Math.max(0, Math.min(100, val));
    setVolume(clamped);
    setMuted(clamped === 0);
    if (ytReadyRef.current && ytPlayerRef.current?.setVolume) {
      ytPlayerRef.current.setVolume(clamped);
      if (clamped > 0 && ytPlayerRef.current.unMute) ytPlayerRef.current.unMute();
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (ytReadyRef.current && ytPlayerRef.current) {
        if (next) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      }
      return next;
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e) {
      const tag = e.target.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(Math.min(duration, currentTime + 5));
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(Math.max(0, currentTime - 5));
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange(volume + 5);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange(volume - 5);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, handleSeek, handleVolumeChange, currentTime, duration, volume]);

  const toggleLike = (track) => {
    if (!track?.id) return;
    registerTracks([track]);
    setLikedVideoIds((prev) =>
      prev.includes(track.id) ? prev.filter((id) => id !== track.id) : [track.id, ...prev]
    );
  };

  const toggleFavouriteArtist = (artist) => {
    if (!artist) return;
    setFavouriteArtists((prev) =>
      prev.includes(artist) ? prev.filter((a) => a !== artist) : [artist, ...prev]
    );
  };

  const addToQueue = (track) => {
    registerTracks([track]);
    setQueue((prev) => [...prev, track]);
  };

  const addToPlaylist = (playlistId, track) => {
    registerTracks([track]);
    setRawPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.videoIds.includes(track.id)) return pl;
        return { ...pl, videoIds: [...pl.videoIds, track.id] };
      })
    );
  };

  const createPlaylist = (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const newPl = {
      id: `pl-${Date.now()}`,
      name: newPlaylistName.trim(),
      videoIds: [],
    };
    setRawPlaylists((prev) => [...prev, newPl]);
    setNewPlaylistName('');
    setShowNewPlaylistModal(false);
    setSelectedPlaylistId(newPl.id);
    setActiveView('playlist');
  };

  const renamePlaylist = (id, name) => {
    setRawPlaylists((prev) => prev.map((pl) => (pl.id === id ? { ...pl, name } : pl)));
  };

  const removeTrackFromPlaylist = (playlistId, videoId) => {
    setRawPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, videoIds: pl.videoIds.filter((id) => id !== videoId) }
          : pl
      )
    );
  };

  const deletePlaylist = (id) => {
    setRawPlaylists((prev) => prev.filter((pl) => pl.id !== id));
    setActiveView('library');
    setSelectedPlaylistId(null);
  };

  const removeFromQueue = (idx) => {
    setQueue((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveQueueItem = (idx, dir) => {
    setQueue((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  // Hydrate ID lists from transient trackMap
  const likedTracks = likedVideoIds.map((id) => trackMap[id]).filter(Boolean);
  const recentTracks = recentVideoIds.map((id) => trackMap[id]).filter(Boolean);
  const playlists = rawPlaylists.map((pl) => ({
    ...pl,
    tracks: (pl.videoIds || []).map((id) => trackMap[id]).filter(Boolean),
  }));
  const selectedPlaylist = playlists.find((pl) => pl.id === selectedPlaylistId) || null;
  const activeVersions = currentTrack ? trackVersionsMap[currentTrack.id] : null;
  const activeDisplayTrack = currentTrack
    ? playbackMode === 'video'
      ? activeVersions?.videoTrack || currentTrack
      : activeVersions?.songTrack || currentTrack
    : null;
  const videoAvailable = Boolean(activeVersions?.videoTrack);
  const resolvingVersions = Boolean(
    currentTrack && backendStatus.configured && resolvingTrackId === currentTrack.id
  );

  // Keep the single official YouTube iframe aligned with whichever [data-yt-slot] is visible
  const ytContainerRef = useRef(null);
  useEffect(() => {
    const syncPosition = () => {
      const box = ytContainerRef.current;
      if (!box) return;
      if (!currentTrack) {
        box.style.width = '0px';
        box.style.height = '0px';
        box.style.opacity = '0';
        box.style.pointerEvents = 'none';
        return;
      }

      const slots = Array.from(document.querySelectorAll('[data-yt-slot]'));
      const activeSlot = slots.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0);
      if (!activeSlot) {
        box.style.width = '0px';
        box.style.height = '0px';
        box.style.opacity = '0';
        box.style.pointerEvents = 'none';
        return;
      }

      const rect = activeSlot.getBoundingClientRect();
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.style.width = `${rect.width}px`;
      box.style.height = `${rect.height}px`;
      box.style.opacity = '1';
      box.style.pointerEvents = 'auto';
    };

    syncPosition();
    const raf = requestAnimationFrame(syncPosition);
    window.addEventListener('resize', syncPosition);
    window.addEventListener('scroll', syncPosition, true);
    const observer = new MutationObserver(syncPosition);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncPosition);
      window.removeEventListener('scroll', syncPosition, true);
      observer.disconnect();
    };
  }, [currentTrack, showNowPlaying, playbackMode, sidebarCollapsed, activeView, showQueueDrawer]);

  return (
    <div className="h-screen flex flex-col text-[var(--text-primary)] overflow-hidden relative">
      {/* Dynamic Animated Mesh Gradient Background */}
      <AnimatedMeshBackground
        thumbnail={activeDisplayTrack?.thumbnail}
        theme={theme}
        className="fixed inset-0 z-0"
      />

      {/* Visible Official YouTube IFrame Embedded Player (docked cleanly into active [data-yt-slot]) */}
      <div
        ref={ytContainerRef}
        className="fixed z-[60] rounded-xl overflow-hidden shadow-lg transition-[opacity] duration-200 [&>iframe]:w-full [&>iframe]:h-full"
        style={{ width: 0, height: 0, opacity: 0, pointerEvents: 'none' }}
      >
        <div id="yt-iframe-player" className="w-full h-full" />
      </div>

      {/* Unavailable / Region-Restricted / Embed-Disabled Fallback Banner */}
      {embedError && currentTrack && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[65] glass-elevated border-[#FA233B]/40 text-[var(--text-primary)] px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3 text-sm max-w-[92vw]">
          <span className="text-[var(--text-secondary)] truncate">{embedError.message}</span>
          <a
            href={`https://www.youtube.com/watch?v=${activeDisplayTrack?.id || currentTrack.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1 rounded-full bg-[#FA233B] text-white text-xs font-semibold hover:opacity-90 shrink-0"
          >
            Watch on YouTube
          </a>
          <button
            onClick={() => setEmbedError(null)}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative z-10">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          activeView={activeView}
          onNavigate={(view) => {
            setActiveView(view);
            setSelectedPlaylistId(null);
          }}
          playlists={playlists}
          selectedPlaylistId={selectedPlaylistId}
          onSelectPlaylist={(id) => {
            setSelectedPlaylistId(id);
            setActiveView('playlist');
          }}
          onOpenNewPlaylist={() => setShowNewPlaylistModal(true)}
          hasCurrentTrack={Boolean(currentTrack)}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          <TopBar
            searchQuery={searchQuery}
            onQueryChange={(val) => {
              setSearchQuery(val);
              if (val.trim() && activeView !== 'search') {
                setActiveView('search');
              }
            }}
            onSearchSubmit={(q) => executeSearch(q, searchLanguage, '')}
            onNavigateHome={() => {
              setActiveView('home');
              setSelectedPlaylistId(null);
            }}
            backendStatus={backendStatus}
            user={user}
            onOpenAuthModal={() => setShowAuthModal(true)}
            onLogout={logoutUser}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          />

          <main className="flex-1 overflow-y-auto px-4 md:px-8 pt-6">
            {/* Non-overlapping docked Official YouTube Player slot on Mobile or Collapsed Sidebar */}
            {currentTrack && !showNowPlaying && (
              <div
                className={`${
                  sidebarCollapsed ? 'flex' : 'flex md:hidden'
                } items-center justify-between gap-3 glass-elevated rounded-2xl p-2.5 mb-5`}
              >
                <div
                  data-yt-slot="compact"
                  className="w-[144px] h-[81px] rounded-xl overflow-hidden shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FA233B]">
                    Official Player
                  </p>
                  <p className="text-sm font-semibold truncate">{activeDisplayTrack?.title}</p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {activeDisplayTrack?.artist}
                  </p>
                </div>
              </div>
            )}
            {(activeView === 'home' || activeView === 'browse' || activeView === 'explore') && (
              <HomeFeed
                title={activeView === 'browse' || activeView === 'explore' ? 'Browse' : 'Home'}
                sections={homeSections}
                catalog={homeCatalog}
                loadingSections={loadingSections}
                onLoadSection={handleLoadSection}
                recommendations={recommendations}
                recentTracks={recentTracks}
                loading={homeLoading}
                error={homeError}
                onRetry={loadHomeData}
                onPlayTrack={playTrack}
                onAddToQueue={addToQueue}
                onToggleLike={toggleLike}
                onToggleFavouriteArtist={toggleFavouriteArtist}
                onMoreLikeThis={(track) => openMoreLikeThis(track)}
                likedIds={likedVideoIds}
                favouriteArtists={favouriteArtists}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
              />
            )}

            {activeView === 'search' && (
              <SearchResults
                query={searchQuery}
                language={searchLanguage}
                onLanguageChange={(lang) => {
                  setSearchLanguage(lang);
                  if (searchQuery.trim()) executeSearch(searchQuery, lang, '');
                }}
                results={searchResults}
                nextPageToken={nextPageToken}
                prevPageToken={prevPageToken}
                onPageChange={(token) => executeSearch(searchQuery, searchLanguage, token)}
                loading={searchLoading}
                error={searchError}
                onRetrySearch={() =>
                  executeSearch(searchQuery, searchLanguage, '', { force: true })
                }
                playlists={playlists}
                likedIds={likedVideoIds}
                favouriteArtists={favouriteArtists}
                onPlayTrack={playTrack}
                onAddToQueue={addToQueue}
                onAddToPlaylist={addToPlaylist}
                onToggleLike={toggleLike}
                onToggleFavouriteArtist={toggleFavouriteArtist}
                onMoreLikeThis={(track) => openMoreLikeThis(track)}
              />
            )}

            {(activeView === 'library' || activeView === 'playlist') && (
              <LibraryView
                likedTracks={likedTracks}
                recentTracks={recentTracks}
                favouriteArtists={favouriteArtists}
                playlists={playlists}
                selectedPlaylist={activeView === 'playlist' ? selectedPlaylist : null}
                onSelectPlaylist={(id) => {
                  setSelectedPlaylistId(id);
                  setActiveView('playlist');
                }}
                onPlayTrack={playTrack}
                onToggleLike={toggleLike}
                onToggleFavouriteArtist={toggleFavouriteArtist}
                onSearchArtist={(artist) => {
                  setSearchQuery(artist);
                  executeSearch(artist, searchLanguage, '');
                }}
                onRenamePlaylist={renamePlaylist}
                onRemoveTrackFromPlaylist={removeTrackFromPlaylist}
                onDeletePlaylist={deletePlaylist}
                onMoreLikeThis={(track) => openMoreLikeThis(track)}
              />
            )}
          </main>

          {/* Floating Mini Player */}
          <PlayerBar
            currentTrack={activeDisplayTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            muted={muted}
            shuffle={shuffle}
            repeat={repeat}
            isLiked={currentTrack ? likedVideoIds.includes(currentTrack.id) : false}
            onTogglePlay={togglePlay}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={handleSeek}
            onVolumeChange={handleVolumeChange}
            onToggleMute={toggleMute}
            onToggleShuffle={() => setShuffle((s) => !s)}
            onToggleRepeat={() => setRepeat((r) => !r)}
            onToggleLike={() => currentTrack && toggleLike(currentTrack)}
            onToggleQueue={() => setShowQueueDrawer((q) => !q)}
            onOpenNowPlaying={() => setShowNowPlaying(true)}
          />
        </div>

        {/* Slide-over Frosted Glass Queue Drawer */}
        {showQueueDrawer && (
          <aside className="w-80 glass-elevated border-y-0 border-r-0 flex flex-col shrink-0 z-30">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-subtle)]">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Up Next ({queue.length})
              </h3>
              <button
                onClick={() => setShowQueueDrawer(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)] pb-24">
              {queue.map((track, idx) => {
                const isCurrent = track.id === currentTrack?.id;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    onClick={() => playTrack(track, queue)}
                    className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                      isCurrent ? 'bg-[#FA233B]/15' : 'hover:bg-white/10'
                    }`}
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      className="w-10 h-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold truncate ${
                          isCurrent ? 'text-[#FA233B]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {track.artist}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(idx);
                      }}
                      className="p-1 text-[var(--text-secondary)] hover:text-[#FA233B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Frosted Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-14 glass-elevated border-x-0 border-b-0 z-40 flex items-center justify-around px-2">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'browse', label: 'Browse', icon: LayoutGrid },
          { id: 'library', label: 'Library', icon: Library },
          { id: 'search', label: 'Search', icon: Search },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveView(item.id);
                setSelectedPlaylistId(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                active ? 'text-[#FA233B]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Full-Screen Apple Music–Inspired Now Playing View */}
      <NowPlayingModal
        isOpen={showNowPlaying}
        onClose={() => setShowNowPlaying(false)}
        theme={theme}
        currentTrack={currentTrack}
        activeDisplayTrack={activeDisplayTrack}
        playbackMode={playbackMode}
        onChangePlaybackMode={handleChangePlaybackMode}
        videoAvailable={videoAvailable}
        resolvingVersions={resolvingVersions}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedVideoIds.includes(currentTrack.id) : false}
        onTogglePlay={togglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onToggleMute={toggleMute}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onToggleRepeat={() => setRepeat((r) => !r)}
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
        queue={queue}
        onPlayTrack={playTrack}
        onRemoveFromQueue={removeFromQueue}
        onMoveQueueItem={moveQueueItem}
        onMoreLikeThis={(track) => openMoreLikeThis(track)}
      />

      {/* More Like This Discovery Modal */}
      {moreLikeThisState.open && moreLikeThisState.seedTrack && (
        <div className="fixed inset-0 z-50 bg-[#1D1D1F]/35 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-elevated rounded-3xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-[var(--border-muted)] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={moreLikeThisState.seedTrack.thumbnail}
                  alt={moreLikeThisState.seedTrack.title}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 shadow"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#FA233B] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    More Like This
                  </p>
                  <h3 className="text-base font-bold text-[var(--text-primary)] truncate">
                    {moreLikeThisState.seedTrack.title}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {moreLikeThisState.tracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      playTrack(moreLikeThisState.tracks[0], moreLikeThisState.tracks)
                    }
                    className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    Play All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setMoreLikeThisState((prev) => ({ ...prev, open: false }))
                  }
                  className="p-2 rounded-full hover:bg-white/20 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-muted)]">
              {moreLikeThisState.loading && moreLikeThisState.tracks.length === 0 ? (
                <div className="py-16 text-center text-[var(--text-secondary)]">
                  <div className="w-8 h-8 border-2 border-[#FA233B] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  Finding similar tracks...
                </div>
              ) : moreLikeThisState.error ? (
                <p className="p-6 text-sm text-[#FA233B] text-center">
                  {moreLikeThisState.error}
                </p>
              ) : moreLikeThisState.tracks.length === 0 ? (
                <p className="p-6 text-sm text-[var(--text-secondary)] text-center">
                  No similar tracks found right now.
                </p>
              ) : (
                moreLikeThisState.tracks.map((track) => (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, moreLikeThisState.tracks)}
                    className="flex items-center gap-3.5 px-5 py-3 hover:bg-white/25 cursor-pointer"
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {track.title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {track.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToQueue(track);
                      }}
                      className="p-2 rounded-full hover:bg-white/20 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="Add to queue"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}

              {moreLikeThisState.nextPageToken && (
                <div className="p-4 text-center">
                  <button
                    type="button"
                    disabled={moreLikeThisState.loading}
                    onClick={() =>
                      openMoreLikeThis(
                        moreLikeThisState.seedTrack,
                        moreLikeThisState.nextPageToken
                      )
                    }
                    className="px-5 py-2 rounded-full glass-panel hover:bg-white/30 text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                  >
                    {moreLikeThisState.loading ? 'Loading...' : 'Load More Similar Tracks'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Firebase Auth Modal */}
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />

      {/* New Playlist Modal */}
      {showNewPlaylistModal && (
        <div className="fixed inset-0 z-50 bg-[#1D1D1F]/35 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={createPlaylist}
            className="glass-elevated rounded-3xl p-6 w-full max-w-sm space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-[var(--text-primary)]">New Playlist</h3>
            <input
              type="text"
              autoFocus
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Playlist title"
              className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-sm rounded-xl px-3.5 py-2.5 border border-[var(--border-muted)] focus:outline-none focus:ring-2 focus:ring-[#FA233B]/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewPlaylistModal(false)}
                className="px-4 py-2 rounded-full text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
