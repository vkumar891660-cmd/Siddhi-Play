import type { Track } from '../types/music';
import { cleanTrackLabel } from './id3Artwork';
import catLatestImg from '../assets/images/cat_latest_1796822831493.jpg';
import catHindiImg from '../assets/images/cat_hindi_1796822831573.jpg';
import catPunjabiImg from '../assets/images/cat_punjabi_1796822831520.jpg';
import catBhojpuriImg from '../assets/images/cat_bhojpuri_1796822830665.jpg';
import catHaryanviImg from '../assets/images/cat_haryanvi_1796822832543.jpg';

export type OnlineCategoryId =
  | 'latest'
  | 'hindi'
  | 'punjabi'
  | 'bhojpuri'
  | 'haryanvi';

export interface OnlineCategory {
  id: OnlineCategoryId;
  title: string;
  subtitle: string;
  coverUrl: string;
  queries: string[];
}

export const ONLINE_CATEGORIES: OnlineCategory[] = [
  {
    id: 'latest',
    title: 'Latest',
    subtitle: 'Trending Full Releases',
    coverUrl: catLatestImg,
    queries: [
      'latest bollywood songs 2025',
      'arijit singh new hindi songs',
      'trending hindi movie hits',
    ],
  },
  {
    id: 'hindi',
    title: 'Hindi',
    subtitle: 'Bollywood Full Songs',
    coverUrl: catHindiImg,
    queries: [
      'bollywood hit songs arijit singh',
      'hindi romantic film songs shreya ghoshal',
      'bollywood superhit songs',
    ],
  },
  {
    id: 'punjabi',
    title: 'Punjabi',
    subtitle: 'Top Beats & Urban Pop',
    coverUrl: catPunjabiImg,
    queries: [
      'punjabi hit songs diljit dosanjh',
      'karan aujla ap dhillon punjabi songs',
      'sidhu moose wala shubh punjabi hits',
    ],
  },
  {
    id: 'bhojpuri',
    title: 'Bhojpuri',
    subtitle: 'Desi & Festive Hits',
    coverUrl: catBhojpuriImg,
    queries: [
      'bhojpuri hit songs pawan singh',
      'khesari lal yadav bhojpuri song',
      'bhojpuri superhit shilpi raj',
    ],
  },
  {
    id: 'haryanvi',
    title: 'Haryanvi',
    subtitle: 'Bass & Desi Swag',
    coverUrl: catHaryanviImg,
    queries: [
      'haryanvi hit songs masoom sharma',
      'haryanvi dj songs gulzaar chhaniwala',
      'sapna choudhary haryanvi superhit',
    ],
  },
];

interface SaavnImageItem {
  quality?: string;
  url?: string;
}

interface SaavnDownloadItem {
  quality?: string;
  url?: string;
}

interface SaavnArtistItem {
  name?: string;
}

interface SaavnSongItem {
  id?: string;
  name?: string;
  duration?: number | string | null;
  language?: string;
  album?: {
    name?: string;
  };
  artists?: {
    primary?: SaavnArtistItem[];
    all?: SaavnArtistItem[];
  };
  image?: SaavnImageItem[];
  downloadUrl?: SaavnDownloadItem[];
}

interface SaavnSearchResponse {
  success?: boolean;
  data?: {
    results?: SaavnSongItem[];
  };
}

interface AudiusTrackItem {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  user?: {
    name?: string;
  };
  artwork?: {
    '480x480'?: string;
    '150x150'?: string;
    '1000x1000'?: string;
  };
}

interface AudiusSearchResponse {
  data?: AudiusTrackItem[];
}

interface ITunesResultItem {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  artworkUrl30?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
}

interface ITunesSearchResponse {
  results?: ITunesResultItem[];
}

const SAAVN_API_BASES = ['https://saavn.sumit.co/api'];
const searchCache = new Map<string, Track[]>();
const posterCache = new Map<string, { primary: string; fallback?: string; dataUrl?: string } | null>();

function decodeHtmlEntities(input?: string): string {
  if (!input) return '';
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#x27;/gi, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function pickSaavnAudioUrl(downloads?: SaavnDownloadItem[]): string {
  if (!Array.isArray(downloads) || downloads.length === 0) return '';
  const preferred = ['320kbps', '160kbps', '96kbps', '48kbps', '12kbps'];
  for (const q of preferred) {
    const match = downloads.find((d) => d.quality === q && d.url);
    if (match?.url) return match.url;
  }
  const last = [...downloads].reverse().find((d) => d.url);
  return last?.url || '';
}

function pickSaavnImages(images?: SaavnImageItem[]): { primary: string; fallback?: string } {
  if (!Array.isArray(images) || images.length === 0) {
    return { primary: '' };
  }
  const hi =
    images.find((i) => i.quality === '500x500' && i.url)?.url ||
    [...images].reverse().find((i) => i.url)?.url ||
    '';
  const med =
    images.find((i) => i.quality === '150x150' && i.url)?.url ||
    images.find((i) => i.url)?.url;
  return { primary: hi, fallback: med && med !== hi ? med : undefined };
}

function mapSaavnResults(items: SaavnSongItem[]): Track[] {
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const tracks: Track[] = [];

  for (const item of items) {
    if (!item.id || !item.name) continue;
    const streamUrl = pickSaavnAudioUrl(item.downloadUrl);
    if (!streamUrl) continue;
    if (seenIds.has(item.id)) continue;

    const title = decodeHtmlEntities(item.name);
    const primaryArtists =
      item.artists?.primary
        ?.map((a) => decodeHtmlEntities(a.name))
        .filter(Boolean)
        .join(', ') ||
      item.artists?.all
        ?.map((a) => decodeHtmlEntities(a.name))
        .filter(Boolean)
        .slice(0, 2)
        .join(', ') ||
      'Unknown Artist';

    const sig = `${title.toLowerCase()}::${primaryArtists.toLowerCase()}`;
    if (seenSignatures.has(sig)) continue;

    seenIds.add(item.id);
    seenSignatures.add(sig);

    const { primary, fallback } = pickSaavnImages(item.image);
    const rawDuration = Number(item.duration);
    const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : 0;

    tracks.push({
      id: `saavn-${item.id}`,
      title,
      artist: primaryArtists,
      album: decodeHtmlEntities(item.album?.name) || 'Movie Soundtrack',
      duration,
      artworkUrl: primary || catLatestImg,
      fallbackArtworkUrl: fallback,
      artworkSource: primary ? 'poster' : undefined,
      source: 'stream',
      streamUrl,
      format: 'AAC',
      addedAt: Date.now(),
    });
  }

  return tracks;
}

async function querySaavnRaw(
  term: string,
  limit = 40,
  page = 0
): Promise<SaavnSongItem[]> {
  for (const base of SAAVN_API_BASES) {
    try {
      const url = `${base}/search/songs?query=${encodeURIComponent(
        term
      )}&limit=${limit}&page=${page}`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const json = (await res.json()) as SaavnSearchResponse;
      if (json.success && Array.isArray(json.data?.results)) {
        return json.data.results;
      }
    } catch {
      // Try next mirror or fallback
    }
  }
  return [];
}

async function queryAudiusFullTracks(term: string, limit = 25): Promise<Track[]> {
  try {
    const url = `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(
      term
    )}&limit=${limit}&app_name=SiddhiPlay`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as AudiusSearchResponse;
    const items = json.data || [];
    return items
      .filter((t) => t.id && t.title && (t.duration ?? 0) > 35)
      .map((t) => ({
        id: `audius-${t.id}`,
        title: t.title!,
        artist: t.user?.name || 'Independent Artist',
        album: t.genre || 'Online Full Track',
        duration: t.duration || 0,
        artworkUrl:
          t.artwork?.['480x480'] ||
          t.artwork?.['1000x1000'] ||
          t.artwork?.['150x150'] ||
          catLatestImg,
        fallbackArtworkUrl: t.artwork?.['150x150'],
        artworkSource: t.artwork ? 'poster' : undefined,
        source: 'stream' as const,
        streamUrl: `https://api.audius.co/v1/tracks/${t.id}/stream?app_name=SiddhiPlay`,
        format: 'MP3',
        addedAt: Date.now(),
      }));
  } catch {
    return [];
  }
}

function upgradeArtworkUrl(url?: string): string {
  if (!url) return '';
  return url.replace(/\/\d+x\d+(bb)?(-[0-9]+)?\./, '/400x400$1.');
}

function mapITunesResults(items: ITunesResultItem[]): Track[] {
  const seenIds = new Set<number>();
  const seenSignatures = new Set<string>();
  const tracks: Track[] = [];

  for (const item of items) {
    if (!item.previewUrl || !item.trackName || !item.trackId) continue;
    if (seenIds.has(item.trackId)) continue;

    const sig = `${item.trackName.trim().toLowerCase()}::${(item.artistName || '').trim().toLowerCase()}`;
    if (seenSignatures.has(sig)) continue;

    seenIds.add(item.trackId);
    seenSignatures.add(sig);

    const rawArtwork = item.artworkUrl100 || item.artworkUrl60 || item.artworkUrl30 || '';
    const hiResArtwork = upgradeArtworkUrl(rawArtwork) || rawArtwork;

    tracks.push({
      id: `online-${item.trackId}`,
      title: item.trackName,
      artist: item.artistName || 'Unknown Artist',
      album: item.collectionName || item.primaryGenreName || 'Movie Soundtrack',
      duration: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 30,
      artworkUrl: hiResArtwork || catLatestImg,
      fallbackArtworkUrl: rawArtwork || undefined,
      source: 'stream',
      streamUrl: item.previewUrl,
      format: 'AAC',
      addedAt: Date.now(),
    });
  }
  return tracks;
}

function fetchJsonp(url: string): Promise<ITunesSearchResponse> {
  return new Promise((resolve, reject) => {
    const cbName = `siddhi_cb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('Online music request timed out.'));
    }, 10000);

    const cleanup = () => {
      window.clearTimeout(timeout);
      delete (window as unknown as Record<string, unknown>)[cbName];
      script.remove();
    };

    (window as unknown as Record<string, unknown>)[cbName] = (
      data: ITunesSearchResponse
    ) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('Network error loading online songs.'));
    };

    script.src = `${url}&callback=${cbName}`;
    document.body.appendChild(script);
  });
}

async function queryITunesRaw(
  term: string,
  limit: number,
  country = 'IN'
): Promise<ITunesResultItem[]> {
  const endpoint = `https://itunes.apple.com/search?term=${encodeURIComponent(
    term
  )}&country=${country}&media=music&entity=song&limit=${limit}`;

  try {
    const res = await fetch(endpoint);
    if (res.ok) {
      const data = (await res.json()) as ITunesSearchResponse;
      return data.results || [];
    }
  } catch {
    // Fallback to JSONP below
  }

  try {
    const data = await fetchJsonp(endpoint);
    return data.results || [];
  } catch {
    return [];
  }
}

/**
 * Searches full-length online songs (60 to 120+ tracks) with real movie/album posters.
 * Uses full-track streaming catalog first, with Audius & iTunes fallbacks if needed.
 */
export async function searchOnlineSongs(
  query: string,
  limit = 60
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const cacheKey = `full::${trimmed.toLowerCase()}::${limit}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  const pageRequests: Promise<SaavnSongItem[]>[] = [
    querySaavnRaw(trimmed, 40, 0),
    querySaavnRaw(trimmed, 40, 1),
  ];
  if (limit > 80) {
    pageRequests.push(querySaavnRaw(trimmed, 40, 2));
  }

  const saavnPages = await Promise.all(pageRequests);
  let tracks = mapSaavnResults(saavnPages.flat());

  if (tracks.length < 15) {
    const audius = await queryAudiusFullTracks(trimmed, 25);
    const seen = new Set(tracks.map((t) => t.title.toLowerCase()));
    for (const a of audius) {
      if (!seen.has(a.title.toLowerCase())) {
        tracks.push(a);
      }
    }
  }

  if (tracks.length === 0) {
    const [inResults, usResults] = await Promise.all([
      queryITunesRaw(trimmed, Math.min(100, limit), 'IN'),
      queryITunesRaw(trimmed, 30, 'US'),
    ]);
    tracks = mapITunesResults([...inResults, ...usResults]);
  }

  const finalTracks = tracks.slice(0, limit);
  if (finalTracks.length > 0) {
    searchCache.set(cacheKey, finalTracks);
  }
  return finalTracks;
}

/**
 * Loads up to 60 full-length songs for Latest, Hindi, Punjabi, Bhojpuri, and Haryanvi categories.
 */
export async function fetchCategorySongs(
  category: OnlineCategory
): Promise<Track[]> {
  const cacheKey = `cat_full::${category.id}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  const batches = await Promise.all(
    category.queries.map((q) => querySaavnRaw(q, 25, 0))
  );
  let merged = mapSaavnResults(batches.flat()).slice(0, 60);

  if (merged.length === 0) {
    const fallbackBatches = await Promise.all(
      category.queries.map((q) => queryITunesRaw(q, 25, 'IN'))
    );
    merged = mapITunesResults(fallbackBatches.flat()).slice(0, 60);
  }

  if (merged.length > 0) {
    searchCache.set(cacheKey, merged);
  }
  return merged;
}

export async function fetchPosterDataUrl(imageUrl: string): Promise<string | undefined> {
  if (!imageUrl || imageUrl.startsWith('data:')) return imageUrl || undefined;
  try {
    const res = await fetch(imageUrl, { mode: 'cors' });
    if (!res.ok) return undefined;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size < 512) return undefined;
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

/**
 * Fetches the actual movie/album poster URL for an imported local song using deep filename cleaning
 * and multi-step fallback queries across iTunes & Indian music catalog.
 */
export async function fetchSongPoster(
  title: string,
  artist?: string,
  album?: string
): Promise<{ primary: string; fallback?: string; dataUrl?: string } | null> {
  const cleanTitle = cleanTrackLabel(
    title.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[-_]+/g, ' ')
  );
  const bracketHintMatch = title.match(/\(([^)]+)\)/);
  const bracketHint = bracketHintMatch ? cleanTrackLabel(bracketHintMatch[1]) : '';
  const cleanArtist =
    artist && artist !== 'Local Device'
      ? cleanTrackLabel(artist.replace(/[-_]+/g, ' '))
      : '';
  const cleanAlbum =
    album && album !== 'Device Imports'
      ? cleanTrackLabel(album.replace(/[-_]+/g, ' '))
      : '';

  const cacheKey = `${cleanTitle}::${cleanArtist}::${cleanAlbum}`.toLowerCase();
  if (!cleanTitle && !bracketHint) return null;
  if (posterCache.has(cacheKey)) {
    const cached = posterCache.get(cacheKey);
    if (cached) return cached;
  }

  const queries: { term: string; country: 'IN' | 'US' }[] = [];
  if (cleanTitle && cleanArtist) {
    queries.push({ term: `${cleanTitle} ${cleanArtist}`, country: 'IN' });
  }
  if (cleanTitle) {
    queries.push({ term: cleanTitle, country: 'IN' });
  }
  if (cleanTitle && bracketHint) {
    queries.push({ term: `${cleanTitle} ${bracketHint}`, country: 'IN' });
  }
  if (cleanTitle && cleanAlbum) {
    queries.push({ term: `${cleanTitle} ${cleanAlbum}`, country: 'IN' });
  }
  const words = cleanTitle.split(/\s+/).filter((w) => w.length > 1);
  const shortWords4 = words.slice(0, 4).join(' ');
  const shortWords3 = words.slice(0, 3).join(' ');
  const shortWords2 = words.slice(0, 2).join(' ');
  if (shortWords4 && shortWords4 !== cleanTitle) {
    queries.push({ term: shortWords4, country: 'IN' });
  }
  if (shortWords3 && shortWords3 !== cleanTitle && shortWords3 !== shortWords4) {
    queries.push({ term: shortWords3, country: 'IN' });
  }
  if (shortWords2 && shortWords2.length >= 5 && shortWords2 !== shortWords3) {
    queries.push({ term: shortWords2, country: 'IN' });
  }
  if (cleanTitle) {
    queries.push({ term: cleanTitle, country: 'US' });
  }

  let matchedItem: ITunesResultItem | undefined;
  let hadValidResponse = false;
  for (const q of queries) {
    if (q.term.length < 2) continue;
    const results = await queryITunesRaw(q.term, 5, q.country);
    if (Array.isArray(results)) {
      hadValidResponse = true;
    }
    matchedItem = results.find((r) => r.artworkUrl100 || r.artworkUrl60);
    if (matchedItem) break;
  }

  if (matchedItem) {
    const raw = matchedItem.artworkUrl100 || matchedItem.artworkUrl60 || '';
    const primary = upgradeArtworkUrl(raw) || raw;
    if (primary) {
      const dataUrl = await fetchPosterDataUrl(primary);
      const poster = { primary, fallback: raw || undefined, dataUrl };
      posterCache.set(cacheKey, poster);
      return poster;
    }
  }

  // Secondary fallback: Saavn catalog poster (especially good for Bhojpuri / Haryanvi / Desi tracks)
  const saavnTerm = cleanArtist ? `${cleanTitle} ${cleanArtist}` : cleanTitle;
  const saavnItems = await querySaavnRaw(saavnTerm, 3, 0);
  if (saavnItems.length > 0) {
    const picked = pickSaavnImages(saavnItems[0].image);
    if (picked.primary) {
      const poster = { primary: picked.primary, fallback: picked.fallback };
      posterCache.set(cacheKey, poster);
      return poster;
    }
  }

  if (hadValidResponse && navigator.onLine) {
    posterCache.set(cacheKey, null);
  }
  return null;
}
