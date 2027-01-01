'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/app/components/ToastProvider';

interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

interface Project {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string | null;
  demo_url: string | null;
  github_url: string | null;
  ai_tools: string[] | null;
  tags: string[] | null;
  image_url: string | null;
  created_at: string;
  author?: Profile;
  likesCount: number;
  commentsCount: number;
  isLikedByMe: boolean;
}

type FeedTab = 'for_you' | 'following' | 'popular' | 'latest' | 'rising';

const FEED_TABS: { id: FeedTab; label: string }[] = [
  { id: 'for_you', label: 'Sana Özel' },
  { id: 'following', label: 'Takip Edilenler' },
  { id: 'popular', label: 'Popüler' },
  { id: 'latest', label: 'En Yeniler' },
  { id: 'rising', label: 'Yükselenler' },
];

const PAGE_SIZE = 10;

export default function FeedPage() {
  const toast = useToast();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<FeedTab>('for_you');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [togglingFollowId, setTogglingFollowId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sonsuz kaydırma state'i
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    async function loadFeed() {
      setLoading(true);
      setErrorMsg(null);

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        let myFollowing: string[] = [];
        let myLikedProjectIds = new Set<string>();

        if (user) {
          setCurrentUserId(user.id);

          const { data: myProfile } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .eq('id', user.id)
            .single();

          if (myProfile) setCurrentProfile(myProfile);

          // Takip edilenleri çek
          const { data: followsData } = await supabase
            .from('follows')
            .select('following_id')
            .eq('follower_id', user.id);

          if (followsData) {
            myFollowing = followsData.map((f) => f.following_id);
            setFollowingIds(myFollowing);
          }

          // Kullanıcının beğendiği projeleri çek
          const { data: myLikes } = await supabase
            .from('project_likes')
            .select('project_id')
            .eq('user_id', user.id);

          if (myLikes) {
            myLikedProjectIds = new Set(myLikes.map((l) => l.project_id));
          }
        }

        // Tüm projeleri çek
        const { data: projectsData, error: projectsError } = await supabase
          .from('projects')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60);

        if (projectsError) throw projectsError;

        const safeProjects = projectsData || [];
        const userIds = Array.from(new Set(safeProjects.map((p) => p.user_id)));
        const projectIds = safeProjects.map((p) => p.id);

        // Yazar profillerini çek
        const profileMap = new Map<string, Profile>();
        if (userIds.length > 0) {
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .in('id', userIds);

          (profilesData || []).forEach((prof) => profileMap.set(prof.id, prof));
        }

        // Beğeni sayılarını çek
        const likesCountMap = new Map<string, number>();
        if (projectIds.length > 0) {
          const { data: likesData } = await supabase
            .from('project_likes')
            .select('project_id')
            .in('project_id', projectIds);

          (likesData || []).forEach((like) => {
            likesCountMap.set(
              like.project_id,
              (likesCountMap.get(like.project_id) || 0) + 1
            );
          });
        }

        // Yorum sayılarını çek
        const commentsCountMap = new Map<string, number>();
        if (projectIds.length > 0) {
          const { data: commentsData } = await supabase
            .from('project_comments')
            .select('project_id')
            .in('project_id', projectIds);

          (commentsData || []).forEach((c) => {
            commentsCountMap.set(
              c.project_id,
              (commentsCountMap.get(c.project_id) || 0) + 1
            );
          });
        }

        const merged: Project[] = safeProjects.map((p) => ({
          ...p,
          author: profileMap.get(p.user_id),
          likesCount: likesCountMap.get(p.id) || 0,
          commentsCount: commentsCountMap.get(p.id) || 0,
          isLikedByMe: myLikedProjectIds.has(p.id),
        }));

        setProjects(merged);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Akış yüklenirken bir hata oluştu.';
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    }

    loadFeed();
  }, []);

  // Sekme, arama veya araç filtresi değiştiğinde görünür sayıyı sıfırla
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeTab, searchQuery, selectedTool]);

  async function handleToggleLike(project: Project) {
    if (!currentUserId) {
      toast.info('Beğenmek için lütfen önce giriş yap.');
      return;
    }
    if (likingId === project.id) return;

    setLikingId(project.id);

    const currentlyLiked = project.isLikedByMe;

    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? {
              ...p,
              isLikedByMe: !currentlyLiked,
              likesCount: Math.max(0, p.likesCount + (currentlyLiked ? -1 : 1)),
            }
          : p
      )
    );

    if (currentlyLiked) {
      await supabase
        .from('project_likes')
        .delete()
        .eq('project_id', project.id)
        .eq('user_id', currentUserId);
    } else {
      const { error } = await supabase.from('project_likes').insert({
        project_id: project.id,
        user_id: currentUserId,
      });

      if (!error && project.user_id !== currentUserId) {
        await supabase.from('notifications').insert({
          user_id: project.user_id,
          actor_id: currentUserId,
          type: 'like',
          project_id: project.id,
        });
      }
    }

    setLikingId(null);
  }

  async function handleQuickFollow(targetUserId: string) {
    if (!currentUserId) {
      toast.info('Takip etmek için lütfen önce giriş yap.');
      return;
    }
    if (togglingFollowId === targetUserId) return;

    setTogglingFollowId(targetUserId);
    const alreadyFollowing = followingIds.includes(targetUserId);

    if (alreadyFollowing) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', currentUserId)
        .eq('following_id', targetUserId);
      if (!error) {
        setFollowingIds((prev) => prev.filter((id) => id !== targetUserId));
        toast.info('Takipten çıkıldı.');
      } else {
        toast.error('İşlem sırasında bir hata oluştu.');
      }
    } else {
      const { error } = await supabase.from('follows').insert({
        follower_id: currentUserId,
        following_id: targetUserId,
      });
      if (!error) {
        setFollowingIds((prev) => [...prev, targetUserId]);
        toast.success('Üretici takip edildi!');

        if (targetUserId !== currentUserId) {
          await supabase.from('notifications').insert({
            user_id: targetUserId,
            actor_id: currentUserId,
            type: 'follow',
          });
        }
      } else {
        toast.error('Takip edilemedi, tekrar dene.');
      }
    }

    setTogglingFollowId(null);
  }

  async function handleShareProject(projectId: string) {
    try {
      const shareUrl = `${window.location.origin}/projects/${projectId}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(projectId);
      toast.success('Proje bağlantısı kopyalandı!');
      setTimeout(() => {
        setCopiedId((prev) => (prev === projectId ? null : prev));
      }, 2000);
    } catch {
      toast.error('Bağlantı kopyalanamadı.');
    }
  }

  const userInterests = useMemo(() => {
    const categories = new Map<string, number>();
    const tools = new Map<string, number>();

    projects.forEach((p) => {
      if (!p.isLikedByMe) return;
      if (p.category) {
        const key = p.category.toLowerCase();
        categories.set(key, (categories.get(key) || 0) + 1);
      }
      (p.ai_tools || []).forEach((t) => {
        const key = t.trim().toLowerCase();
        if (key) tools.set(key, (tools.get(key) || 0) + 1);
      });
    });

    return { categories, tools };
  }, [projects]);

  const suggestedCreators = useMemo(() => {
    const map = new Map<string, { profile: Profile; projectCount: number }>();
    projects.forEach((p) => {
      if (!p.author || !p.author.username) return;
      if (currentUserId && p.author.id === currentUserId) return;
      const existing = map.get(p.author.id);
      if (existing) {
        existing.projectCount += 1;
      } else {
        map.set(p.author.id, { profile: p.author, projectCount: 1 });
      }
    });
    return Array.from(map.values())
      .filter((item) => !followingIds.includes(item.profile.id))
      .sort((a, b) => b.projectCount - a.projectCount)
      .slice(0, 4);
  }, [projects, currentUserId, followingIds]);

  const popularTools = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((p) => {
      (p.ai_tools || []).forEach((tool) => {
        const clean = tool.trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [projects]);

  const activeDiscussions = useMemo(() => {
    return [...projects]
      .sort(
        (a, b) =>
          b.commentsCount + b.likesCount - (a.commentsCount + a.likesCount)
      )
      .slice(0, 4);
  }, [projects]);

  function getRisingScore(p: Project) {
    const hoursOld = Math.max(
      0,
      (Date.now() - new Date(p.created_at).getTime()) / 3600000
    );
    const engagement = p.likesCount + p.commentsCount * 2;
    return (engagement + 1) / Math.pow(hoursOld + 2, 1.5);
  }

  function getForYouScore(p: Project) {
    let score = getRisingScore(p) * 10;

    if (followingIds.includes(p.user_id)) {
      score += 8;
    }

    if (p.category) {
      const catWeight = userInterests.categories.get(p.category.toLowerCase()) || 0;
      score += catWeight * 2.5;
    }

    (p.ai_tools || []).forEach((t) => {
      const toolWeight = userInterests.tools.get(t.trim().toLowerCase()) || 0;
      score += toolWeight * 1.5;
    });

    const hoursOld =
      (Date.now() - new Date(p.created_at).getTime()) / 3600000;
    if (hoursOld < 24) score += 2;

    return score;
  }

  // Günün Öne Çıkan Projesi (Vitrin)
  const featuredProject = useMemo(() => {
    if (projects.length === 0) return null;
    return [...projects].sort(
      (a, b) => getRisingScore(b) - getRisingScore(a)
    )[0];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    let list = [...projects];

    if (activeTab === 'following') {
      list = list.filter((p) => followingIds.includes(p.user_id));
      list.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else if (activeTab === 'popular') {
      list.sort(
        (a, b) =>
          b.likesCount + b.commentsCount * 2 - (a.likesCount + a.commentsCount * 2)
      );
    } else if (activeTab === 'rising') {
      list.sort((a, b) => getRisingScore(b) - getRisingScore(a));
    } else if (activeTab === 'for_you') {
      list.sort((a, b) => getForYouScore(b) - getForYouScore(a));
    } else {
      list.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    if (selectedTool) {
      list = list.filter((p) =>
        (p.ai_tools || []).some(
          (t) => t.toLowerCase() === selectedTool.toLowerCase()
        )
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.ai_tools || []).some((t) => t.toLowerCase().includes(q)) ||
          (p.author?.username || '').toLowerCase().includes(q)
      );
    }

    return list;
  }, [
    projects,
    activeTab,
    followingIds,
    selectedTool,
    searchQuery,
    userInterests,
  ]);

  const visibleProjects = useMemo(
    () => filteredProjects.slice(0, visibleCount),
    [filteredProjects, visibleCount]
  );

  const hasMore = visibleCount < filteredProjects.length;

  // IntersectionObserver ile otomatik yükleme
  useEffect(() => {
    if (!hasMore || loading) return;
    const target = loadMoreRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) =>
            Math.min(prev + PAGE_SIZE, filteredProjects.length)
          );
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, filteredProjects.length]);

  function timeAgo(dateString: string) {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Az önce';
    if (diffMin < 60) return `${diffMin} dk`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} sa`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay} gün`;
    return new Date(dateString).toLocaleDateString('tr-TR');
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/12 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />
      </div>

      <div className="relative mx-auto grid max-w-[1380px] grid-cols-1 gap-5 px-3 pt-4 pb-24 sm:gap-6 sm:px-6 sm:pt-6 sm:pb-6 lg:grid-cols-12">
        {/* 1. SOL SÜTUN: Sabit Menü */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-6 flex h-[calc(100vh-3rem)] flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl">
            <div>
              <Link href="/feed" className="mb-8 flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-sm font-black text-zinc-950">
                  CH
                </div>
                <div>
                  <span className="block text-base font-bold tracking-tight text-white">
                    CreatorHub
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    AI Üretici Topluluğu
                  </span>
                </div>
              </Link>

              <nav className="space-y-1.5">
                <Link
                  href="/feed"
                  className="flex items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-white transition"
                >
                  <span>⚡</span>
                  <span>Ana Akış</span>
                </Link>
                <Link
                  href="/explore"
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-400 transition hover:bg-white/5 hover:text-white"
                >
                  <span>🧭</span>
                  <span>Keşfet</span>
                </Link>
                {currentProfile?.username && (
                  <Link
                    href={`/${currentProfile.username}`}
                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-400 transition hover:bg-white/5 hover:text-white"
                  >
                    <span>👤</span>
                    <span>Profilim</span>
                  </Link>
                )}
                <Link
                  href="/settings/profile"
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-400 transition hover:bg-white/5 hover:text-white"
                >
                  <span>⚙️</span>
                  <span>Ayarlar</span>
                </Link>
              </nav>

              <Link
                href="/projects/new"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.98]"
              >
                <span>+</span>
                <span>Proje Paylaş</span>
              </Link>
            </div>

            {currentProfile ? (
              <Link
                href={
                  currentProfile.username
                    ? `/${currentProfile.username}`
                    : '/settings/profile'
                }
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-3 transition hover:border-white/20"
              >
                {currentProfile.avatar_url ? (
                  <img
                    src={currentProfile.avatar_url}
                    alt={currentProfile.username || 'user'}
                    className="h-9 w-9 rounded-full border border-white/15 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
                    {(
                      currentProfile.display_name ||
                      currentProfile.username ||
                      'U'
                    )
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {currentProfile.display_name ||
                      currentProfile.username ||
                      'Üretici'}
                  </p>
                  <p className="truncate text-xs text-zinc-400">
                    @{currentProfile.username || 'profil'}
                  </p>
                </div>
              </Link>
            ) : (
              <Link
                href="/auth"
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-center text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                Giriş Yap
              </Link>
            )}
          </div>
        </aside>

        {/* 2. ORTA SÜTUN: Canlı Akış */}
        <main className="space-y-3.5 sm:space-y-5 lg:col-span-6">
          {/* Günün Öne Çıkan Projesi Vitrini */}
          {!loading &&
            featuredProject &&
            !searchQuery.trim() &&
            !selectedTool &&
            activeTab !== 'following' && (
              <section className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] via-white/[0.03] to-indigo-500/[0.08] p-4 backdrop-blur-xl sm:p-5">
                <div className="mb-2.5 flex items-center justify-between sm:mb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-300 sm:px-3 sm:py-1">
                    <span>✦</span>
                    <span>Günün Öne Çıkan Projesi</span>
                  </span>
                  <span className="text-xs text-zinc-400">
                    ▲ {featuredProject.likesCount} · 💬{' '}
                    {featuredProject.commentsCount}
                  </span>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  {featuredProject.image_url && (
                    <Link
                      href={`/projects/${featuredProject.id}`}
                      className="block shrink-0 overflow-hidden rounded-xl border border-white/10 sm:h-28 sm:w-44"
                    >
                      <img
                        src={featuredProject.image_url}
                        alt={featuredProject.title}
                        className="h-36 w-full object-cover transition duration-300 hover:scale-105 sm:h-full"
                      />
                    </Link>
                  )}

                  <div className="min-w-0 flex-1">
                    <Link href={`/projects/${featuredProject.id}`}>
                      <h2 className="truncate text-base font-bold text-white transition hover:text-emerald-300 sm:text-lg">
                        {featuredProject.title}
                      </h2>
                    </Link>
                    {featuredProject.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300">
                        {featuredProject.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between gap-2 sm:mt-3">
                      <Link
                        href={
                          featuredProject.author?.username
                            ? `/${featuredProject.author.username}`
                            : '#'
                        }
                        className="truncate text-xs text-zinc-400 hover:text-white"
                      >
                        @{featuredProject.author?.username || 'creator'}
                      </Link>
                      <Link
                        href={`/projects/${featuredProject.id}`}
                        className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                      >
                        İncele →
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            )}

          {/* Üst 5'li Akış Sekmeleri (Üst bara tam yapışık) */}
          <div className="sticky top-14 z-30 -mx-3 border-b border-white/10 bg-[#0a0a0f]/95 px-3 py-2 backdrop-blur-md sm:top-16 sm:mx-0 sm:rounded-2xl sm:border sm:bg-[#0d0d14]/90 sm:p-2 lg:top-6">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FEED_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition active:scale-95 sm:px-3.5 sm:py-2 sm:text-sm ${
                    activeTab === tab.id
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {selectedTool && (
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
                <span className="text-xs text-zinc-400">
                  Filtrelenen araç:{' '}
                  <strong className="text-indigo-300">{selectedTool}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTool(null)}
                  className="rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
                >
                  Temizle ✕
                </button>
              </div>
            )}
          </div>

          {/* Hızlı Paylaşım Kutusu */}
          <Link
            href="/projects/new"
            className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 backdrop-blur-xl transition hover:border-emerald-500/40 hover:bg-white/[0.05] active:scale-[0.99] sm:px-5 sm:py-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm sm:h-9 sm:w-9">
                ✨
              </div>
              <span className="truncate text-xs text-zinc-400 sm:text-sm">
                Bugün hangi AI projesini paylaşıyorsun?
              </span>
            </div>
            <span className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-emerald-400">
              Paylaş
            </span>
          </Link>

          {/* Durum Mesajları */}
          {loading && (
            <div className="space-y-3.5 sm:space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-48 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03] sm:h-56"
                />
              ))}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {errorMsg}
            </div>
          )}

          {!loading && !errorMsg && filteredProjects.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center sm:p-10">
              <p className="text-base font-semibold text-white">
                {activeTab === 'following'
                  ? 'Henüz takip ettiğin üreticilerden bir paylaşım yok.'
                  : 'Bu filtreye uygun proje bulunamadı.'}
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                {activeTab === 'following'
                  ? 'Sağdaki "Kimi Takip Etmeli?" kutusundan üretici takip edebilirsin.'
                  : 'Arama kelimesini veya seçili AI aracını temizlemeyi dene.'}
              </p>
            </div>
          )}

          {/* Proje Kartları Akışı */}
          {!loading &&
            visibleProjects.map((project) => {
              const canFollowAuthor =
                currentUserId !== project.user_id &&
                !followingIds.includes(project.user_id);

              return (
                <article
                  key={project.id}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl transition hover:border-white/20"
                >
                  <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3">
                    <Link
                      href={
                        project.author?.username
                          ? `/${project.author.username}`
                          : '#'
                      }
                      className="flex min-w-0 items-center gap-2.5 sm:gap-3"
                    >
                      {project.author?.avatar_url ? (
                        <img
                          src={project.author.avatar_url}
                          alt={project.author.username || 'author'}
                          className="h-8 w-8 shrink-0 rounded-full border border-white/15 object-cover sm:h-9 sm:w-9"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-bold text-indigo-300 sm:h-9 sm:w-9">
                          {(
                            project.author?.display_name ||
                            project.author?.username ||
                            'C'
                          )
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white hover:underline">
                          {project.author?.display_name ||
                            project.author?.username ||
                            'Üretici'}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500 sm:text-xs">
                          @{project.author?.username || 'creator'} ·{' '}
                          {timeAgo(project.created_at)}
                        </p>
                      </div>
                    </Link>

                    {canFollowAuthor && (
                      <button
                        type="button"
                        onClick={() => handleQuickFollow(project.user_id)}
                        disabled={togglingFollowId === project.user_id}
                        className="shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 active:scale-95 disabled:opacity-50"
                      >
                        + Takip
                      </button>
                    )}
                  </div>

                  <div className="px-4 pb-3 sm:px-5 sm:pb-4">
                    {project.category && (
                      <span className="mb-1.5 inline-block rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-300 sm:mb-2 sm:text-[11px]">
                        {project.category}
                      </span>
                    )}

                    <Link href={`/projects/${project.id}`}>
                      <h2 className="text-base font-bold text-white transition hover:text-emerald-300 sm:text-lg">
                        {project.title}
                      </h2>
                    </Link>
                    {project.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300 sm:mt-1.5 sm:line-clamp-3 sm:text-sm">
                        {project.description}
                      </p>
                    )}

                    {project.ai_tools && project.ai_tools.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 sm:mt-3">
                        {project.ai_tools.map((tool) => (
                          <button
                            key={tool}
                            type="button"
                            onClick={() => setSelectedTool(tool)}
                            className="rounded-md border border-indigo-400/20 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-300 transition hover:bg-indigo-500/20 sm:text-[11px]"
                          >
                            {tool}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {project.image_url && (
                    <Link
                      href={`/projects/${project.id}`}
                      className="block px-4 pb-3 sm:px-5 sm:pb-4"
                    >
                      <div className="overflow-hidden rounded-xl border border-white/10">
                        <img
                          src={project.image_url}
                          alt={project.title}
                          loading="lazy"
                          className="max-h-72 w-full object-cover transition duration-300 hover:scale-[1.02] sm:max-h-96"
                        />
                      </div>
                    </Link>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 sm:px-5 sm:py-3">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(project)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition active:scale-95 sm:px-3 sm:py-1.5 ${
                          project.isLikedByMe
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        <span>▲</span>
                        <span>{project.likesCount}</span>
                      </button>

                      <Link
                        href={`/projects/${project.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white active:scale-95 sm:px-3 sm:py-1.5"
                      >
                        <span>💬</span>
                        <span>{project.commentsCount}</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleShareProject(project.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white active:scale-95 sm:px-3 sm:py-1.5"
                      >
                        <span>{copiedId === project.id ? '✓' : '↗'}</span>
                        <span className="hidden sm:inline">
                          {copiedId === project.id ? 'Kopyalandı' : 'Paylaş'}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {project.github_url && (
                        <a
                          href={project.github_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white sm:px-3 sm:py-1.5"
                        >
                          GitHub
                        </a>
                      )}
                      {project.demo_url && (
                        <a
                          href={project.demo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30 sm:px-3 sm:py-1.5"
                        >
                          Demo ↗
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

          {/* Sonsuz Kaydırma Tetikleyicisi */}
          {!loading && hasMore && (
            <div ref={loadMoreRef} className="py-6 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs text-zinc-400">
                <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                <span>Daha fazla proje yükleniyor...</span>
              </div>
            </div>
          )}

          {!loading && !hasMore && filteredProjects.length > PAGE_SIZE && (
            <p className="py-6 text-center text-xs text-zinc-500">
              Tüm projeleri gördün ✨
            </p>
          )}
        </main>

        {/* 3. SAĞ SÜTUN: Arama, Kimi Takip Etmeli?, Popüler Araçlar & Aktif Tartışmalar */}
        <aside className="space-y-5 lg:col-span-3">
          <div className="sticky top-6 space-y-5">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-xl">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Proje, araç veya @kullanıcı ara..."
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60"
              />
            </div>

            {suggestedCreators.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl">
                <h3 className="mb-3.5 text-sm font-semibold text-white">
                  Kimi Takip Etmeli?
                </h3>
                <div className="space-y-3">
                  {suggestedCreators.map(({ profile, projectCount }) => (
                    <div
                      key={profile.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <Link
                        href={`/${profile.username}`}
                        className="flex min-w-0 items-center gap-2.5"
                      >
                        {profile.avatar_url ? (
                          <img
                            src={profile.avatar_url}
                            alt={profile.username || 'creator'}
                            className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-bold text-indigo-300">
                            {(
                              profile.display_name ||
                              profile.username ||
                              'C'
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white hover:underline">
                            {profile.display_name || profile.username}
                          </p>
                          <p className="truncate text-[11px] text-zinc-500">
                            @{profile.username} · {projectCount} proje
                          </p>
                        </div>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleQuickFollow(profile.id)}
                        disabled={togglingFollowId === profile.id}
                        className="shrink-0 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 active:scale-95 disabled:opacity-50"
                      >
                        Takip Et
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {popularTools.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl">
                <h3 className="mb-3 text-sm font-semibold text-white">
                  Popüler AI Araçları
                </h3>
                <div className="flex flex-wrap gap-2">
                  {popularTools.map(([tool, count]) => (
                    <button
                      key={tool}
                      type="button"
                      onClick={() =>
                        setSelectedTool(selectedTool === tool ? null : tool)
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
                        selectedTool === tool
                          ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {tool} <span className="text-zinc-500">({count})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeDiscussions.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl">
                <h3 className="mb-3.5 text-sm font-semibold text-white">
                  Öne Çıkan Tartışmalar
                </h3>
                <div className="space-y-3.5">
                  {activeDiscussions.map((item) => (
                    <Link
                      key={item.id}
                      href={`/projects/${item.id}`}
                      className="block rounded-xl border border-white/5 bg-black/25 p-3 transition hover:border-white/15"
                    >
                      <p className="line-clamp-1 text-sm font-medium text-zinc-100">
                        {item.title}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-500">
                        <span>@{item.author?.username || 'creator'}</span>
                        <span>
                          ▲ {item.likesCount} · 💬 {item.commentsCount}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}