import { NextRequest, NextResponse } from 'next/server';

function extractMeta(html: string, property: string): string | null {
  const regex = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const reverseRegex = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    'i'
  );
  return html.match(regex)?.[1] || html.match(reverseRegex)?.[1] || null;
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

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; CreatorHubBot/1.0; +https://vercel.app)',
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Siteye ulaşılamadı' },
        { status: 400 }
      );
    }

    const html = await res.text();

    const title =
      extractMeta(html, 'og:title') ||
      extractMeta(html, 'twitter:title') ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() ||
      parsed.hostname;

    const description =
      extractMeta(html, 'og:description') ||
      extractMeta(html, 'twitter:description') ||
      extractMeta(html, 'description') ||
      '';

    let image =
      extractMeta(html, 'og:image') ||
      extractMeta(html, 'twitter:image') ||
      null;

    // YouTube linkiyse doğrudan yüksek kaliteli kapak görselini al
    if (
      !image &&
      (parsed.hostname.includes('youtube.com') ||
        parsed.hostname.includes('youtu.be'))
    ) {
      const videoId = parsed.hostname.includes('youtu.be')
        ? parsed.pathname.slice(1)
        : parsed.searchParams.get('v');
      if (videoId) {
        image = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
      }
    }

    // Göreceli görsel yolunu tam URL'ye çevir
    if (image && image.startsWith('/')) {
      image = `${parsed.origin}${image}`;
    }

    return NextResponse.json({
      title: title.slice(0, 120),
      description: description.slice(0, 260),
      image,
      domain: parsed.hostname.replace(/^www\./, ''),
    });
  } catch {
    return NextResponse.json(
      { error: 'Önizleme alınamadı' },
      { status: 500 }
    );
  }
}