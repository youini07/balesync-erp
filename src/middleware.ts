import { NextRequest, NextResponse } from 'next/server';
import {
  extractCountryFromHeaders,
  GEO_LANG_COOKIE_NAME,
  mapCountryCodeToHomeLang,
} from '@/lib/utils/geo-lang';

/**
 * 대표 도메인 정규화 및 접속 IP 국가 언어 쿠키 주입 미들웨어
 *
 * [의도]
 * 1. `onnurild.com`(비-www) 접속 시 `https://www.onnurild.com`으로 308 정규화 리다이렉트합니다.
 *    (*.up.railway.app 현장 태블릿/APK · localhost · LAN IP는 그대로 통과)
 * 2. 공개 홈페이지(/) 접속 시 Cloudflare `CF-IPCountry` 헤더가 있으면 0ms로 언어를 판별해
 *    `onnurild-geo-lang` 쿠키로 내려줍니다(외부 GeoIP 호출 0회).
 */
export function middleware(req: NextRequest) {
  const rawHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const hostname = rawHost.split(',')[0].trim().split(':')[0].toLowerCase();

  if (hostname === 'onnurild.com') {
    const target = new URL(req.nextUrl.pathname + req.nextUrl.search, 'https://www.onnurild.com');
    return NextResponse.redirect(target, 308);
  }

  const res = NextResponse.next();

  if (req.nextUrl.pathname === '/') {
    const country = extractCountryFromHeaders(req.headers);
    const geoLang = mapCountryCodeToHomeLang(country);
    if (geoLang && req.cookies.get(GEO_LANG_COOKIE_NAME)?.value !== geoLang) {
      res.cookies.set(GEO_LANG_COOKIE_NAME, geoLang, {
        path: '/',
        maxAge: 60 * 60 * 6, // 6시간 캐시 (VPN/출장 전환 반영 용이)
        sameSite: 'lax',
        httpOnly: false, // 클라이언트 useHomeLang 훅에서 즉시 읽기 허용 (비민감 값)
      });
    }
  }

  return res;
}

export const config = {
  matcher: [
    // 헬스체크(/api/health) 및 Next 정적 자산은 불필요한 리다이렉트/오버헤드 제외
    '/((?!api/health|_next/static|_next/image|favicon.ico).*)',
  ],
};
