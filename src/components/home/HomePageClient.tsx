'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, PackageSearch, Send, X } from 'lucide-react';
import {
  LucianCtaCard,
  LucianExportMarquee,
  LucianFaqAccordion,
  LucianInquiryForm,
  LucianPhotoAccordion,
  type FaqAccordionItem,
  type HomeInquiryType,
  type PhotoAccordionPanel,
} from '@/components/lucian';
import { EXPORT_PORT_TICKER } from '@/data/company-profile';
import { useMobileLang } from '@/lib/utils/mobile-i18n';
import type {
  PublicCatalogItem,
  PublicCategorySummary,
} from '@/lib/utils/public-catalog';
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
}

/**
 * 온누리LD무역 (Onnuri LD Trading Co., Ltd.) 공식 회사소개 홈페이지 (/)
 * - 내부 ERP 스토어(BaleSyncProvider)와 완전히 분리되어 일반 방문 시 /api/state를 호출하지 않습니다.
 * - 서버에서 단가가 제거된 194종 품목 목록만 받아 바이어 견적 장바구니·엑셀 다운로드를 제공합니다.
 */
export function HomePageClient({
  items,
  categories,
  totalCount,
  majorCount,
}: HomePageClientProps) {
  const { lang, setLang, isEn } = useMobileLang();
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

  const photoPanels = useMemo<PhotoAccordionPanel[]>(
    () => [
      {
        id: 'sourcing',
        step: '01',
        title: isEn ? 'Raw Sourcing' : '원물 입고 · 보관',
        description: isEn
          ? 'Clean, dry original Korean clothing sourced nationwide and stored in our weather-protected warehouse.'
          : '대한민국 전역에서 수거된 건조·청결 원물 의류를 실내 전용 창고에 체계적으로 입고·보관합니다.',
        badge: isEn ? 'Korea Origin' : '국내 원물 확보',
        imageSrc: '/images/home/hero-warehouse.jpg',
        fallbackGradient: 'linear-gradient(155deg,#2a3140,#151922)',
        imageAlt: isEn ? 'Used clothing warehouse' : '헌옷 수출 공장 실내 창고',
        targetHref: '#about',
      },
      {
        id: 'grading',
        step: '02',
        title: isEn ? '194-Code Sorting' : '194종 정밀 선별',
        description: isEn
          ? 'Manual inspection across 7 specialized departments—strictly separating stains, tears, and seasons.'
          : '7개 전문 파트 숙련 작업자가 계절·소재·등급별로 오염·파손 의류를 배제해 정밀 선별합니다.',
        badge: isEn ? 'View 194 Codes' : '194종 품목 보기',
        imageSrc: '/images/home/sorting-line.jpg',
        fallbackGradient: 'linear-gradient(155deg,#243447,#141b26)',
        imageAlt: isEn ? 'Garment grading table' : '의류 수작업 선별 라인',
        targetHref: '#products',
      },
      {
        id: 'baling',
        step: '03',
        title: isEn ? 'Hydraulic Baling' : '유압 베일 압축',
        description: isEn
          ? 'Uniform 45–100kg waterproof PP woven bales strapped firmly with PET bands and clear oil-marker codes.'
          : '45~100kg 규격 유압 압축 후 방수 PP 마대 포장·고강도 밴딩 및 유성매직 표준 코드를 표기합니다.',
        badge: '45 · 80 · 90 · 100kg',
        imageSrc: '/images/home/bales-stack.jpg',
        fallbackGradient: 'linear-gradient(155deg,#333642,#1a1d24)',
        imageAlt: isEn ? 'Compressed clothing bales' : '압축 완료된 100kg 수출 베일',
        targetHref: '#containers',
      },
      {
        id: 'rags',
        step: '04',
        title: isEn ? 'Shoes · Bags · Rags' : '소품 · 산업용 보루',
        description: isEn
          ? 'Paired shoes, bags, household bedding (HS 6309) and absorbent white/color cotton wiping rags (HS 6310).'
          : '짝맞춤 신발·가방·침구류 소품과 선박·공장용 면 산업용 보루(HS 6310)를 함께 공급합니다.',
        badge: 'HS 6309 / 6310',
        imageSrc: '/images/home/wiping-rags.jpg',
        fallbackGradient: 'linear-gradient(155deg,#2d383c,#171e21)',
        imageAlt: isEn ? 'Cotton wiping rags and accessories' : '면 산업용 보루 및 소품 선별',
        targetHref: '#products',
      },
      {
        id: 'loading',
        step: '05',
        title: isEn ? '40ft HQ Loading' : '컨테이너 상차 · 선적',
        description: isEn
          ? 'Up to 26–28 MT high-density loading per 40ft HQ with photo/video verification and full export docs.'
          : '40ft HQ 기준 최대 28톤 고밀도 상차, 사진·영상 실시간 공유 및 CI/PL/BL 서류를 일괄 처리합니다.',
        badge: isEn ? 'Request Quote' : '선적 견적 문의',
        imageSrc: '/images/home/container-loading.jpg',
        fallbackGradient: 'linear-gradient(155deg,#1d2d44,#0d1522)',
        imageAlt: isEn ? '40ft container loading' : '40ft HQ 컨테이너 베일 상차',
        targetHref: '#contact',
      },
    ],
    [isEn]
  );

  const faqItems = useMemo<FaqAccordionItem[]>(
    () => [
      {
        id: 'moq',
        question: isEn
          ? 'What is the Minimum Order Quantity (MOQ)?'
          : '최소 주문 수량(MOQ)은 어떻게 되나요?',
        answer: isEn
          ? 'Our standard MOQ is one 20ft GP container (approx. 12–14 MT / 120–145 bales at 100kg). Most repeat buyers choose a 40ft HQ container (25–28 MT) for the lowest ocean freight cost per kilogram.'
          : '기본 최소 주문 단위는 20ft GP 컨테이너 1대(약 12~14톤, 100kg 기준 120~145베일)입니다. kg당 해상운임 효율이 가장 높은 40ft HQ 컨테이너(25~28톤)를 가장 많이 이용하십니다.',
      },
      {
        id: 'mix',
        question: isEn
          ? 'Can we mix multiple items and categories in one container?'
          : '한 컨테이너에 여러 품목을 섞어서(Mix Loading) 주문할 수 있나요?',
        answer: isEn
          ? 'Yes. You can freely combine items from our 194 standardized export codes across pants, tops, kids wear, sweaters, jackets, shoes/bags, and wiping rags according to your local season and demand. Use the [Quote] button in our catalog above to send your exact list.'
          : '네, 가능합니다. 바지·아동·상의·스웨터·자켓·소품·보루 194종 중에서 현지 계절과 판매 수요에 맞춰 자유롭게 믹스 구성하실 수 있습니다. 위 카탈로그에서 원하는 품목의 [견적 담기]를 눌러 한 번에 문의해 주세요.',
      },
      {
        id: 'weight',
        question: isEn
          ? 'What bale weights and custom markings do you offer?'
          : '베일 중량 규격과 바이어 맞춤 마킹이 가능한가요?',
        answer: isEn
          ? 'Standard export bales are packed at 45kg, 50kg, 70kg, 80kg, 90kg, or 100kg depending on the item. Shoes and paired accessories can be packed in 20–25kg sacks. Custom shipping marks on woven PP bags are supported upon request.'
          : '품목에 따라 45kg, 50kg, 70kg, 80kg, 90kg, 100kg 규격으로 압축하며, 바이어 요청 시 마대 중량 조정 및 전용 Shipping Mark 표기·투명/불투명 PP 마대 선택이 가능합니다.',
      },
      {
        id: 'payment',
        question: isEn
          ? 'What are the trade terms, payment methods, and lead time?'
          : '결제 조건, 무역 조건 및 선적 소요 기간은 어떻게 되나요?',
        answer: isEn
          ? 'We support FOB Incheon/Busan and CIF destination ports. Standard payment is T/T (deposit upon order confirmation, balance prior to loading or against B/L copy per contract). Typical preparation takes 7–14 days depending on item mix.'
          : 'FOB 인천/부산 및 CIF 도착항 조건을 모두 지원합니다. 결제는 T/T(계약금 후 선적 전 잔금 또는 B/L 사본 결제 협의)가 기본이며, 컨테이너 품목 구성에 따라 통상 7~14일 내 상차·출고됩니다.',
      },
      {
        id: 'inspect',
        question: isEn
          ? 'Can we visit the factory or inspect bales before shipment?'
          : '선적 전 공장 방문 검수나 상차 사진·영상 확인이 가능한가요?',
        answer: isEn
          ? 'Absolutely. Overseas buyers are welcome to visit our factory by appointment to inspect sorting lines and open sample bales. For remote buyers, we provide detailed sorting/baling photos, real-time loading videos, and seal numbers.'
          : '물론입니다. 사전 예약 시 언제든 선별 공장을 방문해 실제 선별 라인과 샘플 베일을 직접 검수하실 수 있습니다. 원격 바이어에게는 선별·압축·상차 전 과정의 사진/영상과 컨테이너 씰(Seal) 번호를 투명하게 공유합니다.',
      },
      {
        id: 'supply',
        question: isEn
          ? 'Do you also buy bulk original clothing in South Korea?'
          : '국내 헌옷 수거업체·매장 재고 의류 대량 매입도 진행하나요?',
        answer: isEn
          ? 'Yes. We continuously purchase clean, dry bulk used clothing, store deadstock, shoes/bags, and cotton rag materials across Korea. Switch to the [Korea Supply] tab in the inquiry form below with your region and estimated tonnage.'
          : '네, 전국 헌옷 수거업체·자원업체·의류 매장 이월/재고 원물의 단발 및 정기 대량 매입을 상시 진행하고 있습니다. 아래 문의 폼에서 [국내 원물 매입] 탭을 선택해 지역과 예상 물량을 남겨주세요.',
      },
    ],
    [isEn]
  );

  return (
    <div
      id="top"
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
              src="/images/home/hero-warehouse.jpg"
              alt={
                isEn
                  ? 'Onnuri LD Trading Korean used clothing export warehouse'
                  : '온누리LD무역 헌옷 수출 선별 및 베일 적재 공장'
              }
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
                <span>
                  {isEn
                    ? 'KOREA EXPORTER · HS 6309 / 6310'
                    : 'KOREA EXPORTER · HS 6309 / 6310'}
                </span>
              </span>

              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight leading-[1.12] text-white">
                {isEn ? (
                  <>
                    Trusted Korean
                    <br />
                    Used Clothing &amp;
                    <br />
                    <span style={{ color: '#f1d7bc' }}>Bale Export Partner</span>
                  </>
                ) : (
                  <>
                    대한민국에서 선별해
                    <br />
                    전 세계로 선적하는
                    <br />
                    <span style={{ color: '#f1d7bc' }}>헌옷 수출 전문 파트너</span>
                  </>
                )}
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-slate-200/90 max-w-xl">
                {isEn
                  ? 'Onnuri LD Trading grades clean Korean second-hand apparel, paired shoes, bags, and industrial wiping rags into 194 standardized export codes—backed by real-time in-house ERP bale verification for accurate 20ft & 40ft HQ shipments.'
                  : '온누리엘디 무역(Onnuri LD Trading)은 7대 표준 카테고리 · 194종 정밀 선별과 고압 유압 압축, 자체 실시간 ERP 베일 검수 시스템을 통해 전 세계 바이어에게 오차 없는 정량·정품 컨테이너를 직수출합니다.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToContact('EXPORT')}
                  className="onnuri-hero-btn-primary cursor-pointer"
                >
                  <span>
                    {isEn ? 'Request Container Quote' : '수출 견적 · 매입 문의'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a href="#products" className="onnuri-hero-btn-ghost">
                  <PackageSearch className="w-4 h-4 text-[#f1d7bc]" />
                  <span>
                    {isEn
                      ? `Browse ${totalCount} Product Codes`
                      : `${totalCount}종 수출 품목 보기`}
                  </span>
                </a>
              </div>
            </div>

            {/* 하단 4대 실제 규격 스트립 */}
            <div
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-6 border-t tabular-nums"
              style={{ borderColor: 'rgba(241, 215, 188, 0.2)' }}
            >
              {[
                {
                  val: `7 · ${totalCount}`,
                  ko: '표준 카테고리 · 선별 품목',
                  en: 'Categories · Bale Codes',
                },
                {
                  val: '45–100 kg',
                  ko: '고압 유압 압축 베일 규격',
                  en: 'Hydraulic Compressed Bales',
                },
                {
                  val: '25–28 MT',
                  ko: '40ft HQ 최대 적재 중량',
                  en: 'Max Payload / 40ft HQ',
                },
                {
                  val: '100% ERP',
                  ko: '베일 단위 실시간 오차 검증',
                  en: 'Verified Bale Ledger',
                },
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
                    {isEn ? st.en : st.ko}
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
            caption={
              isEn
                ? 'Active Destination Ports · Direct Ocean Freight from Incheon & Busan, Korea'
                : '인천항 · 부산항 직수출 주요 도착 항구 (마우스를 올리면 잠시 멈춥니다)'
            }
            items={EXPORT_PORT_TICKER}
            ariaLabel={isEn ? 'Major Export Destination Ports' : '주요 수출 항구 목록'}
          />
        </div>

        {/* 4. 회사소개 & 품질 등급 기준 */}
        <HomeAboutSection lang={lang} />

        {/* 5. 현장 5단계 포토 스트립 (Lucian #389) */}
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
                <span className="onnuri-section-eyebrow">
                  {isEn ? 'INSIDE OUR FACILITY' : 'FACILITY · 현장 공정 둘러보기'}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {isEn
                    ? 'From Raw Collection to Sealed Container'
                    : '입고부터 압축·선적까지 한눈에 보는 공정'}
                </h2>
              </div>
              <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                {isEn
                  ? 'Hover, tap, or use ←/→ keys to expand each stage'
                  : '사진 띠에 마우스를 올리거나 눌러 단계별 사진을 펼쳐보세요'}
              </p>
            </div>

            <LucianPhotoAccordion
              panels={photoPanels}
              ariaLabel={
                isEn ? 'Factory sorting & loading gallery' : '공장 선별 및 선적 공정 갤러리'
              }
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
                {isEn ? 'FREQUENTLY ASKED QUESTIONS' : 'FAQ · 자주 묻는 질문'}
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                {isEn
                  ? 'Everything Buyers & Suppliers Ask'
                  : '바이어 · 거래처 주요 문의 안내'}
              </h2>
              <p className="text-sm" style={{ color: 'var(--ux-ink-2)' }}>
                {isEn
                  ? 'Minimum orders, mixed containers, payment terms, factory visits, and bulk Korean supply.'
                  : '최소 주문량, 믹스 컨테이너, 결제 조건, 공장 검수 및 국내 대량 매입 안내입니다.'}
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
              <span className="onnuri-section-eyebrow">
                {isEn ? 'CONTACT & QUOTATION' : 'CONTACT · 견적 및 매입 문의'}
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                {isEn
                  ? 'Request Your Custom Container Quote'
                  : '수출 견적 · 국내 원물 매입 문의하기'}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                {isEn
                  ? 'Choose your inquiry category below. Messages go straight into our office ERP inbox for rapid follow-up.'
                  : '해외 바이어 컨테이너 견적, 국내 수거업체·매장 재고 매입, 공장 방문 예약을 유형별로 간편하게 접수하세요.'}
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
              eyebrow={
                isEn
                  ? 'READY TO SHIP FROM KOREA'
                  : 'GLOBAL EXPORT PARTNER · ONNURI LD TRADING'
              }
              headline={
                isEn
                  ? 'Looking for a reliable long-term Korean bale exporter?'
                  : '믿고 오래 거래할 한국 헌옷 수출 파트너를 찾으시나요?'
              }
              description={
                isEn
                  ? 'Start with a customized packing list tailored to your country and season—with verified weights and live ERP traceability.'
                  : '국가별 인기 품목 비율 제안부터 20ft·40ft HQ 믹스 선적까지, 온누리LD무역이 처음부터 끝까지 책임지고 함께합니다.'
              }
              primaryLabel={
                isEn ? 'Get FOB / CIF Quote' : '맞춤 컨테이너 견적 요청'
              }
              onPrimaryClick={() => jumpToContact('EXPORT')}
              secondaryLabel={
                isEn ? 'Staff ERP Portal →' : '사내 ERP 로그인 →'
              }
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
          aria-label={isEn ? 'Selected quote items bar' : '선택한 견적 품목'}
        >
          <span className="font-bold whitespace-nowrap">
            {isEn ? 'Selected:' : '견적 품목'}{' '}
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
            <span>{isEn ? 'Attach & Inquire' : '문의 폼으로 이동'}</span>
          </button>
          <button
            type="button"
            onClick={clearQuoteCodes}
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            aria-label={isEn ? 'Clear selected items' : '선택 비우기'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
