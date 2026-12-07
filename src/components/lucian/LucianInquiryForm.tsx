// Lucian UX/UI Prompt #295 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#295
'use client';

import React, { useEffect, useState } from 'react';
import { HOME_TRANSLATIONS } from '@/data/home-translations';
import type { HomeLang } from '@/lib/utils/home-i18n';
import './lucian-295.css';

export type HomeInquiryType = 'EXPORT' | 'SUPPLY' | 'VISIT';

export interface LucianInquiryFormProps {
  lang: HomeLang;
  selectedCodes: string[];
  onRemoveCode: (code: string) => void;
  onClearCodes: () => void;
  /** 외부에서 특정 문의 탭으로 전환하고 싶을 때 사용 */
  preferredType?: HomeInquiryType;
}

const MAX_MESSAGE_LEN = 1200;
const RING_CIRCUMFERENCE = 56.5;

/**
 * Lucian #295 문의 종류에 따라 바뀌는 문의 폼 (KO · EN · ES · TH 4개국어 지원)
 * - 해외 수출 견적(EXPORT) · 국내 원물 매입(SUPPLY) · 공장 방문/일반(VISIT) 3종 전환
 * - 슬라이딩 알약, 동적 아코디언 필드, 글자 수 원형 게이지, 접수 번호 완료 카드 모션 보존
 * - 제출 시 POST /api/inquiries 로 저장되어 ERP(/admin/inquiries)에서 즉시 열람 가능합니다.
 */
export function LucianInquiryForm({
  lang,
  selectedCodes,
  onRemoveCode,
  onClearCodes,
  preferredType,
}: LucianInquiryFormProps) {
  const t = HOME_TRANSLATIONS[lang].inquiryForm;
  const [typeIdx, setTypeIdx] = useState<0 | 1 | 2>(0);
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [region, setRegion] = useState('');
  const [containerKey, setContainerKey] = useState<'20ft' | '40ft_hq' | 'multi' | 'tbd'>('40ft_hq');
  const [supplyKey, setSupplyKey] = useState<'lt1' | '1to5' | 'gt5' | 'regular'>('gt5');
  const [visitDate, setVisitDate] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentRefNo, setSentRefNo] = useState<string | null>(null);

  useEffect(() => {
    if (!preferredType) return;
    setTypeIdx(preferredType === 'EXPORT' ? 0 : preferredType === 'SUPPLY' ? 1 : 2);
  }, [preferredType]);

  const typeKey: HomeInquiryType =
    typeIdx === 0 ? 'EXPORT' : typeIdx === 1 ? 'SUPPLY' : 'VISIT';

  const ratio = Math.min(1, message.length / MAX_MESSAGE_LEN);
  const dashOffset = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(1);
  const canSubmit =
    !submitting && contact.trim().length >= 3 && message.trim().length >= 2;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    const optionTag =
      typeKey === 'EXPORT'
        ? (t.containers.find((c) => c.key === containerKey)?.tag ?? '40ft HQ')
        : typeKey === 'SUPPLY'
          ? (t.supplyVols.find((c) => c.key === supplyKey)?.tag ?? '5톤 이상 (5MT+)')
          : visitDate || t.visitFlexible;

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: typeKey,
          name: name.trim(),
          company: company.trim(),
          contact: contact.trim(),
          region: region.trim(),
          optionTag,
          selectedCodes,
          message: message.trim(),
          lang,
          website_hp: honeypot,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        refNo?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || t.errGeneric);
        return;
      }

      setSentRefNo(data.refNo || 'INQ-OK');
      onClearCodes();
    } catch {
      setError(t.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSentRefNo(null);
    setMessage('');
    setError(null);
  };

  return (
    <div className={`ux u295 ${sentRefNo ? 'is-sent' : ''}`}>
      <form className="u295-fm" onSubmit={(e) => void handleSubmit(e)}>
        <h3>{t.title}</h3>
        <p className="u295-sub">{t.sub}</p>

        {/* 스팸 봇 차단용 숨김 허니팟 */}
        <input
          type="text"
          name="website_hp"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          className="u295-hp"
          aria-hidden="true"
        />

        {/* 슬라이딩 3단 문의 유형 선택기 */}
        <div
          className="u295-sg"
          role="radiogroup"
          aria-label={t.typeAria}
        >
          <span
            className="u295-pl"
            style={{ transform: `translateX(${typeIdx * 100}%)` }}
            aria-hidden="true"
          />
          {t.tabs.map((lbl, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={typeIdx === i}
              className="u295-tp"
              onClick={() => setTypeIdx(i as 0 | 1 | 2)}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* 동적 영역 1: 해외 수출 견적 */}
        <div className={`u295-dy ${typeIdx === 0 ? 'is-on' : ''}`} aria-hidden={typeIdx !== 0}>
          <div>
            <div className="u295-grid2">
              <label>
                {t.exportCompanyLabel}
                <input
                  className="u295-ip"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={t.exportCompanyPh}
                  tabIndex={typeIdx === 0 ? 0 : -1}
                />
              </label>
              <label>
                {t.exportRegionLabel}
                <input
                  className="u295-ip"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder={t.exportRegionPh}
                  tabIndex={typeIdx === 0 ? 0 : -1}
                />
              </label>
            </div>
            <span className="u295-lb">{t.containerLabel}</span>
            <div className="u295-ch">
              {t.containers.map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  aria-pressed={containerKey === ch.key}
                  onClick={() => setContainerKey(ch.key)}
                  tabIndex={typeIdx === 0 ? 0 : -1}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 동적 영역 2: 국내 원물 매입·납품 */}
        <div className={`u295-dy ${typeIdx === 1 ? 'is-on' : ''}`} aria-hidden={typeIdx !== 1}>
          <div>
            <div className="u295-grid2">
              <label>
                {t.supplyCompanyLabel}
                <input
                  className="u295-ip"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={t.supplyCompanyPh}
                  tabIndex={typeIdx === 1 ? 0 : -1}
                />
              </label>
              <label>
                {t.supplyRegionLabel}
                <input
                  className="u295-ip"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder={t.supplyRegionPh}
                  tabIndex={typeIdx === 1 ? 0 : -1}
                />
              </label>
            </div>
            <span className="u295-lb">{t.supplyVolLabel}</span>
            <div className="u295-ch">
              {t.supplyVols.map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  aria-pressed={supplyKey === ch.key}
                  onClick={() => setSupplyKey(ch.key)}
                  tabIndex={typeIdx === 1 ? 0 : -1}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 동적 영역 3: 공장 방문 / 일반 */}
        <div className={`u295-dy ${typeIdx === 2 ? 'is-on' : ''}`} aria-hidden={typeIdx !== 2}>
          <div>
            <div className="u295-grid2">
              <label>
                {t.visitOrgLabel}
                <input
                  className="u295-ip"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={t.visitOrgPh}
                  tabIndex={typeIdx === 2 ? 0 : -1}
                />
              </label>
              <label>
                {t.visitDateLabel}
                <input
                  type="date"
                  className="u295-ip"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  tabIndex={typeIdx === 2 ? 0 : -1}
                />
              </label>
            </div>
          </div>
        </div>

        {/* 공통 필수: 담당자명 & 연락처 */}
        <div className="u295-grid2">
          <label>
            {t.nameLabel}
            <input
              className="u295-ip"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.namePh}
            />
          </label>
          <label>
            {t.contactLabel}
            <input
              className="u295-ip"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={t.contactPh}
            />
          </label>
        </div>

        {/* 카탈로그에서 담은 품목 코드 배지 */}
        {selectedCodes.length > 0 && (
          <div className="u295-codes" aria-label={t.selectedAria}>
            <span
              className="w-full flex items-center justify-between text-[11px] font-bold"
              style={{ color: 'var(--ux-accent)' }}
            >
              <span>{t.selectedTitle(selectedCodes.length)}</span>
              <button
                type="button"
                onClick={onClearCodes}
                className="underline text-[10.5px] font-semibold"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                {t.clearAll}
              </button>
            </span>
            {selectedCodes.map((code) => (
              <span key={code} className="u295-code-chip">
                {code}
                <button
                  type="button"
                  onClick={() => onRemoveCode(code)}
                  aria-label={t.removeCodeAria(code)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {/* 문의 내용 + 원형 글자 수 게이지 */}
        <span className="u295-lb">{t.msgLabel}</span>
        <div className="u295-mw">
          <textarea
            className="u295-tx"
            maxLength={MAX_MESSAGE_LEN}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              typeKey === 'EXPORT'
                ? t.msgPhExport
                : typeKey === 'SUPPLY'
                  ? t.msgPhSupply
                  : t.msgPhVisit
            }
          />
          <svg className="u295-rg" viewBox="0 0 22 22" aria-hidden="true">
            <circle className="t" cx="11" cy="11" r="9" />
            <circle
              className="f"
              cx="11"
              cy="11"
              r="9"
              style={{
                strokeDashoffset: dashOffset,
                stroke: ratio > 0.9 ? '#F59E0B' : undefined,
              }}
            />
          </svg>
        </div>

        {error && (
          <div className="u295-err" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="u295-go" disabled={!canSubmit}>
          {submitting ? t.submitting : t.submit}
        </button>
      </form>

      {/* 접수 완료 카드 */}
      <div className="u295-dn" role="status" aria-live="polite">
        <i className="u295-dn-ic" aria-hidden="true" />
        <b>{t.doneTitle}</b>
        <p>{t.doneBody}</p>
        <div className="u295-ref">
          {t.refLabel}
          <strong>{sentRefNo ?? ''}</strong>
        </div>
        <button type="button" className="u295-reset" onClick={handleReset}>
          {t.resetBtn}
        </button>
      </div>
    </div>
  );
}
