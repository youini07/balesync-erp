'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * 온누리LD무역 공식 회사소개 홈페이지(/) 전용 4개국어 코드
 * - 사내 ERP(/admin) 및 현장 태블릿(/field)의 useMobileLang(ko/en)과 완전히 분리하여
 *   현장 키오스크나 ERP 이중언어 병기에 영향을 주지 않습니다.
 */
export type HomeLang = 'ko' | 'en' | 'es' | 'th';

export interface HomeLangOption {
  code: HomeLang;
  shortLabel: string;
  nativeLabel: string;
  koreanLabel: string;
  flag: string;
}

export const HOME_LANG_OPTIONS: readonly HomeLangOption[] = [
  { code: 'ko', shortLabel: 'KO', nativeLabel: '한국어', koreanLabel: '한국어', flag: '🇰🇷' },
  { code: 'en', shortLabel: 'EN', nativeLabel: 'English', koreanLabel: '영어', flag: '🇺🇸' },
  { code: 'es', shortLabel: 'ES', nativeLabel: 'Español', koreanLabel: '스페인어', flag: '🇪🇸' },
  { code: 'th', shortLabel: 'TH', nativeLabel: 'ไทย', koreanLabel: '태국어', flag: '🇹🇭' },
] as const;

const STORAGE_KEY = 'onnurild-home-lang';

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

/**
 * 홈페이지 4개국어 상태 훅
 * - React 19 SSR Hydration 불일치를 방지하기 위해 초기 렌더는 항상 'ko'로 고정합니다.
 * - 마운트 직후 우선순위: (1) URL ?lang=es/th/en/ko 직링크 -> (2) localStorage 저장값 -> (3) 브라우저 언어 자동 감지 -> (4) 'ko'
 */
export function useHomeLang(): {
  lang: HomeLang;
  setLang: (next: HomeLang) => void;
} {
  const [lang, setLangState] = useState<HomeLang>('ko');

  useEffect(() => {
    let resolved: HomeLang = 'ko';

    try {
      const params = new URLSearchParams(window.location.search);
      const queryLang = normalizeHomeLang(params.get('lang'));
      if (queryLang) {
        resolved = queryLang;
        window.localStorage.setItem(STORAGE_KEY, queryLang);
      } else {
        const stored = normalizeHomeLang(window.localStorage.getItem(STORAGE_KEY));
        if (stored) {
          resolved = stored;
        } else {
          const browserLangs = navigator.languages?.length
            ? navigator.languages
            : [navigator.language];
          for (const bl of browserLangs) {
            const matched = normalizeHomeLang(bl);
            if (matched) {
              resolved = matched;
              break;
            }
          }
        }
      }
    } catch {
      resolved = 'ko';
    }

    setLangState(resolved);
    document.documentElement.lang = resolved;
  }, []);

  const setLang = useCallback((next: HomeLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
      // 주소창에 ?lang= 파라미터가 이미 있을 때 사용자가 언어를 바꾸면 함께 갱신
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
