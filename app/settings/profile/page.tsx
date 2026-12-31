'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function EditProfilePage() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  // Sosyal medya linkleri
  const [instagramUrl, setInstagramUrl] = useState('');
  const [xUrl, setXUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadCurrentProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/');
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from('profiles')
        .select('username, display_name, bio, avatar_url, instagram_url, x_url, github_url, website_url')
        .eq('id', user.id)
        .single();

      if (error) {
        setMessage({ type: 'error', text: `Profil yüklenemedi: ${error.message}` });
      } else if (data) {
        setUsername(data.username || '');
        setDisplayName(data.display_name || '');
        setBio(data.bio || '');
        setAvatarUrl(data.avatar_url || '');
        setInstagramUrl(data.instagram_url || '');
        setXUrl(data.x_url || '');
        setGithubUrl(data.github_url || '');
        setWebsiteUrl(data.website_url || '');
      }

      setLoading(false);
    }

    loadCurrentProfile();
  }, [router]);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Lütfen geçerli bir görsel dosyası seç.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Dosya boyutu en fazla 2 MB olabilir.' });
      return;
    }

    setUploading(true);
    setMessage(null);

    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${userId}/avatar-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('avatars').getPublicUrl(filePath);

      setAvatarUrl(publicUrl);

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId);

      if (updateError) throw updateError;

      setMessage({ type: 'success', text: 'Profil fotoğrafın yüklendi ve kaydedildi!' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu.';
      setMessage({ type: 'error', text: `Fotoğraf yüklenemedi: ${msg}` });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setSaving(true);
    setMessage(null);

    const cleanedUsername = username.trim().toLowerCase();

    const { error } = await supabase
      .from('profiles')
      .update({
        username: cleanedUsername,
        display_name: displayName.trim(),
        bio: bio.trim(),
        avatar_url: avatarUrl.trim() || null,
        instagram_url: instagramUrl.trim() || null,
        x_url: xUrl.trim() || null,
        github_url: githubUrl.trim() || null,
        website_url: websiteUrl.trim() || null,
      })
      .eq('id', userId);

    setSaving(false);

    if (error) {
      setMessage({ type: 'error', text: `Kaydedilemedi: ${error.message}` });
      return;
    }

    setUsername(cleanedUsername);
    setMessage({ type: 'success', text: 'Profilin ve sosyal medya linklerin güncellendi!' });
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 text-center text-zinc-500">
        Profil bilgileri yükleniyor...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900">Profili Düzenle</h1>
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
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        {/* Profil Fotoğrafı Önizleme + Yükleme */}
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Profil fotoğrafı"
              className="h-20 w-20 rounded-full object-cover ring-2 ring-zinc-100"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-zinc-200 text-2xl font-bold text-zinc-600">
              {(displayName || username || '?').charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <label className="inline-block cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50">
              {uploading ? 'Yükleniyor...' : 'Fotoğraf Seç'}
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
            <p className="mt-1 text-xs text-zinc-500">JPG, PNG veya WebP (maks. 2 MB)</p>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Kullanıcı Adı
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="ornek_kullanici"
          />
          <p className="mt-1 text-xs text-zinc-500">
            Profil linkin: localhost:3000/{username || '...'}
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Görünen Ad
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="Adın Soyadın"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">
            Biyografi
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 outline-none focus:border-zinc-500"
            placeholder="Kendinden kısaca bahset..."
          />
        </div>

        {/* Sosyal Medya Bağlantıları */}
        <div className="space-y-4 border-t border-zinc-100 pt-4">
          <h2 className="text-sm font-semibold text-zinc-900">Sosyal Medya Bağlantıları</h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Instagram</label>
            <input
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
              placeholder="https://instagram.com/kullaniciadi"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">X (Twitter)</label>
            <input
              type="url"
              value={xUrl}
              onChange={(e) => setXUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
              placeholder="https://x.com/kullaniciadi"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">GitHub</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
              placeholder="https://github.com/kullaniciadi"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Kişisel Web Sitesi</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
              placeholder="https://seninsiten.com"
            />
          </div>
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
          {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
        </button>
      </form>
    </main>
  );
}