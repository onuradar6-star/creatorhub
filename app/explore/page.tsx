'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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

export default function ExplorePage() {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ExploreProject[]>([]);
  const [likesCountMap, setLikesCountMap] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'new' | 'popular'>('new');
  const [selectedCategory, setSelectedCategory] = useState('Tümü');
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

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-16 text-center text-zinc-500">
        Keşfet akışı yükleniyor...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 space-y-6">
      {/* Üst Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Keşfet</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Topluluktaki en yeni ve en popüler AI projelerini keşfet.
          </p>
        </div>

        <Link
          href="/projects/new"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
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
          className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-4 pr-10 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Aramayı temizle"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-1.5 py-0.5 text-xs font-medium text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            ✕
          </button>
        )}
      </div>

      {/* Sıralama ve Kategori Filtreleri */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
          <button
            type="button"
            onClick={() => setSortBy('new')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              sortBy === 'new'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            En Yeni
          </button>
          <button
            type="button"
            onClick={() => setSortBy('popular')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              sortBy === 'popular'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Popüler
          </button>
        </div>
      </div>

      {/* Proje Kartları */}
      {filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">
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
                className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <Link href={`/projects/${project.id}`} className="block overflow-hidden">
                  {project.image_url ? (
                    <img
                      src={project.image_url}
                      alt={project.title}
                      className="h-44 w-full object-cover transition duration-300 hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-44 w-full items-center justify-center bg-zinc-100 text-xs text-zinc-400">
                      Görsel yok
                    </div>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  {project.category && (
                    <span className="inline-block w-fit rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                      {project.category}
                    </span>
                  )}

                  <Link href={`/projects/${project.id}`} className="group block">
                    <h2 className="mt-2 text-base font-bold text-zinc-900 transition group-hover:text-blue-600">
                      {project.title}
                    </h2>

                    {project.description && (
                      <p className="mt-1.5 line-clamp-2 text-sm text-zinc-600">
                        {project.description}
                      </p>
                    )}
                  </Link>

                  <div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-4">
                    <Link
                      href={author?.username ? `/${author.username}` : '#'}
                      className="flex items-center gap-2 text-xs text-zinc-600 hover:text-zinc-900"
                    >
                      {author?.avatar_url ? (
                        <img
                          src={author.avatar_url}
                          alt={author.username}
                          className="h-6 w-6 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-200 text-[10px] font-bold text-zinc-700">
                          {(author?.username || '?').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="font-medium">
                        @{author?.username || 'kullanici'}
                      </span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleLike(project.id)}
                      className={`flex items-center gap-1 text-xs font-medium transition ${
                        isLiked ? 'text-red-600' : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      <span>{isLiked ? '❤️' : '🤍'}</span>
                      <span>{likeCount}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}