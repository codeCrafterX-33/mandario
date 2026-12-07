import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/profile', '/results', '/sign-in', '/sign-up'] },
    ...(base ? {sitemap: new URL('/sitemap.xml', base).href} : {}),
  };
}
