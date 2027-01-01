'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState('Giriş yapılıyor, lütfen bekle...');

  useEffect(() => {
    const redirectAfterLogin = async (userId: string) => {
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', userId)
          .maybeSingle();

        const needsUsername =
          !profile?.username || profile.username.startsWith('creator_');

        if (needsUsername) {
          router.replace('/settings/profile');
        } else {
          router.replace('/');
        }
      } catch {
        router.replace('/');
      }
    };

    const finishLogin = async () => {
      const hash = window.location.hash;

      // 1. Eğer URL'de #access_token varsa doğrudan oturumu kaydet
      if (hash && hash.includes('access_token')) {
        const params = new URLSearchParams(hash.substring(1));
        const access_token = params.get('access_token');
        const refresh_token = params.get('refresh_token');

        if (access_token && refresh_token) {
          const { data, error } = await supabase.auth.setSession({
            access_token,
            refresh_token,
          });

          if (error) {
            setStatus(`Oturum kayıt hatası: ${error.message}`);
            return;
          }

          if (data.session?.user?.id) {
            await redirectAfterLogin(data.session.user.id);
          } else {
            router.replace('/');
          }
          return;
        }
      }

      // 2. Eğer URL'de ?code= varsa PKCE ile oturuma çevir
      const url = new URL(window.location.href);
      const code = url.searchParams.get('code');
      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setStatus(`Kod hatası: ${error.message}`);
          return;
        }

        if (data.session?.user?.id) {
          await redirectAfterLogin(data.session.user.id);
        } else {
          router.replace('/');
        }
        return;
      }

      // 3. Zaten aktif oturum varsa kontrol et ve yönlendir
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user?.id) {
        await redirectAfterLogin(session.user.id);
      } else {
        setStatus('Oturum bulunamadı. Lütfen tekrar giriş yap.');
      }
    };

    finishLogin();
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0b0d12] p-6 text-center text-white">
      <p className="text-gray-300">{status}</p>
    </div>
  );
}