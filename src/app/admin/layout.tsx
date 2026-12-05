'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  Calendar,
  CalendarDays,
  ClipboardList,
  Columns2,
  Download,
  ExternalLink,
  Factory,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Ship,
  Smartphone,
  Tags,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { LucianThemeToggle } from '@/components/lucian';
import { AdminLoginGate } from '@/components/admin/auth/AdminLoginGate';
import { AdminSettingsModal } from '@/components/admin/settings/AdminSettingsModal';
import { useBaleSync } from '@/lib/store/balesync-store';
import { getExpiryStatus } from '@/lib/utils/hr-calc';
import type { CurrencyCode } from '@/types/balesync';

/**
 * BaleSync ERP — PC 통합 관제 레이아웃 (/admin/*)
 * - Lucian 시맨틱 토큰(--ux-*) 기반으로 웜 라이트 ↔ 고대비 슬레이트 다크 모드를 매끄럽게 지원합니다.
 * - 사이드바 5개 메뉴에 prefetch={true}를 적용하고, 스토어의 사전 캐싱된 selectedComputedStocks를
 *   재사용하여 페이지 이동 및 클릭 반응속도를 최적화했습니다.
 */

interface NavItemConfig {
  href: string;
  ko: string;
  en: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  countText?: string;
  alert?: boolean;
}

const ROUTE_TITLES: Record<string, { ko: string; en: string }> = {
  '/admin/production': { ko: '일일 생산 관제', en: 'Daily Production' },
  '/admin/inventory': { ko: '현재고 및 자산 현황', en: 'Current Inventory' },
  '/admin/shipments': { ko: '컨테이너 출고/선적', en: 'Container & Shipment' },
  '/admin/items': { ko: '품목 및 단가표', en: 'Item & Price Master' },
  '/admin/devices': { ko: '현장 기기 페어링', en: 'Device Pairing' },
  '/admin/logs': { ko: '작업자별 입력 로그', en: 'Worker Audit Logs' },
  '/admin/employees': { ko: '직원 · 비자 · 급여', en: 'Employees & Visa' },
  '/admin/calendar': { ko: '일정 캘린더', en: 'Schedule Calendar' },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const {
    state,
    isHydrated,
    syncMode,
    adminRole,
    isAdminAuthLoaded,
    logoutAdmin,
    selectedDate,
    setSelectedDate,
    currency,
    setCurrency,
    exchangeRateKrw,
    exchangeRateMeta,
    refreshExchangeRate,
    selectedComputedStocks,
    getDailyClosing,
  } = useBaleSync();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [splitPreviewOpen, setSplitPreviewOpen] = useState(false);
  const [previewRoute, setPreviewRoute] = useState<string>('/field');
  const [iframeKey, setIframeKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const dailyClosing = useMemo(
    () => getDailyClosing(selectedDate),
    [getDailyClosing, selectedDate]
  );

  const navStats = useMemo(() => {
    let todayProdBales = 0;
    let totalStockBales = 0;
    for (const row of selectedComputedStocks) {
      todayProdBales += row.todayProdQty;
      totalStockBales += row.currentStockQty;
    }
    const pressDiff = todayProdBales - dailyClosing.press_total_bales;
    const activeDevices = state.devices.filter((d) => d.is_active);
    const onlineDevices = activeDevices.filter((d) => d.is_paired).length;
    const employees = state.employees ?? [];
    const activeEmployees = employees.filter((e) => e.status === 'ACTIVE');
    const visaUrgentCount = activeEmployees.filter((e) => {
      if (!e.is_foreigner) return false;
      const st = getExpiryStatus(e.visa_expiry_date, selectedDate);
      return st.urgency === 'EXPIRED' || st.urgency === 'URGENT_30';
    }).length;
    const pendingLeaveCount = (state.leaveRecords ?? []).filter(
      (l) => l.status === 'PENDING'
    ).length;
    return {
      todayProdBales,
      pressDiff,
      totalStockBales,
      totalShipments: state.shipments.length,
      activeItems: state.items.filter((i) => i.is_active).length,
      onlineDevices,
      totalActiveDevices: activeDevices.length,
      auditLogCount: (state.auditLogs ?? []).length,
      activeEmployeeCount: activeEmployees.length,
      hrAlertCount: visaUrgentCount + pendingLeaveCount,
      calendarMemoCount: (state.calendarMemos ?? []).length,
    };
  }, [
    dailyClosing.press_total_bales,
    selectedComputedStocks,
    selectedDate,
    state.auditLogs,
    state.calendarMemos,
    state.devices,
    state.employees,
    state.items,
    state.leaveRecords,
    state.shipments.length,
  ]);

  const navItems = useMemo<NavItemConfig[]>(
    () => [
      {
        href: '/admin/production',
        ko: '일일 생산 관제',
        en: 'Daily Production',
        icon: Factory,
        countText:
          navStats.pressDiff !== 0
            ? `${navStats.pressDiff > 0 ? `+${navStats.pressDiff}` : navStats.pressDiff}`
            : `${navStats.todayProdBales}`,
        alert: navStats.pressDiff !== 0,
      },
      {
        href: '/admin/inventory',
        ko: '현재고 및 자산 현황',
        en: 'Current Inventory',
        icon: Boxes,
        countText: navStats.totalStockBales.toLocaleString('en-US'),
      },
      {
        href: '/admin/shipments',
        ko: '컨테이너 출고/선적',
        en: 'Container & Shipment',
        icon: Ship,
        countText: `${navStats.totalShipments}`,
      },
      {
        href: '/admin/items',
        ko: '품목 및 단가표',
        en: 'Item & Price Master',
        icon: Tags,
        countText: `${navStats.activeItems}`,
      },
      {
        href: '/admin/devices',
        ko: '현장 기기 페어링',
        en: 'Device Pairing',
        icon: Smartphone,
        countText: `${navStats.onlineDevices}/${navStats.totalActiveDevices}`,
      },
      {
        href: '/admin/logs',
        ko: '작업자별 입력 로그',
        en: 'Worker Audit Logs',
        icon: ClipboardList,
        countText: `${navStats.auditLogCount}`,
      },
      {
        href: '/admin/employees',
        ko: '직원 · 비자 · 급여',
        en: 'Employees & Visa',
        icon: Users,
        countText:
          navStats.hrAlertCount > 0
            ? `!${navStats.hrAlertCount}`
            : `${navStats.activeEmployeeCount}`,
        alert: navStats.hrAlertCount > 0,
      },
      {
        href: '/admin/calendar',
        ko: '일정 캘린더',
        en: 'Schedule Calendar',
        icon: CalendarDays,
        countText: `${navStats.calendarMemoCount}`,
      },
    ],
    [navStats]
  );

  const currentTitle = useMemo(() => {
    const matchedKey = Object.keys(ROUTE_TITLES).find(
      (k) => pathname === k || pathname.startsWith(`${k}/`)
    );
    return matchedKey
      ? ROUTE_TITLES[matchedKey]
      : { ko: 'BaleSync ERP', en: 'Admin' };
  }, [pathname]);

  const handleOpenFieldWindow = useCallback(() => {
    if (typeof window === 'undefined') return;
    const popup = window.open(
      '/field',
      'BaleSyncFieldWindow',
      'width=440,height=860,noopener=no'
    );
    if (!popup) setSplitPreviewOpen(true);
    else popup.focus();
  }, []);

  const handleCurrencyChange = useCallback(
    (next: CurrencyCode) => setCurrency(next),
    [setCurrency]
  );

  const formattedExchangeRate = useMemo(() => {
    const rounded = Math.round(exchangeRateKrw);
    return rounded.toLocaleString('en-US');
  }, [exchangeRateKrw]);

  const exchangeRateTooltip = useMemo(() => {
    const rawTime =
      exchangeRateMeta.updatedAt ?? state.organization.exchange_rate_updated_at;
    if (!rawTime) {
      return `기준 환율 1 USD = ₩${formattedExchangeRate} (클릭하여 실시간 환율 동기화)`;
    }
    const d = new Date(rawTime);
    const timeStr = Number.isNaN(d.getTime())
      ? rawTime
      : d.toLocaleTimeString('ko-KR', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
    const modeLabel =
      exchangeRateMeta.source === 'fallback'
        ? '기본 환율'
        : `실시간 동기화 (${timeStr})`;
    return `${modeLabel} · 1 USD = ₩${exchangeRateKrw.toLocaleString('en-US', {
      maximumFractionDigits: 2,
    })} · 클릭하여 즉시 새로고침`;
  }, [
    exchangeRateKrw,
    exchangeRateMeta.source,
    exchangeRateMeta.updatedAt,
    formattedExchangeRate,
    state.organization.exchange_rate_updated_at,
  ]);

  if (!isAdminAuthLoaded) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-xs"
        style={{ background: 'var(--ux-page)', color: 'var(--ux-ink-3)' }}
      >
        관리자 인증 상태를 확인하는 중...
      </div>
    );
  }

  if (!adminRole) {
    return <AdminLoginGate />;
  }

  const isOwner = adminRole === 'OWNER';

  return (
    <div
      className="min-h-screen flex"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 좌측 슬림 사이드바 (w-60) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 shrink-0 border-r flex flex-col transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          background: 'var(--ux-surface)',
          borderColor: 'var(--ux-line)',
        }}
        aria-label="관리자 메뉴 (Admin Navigation)"
      >
        <div
          className="h-14 px-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <Link
            href="/admin/production"
            prefetch
            className="flex items-center gap-2.5 min-w-0 focus:outline-none"
          >
            <span
              className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 text-white"
              style={{
                background: 'var(--ux-accent)',
                boxShadow: '0 8px 18px -10px var(--ux-accent)',
              }}
            >
              <Boxes className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-bold tracking-tight leading-none">
                BaleSync
              </div>
              <div
                className="text-[11px] truncate mt-1 leading-none"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                {state.organization.name.split('(')[0].trim()}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg"
            style={{ color: 'var(--ux-ink-2)' }}
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5대 메뉴 (즉시 프리패치 적용) */}
        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            if (!isAdminAuthLoaded) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-xs"
        style={{ background: 'var(--ux-page)', color: 'var(--ux-ink-3)' }}
      >
        관리자 인증 상태를 확인하는 중...
      </div>
    );
  }

  if (!adminRole) {
    return <AdminLoginGate />;
  }

  const isOwner = adminRole === 'OWNER';

  return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                aria-current={isActive ? 'page' : undefined}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-all"
                style={{
                  background: isActive ? 'var(--ux-accent-soft)' : 'transparent',
                  color: isActive ? 'var(--ux-ink)' : 'var(--ux-ink-2)',
                  boxShadow: isActive
                    ? 'inset 0 0 0 1px color-mix(in srgb, var(--ux-accent) 26%, transparent)'
                    : 'none',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={{
                      color: isActive ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold leading-tight truncate">
                      {item.ko}
                    </div>
                    <div
                      className="text-[10.5px] leading-tight truncate mt-0.5"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      {item.en}
                    </div>
                  </div>
                </div>

                {isHydrated && item.countText && (
                  <span
                    className="shrink-0 text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full"
                    style={{
                      background: item.alert
                        ? 'var(--ux-warn-soft)'
                        : isActive
                          ? 'var(--ux-surface)'
                          : 'var(--ux-surface-2)',
                      color: item.alert
                        ? 'var(--ux-warn)'
                        : isActive
                          ? 'var(--ux-accent)'
                          : 'var(--ux-ink-3)',
                    }}
                  >
                    {item.countText}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* 태블릿 앱(.apk) 설치 바로가기 */}
        <div className="px-2.5 pb-2.5">
          <Link
            href="/download"
            prefetch
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors hover:opacity-90"
            style={{
              background: 'var(--ux-surface-2)',
              color: 'var(--ux-ink)',
              border: '1px solid var(--ux-line)',
            }}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Download
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--ux-accent)' }}
              />
              <span className="truncate">태블릿 앱 (.apk)</span>
            </span>
            <span
              className="text-[10px] font-mono shrink-0"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              /download
            </span>
          </Link>
        </div>

        {/* 하단 미니멀 상태바 */}
        <div
          className="px-3.5 py-3 border-t flex items-center justify-between gap-2 text-[11px]"
          style={{
            borderColor: 'var(--ux-line)',
            color: 'var(--ux-ink-3)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: 'var(--ux-mint)' }}
            />
            <span className="truncate font-medium">
              {syncMode === 'SUPABASE' ? 'Supabase Live' : 'LAN Sync Ready'}
            </span>
          </div>

          {isOwner ? (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="관리자 설정 · 재고 0 리셋 · 보안 비밀번호 (Owner Only)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer hover:opacity-80 font-semibold"
              style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink)' }}
            >
              <Settings className="w-3 h-3" />
              <span>설정</span>
            </button>
          ) : (
            <span
              title="설정 메뉴는 사장님(Owner) 권한 전용입니다"
              className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold"
              style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-3)' }}
            >
              직원 모드
            </span>
          )}
        </div>
      </aside>

      {/* 우측 메인 영역 */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* 단일 행 글래스 헤더 (h-14) */}
        <header
          className="sticky top-0 z-30 h-14 backdrop-blur-md border-b px-4 lg:px-6 flex items-center justify-between gap-3"
          style={{
            background: 'var(--ux-glass)',
            borderColor: 'var(--ux-line)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg"
              style={{ color: 'var(--ux-ink-2)' }}
              aria-label="메뉴 열기"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-[15px] font-bold tracking-tight truncate">
                {currentTitle.ko}
              </h1>
              <span
                className="hidden sm:inline text-xs font-medium truncate"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                {currentTitle.en}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="lx-input inline-flex items-center gap-1.5 h-8 px-2.5 text-xs">
              <Calendar
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--ux-ink-3)' }}
              />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                aria-label="작업 기준일 (Work Date)"
                className="bg-transparent text-xs font-semibold tabular-nums focus:outline-none cursor-pointer"
              />
            </label>

            <div
              className="hidden sm:inline-flex items-center h-8 p-0.5 rounded-[10px]"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
              role="group"
              aria-label="통화 전환 (Currency)"
            >
              {(['USD', 'KRW'] as const).map((c) => {
                const active = currency === c;
                if (!isAdminAuthLoaded) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-xs"
        style={{ background: 'var(--ux-page)', color: 'var(--ux-ink-3)' }}
      >
        관리자 인증 상태를 확인하는 중...
      </div>
    );
  }

  if (!adminRole) {
    return <AdminLoginGate />;
  }

  const isOwner = adminRole === 'OWNER';

  return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleCurrencyChange(c)}
                    className="h-7 px-2.5 rounded-[8px] text-[11px] font-semibold transition-all cursor-pointer"
                    style={{
                      background: active ? 'var(--ux-surface)' : 'transparent',
                      color: active ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                      boxShadow: active
                        ? '0 2px 6px -2px var(--ux-shadow-strong)'
                        : 'none',
                    }}
                  >
                    {c === 'USD' ? 'USD $' : 'KRW ₩'}
                  </button>
                );
              })}
            </div>

            {/* 실시간 현재 환율 배지 (원화/달러 스왑 옆) */}
            <button
              type="button"
              onClick={() => void refreshExchangeRate(true)}
              disabled={exchangeRateMeta.isRefreshing}
              title={exchangeRateTooltip}
              aria-label="실시간 현재 환율 새로고침 (Refresh Live Exchange Rate)"
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[10px] text-[11px] font-semibold tabular-nums transition-colors cursor-pointer hover:opacity-90 disabled:opacity-60"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
                color: 'var(--ux-ink-2)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{
                  background:
                    exchangeRateMeta.source === 'fallback'
                      ? 'var(--ux-warn)'
                      : 'var(--ux-mint)',
                }}
              />
              <span className="font-mono font-bold" style={{ color: 'var(--ux-ink)' }}>
                $1 = ₩{formattedExchangeRate}
              </span>
              <RefreshCw
                className={`w-3 h-3 shrink-0 ${
                  exchangeRateMeta.isRefreshing ? 'animate-spin' : ''
                }`}
                style={{ color: 'var(--ux-ink-3)' }}
              />
            </button>

            {/* Lucian #447 낮밤 다크/라이트 테마 스위치 */}
            <LucianThemeToggle />

            {/* 현재 로그인 역할 배지 + 로그아웃 */}
            <div
              className="hidden lg:inline-flex items-center gap-1.5 h-8 pl-2.5 pr-1 rounded-[10px] text-[11px] font-bold"
              style={{
                background: isOwner ? 'var(--ux-accent-soft)' : 'var(--ux-mint-soft)',
                color: isOwner ? 'var(--ux-accent)' : 'var(--ux-mint)',
              }}
            >
              {isOwner ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isOwner ? '사장님' : '사무직원'}</span>
              <button
                type="button"
                onClick={logoutAdmin}
                title="로그아웃 (Sign Out)"
                className="p-1 rounded-md hover:opacity-80 cursor-pointer"
                style={{ color: 'inherit' }}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 현장 화면 열기 + 분할 프리뷰 */}
            <div className="inline-flex items-center">
              <button
                type="button"
                onClick={handleOpenFieldWindow}
                className="lx-btn-primary inline-flex items-center gap-1.5 h-8 px-3 !rounded-r-none text-xs cursor-pointer"
                title="모바일 현장 화면 미리보기 / 새 창 열기 (/field)"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">현장 화면 (/field)</span>
                <span className="md:hidden">/field</span>
              </button>
              <button
                type="button"
                onClick={() => setSplitPreviewOpen((prev) => !prev)}
                aria-pressed={splitPreviewOpen}
                title="우측 분할 미리보기 열기/닫기"
                className="inline-flex items-center justify-center h-8 w-8 rounded-r-[10px] border-l border-white/20 text-white transition-colors cursor-pointer"
                style={{
                  background: splitPreviewOpen ? 'var(--ux-mint)' : 'var(--ux-accent)',
                  filter: splitPreviewOpen ? 'none' : 'brightness(0.92)',
                }}
              >
                <Columns2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 flex min-w-0">
          <main className="flex-1 min-w-0 p-4 lg:p-6">
            {!isHydrated ? (
              <div className="space-y-4">
                <div className="lx-card h-16" />
                <div className="lx-card h-96" />
              </div>
            ) : (
              children
            )}
          </main>

          {splitPreviewOpen && (
            <aside
              className="hidden xl:flex w-[400px] shrink-0 border-l flex-col sticky top-14 h-[calc(100vh-3.5rem)]"
              style={{
                background: 'var(--ux-surface)',
                borderColor: 'var(--ux-line)',
              }}
              aria-label="현장 모바일 프리뷰 (Field Preview)"
            >
              <div
                className="h-11 px-3 border-b flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--ux-line)' }}
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewRoute('/field/pair');
                      setIframeKey((k) => k + 1);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                    style={{
                      background:
                        previewRoute === '/field/pair'
                          ? 'var(--ux-accent-soft)'
                          : 'transparent',
                      color:
                        previewRoute === '/field/pair'
                          ? 'var(--ux-accent)'
                          : 'var(--ux-ink-3)',
                    }}
                  >
                    PIN 페어링
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewRoute('/field/work');
                      setIframeKey((k) => k + 1);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                    style={{
                      background:
                        previewRoute !== '/field/pair'
                          ? 'var(--ux-accent-soft)'
                          : 'transparent',
                      color:
                        previewRoute !== '/field/pair'
                          ? 'var(--ux-accent)'
                          : 'var(--ux-ink-3)',
                    }}
                  >
                    현장 카운터
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIframeKey((k) => k + 1)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--ux-ink-2)' }}
                    title="새로고침"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={previewRoute}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg"
                    style={{ color: 'var(--ux-ink-2)' }}
                    title="새 탭으로 열기"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setSplitPreviewOpen(false)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--ux-ink-2)' }}
                    title="닫기"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <iframe
                key={`${previewRoute}-${iframeKey}`}
                ref={iframeRef}
                src={previewRoute}
                title="BaleSync Field Preview"
                className="flex-1 w-full border-0"
                style={{ background: 'var(--ux-page)' }}
              />
            </aside>
          )}
        </div>
      </div>
      <AdminSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onDemoResetDone={() => setIframeKey((prev) => prev + 1)}
      />
    </div>
  );
}
