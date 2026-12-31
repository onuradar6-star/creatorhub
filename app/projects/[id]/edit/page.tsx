'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const CATEGORIES = [
  'Web / SaaS',
  'Görsel / Tasarım AI',
  'Video & Ses AI',
  'Otomasyon / Agent',
  'Mobil Uygulama',
  'Açık Kaynak / Kod',
];

function arrayToInput(value?: string[] | string | null): string {
  if (!value) return '';
  if (Array.isArray(value)) return value.join(', ');
  return value;
}

function EditProjectContent() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [imageUrl, setImageUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [aiTools, setAiTools] = useState('');
  const [tags, setTags] = useState('');

  useEffect(() => {
    if (!projectId) return;

    async function loadProject() {
      setLoading(true);
      setErrorMsg(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/auth');
        return;
      }

      const { data: project, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single();

      if (error || !project) {
        setErrorMsg('Proje bulunamadı.');
        setLoading(false);
        return;
      }

      if (project.user_id !== user.id) {
        setUnauthorized(true);
        setLoading(false);
        return;
      }

      setTitle(project.title || '');
      setDescription(project.description || '');
      setCategory(project.category || CATEGORIES[0]);
      setImageUrl(project.image_url || project.cover_url || '');
      setDemoUrl(project.demo_url || project.project_url || '');
      setGithubUrl(project.github_url || '');
      setAiTools(arrayToInput(project.ai_tools));
      setTags(arrayToInput(project.tags));

      setLoading(false);
    }

    loadProject();
  }, [projectId, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Proje başlığı boş bırakılamaz.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setErrorMsg('Oturum süren dolmuş. Lütfen tekrar giriş yap.');
      setSaving(false);
      return;
    }

    const aiToolsArray = aiTools
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const tagsArray = tags
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const { error } = await supabase
      .from('projects')
      .update({
        title: title.trim(),
        description: description.trim() || null,
        category,
        image_url: imageUrl.trim() || null,
        demo_url: demoUrl.trim() || null,
        github_url: githubUrl.trim() || null,
        ai_tools: aiToolsArray.length > 0 ? aiToolsArray : null,
        tags: tagsArray.length > 0 ? tagsArray : null,
      })
      .eq('id', projectId)
      .eq('user_id', user.id);

    if (error) {
      setErrorMsg('Güncelleme sırasında hata oluştu: ' + error.message);
      setSaving(false);
      return;
    }

    router.push(`/projects/${projectId}`);
    router.refresh();
  }

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-16 text-center text-zinc-500">
        Proje bilgileri yükleniyor...
      </main>
    );
  }

  if (unauthorized) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Yetkisiz Erişim</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Bu projeyi yalnızca proje sahibi düzenleyebilir.
        </p>
        <Link
          href={`/projects/${projectId}`}
          className="mt-6 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          Projeye Dön
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href={`/projects/${projectId}`}
          className="text-sm font-medium text-zinc-600 transition hover:text-zinc-900"
        >
          ← Proje Detayına Dön
        </Link>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-zinc-900">Projeyi Düzenle</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Proje bilgilerini güncelleyip kaydedebilirsin.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700">
              Proje Başlığı *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700">
              Kategori
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700">
              Açıklama
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700">
              Kapak Görseli URL
            </label>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-700">
                Canlı Demo URL
              </label>
              <input
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-zinc-700">
                GitHub URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700">
              Kullanılan AI Araçları (virgülle ayır)
            </label>
            <input
              type="text"
              value={aiTools}
              onChange={(e) => setAiTools(e.target.value)}
              placeholder="Örn: ChatGPT, Midjourney, Cursor"
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-700">
              Etiketler (virgülle ayır)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Örn: yapay-zeka, nextjs, portfoy"
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              href={`/projects/${projectId}`}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              İptal
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

export default function EditProjectPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-2xl px-4 py-16 text-center text-zinc-500">
          Proje bilgileri yükleniyor...
        </main>
      }
    >
      <EditProjectContent />
    </Suspense>
  );
}