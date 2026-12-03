// Lucian UX/UI Prompt #478 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#478
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import './LucianQrShareCard.css';

export interface LucianQrShareCardProps {
  /** QR에 인코딩될 실제 스마트폰 접속 URL */
  url: string;
  /** 카드 상단 헤더 슬롯 (기기명, 상태 배지 등) */
  header?: React.ReactNode;
  /** QR과 링크 복사 버튼 사이 PIN 표시 영역 */
  pinSlot?: React.ReactNode;
  /** 복사 버튼 하단 보조 액션 영역 */
  footer?: React.ReactNode;
  copyLabel?: string;
  copiedLabel?: string;
}

/**
 * QR 코드 공유 카드 (#478 포팅)
 * - 모서리 카메라 조준선, 스캔 빛줄기, 민트 체크 링크 복사 모션을 원본 그대로 유지하며
 *   실제 스마트폰 카메라 인식이 안정적인 QRCodeSVG(오류 정정 M + 흰 Quiet Zone)를 결합했습니다.
 */
export function LucianQrShareCard({
  url,
  header,
  pinSlot,
  footer,
  copyLabel = 'QR 링크 복사 (Copy Link)',
  copiedLabel = '링크 복사 완료 (Copied)',
}: LucianQrShareCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const [entered, setEntered] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setEntered(true);
            io.disconnect();
          }
        },
        { threshold: 0.25 }
      );
      io.observe(el);
      return () => io.disconnect();
    }

    setEntered(true);
    return undefined;
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        void navigator.clipboard.writeText(url).catch(() => {});
      }
    } catch {
      // 클립보드 권한 제한 환경에서도 시각 피드백 유지
    }

    setCopied(false);
    window.requestAnimationFrame(() => setCopied(true));
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2200);
  };

  return (
    <div ref={rootRef} className={`ux u478 ${entered ? 'is-in' : ''}`}>
      <section className="u478-c space-y-4">
        {header}

        <div className="u478-q">
          <QRCodeSVG
            value={url}
            size={188}
            level="M"
            includeMargin={false}
            bgColor="#FFFFFF"
            fgColor="#16151B"
          />
          <span className="u478-br" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="u478-sc" aria-hidden="true">
            <i />
          </span>
        </div>

        {pinSlot}

        <p className="u478-u" title={url}>
          {url}
        </p>

        <button
          type="button"
          onClick={handleCopy}
          className={`u478-cp ${copied ? 'is-ok' : ''}`}
        >
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 14a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1 1" />
              <path d="M14 10a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1-1" />
            </svg>
            {copyLabel}
          </span>
          <span aria-hidden={!copied}>
            <svg className="ck" viewBox="0 0 24 24">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
            {copiedLabel}
          </span>
        </button>

        {footer}
      </section>
      <p className="u478-live" role="status">
        {copied ? '링크를 복사했어요' : ''}
      </p>
    </div>
  );
}
