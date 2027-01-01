'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const initialCategory = searchParams.get('category');
  const initialQuery = searchParams.get('q') || '';
  const initialTool = searchParams.get('tool') || '';
  const initialSort = searchParams.get('sort') === 'popular' ? 'popular' : 'new';

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ExploreProject[]>([]);
  const [likesCountMap, setLikesCountMap] = useState<Record<string, number>>({});
  const [commentsCountMap, setCommentsCountMap] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedTool, setSelectedTool] = useState(initialTool);
  const [sortBy, setSortBy] = useState<'new' | 'popular'>(initialSort);
  const [selectedCategory, setSelectedCategory] = useState(
    initialCategory && CATEGORIES.includes(initialCategory)
      ? initialCategory
      : 'Tümü'
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (e.key === '/' && !isInputFocused) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === 'Escape' &&
        document.activeElement === searchInputRef.current
      ) {
        searchInputRef.current?.blur();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCategory !== 'Tümü') params.set('category', selectedCategory);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedTool) params.set('tool', selectedTool);
    if (sortBy === 'popular') params.set('sort', 'popular');

    const queryString = params.toString();
    router.replace(queryString ? `/explore?${queryString}` : '/explore', {
      scroll: false,
    });
  }, [selectedCategory, searchQuery, selectedTool, sortBy, router]);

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

        // Beğeniler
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

        // Yorum sayıları
        const { data: commentsData } = await supabase
          .from('project_comments')
          .select('project_id')
          .in('project_id', projectIds);

        const cCounts: Record<string, number> = {};
        commentsData?.forEach((c) => {
          cCounts[c.project_id] = (cCounts[c.project_id] || 0) + 1;
        });
        setCommentsCountMap(cCounts);

        // Kaydedilenler (Bookmark)
        if (uid) {
          const { data: bmData } = await supabase
            .from('project_bookmarks')
            .select('project_id')
            .eq('user_id', uid)
            .in('project_id', projectIds);
          setBookmarkedIds(new Set(bmData?.map((b) => b.project_id) || []));
        }
      }

      setLoading(false);
    }

    loadExploreData();
  }, []);

  const popularTools = useMemo(() => {
    const toolCounts: Record<string, number> = {};
    projects.forEach((p) => {
      p.ai_tools?.forEach((tool) => {
        const clean = tool.trim();
        if (clean) {
          toolCounts[clean] = (toolCounts[clean] || 0) + 1;
        }
      });
    });

    return Object.entries(toolCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [projects]);

  // Günün Öne Çıkan Projesi (Vitrin)
  const featuredProject = useMemo(() => {
    if (projects.length === 0) return null;
    return [...projects].sort((a, b) => {
      const score = (p: ExploreProject) => {
        const hoursOld = Math.max(
          0,
          (Date.now() - new Date(p.created_at).getTime()) / 3600000
        );
        const likes = likesCountMap[p.id] || 0;
        const comments = commentsCountMap[p.id] || 0;
        return (likes + comments * 2 + 1) / Math.pow(hoursOld + 2, 1.5);
      };
      return score(b) - score(a);
    })[0];
  }, [projects, likesCountMap, commentsCountMap]);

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
      const { error } = await supabase
        .from('project_likes')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', currentUserId);
      if (error) {
        setLikedIds(new Set(likedIds));
        setLikesCountMap((prev) => ({
          ...prev,
          [projectId]: (prev[projectId] || 0) + 1,
        }));
      }
    } else {
      nextLikes.add(projectId);
      setLikedIds(nextLikes);
      setLikesCountMap((prev) => ({
        ...prev,
        [projectId]: (prev[projectId] || 0) + 1,
      }));
      const { error } = await supabase.from('project_likes').insert({
        project_id: projectId,
        user_id: currentUserId,
      });
      if (error) {
        setLikedIds(new Set(likedIds));
        setLikesCountMap((prev) => ({
          ...prev,
          [projectId]: Math.max(0, (prev[projectId] || 1) - 1),
        }));
      }
    }
  }

  async function handleToggleBookmark(projectId: string) {
    if (!currentUserId) {
      alert('Kaydetmek için giriş yapmalısın.');
      return;
    }

    const alreadySaved = bookmarkedIds.has(projectId);
    const nextBm = new Set(bookmarkedIds);

    if (alreadySaved) {
      nextBm.delete(projectId);
      setBookmarkedIds(nextBm);
      const { error } = await supabase
        .from('project_bookmarks')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', currentUserId);
      if (error) {
        setBookmarkedIds(new Set(bookmarkedIds));
      }
    } else {
      nextBm.add(projectId);
      setBookmarkedIds(nextBm);
      const { error } = await supabase.from('project_bookmarks').insert({
        project_id: projectId,
        user_id: currentUserId,
      });
      if (error) {
        setBookmarkedIds(new Set(bookmarkedIds));
      }
    }
  }

  function handleResetFilters() {
    setSelectedCategory('Tümü');
    setSearchQuery('');
    setSelectedTool('');
    setSortBy('new');
  }

  const hasActiveFilters =
    selectedCategory !== 'Tümü' ||
    searchQuery.trim().length > 0 ||
    selectedTool.length > 0;

  const filteredAndSorted = useMemo(() => {
    let list = projects;

    if (selectedCategory !== 'Tümü') {
      list = list.filter((p) => p.category === selectedCategory);
    }

    if (selectedTool) {
      list = list.filter((p) =>
        p.ai_tools?.some((t) => t.toLowerCase() === selectedTool.toLowerCase())
      );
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
  }, [projects, selectedCategory, selectedTool, searchQuery, sortBy, likesCountMap]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[420px] w-[750px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/15 via-fuchsia-500/10 to-cyan-500/15 blur-[130px]" />

      <div className="relative z-10 mx-auto max-w-6xl space-y-5 px-4 pt-6 pb-24 sm:space-y-6 sm:px-6 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
              Topluluk Vitrini
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl md:text-4xl">
              Keşfet
            </h1>
            <p className="mt-1.5 text-xs text-zinc-400 sm:text-sm">
              Topluluktaki en yeni ve en popüler AI projelerini keşfet.
            </p>
          </div>

          <Link
            href="/projects/new"
            className="hidden rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:scale-[1.03] hover:bg-zinc-200 active:scale-95 sm:inline-flex"
          >
            + Proje Paylaş
          </Link>
        </div>

        {/* Günün Öne Çıkan Projesi Vitrini */}
        {!loading && featuredProject && !hasActiveFilters && (
          <section className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] via-white/[0.03] to-indigo-500/[0.08] p-4 backdrop-blur-xl sm:p-5">
            <div className="mb-2.5 flex items-center justify-between sm:mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-300 sm:px-3 sm:py-1">
                <span>✦</span>
                <span>Günün Öne Çıkan Projesi</span>
              </span>
              <span className="text-xs text-zinc-400">
                ▲ {likesCountMap[featuredProject.id] || 0} · 💬{' '}
                {commentsCountMap[featuredProject.id] || 0}
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              {featuredProject.image_url && (
                <Link
                  href={`/projects/${featuredProject.id}`}
                  className="block shrink-0 overflow-hidden rounded-xl border border-white/10 sm:h-32 sm:w-52"
                >
                  <img
                    src={featuredProject.image_url}
                    alt={featuredProject.title}
                    className="h-40 w-full object-cover transition duration-300 hover:scale-105 sm:h-full"
                  />
                </Link>
              )}

              <div className="min-w-0 flex-1">
                <Link href={`/projects/${featuredProject.id}`}>
                  <h2 className="truncate text-lg font-bold text-white transition hover:text-emerald-300 sm:text-xl">
                    {featuredProject.title}
                  </h2>
                </Link>
                {featuredProject.description && (
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                    {featuredProject.description}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between gap-2">
                  <Link
                    href={
                      featuredProject.profiles?.username
                        ? `/${featuredProject.profiles.username}`
                        : '#'
                    }
                    className="truncate text-xs text-zinc-400 hover:text-white"
                  >
                    @{featuredProject.profiles?.username || 'creator'}
                  </Link>
                  <Link
                    href={`/projects/${featuredProject.id}`}
                    className="shrink-0 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                  >
                    İncele →
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="relative">
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Proje, AI aracı (ör. ChatGPT), etiket veya @kullanıcı ara..."
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 pl-4 pr-12 text-sm text-white backdrop-blur-md transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06] focus:outline-none sm:pr-20"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Aramayı temizle"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-xs font-medium text-zinc-400 transition hover:bg-white/10 hover:text-white active:scale-95"
            >
              ✕
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-zinc-400 sm:inline-block">
              /
            </kbd>
          )}
        </div>

        <div className="space-y-3 border-b border-white/[0.08] pb-5 sm:space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
            <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 sm:px-3.5 ${
                    selectedCategory === cat
                      ? 'border-violet-400/50 bg-violet-500/20 text-white'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex w-fit items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setSortBy('new')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition active:scale-95 ${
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
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition active:scale-95 ${
                  sortBy === 'popular'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Popüler
              </button>
            </div>
          </div>

          {popularTools.length > 0 && (
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pt-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Araçlar:
              </span>
              {popularTools.map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={() =>
                    setSelectedTool((prev) => (prev === tool ? '' : tool))
                  }
                  className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                    selectedTool === tool
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                  }`}
                >
                  #{tool}
                </button>
              ))}
            </div>
          )}
        </div>

        {!loading && (
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>
              <strong className="font-semibold text-white">
                {filteredAndSorted.length}
              </strong>{' '}
              proje listeleniyor
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-medium text-violet-300 transition hover:text-violet-200 active:scale-95"
              >
                Filtreleri Temizle
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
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
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center backdrop-blur-sm sm:p-12">
            <p className="text-sm text-zinc-400">
              {searchQuery || selectedTool
                ? 'Aramana veya seçili filtrelere uygun proje bulunamadı.'
                : 'Bu kategoride henüz proje paylaşılmamış.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/10 active:scale-95"
              >
                Tüm Projeleri Göster
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {filteredAndSorted.map((project) => {
              const isLiked = likedIds.has(project.id);
              const isSaved = bookmarkedIds.has(project.id);
              const likeCount = likesCountMap[project.id] || 0;
              const commentCount = commentsCountMap[project.id] || 0;
              const author = project.profiles;
              const tools = project.ai_tools?.filter(Boolean) ?? [];

              return (
                <article
                  key={project.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101014]/90 backdrop-blur-sm transition duration-300 hover:-translate-y-1.5 hover:border-violet-400/40 hover:bg-[#14141b]"
                >
                  <div className="relative overflow-hidden bg-[#191923]">
                    <Link href={`/projects/${project.id}`} className="block">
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
                    </Link>

                    {project.category && (
                      <span className="pointer-events-none absolute left-3 top-3 rounded-lg border border-white/10 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur">
                        {project.category}
                      </span>
                    )}

                    {project.project_url && (
                      <a
                        href={project.project_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute right-3 top-3 rounded-lg border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white opacity-100 backdrop-blur transition hover:border-violet-400/50 hover:bg-violet-600/80 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        Demo ↗
                      </a>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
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

                      {tools.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {tools.slice(0, 2).map((tool) => (
                            <span
                              key={tool}
                              className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-zinc-300"
                            >
                              {tool}
                            </span>
                          ))}
                          {tools.length > 2 && (
                            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-zinc-500">
                              +{tools.length - 2}
                            </span>
                          )}
                        </div>
                      )}
                    </Link>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5 sm:mt-5 sm:pt-4">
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
                            {(
                              author?.display_name ||
                              author?.username ||
                              '?'
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                        )}
                        <span className="truncate font-medium">
                          @{author?.username || 'kullanici'}
                        </span>
                      </Link>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Link
                          href={`/projects/${project.id}`}
                          className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-xs font-medium text-zinc-400 transition hover:border-white/25 hover:text-white active:scale-95"
                          title="Yorumlar"
                        >
                          <span>💬</span>
                          <span>{commentCount}</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(project.id)}
                          className={`rounded-lg border px-2 py-1 text-xs font-medium transition active:scale-95 ${
                            isSaved
                              ? 'border-violet-400/40 bg-violet-500/15 text-violet-300'
                              : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white'
                          }`}
                          title={isSaved ? 'Kaydedildi' : 'Kaydet'}
                        >
                          {isSaved ? '🔖' : '☆'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleLike(project.id)}
                          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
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