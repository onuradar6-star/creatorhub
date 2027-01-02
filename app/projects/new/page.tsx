'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const GAME_CATEGORY = 'Tarayıcı Oyunu';

const PROJECT_CATEGORIES = [
  'Web / SaaS',
  'Görsel / Tasarım AI',
  'Video & Ses AI',
  'Otomasyon / Agent',
  'Mobil Uygulama',
  'Açık Kaynak / Kod',
  'Verimlilik',
  'Eğitim',
  'Diğer',
];

const GAME_GENRES = [
  'Aksiyon',
  'Bulmaca',
  'Platform',
  'Yarış',
  'Strateji',
  'Macera',
  'Korku',
  'Retro / Arcade',
  'Simülasyon',
  'Çok Oyunculu',
  '3D',
  '2D',
];

const QUICK_AI_TOOLS = [
  'ChatGPT',
  'Claude',
  'Cursor',
  'Bolt',
  'Replit',
  'Midjourney',
  'v0',
  'Supabase',
  'Next.js',
  'Gemini',
  'n8n',
  'ElevenLabs',
];

const MAX_IMAGES = 5;

function isValidHttpUrl(value: string) {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function NewProjectFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isGameParam = searchParams.get('type') === 'game';

  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(
    isGameParam ? GAME_CATEGORY : PROJECT_CATEGORIES[0]
  );
  const [demoUrl, setDemoUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [aiTools, setAiTools] = useState('');
  const [tags, setTags] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);

  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [lastFetchedUrl, setLastFetchedUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isGame = category === GAME_CATEGORY;

  useEffect(() => {
    if (isGameParam) {
      setCategory(GAME_CATEGORY);
    }
  }, [isGameParam]);

  useEffect(() => {
    try {
      localStorage.removeItem('creatorhub_new_project_draft_v1');
    } catch {
      // sessizce yoksay
    }

    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/');
        return;
      }

      setUserId(user.id);

      const { data } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_url')
        .eq('id', user.id)
        .single();

      if (data?.username) setUsername(data.username);
      if (data?.display_name) setDisplayName(data.display_name);
      if (data?.avatar_url) setAvatarUrl(data.avatar_url);
    }

    checkAuth();
  }, [router]);

  const parsedAiTools = aiTools
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const parsedTags = tags
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  async function fetchLinkPreview(urlToFetch: string, force = false) {
    const clean = urlToFetch.trim();
    if (!clean || !isValidHttpUrl(clean)) return;
    if (!force && clean === lastFetchedUrl) return;

    setFetchingPreview(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/link-preview?url=${encodeURIComponent(clean)}`);
      const data = await res.json();

      if (!res.ok) {
        if (force) {
          setMessage({
            type: 'error',
            text: data?.error || 'Bu linkten önizleme bilgisi çekilemedi.',
          });
        }
        return;
      }

      setLastFetchedUrl(clean);

      let filledSomething = false;
      if (data.title && (!title.trim() || force)) {
        setTitle(String(data.title).slice(0, 80));
        filledSomething = true;
      }
      if (data.description && (!description.trim() || force)) {
        setDescription(String(data.description).slice(0, 500));
        filledSomething = true;
      }

      const incomingImages: string[] = Array.isArray(data.images)
        ? data.images.filter(Boolean)
        : data.image
        ? [String(data.image)]
        : [];

      if (incomingImages.length > 0 && (images.length === 0 || force)) {
        setImages(incomingImages.slice(0, MAX_IMAGES));
        setPreviewIndex(0);
        filledSomething = true;
      }

      if (filledSomething) {
        setMessage({
          type: 'success',
          text: `Link bilgileri ve ${incomingImages.length} görsel otomatik çekildi (${data.domain || 'önizleme hazır'})!`,
        });
      }
    } catch {
      if (force) {
        setMessage({ type: 'error', text: 'Önizleme servisine bağlanılamadı.' });
      }
    } finally {
      setFetchingPreview(false);
    }
  }

  function removeImage(index: number) {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (previewIndex >= next.length) {
        setPreviewIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
  }

  function setAsCover(index: number) {
    if (index === 0) return;
    setImages((prev) => {
      const selected = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [selected, ...rest];
    });
    setPreviewIndex(0);
  }

  function toggleQuickTool(tool: string) {
    const exists = parsedAiTools.some((t) => t.toLowerCase() === tool.toLowerCase());
    if (exists) {
      const updated = parsedAiTools.filter((t) => t.toLowerCase() !== tool.toLowerCase());
      setAiTools(updated.join(', '));
    } else {
      setAiTools([...parsedAiTools, tool].join(', '));
    }
  }

  function toggleGameGenre(genre: string) {
    const exists = parsedTags.some((t) => t.toLowerCase() === genre.toLowerCase());
    if (exists) {
      const updated = parsedTags.filter((t) => t.toLowerCase() !== genre.toLowerCase());
      setTags(updated.join(', '));
    } else {
      setTags([...parsedTags, genre].join(', '));
    }
  }

  function handleClearForm() {
    setTitle('');
    setDescription('');
    setCategory(isGameParam ? GAME_CATEGORY : PROJECT_CATEGORIES[0]);
    setDemoUrl('');
    setGithubUrl('');
    setAiTools('');
    setTags('');
    setImages([]);
    setPreviewIndex(0);
    setLastFetchedUrl('');
    setMessage(null);
  }

  async function processImageFile(file: File) {
    if (!userId) return;

    if (images.length >= MAX_IMAGES) {
      setMessage({ type: 'error', text: `En fazla ${MAX_IMAGES} görsel ekleyebilirsin.` });
      return;
    }

    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Lütfen geçerli bir görsel dosyası seç (JPG, PNG, WebP).' });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Görsel boyutu en fazla 4 MB olabilir.' });
      return;
    }

    setUploading(true);
    setMessage(null);

    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${userId}/project-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('projects-images')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('projects-images').getPublicUrl(filePath);

      setImages((prev) => {
        const next = [...prev, publicUrl].slice(0, MAX_IMAGES);
        setPreviewIndex(next.length - 1);
        return next;
      });
      setMessage({ type: 'success', text: 'Görsel galeriye eklendi!' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bilinmeyen hata';
      setMessage({ type: 'error', text: `Görsel yüklenemedi: ${msg}` });
    } finally {
      setUploading(false);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) await processImageFile(file);
    e.target.value = '';
  }

  async function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processImageFile(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    if (!title.trim()) {
      setMessage({ type: 'error', text: isGame ? 'Lütfen bir oyun başlığı gir.' : 'Lütfen bir proje başlığı gir.' });
      return;
    }

    if (!isValidHttpUrl(demoUrl)) {
      setMessage({
        type: 'error',
        text: `${isGame ? 'Oyun' : 'Canlı Demo'} URL sadece http:// veya https:// ile başlamalıdır.`,
      });
      return;
    }

    if (!isValidHttpUrl(githubUrl)) {
      setMessage({
        type: 'error',
        text: 'GitHub URL sadece http:// veya https:// ile başlamalıdır.',
      });
      return;
    }

    setSaving(true);
    setMessage(null);

    const { data: inserted, error } = await supabase
      .from('projects')
      .insert({
        user_id: userId,
        title: title.trim(),
        description: description.trim() || null,
        category,
        demo_url: demoUrl.trim() || null,
        github_url: githubUrl.trim() || null,
        project_url: demoUrl.trim() || githubUrl.trim() || null,
        ai_tools: parsedAiTools.length > 0 ? parsedAiTools : null,
        tags: parsedTags.length > 0 ? parsedTags : null,
        image_url: images[0] || null,
        images: images.length > 0 ? images : [],
      })
      .select('id')
      .single();

    setSaving(false);

    if (error) {
      setMessage({ type: 'error', text: `Paylaşılamadı: ${error.message}` });
      return;
    }

    handleClearForm();

    if (inserted?.id) {
      router.push(`/projects/${inserted.id}`);
    } else if (username) {
      router.push(`/${username}`);
    } else {
      router.push(isGame ? '/games' : '/feed');
    }
  }

  const hasContent = Boolean(
    title.trim() || description.trim() || demoUrl.trim() || githubUrl.trim() || images.length > 0
  );

  const activePreviewImage = images[previewIndex] || images[0] || null;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/15 blur-[120px]" />
        <div className="absolute top-1/3 right-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />
      </div>

      <main className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Üst Bar */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-medium tracking-wider text-emerald-400 uppercase">
              CreatorHub Vitrin
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
              {isGame ? '🎮 Yeni Oyun Paylaş' : 'Yeni Proje Paylaş'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {hasContent && (
              <button
                type="button"
                onClick={handleClearForm}
                className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300 active:scale-95"
              >
                Formu Temizle
              </button>
            )}
            <Link
              href="/games"
              className="rounded-xl border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-300 backdrop-blur-md transition hover:bg-purple-500/20 hover:text-white active:scale-95"
            >
              🎮 Oyunlar
            </Link>
            <Link
              href="/feed"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-md transition hover:bg-white/10 hover:text-white active:scale-95"
            >
              Akış
            </Link>
            {username && (
              <Link
                href={`/${username}`}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-md transition hover:bg-white/10 hover:text-white active:scale-95"
              >
                ← Profile Dön
              </Link>
            )}
          </div>
        </div>

        {/* 2 Sütunlu Ana Alan */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sol: Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl sm:p-6 lg:col-span-7"
          >
            {/* Hızlı Tür Seçici (Sadece normal /projects/new sayfasında görünür, ?type=game ile gelince gizlenir) */}
            {!isGameParam && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-black/30 p-1.5">
                <button
                  type="button"
                  onClick={() => setCategory(PROJECT_CATEGORIES[0])}
                  className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                    !isGame
                      ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  🛠️ AI Aracı / Proje
                </button>
                <button
                  type="button"
                  onClick={() => setCategory(GAME_CATEGORY)}
                  className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                    isGame
                      ? 'border border-purple-500/40 bg-purple-500/20 text-purple-300'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  🎮 Tarayıcı Oyunu
                </button>
              </div>
            )}

            {/* Canlı Demo / Oyun URL */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-zinc-300">
                  {isGame ? 'Canlı Oyun Linki (URL)' : 'Canlı Demo / Proje Linki'}
                </label>
                {demoUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => fetchLinkPreview(demoUrl, true)}
                    disabled={fetchingPreview}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 active:scale-95 disabled:opacity-50"
                  >
                    {fetchingPreview ? 'Çekiliyor...' : 'Bilgileri Çek ✨'}
                  </button>
                )}
              </div>
              <input
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                onBlur={() => fetchLinkPreview(demoUrl, false)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder={
                  isGame
                    ? 'https://... (Vercel, Replit, GitHub Pages, itch.io oyun linki)'
                    : 'https://... (yapıştırınca başlık ve görseller otomatik gelir)'
                }
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                {isGame
                  ? 'Kurulum gerektirmeyen, tarayıcıda doğrudan açılan oyun linkini yapıştır.'
                  : 'YouTube, GitHub veya herhangi bir web sitesi linki yapıştırabilirsin.'}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-medium text-zinc-300">
                  {isGame ? 'Oyun Başlığı' : 'Proje Başlığı'} <span className="text-emerald-400">*</span>
                </label>
                <span className="text-[11px] text-zinc-500">{title.length}/80</span>
              </div>
              <input
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder={isGame ? 'Örn: Uzay Kaçışı 2D' : 'Örn: AI Video Otomasyon Aracı'}
              />
            </div>

            {/* Kategori (Proje Modu) veya Oyun Türü (Oyun Modu) - Modern Chip Seçici */}
            <div>
              <label className="mb-2 block text-sm font-medium text-zinc-300">
                {isGame ? 'Oyun Türü (Etiket olarak eklenir)' : 'Kategori'}
              </label>

              {isGame ? (
                <div className="flex flex-wrap gap-2">
                  {GAME_GENRES.map((genre) => {
                    const isSelected = parsedTags.some(
                      (t) => t.toLowerCase() === genre.toLowerCase()
                    );
                    return (
                      <button
                        key={genre}
                        type="button"
                        onClick={() => toggleGameGenre(genre)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                          isSelected
                            ? 'border-purple-400/60 bg-purple-500/25 text-purple-200'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {isSelected ? `✓ ${genre}` : genre}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {PROJECT_CATEGORIES.map((cat) => {
                    const isSelected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                          isSelected
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                            : 'border-white/10 bg-white/5 text-zinc-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Etiketler */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                Etiketler (virgülle ayır)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder={isGame ? 'aksiyon, bulmaca, retro' : 'yapay-zeka, saas, nextjs'}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-medium text-zinc-300">Açıklama</label>
                <span className="text-[11px] text-zinc-500">{description.length}/500</span>
              </div>
              <textarea
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder={
                  isGame
                    ? 'Oyunun amacı ne, hangi tuşlarla oynanıyor? İpuçları ve rekor hedefi yazabilirsin.'
                    : 'Projen ne yapıyor, hangi sorunu çözüyor ve nasıl geliştirdin?'
                }
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                GitHub URL (opsiyonel)
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="https://github.com/..."
              />
            </div>

            {/* AI Araçları */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                {isGame ? 'Hangi AI Araçlarıyla Yapıldı?' : 'Kullanılan AI Araçları / Teknolojiler'}
              </label>
              <input
                type="text"
                value={aiTools}
                onChange={(e) => setAiTools(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Virgülle ayırarak yaz veya aşağıdan seç..."
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_AI_TOOLS.map((tool) => {
                  const isSelected = parsedAiTools.some(
                    (t) => t.toLowerCase() === tool.toLowerCase()
                  );
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => toggleQuickTool(tool)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
                        isSelected
                          ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/10 bg-white/5 text-zinc-400 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {isSelected ? `✓ ${tool}` : `+ ${tool}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Görsel Galerisi */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-medium text-zinc-300">
                  {isGame ? 'Oyun Ekran Görüntüleri' : 'Proje Görselleri'}
                </label>
                <span className="text-[11px] text-zinc-500">
                  {images.length}/{MAX_IMAGES} görsel
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-5 text-center transition ${
                  isDragging
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : 'border-white/15 bg-black/30 hover:border-white/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15 active:scale-95 ${
                      images.length >= MAX_IMAGES ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    {uploading
                      ? 'Yükleniyor...'
                      : images.length > 0
                      ? '+ Görsel Ekle'
                      : 'Görsel Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploading || images.length >= MAX_IMAGES}
                      className="hidden"
                    />
                  </label>

                  {images.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages([]);
                        setPreviewIndex(0);
                      }}
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 transition hover:bg-red-500/20 active:scale-95"
                    >
                      Tümünü Temizle
                    </button>
                  )}
                </div>

                <p className="mt-2.5 text-xs text-zinc-500">
                  Linkten otomatik gelebilir veya maks. {MAX_IMAGES} görsel yükleyebilirsin · JPG, PNG, WebP (maks. 4 MB)
                </p>
              </div>

              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {images.map((img, idx) => (
                    <div
                      key={`${img}-${idx}`}
                      onClick={() => setPreviewIndex(idx)}
                      className={`group relative aspect-video cursor-pointer overflow-hidden rounded-lg border transition ${
                        idx === previewIndex
                          ? 'border-emerald-400 ring-2 ring-emerald-500/30'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`Görsel ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeImage(idx);
                        }}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-xs text-white transition hover:bg-red-500"
                        title="Görseli Kaldır"
                      >
                        ×
                      </button>

                      {idx === 0 ? (
                        <span className="absolute bottom-1 left-1 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950">
                          Kapak
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAsCover(idx);
                          }}
                          className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-medium text-zinc-200 opacity-0 transition group-hover:opacity-100 hover:bg-emerald-500 hover:text-zinc-950"
                        >
                          Kapak Yap
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {message && (
              <div
                className={`rounded-xl border px-4 py-3 text-sm ${
                  message.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}
              >
                {message.text}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || uploading}
              className={`w-full rounded-xl px-5 py-3 text-sm font-semibold text-zinc-950 transition active:scale-[0.99] disabled:opacity-50 ${
                isGame ? 'bg-purple-400 hover:bg-purple-300' : 'bg-emerald-500 hover:bg-emerald-400'
              }`}
            >
              {saving ? 'Yayınlanıyor...' : isGame ? '🎮 Oyunu Yayınla' : 'Projeyi Yayınla'}
            </button>
          </form>

          {/* Sağ: Canlı Kart Önizlemesi */}
          <aside className="lg:col-span-5">
            <div className="sticky top-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-300">Canlı Kart Önizlemesi</h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    isGame
                      ? 'border-purple-500/30 bg-purple-500/10 text-purple-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  }`}
                >
                  {isGame ? 'Oyun Salonu Görünümü' : 'Vitrin Görünümü'}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-2xl">
                <div className="group relative h-52 w-full bg-gradient-to-br from-zinc-900 via-zinc-800/80 to-indigo-950/50">
                  {activePreviewImage ? (
                    <img
                      src={activePreviewImage}
                      alt="Önizleme"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-zinc-500">
                      <span className="text-sm font-medium">
                        {isGame ? 'Oyun kapak görseli seçilmedi' : 'Kapak görseli seçilmedi'}
                      </span>
                      <span className="mt-1 text-xs text-zinc-600">
                        Link yapıştırınca veya yükleyince burada görünecek
                      </span>
                    </div>
                  )}

                  <span
                    className={`absolute top-3 left-3 rounded-lg border px-2.5 py-1 text-xs font-medium backdrop-blur-md ${
                      isGame
                        ? 'border-purple-400/30 bg-purple-950/70 text-purple-200'
                        : 'border-white/15 bg-black/60 text-zinc-200'
                    }`}
                  >
                    {isGame ? '🎮 Tarayıcı Oyunu' : category}
                  </span>

                  {images.length > 1 && (
                    <>
                      <span className="absolute top-3 right-3 rounded-lg border border-white/15 bg-black/65 px-2 py-0.5 text-[11px] font-medium text-zinc-200 backdrop-blur-md">
                        {previewIndex + 1} / {images.length}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setPreviewIndex((prev) => (prev - 1 + images.length) % images.length)
                        }
                        className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100 hover:bg-black/85"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewIndex((prev) => (prev + 1) % images.length)}
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100 hover:bg-black/85"
                      >
                        ›
                      </button>
                    </>
                  )}
                </div>

                <div className="p-5">
                  <div className="mb-3 flex items-center gap-2.5">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={username || 'user'}
                        className="h-8 w-8 rounded-full border border-white/15 object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
                        {(displayName || username || 'C').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {displayName || username || 'Üretici'}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500">
                        @{username || 'kullanici'} · Az önce
                      </p>
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-white">
                    {title.trim() || (isGame ? 'Oyun Başlığı Burada Görünecek' : 'Proje Başlığı Burada Görünecek')}
                  </h3>

                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-400">
                    {description.trim() ||
                      (isGame
                        ? 'Oyunun kısa açıklaması ve nasıl oynandığı bu alanda sergilenecek.'
                        : 'Projenin kısa açıklaması, çözdüğü problem ve kullandığın teknolojiler bu alanda sergilenecek.')}
                  </p>

                  {parsedAiTools.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {parsedAiTools.slice(0, 5).map((tool) => (
                        <span
                          key={tool}
                          className="rounded-md border border-indigo-400/20 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}

                  {parsedTags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {parsedTags.slice(0, 4).map((tag) => (
                        <span key={tag} className="text-[11px] text-zinc-500">
                          #{tag.replace(/^#/, '')}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                    <div className="flex items-center gap-3 text-xs text-zinc-400">
                      <span>▲ 0</span>
                      <span>💬 0</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {githubUrl.trim() && (
                        <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
                          GitHub
                        </span>
                      )}
                      {demoUrl.trim() && (
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                            isGame
                              ? 'bg-purple-500/20 text-purple-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {isGame ? '▶ Hemen Oyna' : 'Demo ↗'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-3 text-xs text-zinc-500">
                İpucu: Güzel bir kapak görseli ve kısa, net bir açıklama projelerinin çok daha
                fazla oy almasını sağlar.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function NewProjectPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0a0a0f]" />}>
      <NewProjectFormContent />
    </Suspense>
  );
}