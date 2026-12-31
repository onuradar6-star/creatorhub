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
    <header className="sticky top-0 z-50 border-b border-zinc-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        {/* Logo */}
        <Link
          href="/explore"
          className="text-lg font-extrabold tracking-tight text-zinc-900"
        >
          Creator<span className="text-blue-600">Hub</span>
        </Link>

        {/* Orta / Sağ Linkler */}
        <nav className="flex items-center gap-3">
          <Link
            href="/explore"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              pathname === '/explore'
                ? 'bg-zinc-100 text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
            }`}
          >
            Keşfet
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/projects/new"
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-800"
              >
                + Proje Ekle
              </Link>

              {username && (
                <Link
                  href={`/${username}`}
                  className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={username}
                      className="h-6 w-6 rounded-full object-cover"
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
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-500 transition hover:bg-red-50 hover:text-red-600"
              >
                Çıkış
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-lg bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-800"
            >
              Giriş Yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}