export const LANGUAGES = [
  'All',
  'Hindi',
  'English',
  'Bengali',
  'Punjabi',
  'Tamil',
  'Telugu',
  'International',
];

export const MOODS = [
  { id: 'all', label: 'All' },
  { id: 'trendingIndia', label: 'Trending India' },
  { id: 'globalHits', label: 'Global Hits' },
  { id: 'latestHindi', label: 'Latest Hindi' },
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'punjabi', label: 'Punjabi' },
  { id: 'bengali', label: 'Bengali' },
  { id: 'englishPop', label: 'English Pop' },
  { id: 'kpop', label: 'K-Pop' },
  { id: 'indie', label: 'Indie' },
  { id: 'hiphop', label: 'Hip-Hop' },
  { id: 'classics', label: 'Classics' },
  { id: 'workout', label: 'Workout' },
  { id: 'devotional', label: 'Devotional' },
  { id: 'newReleases', label: 'New Releases' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'lofi', label: 'Lo-fi' },
];

const inFlightGets = new Map();

async function apiGet(path, { signal } = {}) {
  // Deduplicate identical concurrent GET requests when no custom signal is passed
  if (!signal && inFlightGets.has(path)) {
    return inFlightGets.get(path);
  }

  const run = (async () => {
    const res = await fetch(path, signal ? { signal } : undefined);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data.code || (res.status === 429 ? 'RATE_LIMITED' : 'API_ERROR');
      err.retryAfterSeconds = data.retryAfterSeconds || (res.status === 429 ? 15 : 0);
      throw err;
    }
    return data;
  })();

  if (!signal) {
    inFlightGets.set(path, run);
    run.finally(() => inFlightGets.delete(path));
  }

  return run;
}

export async function checkBackendHealth() {
  return apiGet('/api/health');
}

export async function searchMusic({
  query,
  language = 'All',
  pageToken = '',
  maxResults = 12,
  signal,
}) {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return { tracks: [], nextPageToken: null, prevPageToken: null, totalResults: 0 };
  }
  const params = new URLSearchParams({
    q: trimmed,
    language,
    maxResults: String(maxResults),
  });
  if (pageToken) params.set('pageToken', pageToken);
  return apiGet(`/api/youtube/search?${params.toString()}`, { signal });
}

export async function fetchHomeSections() {
  return apiGet('/api/youtube/home');
}

export async function fetchDiscoverySection({
  sectionKey,
  pageToken = '',
  excludeIds = [],
}) {
  const params = new URLSearchParams({ section: sectionKey });
  if (pageToken) params.set('pageToken', pageToken);
  if (excludeIds.length > 0) params.set('exclude', excludeIds.slice(0, 60).join(','));
  return apiGet(`/api/youtube/discover?${params.toString()}`);
}

export async function fetchMoreLikeThis({ track, pageToken = '' }) {
  const params = new URLSearchParams({
    videoId: track?.id || '',
    title: track?.title || '',
    artist: track?.artist || '',
  });
  if (pageToken) params.set('pageToken', pageToken);
  return apiGet(`/api/youtube/more-like-this?${params.toString()}`);
}

export async function fetchRecommendations({
  artists = [],
  likedTitles = [],
  recentTitles = [],
  excludeIds = [],
}) {
  const params = new URLSearchParams();
  if (artists.length > 0) params.set('artists', artists.join(','));
  if (likedTitles.length > 0) params.set('liked', likedTitles.join(','));
  if (recentTitles.length > 0) params.set('recent', recentTitles.join(','));
  if (excludeIds.length > 0) params.set('exclude', excludeIds.slice(0, 40).join(','));
  return apiGet(`/api/youtube/recommendations?${params.toString()}`);
}

export async function hydrateTracksByIds(ids = []) {
  const clean = Array.from(new Set(ids.filter(Boolean)));
  if (clean.length === 0) return { tracks: [] };
  const params = new URLSearchParams({ ids: clean.join(',') });
  return apiGet(`/api/youtube/videos?${params.toString()}`);
}

export async function fetchRelatedTracks(track) {
  if (!track) return { tracks: [] };
  const params = new URLSearchParams({
    artist: track.artist || '',
    title: track.title || '',
  });
  return apiGet(`/api/youtube/related?${params.toString()}`);
}

export async function fetchPublicPlaylist(playlistId) {
  const params = new URLSearchParams({ playlistId });
  return apiGet(`/api/youtube/playlist?${params.toString()}`);
}

export async function fetchTrackVersions(track) {
  if (!track?.id) return { songTrack: track, videoTrack: null };
  const params = new URLSearchParams({
    videoId: track.id,
    title: track.title || '',
    artist: track.artist || '',
  });
  return apiGet(`/api/youtube/track-versions?${params.toString()}`);
}

export function getSuggestions(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [];
  const seeds = [
    'Arijit Singh romantic hits',
    'Shreya Ghoshal Hindi songs',
    'Diljit Dosanjh Punjabi hits',
    'Anirudh Ravichander Tamil hits',
    'Devi Sri Prasad Telugu songs',
    'Bengali Rabindra Sangeet & modern hits',
    'The Weeknd Blinding Lights',
    'Taylor Swift international hits',
    'Bollywood party songs 2025',
    'Lofi chill beats to study',
    'Workout gym motivation mix',
  ];
  return seeds.filter((item) => item.toLowerCase().includes(q)).slice(0, 6);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
