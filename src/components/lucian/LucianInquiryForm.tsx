// Lucian UX/UI Prompt #295 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#295
'use client';

import React, { useEffect, useState } from 'react';
import './lucian-295.css';

export type HomeInquiryType = 'EXPORT' | 'SUPPLY' | 'VISIT';

export interface LucianInquiryFormProps {
  lang: 'ko' | 'en';
  selectedCodes: string[];
  onRemoveCode: (code: string) => void;
  onClearCodes: () => void;
  /** 외부에서 특정 문의 탭으로 전환하고 싶을 때 사용 */
  preferredType?: HomeInquiryType;
}

const MAX_MESSAGE_LEN = 1200;
const RING_CIRCUMFERENCE = 56.5;

/**
 * Lucian #295 문의 종류에 따라 바뀌는 문의 폼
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
  const isEn = lang === 'en';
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

  const tabLabels: [string, string, string] = isEn
    ? ['Export Quote', 'Korea Supply', 'Factory Visit']
    : ['해외 수출 견적', '국내 원물 매입', '공장 방문 · 일반'];

  const containerChoices = [
    { key: '20ft' as const, ko: '20ft GP', en: '20ft GP', tag: '20ft GP' },
    { key: '40ft_hq' as const, ko: '40ft HQ (주력)', en: '40ft HQ', tag: '40ft HQ' },
    { key: 'multi' as const, ko: '복수 컨테이너', en: 'Multi-Container', tag: 'Multi-Container' },
    { key: 'tbd' as const, ko: '협의 필요', en: 'Sample / TBD', tag: 'Sample / TBD' },
  ];

  const supplyChoices = [
    { key: 'lt1' as const, ko: '1톤 미만', en: 'Under 1 MT', tag: '1톤 미만 (Under 1MT)' },
    { key: '1to5' as const, ko: '1–5톤', en: '1–5 MT', tag: '1–5톤 (1–5MT)' },
    { key: 'gt5' as const, ko: '5톤 이상', en: '5 MT+', tag: '5톤 이상 (5MT+)' },
    { key: 'regular' as const, ko: '정기 납품', en: 'Regular Supply', tag: '정기 납품 (Regular)' },
  ];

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
        ? (containerChoices.find((c) => c.key === containerKey)?.tag ?? '40ft HQ')
        : typeKey === 'SUPPLY'
          ? (supplyChoices.find((c) => c.key === supplyKey)?.tag ?? '5톤 이상 (5MT+)')
          : visitDate || (isEn ? 'Flexible date' : '일정 협의');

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
        setError(
          data.error ||
            (isEn
              ? 'Failed to submit inquiry. Please try again.'
              : '문의 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.')
        );
        return;
      }

      setSentRefNo(data.refNo || 'INQ-OK');
      onClearCodes();
    } catch {
      setError(
        isEn
          ? 'Network error. Please check your connection and try again.'
          : '네트워크 오류가 발생했습니다. 연결 상태를 확인해 주세요.'
      );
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
        <h3>
          {isEn
            ? 'Send an Inquiry'
            : '온라인 견적 · 제휴 문의'}
        </h3>
        <p className="u295-sub">
          {isEn
            ? 'Submitted directly to our office ERP. Typical response within 1 business day.'
            : '접수 즉시 본사 사무실 ERP 문의함에 등록됩니다. 영업일 기준 24시간 내 회신드립니다.'}
        </p>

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
          aria-label={isEn ? 'Inquiry type' : '문의 종류'}
        >
          <span
            className="u295-pl"
            style={{ transform: `translateX(${typeIdx * 100}%)` }}
            aria-hidden="true"
          />
          {tabLabels.map((lbl, i) => (
            <button
              key={lbl}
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
                {isEn ? 'Company Name' : '회사 / 바이어명'}
                <input
                  className="u295-ip"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={isEn ? 'e.g. Global Apparel Ltd.' : '예: PT. Nusantara Trading'}
                  tabIndex={typeIdx === 0 ? 0 : -1}
                />
              </label>
              <label>
                {isEn ? 'Destination Country / Port' : '수출 국가 / 도착항'}
                <input
                  className="u295-ip"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder={isEn ? 'e.g. Jakarta, Indonesia' : '예: 인도네시아 자카르타'}
                  tabIndex={typeIdx === 0 ? 0 : -1}
                />
              </label>
            </div>
            <span className="u295-lb">
              {isEn ? 'Preferred Container Size' : '희망 컨테이너 규격'}
            </span>
            <div className="u295-ch">
              {containerChoices.map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  aria-pressed={containerKey === ch.key}
                  onClick={() => setContainerKey(ch.key)}
                  tabIndex={typeIdx === 0 ? 0 : -1}
                >
                  {isEn ? ch.en : ch.ko}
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
                {isEn ? 'Supplier / Organization' : '업체명 / 수거팀명'}
                <input
                  className="u295-ip"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={isEn ? 'e.g. Textile Collectors' : '예: OO자원 / 의류도매'}
                  tabIndex={typeIdx === 1 ? 0 : -1}
                />
              </label>
              <label>
                {isEn ? 'Pickup Region' : '소재 지역'}
                <input
                  className="u295-ip"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder={isEn ? 'e.g. Gyeonggi-do' : '예: 경기 시흥 · 인천 · 서울'}
                  tabIndex={typeIdx === 1 ? 0 : -1}
                />
              </label>
            </div>
            <span className="u295-lb">
              {isEn ? 'Estimated Volume' : '예상 물량 (1회 / 월간)'}
            </span>
            <div className="u295-ch">
              {supplyChoices.map((ch) => (
                <button
                  key={ch.key}
                  type="button"
                  aria-pressed={supplyKey === ch.key}
                  onClick={() => setSupplyKey(ch.key)}
                  tabIndex={typeIdx === 1 ? 0 : -1}
                >
                  {isEn ? ch.en : ch.ko}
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
                {isEn ? 'Organization' : '소속 / 회사명'}
                <input
                  className="u295-ip"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={isEn ? 'Optional' : '선택 입력'}
                  tabIndex={typeIdx === 2 ? 0 : -1}
                />
              </label>
              <label>
                {isEn ? 'Preferred Visit Date' : '희망 방문 예정일'}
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
            {isEn ? 'Contact Name' : '담당자 성함'}
            <input
              className="u295-ip"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? 'Your name' : '예: 홍길동'}
            />
          </label>
          <label>
            {isEn ? 'Email / Phone / WhatsApp *' : '이메일 · 전화 · WhatsApp *'}
            <input
              className="u295-ip"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={isEn ? 'buyer@company.com or +82...' : '010-0000-0000 또는 이메일'}
            />
          </label>
        </div>

        {/* 카탈로그에서 담은 품목 코드 배지 */}
        {selectedCodes.length > 0 && (
          <div className="u295-codes" aria-label={isEn ? 'Selected bale codes' : '선택한 품목 코드'}>
            <span
              className="w-full flex items-center justify-between text-[11px] font-bold"
              style={{ color: 'var(--ux-accent)' }}
            >
              <span>
                {isEn
                  ? `Selected Catalog Items (${selectedCodes.length})`
                  : `견적 요청 품목 코드 (${selectedCodes.length}종 자동 첨부)`}
              </span>
              <button
                type="button"
                onClick={onClearCodes}
                className="underline text-[10.5px] font-semibold"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                {isEn ? 'Clear all' : '전체 비우기'}
              </button>
            </span>
            {selectedCodes.map((code) => (
              <span key={code} className="u295-code-chip">
                {code}
                <button
                  type="button"
                  onClick={() => onRemoveCode(code)}
                  aria-label={`${code} 제거`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {/* 문의 내용 + 원형 글자 수 게이지 */}
        <span className="u295-lb">
          {isEn ? 'Message / Item & Bale Weight Requirements *' : '문의 내용 (희망 품목 · 베일 중량 · 시즌 등) *'}
        </span>
        <div className="u295-mw">
          <textarea
            className="u295-tx"
            maxLength={MAX_MESSAGE_LEN}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              typeKey === 'EXPORT'
                ? isEn
                  ? 'e.g. Looking for 1x40ft HQ summer mix (100kg bales) to Jakarta, FOB Incheon quotation.'
                  : '예: 40ft HQ 하절기 믹스(100kg 베일) 자카르타 FOB 인천 견적 요청드립니다.'
                : typeKey === 'SUPPLY'
                  ? isEn
                    ? 'Please describe clothing type, condition, and desired pickup schedule.'
                    : '원물 종류(수거 헌옷 / 매장 재고 / 보루 원물), 상태 및 상차 가능 일정을 남겨주세요.'
                  : isEn
                    ? 'Please share your visit purpose and number of visitors.'
                    : '공장 선별 라인 견학, 샘플 검수 또는 기타 문의 사항을 남겨주세요.'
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
          {submitting
            ? isEn
              ? 'Sending...'
              : '접수 중...'
            : isEn
              ? 'Submit Inquiry'
              : '문의 접수하기'}
        </button>
      </form>

      {/* 접수 완료 카드 */}
      <div className="u295-dn" role="status" aria-live="polite">
        <i className="u295-dn-ic" aria-hidden="true" />
        <b>{isEn ? 'Inquiry Received' : '문의가 정상 접수되었습니다'}</b>
        <p>
          {isEn
            ? 'Thank you for contacting Onnuri LD Trading. Our export team will reply via your provided contact shortly.'
            : '온누리LD무역에 문의해 주셔서 감사합니다. 담당자가 확인 후 남겨주신 연락처로 신속히 회신드리겠습니다.'}
        </p>
        <div className="u295-ref">
          {isEn ? 'Reference Number' : '접수 번호'}
          <strong>{sentRefNo ?? ''}</strong>
        </div>
        <button type="button" className="u295-reset" onClick={handleReset}>
          {isEn ? 'Send another inquiry' : '추가 문의 작성하기'}
        </button>
      </div>
    </div>
  );
}
