'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { supabase } from '@/lib/supabase';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const [username, setUsername] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setIsLoggedIn(false);
        setUsername(null);
        setAvatarUrl(null);
        return;
      }

      setIsLoggedIn(true);
      const { data: profile } = await supabase
        .from('profiles')
        .select('username, avatar_url')
        .eq('id', user.id)
        .single();

      if (profile) {
        setUsername(profile.username);
        setAvatarUrl(profile.avatar_url);
      }
    }

    loadUser();

    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [pathname]);

  async function handleLogout() {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setUsername(null);
    setAvatarUrl(null);
    router.push('/explore');
    router.refresh();
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md transition-colors dark:border-white/[0.08] dark:bg-[#050507]/80">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        {/* Logo */}
        <Link
          href="/explore"
          className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white"
        >
          Creator<span className="text-violet-600 dark:text-violet-400">Hub</span>
        </Link>

        {/* Orta / Sağ Linkler */}
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/explore"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              pathname === '/explore'
                ? 'bg-zinc-100 text-zinc-900 dark:bg-white/10 dark:text-white'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white'
            }`}
          >
            Keşfet
          </Link>

          {/* Tema Değiştirme Butonu (☀️ / 🌙) */}
          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label="Temayı değiştir"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-base transition hover:bg-zinc-100 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.1]"
          >
            {mounted ? (isDark ? '☀️' : '🌙') : '·'}
          </button>

          {isLoggedIn ? (
            <>
              <Link
                href="/projects/new"
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                + Proje Ekle
              </Link>

              {username && (
                <Link
                  href={`/${username}`}
                  className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.08]"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={username}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-600 text-[11px] font-bold text-white">
                      {username.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline">Profilim</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-500 transition hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-500/10 dark:hover:text-red-400"
              >
                Çıkış
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-lg bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              Giriş Yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}