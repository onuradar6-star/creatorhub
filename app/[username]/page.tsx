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
  const [activeTab, setActiveTab] = useState<'projects' | 'liked'>('projects');
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

      setProfile(profileData);
      setIsOwner(Boolean(uid && uid === profileData.id));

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
          .select('id')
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

      // Tüm benzersiz proje ID'leri için beğeni, kaydetme ve yorum verilerini getir
      const allProjectIds = Array.from(
        new Set([...ownProjects.map((p) => p.id), ...likedProjects.map((p) => p.id)])
      );

      if (allProjectIds.length > 0) {
        // Beğenileri çek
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

        // Kaydedilenleri çek
        if (uid) {
          const { data: bmData } = await supabase
            .from('project_bookmarks')
            .select('project_id')
            .eq('user_id', uid)
            .in('project_id', allProjectIds);
          setBookmarkedIds(new Set(bmData?.map((b) => b.project_id) || []));
        }

        // Yorumları çek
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

  async function handleToggleFollow() {
    if (!currentUserId || !profile) {
      alert('Takip etmek için giriş yapmalısın.');
      return;
    }
    setFollowLoading(true);
    if (isFollowing) {
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', currentUserId)
        .eq('following_id', profile.id);
      setIsFollowing(false);
      setFollowersCount((prev) => Math.max(0, prev - 1));
    } else {
      await supabase.from('follows').insert({
        follower_id: currentUserId,
        following_id: profile.id,
      });
      setIsFollowing(true);
      setFollowersCount((prev) => prev + 1);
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
      <main className="mx-auto max-w-3xl space-y-8 px-4 py-12">
        <div className="animate-pulse rounded-2xl border border-zinc-200 bg-white p-6">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-full bg-zinc-200" />
            <div className="flex-1 space-y-2">
              <div className="h-6 w-40 rounded bg-zinc-200" />
              <div className="h-4 w-28 rounded bg-zinc-200" />
              <div className="h-3 w-56 rounded bg-zinc-200" />
            </div>
          </div>
          <div className="mt-5 h-4 w-full rounded bg-zinc-200" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="h-64 animate-pulse rounded-2xl bg-zinc-200" />
          <div className="h-64 animate-pulse rounded-2xl bg-zinc-200" />
        </div>
      </main>
    );
  }

  if (errorMsg || !profile) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-zinc-900">Profil bulunamadı</h1>
        <p className="mt-2 text-sm text-zinc-500">
          @{username} kullanıcı adına sahip bir profil yok.
        </p>
        {errorMsg && (
          <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-xs text-red-600">
            Hata: {errorMsg}
          </p>
        )}
      </main>
    );
  }

  const hasSocialLinks =
    profile.instagram_url || profile.x_url || profile.github_url || profile.website_url;

  const displayedProjects = activeTab === 'projects' ? projects : likedProjectsList;

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      {/* Profil Kartı */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.display_name || profile.username}
                className="h-20 w-20 rounded-full object-cover ring-2 ring-zinc-100"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-600 text-2xl font-bold text-white">
                {(profile.display_name || profile.username).charAt(0).toUpperCase()}
              </div>
            )}

            <div>
              <h1 className="text-2xl font-bold text-zinc-900">
                {profile.display_name || profile.username}
              </h1>
              <p className="text-sm text-zinc-500">@{profile.username}</p>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                <span>
                  <strong className="font-semibold text-zinc-900">{followersCount}</strong> Takipçi
                </span>
                <span>
                  <strong className="font-semibold text-zinc-900">{followingCount}</strong> Takip
                </span>
                <span>
                  <strong className="font-semibold text-zinc-900">{projects.length}</strong> Proje
                </span>
                <span>
                  <strong className="font-semibold text-zinc-900">{totalReceivedLikes}</strong> Beğeni
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isOwner ? (
              <>
                <Link
                  href="/projects/new"
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
                >
                  + Proje Ekle
                </Link>
                <Link
                  href="/settings/profile"
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
                >
                  Profili Düzenle
                </Link>
              </>
            ) : (
              <button
                type="button"
                onClick={handleToggleFollow}
                disabled={followLoading}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${
                  isFollowing
                    ? 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`}
              >
                {isFollowing ? 'Takip Ediliyor' : 'Takip Et'}
              </button>
            )}
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-zinc-700">
          {profile.bio || 'Henüz bir biyografi eklenmemiş.'}
        </p>

        {hasSocialLinks && (
          <div className="mt-5 flex flex-wrap gap-2">
            {profile.instagram_url && (
              <a
                href={profile.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
              >
                Instagram
              </a>
            )}
            {profile.x_url && (
              <a
                href={profile.x_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
              >
                X
              </a>
            )}
            {profile.github_url && (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
              >
                GitHub
              </a>
            )}
            {profile.website_url && (
              <a
                href={profile.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100"
              >
                Web Sitesi
              </a>
            )}
          </div>
        )}
      </div>

      {/* Sekmeler: Projeler / Beğendiklerim */}
      <section>
        <div className="mb-5 flex items-center gap-6 border-b border-zinc-200">
          <button
            type="button"
            onClick={() => setActiveTab('projects')}
            className={`border-b-2 pb-3 text-sm font-semibold transition ${
              activeTab === 'projects'
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            Projeler ({projects.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('liked')}
            className={`border-b-2 pb-3 text-sm font-semibold transition ${
              activeTab === 'liked'
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            Beğendiklerim ({likedProjectsList.length})
          </button>
        </div>

        {displayedProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
            {activeTab === 'projects' ? (
              <>
                Henüz paylaşılan bir proje yok.
                {isOwner && (
                  <div className="mt-3">
                    <Link
                      href="/projects/new"
                      className="font-medium text-zinc-900 underline"
                    >
                      İlk AI projeni paylaş →
                    </Link>
                  </div>
                )}
              </>
            ) : (
              <>Henüz beğenilen bir proje yok.</>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {displayedProjects.map((project) => {
              const isLiked = likedIds.has(project.id);
              const likeCount = likesCountMap[project.id] || 0;
              const isSaved = bookmarkedIds.has(project.id);
              const projectComments = commentsMap[project.id] || [];
              const commentsOpen = openCommentsId === project.id;

              return (
                <article
                  key={project.id}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  {project.image_url && (
                    <Link href={`/projects/${project.id}`} className="block overflow-hidden">
                      <img
                        src={project.image_url}
                        alt={project.title}
                        className="h-44 w-full object-cover transition duration-300 hover:scale-105"
                      />
                    </Link>
                  )}
                  <div className="p-5">
                    {project.category && (
                      <span className="inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                        {project.category}
                      </span>
                    )}
                    <Link href={`/projects/${project.id}`}>
                      <h3 className="mt-2 text-base font-bold text-zinc-900 transition hover:text-blue-600">
                        {project.title}
                      </h3>
                    </Link>
                    {project.description && (
                      <p className="mt-1.5 line-clamp-3 text-sm text-zinc-600">
                        {project.description}
                      </p>
                    )}

                    <div className="mt-3 flex items-center gap-3">
                      <Link
                        href={`/projects/${project.id}`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Detayları Gör →
                      </Link>
                      {project.project_url && (
                        <a
                          href={project.project_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-zinc-700 hover:underline"
                        >
                          Dış Bağlantı ↗
                        </a>
                      )}
                    </div>

                    {/* Etkileşim Çubuğu: Beğen, Yorum, Kaydet */}
                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                      <div className="flex items-center gap-3">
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

                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentsId(commentsOpen ? null : project.id)
                          }
                          className="flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-zinc-900"
                        >
                          <span>💬</span>
                          <span>{projectComments.length}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(project.id)}
                        className={`text-xs font-medium transition ${
                          isSaved ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
                        }`}
                      >
                        {isSaved ? '🔖 Kaydedildi' : 'Kaydet'}
                      </button>
                    </div>

                    {/* Yorum Alanı */}
                    {commentsOpen && (
                      <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3">
                        <div className="max-h-40 space-y-2 overflow-y-auto">
                          {projectComments.length === 0 ? (
                            <p className="text-xs text-zinc-400">Henüz yorum yok.</p>
                          ) : (
                            projectComments.map((c) => (
                              <div key={c.id} className="rounded-lg bg-zinc-50 px-3 py-2 text-xs">
                                <span className="font-semibold text-zinc-900">
                                  @{c.profiles?.username || 'kullanici'}
                                </span>{' '}
                                <span className="text-zinc-700">{c.content}</span>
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
                            className="flex-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-500"
                          />
                          <button
                            type="submit"
                            disabled={commentSubmitting === project.id}
                            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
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
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-4 py-16 text-center text-zinc-500">
          Profil yükleniyor...
        </main>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}