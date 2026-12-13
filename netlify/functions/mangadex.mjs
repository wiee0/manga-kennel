const API = 'https://api.mangadex.org';
const UA = 'NightstarMangaReader/1.0 (personal non-commercial manga reader)';

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=30, s-maxage=60',
      ...extra,
    },
  });
}

function allowedImage(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const uploadsHost = u.hostname === 'uploads.mangadex.org';
    const cover = uploadsHost && u.pathname.startsWith('/covers/');
    const chapterPath = /(?:^|\/)data(?:-saver)?\/[^/]+\/[^/]+$/.test(u.pathname);
    const chapterHost = uploadsHost || u.hostname === 'mangadex.network' || u.hostname.endsWith('.mangadex.network');
    const chapter = chapterHost && chapterPath;
    return cover || chapter;
  } catch { return false; }
}

export default async (request) => {
  const url = new URL(request.url);
  if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);

  const image = url.searchParams.get('image');
  if (image) {
    if (!allowedImage(image)) return json({ error: 'Image URL is not an allowed MangaDex image host.' }, 400);
    try {
      const upstream = await fetch(image, { headers: { 'User-Agent': UA } });
      if (!upstream.ok) return json({ error: `MangaDex image server HTTP ${upstream.status}` }, upstream.status);
      const headers = new Headers({
        'Content-Type': upstream.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
      });
      return new Response(upstream.body, { status: 200, headers });
    } catch (error) {
      return json({ error: error.message || 'Image proxy failed' }, 502);
    }
  }

  const route = url.searchParams.get('route');
  if (!route || !route.startsWith('/') || route.includes('..') || route.startsWith('//')) {
    return json({ error: 'Invalid MangaDex API route.' }, 400);
  }

  const upstreamUrl = new URL(`${API}${route}`);
  for (const [key, value] of url.searchParams.entries()) {
    if (key === 'route' || key === 'image') continue;
    upstreamUrl.searchParams.append(key, value);
  }

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json', 'User-Agent': UA },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': upstream.ok ? 'public, max-age=30, s-maxage=60' : 'no-store',
      },
    });
  } catch (error) {
    return json({ error: error.message || 'Không thể kết nối MangaDex.' }, 502);
  }
};
