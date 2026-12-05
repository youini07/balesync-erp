'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Globe2,
  ShieldCheck,
  Smartphone,
  Tablet,
  UserCheck,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import {
  LucianDownloadButton,
  LucianQrShareCard,
  LucianThemeToggle,
} from '@/components/lucian';
import { MobileLangSwitch, useMobileLang } from '@/lib/utils/mobile-i18n';

interface ApkMetaResponse {
  available: boolean;
  source: 'local' | 'external' | 'pending';
  filename: string;
  version: string;
  sizeBytes: number | null;
  updatedAt: string | null;
  downloadPath: string;
  externalUrl?: string;
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '~2.6 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

/**
 * 온누리LD무역 — 통합 앱 설치 센터 (/download)
 * - 동일한 공식 골드 LD 마크로 통일된 2종 전용 앱(현장 베일 카운터 앱 + 직원 전용 웹앱) 설치 및 QR 공유
 */
export default function TabletDownloadPage() {
  const { lang, setLang, isEn, t } = useMobileLang();
  const [meta, setMeta] = useState<ApkMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState(
    'https://superb-manifestation-production-d9b831be.up.railway.app'
  );
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }

    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/download/apk?meta=1', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = (await res.json()) as ApkMetaResponse;
        setMeta(data);
      } catch {
        // 오프라인 폴백
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleDownloadApk = useCallback(async () => {
    if (!meta?.available) {
      setDownloadNotice(
        t(
          'APK 파일이 아직 연결되지 않았습니다. 아래 [현장 웹앱 열기]로 즉시 설치·사용할 수 있습니다.',
          'APK build is pending. Open the Field Web App below to install immediately.'
        )
      );
      return;
    }

    setDownloadNotice(
      t(
        '온누리LD 현장 앱(balesync-field.apk) 다운로드를 시작했습니다. 상단 알림창에서 파일을 눌러 설치해 주세요.',
        'Downloading balesync-field.apk. Tap the downloaded file in notifications to install.'
      )
    );
    const anchor = document.createElement('a');
    anchor.href = meta.downloadPath;
    anchor.download = meta.filename || 'balesync-field.apk';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }, [meta, t]);

  const statusBadge = useMemo(() => {
    if (loading) {
      return {
        label: t('APK 확인 중...', 'Checking APK...'),
        bg: 'var(--ux-surface-2)',
        color: 'var(--ux-ink-3)',
      };
    }
    if (meta?.available) {
      return {
        label: `APK Ready · v${meta.version}`,
        bg: 'var(--ux-mint-soft)',
        color: 'var(--ux-mint)',
      };
    }
    return {
      label: t('APK 빌드 대기', 'Pending APK'),
      bg: 'var(--ux-warn-soft)',
      color: 'var(--ux-warn)',
    };
  }, [loading, meta, t]);

  const fieldUrl = `${origin}/field`;
  const staffUrl = `${origin}/staff`;

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {/* 상단 심플 헤더 */}
      <header
        className="sticky top-0 z-20 h-14 border-b backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3"
        style={{ background: 'var(--ux-glass)', borderColor: 'var(--ux-line)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/admin/devices"
            className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('관리자', 'Admin')}</span>
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <OnnuriBrandMark size="sm" />
            <span className="text-xs font-bold truncate hidden sm:inline">
              {t('온누리LD무역 · 전용 앱 설치 센터', 'Onnuri LD · Official App Center')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <MobileLangSwitch lang={lang} onChange={setLang} />
          <LucianThemeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* 브랜드 타이틀 스트립 */}
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <OnnuriBrandMark size="xl" />
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {t('온누리LD무역 전용 앱 설치', 'Onnuri LD Official Apps')}
              </h1>
              <p className="text-xs mt-1" style={{ color: 'var(--ux-ink-3)' }}>
                {t(
                  '현장 베일 카운터 앱과 직원 전용 모바일 웹앱 모두 공식 LD 마크로 통일되어 있습니다. (한국어 · English 지원)',
                  'Both the Field Bale Counter and Staff Portal share the official Onnuri LD icon (Korean & English).'
                )}
              </p>
            </div>
          </div>

          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border"
            style={{
              background: 'var(--ux-surface)',
              borderColor: 'var(--ux-line-2)',
              color: 'var(--ux-ink-2)',
            }}
          >
            <Globe2 className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>KO / EN Bilingual Ready</span>
          </span>
        </section>

        {/* 2종 앱 나란히 설치 카드 */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* 앱 1: 현장 베일 카운터 (APK + PWA 웹앱) */}
          <div className="lx-card p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <OnnuriBrandMark size="lg" />
                  <div>
                    <div className="text-base font-extrabold">
                      {t('온누리LD 현장앱', 'Onnuri LD Field App')}
                    </div>
                    <div className="text-[11px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                      /field · {t('압축기 베일 카운터 · 쓰레기 계근', 'Bale Counter & Trash Scale')}
                    </div>
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold shrink-0"
                  style={{ background: statusBadge.bg, color: statusBadge.color }}
                >
                  {meta?.available ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <Clock3 className="w-3 h-3" />
                  )}
                  {statusBadge.label}
                </span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                {t(
                  '공장 현장 태블릿·스마트폰용 전용 앱입니다. 6자리 기기 PIN으로 페어링하여 실시간 베일 생산 수량과 쓰레기 중량을 입력합니다.',
                  'Dedicated factory floor app. Pair with a 6-digit PIN from the office to log bale production and trash weight in real time.'
                )}
              </p>

              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="lx-sub rounded-lg p-2.5">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t('APK 크기', 'APK Size')}
                  </div>
                  <div className="font-mono font-bold mt-0.5">
                    {formatBytes(meta?.sizeBytes ?? null)}
                  </div>
                </div>
                <div className="lx-sub rounded-lg p-2.5">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t('지원 기기', 'Platform')}
                  </div>
                  <div className="font-bold mt-0.5">Android · iOS</div>
                </div>
                <div className="lx-sub rounded-lg p-2.5">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t('언어', 'Language')}
                  </div>
                  <div className="font-bold mt-0.5">한 / EN</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {meta?.available ? (
                  <LucianDownloadButton
                    label={t('태블릿 APK 다운로드', 'Download Android APK')}
                    doneLabel={t('다운로드 시작', 'Downloading')}
                    onDownload={handleDownloadApk}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadApk()}
                    className="lx-btn-ghost h-9 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('APK 준비 중', 'APK Pending')}</span>
                  </button>
                )}

                <Link
                  href="/field"
                  className="lx-btn-primary h-9 px-3.5 inline-flex items-center gap-1.5 text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t('현장 웹앱 열기 · 설치', 'Open Field Web App')}</span>
                </Link>
              </div>

              {downloadNotice && (
                <div
                  className="rounded-lg px-3 py-2 text-[11px] leading-relaxed"
                  style={{ background: 'var(--ux-accent-soft)', color: 'var(--ux-ink)' }}
                >
                  {downloadNotice}
                </div>
              )}
            </div>

            <LucianQrShareCard
              url={fieldUrl}
              header={
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                      {t('현장 기기 카메라 스캔', 'Scan with Field Device')}
                    </div>
                    <div className="text-sm font-bold">
                      {t('온누리LD 현장 웹앱 QR', 'Field Web App QR')}
                    </div>
                  </div>
                  <Tablet className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
                </div>
              }
              footer={
                <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  {t(
                    'QR 스캔 후 상단 [앱 설치] 버튼을 누르면 홈 화면에 공식 LD 아이콘이 생성됩니다.',
                    'Scan QR and tap [Install] at the top to add the LD icon to your home screen.'
                  )}
                </p>
              }
            />
          </div>

          {/* 앱 2: 직원 전용 모바일 웹앱 (/staff) */}
          <div className="lx-card p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <OnnuriBrandMark size="lg" />
                  <div>
                    <div className="text-base font-extrabold">
                      {t('온누리LD 직원앱', 'Onnuri LD Staff App')}
                    </div>
                    <div className="text-[11px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                      /staff · {t('프로필·비자·근무시간·연차신청', 'Profile · Visa · Hours · Leave')}
                    </div>
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold shrink-0"
                  style={{ background: 'var(--ux-accent-soft)', color: 'var(--ux-accent)' }}
                >
                  <UserCheck className="w-3 h-3" />
                  PWA Web App
                </span>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                {t(
                  '직원 개인 스마트폰에 설치하는 전용 웹앱입니다. 직접 가입·로그인해 증명사진·비자·급여계좌를 등록하고, 월 근무시간 조회와 연차 신청을 할 수 있습니다.',
                  'Personal smartphone web app for employees. Sign up to update ID photo, visa & bank account, view work hours, and submit leave requests.'
                )}
              </p>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="lx-sub rounded-lg p-2.5">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t('설치 방식', 'Install')}
                  </div>
                  <div className="font-bold mt-0.5">
                    {t('1초 웹앱', 'Instant PWA')}
                  </div>
                </div>
                <div className="lx-sub rounded-lg p-2.5">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t('지원 기기', 'Platform')}
                  </div>
                  <div className="font-bold mt-0.5">Android · iOS</div>
                </div>
                <div className="lx-sub rounded-lg p-2.5">
                  <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                    {t('언어', 'Language')}
                  </div>
                  <div className="font-bold mt-0.5">한 / EN</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/staff"
                  className="lx-btn-primary h-9 px-3.5 inline-flex items-center gap-1.5 text-xs"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{t('직원 웹앱 열기 · 설치', 'Open Staff Web App')}</span>
                </Link>
              </div>
            </div>

            <LucianQrShareCard
              url={staffUrl}
              header={
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                      {t('직원 스마트폰 카메라 스캔', 'Scan with Employee Phone')}
                    </div>
                    <div className="text-sm font-bold">
                      {t('온누리LD 직원 웹앱 QR', 'Staff Web App QR')}
                    </div>
                  </div>
                  <UserCheck className="w-4 h-4" style={{ color: 'var(--ux-mint)' }} />
                </div>
              }
              footer={
                <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  {t(
                    '열린 화면 상단 [앱 설치]를 누르거나 Safari [공유 → 홈 화면에 추가]로 독립 앱처럼 사용합니다.',
                    'Tap [Install] at the top (Android) or Share → Add to Home Screen (iPhone Safari).'
                  )}
                </p>
              }
            />
          </div>
        </section>

        {/* 간단 설치 가이드 */}
        <section className="lx-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
            <span>
              {t(
                '한 스마트폰에 2개 앱을 따로 설치할 수 있습니다',
                'Install Both Apps Separately on One Phone'
              )}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
            <div className="lx-sub rounded-lg p-3.5">
              <div className="font-bold mb-1" style={{ color: 'var(--ux-ink)' }}>
                {isEn ? '1. Android Web App (Chrome)' : '1. 안드로이드 웹앱 (크롬)'}
              </div>
              {t(
                'QR을 스캔해 열린 화면 우측 상단의 [앱 설치] 버튼을 누르면 주소창 없는 전체화면 앱(LD 아이콘)이 바로 설치됩니다.',
                'Scan QR and tap [Install] at the top right to install a full-screen app with the LD icon.'
              )}
            </div>
            <div className="lx-sub rounded-lg p-3.5">
              <div className="font-bold mb-1" style={{ color: 'var(--ux-ink)' }}>
                {isEn ? '2. iPhone Web App (Safari)' : '2. 아이폰 웹앱 (Safari)'}
              </div>
              {t(
                'Safari로 연 뒤 하단 [공유] → [홈 화면에 추가]를 누르면 온누리LD 현장 / 온누리LD 직원 앱이 각각 생성됩니다.',
                'Open in Safari, tap [Share] → [Add to Home Screen] to create standalone Onnuri LD apps.'
              )}
            </div>
            <div className="lx-sub rounded-lg p-3.5">
              <div className="font-bold mb-1" style={{ color: 'var(--ux-ink)' }}>
                {isEn ? '3. Tablet Kiosk APK' : '3. 공장 태블릿 전용 APK'}
              </div>
              {t(
                '화면 꺼짐 방지·뒤로가기 잠금이 필요한 압축기 고정 태블릿은 [태블릿 APK 다운로드]로 설치하는 것을 권장합니다.',
                'For fixed press-line tablets needing wake-lock & kiosk mode, download and install the Android APK.'
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
