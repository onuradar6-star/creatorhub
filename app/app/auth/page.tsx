'use client';

import { supabase } from '@/lib/supabase'; // supabase.ts dosyanın yoluna göre gerekirse düzenle

export default function AuthPage() {
  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) console.error('Giriş hatası:', error.message);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-black text-white">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">CreatorHub&apos;a Giriş Yap</h1>
        <p className="mb-6 text-sm text-zinc-400">
          Devam etmek için Google hesabını kullan.
        </p>
        <button
          onClick={handleGoogleLogin}
          className="w-full rounded-lg bg-white px-6 py-3 font-medium text-black hover:bg-zinc-200 transition"
        >
          Google ile Giriş Yap
        </button>
      </div>
    </div>
  );
}