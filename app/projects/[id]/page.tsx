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

  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) return;

    async function loadProject() {
      setLoading(true);
      setErrorMsg(null);

      // Mevcut kullanıcıyı al
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setCurrentUserId(user?.id ?? null);

      // Projeyi getir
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

      setProject(projectData as Project);

      // Proje sahibinin profilini getir
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .eq('id', projectData.user_id)
        .single();

      if (profileData) {
        setOwner(profileData as Profile);
      }

      // Beğeni sayısını ve kullanıcının beğenip beğenmediğini getir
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

      // Yorumları getir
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
      await supabase.from('project_likes').insert({
        project_id: projectId,
        user_id: currentUserId,
      });
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserId) {
      showToast('Yorum yapmak için giriş yapmalısın.', 'info');
      router.push('/auth');
      return;
    }

    const content = commentText.trim();
    if (!content) return;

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
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <div className="animate-pulse space-y-6">
          <div className="h-5 w-32 rounded bg-zinc-200" />
          <div className="h-72 w-full rounded-2xl bg-zinc-200" />
          <div className="h-8 w-2/3 rounded bg-zinc-200" />
          <div className="h-24 w-full rounded bg-zinc-200" />
        </div>
      </main>
    );
  }

  if (errorMsg || !project) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-col items-center justify-center px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Proje bulunamadı</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Bu proje silinmiş olabilir veya bağlantı hatalı.
        </p>
        <Link
          href="/explore"
          className="mt-6 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          Keşfet&apos;e Dön
        </Link>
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
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      {/* Üst Bar: Geri Dön + Sahip İşlemleri */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900"
        >
          ← Keşfet&apos;e Dön
        </Link>

        {isOwner && (
          <div className="flex items-center gap-2">
            <Link
              href={`/projects/${project.id}/edit`}
              className="rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Düzenle
            </Link>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-50"
            >
              {deleting ? 'Siliniyor...' : 'Sil'}
            </button>
          </div>
        )}
      </div>

      {/* Kapak Görseli */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
        {coverImage ? (
          <img
            src={coverImage}
            alt={project.title}
            className="max-h-[480px] w-full object-cover"
          />
        ) : (
          <div className="flex h-64 w-full items-center justify-center bg-gradient-to-br from-zinc-100 to-zinc-200 text-sm font-medium text-zinc-400">
            Kapak görseli eklenmemiş
          </div>
        )}
      </div>

      {/* Başlık, Kategori ve Aksiyonlar */}
      <div className="mt-6 flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          {project.category && (
            <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {project.category}
            </span>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">
            {project.title}
          </h1>
          <p className="text-xs text-zinc-500">{formattedDate}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLike}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition ${
              isLiked
                ? 'border-red-200 bg-red-50 text-red-600'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <span>{isLiked ? '❤️' : '🤍'}</span>
            <span>{likesCount}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            {copied ? 'Kopyalandı ✓' : 'Paylaş'}
          </button>
        </div>
      </div>

      {/* İçerik Alanı */}
      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
        {/* Sol Sütun: Açıklama, AI Araçları, Etiketler */}
        <div className="space-y-6 md:col-span-2">
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Proje Açıklaması
            </h2>
            <p className="whitespace-pre-line text-base leading-relaxed text-zinc-700">
              {project.description || 'Bu proje için henüz detaylı açıklama eklenmemiş.'}
            </p>
          </section>

          {aiToolsList.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
                Kullanılan AI Araçları
              </h2>
              <div className="flex flex-wrap gap-2">
                {aiToolsList.map((tool) => (
                  <span
                    key={tool}
                    className="rounded-lg bg-zinc-900 px-3 py-1 text-xs font-medium text-white"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </section>
          )}

          {tagsList.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
                Etiketler
              </h2>
              <div className="flex flex-wrap gap-2">
                {tagsList.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sağ Sütun: Proje Sahibi ve Linkler */}
        <aside className="space-y-4">
          {owner && (
            <Link
              href={`/${owner.username}`}
              className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              {owner.avatar_url ? (
                <img
                  src={owner.avatar_url}
                  alt={owner.username}
                  className="h-11 w-11 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                  {owner.username.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-zinc-900">
                  {owner.username}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  @{owner.username}
                </p>
              </div>
            </Link>
          )}

          {(project.demo_url || project.github_url) && (
            <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Bağlantılar
              </h3>
              {project.demo_url && (
                <a
                  href={project.demo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-center text-sm font-medium text-white transition hover:bg-zinc-800"
                >
                  Canlı Demoyu Aç ↗
                </a>
              )}
              {project.github_url && (
                <a
                  href={project.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
                >
                  GitHub Deposu ↗
                </a>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Yorumlar Bölümü */}
      <section className="mt-12 border-t border-zinc-200 pt-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900">
            Yorumlar ({comments.length})
          </h2>
        </div>

        {/* Yorum Yazma Formu */}
        {currentUserId ? (
          <form onSubmit={handleAddComment} className="mb-8 space-y-3">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              rows={3}
              required
              placeholder="Bu proje hakkında ne düşünüyorsun?"
              className="w-full rounded-xl border border-zinc-200 bg-white p-3.5 text-sm text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-900"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {submittingComment ? 'Gönderiliyor...' : 'Yorum Yap'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mb-8 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
            Yorum yapabilmek için{' '}
            <Link
              href="/auth"
              className="font-semibold text-zinc-900 underline underline-offset-2 hover:text-blue-600"
            >
              giriş yapmalısın
            </Link>
            .
          </div>
        )}

        {/* Yorum Listesi */}
        {comments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-200 py-8 text-center text-sm text-zinc-500">
            Henüz yorum yapılmamış. İlk yorumu sen yaz!
          </p>
        ) : (
          <div className="space-y-4">
            {comments.map((comment) => {
              const author = comment.profiles;
              const isCommentOwner = currentUserId === comment.user_id;
              const commentDate = new Date(comment.created_at).toLocaleDateString(
                'tr-TR',
                {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }
              );

              return (
                <div
                  key={comment.id}
                  className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={author?.username ? `/${author.username}` : '#'}
                      className="flex items-center gap-2.5"
                    >
                      {author?.avatar_url ? (
                        <img
                          src={author.avatar_url}
                          alt={author.username}
                          className="h-8 w-8 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-700">
                          {(author?.username || '?').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 hover:text-blue-600">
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
                        className="text-xs font-medium text-red-500 transition hover:text-red-700 disabled:opacity-50"
                      >
                        {deletingCommentId === comment.id ? 'Siliniyor...' : 'Sil'}
                      </button>
                    )}
                  </div>

                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-700">
                    {comment.content}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-4xl px-4 py-12 text-center text-zinc-500">
          Yükleniyor...
        </main>
      }
    >
      <ProjectDetailContent />
    </Suspense>
  );
}