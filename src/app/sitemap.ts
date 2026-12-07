import type { MetadataRoute } from 'next';

/**
 * 공개 홈페이지 사이트맵 (/sitemap.xml)
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: 'https://www.onnurild.com/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
  ];
}
