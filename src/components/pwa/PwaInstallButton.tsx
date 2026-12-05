'use client';

import React, { useEffect, useState } from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import type { MobileLang } from '@/lib/utils/mobile-i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaInstallButtonProps {
  /** 설치 대상 앱 이름 (한글) */
  appNameKo: string;
  /** 설치 대상 앱 이름 (영문) */
  appNameEn: string;
  lang?: MobileLang;
  variant?: 'ghost' | 'primary';
  compact?: boolean;
  className?: string;
}

/**
 * 온누리LD무역 독립 PWA 웹앱 원클릭 설치 버튼
 * - Android Chrome / Edge / Samsung Internet: beforeinstallprompt 네이티브 설치 팝업 즉시 호출
 * - iOS Safari 및 수동 설치 브라우저: 공식 LD 아이콘과 함께 홈 화면 추가 2단계 안내 표시
 * - 이미 앱(standalone)으로 실행 중일 때는 자동으로 숨김 처리합니다.
 */
export function PwaInstallButton({
  appNameKo,
  appNameEn,
  lang = 'ko',
  variant = 'ghost',
  compact = false,
  className = '',
}: PwaInstallButtonProps) {
  const isEn = lang === 'en';
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const standaloneNow =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean(nav.standalone);
    setIsStandalone(standaloneNow);

    const ua = window.navigator.userAgent || '';
    setIsIos(/iPad|iPhone|iPod/i.test(ua));

    // 경량 Service Worker 등록 (PWA 설치 요건 충족)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const onBeforeInstall = (evt: Event) => {
      evt.preventDefault();
      setDeferredPrompt(evt as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isStandalone) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setGuideOpen(true);
  };

  const label = installed
    ? isEn
      ? 'Installed'
      : '설치 완료'
    : compact
      ? isEn
        ? 'Install'
        : '앱 설치'
      : isEn
        ? 'Install Web App'
        : '홈 화면 앱 설치';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${
          variant === 'primary' ? 'lx-btn-primary' : 'lx-btn-ghost'
        } h-8 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs cursor-pointer shrink-0 ${className}`}
        title={isEn ? `Install ${appNameEn}` : `${appNameKo} 홈 화면에 설치`}
      >
        {installed ? (
          <Check className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        <span>{label}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="lx-card w-full max-w-sm p-5 space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <OnnuriBrandMark size="lg" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    {isEn ? appNameEn : appNameKo}
                  </div>
                  <div
                    className="text-[11px]"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    {isEn
                      ? 'Add to Home Screen (Web App)'
                      : '스마트폰 홈 화면 앱 설치'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1 rounded-md cursor-pointer"
                style={{ color: 'var(--ux-ink-3)' }}
                aria-label={isEn ? 'Close' : '닫기'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <ol
                className="space-y-2 text-xs leading-relaxed p-3 rounded-lg"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink-2)',
                }}
              >
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold">1.</span>
                  <span>
                    {isEn ? (
                      <>
                        Open in <strong>Safari</strong> and tap the{' '}
                        <Share className="inline w-3.5 h-3.5 mx-0.5" />{' '}
                        <strong>Share</strong> button at the bottom.
                      </>
                    ) : (
                      <>
                        <strong>Safari</strong> 하단의{' '}
                        <Share className="inline w-3.5 h-3.5 mx-0.5" />{' '}
                        <strong>공유</strong> 버튼을 누르세요.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold">2.</span>
                  <span>
                    {isEn ? (
                      <>
                        Tap <strong>&quot;Add to Home Screen&quot;</strong> →{' '}
                        <strong>Add</strong>.
                      </>
                    ) : (
                      <>
                        <strong>[홈 화면에 추가]</strong> →{' '}
                        <strong>[추가]</strong>를 누르면 공식 <strong>LD</strong>{' '}
                        아이콘이 생성됩니다.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol
                className="space-y-2 text-xs leading-relaxed p-3 rounded-lg"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink-2)',
                }}
              >
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold">1.</span>
                  <span>
                    {isEn ? (
                      <>
                        Tap the browser menu (<strong>⋮</strong>) at the top right
                        of Chrome / Samsung Internet.
                      </>
                    ) : (
                      <>
                        크롬 / 삼성 인터넷 우측 상단 메뉴(<strong>⋮</strong>)를
                        누르세요.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold">2.</span>
                  <span>
                    {isEn ? (
                      <>
                        Select <strong>&quot;Install app&quot;</strong> or{' '}
                        <strong>&quot;Add to Home screen&quot;</strong>.
                      </>
                    ) : (
                      <>
                        <strong>[앱 설치]</strong> 또는{' '}
                        <strong>[홈 화면에 추가]</strong>를 누르면 공식{' '}
                        <strong>LD</strong> 아이콘으로 바로 실행됩니다.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            )}

            <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              <span className="inline-flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5" />
                {isEn ? 'Full-screen standalone mode' : '주소창 없는 전체화면 앱 실행'}
              </span>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="lx-btn-primary h-8 px-3 text-xs cursor-pointer"
              >
                {isEn ? 'Got it' : '확인'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
