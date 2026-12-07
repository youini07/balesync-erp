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
import { HOME_TRANSLATIONS } from '@/data/home-translations';
import type { HomeLang } from '@/lib/utils/home-i18n';

interface SectionLangProps {
  lang: HomeLang;
}

const ABOUT_ICONS = [ShieldCheck, Cpu, Ship] as const;
const PROCESS_ICONS = [
  ClipboardCheck,
  FileCheck2,
  Layers,
  Scale,
  PackageCheck,
  Ship,
] as const;

/** 4. 회사소개 & 품질 등급 기준 섹션 */
export function HomeAboutSection({ lang }: SectionLangProps) {
  const t = HOME_TRANSLATIONS[lang].about;
  const [imgErr, setImgErr] = useState(false);

  const profileRows = [
    { label: t.profileLabels.company, val: t.profileValues.company },
    { label: t.profileLabels.business, val: t.profileValues.business },
    { label: t.profileLabels.hs, val: COMPANY_PROFILE.hsCodes },
    { label: t.profileLabels.ports, val: t.profileValues.ports },
    { label: t.profileLabels.weights, val: t.profileValues.weights },
    { label: t.profileLabels.location, val: t.profileValues.location },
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
            <span className="onnuri-section-eyebrow">{t.eyebrow}</span>
            <h2
              className={`text-2xl sm:text-4xl font-extrabold tracking-tight ${
                lang === 'th' ? 'leading-[1.28]' : 'leading-tight'
              }`}
            >
              {t.titleLine1}
              <br />
              {t.titleLine2}
            </h2>
            <p
              className="text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              {t.desc}
            </p>

            {/* 핵심 강점 3가지 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {t.features.map((feat, idx) => {
                const Icon = ABOUT_ICONS[idx] ?? ShieldCheck;
                return (
                  <div key={feat.title} className="lx-sub rounded-xl p-3.5 space-y-1">
                    <Icon className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                    <div className="text-xs font-extrabold">{feat.title}</div>
                    <div
                      className="text-[11px]"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      {feat.sub}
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
                  alt={t.imgAlt}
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
                <span className="font-semibold truncate">{t.imgCaption}</span>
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
                      className="col-span-8 font-medium break-words"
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
              <Award className="w-5 h-5 shrink-0" style={{ color: 'var(--gold)' }} />
              <span>{t.gradesTitle}</span>
            </h3>
            <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              {t.gradesSub}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {t.grades.map((g) => (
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
                  <div className="text-base font-extrabold">{g.title}</div>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    {g.desc}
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
  const t = HOME_TRANSLATIONS[lang].process;

  return (
    <section
      id="process"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="space-y-2.5 max-w-2xl">
          <span className="onnuri-section-eyebrow">{t.eyebrow}</span>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {t.title}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
            {t.desc}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {t.steps.map((s, idx) => {
            const Icon = PROCESS_ICONS[idx] ?? Ship;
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
                <div className="text-base font-extrabold">{s.title}</div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--ux-ink-2)' }}
                >
                  {s.desc}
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
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span>{t.erpEyebrow}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
              {t.erpTitle}
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              {t.erpDesc}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 shrink-0 text-xs">
            {t.erpChecks.map((txt) => (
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
  const t = HOME_TRANSLATIONS[lang].containers;
  const [imgErr, setImgErr] = useState(false);

  return (
    <section
      id="containers"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="onnuri-section-eyebrow">{t.eyebrow}</span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {t.title}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              {t.desc}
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
              {t.footnote}
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="onnuri-photo-frame aspect-[16/10]">
              {!imgErr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/home/container-loading.jpg"
                  alt={t.imgAlt}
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
                {t.imgBadge}
              </div>
            </div>
          </div>
        </div>

        {/* 20ft vs 40ft HQ 비교 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 tabular-nums">
          {t.items.map((c) => (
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
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Container
                    className="w-5 h-5 shrink-0"
                    style={{
                      color: c.recommended ? 'var(--gold)' : 'var(--ux-accent)',
                    }}
                  />
                  <div className="min-w-0">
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
                {c.desc}
              </p>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="lx-sub rounded-xl p-3">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t.maxWeightLabel}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-1">
                    {c.weight}
                  </div>
                </div>
                <div className="lx-sub rounded-xl p-3">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t.bales100Label}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-1">
                    {c.bales100}
                  </div>
                </div>
                <div className="lx-sub rounded-xl p-3">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t.bales45Label}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-1">
                    {c.bales45}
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
  const t = HOME_TRANSLATIONS[lang].markets;

  return (
    <section
      id="markets"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="space-y-2.5 max-w-2xl">
          <span className="onnuri-section-eyebrow">{t.eyebrow}</span>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {t.title}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
            {t.desc}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXPORT_MARKETS.map((m) => {
            const loc = t.regions[m.id];
            const title = loc?.title ?? m.regionEn;
            const ports = loc?.ports ?? m.portsEn;
            const season = loc?.season ?? m.seasonEn;
            const shareTag = loc?.shareTag ?? m.shareTag;
            const topItems = loc?.topItems ?? m.topItemsEn;

            return (
              <div key={m.id} className="lx-card p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Globe2 className="w-4 h-4 shrink-0" style={{ color: 'var(--gold)' }} />
                      <h3 className="text-base font-extrabold">{title}</h3>
                    </div>
                    <div
                      className="text-xs flex items-start gap-1.5"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      <Anchor className="w-3 h-3 mt-0.5 shrink-0" />
                      <span>{ports}</span>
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
                    {shareTag}
                  </span>
                </div>

                <div
                  className="text-[11.5px] font-semibold"
                  style={{ color: 'var(--gold)' }}
                >
                  {season}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {topItems.map((it) => (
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
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** 11-B. 직통 연락처 카드 */
export function HomeContactInfoCard({ lang }: SectionLangProps) {
  const c = HOME_TRANSLATIONS[lang].contact;
  const pv = HOME_TRANSLATIONS[lang].about.profileValues;

  const rows = [
    { icon: Phone, label: c.labels.phone, value: pv.phone },
    { icon: Smartphone, label: c.labels.whatsapp, value: COMPANY_PROFILE.whatsapp },
    { icon: Mail, label: c.labels.email, value: COMPANY_PROFILE.email },
    { icon: MapPin, label: c.labels.factory, value: pv.location },
    { icon: Anchor, label: c.labels.ports, value: pv.ports },
    { icon: Clock, label: c.labels.hours, value: pv.hours },
  ];

  return (
    <div className="lx-card p-6 space-y-5 h-full flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <OnnuriBrandMark size="lg" />
          <div className="min-w-0">
            <div className="text-base font-extrabold truncate">
              {lang === 'ko' ? COMPANY_PROFILE.nameKo : COMPANY_PROFILE.nameEn}
            </div>
            <div className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              {c.cardSub}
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
        <strong style={{ color: 'var(--ux-ink)' }}>{c.visitTitle}</strong>{' '}
        {c.visitBody}
      </div>
    </div>
  );
}

/** 12. 기업 푸터 */
export function HomeFooter({ lang }: SectionLangProps) {
  const f = HOME_TRANSLATIONS[lang].footer;
  const pv = HOME_TRANSLATIONS[lang].about.profileValues;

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
              <div className="min-w-0">
                <div className="text-sm font-extrabold">
                  {COMPANY_PROFILE.nameKo} · {COMPANY_PROFILE.nameEn}
                </div>
                <div
                  className="text-[11px]"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  {f.tagline}
                </div>
              </div>
            </div>
            <div
              className="text-[11.5px] leading-relaxed space-y-0.5"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              <div>
                {f.addrPrefix}
                {pv.location}
              </div>
              <div>
                {f.telPrefix}
                {pv.phone} · Email: {COMPANY_PROFILE.email}
              </div>
              <div>
                {f.bizPrefix}
                {pv.bizReg}
              </div>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="font-extrabold">{f.quickLinks}</div>
            <ul className="space-y-1.5" style={{ color: 'var(--ux-ink-2)' }}>
              <li><a href="#about" className="hover:underline">{f.links.about}</a></li>
              <li><a href="#products" className="hover:underline">{f.links.products}</a></li>
              <li><a href="#process" className="hover:underline">{f.links.process}</a></li>
              <li><a href="#containers" className="hover:underline">{f.links.containers}</a></li>
              <li><a href="#faq" className="hover:underline">{f.links.faq}</a></li>
              <li><a href="#contact" className="hover:underline">{f.links.contact}</a></li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs">
            <div className="font-extrabold">{f.internalTitle}</div>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              {f.internalDesc}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/admin"
                className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px]"
              >
                <Lock className="w-3 h-3" style={{ color: 'var(--gold)' }} />
                <span>{f.adminErp}</span>
                <ArrowUpRight className="w-3 h-3 opacity-60" />
              </Link>
              <Link
                href="/field"
                className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px]"
              >
                <Smartphone className="w-3 h-3" />
                <span>{f.fieldApp}</span>
              </Link>
              <Link
                href="/download"
                className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px]"
              >
                <Download className="w-3 h-3" />
                <span>{f.tabletApk}</span>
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
