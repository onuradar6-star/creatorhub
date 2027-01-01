'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface NotificationItem {
  id: string;
  user_id: string;
  actor_id: string;
  type: 'like' | 'comment' | 'follow';
  project_id: string | null;
  is_read: boolean;
  created_at: string;
  actor?: {
    id: string;
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
  };
  project?: {
    id: string;
    title: string;
  };
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Tema state'i
  const [isLight, setIsLight] = useState(false);

  // Bildirim state'leri
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light') {
      document.documentElement.classList.add('light');
      setIsLight(true);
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

  const fetchNotifications = useCallback(async (uid: string) => {
    setLoadingNotifs(true);
    try {
      const { data: notifsData, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(15);

      if (error || !notifsData) {
        return;
      }

      const actorIds = Array.from(new Set(notifsData.map((n) => n.actor_id)));
      const projectIds = Array.from(
        new Set(notifsData.map((n) => n.project_id).filter(Boolean) as string[])
      );

      // Gönderen profillerini çek
      const actorMap = new Map<
        string,
        { id: string; username: string | null; display_name: string | null; avatar_url: string | null }
      >();
      if (actorIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', actorIds);

        (profilesData || []).forEach((p) => actorMap.set(p.id, p));
      }

      // İlgili proje başlıklarını çek
      const projectMap = new Map<string, { id: string; title: string }>();
      if (projectIds.length > 0) {
        const { data: projectsData } = await supabase
          .from('projects')
          .select('id, title')
          .in('id', projectIds);

        (projectsData || []).forEach((proj) => projectMap.set(proj.id, proj));
      }

      const merged: NotificationItem[] = notifsData.map((n) => ({
        ...n,
        actor: actorMap.get(n.actor_id),
        project: n.project_id ? projectMap.get(n.project_id) : undefined,
      }));

      setNotifications(merged);
      setUnreadCount(merged.filter((n) => !n.is_read).length);
    } finally {
      setLoadingNotifs(false);
    }
  }, []);

  useEffect(() => {
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setIsLoggedIn(false);
        setUserId(null);
        setUsername(null);
        setAvatarUrl(null);
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      setIsLoggedIn(true);
      setUserId(user.id);

      const { data: profile } = await supabase
        .from('profiles')
        .select('username, avatar_url')
        .eq('id', user.id)
        .single();

      if (profile) {
        setUsername(profile.username);
        setAvatarUrl(profile.avatar_url);
      }

      await fetchNotifications(user.id);
    }

    loadUser();

    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [pathname, fetchNotifications]);

  // Supabase Realtime: Yeni bildirimleri anlık dinle
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`realtime-notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          fetchNotifications(userId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifications]);

  // Panel dışına tıklanınca kapat
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    }
    if (isNotifOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isNotifOpen]);

  async function handleToggleNotifDropdown() {
    const nextState = !isNotifOpen;
    setIsNotifOpen(nextState);
    if (nextState && userId) {
      await fetchNotifications(userId);
    }
  }

  async function handleMarkAllRead() {
    if (!userId || unreadCount === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
  }

  async function handleNotificationClick(notif: NotificationItem) {
    if (!notif.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notif.id);
    }

    setIsNotifOpen(false);

    if (notif.type === 'follow' && notif.actor?.username) {
      router.push(`/${notif.actor.username}`);
    } else if (notif.project_id) {
      router.push(`/projects/${notif.project_id}`);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setIsLoggedIn(false);
    setUserId(null);
    setUsername(null);
    setAvatarUrl(null);
    setNotifications([]);
    setUnreadCount(0);
    setIsNotifOpen(false);
    router.push('/explore');
    router.refresh();
  }

  function timeAgo(dateString: string) {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Az önce';
    if (diffMin < 60) return `${diffMin} dk`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} sa`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay} gün`;
    return new Date(dateString).toLocaleDateString('tr-TR');
  }

  function renderNotifText(notif: NotificationItem) {
    const actorName =
      notif.actor?.display_name || notif.actor?.username || 'Bir üretici';
    if (notif.type === 'like') {
      return (
        <>
          <span className="font-semibold text-white">{actorName}</span>{' '}
          <span className="text-zinc-300">projeni beğendi</span>
          {notif.project?.title && (
            <span className="font-medium text-emerald-300">
              : {notif.project.title}
            </span>
          )}
        </>
      );
    }
    if (notif.type === 'comment') {
      return (
        <>
          <span className="font-semibold text-white">{actorName}</span>{' '}
          <span className="text-zinc-300">projene yorum yaptı</span>
          {notif.project?.title && (
            <span className="font-medium text-emerald-300">
              : {notif.project.title}
            </span>
          )}
        </>
      );
    }
    return (
      <>
        <span className="font-semibold text-white">{actorName}</span>{' '}
        <span className="text-zinc-300">seni takip etmeye başladı.</span>
      </>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/10 bg-black/70 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:h-16">
          {/* Logo */}
          <Link
            href="/feed"
            className="shrink-0 text-lg font-extrabold tracking-tight text-white transition hover:opacity-90"
          >
            Creator<span className="text-blue-500">Hub</span>
          </Link>

          {/* Orta / Sağ Linkler */}
          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/feed"
              className={`hidden rounded-xl px-3 py-1.5 text-sm font-medium transition sm:inline-flex ${
                pathname === '/feed'
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              Akış
            </Link>

            <Link
              href="/explore"
              className={`hidden rounded-xl px-3 py-1.5 text-sm font-medium transition sm:inline-flex ${
                pathname === '/explore'
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              Keşfet
            </Link>

            {/* Tema Değiştirme Butonu */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Tema Değiştir"
              title={isLight ? 'Karanlık Moda Geç' : 'Aydınlık Moda Geç'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-sm text-zinc-300 transition hover:bg-white/10 hover:text-white active:scale-95"
            >
              {isLight ? '🌙' : '☀️'}
            </button>

            {isLoggedIn ? (
              <>
                <Link
                  href="/projects/new"
                  className="hidden whitespace-nowrap rounded-xl bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-500 sm:inline-flex"
                >
                  + Proje Ekle
                </Link>

                {/* Bildirim Zili */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={handleToggleNotifDropdown}
                    aria-label="Bildirimler"
                    className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 ${
                      isNotifOpen
                        ? 'border-white/25 bg-white/15 text-white'
                        : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4.5 w-4.5"
                    >
                      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>

                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Açılır Bildirim Paneli */}
                  {isNotifOpen && (
                    <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-white/15 bg-[#0f0f17]/95 shadow-2xl backdrop-blur-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2.5 sm:w-96">
                      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                        <h3 className="text-sm font-semibold text-white">
                          Bildirimler
                        </h3>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-xs font-medium text-emerald-400 transition hover:text-emerald-300"
                          >
                            Tümünü okundu işaretle
                          </button>
                        )}
                      </div>

                      <div className="max-h-96 overflow-y-auto">
                        {loadingNotifs && notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-zinc-500">
                            Bildirimler yükleniyor...
                          </div>
                        ) : notifications.length === 0 ? (
                          <div className="p-8 text-center">
                            <p className="text-sm font-medium text-zinc-300">
                              Henüz bildirim yok
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                              Biri projeni beğendiğinde, yorum yaptığında veya seni
                              takip ettiğinde burada görünecek.
                            </p>
                          </div>
                        ) : (
                          <ul className="divide-y divide-white/5">
                            {notifications.map((notif) => (
                              <li key={notif.id}>
                                <button
                                  type="button"
                                  onClick={() => handleNotificationClick(notif)}
                                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-white/5 ${
                                    !notif.is_read ? 'bg-emerald-500/[0.06]' : ''
                                  }`}
                                >
                                  {notif.actor?.avatar_url ? (
                                    <img
                                      src={notif.actor.avatar_url}
                                      alt={notif.actor.username || 'user'}
                                      className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-white/15 object-cover"
                                    />
                                  ) : (
                                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-bold text-indigo-300">
                                      {(
                                        notif.actor?.display_name ||
                                        notif.actor?.username ||
                                        'C'
                                      )
                                        .charAt(0)
                                        .toUpperCase()}
                                    </div>
                                  )}

                                  <div className="min-w-0 flex-1">
                                    <p className="line-clamp-2 text-xs leading-relaxed">
                                      {renderNotifText(notif)}
                                    </p>
                                    <p className="mt-1 text-[11px] text-zinc-500">
                                      {timeAgo(notif.created_at)}
                                    </p>
                                  </div>

                                  {!notif.is_read && (
                                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                                  )}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </div>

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
                    className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1 text-sm font-medium text-zinc-200 transition hover:bg-white/10 hover:text-white sm:flex"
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
                    <span>Profilim</span>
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

      {/* Mobil Alt Menü (Yalnızca telefon ekranında görünür) */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-black/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden">
        <div className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
          <Link
            href="/feed"
            className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
              pathname === '/feed' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
            </svg>
            <span>Akış</span>
          </Link>

          <Link
            href="/explore"
            className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
              pathname === '/explore' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <span>Keşfet</span>
          </Link>

          {isLoggedIn && (
            <>
              <Link
                href="/projects/new"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg transition active:scale-95 hover:bg-blue-500"
                aria-label="Proje Ekle"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </Link>

              <Link
                href="/settings/profile"
                className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
                  pathname?.startsWith('/settings')
                    ? 'text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span>Ayarlar</span>
              </Link>

              {username && (
                <Link
                  href={`/${username}`}
                  className={`flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
                    pathname === `/${username}`
                      ? 'text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={username}
                      className="h-5 w-5 rounded-full object-cover ring-1 ring-white/20"
                    />
                  ) : (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                      {username.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span>Profil</span>
                </Link>
              )}
            </>
          )}
        </div>
      </nav>
    </>
  );
}