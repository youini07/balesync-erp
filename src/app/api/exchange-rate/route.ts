import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_EXCHANGE_RATE_KRW } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

interface CachedRate {
  rate: number;
  updatedAt: string;
  provider: string;
  fetchedAtMs: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15분 서버 메모리 캐시

declare global {
  // eslint-disable-next-line no-var
  var __balesyncExchangeRateCache: CachedRate | undefined;
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveUsdToKrw(): Promise<{ rate: number; provider: string } | null> {
  // 1순위: open.er-api.com (무료·무인증·안정적 USD->KRW 제공)
  try {
    const res = await fetchWithTimeout('https://open.er-api.com/v6/latest/USD', 4500);
    if (res.ok) {
      const json = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
      };
      const krw = Number(json?.rates?.KRW);
      if (Number.isFinite(krw) && krw > 500 && krw < 5000) {
        return { rate: Number(krw.toFixed(2)), provider: 'open.er-api.com' };
      }
    }
  } catch {
    // 2순위 폴백으로 진행
  }

  // 2순위: Frankfurter (유럽중앙은행 기준 무료 공개 환율 API)
  try {
    const res = await fetchWithTimeout(
      'https://api.frankfurter.app/latest?from=USD&to=KRW',
      4500
    );
    if (res.ok) {
      const json = (await res.json()) as {
        rates?: Record<string, number>;
      };
      const krw = Number(json?.rates?.KRW);
      if (Number.isFinite(krw) && krw > 500 && krw < 5000) {
        return { rate: Number(krw.toFixed(2)), provider: 'frankfurter.app' };
      }
    }
  } catch {
    // 오프라인/타임아웃 폴백
  }

  return null;
}

/**
 * 실시간 USD → KRW 환율 동기화 API
 * - GET /api/exchange-rate         : 15분 캐시 우선 반환, 만료 시 실시간 조회
 * - GET /api/exchange-rate?force=1 : 캐시를 무시하고 즉시 최신 환율 재조회
 */
export async function GET(request: NextRequest) {
  const force = request.nextUrl.searchParams.get('force') === '1';
  const now = Date.now();
  const cached = globalThis.__balesyncExchangeRateCache;

  if (!force && cached && now - cached.fetchedAtMs < CACHE_TTL_MS) {
    return NextResponse.json({
      rate: cached.rate,
      updatedAt: cached.updatedAt,
      provider: cached.provider,
      source: 'cache',
    });
  }

  const live = await fetchLiveUsdToKrw();
  if (live) {
    const updatedAt = new Date().toISOString();
    globalThis.__balesyncExchangeRateCache = {
      rate: live.rate,
      updatedAt,
      provider: live.provider,
      fetchedAtMs: now,
    };
    return NextResponse.json({
      rate: live.rate,
      updatedAt,
      provider: live.provider,
      source: 'live',
    });
  }

  // 외부 네트워크 장애 시 기존 캐시 또는 기본 환율(1400)로 안전 응답
  if (cached) {
    return NextResponse.json({
      rate: cached.rate,
      updatedAt: cached.updatedAt,
      provider: cached.provider,
      source: 'cache',
    });
  }

  return NextResponse.json({
    rate: DEFAULT_EXCHANGE_RATE_KRW,
    updatedAt: new Date().toISOString(),
    provider: 'fallback',
    source: 'fallback',
  });
}
