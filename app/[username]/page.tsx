'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  instagram_url: string | null;
  x_url: string | null;
  github_url: string | null;
  website_url: string | null;
}

interface Project {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  project_url: string | null;
  category: string | null;
  created_at: string;
  user_id?: string;
}

interface CommentItem {
  id: string;
  project_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

function ProfileContent() {
  const params = useParams();
  const username = params?.username as string;

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [likedProjectsList, setLikedProjectsList] = useState<Project[]>([]);
  const [savedProjectsList, setSavedProjectsList] = useState<Project[]>([]);
  const [activeTab, setActiveTab] = useState<'projects' | 'liked' | 'saved'>('projects');
  const [sortBy, setSortBy] = useState<'new' | 'popular'>('new');
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedProfile, setCopiedProfile] = useState(false);

  // Takip bilgileri
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  // Beğeni, Kaydetme ve Yorum bilgileri
  const [likesCountMap, setLikesCountMap] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [commentsMap, setCommentsMap] = useState<Record<string, CommentItem[]>>({});
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [newCommentText, setNewCommentText] = useState<Record<string, string>>({});
  const [commentSubmitting, setCommentSubmitting] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfileAndProjects() {
      if (!username) return;
      setLoading(true);
      setErrorMsg(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || null;
      setCurrentUserId(uid);

      const { data: profileData, error } = await supabase
        .from('profiles')
        .select(
          'id, username, display_name, bio, avatar_url, instagram_url, x_url, github_url, website_url'
        )
        .eq('username', username)
        .single();

      if (error || !profileData) {
        setErrorMsg(error ? `${error.code} ${error.message}` : 'Profil bulunamadı.');
        setLoading(false);
        return;
      }

      const ownerCheck = Boolean(uid && uid === profileData.id);
      setProfile(profileData);
      setIsOwner(ownerCheck);

      // Takipçi ve takip edilen sayıları
      const { count: fCount } = await supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', profileData.id);
      setFollowersCount(fCount || 0);

      const { count: followingC } = await supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', profileData.id);
      setFollowingCount(followingC || 0);

      if (uid && uid !== profileData.id) {
        const { data: followRow } = await supabase
          .from('follows')
          .select('follower_id')
          .eq('follower_id', uid)
          .eq('following_id', profileData.id)
          .maybeSingle();
        setIsFollowing(Boolean(followRow));
      }

      // 1) Kullanıcının kendi projelerini çek
      const { data: projectsData } = await supabase
        .from('projects')
        .select('id, title, description, image_url, project_url, category, created_at, user_id')
        .eq('user_id', profileData.id)
        .order('created_at', { ascending: false });

      const ownProjects = (projectsData || []) as Project[];
      setProjects(ownProjects);

      // 2) Kullanıcının beğendiği projeleri çek
      const { data: userLikedRows } = await supabase
        .from('project_likes')
        .select('project_id')
        .eq('user_id', profileData.id);

      let likedProjects: Project[] = [];
      const userLikedProjectIds = (userLikedRows || []).map((r) => r.project_id);

      if (userLikedProjectIds.length > 0) {
        const { data: likedProjectsData } = await supabase
          .from('projects')
          .select('id, title, description, image_url, project_url, category, created_at, user_id')
          .in('id', userLikedProjectIds)
          .order('created_at', { ascending: false });
        likedProjects = (likedProjectsData || []) as Project[];
      }
      setLikedProjectsList(likedProjects);

      // 3) Kendi profiliyse kaydettiği projeleri çek
      let savedProjects: Project[] = [];
      if (ownerCheck && uid) {
        const { data: userSavedRows } = await supabase
          .from('project_bookmarks')
          .select('project_id')
          .eq('user_id', uid);

        const savedIds = (userSavedRows || []).map((r) => r.project_id);
        if (savedIds.length > 0) {
          const { data: savedData } = await supabase
            .from('projects')
            .select('id, title, description, image_url, project_url, category, created_at, user_id')
            .in('id', savedIds)
            .order('created_at', { ascending: false });
          savedProjects = (savedData || []) as Project[];
        }
      }
      setSavedProjectsList(savedProjects);

      // Tüm benzersiz proje ID'leri için beğeni, kaydetme ve yorum verilerini getir
      const allProjectIds = Array.from(
        new Set([
          ...ownProjects.map((p) => p.id),
          ...likedProjects.map((p) => p.id),
          ...savedProjects.map((p) => p.id),
        ])
      );

      if (allProjectIds.length > 0) {
        const { data: likesData } = await supabase
          .from('project_likes')
          .select('project_id, user_id')
          .in('project_id', allProjectIds);

        const counts: Record<string, number> = {};
        const myLikes = new Set<string>();
        likesData?.forEach((l) => {
          counts[l.project_id] = (counts[l.project_id] || 0) + 1;
          if (uid && l.user_id === uid) myLikes.add(l.project_id);
        });
        setLikesCountMap(counts);
        setLikedIds(myLikes);

        if (uid) {
          const { data: bmData } = await supabase
            .from('project_bookmarks')
            .select('project_id')
            .eq('user_id', uid)
            .in('project_id', allProjectIds);
          setBookmarkedIds(new Set(bmData?.map((b) => b.project_id) || []));
        }

        const { data: commentsData } = await supabase
          .from('project_comments')
          .select(
            'id, project_id, user_id, content, created_at, profiles(username, display_name, avatar_url)'
          )
          .in('project_id', allProjectIds)
          .order('created_at', { ascending: true });

        const grouped: Record<string, CommentItem[]> = {};
        (commentsData as unknown as CommentItem[] | null)?.forEach((c) => {
          if (!grouped[c.project_id]) grouped[c.project_id] = [];
          grouped[c.project_id].push(c);
        });
        setCommentsMap(grouped);
      }

      setLoading(false);
    }

    loadProfileAndProjects();
  }, [username]);

  const totalReceivedLikes = useMemo(() => {
    return projects.reduce((sum, p) => sum + (likesCountMap[p.id] || 0), 0);
  }, [projects, likesCountMap]);

  // En çok beğeni alan öne çıkan proje
  const featuredProject = useMemo(() => {
    if (projects.length < 2) return null;
    const sorted = [...projects].sort(
      (a, b) => (likesCountMap[b.id] || 0) - (likesCountMap[a.id] || 0)
    );
    const top = sorted[0];
    return (likesCountMap[top.id] || 0) > 0 ? top : null;
  }, [projects, likesCountMap]);

  const displayedProjects = useMemo(() => {
    const baseList =
      activeTab === 'projects'
        ? projects
        : activeTab === 'liked'
          ? likedProjectsList
          : savedProjectsList;

    if (sortBy === 'popular') {
      return [...baseList].sort(
        (a, b) => (likesCountMap[b.id] || 0) - (likesCountMap[a.id] || 0)
      );
    }
    return [...baseList].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [activeTab, projects, likedProjectsList, savedProjectsList, sortBy, likesCountMap]);

  async function handleShareProfile() {
    const shareUrl = window.location.href;
    if (typeof navigator !== 'undefined' && navigator.share && profile) {
      try {
        await navigator.share({
          title: `${profile.display_name || profile.username} (@${profile.username}) — CreatorHub`,
          text: profile.bio || 'CreatorHub profilini keşfet!',
          url: shareUrl,
        });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedProfile(true);
      setTimeout(() => setCopiedProfile(false), 2000);
    } catch {
      setCopiedProfile(false);
    }
  }

  async function handleToggleFollow() {
    if (!currentUserId || !profile) {
      alert('Takip etmek için giriş yapmalısın.');
      return;
    }
    setFollowLoading(true);
    if (isFollowing) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', currentUserId)
        .eq('following_id', profile.id);
      if (!error) {
        setIsFollowing(false);
        setFollowersCount((prev) => Math.max(0, prev - 1));
      }
    } else {
      const { error } = await supabase.from('follows').insert({
        follower_id: currentUserId,
        following_id: profile.id,
      });
      if (!error) {
        setIsFollowing(true);
        setFollowersCount((prev) => prev + 1);
      }
    }
    setFollowLoading(false);
  }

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
      if (isOwner) {
        setSavedProjectsList((prev) => prev.filter((p) => p.id !== projectId));
      }
      await supabase
        .from('project_bookmarks')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', currentUserId);
    } else {
      nextBm.add(projectId);
      setBookmarkedIds(nextBm);
      await supabase.from('project_bookmarks').insert({
        project_id: projectId,
        user_id: currentUserId,
      });
    }
  }

  async function handleAddComment(projectId: string, e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserId) {
      alert('Yorum yapmak için giriş yapmalısın.');
      return;
    }
    const text = (newCommentText[projectId] || '').trim();
    if (!text) return;

    setCommentSubmitting(projectId);
    const { data, error } = await supabase
      .from('project_comments')
      .insert({
        project_id: projectId,
        user_id: currentUserId,
        content: text,
      })
      .select('id, project_id, user_id, content, created_at, profiles(username, display_name, avatar_url)')
      .single();

    if (!error && data) {
      const inserted = data as unknown as CommentItem;
      setCommentsMap((prev) => ({
        ...prev,
        [projectId]: [...(prev[projectId] || []), inserted],
      }));
      setNewCommentText((prev) => ({ ...prev, [projectId]: '' }));
    }
    setCommentSubmitting(null);
  }

  if (loading) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white">
        <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="relative z-10 mx-auto max-w-5xl space-y-6 px-6 py-12">
          <div className="h-56 animate-pulse rounded-3xl border border-white/[0.07] bg-white/[0.03]" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl bg-white/[0.03]" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (errorMsg || !profile) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-6 py-24 text-center text-white">
        <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="relative z-10 max-w-md rounded-2xl border border-white/10 bg-[#101014]/90 p-10 backdrop-blur-md">
          <div className="text-3xl text-violet-300">✦</div>
          <h1 className="mt-4 text-2xl font-bold text-white">Profil bulunamadı</h1>
          <p className="mt-2 text-sm text-zinc-400">
            @{username} kullanıcı adına sahip bir profil yok.
          </p>
          {errorMsg && (
            <p className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-2 text-xs text-red-400">
              {errorMsg}
            </p>
          )}
          <Link
            href="/explore"
            className="mt-6 inline-flex rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
          >
            Keşfet&apos;e Dön
          </Link>
        </div>
      </main>
    );
  }

  const hasSocialLinks =
    profile.instagram_url || profile.x_url || profile.github_url || profile.website_url;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30">
      {/* Arka Plan */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[420px] w-[750px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/15 via-fuchsia-500/10 to-cyan-500/15 blur-[130px]" />

      <div className="relative z-10 mx-auto max-w-5xl space-y-8 px-6 py-10 md:py-14">
        {/* Profil Üst Kartı (Banner + Avatar + İstatistikler) */}
        <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#101014]/90 shadow-2xl backdrop-blur-sm">
          {/* Kapak (Banner) */}
          <div className="relative h-32 w-full bg-gradient-to-r from-violet-900/60 via-fuchsia-900/30 to-cyan-900/50 sm:h-40">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:28px_28px]" />
          </div>

          <div className="px-6 pb-7 sm:px-8">
            <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-4">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name || profile.username}
                    className="h-24 w-24 rounded-2xl border-4 border-[#101014] object-cover shadow-xl sm:h-28 sm:w-28"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-[#101014] bg-gradient-to-br from-violet-600 to-fuchsia-600 text-3xl font-bold text-white shadow-xl sm:h-28 sm:w-28">
                    {(profile.display_name || profile.username).charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="pb-1">
                  <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {profile.display_name || profile.username}
                  </h1>
                  <p className="text-sm font-medium text-zinc-400">@{profile.username}</p>
                </div>
              </div>

              {/* Aksiyon Butonları */}
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <button
                  type="button"
                  onClick={handleShareProfile}
                  className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08]"
                >
                  {copiedProfile ? 'Kopyalandı ✓' : 'Paylaş'}
                </button>

                {isOwner ? (
                  <>
                    <Link
                      href="/settings/profile"
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08]"
                    >
                      Profili Düzenle
                    </Link>
                    <Link
                      href="/projects/new"
                      className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-zinc-200"
                    >
                      + Proje Ekle
                    </Link>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    disabled={followLoading}
                    className={`rounded-xl px-5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                      isFollowing
                        ? 'border border-white/15 bg-white/[0.05] text-zinc-200 hover:border-red-500/40 hover:text-red-300'
                        : 'bg-white text-black hover:bg-zinc-200'
                    }`}
                  >
                    {isFollowing ? 'Takip Ediliyor' : 'Takip Et'}
                  </button>
                )}
              </div>
            </div>

            {/* Biyografi */}
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-zinc-300">
              {profile.bio || 'Henüz bir biyografi eklenmemiş.'}
            </p>

            {/* Sosyal Medya Linkleri */}
            {hasSocialLinks && (
              <div className="mt-5 flex flex-wrap gap-2">
                {profile.github_url && (
                  <a
                    href={profile.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:text-white"
                  >
                    GitHub ↗
                  </a>
                )}
                {profile.x_url && (
                  <a
                    href={profile.x_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:text-white"
                  >
                    X ↗
                  </a>
                )}
                {profile.instagram_url && (
                  <a
                    href={profile.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:text-white"
                  >
                    Instagram ↗
                  </a>
                )}
                {profile.website_url && (
                  <a
                    href={profile.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:text-white"
                  >
                    Web Sitesi ↗
                  </a>
                )}
              </div>
            )}

            {/* İstatistik Şeridi */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-5 sm:grid-cols-4">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <p className="text-xl font-bold text-white">{followersCount}</p>
                <p className="text-[11px] text-zinc-500">Takipçi</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <p className="text-xl font-bold text-white">{followingCount}</p>
                <p className="text-[11px] text-zinc-500">Takip</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <p className="text-xl font-bold text-white">{projects.length}</p>
                <p className="text-[11px] text-zinc-500">Proje</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <p className="text-xl font-bold text-violet-300">{totalReceivedLikes}</p>
                <p className="text-[11px] text-zinc-500">Toplam Beğeni</p>
              </div>
            </div>
          </div>
        </section>

        {/* Öne Çıkan Proje Vitrini (En çok beğeni alan) */}
        {featuredProject && (
          <section className="overflow-hidden rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-950/30 via-[#101014] to-[#101014] p-1">
            <div className="grid gap-0 overflow-hidden rounded-[14px] md:grid-cols-5">
              <Link
                href={`/projects/${featuredProject.id}`}
                className="relative block overflow-hidden bg-[#191923] md:col-span-2"
              >
                {featuredProject.image_url ? (
                  <img
                    src={featuredProject.image_url}
                    alt={featuredProject.title}
                    className="h-48 w-full object-cover transition duration-500 hover:scale-105 md:h-full"
                  />
                ) : (
                  <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-violet-950/60 to-cyan-950/40 text-3xl text-white/30 md:h-full">
                    ✦
                  </div>
                )}
              </Link>
              <div className="flex flex-col justify-center p-6 md:col-span-3">
                <span className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-200">
                  ★ Öne Çıkan Proje
                </span>
                <Link href={`/projects/${featuredProject.id}`}>
                  <h2 className="text-xl font-bold text-white transition hover:text-violet-300 sm:text-2xl">
                    {featuredProject.title}
                  </h2>
                </Link>
                {featuredProject.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-zinc-400">
                    {featuredProject.description}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/projects/${featuredProject.id}`}
                    className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-zinc-200"
                  >
                    İncele →
                  </Link>
                  {featuredProject.project_url && (
                    <a
                      href={featuredProject.project_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25"
                    >
                      Canlı Demo ↗
                    </a>
                  )}
                  <span className="ml-auto text-xs font-medium text-rose-400">
                    ♥ {likesCountMap[featuredProject.id] || 0} beğeni
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Sekmeler + Sıralama */}
        <section>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-3">
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`border-b-2 pb-2 text-sm font-semibold transition ${
                  activeTab === 'projects'
                    ? 'border-violet-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                Projeler ({projects.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('liked')}
                className={`border-b-2 pb-2 text-sm font-semibold transition ${
                  activeTab === 'liked'
                    ? 'border-violet-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                Beğendikleri ({likedProjectsList.length})
              </button>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setActiveTab('saved')}
                  className={`border-b-2 pb-2 text-sm font-semibold transition ${
                    activeTab === 'saved'
                      ? 'border-violet-400 text-white'
                      : 'border-transparent text-zinc-400 hover:text-white'
                  }`}
                >
                  Kaydedilenler ({savedProjectsList.length})
                </button>
              )}
            </div>

            {displayedProjects.length > 1 && (
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
                <button
                  type="button"
                  onClick={() => setSortBy('new')}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    sortBy === 'new'
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  En Yeni
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('popular')}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    sortBy === 'popular'
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Popüler
                </button>
              </div>
            )}
          </div>

          {displayedProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center text-sm text-zinc-400">
              {activeTab === 'projects' && (
                <>
                  Henüz paylaşılan bir proje yok.
                  {isOwner && (
                    <div className="mt-3">
                      <Link
                        href="/projects/new"
                        className="font-semibold text-violet-300 underline underline-offset-4 hover:text-white"
                      >
                        İlk AI projeni paylaş →
                      </Link>
                    </div>
                  )}
                </>
              )}
              {activeTab === 'liked' && 'Henüz beğenilen bir proje yok.'}
              {activeTab === 'saved' && 'Henüz kaydedilen bir proje yok.'}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {displayedProjects.map((project) => {
                const isLiked = likedIds.has(project.id);
                const likeCount = likesCountMap[project.id] || 0;
                const isSaved = bookmarkedIds.has(project.id);
                const projectComments = commentsMap[project.id] || [];
                const commentsOpen = openCommentsId === project.id;

                return (
                  <article
                    key={project.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101014]/90 backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:border-violet-400/40"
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
                          <div className="flex h-44 w-full items-center justify-center bg-gradient-to-br from-violet-950/60 to-cyan-950/40 text-3xl text-white/30">
                            ✦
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
                          className="absolute right-3 top-3 rounded-lg border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition hover:bg-violet-600/80 group-hover:opacity-100"
                        >
                          Demo ↗
                        </a>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <Link href={`/projects/${project.id}`} className="block flex-1">
                        <h3 className="truncate text-base font-bold text-white transition group-hover:text-violet-300">
                          {project.title}
                        </h3>
                        {project.description && (
                          <p className="mt-1.5 line-clamp-2 text-sm text-zinc-400">
                            {project.description}
                          </p>
                        )}
                      </Link>

                      <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(project.id)}
                            className={`flex items-center gap-1 text-xs font-medium transition ${
                              isLiked ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            <span>{isLiked ? '♥' : '♡'}</span>
                            <span>{likeCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setOpenCommentsId(commentsOpen ? null : project.id)
                            }
                            className="flex items-center gap-1 text-xs font-medium text-zinc-400 transition hover:text-white"
                          >
                            <span>💬</span>
                            <span>{projectComments.length}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(project.id)}
                          className={`text-xs font-medium transition ${
                            isSaved ? 'text-violet-300' : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {isSaved ? 'Kaydedildi' : 'Kaydet'}
                        </button>
                      </div>

                      {commentsOpen && (
                        <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-3">
                          <div className="max-h-36 space-y-1.5 overflow-y-auto">
                            {projectComments.length === 0 ? (
                              <p className="text-xs text-zinc-500">Henüz yorum yok.</p>
                            ) : (
                              projectComments.map((c) => (
                                <div
                                  key={c.id}
                                  className="rounded-lg bg-white/[0.04] px-3 py-2 text-xs"
                                >
                                  <span className="font-semibold text-violet-300">
                                    @{c.profiles?.username || 'kullanici'}
                                  </span>{' '}
                                  <span className="text-zinc-300">{c.content}</span>
                                </div>
                              ))
                            )}
                          </div>

                          <form
                            onSubmit={(e) => handleAddComment(project.id, e)}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={newCommentText[project.id] || ''}
                              onChange={(e) =>
                                setNewCommentText((prev) => ({
                                  ...prev,
                                  [project.id]: e.target.value,
                                }))
                              }
                              placeholder="Yorum yaz..."
                              className="flex-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-white outline-none placeholder:text-zinc-500 focus:border-violet-400/50"
                            />
                            <button
                              type="submit"
                              disabled={commentSubmitting === project.id}
                              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-50"
                            >
                              Gönder
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#050507] px-6 py-20 text-center text-sm text-zinc-500">
          Profil yükleniyor...
        </main>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}