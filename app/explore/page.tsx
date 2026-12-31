'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface ExploreProject {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  project_url: string | null;
  category: string | null;
  ai_tools?: string[] | null;
  tags?: string[] | null;
  created_at: string;
  profiles?: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

const CATEGORIES = [
  'Tümü',
  'Web / SaaS',
  'Görsel / Tasarım AI',
  'Video & Ses AI',
  'Otomasyon / Agent',
  'Mobil Uygulama',
  'Açık Kaynak / Kod',
];

function ExploreContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category');

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ExploreProject[]>([]);
  const [likesCountMap, setLikesCountMap] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'new' | 'popular'>('new');
  const [selectedCategory, setSelectedCategory] = useState(
    initialCategory && CATEGORIES.includes(initialCategory)
      ? initialCategory
      : 'Tümü'
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadExploreData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || null;
      setCurrentUserId(uid);

      const { data: projectsData } = await supabase
        .from('projects')
        .select(
          'id, user_id, title, description, image_url, project_url, category, ai_tools, tags, created_at, profiles(username, display_name, avatar_url)'
        )
        .order('created_at', { ascending: false });

      if (projectsData && projectsData.length > 0) {
        const typedProjects = projectsData as unknown as ExploreProject[];
        setProjects(typedProjects);

        const projectIds = typedProjects.map((p) => p.id);
        const { data: likesData } = await supabase
          .from('project_likes')
          .select('project_id, user_id')
          .in('project_id', projectIds);

        const counts: Record<string, number> = {};
        const myLikes = new Set<string>();
        likesData?.forEach((l) => {
          counts[l.project_id] = (counts[l.project_id] || 0) + 1;
          if (uid && l.user_id === uid) myLikes.add(l.project_id);
        });

        setLikesCountMap(counts);
        setLikedIds(myLikes);
      }

      setLoading(false);
    }

    loadExploreData();
  }, []);

  async function handleToggleLike(projectId: string) {
    if (!currentUserId) {
      alert('Beğenmek için giriş yapmalısın.');
      return;
    }

    const alreadyLiked = likedIds.has(projectId);
    const nextLikes = new Set(likedIds);

    if (alreadyLiked) {
      nextLikes.delete(projectId);
      setLikedIds(nextLikes);
      setLikesCountMap((prev) => ({
        ...prev,
        [projectId]: Math.max(0, (prev[projectId] || 1) - 1),
      }));
      await supabase
        .from('project_likes')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', currentUserId);
    } else {
      nextLikes.add(projectId);
      setLikedIds(nextLikes);
      setLikesCountMap((prev) => ({
        ...prev,
        [projectId]: (prev[projectId] || 0) + 1,
      }));
      await supabase.from('project_likes').insert({
        project_id: projectId,
        user_id: currentUserId,
      });
    }
  }

  const filteredAndSorted = useMemo(() => {
    let list = projects;

    if (selectedCategory !== 'Tümü') {
      list = list.filter((p) => p.category === selectedCategory);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const titleMatch = p.title.toLowerCase().includes(q);
        const descMatch = p.description?.toLowerCase().includes(q) ?? false;
        const catMatch = p.category?.toLowerCase().includes(q) ?? false;
        const userMatch = p.profiles?.username?.toLowerCase().includes(q) ?? false;
        const toolsMatch =
          p.ai_tools?.some((tool) => tool.toLowerCase().includes(q)) ?? false;
        const tagsMatch =
          p.tags?.some((tag) => tag.toLowerCase().includes(q)) ?? false;

        return (
          titleMatch ||
          descMatch ||
          catMatch ||
          userMatch ||
          toolsMatch ||
          tagsMatch
        );
      });
    }

    if (sortBy === 'popular') {
      return [...list].sort(
        (a, b) => (likesCountMap[b.id] || 0) - (likesCountMap[a.id] || 0)
      );
    }

    return [...list].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [projects, selectedCategory, searchQuery, sortBy, likesCountMap]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30">
      {/* Arka Plan Grid ve Glow */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[420px] w-[750px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/15 via-fuchsia-500/10 to-cyan-500/15 blur-[130px]" />

      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-6 py-12 md:py-16">
        {/* Üst Başlık */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
              Topluluk Vitrini
            </span>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white md:text-4xl">
              Keşfet
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Topluluktaki en yeni ve en popüler AI projelerini keşfet.
            </p>
          </div>

          <Link
            href="/projects/new"
            className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:scale-[1.03] hover:bg-zinc-200 active:scale-[0.98]"
          >
            + Proje Paylaş
          </Link>
        </div>

        {/* Arama Çubuğu */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Proje, AI aracı (ör. ChatGPT), etiket veya @kullanıcı ara..."
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 pl-4 pr-10 text-sm text-white backdrop-blur-md transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Aramayı temizle"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-xs font-medium text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {/* Sıralama ve Kategori Filtreleri */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? 'border-violet-400/50 bg-violet-500/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setSortBy('new')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                sortBy === 'new'
                  ? 'bg-white text-black shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              En Yeni
            </button>
            <button
              type="button"
              onClick={() => setSortBy('popular')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                sortBy === 'popular'
                  ? 'bg-white text-black shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Popüler
            </button>
          </div>
        </div>

        {/* Proje Kartları */}
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="animate-pulse overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]"
              >
                <div className="h-44 w-full bg-white/[0.05]" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-1/3 rounded bg-white/[0.07]" />
                  <div className="h-4 w-2/3 rounded bg-white/[0.07]" />
                  <div className="h-3 w-full rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center text-sm text-zinc-400 backdrop-blur-sm">
            {searchQuery
              ? `"${searchQuery}" aramasıyla eşleşen proje bulunamadı.`
              : 'Bu kategoride henüz proje paylaşılmamış.'}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAndSorted.map((project) => {
              const isLiked = likedIds.has(project.id);
              const likeCount = likesCountMap[project.id] || 0;
              const author = project.profiles;

              return (
                <article
                  key={project.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101014]/90 backdrop-blur-sm transition duration-300 hover:-translate-y-1.5 hover:border-violet-400/40 hover:bg-[#14141b]"
                >
                  <Link
                    href={`/projects/${project.id}`}
                    className="relative block overflow-hidden bg-[#191923]"
                  >
                    {project.image_url ? (
                      <img
                        src={project.image_url}
                        alt={project.title}
                        loading="lazy"
                        className="h-44 w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-44 w-full items-center justify-center bg-gradient-to-br from-violet-950/60 to-cyan-950/40 text-xs text-white/40">
                        <span className="text-3xl text-white/30">✦</span>
                      </div>
                    )}
                    {project.category && (
                      <span className="absolute left-3 top-3 rounded-lg border border-white/10 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur">
                        {project.category}
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <Link
                      href={`/projects/${project.id}`}
                      className="block flex-1"
                    >
                      <h2 className="truncate text-base font-semibold text-white transition group-hover:text-violet-300">
                        {project.title}
                      </h2>

                      {project.description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-400">
                          {project.description}
                        </p>
                      )}
                    </Link>

                    <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                      <Link
                        href={author?.username ? `/${author.username}` : '#'}
                        className="flex min-w-0 items-center gap-2 text-xs text-zinc-400 transition hover:text-white"
                      >
                        {author?.avatar_url ? (
                          <img
                            src={author.avatar_url}
                            alt={author.username}
                            className="h-6 w-6 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-[10px] font-bold text-violet-300">
                            {(author?.username || '?').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="truncate font-medium">
                          @{author?.username || 'kullanici'}
                        </span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleToggleLike(project.id)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                          isLiked
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                            : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <span>{isLiked ? '♥' : '♡'}</span>
                        <span>{likeCount}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#050507] px-6 py-20 text-center text-sm text-zinc-500">
          Keşfet akışı yükleniyor...
        </main>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}