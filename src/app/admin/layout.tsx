// Lucian UX/UI Prompt #417 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#417
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  Calendar,
  CalendarDays,
  ChevronLeft,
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
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { LucianThemeToggle } from '@/components/lucian';
import { AdminLoginGate } from '@/components/admin/auth/AdminLoginGate';
import { AdminSettingsModal } from '@/components/admin/settings/AdminSettingsModal';
import { useBaleSync } from '@/lib/store/balesync-store';
import { getExpiryStatus } from '@/lib/utils/hr-calc';
import type { CurrencyCode } from '@/types/balesync';
import '@/components/lucian/lucian-417.css';

/**
 * 온누리엘디 무역 (Onnuri LD Trading) — 사내 전용 PC 통합 관제 레이아웃 (/admin/*)
 * - 최상단 1번 메뉴로 '일정 캘린더'를 배치하고, Lucian #417 스프링 슬라이딩 선택 배경 및 레일 접기를 적용했습니다.
 * - 과도한 배지·그림자를 제거하고 1px 헤어라인과 정갈한 타이포그래피 위계로 가독성을 높였습니다.
 */

interface NavItemConfig {
  href: string;
  ko: string;
  en: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  countText?: string;
  alert?: boolean;
}

interface NavGroupConfig {
  id: string;
  labelKo: string;
  labelEn: string;
  items: NavItemConfig[];
}

const ROUTE_TITLES: Record<string, { ko: string; en: string }> = {
  '/admin/calendar': { ko: '일정 캘린더', en: 'Schedule Calendar' },
  '/admin/finance': { ko: '매출 · 손익 관리', en: 'Revenue & P&L' },
  '/admin/employees': { ko: '직원 · 비자 · 급여', en: 'Employees & Payroll' },
  '/admin/production': { ko: '일일 생산 관제', en: 'Daily Production' },
  '/admin/inventory': { ko: '현재고 및 자산 현황', en: 'Current Inventory' },
  '/admin/shipments': { ko: '컨테이너 출고/선적', en: 'Container & Shipment' },
  '/admin/items': { ko: '품목 및 단가표', en: 'Item & Price Master' },
  '/admin/devices': { ko: '현장 기기 페어링', en: 'Device Pairing' },
  '/admin/logs': { ko: '작업자별 입력 로그', en: 'Worker Audit Logs' },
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
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [splitPreviewOpen, setSplitPreviewOpen] = useState(false);
  const [previewRoute, setPreviewRoute] = useState<string>('/field');
  const [iframeKey, setIframeKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const navWrapRef = useRef<HTMLDivElement>(null);
  const activeIndicatorRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const indicatorInitRef = useRef(false);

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

  // 일정 캘린더를 최상단(#1)에 고정하고, 3개 실무 그룹으로 정돈
  const navGroups = useMemo<NavGroupConfig[]>(
    () => [
      {
        id: 'schedule-hr',
        labelKo: '일정 · 손익 · 인사',
        labelEn: 'Schedule & HR',
        items: [
          {
            href: '/admin/calendar',
            ko: '일정 캘린더',
            en: 'Schedule Calendar',
            icon: CalendarDays,
            countText: `${navStats.calendarMemoCount}`,
          },
          {
            href: '/admin/finance',
            ko: '매출 · 손익 관리',
            en: 'Revenue & P&L',
            icon: TrendingUp,
          },
          {
            href: '/admin/employees',
            ko: '직원 · 비자 · 급여',
            en: 'Employees & Payroll',
            icon: Users,
            countText:
              navStats.hrAlertCount > 0
                ? `!${navStats.hrAlertCount}`
                : `${navStats.activeEmployeeCount}`,
            alert: navStats.hrAlertCount > 0,
          },
        ],
      },
      {
        id: 'factory-export',
        labelKo: '공장 · 수출',
        labelEn: 'Factory & Export',
        items: [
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
        ],
      },
      {
        id: 'field-logs',
        labelKo: '현장 · 이력',
        labelEn: 'Field & Audit',
        items: [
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
        ],
      },
    ],
    [navStats]
  );

  const activeHref = useMemo(() => {
    for (const group of navGroups) {
      for (const item of group.items) {
        if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
          return item.href;
        }
      }
    }
    return '/admin/calendar';
  }, [navGroups, pathname]);

  // Lucian #417: 활성 메뉴 위치로 슬라이딩 배경 동기화
  const syncActiveIndicator = useCallback(
    (instant: boolean) => {
      const wrap = navWrapRef.current;
      const pl = activeIndicatorRef.current;
      const link = linkRefs.current[activeHref];
      if (!wrap || !pl || !link) return;

      const wrapRect = wrap.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();
      const topOffset = linkRect.top - wrapRect.top + wrap.scrollTop;

      if (instant) pl.style.transition = 'none';
      pl.style.setProperty('--py', `${topOffset}px`);
      pl.style.height = `${linkRect.height}px`;
      pl.style.opacity = '1';

      if (instant) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (activeIndicatorRef.current) {
              activeIndicatorRef.current.style.transition = '';
            }
          });
        });
      }
    },
    [activeHref]
  );

  useEffect(() => {
    if (!adminRole) return;
    const instant = !indicatorInitRef.current;
    indicatorInitRef.current = true;
    const raf = requestAnimationFrame(() => syncActiveIndicator(instant));
    return () => cancelAnimationFrame(raf);
  }, [adminRole, railCollapsed, syncActiveIndicator]);

  useEffect(() => {
    if (!adminRole) return;
    const onResize = () => syncActiveIndicator(true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [adminRole, syncActiveIndicator]);

  const currentTitle = useMemo(() => {
    const matchedKey = Object.keys(ROUTE_TITLES).find(
      (k) => pathname === k || pathname.startsWith(`${k}/`)
    );
    return matchedKey
      ? ROUTE_TITLES[matchedKey]
      : { ko: '온누리엘디 무역', en: 'Onnuri LD ERP' };
  }, [pathname]);

  const orgShortName = useMemo(
    () => state.organization.name.split('(')[0].trim() || '온누리엘디 무역',
    [state.organization.name]
  );

  const handleOpenFieldWindow = useCallback(() => {
    if (typeof window === 'undefined') return;
    const popup = window.open(
      '/field',
      'OnnuriLDFieldWindow',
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
        온누리엘디 무역 관리자 세션을 확인하는 중...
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
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 좌측 온누리엘디 무역 전용 사이드바 (Lucian #417 슬라이딩 인디케이터 + 레일 접기) */}
      <aside
        className={`u417-sb fixed inset-y-0 left-0 z-50 shrink-0 border-r flex flex-col lg:static lg:translate-x-0 ${
          railCollapsed ? 'is-rail' : ''
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        style={{
          background: 'var(--ux-surface)',
          borderColor: 'var(--ux-line)',
        }}
        aria-label="온누리엘디 무역 관리자 메뉴 (Onnuri LD Admin Navigation)"
      >
        {/* 데스크톱 사이드바 접기/펼치기 버튼 (Lucian #417) */}
        <button
          type="button"
          onClick={() => setRailCollapsed((prev) => !prev)}
          aria-expanded={!railCollapsed}
          aria-label={railCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
          title={railCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
          className="u417-tg hidden lg:grid cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {/* 온누리엘디 무역 전용 브랜드 헤더 */}
        <div
          className="h-14 px-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <Link
            href="/admin/calendar"
            prefetch
            className="flex items-center gap-2.5 min-w-0 focus:outline-none"
          >
            <OnnuriBrandMark size="md" />
            <div className="u417-lb min-w-0">
              <div className="text-[14px] font-extrabold tracking-tight leading-none truncate">
                {orgShortName}
              </div>
              <div
                className="text-[10px] font-semibold tracking-[0.04em] uppercase truncate mt-1 leading-none"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                ONNURI LD · 전용 ERP
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--ux-ink-2)' }}
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3그룹 네비게이션 (일정 캘린더 최상단 1번 고정) */}
        <nav
          ref={navWrapRef}
          className="u417-nav-wrap flex-1 px-2.5 py-3 overflow-y-auto space-y-4"
        >
          <div
            ref={activeIndicatorRef}
            className="u417-pl"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />

          {navGroups.map((group) => (
            <div key={group.id} className="space-y-0.5">
              {!railCollapsed && (
                <div
                  className="px-2.5 pb-1 flex items-center justify-between text-[10px] font-semibold tracking-wide"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  <span>{group.labelKo}</span>
                  <span className="opacity-70">{group.labelEn}</span>
                </div>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeHref === item.href;

                return (
                  <Link
                    key={item.href}
                    ref={(el) => {
                      linkRefs.current[item.href] = el;
                    }}
                    href={item.href}
                    prefetch
                    title={`${item.ko} (${item.en})`}
                    aria-current={isActive ? 'page' : undefined}
                    className={`u417-it ${railCollapsed ? 'justify-center px-0' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className="w-[17px] h-[17px] shrink-0"
                        style={{
                          color: isActive ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                        }}
                      />
                      <div className="u417-lb min-w-0">
                        <div className="text-[13px] font-semibold leading-tight truncate">
                          {item.ko}
                        </div>
                        <div
                          className="text-[10px] leading-tight truncate mt-0.5"
                          style={{ color: 'var(--ux-ink-3)' }}
                        >
                          {item.en}
                        </div>
                      </div>
                    </div>

                    {isHydrated && item.countText && !railCollapsed && (
                      <span
                        className="shrink-0 text-[11px] font-semibold tabular-nums"
                        style={
                          item.alert
                            ? {
                                background: 'var(--ux-warn-soft)',
                                color: 'var(--ux-warn)',
                                padding: '1px 6px',
                                borderRadius: 6,
                              }
                            : {
                                color: isActive ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                              }
                        }
                      >
                        {item.countText}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* 사내 보조 앱 바로가기 (직원 포털 / 태블릿 APK) */}
        {!railCollapsed && (
          <div className="px-2.5 pb-2.5 grid grid-cols-2 gap-1.5">
            <Link
              href="/staff"
              prefetch
              className="flex items-center justify-center gap-1.5 h-8 px-2 rounded-lg text-[11px] font-semibold transition-colors hover:opacity-85"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink-2)',
                border: '1px solid var(--ux-line)',
              }}
              title="직원 셀프 포털 (/staff)"
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ux-mint)' }} />
              <span className="truncate">직원 앱</span>
            </Link>
            <Link
              href="/download"
              prefetch
              className="flex items-center justify-center gap-1.5 h-8 px-2 rounded-lg text-[11px] font-semibold transition-colors hover:opacity-85"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink-2)',
                border: '1px solid var(--ux-line)',
              }}
              title="태블릿 설치 파일 (.apk)"
            >
              <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ux-accent)' }} />
              <span className="truncate">태블릿 APK</span>
            </Link>
          </div>
        )}

        {/* 하단 미니멀 상태바 */}
        <div
          className="px-3 py-2.5 border-t flex items-center justify-between gap-2 text-[11px]"
          style={{
            borderColor: 'var(--ux-line)',
            color: 'var(--ux-ink-3)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: 'var(--ux-mint)' }}
              title={syncMode === 'SUPABASE' ? 'Cloud Sync' : 'Live Sync'}
            />
            {!railCollapsed && (
              <span className="truncate font-medium">
                {syncMode === 'SUPABASE' ? 'Cloud Live' : '실시간 동기화'}
              </span>
            )}
          </div>

          {!railCollapsed &&
            (isOwner ? (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="관리자 설정 · 재고 0 리셋 · 보안 비밀번호 (Owner Only)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors cursor-pointer hover:opacity-80 font-semibold"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink)',
                }}
              >
                <Settings className="w-3 h-3" />
                <span>설정</span>
              </button>
            ) : (
              <span
                title="설정 메뉴는 대표(Owner) 권한 전용입니다"
                className="px-2 py-0.5 rounded text-[10px] font-semibold"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink-3)',
                }}
              >
                직원 모드
              </span>
            ))}
        </div>
      </aside>

      {/* 우측 메인 영역 */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* 정제된 단일 행 헤더 (h-14) */}
        <header
          className="sticky top-0 z-30 h-14 backdrop-blur-md border-b px-4 lg:px-6 flex items-center justify-between gap-3"
          style={{
            background: 'var(--ux-glass)',
            borderColor: 'var(--ux-line)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--ux-ink-2)' }}
              aria-label="메뉴 열기"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-baseline gap-2 min-w-0">
              <span
                className="hidden xl:inline text-[11px] font-semibold shrink-0"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                {orgShortName}
              </span>
              <span
                className="hidden xl:inline text-[11px]"
                style={{ color: 'var(--ux-line-2)' }}
              >
                /
              </span>
              <h1 className="text-[15px] font-bold tracking-tight truncate">
                {currentTitle.ko}
              </h1>
              <span
                className="hidden sm:inline text-[11.5px] font-medium truncate"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                {currentTitle.en}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* 그룹 1: 작업 기준일 + 통화/환율 */}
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
              className="hidden sm:inline-flex items-center h-8 p-0.5 rounded-[8px]"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
              role="group"
              aria-label="통화 전환 (Currency)"
            >
              {(['USD', 'KRW'] as const).map((c) => {
                const active = currency === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleCurrencyChange(c)}
                    className="h-7 px-2 rounded-[6px] text-[11px] font-semibold transition-all cursor-pointer"
                    style={{
                      background: active ? 'var(--ux-surface)' : 'transparent',
                      color: active ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                      boxShadow: active
                        ? '0 1px 2px var(--ux-shadow-strong)'
                        : 'none',
                    }}
                  >
                    {c === 'USD' ? 'USD $' : 'KRW ₩'}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void refreshExchangeRate(true)}
              disabled={exchangeRateMeta.isRefreshing}
              title={exchangeRateTooltip}
              aria-label="실시간 현재 환율 새로고침 (Refresh Live Exchange Rate)"
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] text-[11px] font-semibold tabular-nums transition-colors cursor-pointer hover:opacity-90 disabled:opacity-60"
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
              <span
                className="font-mono font-bold"
                style={{ color: 'var(--ux-ink)' }}
              >
                $1 = ₩{formattedExchangeRate}
              </span>
              <RefreshCw
                className={`w-3 h-3 shrink-0 ${
                  exchangeRateMeta.isRefreshing ? 'animate-spin' : ''
                }`}
                style={{ color: 'var(--ux-ink-3)' }}
              />
            </button>

            <span
              className="hidden md:block w-px h-5 mx-0.5"
              style={{ background: 'var(--ux-line-2)' }}
              aria-hidden="true"
            />

            {/* 그룹 2: 테마 + 계정 + 현장 화면 */}
            <LucianThemeToggle />

            <div
              className="hidden lg:inline-flex items-center gap-1.5 h-8 pl-2.5 pr-1 rounded-[8px] text-[11px] font-semibold border"
              style={{
                background: 'var(--ux-surface)',
                borderColor: 'var(--ux-line-2)',
                color: 'var(--ux-ink)',
              }}
            >
              {isOwner ? (
                <ShieldCheck
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--ux-accent)' }}
                />
              ) : (
                <UserCheck
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--ux-mint)' }}
                />
              )}
              <span>{isOwner ? '대표' : '사무실'}</span>
              <button
                type="button"
                onClick={logoutAdmin}
                title="로그아웃 (Sign Out)"
                className="p-1 rounded hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="inline-flex items-center">
              <button
                type="button"
                onClick={handleOpenFieldWindow}
                className="lx-btn-primary inline-flex items-center gap-1.5 h-8 px-3 !rounded-r-none text-xs cursor-pointer"
                title="현장 작업자 카운터 새 창 열기 (/field)"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">현장 화면</span>
                <span className="md:hidden">/field</span>
              </button>
              <button
                type="button"
                onClick={() => setSplitPreviewOpen((prev) => !prev)}
                aria-pressed={splitPreviewOpen}
                title="우측 분할 미리보기 열기/닫기"
                className="inline-flex items-center justify-center h-8 w-8 rounded-r-[8px] border-l border-white/20 text-white transition-colors cursor-pointer"
                style={{
                  background: splitPreviewOpen
                    ? 'var(--ux-mint)'
                    : 'var(--ux-accent)',
                  filter: splitPreviewOpen ? 'none' : 'brightness(0.9)',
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
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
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
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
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
                    className="p-1.5 rounded-md cursor-pointer"
                    style={{ color: 'var(--ux-ink-2)' }}
                    title="새로고침"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={previewRoute}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-md"
                    style={{ color: 'var(--ux-ink-2)' }}
                    title="새 탭으로 열기"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setSplitPreviewOpen(false)}
                    className="p-1.5 rounded-md cursor-pointer"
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
                title="온누리엘디 무역 현장 카운터 프리뷰"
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
