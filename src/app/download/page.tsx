'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import {
  LucianDownloadButton,
  LucianQrShareCard,
  LucianThemeToggle,
} from '@/components/lucian';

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
  if (!bytes || bytes <= 0) return '경량 키오스크 앱 (~3~5 MB)';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

/**
 * 태블릿 전용 앱 설치 센터 (/download)
 * - 현장 태블릿 카메라로 QR코드 스캔 시 로그인 없이 바로 진입해 .apk를 내려받을 수 있습니다.
 * - GitHub Actions 최초 빌드 전에도 즉시 현장에서 쓸 수 있는 웹/PWA 전체화면 실행 버튼을 함께 제공합니다.
 */
export default function TabletDownloadPage() {
  const [meta, setMeta] = useState<ApkMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageUrl, setPageUrl] = useState('');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPageUrl(`${window.location.origin}/download`);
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
        '아직 GitHub Actions에서 첫 .apk 파일이 연결되지 않았습니다. 아래 [웹 현장화면 바로 열기]로 지금 바로 전체화면 사용이 가능합니다.'
      );
      return;
    }

    setDownloadNotice('태블릿에 balesync-field.apk 다운로드를 시작했습니다. 상단 알림창에서 파일을 눌러 설치해 주세요.');
    const anchor = document.createElement('a');
    anchor.href = meta.downloadPath;
    anchor.download = meta.filename || 'balesync-field.apk';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }, [meta]);

  const statusBadge = useMemo(() => {
    if (loading) {
      return {
        label: '앱 파일 확인 중 (Checking...)',
        bg: 'var(--ux-surface-2)',
        color: 'var(--ux-ink-3)',
      };
    }
    if (meta?.available) {
      return {
        label: `설치 준비 완료 (APK Ready · v${meta.version})`,
        bg: 'var(--ux-mint-soft)',
        color: 'var(--ux-mint)',
      };
    }
    return {
      label: 'APK 빌드 연결 대기 중 (Pending First Build)',
      bg: 'var(--ux-warn-soft)',
      color: 'var(--ux-warn)',
    };
  }, [loading, meta]);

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
            <span>관리자 (Admin)</span>
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <OnnuriBrandMark size="sm" />
            <span
              className="text-xs font-bold truncate hidden sm:inline"
              style={{ color: 'var(--ux-ink)' }}
            >
              온누리엘디 무역 · 현장 태블릿 앱 설치 센터
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/field"
            className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>현장 웹 실행 (/field)</span>
          </Link>
          <LucianThemeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        {/* 히어로 & QR 2컬럼 */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 lx-card p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold"
                style={{ background: statusBadge.bg, color: statusBadge.color }}
              >
                {meta?.available ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Clock3 className="w-3.5 h-3.5" />
                )}
                {statusBadge.label}
              </span>
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-2)' }}
              >
                Android 8.0+ 태블릿 · 스마트폰
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                온누리엘디 무역 · 현장 태블릿 앱
              </h1>
              <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--ux-ink-3)' }}>
                Onnuri LD Trading Field Kiosk App (Android .apk)
              </p>
              <p
                className="text-sm leading-relaxed pt-1"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                브라우저 주소창이나 실수로 꺼지는 걱정 없이, <strong>완전 전체화면 · 화면 꺼짐 방지</strong> 상태로
                현장 수동 카운터(기본)를 바로 사용할 수 있습니다. 한 번 설치하면 웹 기능이 업데이트되어도 앱을 다시 깔 필요가 없습니다.
              </p>
            </div>

            {/* 주요 스펙 칩 */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="lx-sub rounded-xl p-3">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  버전 (Version)
                </div>
                <div className="text-sm font-bold font-mono mt-0.5">
                  v{meta?.version ?? '1.0.0'}
                </div>
              </div>
              <div className="lx-sub rounded-xl p-3">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  파일 용량 (Size)
                </div>
                <div className="text-sm font-bold mt-0.5">
                  {formatBytes(meta?.sizeBytes ?? null)}
                </div>
              </div>
              <div className="lx-sub rounded-xl p-3">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  기본 모드 (Default)
                </div>
                <div className="text-sm font-bold mt-0.5" style={{ color: 'var(--ux-mint)' }}>
                  수동 터치 (Manual)
                </div>
              </div>
            </div>

            {/* 다운로드 CTA */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                {meta?.available ? (
                  <LucianDownloadButton
                    label="태블릿 앱 (.apk) 다운로드"
                    doneLabel="다운로드 시작됨"
                    onDownload={handleDownloadApk}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadApk()}
                    className="lx-btn-ghost h-11 px-4 inline-flex items-center gap-2 text-sm font-bold cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>APK 빌드 연결 대기 중 (GitHub Actions)</span>
                  </button>
                )}

                <Link
                  href="/field"
                  className="lx-btn-primary h-11 px-4 inline-flex items-center gap-2 text-sm font-bold"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>지금 바로 현장 화면 열기 (/field)</span>
                </Link>
              </div>

              {downloadNotice && (
                <div
                  className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed"
                  style={{
                    background: 'var(--ux-accent-soft)',
                    color: 'var(--ux-ink)',
                  }}
                >
                  {downloadNotice}
                </div>
              )}
            </div>
          </div>

          {/* 우측 QR 설치 카드 */}
          <div className="lg:col-span-5">
            <LucianQrShareCard
              url={pageUrl || 'https://balesync.up.railway.app/download'}
              header={
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
                      태블릿 카메라로 스캔 (Scan on Tablet)
                    </div>
                    <h2 className="text-base font-bold mt-0.5">
                      이 설치 페이지 바로 열기
                    </h2>
                  </div>
                  <Tablet className="w-5 h-5 shrink-0" style={{ color: 'var(--ux-accent)' }} />
                </div>
              }
              footer={
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ux-ink-3)' }}>
                  공장 현장 태블릿 카메라로 위 QR코드를 비추면 주소 입력 없이 이 다운로드 화면이 바로 열립니다.
                </p>
              }
            />
          </div>
        </section>

        {/* 안드로이드 APK 3단계 설치 가이드 */}
        <section className="lx-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--ux-accent)' }} />
            <h2 className="text-base font-bold">
              안드로이드 태블릿 설치 방법 (3-Step Install Guide)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="lx-sub rounded-xl p-4 space-y-1.5">
              <div className="text-xs font-extrabold" style={{ color: 'var(--ux-accent)' }}>
                STEP 1 · APK 다운로드
              </div>
              <div className="text-sm font-bold">설치 파일 내려받기</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                태블릿에서 위 <strong>[태블릿 앱 (.apk) 다운로드]</strong> 버튼을 누르고, 브라우저 경고가 뜨면 <strong>[무시하고 다운로드]</strong>를 선택합니다.
              </p>
            </div>

            <div className="lx-sub rounded-xl p-4 space-y-1.5">
              <div className="text-xs font-extrabold" style={{ color: 'var(--ux-accent)' }}>
                STEP 2 · 출처 허용 (최초 1회)
              </div>
              <div className="text-sm font-bold">알 수 없는 앱 설치 허용</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                내려받은 <code>balesync-field.apk</code>를 누른 뒤, 설정 팝업에서 <strong>[이 출처 허용]</strong> 스위치를 1번만 켜고 <strong>[설치]</strong>를 누릅니다.
              </p>
            </div>

            <div className="lx-sub rounded-xl p-4 space-y-1.5">
              <div className="text-xs font-extrabold" style={{ color: 'var(--ux-mint)' }}>
                STEP 3 · 6자리 PIN 연결
              </div>
              <div className="text-sm font-bold">현장 기기 페어링 완료</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                바탕화면의 <strong>온누리엘디 현장 앱</strong> 아이콘을 실행하고 관리자 화면의 <strong>6자리 PIN</strong>만 입력하면 즉시 현장 카운터가 시작됩니다.
              </p>
            </div>
          </div>
        </section>

        {/* 앱 기능 안내 + PWA 즉시 대체 안내 */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="lx-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--ux-mint)' }} />
              <span>전용 앱(.apk)의 현장 특화 기능 (Kiosk Features)</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              <li>• <strong>완전 전체화면 &amp; 화면 꺼짐 방지:</strong> 작업 도중 태블릿 화면이 잠기거나 주소창을 잘못 누르는 실수를 막아줍니다.</li>
              <li>• <strong>뒤로가기 실수 차단:</strong> 뒤로가기 버튼을 2초 안에 2번 연속 눌러야만 앱이 종료됩니다.</li>
              <li>• <strong>원격 자동 업데이트:</strong> 웹 기능/품목 수정 시 APK 재설치 없이 앱을 열면 즉시 반영됩니다.</li>
              <li>• <strong>숨김 관리자 메뉴 (우측 상단 5회 탭):</strong> 서버 주소 변경 및 추후 <code>USR-W610</code> Wi-Fi 저울 직통 수신(기본 OFF)을 켤 수 있습니다.</li>
            </ul>
          </div>

          <div className="lx-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold">
              <MonitorSmartphone className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
              <span>APK 없이 크롬으로 바로 쓰기 (Instant PWA Mode)</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              아이패드(iOS)이거나 아직 APK를 연결하기 전이라도, 크롬/사파리에서{' '}
              <Link href="/field" className="underline font-semibold" style={{ color: 'var(--ux-accent)' }}>
                /field
              </Link>
              를 연 뒤 브라우저 메뉴의 <strong>[홈 화면에 추가]</strong>를 누르면 일반 앱 아이콘처럼 전체화면으로 바로 사용할 수 있습니다.
            </p>
            <div
              className="lx-sub rounded-xl p-3 text-[11px] leading-relaxed"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              <strong>관리자 팁:</strong> GitHub 저장소에 푸시하면 <code>.github/workflows/build-apk.yml</code>이 자동으로 <code>balesync-field.apk</code>를 빌드합니다. 생성된 GitHub Releases 주소를 Railway 환경변수 <code>APK_DOWNLOAD_URL</code>에 넣으면 상단 다운로드 버튼이 즉시 활성화됩니다.
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
