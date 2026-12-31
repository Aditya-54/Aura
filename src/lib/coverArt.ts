/**
 * Free, no-key album art lookup via Apple iTunes Search API (CORS-enabled).
 * Lets YouTube Music searches & extension tracks auto-match scene colors to cover art.
 */
const cache = new Map<string, string | null>();

export async function lookupCoverArt(title: string, artist: string): Promise<string | null> {
  const cleanTitle = title.replace(/\s*[\(\[].*?[\)\]]\s*/g, ' ').trim();
  const primaryArtist = artist.split(',')[0].trim();
  const key = `${cleanTitle.toLowerCase()}::${primaryArtist.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key) ?? null;

  try {
    const q = encodeURIComponent(`${cleanTitle} ${primaryArtist}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=3`);
    if (!res.ok) {
      cache.set(key, null);
      return null;
    }
    const data = (await res.json()) as {
      results?: { artworkUrl100?: string }[];
    };
    const rawUrl = data.results?.[0]?.artworkUrl100;
    if (!rawUrl) {
      cache.set(key, null);
      return null;
    }
    // Upgrade 100x100 thumbnail to crisp 600x600 artwork
    const hdUrl = rawUrl.replace(/100x100bb\./i, '600x600bb.');
    cache.set(key, hdUrl);
    return hdUrl;
  } catch {
    return null;
  }
}
