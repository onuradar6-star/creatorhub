'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white selection:bg-violet-500/30">
      {/* Arka Plan Grid Deseni */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:44px_44px]" />

      {/* Yumuşak Işık (Glow) Efektleri */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/25 via-fuchsia-500/15 to-cyan-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[350px] w-[350px] rounded-full bg-cyan-500/10 blur-[100px]" />

      {/* Hero Bölümü */}
      <section className="relative z-10 mx-auto flex max-w-6xl flex-col items-center px-6 pt-28 pb-20 text-center md:pt-36">
        {/* Üst Rozet */}
        <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-zinc-300 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span>AI Üreticileri İçin Yeni Nesil Portföy Platformu</span>
        </div>

        {/* Ana Başlık */}
        <h1 className="max-w-4xl text-5xl font-bold tracking-tight text-white md:text-7xl md:leading-[1.1]">
          AI Projelerini{' '}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
            Sergile, Keşfet
          </span>{' '}
          ve Büyü.
        </h1>

        {/* Alt Açıklama */}
        <p className="mt-6 max-w-2xl text-lg text-zinc-400 md:text-xl">
          Yapay zeka projelerini, demolarını ve geliştirme süreçlerini tek bir
          modern portföyde topla. Diğer üreticilerden ilham al ve toplulukla
          etkileşime geç.
        </p>

        {/* Aksiyon Butonları */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/explore"
            className="group inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-semibold text-zinc-950 transition-all hover:scale-[1.02] hover:bg-zinc-200"
          >
            <span>Projeleri Keşfet</span>
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </Link>

          <Link
            href={user ? '/projects/new' : '/auth'}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:border-white/30 hover:bg-white/10"
          >
            {user ? '+ Yeni Proje Ekle' : 'Ücretsiz Başla'}
          </Link>
        </div>

        {/* Hızlı Önizleme / Vurgu Alanı */}
        <div className="mt-16 grid w-full max-w-5xl grid-cols-1 gap-5 text-left md:grid-cols-3">
          {/* Kart 1 */}
          <div className="group rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md transition-all hover:-translate-y-1 hover:border-violet-500/40 hover:bg-white/[0.06]">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-violet-500/15 text-xl text-violet-400 ring-1 ring-violet-500/30">
              ⚡
            </div>
            <h3 className="text-lg font-semibold text-white">Hızlı Portföy</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Projelerini görseller, açıklamalar ve canlı linklerle dakikalar
              içinde profesyonel bir vitrine dönüştür.
            </p>
          </div>

          {/* Kart 2 */}
          <div className="group rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md transition-all hover:-translate-y-1 hover:border-cyan-500/40 hover:bg-white/[0.06]">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-cyan-500/15 text-xl text-cyan-400 ring-1 ring-cyan-500/30">
              🌐
            </div>
            <h3 className="text-lg font-semibold text-white">Keşfet ve İlham Al</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Topluluktaki diğer geliştiricilerin yayınladığı yenilikçi yapay
              zeka araçlarını ve deneylerini incele.
            </p>
          </div>

          {/* Kart 3 */}
          <div className="group rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md transition-all hover:-translate-y-1 hover:border-fuchsia-500/40 hover:bg-white/[0.06]">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-fuchsia-500/15 text-xl text-fuchsia-400 ring-1 ring-fuchsia-500/30">
              🚀
            </div>
            <h3 className="text-lg font-semibold text-white">Büyü ve Paylaş</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Kendi profil bağlantını paylaş, geri bildirim topla ve AI
              üreticileri arasında öne çık.
            </p>
          </div>
        </div>
      </section>

      {/* Alt Çağrı (CTA) Bölümü */}
      <section className="relative z-10 mx-auto max-w-5xl px-6 pb-24">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-white/10 bg-gradient-to-r from-violet-950/40 via-zinc-900/60 to-cyan-950/40 p-8 text-center backdrop-blur-md md:flex-row md:p-12 md:text-left">
          <div>
            <h2 className="text-2xl font-bold text-white md:text-3xl">
              İlk AI projeni sergilemeye hazır mısın?
            </h2>
            <p className="mt-2 text-sm text-zinc-400 md:text-base">
              Hemen hesabını oluştur ve üreticiler topluluğundaki yerini al.
            </p>
          </div>
          <Link
            href={user ? '/projects/new' : '/auth'}
            className="shrink-0 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition-all hover:opacity-90"
          >
            {user ? 'Proje Oluştur' : 'Şimdi Katıl'}
          </Link>
        </div>
      </section>
    </main>
  );
}