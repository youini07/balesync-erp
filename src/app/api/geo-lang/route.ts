import { NextRequest, NextResponse } from 'next/server';
import {
  extractCountryFromHeaders,
  isPrivateOrLocalIp,
  isSafeIpLiteral,
  mapCountryCodeToHomeLang,
  parseAcceptLanguage,
  type HomeLang,
} from '@/lib/utils/geo-lang';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 공개 홈페이지(/) 최초 방문자 접속 IP 국가 → 자동 언어 판별 API
 *
 * [설계 및 개인정보 보호]
 * 1. 1순위: Cloudflare `CF-IPCountry` 헤더 (0ms · 외부 호출 0회 · 무제한 무료).
 * 2. 2순위: DNS only(회색 구름) 상태 폴백 — 무료 경량 GeoIP(`api.country.is`, 1.5초 타임아웃) +
 *    서버 메모리 캐시(24시간 TTL, 최대 2,000건).
 * 3. IP 주소는 디스크나 로그에 일절 기록하지 않으며, 사내 ERP(/api/state)에도 접근하지 않습니다.
 * 4. 외부 GeoIP 실패/지연 시에도 항상 HTTP 200과 `Accept-Language` 폴백을 반환해 콘솔 에러를 내지 않습니다.
 */

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;
const GEOIP_TIMEOUT_MS = 1500;

interface CachedCountry {
  country: string;
  expiresAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __balesyncGeoCache: Map<string, CachedCountry> | undefined;
}

function getGeoCache(): Map<string, CachedCountry> {
  if (!globalThis.__balesyncGeoCache) {
    globalThis.__balesyncGeoCache = new Map<string, CachedCountry>();
  }
  return globalThis.__balesyncGeoCache;
}

function readCachedCountry(ip: string): string | null {
  const cache = getGeoCache();
  const hit = cache.get(ip);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(ip);
    return null;
  }
  return hit.country;
}

function writeCachedCountry(ip: string, country: string): void {
  const cache = getGeoCache();
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (typeof oldestKey === 'string') {
      cache.delete(oldestKey);
    }
  }
  cache.set(ip, { country, expiresAt: Date.now() + CACHE_TTL_MS });
}

function extractClientPublicIp(req: NextRequest): string | null {
  const candidates: string[] = [];
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) candidates.push(cfIp);

  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    for (const part of xff.split(',')) {
      candidates.push(part);
    }
  }

  const xReal = req.headers.get('x-real-ip');
  if (xReal) candidates.push(xReal);

  for (const raw of candidates) {
    const cleaned = raw.trim().replace(/^::ffff:/i, '');
    if (cleaned && isSafeIpLiteral(cleaned) && !isPrivateOrLocalIp(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

async function lookupCountryByIp(ip: string): Promise<string | null> {
  const cached = readCachedCountry(ip);
  if (cached) return cached;

  try {
    const res = await fetch(`https://api.country.is/${encodeURIComponent(ip)}`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(GEOIP_TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { country?: unknown };
    const cc = typeof data.country === 'string' ? data.country.trim().toUpperCase() : '';
    if (!/^[A-Z]{2}$/.test(cc) || cc === 'XX' || cc === 'T1') return null;
    writeCachedCountry(ip, cc);
    return cc;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const responseHeaders = {
    'Cache-Control': 'no-store, private, max-age=0',
  };

  // 1순위: Cloudflare / CDN 국가 헤더 (0ms)
  const headerCountry = extractCountryFromHeaders(req.headers);
  if (headerCountry) {
    const lang: HomeLang = mapCountryCodeToHomeLang(headerCountry) ?? 'en';
    return NextResponse.json(
      { ok: true, country: headerCountry, lang, source: 'header' },
      { status: 200, headers: responseHeaders }
    );
  }

  // 2순위: 공인 IP 기반 경량 GeoIP 조회 (24h 메모리 캐시)
  const publicIp = extractClientPublicIp(req);
  if (publicIp && process.env.DISABLE_EXTERNAL_GEOIP !== '1') {
    const country = await lookupCountryByIp(publicIp);
    if (country) {
      const lang: HomeLang = mapCountryCodeToHomeLang(country) ?? 'en';
      return NextResponse.json(
        { ok: true, country, lang, source: 'geoip' },
        { status: 200, headers: responseHeaders }
      );
    }
  }

  // 3순위: 브라우저 Accept-Language 폴백 (로컬/사설 IP 또는 외부 조회 지연 시)
  const fallbackLang = parseAcceptLanguage(req.headers.get('accept-language'));
  return NextResponse.json(
    {
      ok: true,
      country: null,
      lang: fallbackLang,
      source: fallbackLang ? 'accept-language' : 'default',
    },
    { status: 200, headers: responseHeaders }
  );
}
