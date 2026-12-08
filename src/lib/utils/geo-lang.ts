/**
 * 온누리LD무역 공식 홈페이지(/) — 접속 IP 국가(ISO-2) → 언어(HomeLang) 순수 매핑 유틸
 *
 * [설계 의도]
 * Next.js Edge Middleware(src/middleware.ts)와 Node.js API(/api/geo-lang),
 * 클라이언트 훅(home-i18n.ts) 모두에서 안전하게 공유할 수 있도록 node:* 의존성 없이 작성했습니다.
 */

export type HomeLang = 'ko' | 'en' | 'es' | 'th';

/** Middleware가 Cloudflare CF-IPCountry 헤더 감지 시 내려주는 비-HttpOnly 쿠키명 */
export const GEO_LANG_COOKIE_NAME = 'onnurild-geo-lang';

/** 스페인어권 주요 국가 코드 (ISO 3166-1 alpha-2, 21개국) */
export const SPANISH_COUNTRY_CODES = new Set<string>([
  'ES', // Spain
  'CL', // Chile (Valparaiso, Iquique)
  'PE', // Peru
  'MX', // Mexico
  'GT', // Guatemala
  'CO', // Colombia
  'AR', // Argentina
  'BO', // Bolivia
  'EC', // Ecuador
  'PY', // Paraguay
  'UY', // Uruguay
  'VE', // Venezuela
  'CR', // Costa Rica
  'CU', // Cuba
  'DO', // Dominican Republic
  'SV', // El Salvador
  'HN', // Honduras
  'NI', // Nicaragua
  'PA', // Panama
  'PR', // Puerto Rico
  'GQ', // Equatorial Guinea
]);

/**
 * ISO-2 국가 코드를 홈페이지 지원 언어 4종으로 매핑합니다.
 * - KR -> ko (한국어)
 * - TH -> th (태국어)
 * - 스페인어권 21개국 -> es (스페인어)
 * - 그 외 모든 유효 해외 국가 -> en (영어, 국제 바이어 기본 응대)
 * - 알 수 없음(XX / T1 / 빈 값) -> null (호출측에서 브라우저 언어 폴백)
 */
export function mapCountryCodeToHomeLang(
  countryCode: string | null | undefined
): HomeLang | null {
  if (!countryCode) return null;
  const cc = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'XX' || cc === 'T1') return null;
  if (cc === 'KR') return 'ko';
  if (cc === 'TH') return 'th';
  if (SPANISH_COUNTRY_CODES.has(cc)) return 'es';
  return 'en';
}

/**
 * 리버스 프록시/CDN 헤더에서 ISO-2 국가 코드를 우선순위대로 추출합니다.
 * - Cloudflare Proxied(주황 구름) 활성화 시 `cf-ipcountry`가 0ms·무료·무제한 자동 제공됩니다.
 */
export function extractCountryFromHeaders(headers: Headers): string | null {
  const candidates = [
    headers.get('cf-ipcountry'),
    headers.get('x-vercel-ip-country'),
    headers.get('x-country-code'),
  ];
  for (const raw of candidates) {
    const cc = raw?.trim().toUpperCase() ?? '';
    if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1') {
      return cc;
    }
  }
  return null;
}

/**
 * HTTP `Accept-Language` 헤더에서 선호 언어를 추출합니다.
 * - 지원 언어(ko/th/es/en) 우선 매칭, 그 외 외국어(id/vi/fr 등)만 있으면 영문(en) 폴백
 */
export function parseAcceptLanguage(
  header: string | null | undefined
): HomeLang | null {
  if (!header || !header.trim()) return null;

  const parsed = header
    .split(',')
    .map((part) => {
      const [tagRaw, ...params] = part.trim().split(';');
      const tag = (tagRaw || '').trim().toLowerCase();
      let q = 1;
      for (const p of params) {
        const m = p.trim().match(/^q=([0-9.]+)$/i);
        if (m) {
          const val = Number.parseFloat(m[1]);
          if (Number.isFinite(val)) q = val;
        }
      }
      return { tag, q };
    })
    .filter((entry) => entry.tag && entry.tag !== '*')
    .sort((a, b) => b.q - a.q);

  if (parsed.length === 0) return null;

  for (const { tag } of parsed) {
    if (tag === 'ko' || tag.startsWith('ko-')) return 'ko';
    if (tag === 'th' || tag.startsWith('th-')) return 'th';
    if (tag === 'es' || tag.startsWith('es-')) return 'es';
    if (tag === 'en' || tag.startsWith('en-')) return 'en';
  }

  return 'en';
}

/** 사설·루프백·CGNAT(Railway 내부망) IP 여부 판별 */
export function isPrivateOrLocalIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^::ffff:/, '');
  if (!ip || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;

  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / 내부 프록시
    return false;
  }

  // IPv6 기본 형식 검증
  return !/^[0-9a-f:]+$/.test(ip);
}

/** 기본 IPv4/IPv6 문자열 형식 검증 (외부 URL 주입 차단) */
export function isSafeIpLiteral(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^::ffff:/i, '');
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    return ip.split('.').every((seg) => Number(seg) >= 0 && Number(seg) <= 255);
  }
  return ip.length >= 2 && ip.length <= 45 && /^[0-9a-fA-F:]+$/.test(ip);
}
