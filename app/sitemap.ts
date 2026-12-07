import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) return [];
  return ['/', '/hsk-exams', '/quizzes', '/membership', ...[1, 2, 3, 4, 5, 6].map(level => `/hsk-exams/level-${level}`)]
    .map(path => ({url: new URL(path, base).href}));
}
