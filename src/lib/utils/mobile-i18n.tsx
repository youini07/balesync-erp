'use client';

import React, { useCallback, useEffect, useState } from 'react';

export type MobileLang = 'ko' | 'en';

const STORAGE_KEY = 'onnuri_mobile_lang';

/**
 * 현장 기기(/field) 및 앱 설치 센터(/download) 공용 한국어 ↔ 영어 모드 훅
 * - 외국인 직원이 한 번 EN으로 전환하면 재접속 시에도 영어 모드가 유지됩니다.
 */
export function useMobileLang(): {
  lang: MobileLang;
  setLang: (next: MobileLang) => void;
  isEn: boolean;
  t: (ko: string, en: string) => string;
} {
  const [lang, setLangState] = useState<MobileLang>('ko');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ko') {
        setLangState(saved);
      }
    } catch {
      // 무시
    }
  }, []);

  const setLang = useCallback((next: MobileLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 무시
    }
  }, []);

  const t = useCallback(
    (ko: string, en: string) => (lang === 'en' ? en : ko),
    [lang]
  );

  return { lang, setLang, isEn: lang === 'en', t };
}

/**
 * 우측 상단 미니멀 한 | EN 언어 전환 스위치
 */
export function MobileLangSwitch({
  lang,
  onChange,
}: {
  lang: MobileLang;
  onChange: (next: MobileLang) => void;
}) {
  return (
    <div
      className="inline-flex items-center h-8 p-0.5 rounded-[8px] shrink-0"
      style={{
        background: 'var(--ux-surface-2)',
        border: '1px solid var(--ux-line)',
      }}
      role="group"
      aria-label="Language switch (한국어 / English)"
    >
      {(
        [
          { id: 'ko', label: '한' },
          { id: 'en', label: 'EN' },
        ] as const
      ).map((opt) => {
        const active = lang === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            className="h-7 px-2 rounded-[6px] text-[11px] font-bold transition-all cursor-pointer"
            style={{
              background: active ? 'var(--ux-surface)' : 'transparent',
              color: active ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
              boxShadow: active ? '0 1px 2px var(--ux-shadow-strong)' : 'none',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
