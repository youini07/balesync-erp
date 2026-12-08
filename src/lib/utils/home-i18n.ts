'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GEO_LANG_COOKIE_NAME, type HomeLang } from './geo-lang';

export type { HomeLang };

/**
 * 온누리LD무역 공식 회사소개 홈페이지(/) 전용 4개국어 코드 및 버튼 메타
 * - 사내 ERP(/admin) 및 현장 태블릿(/field)의 useMobileLang(ko/en)과 완전히 분리하여
 *   현장 키오스크나 ERP 이중언어 병기에 영향을 주지 않습니다.
 */
export interface HomeLangOption {
  code: HomeLang;
  shortLabel: string;
  /** 데스크톱 인라인 버튼에 표시할 간결한 자국어 표기 */
  pillLabel: string;
  /** 375px 초소형 모바일 인라인 버튼 표기 */
  compactLabel: string;
  nativeLabel: string;
  koreanLabel: string;
  flag: string;
}

export const HOME_LANG_OPTIONS: readonly HomeLangOption[] = [
  {
    code: 'ko',
    shortLabel: 'KO',
    pillLabel: '한',
    compactLabel: '한',
    nativeLabel: '한국어',
    koreanLabel: '한국어',
    flag: '🇰🇷',
  },
  {
    code: 'en',
    shortLabel: 'EN',
    pillLabel: 'EN',
    compactLabel: 'EN',
    nativeLabel: 'English',
    koreanLabel: '영어',
    flag: '🇺🇸',
  },
  {
    code: 'es',
    shortLabel: 'ES',
    pillLabel: 'ES',
    compactLabel: 'ES',
    nativeLabel: 'Español',
    koreanLabel: '스페인어',
    flag: '🇪🇸',
  },
  {
    code: 'th',
    shortLabel: 'TH',
    pillLabel: 'ไทย',
    compactLabel: 'TH',
    nativeLabel: 'ไทย',
    koreanLabel: '태국어',
    flag: '🇹🇭',
  },
] as const;

const MANUAL_STORAGE_KEY = 'onnurild-home-lang';
const GEO_SESSION_KEY = 'onnurild-home-geo-lang';

export function isHomeLang(value: unknown): value is HomeLang {
  return value === 'ko' || value === 'en' || value === 'es' || value === 'th';
}

export function normalizeHomeLang(raw: string | null | undefined): HomeLang | null {
  if (!raw) return null;
  const low = raw.trim().toLowerCase();
  if (low === 'ko' || low.startsWith('ko-')) return 'ko';
  if (low === 'en' || low.startsWith('en-')) return 'en';
  if (low === 'es' || low.startsWith('es-')) return 'es';
  if (low === 'th' || low.startsWith('th-')) return 'th';
  return null;
}

function readCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

function detectBrowserLang(): HomeLang {
  try {
    const browserLangs = navigator.languages?.length
      ? navigator.languages
      : [navigator.language];
    for (const bl of browserLangs) {
      const matched = normalizeHomeLang(bl);
      if (matched) return matched;
    }
    // 지원 4개국어 외 외국어 브라우저(id/vi/fr 등)로 해외 접속 시 영어로 안내
    if (browserLangs.some((b) => Boolean(b?.trim()))) {
      return 'en';
    }
  } catch {
    // 무시
  }
  return 'ko';
}

/**
 * 홈페이지 4개국어 상태 훅 (IP 국가 자동 감지 포함)
 *
 * [우선순위]
 * 1. URL `?lang=ko|en|es|th` 직링크 (WhatsApp 공유 링크 최우선)
 * 2. 사용자가 헤더 버튼으로 직접 선택한 언어 (`localStorage`) — 수동 선택은 IP로 덮어쓰지 않음
 * 3. Cloudflare `CF-IPCountry` 쿠키 (`onnurild-geo-lang`, 0ms)
 * 4. 세션 캐시된 GeoIP 결과 (`sessionStorage`) 또는 최초 1회 `GET /api/geo-lang`
 * 5. 브라우저 언어 (`navigator.languages`) 폴백
 *
 * - React 19 SSR Hydration 불일치 방지를 위해 초기 렌더는 항상 `'ko'`로 고정합니다.
 */
export function useHomeLang(): {
  lang: HomeLang;
  setLang: (next: HomeLang) => void;
} {
  const [lang, setLangState] = useState<HomeLang>('ko');
  const manualOverrideRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const applyLang = (next: HomeLang) => {
      setLangState(next);
      document.documentElement.lang = next;
    };

    try {
      // 1. URL 직링크 (?lang=es / ?lang=th / ?lang=en / ?lang=ko)
      const params = new URLSearchParams(window.location.search);
      const queryLang = normalizeHomeLang(params.get('lang'));
      if (queryLang) {
        manualOverrideRef.current = true;
        window.localStorage.setItem(MANUAL_STORAGE_KEY, queryLang);
        applyLang(queryLang);
        return;
      }

      // 2. 사용자가 과거에 직접 클릭해 고정한 언어
      const manualStored = normalizeHomeLang(window.localStorage.getItem(MANUAL_STORAGE_KEY));
      if (manualStored) {
        manualOverrideRef.current = true;
        applyLang(manualStored);
        return;
      }

      // 3. Cloudflare CF-IPCountry 미들웨어 쿠키 (0ms · 외부 요청 0건)
      const cookieGeoLang = normalizeHomeLang(readCookieValue(GEO_LANG_COOKIE_NAME));
      if (cookieGeoLang) {
        applyLang(cookieGeoLang);
        return;
      }

      // 4. 동일 브라우저 세션에서 이미 조회한 GeoIP 결과
      const sessionGeoLang = normalizeHomeLang(window.sessionStorage.getItem(GEO_SESSION_KEY));
      if (sessionGeoLang) {
        applyLang(sessionGeoLang);
        return;
      }
    } catch {
      // 스토리지 접근 차단 환경은 아래 폴백 진행
    }

    // 5. GeoIP 응답 전 브라우저 언어로 먼저 표시하고, 백그라운드에서 1회 /api/geo-lang 조회
    applyLang(detectBrowserLang());

    void (async () => {
      try {
        const res = await fetch('/api/geo-lang', { cache: 'no-store' });
        if (!res.ok || cancelled || manualOverrideRef.current) return;
        const data = (await res.json()) as {
          ok?: boolean;
          lang?: string | null;
          source?: string;
        };
        const resolved = normalizeHomeLang(data.lang);
        if (
          resolved &&
          (data.source === 'header' || data.source === 'geoip') &&
          !cancelled &&
          !manualOverrideRef.current
        ) {
          try {
            window.sessionStorage.setItem(GEO_SESSION_KEY, resolved);
          } catch {
            // 무시
          }
          applyLang(resolved);
        }
      } catch {
        // 네트워크 오류 시 브라우저 언어 폴백 유지
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const setLang = useCallback((next: HomeLang) => {
    manualOverrideRef.current = true;
    setLangState(next);
    try {
      window.localStorage.setItem(MANUAL_STORAGE_KEY, next);
      document.documentElement.lang = next;
      const url = new URL(window.location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', next);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // 스토리지 차단 환경 무시
    }
  }, []);

  return { lang, setLang };
}

/** 악센트 부호 제거 검색 정규화 (예: "Pantalón" -> "pantalon") */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}
