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

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-zinc-100 pb-24 sm:pb-12">
      {/* Arka plan ışığı */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-purple-600/15 blur-[120px]" />
        <div className="absolute top-1/3 right-1/4 h-80 w-80 rounded-full bg-indigo-500/10 blur-[120px]" />
      </div>

      <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero / Karşılama Alanı */}
        <section className="mb-8 rounded-3xl border border-purple-500/20 bg-gradient-to-br from-purple-950/40 via-white/[0.03] to-indigo-950/30 p-6 backdrop-blur-xl sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/30 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200">
                <span>🎮</span>
                <span>Oyun Salonu</span>
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                AI Tarayıcı Oyunları
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300 sm:text-base">
                Kurulum yok, indirme yok. Topluluğun Cursor, Claude, Bolt gibi araçlarla yaptığı
                mini oyunları tek tıkla dene, skorunu yorumlarda paylaş!
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href="/projects/new?type=game"
                className="rounded-xl bg-purple-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-400 active:scale-95"
              >
                + Oyununu Paylaş
              </Link>
              <Link
                href="/feed"
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
              >
                Akışa Dön
              </Link>
            </div>
          </div>

          {/* Arama & Filtreler */}
          <div className="mt-6 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Oyun veya etiket ara..."
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-purple-400/60 focus:ring-2 focus:ring-purple-500/20 sm:max-w-xs"
              />

              {availableTools.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-zinc-500">AI Aracı:</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTool('Tümü')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selectedTool === 'Tümü'
                        ? 'border-indigo-400/50 bg-indigo-500/25 text-indigo-200'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    Tümü
                  </button>
                  {availableTools.map((tool) => (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => setSelectedTool(tool)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        selectedTool === tool
                          ? 'border-indigo-400/50 bg-indigo-500/25 text-indigo-200'
                          : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {tool}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {availableGenres.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                <span className="text-[11px] font-medium text-zinc-500">Tür:</span>
                <button
                  type="button"
                  onClick={() => setSelectedGenre('Tümü')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    selectedGenre === 'Tümü'
                      ? 'border-purple-400/50 bg-purple-500/25 text-purple-200'
                      : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                  }`}
                >
                  Tümü
                </button>
                {availableGenres.map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selectedGenre === genre
                        ? 'border-purple-400/50 bg-purple-500/25 text-purple-200'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Oyun Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]"
              />
            ))}
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center">
            <p className="text-4xl">🎮</p>
            <h2 className="mt-3 text-lg font-bold text-white">
              {games.length === 0
                ? 'Henüz oyun eklenmemiş'
                : 'Aramana uygun oyun bulunamadı'}
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              {games.length === 0
                ? 'İlk tarayıcı oyununu sen paylaş, Oyun Salonu\'nun açılışını yap!'
                : 'Farklı bir kelime, tür veya AI aracı filtresi deneyebilirsin.'}
            </p>
            <Link
              href="/projects/new?type=game"
              className="mt-5 inline-flex rounded-xl bg-purple-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-400"
            >
              + İlk Oyunu Paylaş
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGames.map((game) => {
              const playUrl = game.demo_url || game.project_url;
              const coverImage =
                game.image_url ||
                (playUrl
                  ? `https://image.thum.io/get/width/1200/crop/630/noanimate/${playUrl}`
                  : null);

              return (
                <article
                  key={game.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl transition hover:border-purple-400/40 hover:bg-white/[0.06]"
                >
                  {/* Kapak Görseli */}
                  <Link
                    href={`/projects/${game.id}`}
                    className="relative block h-48 w-full overflow-hidden bg-gradient-to-br from-purple-950/60 via-zinc-900 to-indigo-950/60"
                  >
                    {coverImage ? (
                      <img
                        src={coverImage}
                        alt={game.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-5xl">
                        🎮
                      </div>
                    )}

                    <span className="absolute top-3 left-3 rounded-lg border border-purple-400/30 bg-purple-950/75 px-2.5 py-1 text-[11px] font-semibold text-purple-200 backdrop-blur-md">
                      🎮 Oyun
                    </span>
                  </Link>

                  {/* İçerik */}
                  <div className="flex flex-1 flex-col p-5">
                    <Link href={`/projects/${game.id}`}>
                      <h2 className="line-clamp-1 text-lg font-bold text-white transition group-hover:text-purple-300">
                        {game.title}
                      </h2>
                    </Link>

                    <p className="mt-1.5 line-clamp-2 text-sm text-zinc-400">
                      {game.description || 'Bu tarayıcı oyununu hemen dene ve yorumlarını paylaş.'}
                    </p>

                    {game.tags && game.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {game.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-purple-400/20 bg-purple-500/10 px-2 py-0.5 text-[11px] font-medium text-purple-200"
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
                            className="rounded-md border border-indigo-400/20 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Alt Bar */}
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-4">
                      <Link
                        href={
                          game.profiles?.username
                            ? `/${game.profiles.username}`
                            : `/projects/${game.id}`
                        }
                        className="flex min-w-0 items-center gap-2 text-xs text-zinc-400 hover:text-white"
                      >
                        {game.profiles?.avatar_url ? (
                          <img
                            src={game.profiles.avatar_url}
                            alt={game.profiles.username || 'user'}
                            className="h-6 w-6 rounded-full object-cover ring-1 ring-white/15"
                          />
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-500/25 text-[10px] font-bold text-purple-200">
                            {(
                              game.profiles?.display_name ||
                              game.profiles?.username ||
                              'O'
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                        )}
                        <span className="truncate">
                          {game.profiles?.display_name ||
                            game.profiles?.username ||
                            'Üretici'}
                        </span>
                      </Link>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/projects/${game.id}`}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
                        >
                          İncele
                        </Link>
                        {playUrl && (
                          <a
                            href={playUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-purple-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-purple-400 active:scale-95"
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