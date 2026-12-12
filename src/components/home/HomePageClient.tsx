'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, PackageSearch, Send, X } from 'lucide-react';
import {
  LucianCtaCard,
  LucianExportMarquee,
  LucianFaqAccordion,
  LucianInquiryForm,
  LucianLiveChatWidget,
  LucianPhotoAccordion,
  type FaqAccordionItem,
  type HomeInquiryType,
  type PhotoAccordionPanel,
} from '@/components/lucian';
import { EXPORT_PORT_TICKER } from '@/data/company-profile';
import { HOME_TRANSLATIONS } from '@/data/home-translations';
import { useHomeLang } from '@/lib/utils/home-i18n';
import type {
  PublicCatalogItem,
  PublicCategorySummary,
} from '@/lib/utils/public-catalog';
import type { HomePanelMediaMap } from '@/lib/server/home-media';
import { HomeHeader } from './HomeHeader';
import { HomeProductCatalog } from './HomeProductCatalog';
import {
  HomeAboutSection,
  HomeContactInfoCard,
  HomeContainerSection,
  HomeFooter,
  HomeMarketsSection,
  HomeProcessSection,
} from './HomeSections';
import './home.css';

export interface HomePageClientProps {
  items: PublicCatalogItem[];
  categories: PublicCategorySummary[];
  totalCount: number;
  majorCount: number;
  panelMedia: HomePanelMediaMap;
}

/**
 * 온누리LD무역 (Onnuri LD Trading Co., Ltd.) 공식 회사소개 홈페이지 (/)
 * - 4개국어(한국어 KO · 영어 EN · 스페인어 ES · 태국어 TH) 지원 및 ?lang= 직링크/자동감지 지원
 * - 내부 ERP 스토어(BaleSyncProvider)와 완전히 분리되어 일반 방문 시 /api/state를 호출하지 않습니다.
 * - 서버에서 단가가 제거된 194종 품목 목록만 받아 바이어 견적 장바구니·엑셀 다운로드를 제공합니다.
 */
export function HomePageClient({
  items,
  categories,
  totalCount,
  majorCount,
  panelMedia,
}: HomePageClientProps) {
  const { lang, setLang } = useHomeLang();
  const tr = HOME_TRANSLATIONS[lang];

  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [preferredInquiryType, setPreferredInquiryType] =
    useState<HomeInquiryType>('EXPORT');
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [contactInView, setContactInView] = useState(false);
  const contactSectionRef = useRef<HTMLElement>(null);

  // 문의 폼(#contact)이 화면에 보일 때는 하단 부유 견적 바를 숨겨 제출 버튼과 겹치지 않도록 함
  useEffect(() => {
    const el = contactSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        setContactInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const toggleQuoteCode = useCallback((code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }, []);

  const removeQuoteCode = useCallback((code: string) => {
    setSelectedCodes((prev) => prev.filter((c) => c !== code));
  }, []);

  const clearQuoteCodes = useCallback(() => {
    setSelectedCodes([]);
  }, []);

  const jumpToContact = useCallback((type?: HomeInquiryType) => {
    if (type) setPreferredInquiryType(type);
    const el = document.getElementById('contact');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const photoPanels = useMemo<PhotoAccordionPanel[]>(() => {
    const p = tr.facility.panels;
    return [
      {
        id: 'sourcing',
        step: '01',
        title: p.sourcing.title,
        description: p.sourcing.desc,
        badge: p.sourcing.badge,
        imageSrc: panelMedia.sourcing.posterSrc,
        videoSrc: panelMedia.sourcing.videoMp4,
        videoWebmSrc: panelMedia.sourcing.videoWebm,
        fallbackGradient: 'linear-gradient(155deg,#2a3140,#151922)',
        imageAlt: p.sourcing.alt,
        targetHref: '#about',
      },
      {
        id: 'grading',
        step: '02',
        title: p.grading.title,
        description: p.grading.desc,
        badge: p.grading.badge,
        imageSrc: panelMedia.grading.posterSrc,
        videoSrc: panelMedia.grading.videoMp4,
        videoWebmSrc: panelMedia.grading.videoWebm,
        fallbackGradient: 'linear-gradient(155deg,#243447,#141b26)',
        imageAlt: p.grading.alt,
        targetHref: '#products',
      },
      {
        id: 'baling',
        step: '03',
        title: p.baling.title,
        description: p.baling.desc,
        badge: p.baling.badge,
        imageSrc: panelMedia.baling.posterSrc,
        videoSrc: panelMedia.baling.videoMp4,
        videoWebmSrc: panelMedia.baling.videoWebm,
        fallbackGradient: 'linear-gradient(155deg,#333642,#1a1d24)',
        imageAlt: p.baling.alt,
        targetHref: '#containers',
      },
      {
        id: 'loading',
        step: '04',
        title: p.loading.title,
        description: p.loading.desc,
        badge: p.loading.badge,
        imageSrc: panelMedia.loading.posterSrc,
        videoSrc: panelMedia.loading.videoMp4,
        videoWebmSrc: panelMedia.loading.videoWebm,
        fallbackGradient: 'linear-gradient(155deg,#1d2d44,#0d1522)',
        imageAlt: p.loading.alt,
        targetHref: '#contact',
      },
    ];
  }, [panelMedia, tr.facility.panels]);

  const faqItems = useMemo<FaqAccordionItem[]>(() => tr.faq.items, [tr.faq.items]);

  return (
    <div
      id="top"
      data-lang={lang}
      className="onnuri-home min-h-screen flex flex-col"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {/* 1. 상단 고정 헤더 */}
      <HomeHeader
        lang={lang}
        onChangeLang={setLang}
        quoteCount={selectedCodes.length}
        onJumpContact={() => jumpToContact('EXPORT')}
      />

      <main className="flex-1">
        {/* 2. 풀블리드 히어로 */}
        <section className="onnuri-hero">
          {!heroImgErr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/images/home/hero-warehouse.jpg?v=2"
              alt={tr.hero.imgAlt}
              className="onnuri-hero-bg"
              onError={() => setHeroImgErr(true)}
            />
          )}
          <div className="onnuri-hero-scrim" aria-hidden="true" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-14 sm:pt-24 sm:pb-20 lg:pt-28 lg:pb-24 space-y-12">
            <div className="max-w-2xl space-y-6">
              <span className="onnuri-gold-pill">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: '#f1d7bc' }}
                />
                <span>{tr.hero.pill}</span>
              </span>

              <h1
                className={`font-black tracking-tight text-white ${
                  lang === 'th'
                    ? 'text-3xl sm:text-5xl lg:text-[48px] leading-[1.24]'
                    : lang === 'es'
                      ? 'text-3xl sm:text-5xl lg:text-[50px] leading-[1.14]'
                      : 'text-3xl sm:text-5xl lg:text-[54px] leading-[1.12]'
                }`}
              >
                {tr.hero.line1}
                <br />
                {tr.hero.line2}
                <br />
                <span style={{ color: '#f1d7bc' }}>{tr.hero.line3Gold}</span>
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-slate-200/90 max-w-xl">
                {tr.hero.desc}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToContact('EXPORT')}
                  className="onnuri-hero-btn-primary cursor-pointer"
                >
                  <span>{tr.hero.ctaPrimary}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <a href="#products" className="onnuri-hero-btn-ghost">
                  <PackageSearch className="w-4 h-4 text-[#f1d7bc] shrink-0" />
                  <span>{tr.hero.ctaSecondary(totalCount)}</span>
                </a>
              </div>
            </div>

            {/* 하단 4대 실제 규격 스트립 */}
            <div
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-6 border-t tabular-nums"
              style={{ borderColor: 'rgba(241, 215, 188, 0.2)' }}
            >
              {[
                { val: `7 · ${totalCount}`, label: tr.hero.stats.categories },
                { val: '45–100 kg', label: tr.hero.stats.weights },
                { val: '25–28 MT', label: tr.hero.stats.payload },
                { val: '100% ERP', label: tr.hero.stats.erp },
              ].map((st) => (
                <div
                  key={st.val}
                  className="rounded-xl px-4 py-3.5 backdrop-blur-md"
                  style={{
                    background: 'rgba(18, 22, 33, 0.62)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <div
                    className="font-mono text-lg sm:text-2xl font-black tracking-tight"
                    style={{ color: '#f1d7bc' }}
                  >
                    {st.val}
                  </div>
                  <div className="text-[11.5px] sm:text-xs font-medium text-slate-300 mt-0.5">
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. 글로벌 수출 항구 마퀴 (Lucian #421) */}
        <div
          className="border-b"
          style={{
            background: 'var(--ux-surface)',
            borderColor: 'var(--ux-line)',
          }}
        >
          <LucianExportMarquee
            caption={tr.marquee.caption}
            items={EXPORT_PORT_TICKER}
            ariaLabel={tr.marquee.aria}
          />
        </div>

        {/* 4. 회사소개 & 품질 등급 기준 */}
        <HomeAboutSection lang={lang} />

        {/* 5. 실제 공장 현장 4단계 영상 스트립 (Lucian #389 · 5:4 가로 풀폭) */}
        <section
          className="py-14 sm:py-20 border-t"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-2">
                <span className="onnuri-section-eyebrow">{tr.facility.eyebrow}</span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {tr.facility.title}
                </h2>
              </div>
              <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                {tr.facility.hint}
              </p>
            </div>

            <LucianPhotoAccordion
              panels={photoPanels}
              ariaLabel={tr.facility.aria}
              onSelectPanelCta={(panel) => {
                if (!panel.targetHref) return;
                const el = document.querySelector(panel.targetHref);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          </div>
        </section>

        {/* 6. 194종 공개 수출 품목 카탈로그 (단가 비노출) */}
        <HomeProductCatalog
          lang={lang}
          items={items}
          categories={categories}
          majorCount={majorCount}
          selectedCodes={selectedCodes}
          onToggleCode={toggleQuoteCode}
          onJumpContact={() => jumpToContact('EXPORT')}
        />

        {/* 7. 수출 진행 절차 6단계 + ERP 신뢰 배너 */}
        <HomeProcessSection lang={lang} />

        {/* 8. 베일 포장 & 컨테이너 적재 규격 */}
        <HomeContainerSection lang={lang} />

        {/* 9. 주요 수출 권역 */}
        <HomeMarketsSection lang={lang} />

        {/* 10. 자주 묻는 질문 FAQ (Lucian #424) */}
        <section
          id="faq"
          className="onnuri-anchor py-16 sm:py-24 border-t"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2.5">
              <span className="onnuri-section-eyebrow justify-center">
                {tr.faq.eyebrow}
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                {tr.faq.title}
              </h2>
              <p className="text-sm" style={{ color: 'var(--ux-ink-2)' }}>
                {tr.faq.desc}
              </p>
            </div>

            <LucianFaqAccordion items={faqItems} defaultOpenIndex={0} />
          </div>
        </section>

        {/* 11. 문의 폼 (Lucian #295) & 직통 연락처 */}
        <section
          id="contact"
          ref={contactSectionRef}
          className="onnuri-anchor py-16 sm:py-24 border-t"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="space-y-2.5 max-w-2xl">
              <span className="onnuri-section-eyebrow">{tr.contact.eyebrow}</span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                {tr.contact.title}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                {tr.contact.desc}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7">
                <LucianInquiryForm
                  lang={lang}
                  selectedCodes={selectedCodes}
                  onRemoveCode={removeQuoteCode}
                  onClearCodes={clearQuoteCodes}
                  preferredType={preferredInquiryType}
                />
              </div>
              <div className="lg:col-span-5">
                <HomeContactInfoCard lang={lang} />
              </div>
            </div>
          </div>
        </section>

        {/* 12. 하단 CTA 카드 (Lucian #425) */}
        <section className="pb-16 sm:pb-24 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto">
            <LucianCtaCard
              eyebrow={tr.cta.eyebrow}
              headline={tr.cta.headline}
              description={tr.cta.desc}
              primaryLabel={tr.cta.primary}
              onPrimaryClick={() => jumpToContact('EXPORT')}
              secondaryLabel={tr.cta.secondary}
              secondaryHref="/admin"
            />
          </div>
        </section>
      </main>

      {/* 푸터 */}
      <HomeFooter lang={lang} />

      {/* 카탈로그 품목 선택 시 하단 부유 견적 바 (#contact 영역 진입 시 자동 숨김) */}
      {selectedCodes.length > 0 && !contactInView && (
        <div
          className="onnuri-quote-dock flex items-center gap-3 text-xs"
          role="region"
          aria-label={tr.dock.aria}
        >
          <span className="font-bold whitespace-nowrap">
            {tr.dock.selected}{' '}
            <strong className="font-mono text-[#f1d7bc]">
              {selectedCodes.length}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => jumpToContact('EXPORT')}
            className="h-8 px-3.5 rounded-full font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{ background: '#f1d7bc', color: '#181a22' }}
          >
            <Send className="w-3 h-3" />
            <span>{tr.dock.cta}</span>
          </button>
          <button
            type="button"
            onClick={clearQuoteCodes}
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            aria-label={tr.dock.clearAria}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* 우측 하단 실시간 자동 번역 상담 채팅 위젯 (Lucian #215) */}
      <LucianLiveChatWidget
        lang={lang}
        selectedCodes={selectedCodes}
        onJumpContactForm={() => jumpToContact('EXPORT')}
      />
    </div>
  );
}
