import { NextRequest, NextResponse } from 'next/server';

/**
 * 대표 도메인 정규화 미들웨어 (onnurild.com → https://www.onnurild.com)
 *
 * [왜 apex만 리다이렉트하고 *.up.railway.app · localhost는 통과시키는가?]
 * 1. 검색엔진(SEO)과 바이어 북마크가 https://www.onnurild.com 단일 주소로 모이도록 통합합니다.
 * 2. 이미 현장에 설치된 태블릿/APK(.up.railway.app)와 로컬 개발 환경(localhost, 사내 LAN IP)은
 *    DNS 전환 기간에도 끊김 없이 동작해야 하므로 그대로 통과시킵니다.
 */
export function middleware(req: NextRequest) {
  const rawHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const hostname = rawHost.split(',')[0].trim().split(':')[0].toLowerCase();

  if (hostname === 'onnurild.com') {
    const target = new URL(req.nextUrl.pathname + req.nextUrl.search, 'https://www.onnurild.com');
    return NextResponse.redirect(target, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // 헬스체크(/api/health) 및 Next 정적 자산은 불필요한 리다이렉트/오버헤드 제외
    '/((?!api/health|_next/static|_next/image|favicon.ico).*)',
  ],
};
