import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';

type Props = {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;

  const { data: project } = await supabase
    .from('projects')
    .select('title, description, image_url')
    .eq('id', id)
    .single();

  if (!project) {
    return {
      title: 'Proje Bulunamadı | CreatorHub',
      description: 'CreatorHub üzerinde AI projelerini keşfet.',
    };
  }

  const title = `${project.title} | CreatorHub`;
  const description = project.description
    ? project.description.slice(0, 160)
    : 'CreatorHub üzerinde paylaşılan bir yapay zeka projesi.';
  const image = project.image_url;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      ...(image ? { images: [{ url: image, alt: project.title }] } : {}),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default function ProjectDetailLayout({ children }: Props) {
  return <>{children}</>;
}