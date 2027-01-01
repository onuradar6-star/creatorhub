'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

type Project = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string | null;
  image_url: string | null;
  created_at: string;
  likes: number;
  username: string;
  avatar_url: string | null;
};

// /explore sayfasıyla birebir uyumlu kategoriler
const CATEGORIES = [
  { name: 'Web / SaaS', icon: '◈', value: 'Web / SaaS' },
  { name: 'Görsel / Tasarım AI', icon: '✦', value: 'Görsel / Tasarım AI' },
  { name: 'Video & Ses AI', icon: '♫', value: 'Video & Ses AI' },
  { name: 'Otomasyon / Agent', icon: '⌘', value: 'Otomasyon / Agent' },
  { name: 'Mobil Uygulama', icon: '◎', value: 'Mobil Uygulama' },
  { name: 'Açık Kaynak / Kod', icon: '</>', value: 'Açık Kaynak / Kod' },
];

function formatDate(date: string) {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(date));
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101014]/90 backdrop-blur-sm transition duration-300 hover:-translate-y-1.5 hover:border-violet-400/40 hover:bg-[#14141b]"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-[#191923]">
        {project.image_url ? (
          <img
            src={project.image_url}
            alt={project.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-violet-950/60 to-cyan-950/40">
            <span className="text-4xl text-white/30 transition duration-300 group-hover:scale-110 group-hover:text-violet-300/60">
              ✦
            </span>
          </div>
        )}
        {project.category && (
          <span className="absolute left-3 top-3 rounded-lg border border-white/10 bg-black/60 px-3 py-1 text-xs text-white/80 backdrop-blur">
            {project.category}
          </span>
        )}
      </div>

      <div className="p-5">
        <h3 className="truncate text-base font-semibold text-white transition group-hover:text-violet-300">
          {project.title}
        </h3>

        <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-relaxed text-zinc-400">
          {project.description || 'Bu proje hakkında henüz açıklama eklenmemiş.'}
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
          <div className="flex min-w-0 items-center gap-2">
            {project.avatar_url ? (
              <img
                src={project.avatar_url}
                alt={project.username || 'Üretici'}
                className="h-7 w-7 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500/20 text-xs font-medium text-violet-300">
                {(project.username || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <span className="truncate text-xs text-zinc-400">
              {project.username || 'Üretici'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3 text-xs text-zinc-500">
            <span className="transition group-hover:text-rose-400">
              ♥ {project.likes}
            </span>
            <span>{formatDate(project.created_at)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function SectionHeading({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-white md:text-2xl">
          {title}
        </h2>
        <p className="mt-1 text-sm text-zinc-500">{description}</p>
      </div>
      {href && (
        <Link
          href={href}
          className="shrink-0 text-sm text-violet-300 transition hover:text-white"
        >
          Tümünü gör →
        </Link>
      )}
    </div>
  );
}

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 50, y: 20 });

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (active) setUser(data.user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      setLoading(true);
      setError(false);

      try {
        const { data: projectData, error: projectError } = await supabase
          .from('projects')
          .select(
            'id, user_id, title, description, category, image_url, created_at'
          )
          .order('created_at', { ascending: false })
          .limit(30);

        if (projectError) throw projectError;

        const rawProjects = (projectData ?? []) as Omit<
          Project,
          'likes' | 'username' | 'avatar_url'
        >[];

        if (rawProjects.length === 0) {
          if (active) setProjects([]);
          return;
        }

        const userIds = [...new Set(rawProjects.map((p) => p.user_id))];
        const projectIds = rawProjects.map((p) => p.id);

        const [profileResult, likesResult] = await Promise.all([
          supabase
            .from('profiles')
            .select('id, username, avatar_url')
            .in('id', userIds),

          supabase
            .from('project_likes')
            .select('project_id')
            .in('project_id', projectIds),
        ]);

        if (profileResult.error) throw profileResult.error;
        if (likesResult.error) throw likesResult.error;

        const profiles = profileResult.data ?? [];
        const likes = likesResult.data ?? [];

        const likeCounts = new Map<string, number>();
        likes.forEach((like) => {
          likeCounts.set(
            like.project_id,
            (likeCounts.get(like.project_id) ?? 0) + 1
          );
        });

        const profileMap = new Map(
          profiles.map((profile) => [profile.id, profile])
        );

        const result: Project[] = rawProjects.map((project) => {
          const profile = profileMap.get(project.user_id);

          return {
            ...project,
            likes: likeCounts.get(project.id) ?? 0,
            username: profile?.username || 'Üretici',
            avatar_url: profile?.avatar_url ?? null,
          };
        });

        if (active) setProjects(result);
      } catch (err) {
        console.error('Ana sayfa projeleri yüklenemedi:', err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProjects();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x, y });
  };

  const newestProjects = projects.slice(0, 6);
  const popularProjects = [...projects]
    .sort((a, b) => b.likes - a.likes)
    .slice(0, 6);

  return (
    <main
      onMouseMove={handleMouseMove}
      className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30"
    >
      {/* Özel Hafif Animasyon Stilleri */}
      <style jsx>{`
        @keyframes marquee {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        @keyframes floatSlow {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-5px);
          }
        }
        .animate-marquee {
          display: flex;
          width: max-content;
          animation: marquee 30s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
        .animate-float-slow {
          animation: floatSlow 4.5s ease-in-out infinite;
        }
      `}</style>

      {/* Arka Plan Grid Deseni */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />

      {/* Fareyi Takip Eden Yumuşak Spotlight Işığı */}
      <div
        className="pointer-events-none fixed inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(650px circle at ${mousePos.x}% ${mousePos.y}%, rgba(139, 92, 246, 0.11), transparent 45%)`,
        }}
      />

      {/* HERO */}
      <section className="relative z-10 overflow-hidden border-b border-white/[0.06]">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[750px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/20 via-fuchsia-500/10 to-cyan-500/15 blur-[140px]" />

        <div className="relative mx-auto max-w-6xl px-6 pb-16 pt-24 text-center md:pb-20 md:pt-32">
          <div className="animate-float-slow mb-6 inline-flex items-center gap-2.5 rounded-full border border-violet-400/20 bg-violet-400/[0.07] px-4 py-2 text-xs font-medium text-violet-300 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span>AI Creator Community</span>
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
            Fikirlerini paylaş.
            <span className="block bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
              AI dünyasını keşfet.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-zinc-400 md:text-lg">
            Yapay zekâ ile üretilen projeleri keşfet, kendi çalışmalarını
            sergile ve dünyanın dört bir yanındaki üreticilerle bağlantı kur.
          </p>

          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href={user ? '/feed' : '/explore'}
              className="group inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-black transition hover:scale-[1.03] hover:bg-zinc-200 active:scale-[0.98]"
            >
              <span>{user ? 'Canlı Akışa Git' : 'Projeleri keşfet'}</span>
              <span className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>

            <Link
              href={user ? '/projects/new' : '/auth'}
              className="rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:scale-[1.03] hover:border-violet-400/40 hover:bg-white/[0.08] active:scale-[0.98]"
            >
              {user ? '+ Proje paylaş' : 'Ücretsiz katıl'}
            </Link>
          </div>
        </div>
      </section>

      {/* KAYAN KATEGORİ ŞERİDİ (MARQUEE) */}
      <div className="relative z-10 overflow-hidden border-b border-white/[0.06] bg-white/[0.015] py-3.5 backdrop-blur-sm">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-[#050507] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[#050507] to-transparent" />

        <div className="animate-marquee">
          {[...CATEGORIES, ...CATEGORIES, ...CATEGORIES].map((cat, idx) => (
            <Link
              key={`${cat.value}-${idx}`}
              href={`/explore?category=${encodeURIComponent(cat.value)}`}
              className="mx-2 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:text-white"
            >
              <span className="text-violet-300">{cat.icon}</span>
              <span>{cat.name}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* PROJECT DISCOVERY */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16 md:py-20">
        {error ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.05] p-8 text-center backdrop-blur-sm">
            <p className="font-medium text-white">
              Projeler şu anda yüklenemedi.
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              Bağlantını kontrol edip tekrar deneyebilirsin.
            </p>
            <button
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-5 rounded-lg bg-white px-5 py-2 text-sm font-semibold text-black transition hover:bg-zinc-200 active:scale-95"
            >
              Tekrar dene
            </button>
          </div>
        ) : loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="animate-pulse overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]"
              >
                <div className="aspect-[16/9] bg-white/[0.05]" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-2/3 rounded bg-white/[0.07]" />
                  <div className="h-3 w-full rounded bg-white/[0.05]" />
                  <div className="h-3 w-1/2 rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-16 text-center backdrop-blur-sm">
            <div className="text-3xl text-violet-300">✦</div>
            <h2 className="mt-4 text-xl font-semibold">
              İlk projeyi sen paylaş!
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              CreatorHub henüz ilk projelerini bekliyor. Kendi AI çalışmanı
              paylaşarak topluluğu başlatabilirsin.
            </p>
            <Link
              href={user ? '/projects/new' : '/auth'}
              className="mt-6 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200 active:scale-95"
            >
              İlk projeyi paylaş →
            </Link>
          </div>
        ) : (
          <div className="space-y-16">
            <div>
              <SectionHeading
                title="Yeni projeler"
                description="Topluluğa en son eklenen çalışmalar."
                href="/explore"
              />
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {newestProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            </div>

            <div>
              <SectionHeading
                title="Popüler projeler"
                description="Topluluğun en çok beğendiği çalışmalar."
                href="/explore?sort=popular"
              />
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {popularProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* CATEGORIES */}
      <section className="relative z-10 border-y border-white/[0.06] bg-white/[0.015] backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <SectionHeading
            title="İlgi alanını keşfet"
            description="AI dünyasının farklı alanlarında üretilen projelere göz at."
          />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {CATEGORIES.map((category) => (
              <Link
                key={category.value}
                href={`/explore?category=${encodeURIComponent(category.value)}`}
                className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#101014]/90 p-4 transition hover:-translate-y-0.5 hover:border-violet-400/35 hover:bg-violet-500/[0.06] active:scale-[0.98]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-sm font-semibold text-violet-300 transition group-hover:scale-110">
                  {category.icon}
                </span>
                <span className="text-sm font-medium text-zinc-300 transition group-hover:text-white">
                  {category.name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* COMMUNITY */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
              CreatorHub
            </span>
            <h2 className="mt-4 text-3xl font-bold leading-tight md:text-4xl">
              Üretimini görünür hale getir.
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-zinc-400">
              Bir AI aracı, otomasyon, uygulama veya deneysel çalışma
              geliştiriyor olabilirsin. CreatorHub, çalışmalarını sergilemen,
              yeni fikirler keşfetmen ve diğer üreticilerle etkileşim kurman
              için tasarlandı.
            </p>

            <Link
              href={user ? '/projects/new' : '/auth'}
              className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-violet-300 transition hover:text-white"
            >
              Topluluğa katıl →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[0.07] bg-[#101014]/90 p-5 backdrop-blur-sm transition hover:border-violet-400/30">
              <div className="text-2xl text-violet-300">◈</div>
              <h3 className="mt-4 font-semibold">Projeni sergile</h3>
              <p className="mt-2 text-xs leading-5 text-zinc-500">
                Çalışmalarını tek bir portföyde topla.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-white/[0.07] bg-[#101014]/90 p-5 backdrop-blur-sm transition hover:border-cyan-400/30">
              <div className="text-2xl text-cyan-300">◎</div>
              <h3 className="mt-4 font-semibold">Yeni fikirler keşfet</h3>
              <p className="mt-2 text-xs leading-5 text-zinc-500">
                Başka üreticilerin çalışmalarından ilham al.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#101014]/90 p-5 backdrop-blur-sm transition hover:border-fuchsia-400/30">
              <div className="text-2xl text-fuchsia-300">↗</div>
              <h3 className="mt-4 font-semibold">Görünür ol</h3>
              <p className="mt-2 text-xs leading-5 text-zinc-500">
                Projelerini daha geniş kitlelerle paylaş.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-white/[0.07] bg-[#101014]/90 p-5 backdrop-blur-sm transition hover:border-emerald-400/30">
              <div className="text-2xl text-emerald-300">⌘</div>
              <h3 className="mt-4 font-semibold">Bağlantı kur</h3>
              <p className="mt-2 text-xs leading-5 text-zinc-500">
                AI üreticileriyle etkileşime geç.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20">
        <div className="rounded-2xl border border-violet-400/15 bg-gradient-to-r from-violet-950/40 via-[#10101a]/80 to-[#101b26] px-6 py-12 text-center backdrop-blur-md md:px-12">
          <h2 className="text-2xl font-bold md:text-3xl">
            Bir sonraki AI projesini sen paylaş.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-zinc-400">
            Üret, paylaş ve AI topluluğunun bir parçası ol.
          </p>
          <Link
            href={user ? '/projects/new' : '/auth'}
            className="mt-7 inline-flex rounded-xl bg-white px-6 py-3 text-sm font-semibold text-black transition hover:scale-[1.03] hover:bg-zinc-200 active:scale-[0.98]"
          >
            {user ? 'Proje oluştur' : 'Ücretsiz katıl'}
          </Link>
        </div>
      </section>
    </main>
  );
}