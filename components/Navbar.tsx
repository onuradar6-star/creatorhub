'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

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

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        {/* Logo */}
        <Link
          href="/feed"
          className="text-lg font-extrabold tracking-tight text-white transition hover:opacity-90"
        >
          Creator<span className="text-blue-500">Hub</span>
        </Link>

        {/* Orta / Sağ Linkler */}
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/feed"
            className={`rounded-xl px-3 py-1.5 text-sm font-medium transition ${
              pathname === '/feed'
                ? 'bg-white/15 text-white'
                : 'text-zinc-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            Akış
          </Link>

          <Link
            href="/explore"
            className={`rounded-xl px-3 py-1.5 text-sm font-medium transition ${
              pathname === '/explore'
                ? 'bg-white/15 text-white'
                : 'text-zinc-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            Keşfet
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/projects/new"
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-500"
              >
                + Proje Ekle
              </Link>

              <Link
                href="/settings/profile"
                className={`hidden rounded-xl px-3 py-1.5 text-sm font-medium transition sm:inline-flex ${
                  pathname?.startsWith('/settings')
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                Ayarlar
              </Link>

              {username && (
                <Link
                  href={`/${username}`}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1 text-sm font-medium text-zinc-200 transition hover:bg-white/10 hover:text-white"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={username}
                      className="h-6 w-6 rounded-full object-cover ring-1 ring-white/15"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                      {username.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline">Profilim</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-red-500/15 hover:text-red-400"
              >
                Çıkış
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-xl bg-white px-4 py-1.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
            >
              Giriş Yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}