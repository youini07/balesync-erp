'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowUpRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Container,
  Cpu,
  Download,
  FileCheck2,
  Globe2,
  Layers,
  Lock,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  Scale,
  ShieldCheck,
  Ship,
  Smartphone,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { COMPANY_PROFILE, EXPORT_MARKETS } from '@/data/company-profile';
import type { MobileLang } from '@/lib/utils/mobile-i18n';

interface SectionLangProps {
  lang: MobileLang;
}

/** 4. 회사소개 & 품질 등급 기준 섹션 */
export function HomeAboutSection({ lang }: SectionLangProps) {
  const isEn = lang === 'en';
  const [imgErr, setImgErr] = useState(false);

  const grades = [
    {
      tier: 'CREAM / VIP',
      ko: '특A급 · 빈티지',
      en: 'Top Boutiques & Trendy Vintage',
      descKo: '사용감이 거의 없고 최신 한국 패션 트렌드에 부합하는 최상급 선별 의류 (새상품·택 포함 비중 높음).',
      descEn: 'Like-new, minimal wear, fashionable Korean styles ideal for retail & vintage boutiques.',
      tone: '#d7bc9f',
    },
    {
      tier: 'GRADE A',
      ko: 'A급 · 정품 주력',
      en: 'Clean Everyday Export Standard',
      descKo: '오염·찢김·보풀·지퍼 불량 없이 세탁·수선 없이 현지 매장에서 즉시 판매 가능한 수출 표준 등급.',
      descEn: 'No stains, tears, or defects. Clean, wearable garments ready for direct wholesale resale.',
      tone: '#10b981',
    },
    {
      tier: 'GRADE B',
      ko: 'B급 · 실속형',
      en: 'Value Volume Wholesale',
      descKo: '착용에는 문제 없으나 경미한 사용감이 있는 합리적 단가의 대량 공급 등급 (신흥시장 수요 높음).',
      descEn: 'Lightly worn garments priced competitively for high-volume developing markets.',
      tone: '#3b82f6',
    },
    {
      tier: 'WIPING RAGS',
      ko: '산업용 보루 (HS 6310)',
      en: 'Cotton Industrial Cleaning Cloths',
      descKo: '선박·기계·인쇄·정비 공장용 백색/칼라 면보루 및 재활용 텍스타일 닦이걸레 규격 압축 공급.',
      descEn: 'Absorbent white & colored recycled cotton rags compressed for marine, factory & workshop use.',
      tone: '#64748b',
    },
  ];

  const profileRows = [
    {
      label: isEn ? 'Company Name' : '회사명',
      val: isEn
        ? COMPANY_PROFILE.nameEn
        : `${COMPANY_PROFILE.nameKo} (${COMPANY_PROFILE.nameEn})`,
    },
    {
      label: isEn ? 'Core Business' : '주요 사업',
      val: isEn ? COMPANY_PROFILE.businessTypeEn : COMPANY_PROFILE.businessTypeKo,
    },
    {
      label: 'HS Codes',
      val: COMPANY_PROFILE.hsCodes,
    },
    {
      label: isEn ? 'Loading Ports' : '수출 선적항',
      val: isEn ? COMPANY_PROFILE.portsEn : COMPANY_PROFILE.portsKo,
    },
    {
      label: isEn ? 'Bale Weights' : '표준 베일 중량',
      val: '45 / 50 / 70 / 80 / 90 / 100 kg (Custom Available)',
    },
    {
      label: isEn ? 'Factory Location' : '공장 소재지',
      val: isEn ? COMPANY_PROFILE.addressEn : COMPANY_PROFILE.addressKo,
    },
  ];

  return (
    <section
      id="about"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        {/* 상단 2컬럼 회사소개 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="onnuri-section-eyebrow">
              {isEn ? 'ABOUT ONNURI LD TRADING' : 'ABOUT US · 회사소개'}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {isEn ? (
                <>
                  Korean Fashion Quality,
                  <br />
                  Sorted &amp; Tracked by the Bale
                </>
              ) : (
                <>
                  깨끗한 한국 의류에
                  <br />
                  정확한 선별과 시스템을 더합니다
                </>
              )}
            </h2>
            <p
              className="text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              {isEn
                ? 'Onnuri LD Trading Co., Ltd. sources quality original used clothing across South Korea and grades every piece strictly across 7 departments and 194 standardized export codes. Unlike conventional warehouses relying on handwritten tallies, our in-house BaleSync ERP records every compressed bale in real time—ensuring accurate container weights, consistent grading, and clear export documents for long-term global partners.'
                : '온누리엘디 무역은 대한민국 전역에서 수거된 양질의 원물 의류를 7개 전문 파트 · 194개 표준 품목으로 정밀 선별해 전 세계로 직수출하는 전문 무역기업입니다. 종이 장부에 의존하던 기존 방식에서 벗어나 자체 개발 통합 ERP로 베일 1개 단위까지 실시간 계수·검증하여, 바이어가 신뢰할 수 있는 정량·정품 컨테이너와 투명한 선적 서류를 제공합니다.'}
            </p>

            {/* 핵심 강점 3가지 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {[
                {
                  icon: ShieldCheck,
                  ko: '3단계 품질 검수',
                  en: '3-Step QC Grading',
                  subKo: '오염·파손 원천 배제',
                  subEn: 'Zero wet / torn goods',
                },
                {
                  icon: Cpu,
                  ko: '실시간 ERP 검수',
                  en: 'Real-Time ERP',
                  subKo: '압축기·전산 오차 0건',
                  subEn: 'Press-to-stock verified',
                },
                {
                  icon: Ship,
                  ko: '신속한 직선적',
                  en: 'Direct Port Loading',
                  subKo: '인천·부산항 상시 출항',
                  subEn: 'Incheon & Busan FOB/CIF',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.en} className="lx-sub rounded-xl p-3.5 space-y-1">
                    <Icon className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                    <div className="text-xs font-extrabold">
                      {isEn ? feat.en : feat.ko}
                    </div>
                    <div
                      className="text-[11px]"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      {isEn ? feat.subEn : feat.subKo}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="onnuri-photo-frame aspect-[4/3]">
              {!imgErr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/home/sorting-line.jpg?v=2"
                  alt={
                    isEn
                      ? 'Garment sorting and quality control station'
                      : '온누리LD무역 의류 선별 및 품질 검수 라인'
                  }
                  onError={() => setImgErr(true)}
                />
              )}
              <div
                className="absolute bottom-3 left-3 right-3 px-3.5 py-2.5 rounded-xl backdrop-blur-md flex items-center justify-between gap-2 text-white text-xs"
                style={{
                  background: 'rgba(15, 20, 30, 0.72)',
                  border: '1px solid rgba(241, 215, 188, 0.28)',
                }}
              >
                <span className="font-semibold">
                  {isEn
                    ? 'Manual Category-by-Category Grading Line'
                    : '숙련 작업자 수작업 7대 파트 정밀 선별'}
                </span>
                <span className="font-mono text-[11px] text-[#f1d7bc] shrink-0">
                  194 CODES
                </span>
              </div>
            </div>

            {/* 회사 개요표 */}
            <div className="lx-card overflow-hidden">
              <dl
                className="divide-y text-xs"
                style={{ borderColor: 'var(--ux-line)' }}
              >
                {profileRows.map((row) => (
                  <div
                    key={row.label}
                    className="px-4 py-2.5 grid grid-cols-12 gap-2 items-baseline"
                  >
                    <dt
                      className="col-span-4 font-bold"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      {row.label}
                    </dt>
                    <dd
                      className="col-span-8 font-medium"
                      style={{ color: 'var(--ux-ink)' }}
                    >
                      {row.val}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        {/* 4대 품질 등급 기준 */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
              <Award className="w-5 h-5" style={{ color: 'var(--gold)' }} />
              <span>
                {isEn
                  ? 'Quality Grading Standards'
                  : '표준 품질 등급 기준 (Quality Grades)'}
              </span>
            </h3>
            <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              {isEn
                ? 'Tailored sorting ratio available per buyer market'
                : '국가·바이어 요청에 맞춘 등급별 믹스 선별 가능'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {grades.map((g) => (
              <div
                key={g.tier}
                className="lx-card p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <span
                    className="inline-block text-[10.5px] font-mono font-extrabold tracking-wider px-2 py-0.5 rounded"
                    style={{
                      background: `color-mix(in srgb, ${g.tone} 16%, transparent)`,
                      color: g.tone,
                    }}
                  >
                    {g.tier}
                  </span>
                  <div className="text-base font-extrabold">
                    {isEn ? g.en : g.ko}
                  </div>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    {isEn ? g.descEn : g.descKo}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** 7. 수출 진행 절차 6단계 + ERP 신뢰 배너 */
export function HomeProcessSection({ lang }: SectionLangProps) {
  const isEn = lang === 'en';
  const steps = [
    {
      num: '01',
      icon: ClipboardCheck,
      ko: '품목 · 견적 협의',
      en: 'Inquiry & Quotation',
      descKo: '희망 품목 코드, 등급, 베일 중량, 도착항을 확인하고 FOB/CIF 맞춤 견적을 회신합니다.',
      descEn: 'Confirm item mix, grading, bale weights & destination port for a tailored FOB/CIF quote.',
    },
    {
      num: '02',
      icon: FileCheck2,
      ko: '오더 확정 · 계약 (PI)',
      en: 'Order & Proforma Invoice',
      descKo: '컨테이너 패킹 비율을 확정하고 Proforma Invoice 발행 및 계약금을 확인합니다.',
      descEn: 'Finalize container packing ratio, issue Proforma Invoice, and confirm deposit terms.',
    },
    {
      num: '03',
      icon: Layers,
      ko: '7대 파트 정밀 선별',
      en: '7-Dept Expert Sorting',
      descKo: '바지·아동·상의·스웨터·자켓·소품·보루 전문 작업자가 오염·파손을 걸러 선별합니다.',
      descEn: 'Skilled teams grade garments by season, style & condition across 194 standardized codes.',
    },
    {
      num: '04',
      icon: Scale,
      ko: '압축 · 마대 마킹',
      en: 'Hydraulic Baling & Marking',
      descKo: '45~100kg 유압 압축 후 방수 PP 마대 포장, 밴딩 및 바이어 전용 마킹을 완료합니다.',
      descEn: 'Compress to 45–100kg waterproof PP woven bales with PET strapping & custom shipping marks.',
    },
    {
      num: '05',
      icon: PackageCheck,
      ko: '검수 · 컨테이너 상차',
      en: 'QC & Container Loading',
      descKo: '공장 방문 검수 또는 실시간 사진·영상 공유를 통해 씰(Seal) 봉인까지 투명하게 상차합니다.',
      descEn: 'On-site buyer inspection or live photo/video updates from loading bay to container sealing.',
    },
    {
      num: '06',
      icon: Ship,
      ko: '통관 · 선적 서류',
      en: 'Customs & Export Docs',
      descKo: '수출 통관 완료 후 Commercial Invoice, Packing List, B/L, 필요 시 훈증/원산지 서류를 발송합니다.',
      descEn: 'Complete Korean customs clearance and issue full CI, PL, B/L & certificates promptly.',
    },
  ];

  return (
    <section
      id="process"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="space-y-2.5 max-w-2xl">
          <span className="onnuri-section-eyebrow">
            {isEn ? 'EXPORT WORKFLOW' : 'PROCESS · 수출 진행 절차'}
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {isEn
              ? 'From Inquiry to Port Departure in 6 Clear Steps'
              : '견적부터 선적까지, 투명한 6단계 원스톱 수출'}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
            {isEn
              ? 'First-time buyers and repeat importers alike receive transparent progress photos, weight checks, and verified paperwork at every stage.'
              : '첫 거래 바이어부터 정기 선적 파트너까지 모든 단계의 생산·상차 현황과 서류를 명확하게 안내합니다.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="lx-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono text-xs font-extrabold px-2 py-0.5 rounded"
                    style={{
                      background: 'var(--gold-soft)',
                      color: 'var(--gold)',
                    }}
                  >
                    STEP {s.num}
                  </span>
                  <Icon
                    className="w-4 h-4"
                    style={{ color: 'var(--ux-ink-3)' }}
                  />
                </div>
                <div className="text-base font-extrabold">
                  {isEn ? s.en : s.ko}
                </div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--ux-ink-2)' }}
                >
                  {isEn ? s.descEn : s.descKo}
                </p>
              </div>
            );
          })}
        </div>

        {/* 자체 BaleSync ERP 신뢰 포인트 배너 */}
        <div
          className="lx-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          style={{
            borderColor: 'var(--gold-line)',
            background:
              'linear-gradient(120deg, var(--ux-surface) 0%, color-mix(in srgb, var(--gold) 6%, var(--ux-surface)) 100%)',
          }}
        >
          <div className="space-y-2 max-w-2xl">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider"
              style={{ color: 'var(--gold)' }}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>IN-HOUSE DIGITAL QUALITY SYSTEM</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
              {isEn
                ? 'Powered by Our Proprietary BaleSync ERP — Zero Count Errors'
                : '자체 개발 실시간 ERP로 “수량·중량 오차 0건”을 실현합니다'}
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              {isEn
                ? 'Every press machine records bales directly into our real-time ledger. Physical press totals are cross-checked daily against digital inventory, and bilingual Commercial Invoices & Packing Lists are generated straight from verified loading records.'
                : '공장 각 압축기 옆 태블릿에서 생산된 베일을 즉시 전산 기록하고, 일일 마감 시 실제 압축 카운트와 대조 검증합니다. 바이어용 영문 Commercial Invoice · Packing List 역시 확정 출고 원장에서 오차 없이 자동 생성됩니다.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 shrink-0 text-xs">
            {[
              isEn ? 'Live Bale Counting' : '실시간 베일 카운팅',
              isEn ? 'Press Cross-Check' : '압축기 오차 검증',
              isEn ? 'Auto CI / PL Docs' : '영문 CI/PL 자동발행',
              isEn ? 'Full Audit Trail' : '초단위 입출고 이력',
            ].map((txt) => (
              <div
                key={txt}
                className="lx-sub rounded-lg px-3 py-2 inline-flex items-center gap-1.5 font-semibold"
              >
                <CheckCircle2
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--ux-mint)' }}
                />
                <span>{txt}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** 8. 베일 포장 & 컨테이너 적재 규격 */
export function HomeContainerSection({ lang }: SectionLangProps) {
  const isEn = lang === 'en';
  const [imgErr, setImgErr] = useState(false);

  const containers = [
    {
      name: '20ft GP Container',
      tag: isEn ? 'Trial & Medium Orders' : '소량 · 첫 거래 추천',
      recommended: false,
      weight: '12 ~ 14 MT',
      weightSub: isEn ? '12,000 – 14,000 kg' : '약 12,000 – 14,000 kg',
      bales100: '120 ~ 145 Bales',
      bales45: '265 ~ 310 Bales',
      dimensions: '5.90 × 2.35 × 2.39 m (33 CBM)',
      descKo: '신규 바이어 테스트 오더나 특정 시즌 소량 수입에 적합한 표준 컨테이너입니다.',
      descEn: 'Ideal for initial trial orders, seasonal restocks, or boutique regional shipments.',
    },
    {
      name: '40ft HQ Container',
      tag: isEn ? 'Most Popular · Best Freight Ratio' : '수출 주력 · 운임 효율 최고',
      recommended: true,
      weight: '25 ~ 28 MT',
      weightSub: isEn ? '25,000 – 28,000 kg' : '약 25,000 – 28,000 kg',
      bales100: '250 ~ 285 Bales',
      bales45: '550 ~ 620 Bales',
      dimensions: '12.03 × 2.35 × 2.69 m (76 CBM)',
      descKo: 'kg당 해상운임이 가장 경제적인 주력 규격입니다. 원하는 품목 조합으로 믹스 적재 가능합니다.',
      descEn: 'Lowest ocean freight cost per kilogram. Fully customizable mixed-item loading.',
    },
  ];

  return (
    <section
      id="containers"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="onnuri-section-eyebrow">
              {isEn ? 'PACKING & LOADING SPECS' : 'CONTAINERS · 포장 및 적재 규격'}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {isEn
                ? 'Flexible Bale Weights & High-Density Container Loading'
                : '맞춤 베일 중량과 고밀도 컨테이너 적재'}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              {isEn
                ? 'All garments are compressed using high-pressure hydraulic balers into double-protected waterproof PP woven bags secured with steel/PET straps. Every bale carries clear oil-marker codes and optional custom buyer marks.'
                : '고압 유압 압축기로 부피를 최소화해 컨테이너당 최대 적재량을 확보합니다. 방수 PP 우븐 마대와 고강도 밴딩으로 해상 운송 중 습기·파손을 예방하며, 모든 마대에 표준 코드와 바이어 맞춤 마킹을 표기합니다.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {COMPANY_PROFILE.packingWeightsKg.map((kg) => (
                <span
                  key={kg}
                  className="px-3 py-1.5 rounded-lg font-mono text-xs font-extrabold border"
                  style={{
                    background: 'var(--ux-surface)',
                    borderColor: kg === 100 || kg === 45 ? 'var(--gold)' : 'var(--ux-line-2)',
                    color: kg === 100 || kg === 45 ? 'var(--gold)' : 'var(--ux-ink)',
                  }}
                >
                  {kg} kg
                </span>
              ))}
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              {isEn
                ? '* 45kg / 80kg / 90kg / 100kg standard bales; 25kg sacks available for shoes & paired accessories.'
                : '* 45·50·70·80·90·100kg 표준 압축 베일 / 신발·가방류는 별도 소포장(마대) 대응'}
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="onnuri-photo-frame aspect-[16/10]">
              {!imgErr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/home/container-loading.jpg"
                  alt={
                    isEn
                      ? '40ft High Cube shipping container loading bales'
                      : '40ft HQ 수출 컨테이너 베일 상차 작업'
                  }
                  loading="lazy"
                  onError={() => setImgErr(true)}
                />
              )}
              <div
                className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg backdrop-blur-md text-[11px] font-mono font-bold text-[#f1d7bc]"
                style={{
                  background: 'rgba(15, 20, 30, 0.76)',
                  border: '1px solid rgba(241, 215, 188, 0.3)',
                }}
              >
                MAX PAYLOAD · UP TO 28,000 KG / 40FT HQ
              </div>
            </div>
          </div>
        </div>

        {/* 20ft vs 40ft HQ 비교 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 tabular-nums">
          {containers.map((c) => (
            <div
              key={c.name}
              className="lx-card p-6 space-y-4"
              style={
                c.recommended
                  ? {
                      borderColor: 'var(--gold)',
                      boxShadow: '0 0 0 1px var(--gold-line)',
                    }
                  : undefined
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Container
                    className="w-5 h-5 shrink-0"
                    style={{
                      color: c.recommended ? 'var(--gold)' : 'var(--ux-accent)',
                    }}
                  />
                  <div>
                    <h3 className="text-lg font-extrabold">{c.name}</h3>
                    <div
                      className="text-[11px] font-mono"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      {c.dimensions}
                    </div>
                  </div>
                </div>
                <span
                  className="text-[10.5px] font-bold px-2.5 py-1 rounded-full shrink-0"
                  style={
                    c.recommended
                      ? { background: 'var(--gold-soft)', color: 'var(--gold)' }
                      : {
                          background: 'var(--ux-surface-2)',
                          color: 'var(--ux-ink-2)',
                        }
                  }
                >
                  {c.tag}
                </span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                {isEn ? c.descEn : c.descKo}
              </p>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="lx-sub rounded-xl p-3">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {isEn ? 'Max Weight' : '적재 중량'}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-1">
                    {c.weight}
                  </div>
                </div>
                <div className="lx-sub rounded-xl p-3">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    100kg {isEn ? 'Bales' : '베일 기준'}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-1">
                    {c.bales100.split(' ')[0]}~{c.bales100.split(' ')[2]}
                  </div>
                </div>
                <div className="lx-sub rounded-xl p-3">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    45kg {isEn ? 'Bales' : '베일 기준'}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-1">
                    {c.bales45.split(' ')[0]}~{c.bales45.split(' ')[2]}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 9. 주요 수출 권역 섹션 */
export function HomeMarketsSection({ lang }: SectionLangProps) {
  const isEn = lang === 'en';
  return (
    <section
      id="markets"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="space-y-2.5 max-w-2xl">
          <span className="onnuri-section-eyebrow">
            {isEn ? 'GLOBAL EXPORT NETWORK' : 'MARKETS · 주요 수출 권역'}
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {isEn
              ? 'Season-Matched Supply Across 4 Major Global Regions'
              : '현지 기후·시장에 맞춘 글로벌 4대 수출 권역'}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
            {isEn
              ? 'We ship FOB Incheon / Busan and CIF to major destination ports across Southeast Asia, Africa, Middle East, South Asia, and Latin America.'
              : '인천항·부산항 출발 기준으로 동남아·아프리카·중동/서남아·중남미 주요 항구로 국가별 인기 품목 비율에 맞춰 직수출합니다.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXPORT_MARKETS.map((m) => (
            <div key={m.id} className="lx-card p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe2 className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                    <h3 className="text-base font-extrabold">
                      {isEn ? m.regionEn : `${m.regionKo} (${m.regionEn})`}
                    </h3>
                  </div>
                  <div
                    className="text-xs flex items-center gap-1.5"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    <Anchor className="w-3 h-3 shrink-0" />
                    <span>{isEn ? m.portsEn : m.portsKo}</span>
                  </div>
                </div>
                <span
                  className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded shrink-0"
                  style={{
                    background: 'var(--ux-surface-2)',
                    color: 'var(--ux-ink-2)',
                    border: '1px solid var(--ux-line)',
                  }}
                >
                  {m.shareTag}
                </span>
              </div>

              <div
                className="text-[11.5px] font-semibold"
                style={{ color: 'var(--gold)' }}
              >
                {isEn ? m.seasonEn : m.seasonKo}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(isEn ? m.topItemsEn : m.topItemsKo).map((it) => (
                  <span
                    key={it}
                    className="text-[11.5px] font-medium px-2.5 py-1 rounded-full"
                    style={{
                      background: 'var(--ux-surface-2)',
                      color: 'var(--ux-ink-2)',
                      border: '1px solid var(--ux-line)',
                    }}
                  >
                    {it}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 11-B. 직통 연락처 카드 */
export function HomeContactInfoCard({ lang }: SectionLangProps) {
  const isEn = lang === 'en';
  const rows = [
    {
      icon: Phone,
      label: isEn ? 'Office Phone' : '대표 전화',
      value: isEn ? COMPANY_PROFILE.phoneEn : COMPANY_PROFILE.phone,
    },
    {
      icon: Smartphone,
      label: 'WhatsApp / Mobile',
      value: COMPANY_PROFILE.whatsapp,
    },
    {
      icon: Mail,
      label: isEn ? 'Export Email' : '수출 · 제휴 이메일',
      value: COMPANY_PROFILE.email,
    },
    {
      icon: MapPin,
      label: isEn ? 'Sorting Factory' : '선별 공장 주소',
      value: isEn ? COMPANY_PROFILE.addressEn : COMPANY_PROFILE.addressKo,
    },
    {
      icon: Anchor,
      label: isEn ? 'Departure Ports' : '주요 선적항',
      value: isEn ? COMPANY_PROFILE.portsEn : COMPANY_PROFILE.portsKo,
    },
    {
      icon: Clock,
      label: isEn ? 'Business Hours' : '영업 시간',
      value: isEn ? COMPANY_PROFILE.hoursEn : COMPANY_PROFILE.hoursKo,
    },
  ];

  return (
    <div className="lx-card p-6 space-y-5 h-full flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <OnnuriBrandMark size="lg" />
          <div>
            <div className="text-base font-extrabold">
              {isEn ? COMPANY_PROFILE.nameEn : COMPANY_PROFILE.nameKo}
            </div>
            <div className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              {isEn ? 'Direct Export & Domestic Sourcing Desk' : '해외 수출 견적 · 국내 원물 매입 데스크'}
            </div>
          </div>
        </div>

        <div
          className="divide-y text-xs"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <div key={r.label} className="py-3 flex items-start gap-3">
                <Icon
                  className="w-4 h-4 mt-0.5 shrink-0"
                  style={{ color: 'var(--gold)' }}
                />
                <div className="min-w-0">
                  <div
                    className="text-[10.5px] font-bold"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    {r.label}
                  </div>
                  <div className="font-semibold mt-0.5 break-words">
                    {r.value}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="rounded-xl p-3.5 text-[11.5px] leading-relaxed"
        style={{
          background: 'var(--ux-surface-2)',
          border: '1px solid var(--ux-line)',
          color: 'var(--ux-ink-2)',
        }}
      >
        <strong style={{ color: 'var(--ux-ink)' }}>
          {isEn ? 'Factory Inspection Welcome:' : '공장 방문 검수 상시 환영:'}
        </strong>{' '}
        {isEn
          ? 'Overseas buyers are welcome to visit our sorting facility in Korea by appointment to inspect bale quality in person before loading.'
          : '사전 예약 시 해외 바이어 및 국내 파트너사의 선별 공장 방문 견학, 샘플 개봉 검수 및 컨테이너 상차 참관이 가능합니다.'}
      </div>
    </div>
  );
}

/** 12. 기업 푸터 */
export function HomeFooter({ lang }: SectionLangProps) {
  const isEn = lang === 'en';
  return (
    <footer
      className="border-t py-12"
      style={{
        background: 'var(--ux-surface)',
        borderColor: 'var(--ux-line)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <OnnuriBrandMark size="md" />
              <div>
                <div className="text-sm font-extrabold">
                  {COMPANY_PROFILE.nameKo} · {COMPANY_PROFILE.nameEn}
                </div>
                <div
                  className="text-[11px]"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  {isEn
                    ? 'Korean Used Clothing & Wiping Rags Exporter'
                    : '대한민국 헌옷 · 구제의류 · 산업용 보루 수출 전문기업'}
                </div>
              </div>
            </div>
            <div
              className="text-[11.5px] leading-relaxed space-y-0.5"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              <div>
                {isEn ? 'Address: ' : '주소: '}
                {isEn ? COMPANY_PROFILE.addressEn : COMPANY_PROFILE.addressKo}
              </div>
              <div>
                {isEn ? 'Tel: ' : '전화: '}
                {isEn ? COMPANY_PROFILE.phoneEn : COMPANY_PROFILE.phone} · Email: {COMPANY_PROFILE.email}
              </div>
              <div>
                {isEn ? 'Business Reg. No: ' : '사업자등록번호: '}
                {isEn ? COMPANY_PROFILE.businessRegNoEn : COMPANY_PROFILE.businessRegNo}
              </div>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="font-extrabold">
              {isEn ? 'Quick Links' : '바로가기'}
            </div>
            <ul className="space-y-1.5" style={{ color: 'var(--ux-ink-2)' }}>
              <li><a href="#about" className="hover:underline">{isEn ? 'About Us & Grades' : '회사소개 · 품질 등급'}</a></li>
              <li><a href="#products" className="hover:underline">{isEn ? '194 Product Catalog' : '194종 수출 품목'}</a></li>
              <li><a href="#process" className="hover:underline">{isEn ? 'Export Process' : '수출 진행 절차'}</a></li>
              <li><a href="#containers" className="hover:underline">{isEn ? 'Container Specs' : '컨테이너 적재 규격'}</a></li>
              <li><a href="#faq" className="hover:underline">FAQ</a></li>
              <li><a href="#contact" className="hover:underline">{isEn ? 'Request a Quote' : '견적 · 매입 문의'}</a></li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs">
            <div className="font-extrabold">
              {isEn ? 'Internal Systems (Staff Only)' : '사내 전용 시스템 (임직원)'}
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              {isEn
                ? 'PIN-protected workspace for Onnuri LD Trading office & factory staff.'
                : '온누리LD무역 임직원 및 현장 기기 전용 보안 접속 메뉴입니다.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/admin"
                className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px]"
              >
                <Lock className="w-3 h-3" style={{ color: 'var(--gold)' }} />
                <span>{isEn ? 'Admin ERP' : '관리자 ERP'}</span>
                <ArrowUpRight className="w-3 h-3 opacity-60" />
              </Link>
              <Link
                href="/field"
                className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px]"
              >
                <Smartphone className="w-3 h-3" />
                <span>{isEn ? 'Field App' : '현장 카운터'}</span>
              </Link>
              <Link
                href="/download"
                className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px]"
              >
                <Download className="w-3 h-3" />
                <span>{isEn ? 'Tablet APK' : '태블릿 APK'}</span>
              </Link>
            </div>
          </div>
        </div>

        <div
          className="pt-6 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-3)' }}
        >
          <span>
            © {new Date().getFullYear()} Onnuri LD Trading Co., Ltd. All rights reserved.
          </span>
          <span className="font-mono">HS 6309.00 · HS 6310.90 · Republic of Korea</span>
        </div>
      </div>
    </footer>
  );
}
