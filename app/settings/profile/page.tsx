'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

function GithubIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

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

  // Tema state'i (localStorage + html classList)
  const [isLight, setIsLight] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light') {
      document.documentElement.classList.add('light');
      setIsLight(true);
    } else {
      document.documentElement.classList.remove('light');
      setIsLight(false);
    }
  }, []);

  function toggleTheme() {
    const html = document.documentElement;
    if (html.classList.contains('light')) {
      html.classList.remove('light');
      localStorage.setItem('theme', 'dark');
      setIsLight(false);
    } else {
      html.classList.add('light');
      localStorage.setItem('theme', 'light');
      setIsLight(true);
    }
  }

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
        .select(
          'username, display_name, bio, avatar_url, instagram_url, x_url, github_url, website_url'
        )
        .eq('id', user.id)
        .single();

      if (error) {
        setMessage({
          type: 'error',
          text: `Profil yüklenemedi: ${error.message}`,
        });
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
      setMessage({
        type: 'error',
        text: 'Lütfen geçerli bir görsel dosyası seç.',
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage({
        type: 'error',
        text: 'Dosya boyutu en fazla 2 MB olabilir.',
      });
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

      setMessage({
        type: 'success',
        text: 'Profil fotoğrafın yüklendi ve kaydedildi!',
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu.';
      setMessage({ type: 'error', text: `Fotoğraf yüklenemedi: ${msg}` });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleRemoveAvatar() {
    if (!userId) return;
    setAvatarUrl('');
    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', userId);

    if (error) {
      setMessage({
        type: 'error',
        text: `Fotoğraf kaldırılamadı: ${error.message}`,
      });
      return;
    }
    setMessage({ type: 'success', text: 'Profil fotoğrafı kaldırıldı.' });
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
    setMessage({
      type: 'success',
      text: 'Profilin ve sosyal medya linklerin güncellendi!',
    });
  }

  async function handleLogout() {
    setLoggingOut(true);
    await supabase.auth.signOut();
    router.push('/explore');
    router.refresh();
  }

  if (loading) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white">
        <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="relative z-10 mx-auto max-w-2xl px-6 py-12">
          <div className="h-[520px] animate-pulse rounded-3xl border border-white/[0.07] bg-white/[0.03]" />
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30">
      {/* Arka Plan Grid & Glow */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[420px] w-[750px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/15 via-fuchsia-500/10 to-cyan-500/15 blur-[130px]" />

      <div className="relative z-10 mx-auto max-w-2xl px-4 pt-8 pb-24 sm:px-6 md:py-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            {username && (
              <Link
                href={`/${username}`}
                className="text-xs font-medium text-zinc-400 transition hover:text-white"
              >
                ← Profile Dön
              </Link>
            )}
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Profili Düzenle
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Profil bilgilerini, fotoğrafını ve sosyal medya bağlantılarını güncelle.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-3xl border border-white/[0.08] bg-[#101014]/90 p-5 shadow-2xl backdrop-blur-sm sm:p-8"
        >
          {/* Profil Fotoğrafı Önizleme + Yükleme */}
          <div className="flex flex-wrap items-center gap-5 border-b border-white/[0.08] pb-6">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Profil fotoğrafı"
                className="h-20 w-20 rounded-2xl border border-white/15 object-cover shadow-lg"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-2xl font-bold text-white shadow-lg">
                {(displayName || username || '?').charAt(0).toUpperCase()}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-block cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-zinc-200">
                  {uploading ? 'Yükleniyor...' : 'Fotoğraf Seç'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:border-red-500/30 hover:text-red-400"
                  >
                    Kaldır
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                JPG, PNG veya WebP (maks. 2 MB)
              </p>
            </div>
          </div>

          {/* Temel Bilgiler */}
          <div className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-violet-300">
              Temel Bilgiler
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Kullanıcı Adı
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="ornek_kullanici"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
                />
                <p className="text-[11px] text-zinc-500">
                  Profil linkin: /{username || '...'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Görünen Ad
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Adın Soyadın"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Biyografi
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={4}
                placeholder="Kendinden ve geliştirdiğin AI projelerinden kısaca bahset..."
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
              />
            </div>
          </div>

          {/* Sosyal Medya Bağlantıları (İkonlu) */}
          <div className="space-y-4 border-t border-white/[0.08] pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-violet-300">
              Sosyal Medya Bağlantıları
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <InstagramIcon />
                  <span>Instagram</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                    <InstagramIcon />
                  </span>
                  <input
                    type="url"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://instagram.com/kullaniciadi"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <XIcon />
                  <span>X (Twitter)</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                    <XIcon />
                  </span>
                  <input
                    type="url"
                    value={xUrl}
                    onChange={(e) => setXUrl(e.target.value)}
                    placeholder="https://x.com/kullaniciadi"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <GithubIcon />
                  <span>GitHub</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                    <GithubIcon />
                  </span>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/kullaniciadi"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <GlobeIcon />
                  <span>Kişisel Web Sitesi</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                    <GlobeIcon />
                  </span>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://seninsiten.com"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-violet-400/50 focus:bg-white/[0.06]"
                  />
                </div>
              </div>
            </div>
          </div>

          {message && (
            <p
              className={`rounded-xl border px-4 py-2.5 text-sm ${
                message.type === 'success'
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/25 bg-red-500/10 text-red-400'
              }`}
            >
              {message.text}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || uploading}
            className="w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-50"
          >
            {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </button>
        </form>

        {/* Görünüm / Tema Ayarı */}
        <section className="mt-6 flex flex-col gap-4 rounded-3xl border border-white/[0.08] bg-[#101014]/90 p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Görünüm
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {isLight
                ? 'Şu an açık tema kullanılıyor.'
                : 'Şu an koyu tema kullanılıyor.'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 active:scale-95"
          >
            {isLight ? (
              <>
                <MoonIcon />
                <span>Koyu Tema</span>
              </>
            ) : (
              <>
                <SunIcon />
                <span>Açık Tema</span>
              </>
            )}
          </button>
        </section>

        {/* Hesap İşlemleri / Çıkış Yap */}
        <section className="mt-6 flex flex-col gap-4 rounded-3xl border border-red-500/20 bg-red-500/[0.04] p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-sm font-semibold text-red-300">
              Oturumu Kapat
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Hesabından güvenli bir şekilde çıkış yap ve Keşfet sayfasına dön.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="shrink-0 rounded-xl border border-red-500/30 bg-red-500/15 px-5 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/25 active:scale-95 disabled:opacity-50"
          >
            {loggingOut ? 'Çıkış yapılıyor...' : 'Çıkış Yap'}
          </button>
        </section>
      </div>
    </main>
  );
}