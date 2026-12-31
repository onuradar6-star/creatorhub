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

export default function NewProjectPage() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);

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
        .select('username')
        .eq('id', user.id)
        .single();

      if (data?.username) {
        setUsername(data.username);
      }
    }

    checkAuth();
  }, [router]);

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
      setMessage({ type: 'success', text: 'Proje görseli yüklendi!' });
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

    const aiToolsArray = aiTools
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const tagsArray = tags
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const { error } = await supabase.from('projects').insert({
      user_id: userId,
      title: title.trim(),
      description: description.trim() || null,
      category,
      demo_url: demoUrl.trim() || null,
      github_url: githubUrl.trim() || null,
      project_url: demoUrl.trim() || githubUrl.trim() || null,
      ai_tools: aiToolsArray.length > 0 ? aiToolsArray : null,
      tags: tagsArray.length > 0 ? tagsArray : null,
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
    <main className="mx-auto max-w-xl px-4 py-12">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900">Yeni Proje Paylaş</h1>
        {username && (
          <Link
            href={`/${username}`}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            ← Profile Dön
          </Link>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Proje Başlığı *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="Örn: AI Video Otomasyon Aracı"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Kategori
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Açıklama
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="Projen ne yapıyor, hangi AI modellerini veya araçlarını kullandın?"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700">
              Canlı Demo URL
            </label>
            <input
              type="url"
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
              placeholder="https://..."
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700">
              GitHub URL
            </label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
              placeholder="https://github.com/..."
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Kullanılan AI Araçları (virgülle ayır)
          </label>
          <input
            type="text"
            value={aiTools}
            onChange={(e) => setAiTools(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="Örn: ChatGPT, Midjourney, Cursor"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Etiketler (virgülle ayır)
          </label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="Örn: yapay-zeka, nextjs, portfoy"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Kapak Görseli
          </label>
          {imageUrl && (
            <img
              src={imageUrl}
              alt="Önizleme"
              className="mb-3 h-48 w-full rounded-xl border border-zinc-200 object-cover"
            />
          )}
          <label className="inline-block cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50">
            {uploading ? 'Yükleniyor...' : 'Görsel Seç'}
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
          <p className="mt-1 text-xs text-zinc-500">JPG, PNG veya WebP (maks. 4 MB)</p>
        </div>

        {message && (
          <p
            className={`rounded-lg px-4 py-2 text-sm ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-600'
            }`}
          >
            {message.text}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
        >
          {saving ? 'Yayınlanıyor...' : 'Projeyi Yayınla'}
        </button>
      </form>
    </main>
  );
}