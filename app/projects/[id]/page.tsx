'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/app/components/ToastProvider';

interface Profile {
  id: string;
  username: string;
  avatar_url?: string | null;
}

interface Project {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  image_url?: string | null;
  cover_url?: string | null;
  demo_url?: string | null;
  github_url?: string | null;
  ai_tools?: string[] | string | null;
  tags?: string[] | string | null;
  user_id: string;
  created_at: string;
}

interface RelatedProject {
  id: string;
  title: string;
  image_url?: string | null;
  cover_url?: string | null;
  category?: string | null;
}

interface CommentItem {
  id: string;
  project_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: {
    username: string;
    avatar_url?: string | null;
  } | null;
}

function toList(value?: string[] | string | null): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function ProjectDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { showToast } = useToast();
  const projectId = params?.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [likesCount, setLikesCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  const [relatedProjects, setRelatedProjects] = useState<RelatedProject[]>([]);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isLightboxOpen) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsLightboxOpen(false);
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isLightboxOpen]);

  useEffect(() => {
    if (!projectId) return;

    async function loadProject() {
      setLoading(true);
      setErrorMsg(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      setCurrentUserId(user?.id ?? null);

      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single();

      if (projectError || !projectData) {
        setErrorMsg('Proje bulunamadı.');
        setLoading(false);
        return;
      }

      const typedProject = projectData as Project;
      setProject(typedProject);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .eq('id', typedProject.user_id)
        .single();

      if (profileData) {
        setOwner(profileData as Profile);
      }

      const { data: likesData } = await supabase
        .from('project_likes')
        .select('user_id')
        .eq('project_id', projectId);

      if (likesData) {
        setLikesCount(likesData.length);
        if (user) {
          setIsLiked(likesData.some((l) => l.user_id === user.id));
        }
      }

      const { data: commentsData } = await supabase
        .from('project_comments')
        .select(
          'id, project_id, user_id, content, created_at, profiles(username, avatar_url)'
        )
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (commentsData) {
        setComments(commentsData as unknown as CommentItem[]);
      }

      // Aynı kategoriden benzer projeleri getir
      let relatedQuery = supabase
        .from('projects')
        .select('id, title, image_url, cover_url, category')
        .neq('id', projectId)
        .order('created_at', { ascending: false })
        .limit(3);

      if (typedProject.category) {
        relatedQuery = relatedQuery.eq('category', typedProject.category);
      }

      const { data: relatedData } = await relatedQuery;
      if (relatedData && relatedData.length > 0) {
        setRelatedProjects(relatedData as RelatedProject[]);
      }

      setLoading(false);
    }

    loadProject();
  }, [projectId]);

  async function handleToggleLike() {
    if (!currentUserId) {
      showToast('Beğenmek için giriş yapmalısın.', 'info');
      router.push('/auth');
      return;
    }

    if (isLiked) {
      setIsLiked(false);
      setLikesCount((prev) => Math.max(0, prev - 1));
      await supabase
        .from('project_likes')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', currentUserId);
    } else {
      setIsLiked(true);
      setLikesCount((prev) => prev + 1);
      const { error } = await supabase.from('project_likes').insert({
        project_id: projectId,
        user_id: currentUserId,
      });

      if (!error && project && project.user_id !== currentUserId) {
        await supabase.from('notifications').insert({
          user_id: project.user_id,
          actor_id: currentUserId,
          type: 'like',
          project_id: project.id,
        });
      }
    }
  }

  async function submitComment() {
    if (!currentUserId) {
      showToast('Yorum yapmak için giriş yapmalısın.', 'info');
      router.push('/auth');
      return;
    }

    const content = commentText.trim();
    if (!content || submittingComment) return;

    setSubmittingComment(true);

    const { data, error } = await supabase
      .from('project_comments')
      .insert({
        project_id: projectId,
        user_id: currentUserId,
        content,
      })
      .select(
        'id, project_id, user_id, content, created_at, profiles(username, avatar_url)'
      )
      .single();

    setSubmittingComment(false);

    if (error) {
      showToast('Yorum eklenemedi: ' + error.message, 'error');
      return;
    }

    if (data) {
      setComments((prev) => [data as unknown as CommentItem, ...prev]);
      setCommentText('');
      showToast('Yorumun eklendi!', 'success');

      if (project && project.user_id !== currentUserId) {
        await supabase.from('notifications').insert({
          user_id: project.user_id,
          actor_id: currentUserId,
          type: 'comment',
          project_id: project.id,
        });
      }
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    await submitComment();
  }

  async function handleCommentKeyDown(
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      await submitComment();
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!currentUserId) return;
    const confirmed = window.confirm('Bu yorumu silmek istediğine emin misin?');
    if (!confirmed) return;

    setDeletingCommentId(commentId);

    const { error } = await supabase
      .from('project_comments')
      .delete()
      .eq('id', commentId)
      .eq('user_id', currentUserId);

    setDeletingCommentId(null);

    if (error) {
      showToast('Yorum silinemedi: ' + error.message, 'error');
      return;
    }

    setComments((prev) => prev.filter((c) => c.id !== commentId));
    showToast('Yorum silindi.', 'success');
  }

  async function handleDelete() {
    if (!isOwner) return;
    const confirmed = window.confirm(
      'Bu projeyi kalıcı olarak silmek istediğine emin misin?'
    );
    if (!confirmed) return;

    setDeleting(true);
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('user_id', currentUserId);

    if (error) {
      showToast('Proje silinirken hata oluştu: ' + error.message, 'error');
      setDeleting(false);
      return;
    }

    showToast('Proje silindi.', 'success');
    router.push(owner?.username ? `/${owner.username}` : '/explore');
    router.refresh();
  }

  async function handleShare() {
    const shareUrl = window.location.href;
    if (typeof navigator !== 'undefined' && navigator.share && project) {
      try {
        await navigator.share({
          title: project.title,
          text: project.description || 'CreatorHub üzerinde harika bir AI projesi!',
          url: shareUrl,
        });
        return;
      } catch {
        // Kullanıcı iptal ettiyse panoya kopyalamaya düşme
        return;
      }
    }
    await handleCopyLink();
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      showToast('Proje bağlantısı kopyalandı!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      showToast('Bağlantı kopyalanamadı.', 'error');
    }
  }

  if (loading) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white">
        <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-6 py-12">
          <div className="animate-pulse space-y-6">
            <div className="h-5 w-40 rounded bg-white/[0.07]" />
            <div className="h-80 w-full rounded-2xl bg-white/[0.05]" />
            <div className="h-9 w-2/3 rounded bg-white/[0.07]" />
            <div className="grid gap-6 md:grid-cols-3">
              <div className="h-40 rounded-2xl bg-white/[0.04] md:col-span-2" />
              <div className="h-40 rounded-2xl bg-white/[0.04]" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (errorMsg || !project) {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050507] px-6 py-24 text-center text-white">
        <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="relative z-10 rounded-2xl border border-white/10 bg-[#101014]/90 p-10 backdrop-blur-md">
          <div className="text-3xl text-violet-300">✦</div>
          <h1 className="mt-4 text-2xl font-bold text-white">Proje bulunamadı</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Bu proje silinmiş olabilir veya bağlantı hatalı.
          </p>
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

  const isOwner = Boolean(currentUserId && currentUserId === project.user_id);
  const coverImage = project.image_url || project.cover_url;
  const aiToolsList = toList(project.ai_tools);
  const tagsList = toList(project.tags);
  const formattedDate = new Date(project.created_at).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[420px] w-[750px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/15 via-fuchsia-500/10 to-cyan-500/15 blur-[130px]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-6 py-10 md:py-14">
        {/* Üst Bar: Breadcrumb + Sahip İşlemleri */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
            <Link
              href="/feed"
              className="font-medium transition hover:text-white"
            >
              ← Akış
            </Link>
            <span className="text-zinc-600">/</span>
            <Link
              href="/explore"
              className="font-medium transition hover:text-white"
            >
              Keşfet
            </Link>
            {project.category && (
              <>
                <span className="text-zinc-600">/</span>
                <Link
                  href={`/explore?category=${encodeURIComponent(project.category)}`}
                  className="text-zinc-400 transition hover:text-violet-300"
                >
                  {project.category}
                </Link>
              </>
            )}
          </nav>

          {isOwner && (
            <div className="flex items-center gap-2">
              <Link
                href={`/projects/${project.id}/edit`}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-sm font-medium text-zinc-200 backdrop-blur-sm transition hover:border-white/25 hover:bg-white/[0.08]"
              >
                Düzenle
              </Link>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-1.5 text-sm font-medium text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
              >
                {deleting ? 'Siliniyor...' : 'Sil'}
              </button>
            </div>
          )}
        </div>

        {/* Kapak Görseli (Tıklayınca Lightbox ile büyür) */}
        <div className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101014]/90 shadow-2xl">
          {coverImage ? (
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              className="relative block w-full cursor-zoom-in text-left"
            >
              <img
                src={coverImage}
                alt={project.title}
                className="max-h-[500px] w-full object-cover transition duration-500 group-hover:scale-[1.01]"
              />
              <span className="pointer-events-none absolute bottom-3 right-3 rounded-lg border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white/90 opacity-0 backdrop-blur transition group-hover:opacity-100">
                Büyüt ⤢
              </span>
            </button>
          ) : (
            <div className="flex h-64 w-full flex-col items-center justify-center bg-gradient-to-br from-violet-950/60 to-cyan-950/40 text-sm font-medium text-white/40">
              <span className="mb-2 text-4xl text-white/30">✦</span>
              <span>Kapak görseli eklenmemiş</span>
            </div>
          )}
        </div>

        {/* Başlık, Kategori ve Aksiyon Çubuğu */}
        <div className="mt-7 flex flex-col gap-5 border-b border-white/[0.08] pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2.5">
            {project.category && (
              <Link
                href={`/explore?category=${encodeURIComponent(project.category)}`}
                className="inline-block rounded-lg border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
              >
                {project.category}
              </Link>
            )}
            <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-4xl">
              {project.title}
            </h1>
            <p className="text-xs text-zinc-500">{formattedDate} tarihinde paylaşıldı</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLike}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium backdrop-blur-sm transition ${
                isLiked
                  ? 'border-rose-500/35 bg-rose-500/15 text-rose-400'
                  : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <span>{isLiked ? '♥' : '♡'}</span>
              <span>{likesCount}</span>
            </button>

            <a
              href="#comments"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-sm transition hover:border-white/25 hover:text-white"
            >
              <span>💬</span>
              <span>{comments.length}</span>
            </a>

            <button
              type="button"
              onClick={handleShare}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-sm transition hover:border-white/25 hover:text-white"
            >
              {copied ? 'Kopyalandı ✓' : 'Paylaş'}
            </button>
          </div>
        </div>

        {/* İçerik Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
          {/* Sol Sütun */}
          <div className="space-y-6 md:col-span-2">
            <section className="rounded-2xl border border-white/[0.07] bg-[#101014]/80 p-6 backdrop-blur-sm">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-violet-300">
                Proje Açıklaması
              </h2>
              <p className="whitespace-pre-line text-sm leading-7 text-zinc-300 sm:text-base">
                {project.description ||
                  'Bu proje için henüz detaylı açıklama eklenmemiş.'}
              </p>
            </section>

            {aiToolsList.length > 0 && (
              <section>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
                  Kullanılan AI Araçları
                </h2>
                <div className="flex flex-wrap gap-2">
                  {aiToolsList.map((tool) => (
                    <Link
                      key={tool}
                      href={`/explore?tool=${encodeURIComponent(tool)}`}
                      className="rounded-lg border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:border-violet-400/45 hover:bg-violet-500/20"
                    >
                      {tool}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {tagsList.length > 0 && (
              <section>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
                  Etiketler
                </h2>
                <div className="flex flex-wrap gap-2">
                  {tagsList.map((tag) => (
                    <Link
                      key={tag}
                      href={`/explore?q=${encodeURIComponent(tag)}`}
                      className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs font-medium text-zinc-400 transition hover:border-white/25 hover:text-white"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Sağ Sütun: Sticky Kart */}
          <aside className="space-y-4 md:sticky md:top-24 md:self-start">
            {owner && (
              <Link
                href={`/${owner.username}`}
                className="group flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#101014]/90 p-4 backdrop-blur-sm transition hover:border-violet-400/40"
              >
                {owner.avatar_url ? (
                  <img
                    src={owner.avatar_url}
                    alt={owner.username}
                    className="h-11 w-11 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-sm font-bold text-violet-300">
                    {owner.username.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white transition group-hover:text-violet-300">
                    {owner.username}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    Profili görüntüle →
                  </p>
                </div>
              </Link>
            )}

            {(project.demo_url || project.github_url) && (
              <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#101014]/90 p-4 backdrop-blur-sm">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
                  Bağlantılar
                </h3>
                {project.demo_url && (
                  <a
                    href={project.demo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full rounded-xl bg-white px-4 py-2.5 text-center text-sm font-semibold text-black transition hover:bg-zinc-200"
                  >
                    Canlı Demoyu Aç ↗
                  </a>
                )}
                {project.github_url && (
                  <a
                    href={project.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-center text-sm font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08]"
                  >
                    GitHub Deposu ↗
                  </a>
                )}
              </div>
            )}

            {/* Mini İstatistikler */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.08] bg-[#101014]/90 p-4 text-center backdrop-blur-sm">
              <div>
                <p className="text-xl font-bold text-white">{likesCount}</p>
                <p className="text-[11px] text-zinc-500">Beğeni</p>
              </div>
              <div className="border-l border-white/[0.08]">
                <p className="text-xl font-bold text-white">{comments.length}</p>
                <p className="text-[11px] text-zinc-500">Yorum</p>
              </div>
            </div>
          </aside>
        </div>

        {/* Yorumlar Bölümü */}
        <section id="comments" className="mt-12 scroll-mt-24 border-t border-white/[0.08] pt-8">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">
              Yorumlar ({comments.length})
            </h2>
          </div>

          {currentUserId ? (
            <form onSubmit={handleAddComment} className="mb-8 space-y-3">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={handleCommentKeyDown}
                rows={3}
                required
                placeholder="Bu proje hakkında ne düşünüyorsun? (Ctrl + Enter ile gönder)"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm text-white backdrop-blur-md outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
              />
              <div className="flex items-center justify-between">
                <span className="hidden text-xs text-zinc-500 sm:inline">
                  İpucu: <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px]">Ctrl</kbd> + <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px]">Enter</kbd>
                </span>
                <button
                  type="submit"
                  disabled={submittingComment || !commentText.trim()}
                  className="ml-auto rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-50"
                >
                  {submittingComment ? 'Gönderiliyor...' : 'Yorum Yap'}
                </button>
              </div>
            </form>
          ) : (
            <div className="mb-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-400 backdrop-blur-sm">
              Yorum yapabilmek için{' '}
              <Link
                href="/auth"
                className="font-semibold text-violet-300 underline underline-offset-2 transition hover:text-white"
              >
                giriş yapmalısın
              </Link>
              .
            </div>
          )}

          {comments.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] py-10 text-center text-sm text-zinc-500">
              Henüz yorum yapılmamış. İlk yorumu sen yaz!
            </p>
          ) : (
            <div className="space-y-4">
              {comments.map((comment) => {
                const author = comment.profiles;
                const isCommentOwner = currentUserId === comment.user_id;
                const commentDate = new Date(
                  comment.created_at
                ).toLocaleDateString('tr-TR', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={comment.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#101014]/90 p-5 backdrop-blur-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={author?.username ? `/${author.username}` : '#'}
                        className="group flex items-center gap-2.5"
                      >
                        {author?.avatar_url ? (
                          <img
                            src={author.avatar_url}
                            alt={author.username}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/20 text-xs font-bold text-violet-300">
                            {(author?.username || '?').charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <p className="text-sm font-semibold text-white transition group-hover:text-violet-300">
                            {author?.username || 'Kullanıcı'}
                          </p>
                          <p className="text-xs text-zinc-500">{commentDate}</p>
                        </div>
                      </Link>

                      {isCommentOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(comment.id)}
                          disabled={deletingCommentId === comment.id}
                          className="text-xs font-medium text-red-400 transition hover:text-red-300 disabled:opacity-50"
                        >
                          {deletingCommentId === comment.id
                            ? 'Siliniyor...'
                            : 'Sil'}
                        </button>
                      )}
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-300">
                      {comment.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Benzer Projeler */}
        {relatedProjects.length > 0 && (
          <section className="mt-14 border-t border-white/[0.08] pt-8">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">Benzer Projeler</h2>
              <Link
                href={
                  project.category
                    ? `/explore?category=${encodeURIComponent(project.category)}`
                    : '/explore'
                }
                className="text-xs font-medium text-violet-300 transition hover:text-violet-200"
              >
                Tümünü Gör →
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              {relatedProjects.map((item) => {
                const thumb = item.image_url || item.cover_url;
                return (
                  <Link
                    key={item.id}
                    href={`/projects/${item.id}`}
                    className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101014]/90 transition hover:-translate-y-1 hover:border-violet-400/40"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.title}
                        loading="lazy"
                        className="h-36 w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-36 w-full items-center justify-center bg-gradient-to-br from-violet-950/60 to-cyan-950/40 text-2xl text-white/30">
                        ✦
                      </div>
                    )}
                    <div className="p-4">
                      <h3 className="truncate text-sm font-semibold text-white transition group-hover:text-violet-300">
                        {item.title}
                      </h3>
                      {item.category && (
                        <p className="mt-1 text-xs text-zinc-500">
                          {item.category}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Görsel Lightbox Modal */}
      {isLightboxOpen && coverImage && (
        <div
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            className="absolute right-5 top-5 rounded-full border border-white/20 bg-black/60 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-white/10"
          >
            ✕ Kapat
          </button>
          <img
            src={coverImage}
            alt={project.title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[95vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </main>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#050507] px-6 py-20 text-center text-sm text-zinc-500">
          Yükleniyor...
        </main>
      }
    >
      <ProjectDetailContent />
    </Suspense>
  );
}