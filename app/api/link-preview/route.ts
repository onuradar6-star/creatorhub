import { NextRequest, NextResponse } from 'next/server';

const MAX_IMAGES = 5;

function decodeHtml(str: string) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function extractMeta(html: string, property: string): string | null {
  const regex = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const reverseRegex = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    'i'
  );
  const raw = html.match(regex)?.[1] || html.match(reverseRegex)?.[1] || null;
  return raw ? decodeHtml(raw) : null;
}

function resolveUrl(rawUrl: string, baseUrl: string): string | null {
  try {
    if (!rawUrl || rawUrl.startsWith('data:')) return null;
    const absolute = new URL(rawUrl, baseUrl).href;
    if (!absolute.startsWith('http://') && !absolute.startsWith('https://')) {
      return null;
    }
    return absolute;
  } catch {
    return null;
  }
}

function isUsefulImage(url: string): boolean {
  const lower = url.toLowerCase();
  const blocked = [
    '.svg',
    '.ico',
    'favicon',
    'logo',
    'avatar',
    'sprite',
    'emoji',
    'pixel',
    '1x1',
    'badge',
    'tracking',
    'doubleclick',
    'googlesyndication',
  ];
  return !blocked.some((word) => lower.includes(word));
}

function extractYoutubeId(parsed: URL): string | null {
  if (parsed.hostname.includes('youtu.be')) {
    return parsed.pathname.replace('/', '').split('/')[0] || null;
  }
  if (parsed.hostname.includes('youtube.com')) {
    const v = parsed.searchParams.get('v');
    if (v) return v;
    const parts = parsed.pathname.split('/').filter(Boolean);
    const embedIdx = parts.indexOf('embed');
    if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1];
    const shortsIdx = parts.indexOf('shorts');
    if (shortsIdx !== -1 && parts[shortsIdx + 1]) return parts[shortsIdx + 1];
  }
  return null;
}

function getAutoScreenshotUrl(targetUrl: string): string {
  return `https://image.thum.io/get/width/1200/crop/630/noanimate/${targetUrl}`;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'URL gerekli' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return NextResponse.json({ error: 'Geçersiz protokol' }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: 'Geçersiz URL' }, { status: 400 });
  }

  const targetUrl = parsed.toString();
  const domain = parsed.hostname.replace(/^www\./, '');
  const favicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  const fallbackScreenshot = getAutoScreenshotUrl(targetUrl);

  // 1. YOUTUBE ÖZEL ÇÖZÜM
  const ytId = extractYoutubeId(parsed);
  if (ytId) {
    try {
      const watchUrl = `https://www.youtube.com/watch?v=${ytId}`;
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`
      );

      let ytTitle = 'YouTube Videosu';
      let ytAuthor = '';

      if (oembedRes.ok) {
        const oembed = await oembedRes.json();
        if (oembed.title) ytTitle = String(oembed.title);
        if (oembed.author_name) ytAuthor = String(oembed.author_name);
      }

      const ytImages = [
        `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
        `https://img.youtube.com/vi/${ytId}/1.jpg`,
        `https://img.youtube.com/vi/${ytId}/2.jpg`,
        `https://img.youtube.com/vi/${ytId}/3.jpg`,
      ];

      return NextResponse.json({
        title: ytTitle.slice(0, 120),
        description: ytAuthor
          ? `${ytAuthor} kanalından YouTube videosu.`
          : 'YouTube video paylaşımı.',
        image: ytImages[0],
        images: ytImages,
        domain: 'youtube.com',
        favicon,
      });
    } catch {
      // oEmbed başarısız olursa normal akışa düşsün
    }
  }

  // 2. DİĞER TÜM WEB SİTELERİ VE TARAYICI OYUNLARI
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; CreatorHubBot/1.0; +https://vercel.app)',
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({
        title: domain,
        description: '',
        image: fallbackScreenshot,
        images: [fallbackScreenshot],
        domain,
        favicon,
      });
    }

    const html = await res.text();

    const title =
      extractMeta(html, 'og:title') ||
      extractMeta(html, 'twitter:title') ||
      decodeHtml(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || '') ||
      parsed.hostname;

    const description =
      extractMeta(html, 'og:description') ||
      extractMeta(html, 'twitter:description') ||
      extractMeta(html, 'description') ||
      '';

    const imageSet = new Set<string>();

    const metaImages = [
      extractMeta(html, 'og:image'),
      extractMeta(html, 'twitter:image'),
    ];
    for (const img of metaImages) {
      if (img) {
        const resolved = resolveUrl(img, targetUrl);
        if (resolved && isUsefulImage(resolved)) {
          imageSet.add(resolved);
        }
      }
    }

    if (imageSet.size < MAX_IMAGES) {
      const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
      let match: RegExpExecArray | null;
      while ((match = imgRegex.exec(html)) !== null && imageSet.size < MAX_IMAGES) {
        const resolved = resolveUrl(match[1], targetUrl);
        if (resolved && isUsefulImage(resolved)) {
          imageSet.add(resolved);
        }
      }
    }

    const images = Array.from(imageSet).slice(0, MAX_IMAGES);

    // Sitede hiç og:image veya uygun görsel yoksa otomatik canlı ekran görüntüsü kullan
    if (images.length === 0) {
      images.push(fallbackScreenshot);
    }

    return NextResponse.json({
      title: title.slice(0, 120),
      description: description.slice(0, 260),
      image: images[0],
      images,
      domain,
      favicon,
    });
  } catch {
    return NextResponse.json({
      title: domain,
      description: '',
      image: fallbackScreenshot,
      images: [fallbackScreenshot],
      domain,
      favicon,
    });
  }
}