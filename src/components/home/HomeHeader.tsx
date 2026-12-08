'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, Menu, X } from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { LucianThemeToggle } from '@/components/lucian';
import { HOME_TRANSLATIONS } from '@/data/home-translations';
import { HOME_LANG_OPTIONS, type HomeLang } from '@/lib/utils/home-i18n';

export interface HomeHeaderProps {
  lang: HomeLang;
  onChangeLang: (next: HomeLang) => void;
  quoteCount: number;
  onJumpContact: () => void;
}

/**
 * 온누리LD무역 공식 회사소개 홈페이지 상단 고정 헤더
 * - 항상 펼쳐진 4개국어 인라인 분할 버튼(한 | EN | ES | ไทย, 모바일 TH)으로
 *   해외 바이어가 클릭 한 번에 언어를 바로 전환할 수 있습니다.
 */
export function HomeHeader({
  lang,
  onChangeLang,
  quoteCount,
  onJumpContact,
}: HomeHeaderProps) {
  const t = HOME_TRANSLATIONS[lang].header;
  const enNav = HOME_TRANSLATIONS.en.header.nav;
  const koNav = HOME_TRANSLATIONS.ko.header.nav;
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '#about', label: t.nav.about, sub: lang === 'en' ? koNav.about : enNav.about },
    { href: '#products', label: t.nav.products, sub: lang === 'en' ? koNav.products : enNav.products },
    { href: '#process', label: t.nav.process, sub: lang === 'en' ? koNav.process : enNav.process },
    { href: '#containers', label: t.nav.containers, sub: lang === 'en' ? koNav.containers : enNav.containers },
    { href: '#markets', label: t.nav.markets, sub: lang === 'en' ? koNav.markets : enNav.markets },
    { href: '#faq', label: t.nav.faq, sub: 'FAQ' },
    { href: '#contact', label: t.nav.contact, sub: lang === 'en' ? koNav.contact : enNav.contact },
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        background: 'var(--ux-glass)',
        borderColor: 'var(--ux-line)',
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* 브랜드 로고 */}
        <a
          href="#top"
          className="flex items-center gap-2 min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <OnnuriBrandMark size="md" />
          <div className="min-w-0 leading-tight">
            <div
              className="text-[13px] sm:text-[14.5px] font-extrabold tracking-tight truncate"
              style={{ color: 'var(--ux-ink)' }}
            >
              {t.brandName}
            </div>
            <div
              className="hidden sm:block text-[9.5px] xl:text-[10px] font-mono font-semibold tracking-[0.05em] uppercase truncate"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              {t.brandSub}
            </div>
          </div>
        </a>

        {/* 데스크톱 내비게이션 (펼쳐진 4개국어 버튼과 함께 1024px~1440px 한 줄 유지) */}
        <nav
          className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0"
          aria-label={t.navAria}
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-1.5 xl:px-2.5 py-1.5 rounded-lg text-[11.5px] xl:text-[13px] font-semibold whitespace-nowrap transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* 우측 유틸: 견적 배지 · 펼쳐진 4개국어 버튼 · 테마 토글 · ERP 로그인 */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {quoteCount > 0 && (
            <button
              type="button"
              onClick={onJumpContact}
              className="hidden md:inline-flex items-center gap-1 h-8 px-2 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap"
              style={{
                background: 'var(--ux-accent-soft)',
                color: 'var(--ux-accent)',
                border: '1px solid color-mix(in srgb, var(--ux-accent) 28%, transparent)',
              }}
            >
              <span>{t.quoteBadge}</span>
              <span className="font-mono">{quoteCount}</span>
            </button>
          )}

          {/* 항상 펼쳐진 4개국어 분할 버튼: 한 | EN | ES | ไทย (모바일: 한 | EN | ES | TH) */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg border h-7 sm:h-8 text-[10px] sm:text-[11px] font-bold shrink-0"
            style={{
              background: 'var(--ux-surface-2)',
              borderColor: 'var(--ux-line)',
            }}
            role="group"
            aria-label={t.langLabel}
          >
            {HOME_LANG_OPTIONS.map((opt) => {
              const active = opt.code === lang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLang(opt.code)}
                  aria-pressed={active}
                  title={`${opt.nativeLabel} (${opt.shortLabel})`}
                  className="px-1.5 sm:px-2 h-full rounded-[6px] transition-all cursor-pointer whitespace-nowrap leading-none"
                  style={{
                    background: active ? 'var(--ux-surface)' : 'transparent',
                    color: active ? 'var(--gold)' : 'var(--ux-ink-3)',
                    boxShadow: active
                      ? '0 1px 2px var(--ux-shadow-strong)'
                      : 'none',
                    border: active
                      ? '1px solid color-mix(in srgb, var(--gold) 38%, transparent)'
                      : '1px solid transparent',
                  }}
                >
                  <span className="sm:hidden">{opt.compactLabel}</span>
                  <span className="hidden sm:inline">{opt.pillLabel}</span>
                </button>
              );
            })}
          </div>

          <LucianThemeToggle />

          {/* 사내 ERP 로그인 진입 */}
          <Link
            href="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2 xl:px-3 rounded-lg text-[11.5px] xl:text-xs font-bold border transition-colors hover:opacity-85 whitespace-nowrap"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line-2)',
              color: 'var(--ux-ink)',
            }}
            title={t.erpTitle}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gold)' }} />
            <span className="hidden xl:inline">{t.erpBtn}</span>
            <span className="xl:hidden">ERP</span>
          </Link>

          {/* 모바일 햄버거 버튼 */}
          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border cursor-pointer shrink-0"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line-2)',
              color: 'var(--ux-ink)',
            }}
            aria-label={mobileOpen ? t.menuClose : t.menuOpen}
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
          {/* 모바일 4개국어 국기 선택 바 */}
          <div
            className="grid grid-cols-4 gap-1.5 pb-2.5 mb-1.5 border-b"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            {HOME_LANG_OPTIONS.map((opt) => {
              const active = opt.code === lang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLang(opt.code)}
                  aria-pressed={active}
                  className="h-9 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer border"
                  style={{
                    background: active ? 'var(--gold-soft)' : 'var(--ux-surface-2)',
                    borderColor: active ? 'var(--gold)' : 'var(--ux-line)',
                    color: active ? 'var(--gold)' : 'var(--ux-ink-2)',
                  }}
                >
                  <span aria-hidden="true">{opt.flag}</span>
                  <span>{opt.nativeLabel === '한국어' ? '한국어' : opt.pillLabel}</span>
                </button>
              );
            })}
          </div>

          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold"
              style={{ color: 'var(--ux-ink)' }}
            >
              <span>{item.label}</span>
              <span className="text-[11px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                {item.sub}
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
              <span>{t.erpMobile}</span>
            </Link>
            <Link
              href="/field"
              onClick={() => setMobileOpen(false)}
              className="lx-btn-ghost h-10 px-3 inline-flex items-center justify-center text-xs"
            >
              {t.fieldMobile}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
