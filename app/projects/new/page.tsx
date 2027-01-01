'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const CATEGORIES = [
  'Web / SaaS',
  'Görsel / Tasarım AI',
  'Video & Ses AI',
  'Otomasyon / Agent',
  'Mobil Uygulama',
  'Açık Kaynak / Kod',
];

const QUICK_AI_TOOLS = [
  'ChatGPT',
  'Claude',
  'Cursor',
  'Midjourney',
  'v0',
  'Supabase',
  'Next.js',
  'Gemini',
  'n8n',
  'ElevenLabs',
];

export default function NewProjectPage() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [demoUrl, setDemoUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [aiTools, setAiTools] = useState('');
  const [tags, setTags] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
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
        .select('username, avatar_url')
        .eq('id', user.id)
        .single();

      if (data?.username) setUsername(data.username);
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

  function toggleQuickTool(tool: string) {
    const exists = parsedAiTools.some((t) => t.toLowerCase() === tool.toLowerCase());
    if (exists) {
      const updated = parsedAiTools.filter((t) => t.toLowerCase() !== tool.toLowerCase());
      setAiTools(updated.join(', '));
    } else {
      setAiTools([...parsedAiTools, tool].join(', '));
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Lütfen geçerli bir görsel dosyası seç.' });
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

      setImageUrl(publicUrl);
      setMessage({ type: 'success', text: 'Kapak görseli başarıyla yüklendi!' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bilinmeyen hata';
      setMessage({ type: 'error', text: `Görsel yüklenemedi: ${msg}` });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setSaving(true);
    setMessage(null);

    const { error } = await supabase.from('projects').insert({
      user_id: userId,
      title: title.trim(),
      description: description.trim() || null,
      category,
      demo_url: demoUrl.trim() || null,
      github_url: githubUrl.trim() || null,
      project_url: demoUrl.trim() || githubUrl.trim() || null,
      ai_tools: parsedAiTools.length > 0 ? parsedAiTools : null,
      tags: parsedTags.length > 0 ? parsedTags : null,
      image_url: imageUrl || null,
    });

    setSaving(false);

    if (error) {
      setMessage({ type: 'error', text: `Proje paylaşılamadı: ${error.message}` });
      return;
    }

    if (username) {
      router.push(`/${username}`);
    } else {
      router.push('/');
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-zinc-100">
      {/* Üst Arka Plan Işıltısı */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/15 blur-[120px]" />
        <div className="absolute top-1/3 right-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />
      </div>

      <main className="relative mx-auto max-w-6xl px-6 py-10">
        {/* Üst Bar */}
        <div className="mb-8 flex items-center justify-between border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-medium tracking-wider text-emerald-400 uppercase">
              CreatorHub Vitrin
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
              Yeni Proje Paylaş
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/explore"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-md transition hover:bg-white/10 hover:text-white"
            >
              Keşfet
            </Link>
            {username && (
              <Link
                href={`/${username}`}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-md transition hover:bg-white/10 hover:text-white"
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
            className="space-y-6 rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl lg:col-span-7"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                Proje Başlığı <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Örn: AI Video Otomasyon Aracı"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-4 py-2.5 text-sm text-white outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-zinc-900 text-white">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                  Etiketler (virgülle ayır)
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="yapay-zeka, saas, nextjs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                Açıklama
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="Projen ne yapıyor, hangi sorunu çözüyor ve nasıl geliştirdin?"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                  Canlı Demo URL
                </label>
                <input
                  type="url"
                  value={demoUrl}
                  onChange={(e) => setDemoUrl(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                  GitHub URL
                </label>
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="https://github.com/..."
                />
              </div>
            </div>

            {/* AI Araçları + Hızlı Seçim */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                Kullanılan AI Araçları / Teknolojiler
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
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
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

            {/* Kapak Görseli */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-300">
                Kapak Görseli
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/15">
                  {uploading ? 'Yükleniyor...' : imageUrl ? 'Görseli Değiştir' : 'Görsel Seç'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>

                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 transition hover:bg-red-500/20"
                  >
                    Kaldır
                  </button>
                )}

                <span className="text-xs text-zinc-500">JPG, PNG veya WebP (maks. 4 MB)</span>
              </div>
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
              className="w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? 'Yayınlanıyor...' : 'Projeyi Yayınla'}
            </button>
          </form>

          {/* Sağ: Canlı Kart Önizlemesi */}
          <aside className="lg:col-span-5">
            <div className="sticky top-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-300">Canlı Kart Önizlemesi</h2>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  Vitrin Görünümü
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-2xl">
                {/* Önizleme Görseli */}
                <div className="relative h-52 w-full bg-gradient-to-br from-zinc-900 via-zinc-800/80 to-indigo-950/50">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Önizleme"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-zinc-500">
                      <span className="text-sm font-medium">Kapak görseli seçilmedi</span>
                      <span className="mt-1 text-xs text-zinc-600">
                        Görsel yüklediğinde burada görünecek
                      </span>
                    </div>
                  )}
                  <span className="absolute top-3 left-3 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-xs font-medium text-zinc-200 backdrop-blur-md">
                    {category}
                  </span>
                </div>

                {/* Önizleme İçerik */}
                <div className="p-5">
                  <div className="mb-3 flex items-center gap-2.5">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={username || 'user'}
                        className="h-7 w-7 rounded-full border border-white/15 object-cover"
                      />
                    ) : (
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
                        {(username || 'C').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="text-xs font-medium text-zinc-400">
                      @{username || 'kullanici'}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white">
                    {title.trim() || 'Proje Başlığı Burada Görünecek'}
                  </h3>

                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-400">
                    {description.trim() ||
                      'Projenin kısa açıklaması, çözdüğü problem ve kullandığın teknolojiler bu alanda sergilenecek.'}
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
                        <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300">
                          Demo ↗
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