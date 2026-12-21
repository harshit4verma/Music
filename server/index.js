import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });
if (!process.env.YOUTUBE_API_KEY?.trim()) {
  dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });
}
import {
  isApiConfigured,
  getQuotaStatus,
  searchEmbeddableMusic,
  fetchHomeSections,
  fetchTrendingIndia,
  fetchPersonalizedRecommendations,
  hydrateVideosByIds,
  fetchPublicPlaylist,
  resolveTrackVersions,
  fetchDiscoverySection,
  fetchMoreLikeThis,
} from './youtubeClient.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);
const DEFAULT_REGION = process.env.DEFAULT_REGION || 'IN';

app.use(cors());
app.use(express.json());

// Rate limiter for API protection (returns retryAfterSeconds for graceful 429 handling)
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // 120 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: 'Too many requests from this IP. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
      retryAfterSeconds: 15,
    });
  },
});

app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: isApiConfigured(),
    region: DEFAULT_REGION,
    quota: getQuotaStatus(),
  });
});

app.get('/api/youtube/search', async (req, res, next) => {
  try {
    const { q = '', language = 'All', pageToken = '', maxResults = '12' } = req.query;
    const result = await searchEmbeddableMusic({
      query: String(q),
      language: String(language),
      pageToken: String(pageToken),
      maxResults: Number(maxResults),
      regionCode: DEFAULT_REGION,
    });
    res.json({ ...result, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/home', async (_req, res, next) => {
  try {
    const data = await fetchHomeSections(DEFAULT_REGION);
    res.json({ ...data, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/discover', async (req, res, next) => {
  try {
    const sectionKey = String(req.query.section || '').trim();
    const pageToken = String(req.query.pageToken || '').trim();
    const excludeIds = String(req.query.exclude || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const data = await fetchDiscoverySection({
      sectionKey,
      pageToken,
      regionCode: DEFAULT_REGION,
      excludeIds,
    });
    res.json({ ...data, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/more-like-this', async (req, res, next) => {
  try {
    const videoId = String(req.query.videoId || '').trim();
    const title = String(req.query.title || '').trim();
    const artist = String(req.query.artist || '').trim();
    const pageToken = String(req.query.pageToken || '').trim();
    const data = await fetchMoreLikeThis({
      videoId,
      title,
      artist,
      pageToken,
      regionCode: DEFAULT_REGION,
    });
    res.json({ ...data, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/trending', async (_req, res, next) => {
  try {
    const tracks = await fetchTrendingIndia(DEFAULT_REGION, 12);
    res.json({ tracks, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/recommendations', async (req, res, next) => {
  try {
    const artists = String(req.query.artists || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const likedTitles = String(req.query.liked || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const recentTitles = String(req.query.recent || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const excludeIds = String(req.query.exclude || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const tracks = await fetchPersonalizedRecommendations({
      artists,
      likedTitles,
      recentTitles,
      excludeIds,
      regionCode: DEFAULT_REGION,
    });
    res.json({ tracks, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/videos', async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const tracks = await hydrateVideosByIds(ids, DEFAULT_REGION);
    res.json({ tracks, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/related', async (req, res, next) => {
  try {
    const artist = String(req.query.artist || '').trim();
    const title = String(req.query.title || '').trim();
    const query = artist ? `${artist} songs` : title || 'popular music';
    const result = await searchEmbeddableMusic({
      query,
      maxResults: 10,
      regionCode: DEFAULT_REGION,
    });
    res.json({ tracks: result.tracks, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/track-versions', async (req, res, next) => {
  try {
    const videoId = String(req.query.videoId || '').trim();
    const title = String(req.query.title || '').trim();
    const artist = String(req.query.artist || '').trim();
    if (!videoId) {
      return res.status(400).json({ error: 'videoId is required', code: 'BAD_REQUEST' });
    }
    const versions = await resolveTrackVersions({
      videoId,
      title,
      artist,
      regionCode: DEFAULT_REGION,
    });
    res.json({ ...versions, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/youtube/playlist', async (req, res, next) => {
  try {
    const playlistId = String(req.query.playlistId || '').trim();
    if (!playlistId) {
      return res.status(400).json({ error: 'playlistId is required', code: 'BAD_REQUEST' });
    }
    const tracks = await fetchPublicPlaylist(playlistId, DEFAULT_REGION);
    res.json({ tracks, quota: getQuotaStatus() });
  } catch (err) {
    next(err);
  }
});

// Serve built production frontend if dist exists
const distDir = path.resolve(__dirname, '../dist');
app.use(express.static(distDir));

// Centralized error handler
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
    code: err.code || 'INTERNAL_ERROR',
  });
});

app.listen(PORT, () => {
  console.log(`YouTube Music backend running on http://localhost:${PORT}`);
});
