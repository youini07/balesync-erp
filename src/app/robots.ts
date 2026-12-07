import type { MetadataRoute } from 'next';

/**
 * 검색엔진 크롤링 정책 (/robots.txt)
 * - 공개 회사소개 홈페이지(/)만 색인 허용하고, 사내 ERP·현장 키오스크·API·앱 설치 경로는 차단합니다.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/admin/', '/field', '/field/', '/api', '/api/', '/download'],
      },
    ],
    sitemap: 'https://www.onnurild.com/sitemap.xml',
    host: 'https://www.onnurild.com',
  };
}
