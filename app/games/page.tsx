'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

interface GameProject {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  demo_url: string | null;
  project_url: string | null;
  image_url: string | null;
  ai_tools: string[] | null;
  tags: string[] | null;
  created_at: string;
  user_id: string;
  profiles?: {
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

export default function GamesPage() {
  const [games, setGames] = useState<GameProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedTool, setSelectedTool] = useState<string>('Tümü');
  const [selectedGenre, setSelectedGenre] = useState<string>('Tümü');

  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    async function loadGames() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('id, title, description, category, demo_url, project_url, image_url, ai_tools, tags, created_at, user_id')
          .eq('category', 'Tarayıcı Oyunu')
          .order('created_at', { ascending: false });

        if (error || !data) {
          setGames([]);
          return;
        }

        const userIds = Array.from(new Set(data.map((g) => g.user_id).filter(Boolean)));
        const profileMap = new Map<
          string,
          { username: string | null; display_name: string | null; avatar_url: string | null }
        >();

        if (userIds.length > 0) {
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .in('id', userIds);

          (profilesData || []).forEach((p) => {
            profileMap.set(p.id, {
              username: p.username,
              display_name: p.display_name,
              avatar_url: p.avatar_url,
            });
          });
        }

        const merged: GameProject[] = data.map((g) => ({
          ...g,
          profiles: profileMap.get(g.user_id) || null,
        }));

        setGames(merged);
      } finally {
        setLoading(false);
      }
    }

    loadGames();
  }, []);

  const availableGenres = Array.from(
    new Set(
      games.flatMap((g) =>
        Array.isArray(g.tags) ? g.tags.map((t) => t.replace(/^#/, '').trim()).filter(Boolean) : []
      )
    )
  ).slice(0, 10);

  const availableTools = Array.from(
    new Set(
      games.flatMap((g) => (Array.isArray(g.ai_tools) ? g.ai_tools : []))
    )
  ).slice(0, 8);

  const filteredGames = games.filter((game) => {
    const matchesSearch =
      !search.trim() ||
      game.title.toLowerCase().includes(search.toLowerCase()) ||
      (game.description || '').toLowerCase().includes(search.toLowerCase()) ||
      (game.tags || []).some((t) => t.toLowerCase().includes(search.toLowerCase()));

    const matchesGenre =
      selectedGenre === 'Tümü' ||
      (game.tags || []).some(
        (t) => t.replace(/^#/, '').trim().toLowerCase() === selectedGenre.toLowerCase()
      );

    const matchesTool =
      selectedTool === 'Tümü' ||
      (game.ai_tools || []).some((t) => t.toLowerCase() === selectedTool.toLowerCase());

    return matchesSearch && matchesGenre && matchesTool;
  });

  const spotlightGame = games.length > 0 ? games[0] : null;

  function handleRandomGame() {
    if (games.length === 0 || isSpinning) return;
    setIsSpinning(true);
    setHighlightedId(null);

    let ticks = 0;
    const interval = setInterval(() => {
      const randomItem = games[Math.floor(Math.random() * games.length)];
      setHighlightedId(randomItem.id);
      ticks += 1;

      if (ticks >= 10) {
        clearInterval(interval);
        const winner = games[Math.floor(Math.random() * games.length)];
        setHighlightedId(winner.id);
        setIsSpinning(false);

        const el = document.getElementById(`game-card-${winner.id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }, 90);
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-12">
      {/* Özel Animasyon Stilleri */}
      <style jsx global>{`
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px) rotate(-6deg); }
          50% { transform: translateY(-14px) rotate(6deg); }
        }
        @keyframes floatDelayed {
          0%, 100% { transform: translateY(0px) rotate(5deg); }
          50% { transform: translateY(12px) rotate(-8deg); }
        }
        @keyframes floatReverse {
          0%, 100% { transform: translateY(4px) rotate(0deg); }
          50% { transform: translateY(-10px) rotate(10deg); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-float-slow { animation: floatSlow 6s ease-in-out infinite; }
        .animate-float-delayed { animation: floatDelayed 7s ease-in-out infinite; }
        .animate-float-reverse { animation: floatReverse 5.5s ease-in-out infinite; }
        .animate-fade-up { animation: fadeUp 0.45s ease-out both; }
      `}</style>

      <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero / Karşılama Alanı - Şeffaf Mor/Lila Cam Efekti */}
        <section className="relative mb-8 overflow-hidden rounded-3xl border border-purple-300/60 bg-gradient-to-br from-purple-200/65 via-fuchsia-100/55 to-indigo-200/65 p-6 shadow-xl shadow-purple-500/10 backdrop-blur-xl sm:p-8">
          {/* Yüzen Arcade İkonları (Köşelerde ve z-0) */}
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
            <span className="absolute -top-1 right-4 text-4xl opacity-35 animate-float-delayed sm:text-5xl">
              👾
            </span>
            <span className="absolute -bottom-2 right-8 text-4xl opacity-30 animate-float-slow sm:text-5xl">
              🎮
            </span>
            <span className="absolute bottom-3 left-4 text-2xl opacity-30 animate-float-reverse sm:text-3xl">
              ⚡
            </span>
          </div>

          <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/40 bg-purple-600/15 px-3 py-1 text-xs font-semibold text-purple-900 backdrop-blur-md">
                  <span className="animate-bounce">🎮</span>
                  <span>Oyun Salonu</span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-900">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                  </span>
                  <span>{games.length} Oyun Yayında</span>
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-purple-950 sm:text-5xl">
                AI Tarayıcı Oyunları
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-800 sm:text-base">
                Kurulum yok, indirme yok. Topluluğun Cursor, Claude, Bolt gibi araçlarla yaptığı
                mini oyunları tek tıkla dene, skorunu yorumlarda paylaş!
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {games.length > 0 && (
                <button
                  type="button"
                  onClick={handleRandomGame}
                  disabled={isSpinning}
                  className="group inline-flex items-center gap-2 rounded-xl border border-fuchsia-400/50 bg-white/70 px-4 py-2.5 text-sm font-semibold text-fuchsia-900 shadow-sm backdrop-blur-md transition hover:scale-105 hover:bg-white active:scale-95 disabled:opacity-70"
                >
                  <span className={isSpinning ? 'animate-spin' : 'transition group-hover:rotate-12'}>
                    🎲
                  </span>
                  <span>{isSpinning ? 'Seçiliyor...' : 'Şansını Dene'}</span>
                </button>
              )}

              <Link
                href="/projects/new?type=game"
                style={{ color: '#ffffff' }}
                className="rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:scale-105 hover:from-purple-500 hover:to-indigo-500 active:scale-95"
              >
                + Oyununu Paylaş
              </Link>
              <Link
                href="/feed"
                className="rounded-xl border border-purple-300/70 bg-white/70 px-4 py-2.5 text-sm font-semibold text-purple-950 backdrop-blur-md transition hover:bg-white"
              >
                Akışa Dön
              </Link>
            </div>
          </div>

          {/* Arama & Filtreler */}
          <div className="relative z-10 mt-6 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Oyun veya etiket ara..."
                className="w-full rounded-xl border border-purple-300/70 bg-white/85 px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-500 shadow-sm outline-none transition focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 sm:max-w-xs"
              />

              {availableTools.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-purple-900">AI Aracı:</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTool('Tümü')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                      selectedTool === 'Tümü'
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-purple-300/70 bg-white/70 text-purple-950 hover:bg-white'
                    }`}
                  >
                    Tümü
                  </button>
                  {availableTools.map((tool) => (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => setSelectedTool(tool)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                        selectedTool === tool
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-purple-300/70 bg-white/70 text-purple-950 hover:bg-white'
                      }`}
                    >
                      {tool}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {availableGenres.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-purple-300/50 pt-3">
                <span className="text-[11px] font-semibold text-purple-900">Tür:</span>
                <button
                  type="button"
                  onClick={() => setSelectedGenre('Tümü')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                    selectedGenre === 'Tümü'
                      ? 'border-purple-500 bg-purple-600 text-white'
                      : 'border-purple-300/70 bg-white/70 text-purple-950 hover:bg-white'
                  }`}
                >
                  Tümü
                </button>
                {availableGenres.map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                      selectedGenre === genre
                        ? 'border-purple-500 bg-purple-600 text-white'
                        : 'border-purple-300/70 bg-white/70 text-purple-950 hover:bg-white'
                    }`}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Öne Çıkan / Günün Oyunu Vitrini */}
        {!loading && spotlightGame && !search.trim() && selectedGenre === 'Tümü' && selectedTool === 'Tümü' && (
          <section className="mb-8 animate-fade-up overflow-hidden rounded-2xl border border-amber-300/70 bg-gradient-to-r from-amber-100/70 via-purple-50/70 to-indigo-100/70 p-4 shadow-lg shadow-purple-500/5 backdrop-blur-xl sm:p-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Link
                href={`/projects/${spotlightGame.id}`}
                className="relative h-40 w-full shrink-0 overflow-hidden rounded-xl bg-purple-100 sm:h-32 sm:w-56"
              >
                {spotlightGame.image_url || spotlightGame.demo_url || spotlightGame.project_url ? (
                  <img
                    src={
                      spotlightGame.image_url ||
                      `https://image.thum.io/get/width/1200/crop/630/noanimate/${
                        spotlightGame.demo_url || spotlightGame.project_url
                      }`
                    }
                    alt={spotlightGame.title}
                    className="h-full w-full object-cover transition duration-500 hover:scale-110"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-4xl">⭐</div>
                )}
              </Link>

              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  <span>⭐</span>
                  <span>Öne Çıkan Oyun</span>
                </span>
                <h2 className="mt-2 truncate text-xl font-extrabold text-zinc-900">
                  {spotlightGame.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-sm text-zinc-700">
                  {spotlightGame.description || 'Oyun Salonu’ndaki en yeni oyunu hemen keşfet ve oyna!'}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/projects/${spotlightGame.id}`}
                  className="rounded-xl border border-purple-300/70 bg-white/80 px-4 py-2.5 text-xs font-semibold text-purple-950 transition hover:bg-white"
                >
                  Detay
                </Link>
                {(spotlightGame.demo_url || spotlightGame.project_url) && (
                  <a
                    href={spotlightGame.demo_url || spotlightGame.project_url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-zinc-950 shadow-md shadow-amber-500/20 transition hover:scale-105 hover:bg-amber-300 active:scale-95"
                  >
                    ▶ Hemen Oyna
                  </a>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Oyun Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-purple-200/60 bg-purple-100/40"
              />
            ))}
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="rounded-2xl border border-purple-200/70 bg-white/75 px-6 py-16 text-center shadow-sm backdrop-blur-md animate-fade-up">
            <p className="text-5xl animate-bounce">🎮</p>
            <h2 className="mt-4 text-lg font-bold text-zinc-900">
              {games.length === 0
                ? 'Henüz oyun eklenmemiş'
                : 'Aramana uygun oyun bulunamadı'}
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              {games.length === 0
                ? "İlk tarayıcı oyununu sen paylaş, Oyun Salonu'nun açılışını yap!"
                : 'Farklı bir kelime, tür veya AI aracı filtresi deneyebilirsin.'}
            </p>
            <Link
              href="/projects/new?type=game"
              style={{ color: '#ffffff' }}
              className="mt-5 inline-flex rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:scale-105 hover:from-purple-500 hover:to-indigo-500 active:scale-95"
            >
              + İlk Oyunu Paylaş
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGames.map((game, idx) => {
              const playUrl = game.demo_url || game.project_url;
              const coverImage =
                game.image_url ||
                (playUrl
                  ? `https://image.thum.io/get/width/1200/crop/630/noanimate/${playUrl}`
                  : null);
              const isHighlighted = highlightedId === game.id;

              return (
                <article
                  key={game.id}
                  id={`game-card-${game.id}`}
                  style={{ animationDelay: `${Math.min(idx * 60, 360)}ms` }}
                  className={`animate-fade-up group flex flex-col overflow-hidden rounded-2xl border backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 ${
                    isHighlighted
                      ? 'border-fuchsia-500 bg-fuchsia-50/90 ring-4 ring-fuchsia-400/30 shadow-2xl shadow-fuchsia-500/20 scale-[1.02]'
                      : 'border-purple-200/70 bg-white/80 hover:border-purple-400 hover:bg-white hover:shadow-xl hover:shadow-purple-500/10'
                  }`}
                >
                  {/* Kapak Görseli */}
                  <Link
                    href={`/projects/${game.id}`}
                    className="relative block h-48 w-full overflow-hidden bg-gradient-to-br from-purple-100 via-fuchsia-50 to-indigo-100"
                  >
                    {coverImage ? (
                      <img
                        src={coverImage}
                        alt={game.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-5xl transition group-hover:scale-110">
                        🎮
                      </div>
                    )}

                    <span className="absolute top-3 left-3 rounded-lg border border-purple-300/60 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-purple-900 backdrop-blur-md">
                      {isHighlighted ? '🎲 Seçildi!' : '🎮 Oyun'}
                    </span>
                  </Link>

                  {/* İçerik */}
                  <div className="flex flex-1 flex-col p-5">
                    <Link href={`/projects/${game.id}`}>
                      <h2 className="line-clamp-1 text-lg font-bold text-zinc-900 transition group-hover:text-purple-700">
                        {game.title}
                      </h2>
                    </Link>

                    <p className="mt-1.5 line-clamp-2 text-sm text-zinc-600">
                      {game.description || 'Bu tarayıcı oyununu hemen dene ve yorumlarını paylaş.'}
                    </p>

                    {game.tags && game.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {game.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-800"
                          >
                            #{tag.replace(/^#/, '')}
                          </span>
                        ))}
                      </div>
                    )}

                    {game.ai_tools && game.ai_tools.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {game.ai_tools.slice(0, 3).map((tool) => (
                          <span
                            key={tool}
                            className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Alt Bar */}
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-purple-100 pt-4">
                      <Link
                        href={
                          game.profiles?.username
                            ? `/${game.profiles.username}`
                            : `/projects/${game.id}`
                        }
                        className="flex min-w-0 items-center gap-2 text-xs text-zinc-600 hover:text-purple-900"
                      >
                        {game.profiles?.avatar_url ? (
                          <img
                            src={game.profiles.avatar_url}
                            alt={game.profiles.username || 'user'}
                            className="h-6 w-6 rounded-full object-cover ring-1 ring-purple-200"
                          />
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-200 text-[10px] font-bold text-purple-900">
                            {(
                              game.profiles?.display_name ||
                              game.profiles?.username ||
                              'O'
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                        )}
                        <span className="truncate font-medium">
                          {game.profiles?.display_name ||
                            game.profiles?.username ||
                            'Üretici'}
                        </span>
                      </Link>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/projects/${game.id}`}
                          className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-xs font-medium text-purple-900 transition hover:bg-purple-100"
                        >
                          İncele
                        </Link>
                        {playUrl && (
                          <a
                            href={playUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#ffffff' }}
                            className="rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:scale-105 hover:from-purple-500 hover:to-indigo-500 active:scale-95"
                          >
                            ▶ Oyna
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}