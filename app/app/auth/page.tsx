'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function AuthPage() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      console.error('Giriş hatası:', error.message);
      setErrorMsg('Giriş yapılırken bir sorun oluştu. Lütfen tekrar dene.');
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-6 py-16 text-white selection:bg-violet-500/30">
      {/* Arka Plan Grid Deseni */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />

      {/* Mor / Cyan Glow Efekti */}
      <div className="pointer-events-none fixed left-1/2 top-1/2 h-[420px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-violet-600/20 via-fuchsia-500/10 to-cyan-500/15 blur-[130px]" />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-3xl border border-white/[0.08] bg-[#101014]/85 p-8 text-center shadow-2xl backdrop-blur-xl sm:p-10">
          {/* Üst Rozet */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[0.08] px-3.5 py-1.5 text-xs font-medium text-violet-300">
            <span className="text-sm leading-none">✦</span>
            <span>AI Creator Community</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            CreatorHub&apos;a{' '}
            <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
              Giriş Yap
            </span>
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            Projelerini paylaşmak, beğenmek ve AI üreticileriyle bağlantı kurmak
            için Google hesabınla devam et.
          </p>

          {errorMsg && (
            <div className="mt-5 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-black transition hover:scale-[1.02] hover:bg-zinc-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {/* Google SVG İkonu */}
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>{loading ? 'Yönlendiriliyor...' : 'Google ile Giriş Yap'}</span>
          </button>

          <p className="mt-6 text-xs text-zinc-500">
            Ücretsiz katıl, ilk AI projeni dakikalar içinde yayınla.
          </p>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-xs font-medium text-zinc-500 transition hover:text-white"
          >
            ← Ana Sayfaya Dön
          </Link>
        </div>
      </div>
    </main>
  );
}