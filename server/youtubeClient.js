const YT_BASE_URL = 'https://www.googleapis.com/youtube/v3';

const QUOTA_COSTS = {
  search: 100,
  videos: 1,
  playlistItems: 1,
};

// Short-TTL in-memory cache (never persisted to disk; complies with YouTube API retention policy)
const memoryCache = new Map();
const SEARCH_TTL_MS = 15 * 60 * 1000; // 15 minutes
const HOME_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (daily refresh)
const VIDEO_TTL_MS = 60 * 60 * 1000; // 1 hour

function getTodayUtc() {
  return new Date().toISOString().slice(0, 10);
}

const quotaState = {
  dateUtc: new Date().toISOString().slice(0, 10),
  used: 0,
};

function getQuotaLimit() {
  return Number(process.env.YOUTUBE_DAILY_QUOTA_LIMIT || 9500);
}

function resetQuotaIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  if (quotaState.dateUtc !== today) {
    quotaState.dateUtc = today;
    quotaState.used = 0;
  }
}

export function getQuotaStatus() {
  resetQuotaIfNeeded();
  return {
    dateUtc: quotaState.dateUtc,
    used: quotaState.used,
    limit: getQuotaLimit(),
    remaining: Math.max(0, getQuotaLimit() - quotaState.used),
  };
}

function consumeQuota(operation) {
  resetQuotaIfNeeded();
  const cost = QUOTA_COSTS[operation] || 1;
  const limit = getQuotaLimit();
  if (quotaState.used + cost > limit) {
    const err = new Error('Daily YouTube API quota budget exceeded. Please try again tomorrow.');
    err.status = 429;
    err.code = 'QUOTA_BUDGET_EXCEEDED';
    throw err;
  }
  quotaState.used += cost;
}

function getCached(key) {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value, ttlMs) {
  if (memoryCache.size > 500) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function getApiKey() {
  return process.env.YOUTUBE_API_KEY?.trim() || '';
}

export function isApiConfigured() {
  return Boolean(getApiKey());
}

export function parseIsoDuration(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function isPlayableInRegion(videoItem, regionCode = 'IN') {
  const status = videoItem.status || {};
  if (status.embeddable === false) return false;
  if (status.privacyStatus && status.privacyStatus !== 'public') return false;

  const restriction = videoItem.contentDetails?.regionRestriction;
  if (!restriction) return true;

  if (Array.isArray(restriction.blocked) && restriction.blocked.includes(regionCode)) {
    return false;
  }
  if (Array.isArray(restriction.allowed) && !restriction.allowed.includes(regionCode)) {
    return false;
  }
  return true;
}

const NON_MUSIC_PATTERN =
  /\b(tutorial|how to|vlog|unboxing|reaction|review|lesson|guitar lesson|piano tutorial|making of|behind the scenes|interview|podcast|whatsapp status|shorts|#shorts|gameplay|trailer|teaser|full movie|news|comedy|roast|prank)\b/i;

function isPureMusicTrack(track) {
  const title = track.title || '';
  const artist = track.artist || '';
  if (NON_MUSIC_PATTERN.test(title) || NON_MUSIC_PATTERN.test(artist)) {
    return false;
  }
  // Exclude ultra-long podcasts/streams (> 20 mins) unless explicitly lo-fi/mix
  if (track.duration > 1200 && !/\b(lofi|lo-fi|mix|jukebox)\b/i.test(title)) {
    return false;
  }
  return true;
}

function isTopicOrAudio(track) {
  const artist = (track.artist || '').toLowerCase();
  const title = (track.title || '').toLowerCase();
  return (
    artist.endsWith('- topic') ||
    title.includes('official audio') ||
    title.includes('(audio)') ||
    title.includes('[audio]')
  );
}

function isOfficialMusicVideo(track) {
  const title = (track.title || '').toLowerCase();
  const artist = (track.artist || '').toLowerCase();
  if (artist.endsWith('- topic')) return false;
  if (title.includes('official audio') || title.includes('audio only')) return false;
  return (
    title.includes('official music video') ||
    title.includes('official video') ||
    title.includes('music video') ||
    title.includes('full video') ||
    title.includes('video song')
  );
}

function cleanSongName(raw = '') {
  return raw
    .replace(/(\(|\[)[^)\]]*(official|audio|video|lyrical|lyrics|4k|hd|full song|music video|topic)[^)\]]*(\)|\])/gi, '')
    .split('|')[0]
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanArtistName(raw = '') {
  return raw.replace(/\s*-\s*topic$/i, '').trim();
}

function mapVideoItemToTrack(item) {
  const snippet = item.snippet || {};
  const videoId = typeof item.id === 'string' ? item.id : item.id?.videoId;
  const track = {
    id: videoId,
    title: snippet.title || 'Unknown Title',
    artist: snippet.channelTitle || 'Unknown Artist',
    channelId: snippet.channelId || '',
    album: 'YouTube Music',
    publishedAt: snippet.publishedAt || '',
    duration: parseIsoDuration(item.contentDetails?.duration) || 210,
    thumbnail:
      snippet.thumbnails?.maxres?.url ||
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      snippet.thumbnails?.default?.url ||
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    type: 'song',
    embeddable: item.status?.embeddable !== false,
  };
  track.isTopicOrAudio = isTopicOrAudio(track);
  track.isOfficialVideo = isOfficialMusicVideo(track);
  return track;
}

async function ytFetch(endpoint, params, operation) {
  const apiKey = getApiKey();
  if (!apiKey) {
    const err = new Error(
      'YOUTUBE_API_KEY is not configured on the server. Add YOUTUBE_API_KEY to .env.'
    );
    err.status = 503;
    err.code = 'API_KEY_MISSING';
    throw err;
  }

  consumeQuota(operation);

  const searchParams = new URLSearchParams({ ...params, key: apiKey });
  const res = await fetch(`${YT_BASE_URL}/${endpoint}?${searchParams.toString()}`);

  if (!res.ok) {
    let message = `YouTube API returned ${res.status}`;
    let reason = 'YOUTUBE_API_ERROR';
    try {
      const body = await res.json();
      message = body.error?.message || message;
      reason = body.error?.errors?.[0]?.reason || reason;
    } catch {
      // ignore json parse error
    }
    const err = new Error(message);
    err.status = res.status === 403 && reason.toLowerCase().includes('quota') ? 429 : res.status;
    err.code = reason;
    throw err;
  }

  return res.json();
}

export async function hydrateVideosByIds(videoIds, regionCode = 'IN') {
  const cleanIds = Array.from(new Set(videoIds.filter(Boolean))).slice(0, 50);
  if (cleanIds.length === 0) return [];

  const cacheKey = `videos:${regionCode}:${cleanIds.join(',')}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await ytFetch(
    'videos',
    {
      part: 'snippet,contentDetails,status',
      id: cleanIds.join(','),
    },
    'videos'
  );

  const tracks = (data.items || [])
    .filter((item) => isPlayableInRegion(item, regionCode))
    .map(mapVideoItemToTrack)
    .filter(isPureMusicTrack);

  setCached(cacheKey, tracks, VIDEO_TTL_MS);
  return tracks;
}

const LANGUAGE_QUERY_HINTS = {
  All: '',
  Hindi: 'Hindi song',
  English: 'English song',
  Bengali: 'Bengali song',
  Punjabi: 'Punjabi song',
  Tamil: 'Tamil song',
  Telugu: 'Telugu song',
  International: 'International pop music',
};

const LANGUAGE_RELEVANCE = {
  Hindi: 'hi',
  English: 'en',
  Bengali: 'bn',
  Punjabi: 'pa',
  Tamil: 'ta',
  Telugu: 'te',
};

export async function searchEmbeddableMusic({
  query,
  language = 'All',
  pageToken = '',
  maxResults = 12,
  regionCode = 'IN',
  order = 'relevance',
}) {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return { tracks: [], nextPageToken: null, prevPageToken: null, totalResults: 0 };
  }

  const hint = LANGUAGE_QUERY_HINTS[language] || '';
  const effectiveQuery = hint && !trimmed.toLowerCase().includes(language.toLowerCase())
    ? `${trimmed} ${hint}`
    : trimmed;

  const cacheKey = `search:${regionCode}:${language}:${order}:${pageToken}:${maxResults}:${effectiveQuery}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const params = {
    part: 'snippet',
    type: 'video',
    videoCategoryId: '10',
    videoEmbeddable: 'true',
    regionCode,
    order,
    maxResults: String(Math.min(25, Math.max(1, Number(maxResults) || 12))),
    q: effectiveQuery,
  };

  if (LANGUAGE_RELEVANCE[language]) {
    params.relevanceLanguage = LANGUAGE_RELEVANCE[language];
  }
  if (pageToken) {
    params.pageToken = pageToken;
  }

  const searchData = await ytFetch('search', params, 'search');
  const ids = (searchData.items || []).map((i) => i.id?.videoId).filter(Boolean);
  let tracks = await hydrateVideosByIds(ids, regionCode);
  if (order === 'relevance') {
    tracks = [...tracks].sort((a, b) => Number(b.isTopicOrAudio) - Number(a.isTopicOrAudio));
  }

  const result = {
    tracks,
    nextPageToken: searchData.nextPageToken || null,
    prevPageToken: searchData.prevPageToken || null,
    totalResults: searchData.pageInfo?.totalResults || tracks.length,
  };

  setCached(cacheKey, result, SEARCH_TTL_MS);
  return result;
}

export const DISCOVERY_SECTIONS = [
  { key: 'trendingIndia', title: 'Trending India', subtitle: 'Top Charts', type: 'chart', chartRegion: 'IN', tier: 'core' },
  { key: 'globalHits', title: 'Global Hits', subtitle: 'Worldwide Charts', type: 'chart', chartRegion: 'US', tier: 'core' },
  { key: 'latestHindi', title: 'Latest Hindi', subtitle: 'Fresh Releases', query: 'latest Hindi songs official music video', language: 'Hindi', order: 'date', tier: 'core' },
  { key: 'bollywood', title: 'Bollywood', query: 'Bollywood hit songs official video', language: 'Hindi', tier: 'core' },
  { key: 'punjabi', title: 'Punjabi', query: 'Punjabi hit songs official music video', language: 'Punjabi', tier: 'core' },
  { key: 'englishPop', title: 'English Pop', query: 'English pop hit songs official audio', language: 'English', tier: 'core' },
  { key: 'newReleases', title: 'New Releases', subtitle: 'Just Dropped', query: 'new music release official audio', order: 'date', tier: 'core' },
  { key: 'bengali', title: 'Bengali', query: 'latest Bengali songs official music video', language: 'Bengali', tier: 'lazy' },
  { key: 'kpop', title: 'K-Pop', query: 'K-Pop hit songs official music video', tier: 'lazy' },
  { key: 'indie', title: 'Indie', query: 'Indian indie music songs official', tier: 'lazy' },
  { key: 'hiphop', title: 'Hip-Hop', query: 'hip hop rap music official video', tier: 'lazy' },
  { key: 'classics', title: 'Classics', query: 'evergreen Bollywood retro classic songs', language: 'Hindi', tier: 'lazy' },
  { key: 'workout', title: 'Workout', query: 'high energy workout gym music mix', tier: 'lazy' },
  { key: 'devotional', title: 'Devotional', query: 'Hindi devotional bhajan aarti songs', language: 'Hindi', tier: 'lazy' },
  { key: 'romantic', title: 'Romantic', query: 'Hindi romantic love songs', language: 'Hindi', tier: 'lazy' },
  { key: 'lofi', title: 'Lo-fi', query: 'lofi hip hop chill study beats', tier: 'lazy' },
];

function deduplicateTracks(tracks, seenIds = new Set(), seenTitles = new Set()) {
  const unique = [];
  for (const t of tracks || []) {
    if (!t?.id || seenIds.has(t.id)) continue;
    const normTitle = cleanSongName(t.title || '').toLowerCase();
    if (normTitle && seenTitles.has(normTitle)) continue;
    seenIds.add(t.id);
    if (normTitle) seenTitles.add(normTitle);
    unique.push(t);
  }
  return unique;
}

export async function fetchTrendingIndia(regionCode = 'IN', maxResults = 12) {
  const today = getTodayUtc();
  const cacheKey = `trending:${today}:${regionCode}:${maxResults}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await ytFetch(
    'videos',
    {
      part: 'snippet,contentDetails,status',
      chart: 'mostPopular',
      videoCategoryId: '10',
      regionCode,
      maxResults: String(maxResults),
    },
    'videos'
  );

  const tracks = deduplicateTracks(
    (data.items || [])
      .filter((item) => isPlayableInRegion(item, regionCode))
      .map(mapVideoItemToTrack)
      .filter(isPureMusicTrack)
  );

  setCached(cacheKey, tracks, HOME_TTL_MS);
  return tracks;
}

export async function fetchDiscoverySection({
  sectionKey,
  pageToken = '',
  regionCode = 'IN',
  excludeIds = [],
}) {
  const def = DISCOVERY_SECTIONS.find((s) => s.key === sectionKey);
  if (!def) {
    const err = new Error(`Unknown discovery section: ${sectionKey}`);
    err.status = 400;
    err.code = 'BAD_REQUEST';
    throw err;
  }

  const today = getTodayUtc();
  const cacheKey = `discover:${today}:${regionCode}:${sectionKey}:${pageToken}`;
  const cached = getCached(cacheKey);

  let rawResult;
  if (cached) {
    rawResult = cached;
  } else if (def.type === 'chart') {
    const tracks = await fetchTrendingIndia(def.chartRegion || regionCode, 12);
    rawResult = {
      key: def.key,
      title: def.title,
      subtitle: def.subtitle || '',
      tracks,
      nextPageToken: null,
      prevPageToken: null,
    };
    setCached(cacheKey, rawResult, HOME_TTL_MS);
  } else {
    const res = await searchEmbeddableMusic({
      query: def.query,
      language: def.language || 'All',
      order: def.order || 'relevance',
      pageToken,
      maxResults: 10,
      regionCode,
    });
    rawResult = {
      key: def.key,
      title: def.title,
      subtitle: def.subtitle || '',
      tracks: res.tracks,
      nextPageToken: res.nextPageToken,
      prevPageToken: res.prevPageToken,
    };
    setCached(cacheKey, rawResult, HOME_TTL_MS);
  }

  const seenIds = new Set(excludeIds);
  const filteredTracks = deduplicateTracks(rawResult.tracks, seenIds);
  return {
    ...rawResult,
    tracks: filteredTracks.length > 0 ? filteredTracks : deduplicateTracks(rawResult.tracks),
  };
}

export async function fetchHomeSections(regionCode = 'IN') {
  const today = getTodayUtc();
  const cacheKey = `home_sections_daily_v3:${today}:${regionCode}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const coreDefs = DISCOVERY_SECTIONS.filter((s) => s.tier === 'core');
  const settled = await Promise.allSettled(
    coreDefs.map((def) => fetchDiscoverySection({ sectionKey: def.key, regionCode }))
  );

  const seenIds = new Set();
  const seenTitles = new Set();
  const sections = {};

  for (const res of settled) {
    if (res.status === 'fulfilled') {
      const sec = res.value;
      const deduped = deduplicateTracks(sec.tracks, seenIds, seenTitles);
      sections[sec.key] = {
        ...sec,
        tracks: deduped.length > 0 ? deduped : sec.tracks,
      };
    }
  }

  const catalog = DISCOVERY_SECTIONS.map((d) => ({
    key: d.key,
    title: d.title,
    subtitle: d.subtitle || '',
    tier: d.tier,
  }));

  const payload = { sections, catalog, refreshedDateUtc: today };
  setCached(cacheKey, payload, HOME_TTL_MS);
  return payload;
}

export async function fetchPersonalizedRecommendations({
  artists = [],
  likedTitles = [],
  recentTitles = [],
  excludeIds = [],
  regionCode = 'IN',
}) {
  const today = getTodayUtc();
  const topArtist = artists[0] || '';
  const topLiked = likedTitles[0] ? cleanSongName(likedTitles[0]) : '';
  const topRecent = recentTitles[0] ? cleanSongName(recentTitles[0]) : '';

  const seedQuery = topArtist
    ? `${topArtist} ${topLiked || topRecent || 'hit'} songs`
    : topLiked
      ? `${topLiked} similar songs`
      : topRecent
        ? `${topRecent} similar songs`
        : 'trending Indian & English music hits';

  const cacheKey = `recs:${today}:${regionCode}:${seedQuery.toLowerCase()}`;
  const cached = getCached(cacheKey);
  let tracks;
  if (cached) {
    tracks = cached;
  } else {
    const res = await searchEmbeddableMusic({
      query: seedQuery,
      maxResults: 12,
      regionCode,
    });
    tracks = deduplicateTracks(res.tracks);
    setCached(cacheKey, tracks, SEARCH_TTL_MS);
  }

  const seen = new Set(excludeIds);
  const filtered = tracks.filter((t) => !seen.has(t.id));
  return filtered.length > 0 ? filtered : tracks;
}

export async function fetchMoreLikeThis({
  videoId = '',
  title = '',
  artist = '',
  pageToken = '',
  regionCode = 'IN',
}) {
  const songName = cleanSongName(title);
  const artistName = cleanArtistName(artist);
  const query = [artistName, songName, 'similar songs'].filter(Boolean).join(' ').trim() || 'popular music';

  const cacheKey = `morelikethis:${regionCode}:${videoId}:${pageToken}:${query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const res = await searchEmbeddableMusic({
    query,
    pageToken,
    maxResults: 12,
    regionCode,
  });

  const seenIds = new Set(videoId ? [videoId] : []);
  const seenTitles = new Set(songName ? [songName.toLowerCase()] : []);
  const tracks = deduplicateTracks(res.tracks, seenIds, seenTitles);

  const payload = {
    seedVideoId: videoId,
    seedTitle: title,
    seedArtist: artist,
    tracks: tracks.length > 0 ? tracks : res.tracks.filter((t) => t.id !== videoId),
    nextPageToken: res.nextPageToken,
    prevPageToken: res.prevPageToken,
  };

  setCached(cacheKey, payload, SEARCH_TTL_MS);
  return payload;
}

export async function resolveTrackVersions({
  videoId,
  title = '',
  artist = '',
  regionCode = 'IN',
}) {
  const cacheKey = `versions:${regionCode}:${videoId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const hydrated = videoId ? await hydrateVideosByIds([videoId], regionCode) : [];
  const baseTrack = hydrated[0] || {
    id: videoId,
    title: title || 'Unknown Title',
    artist: artist || 'Unknown Artist',
    duration: 210,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    isTopicOrAudio: false,
    isOfficialVideo: false,
  };

  const songName = cleanSongName(baseTrack.title);
  const artistName = cleanArtistName(baseTrack.artist);
  const titleWords = songName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const matchesTitle = (candidate) => {
    if (!titleWords.length) return true;
    const cand = (candidate.title || '').toLowerCase();
    const hits = titleWords.filter((w) => cand.includes(w)).length;
    return hits >= Math.max(1, Math.ceil(titleWords.length * 0.5));
  };

  let songTrack = baseTrack;
  let videoTrack = baseTrack.isOfficialVideo ? baseTrack : null;

  // If baseTrack isn't clearly an official audio/Topic track, try resolving Topic / Official Audio
  if (!baseTrack.isTopicOrAudio && songName) {
    try {
      const audioRes = await searchEmbeddableMusic({
        query: `${songName} ${artistName} official audio`,
        maxResults: 6,
        regionCode,
      });
      const audioCandidate = (audioRes.tracks || []).find(
        (t) => matchesTitle(t) && isTopicOrAudio(t)
      );
      if (audioCandidate) {
        songTrack = audioCandidate;
      }
    } catch {
      // keep baseTrack as songTrack
    }
  }

  // If we still don't have a matching official music video, search for one
  if (!videoTrack && songName) {
    try {
      const videoRes = await searchEmbeddableMusic({
        query: `${songName} ${artistName} official music video`,
        maxResults: 6,
        regionCode,
      });
      const videoCandidate = (videoRes.tracks || []).find(
        (t) =>
          t.id !== songTrack.id &&
          matchesTitle(t) &&
          (isOfficialMusicVideo(t) || !isTopicOrAudio(t))
      );
      if (videoCandidate) {
        videoTrack = videoCandidate;
      }
    } catch {
      videoTrack = null;
    }
  }

  const result = { songTrack, videoTrack };
  setCached(cacheKey, result, VIDEO_TTL_MS);
  return result;
}

export async function fetchPublicPlaylist(playlistId, regionCode = 'IN') {
  const cacheKey = `playlist:${regionCode}:${playlistId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await ytFetch(
    'playlistItems',
    {
      part: 'snippet',
      maxResults: '25',
      playlistId,
    },
    'playlistItems'
  );

  const ids = (data.items || [])
    .map((item) => item.snippet?.resourceId?.videoId)
    .filter(Boolean);
  const tracks = await hydrateVideosByIds(ids, regionCode);

  setCached(cacheKey, tracks, SEARCH_TTL_MS);
  return tracks;
}
