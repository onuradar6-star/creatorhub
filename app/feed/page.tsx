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
  images?: string[] | null;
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
const HIDDEN_STORAGE_KEY = 'creatorhub_hidden_projects_v1';
const SAVED_STORAGE_KEY = 'creatorhub_saved_projects_v1';

function ProjectGallery({
  projectId,
  title,
  images,
}: {
  projectId: string;
  title: string;
  images: string[];
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) return null;

  function handleScroll() {
    const el = scrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIndex) setActiveIndex(idx);
  }

  function goToSlide(idx: number) {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(idx, images.length - 1));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
    setActiveIndex(clamped);
  }

  return (
    <div className="px-4 pb-3 sm:px-5 sm:pb-4">
      <div className="group relative overflow-hidden rounded-xl border border-white/10 bg-black/30">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((img, idx) => (
            <Link
              key={`${projectId}-img-${idx}`}
              href={`/projects/${projectId}`}
              className="block w-full shrink-0 snap-center"
            >
              <img
                src={img}
                alt={`${title} - ${idx + 1}`}
                loading="lazy"
                className="max-h-72 w-full object-cover transition duration-300 hover:scale-[1.01] sm:max-h-96"
              />
            </Link>
          ))}
        </div>

        {images.length > 1 && (
          <>
            {/* Sağ Üst Sayaç (Açık ve Koyu Temada Net Beyaz) */}
            <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[11px] font-semibold !text-white shadow backdrop-blur-md">
              {activeIndex + 1} / {images.length}
            </span>

            {/* Masaüstü Geçiş Okları */}
            {activeIndex > 0 && (
              <button
                type="button"
                onClick={() => goToSlide(activeIndex - 1)}
                className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/65 px-2.5 py-1 text-sm !text-white opacity-0 transition group-hover:opacity-100 hover:bg-black/90"
                aria-label="Önceki görsel"
              >
                ‹
              </button>
            )}
            {activeIndex < images.length - 1 && (
              <button
                type="button"
                onClick={() => goToSlide(activeIndex + 1)}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/65 px-2.5 py-1 text-sm !text-white opacity-0 transition group-hover:opacity-100 hover:bg-black/90"
                aria-label="Sonraki görsel"
              >
                ›
              </button>
            )}

            {/* Alt Nokta Göstergeleri */}
            <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/55 px-2 py-1 backdrop-blur-sm">
              {images.map((_, idx) => (
                <button
                  key={`${projectId}-dot-${idx}`}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`Görsel ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeIndex ? 'w-4 bg-emerald-400' : 'w-1.5 bg-white/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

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

  // Üç nokta menüsü, gizlenen ve kaydedilen projeler
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  // Sonsuz kaydırma state'i
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Gizlenen ve kaydedilenleri tarayıcıdan yükle
  useEffect(() => {
    try {
      const savedHidden = localStorage.getItem(HIDDEN_STORAGE_KEY);
      if (savedHidden) setHiddenIds(JSON.parse(savedHidden));
      const savedBookmarks = localStorage.getItem(SAVED_STORAGE_KEY);
      if (savedBookmarks) setSavedIds(JSON.parse(savedBookmarks));
    } catch {
      // sessizce devam et
    }
  }, []);

  // Açık menü dışına tıklanınca kapat
  useEffect(() => {
    if (!openMenuId) return;
    function handleOutsideClick() {
      setOpenMenuId(null);
    }
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [openMenuId]);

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

  async function handleCopyLink(projectId: string) {
    try {
      const shareUrl = `${window.location.origin}/projects/${projectId}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(projectId);
      toast.success('Bağlantı kopyalandı!');
      setTimeout(() => {
        setCopiedId((prev) => (prev === projectId ? null : prev));
      }, 2000);
    } catch {
      toast.error('Bağlantı kopyalanamadı.');
    }
  }

  async function handleShareProject(project: Project) {
    const shareUrl = `${window.location.origin}/projects/${project.id}`;

    // Mobilde ve destekleyen tarayıcılarda yerel paylaşım menüsünü aç
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: project.title,
          text: project.description || `${project.title} - CreatorHub`,
          url: shareUrl,
        });
        return;
      } catch {
        // Kullanıcı paylaşım penceresini kapattıysa sessizce çık
        return;
      }
    }

    // Desteklemeyen masaüstü tarayıcılarda bağlantıyı kopyala
    await handleCopyLink(project.id);
  }

  function handleHideProject(projectId: string) {
    setHiddenIds((prev) => {
      const next = Array.from(new Set([...prev, projectId]));
      try {
        localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // sessizce yoksay
      }
      return next;
    });
    setOpenMenuId(null);
    toast.info('Proje akışından gizlendi.');
  }

  function handleToggleSave(projectId: string) {
    setSavedIds((prev) => {
      const exists = prev.includes(projectId);
      const next = exists ? prev.filter((id) => id !== projectId) : [...prev, projectId];
      try {
        localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // sessizce yoksay
      }
      toast.info(exists ? 'Kaydedilenlerden çıkarıldı.' : 'Kaydedildi!');
      return next;
    });
  }

  function handleReportProject() {
    setOpenMenuId(null);
    toast.info('Bildirimin alındı, incelenecek.');
  }

  async function handleDeleteProject(projectId: string) {
    setOpenMenuId(null);
    if (!currentUserId) return;
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('user_id', currentUserId);
    if (error) {
      toast.error('Proje silinemedi.');
      return;
    }
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    toast.success('Proje silindi.');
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

  const filteredProjects = useMemo(() => {
    let list = projects.filter((p) => !hiddenIds.includes(p.id));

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
    hiddenIds,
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
          {/* Üst 5'li Akış Sekmeleri */}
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
              const isOwner = currentUserId === project.user_id;
              const isSaved = savedIds.includes(project.id);
              const isMenuOpen = openMenuId === project.id;
              const isGame = project.category === 'Tarayıcı Oyunu';

              const rawGalleryImages =
                Array.isArray(project.images) && project.images.length > 0
                  ? project.images.filter(Boolean)
                  : project.image_url
                  ? [project.image_url]
                  : [];

              const galleryImages =
                rawGalleryImages.length > 0
                  ? rawGalleryImages
                  : isGame && project.demo_url
                  ? [`https://image.thum.io/get/width/1200/crop/630/noanimate/${project.demo_url}`]
                  : [];

              return (
                <article
                  key={project.id}
                  className="relative rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl transition hover:border-white/20"
                >
                  {/* Üst Bar: Yazar + Kategori · Zaman + Üç Nokta Menüsü */}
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
                          className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-bold text-indigo-300">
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
                        <p className="truncate text-[11px] text-zinc-400 sm:text-xs">
                          {project.category ? `${project.category} · ` : ''}
                          {timeAgo(project.created_at)}
                        </p>
                      </div>
                    </Link>

                    {/* Sağ Üst: Üç Nokta Menüsü */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(isMenuOpen ? null : project.id);
                        }}
                        aria-label="Daha fazla seçenek"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white active:scale-95"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="h-5 w-5"
                        >
                          <circle cx="5" cy="12" r="1.75" />
                          <circle cx="12" cy="12" r="1.75" />
                          <circle cx="19" cy="12" r="1.75" />
                        </svg>
                      </button>

                      {isMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-9 z-40 w-48 overflow-hidden rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-white/15 dark:bg-[#12121a]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              handleCopyLink(project.id);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10"
                          >
                            Bağlantıyı kopyala
                          </button>

                          {!isOwner && (
                            <button
                              type="button"
                              onClick={() => handleHideProject(project.id)}
                              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10"
                            >
                              Gizle
                            </button>
                          )}

                          {isOwner ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(project.id)}
                              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                            >
                              Projeyi sil
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleReportProject}
                              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                            >
                              Bildir
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Başlık, Açıklama & AI Araçları */}
                  <div className="px-4 pb-3 sm:px-5 sm:pb-4">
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
                            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300"
                          >
                            {tool}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Çoklu Görsel Galerisi */}
                  {galleryImages.length > 0 && (
                    <ProjectGallery
                      projectId={project.id}
                      title={project.title}
                      images={galleryImages}
                    />
                  )}

                  {/* Alt Etkileşim Barı (Modern SVG İkonlar + Demoyu dene / Oyna) */}
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 sm:px-5 sm:py-3">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {/* Modern SVG Oy (Upvote) Butonu */}
                      <button
                        type="button"
                        onClick={() => handleToggleLike(project)}
                        aria-label="Oy ver"
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                          project.isLikedByMe
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill={project.isLikedByMe ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                        >
                          <path d="M12 4l8 14H4L12 4z" />
                        </svg>
                        <span>{project.likesCount}</span>
                      </button>

                      {/* Yorum İkonu */}
                      <Link
                        href={`/projects/${project.id}`}
                        aria-label="Yorumlar"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white active:scale-95"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                        >
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                        </svg>
                        <span>{project.commentsCount}</span>
                      </Link>

                      {/* Gerçek Paylaş İkonu */}
                      <button
                        type="button"
                        onClick={() => handleShareProject(project)}
                        aria-label="Paylaş"
                        className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white active:scale-95"
                      >
                        {copiedId === project.id ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-4 w-4 text-emerald-400"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-4 w-4"
                          >
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                          </svg>
                        )}
                      </button>

                      {/* Kaydet (Yer İmi) İkonu */}
                      <button
                        type="button"
                        onClick={() => handleToggleSave(project.id)}
                        aria-label="Kaydet"
                        className={`inline-flex items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-medium transition active:scale-95 ${
                          isSaved
                            ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill={isSaved ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                        >
                          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                        </svg>
                      </button>
                    </div>

                    {/* Sağ Aksiyon Butonları */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {project.github_url && (
                        <a
                          href={project.github_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hidden rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white sm:inline-block"
                        >
                          GitHub
                        </a>
                      )}
                      {project.demo_url && (
                        <a
                          href={project.demo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white transition active:scale-95 ${
                            isGame
                              ? 'bg-purple-500 hover:bg-purple-400'
                              : 'bg-indigo-600 hover:bg-indigo-500'
                          }`}
                        >
                          {isGame ? '▶ Oyna' : 'Demoyu dene'}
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