export interface CategoryItem {
  value: string;
  label: string;
  icon: string;
}

export const CATEGORIES: CategoryItem[] = [
  { value: 'Web / SaaS', label: 'Web / SaaS', icon: '◈' },
  { value: 'Görsel / Tasarım AI', label: 'Görsel / Tasarım AI', icon: '✦' },
  { value: 'Video & Ses AI', label: 'Video & Ses AI', icon: '♫' },
  { value: 'Otomasyon / Agent', label: 'Otomasyon / Agent', icon: '⌘' },
  { value: 'Mobil Uygulama', label: 'Mobil Uygulama', icon: '◎' },
  { value: 'Açık Kaynak / Kod', label: 'Açık Kaynak / Kod', icon: '</>' },
];

export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value);

export const QUICK_AI_TOOLS = [
  'ChatGPT',
  'Claude',
  'Cursor',
  'Midjourney',
  'v0',
  'Supabase',
  'Next.js',
  'Gemini',
  'n8n',
  'ElevenLabs',
] as const;