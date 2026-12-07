'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, Menu, X } from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { LucianThemeToggle } from '@/components/lucian';
import { COMPANY_PROFILE } from '@/data/company-profile';
import type { MobileLang } from '@/lib/utils/mobile-i18n';

export interface HomeHeaderProps {
  lang: MobileLang;
  onChangeLang: (next: MobileLang) => void;
  quoteCount: number;
  onJumpContact: () => void;
}

const NAV_LINKS = [
  { href: '#about', ko: '회사소개', en: 'About' },
  { href: '#products', ko: '수출 품목', en: 'Products' },
  { href: '#process', ko: '수출 공정', en: 'Process' },
  { href: '#containers', ko: '컨테이너', en: 'Containers' },
  { href: '#markets', ko: '수출 지역', en: 'Markets' },
  { href: '#faq', ko: 'FAQ', en: 'FAQ' },
  { href: '#contact', ko: '문의하기', en: 'Contact' },
] as const;

/**
 * 온누리LD무역 공식 회사소개 홈페이지 상단 고정 헤더
 * - 한/영 전환 스위치, 라이트/다크 토글(#447), 사내 ERP 로그인(/admin) 진입 버튼 제공
 */
export function HomeHeader({
  lang,
  onChangeLang,
  quoteCount,
  onJumpContact,
}: HomeHeaderProps) {
  const isEn = lang === 'en';
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        background: 'var(--ux-glass)',
        borderColor: 'var(--ux-line)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* 브랜드 로고 */}
        <a
          href="#top"
          className="flex items-center gap-2.5 min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <OnnuriBrandMark size="md" />
          <div className="min-w-0 leading-tight">
            <div
              className="text-[14.5px] font-extrabold tracking-tight truncate"
              style={{ color: 'var(--ux-ink)' }}
            >
              {isEn ? COMPANY_PROFILE.shortEn : COMPANY_PROFILE.shortKo}
            </div>
            <div
              className="text-[10px] font-mono font-semibold tracking-[0.06em] uppercase truncate"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              {isEn ? 'TRADING CO., LTD.' : 'ONNURI LD TRADING'}
            </div>
          </div>
        </a>

        {/* 데스크톱 내비게이션 */}
        <nav
          className="hidden lg:flex items-center gap-1"
          aria-label={isEn ? 'Main Navigation' : '주요 메뉴'}
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              {isEn ? item.en : item.ko}
            </a>
          ))}
        </nav>

        {/* 우측 유틸: 언어 전환 · 테마 토글 · ERP 로그인 */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {quoteCount > 0 && (
            <button
              type="button"
              onClick={onJumpContact}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-[11.5px] font-bold cursor-pointer"
              style={{
                background: 'var(--ux-accent-soft)',
                color: 'var(--ux-accent)',
                border: '1px solid color-mix(in srgb, var(--ux-accent) 28%, transparent)',
              }}
            >
              <span>{isEn ? 'Quote' : '견적'}</span>
              <span className="font-mono">{quoteCount}</span>
            </button>
          )}

          {/* KO / EN 전환 */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg border text-[11px] font-bold h-8"
            style={{
              background: 'var(--ux-surface-2)',
              borderColor: 'var(--ux-line)',
            }}
            role="group"
            aria-label="Language switch"
          >
            <button
              type="button"
              onClick={() => onChangeLang('ko')}
              aria-pressed={lang === 'ko'}
              className="px-2 h-full rounded-[6px] transition-colors cursor-pointer"
              style={{
                background: lang === 'ko' ? 'var(--ux-surface)' : 'transparent',
                color: lang === 'ko' ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                boxShadow:
                  lang === 'ko' ? '0 1px 2px var(--ux-shadow-strong)' : 'none',
              }}
            >
              한
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              aria-pressed={lang === 'en'}
              className="px-2 h-full rounded-[6px] transition-colors cursor-pointer"
              style={{
                background: lang === 'en' ? 'var(--ux-surface)' : 'transparent',
                color: lang === 'en' ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                boxShadow:
                  lang === 'en' ? '0 1px 2px var(--ux-shadow-strong)' : 'none',
              }}
            >
              EN
            </button>
          </div>

          <LucianThemeToggle />

          {/* 사내 ERP 로그인 진입 */}
          <Link
            href="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold border transition-colors hover:opacity-85"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line-2)',
              color: 'var(--ux-ink)',
            }}
            title={isEn ? 'Staff ERP Portal Sign-In' : '사내 전용 ERP 관리자 로그인'}
          >
            <Lock className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{isEn ? 'Staff ERP' : 'ERP 로그인'}</span>
          </Link>

          {/* 모바일 햄버거 버튼 */}
          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border cursor-pointer"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line-2)',
              color: 'var(--ux-ink)',
            }}
            aria-label={mobileOpen ? '메뉴 닫기' : '메뉴 열기'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 모바일 드롭다운 메뉴 */}
      {mobileOpen && (
        <div
          className="lg:hidden border-t px-4 py-3 space-y-1"
          style={{
            background: 'var(--ux-surface)',
            borderColor: 'var(--ux-line)',
          }}
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold"
              style={{ color: 'var(--ux-ink)' }}
            >
              <span>{isEn ? item.en : item.ko}</span>
              <span className="text-[11px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                {isEn ? item.ko : item.en}
              </span>
            </a>
          ))}
          <div
            className="pt-2.5 mt-2 border-t flex items-center gap-2"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="lx-btn-primary flex-1 h-10 inline-flex items-center justify-center gap-1.5 text-xs"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isEn ? 'Staff ERP Portal (/admin)' : '사내 ERP 로그인 (/admin)'}</span>
            </Link>
            <Link
              href="/field"
              onClick={() => setMobileOpen(false)}
              className="lx-btn-ghost h-10 px-3 inline-flex items-center justify-center text-xs"
            >
              {isEn ? 'Field' : '현장 앱'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
