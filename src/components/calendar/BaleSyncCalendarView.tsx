'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Lock,
  Ship,
} from 'lucide-react';
import { LucianCalendarMemoDrawer } from './LucianCalendarMemoDrawer';
import {
  getCalendarMemoColorSpec,
  getCalendarMemoStickerSpec,
} from './calendarStickyPresets';
import {
  getKoreanHolidayInfo,
  getTodayKstDateStr,
} from '@/lib/utils/korean-holidays';
import type {
  CalendarMemoColorKey,
  CalendarMemoStickerKey,
  CalendarStickyMemo,
  Employee,
  LeaveRecord,
  Shipment,
} from '@/types/balesync';
import './lucian-calendar-memo.css';

export interface BaleSyncCalendarViewProps {
  memos: CalendarStickyMemo[];
  employees?: Employee[];
  leaveRecords?: LeaveRecord[];
  shipments?: Shipment[];
  /** true 시 직원 포털(/staff) 전용: 나만보기(isPrivate) 메모 완전 차단 + 읽기 전용 */
  readOnly?: boolean;
  canPrivate?: boolean;
  initialDate?: string;
  onCreateMemo?: (payload: {
    dateKey: string;
    color: CalendarMemoColorKey;
    sticker: CalendarMemoStickerKey;
    title: string;
    content: string;
    isPinned: boolean;
    isPrivate?: boolean;
  }) => void;
  onUpdateMemo?: (
    id: string,
    patch: Partial<
      Pick<
        CalendarStickyMemo,
        'color' | 'sticker' | 'title' | 'content' | 'isPinned' | 'isDone' | 'isPrivate'
      >
    >
  ) => void;
  onDeleteMemo?: (id: string) => void;
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * BaleSyncCalendarView — '옷장정리' 월간 6주 Lucian 포스트잇 캘린더 1:1 이식 컴포넌트
 * - 대한민국 공휴일 + Lucian 6색 포스트잇 리본 + 우측 스프링 슬라이드 드로어
 * - 연차(승인/대기), 컨테이너 출고일, 외국인 비자 만료일 배지 통합 표시
 */
export function BaleSyncCalendarView({
  memos,
  employees = [],
  leaveRecords = [],
  shipments = [],
  readOnly = false,
  canPrivate = true,
  initialDate,
  onCreateMemo,
  onUpdateMemo,
  onDeleteMemo,
}: BaleSyncCalendarViewProps) {
  const todayKey = getTodayKstDateStr();
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      return new Date(`${initialDate}T00:00:00`);
    }
    return new Date(`${todayKey}T00:00:00`);
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(
    initialDate || todayKey
  );

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const employeeById = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days: { date: Date; isCurrentMonth: boolean }[] = [];
    for (let i = startDay - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, daysInPrevMonth - i),
        isCurrentMonth: false,
      });
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({ date: new Date(year, month, i), isCurrentMonth: true });
    }
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
    }
    return days;
  }, [year, month]);

  const memosByDate = useMemo(() => {
    const map: Record<string, CalendarStickyMemo[]> = {};
    for (const memo of memos) {
      if (!memo.dateKey) continue;
      // 직원 포털 읽기 전용 모드에서는 사장님 나만보기(isPrivate) 메모 이중 차단
      if (readOnly && memo.isPrivate) continue;
      if (!map[memo.dateKey]) map[memo.dateKey] = [];
      map[memo.dateKey].push(memo);
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }
    return map;
  }, [memos, readOnly]);

  const leavesByDate = useMemo(() => {
    const map: Record<string, Array<{ leave: LeaveRecord; employee?: Employee }>> = {};
    for (const leave of leaveRecords) {
      if (leave.status === 'REJECTED') continue;
      if (!map[leave.leave_date]) map[leave.leave_date] = [];
      map[leave.leave_date].push({
        leave,
        employee: employeeById.get(leave.employee_id),
      });
    }
    return map;
  }, [employeeById, leaveRecords]);

  const shipmentsByDate = useMemo(() => {
    const map: Record<string, Shipment[]> = {};
    for (const s of shipments) {
      if (!s.ship_date) continue;
      if (!map[s.ship_date]) map[s.ship_date] = [];
      map[s.ship_date].push(s);
    }
    return map;
  }, [shipments]);

  const visaExpiringByDate = useMemo(() => {
    const map: Record<string, Employee[]> = {};
    if (readOnly) return map;
    for (const emp of employees) {
      if (emp.status !== 'ACTIVE' || !emp.is_foreigner || !emp.visa_expiry_date) {
        continue;
      }
      if (!map[emp.visa_expiry_date]) map[emp.visa_expiry_date] = [];
      map[emp.visa_expiry_date].push(emp);
    }
    return map;
  }, [employees, readOnly]);

  const handleShiftSelectedDate = (deltaDays: number) => {
    if (!selectedDate) return;
    const base = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(base.getTime())) return;
    base.setDate(base.getDate() + deltaDays);
    const nextKey = toDateKey(base);
    setSelectedDate(nextKey);
    if (base.getFullYear() !== year || base.getMonth() !== month) {
      setCurrentDate(new Date(base.getFullYear(), base.getMonth(), 1));
    }
  };

  const dayHeaders = ['일', '월', '화', '수', '목', '금', '토'];
  const isDrawerOpen = Boolean(selectedDate);

  const drawerNode = (
    <LucianCalendarMemoDrawer
      selectedDate={selectedDate}
      memos={selectedDate ? memosByDate[selectedDate] || [] : []}
      dayLeaves={selectedDate ? leavesByDate[selectedDate] || [] : []}
      dayShipments={selectedDate ? shipmentsByDate[selectedDate] || [] : []}
      dayVisaExpiring={selectedDate ? visaExpiringByDate[selectedDate] || [] : []}
      readOnly={readOnly}
      canPrivate={canPrivate}
      onClose={() => setSelectedDate(null)}
      onShiftDate={handleShiftSelectedDate}
      onCreateMemo={onCreateMemo}
      onUpdateMemo={onUpdateMemo}
      onDeleteMemo={onDeleteMemo}
    />
  );

  return (
    <div className={`lcm-shell ${isDrawerOpen ? 'is-drawer-open' : ''}`}>
      {/* 좌측 월간 캘린더 */}
      <div className="lcm-calendar-col">
        <div className="lx-card p-3 sm:p-5">
          {/* 상단 월 네비게이션 */}
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <button
              type="button"
              onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
              aria-label="이전 달"
              className="lx-btn-ghost w-9 h-9 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center">
              <h2 className="text-base sm:text-lg font-extrabold tabular-nums">
                {year}년 {month + 1}월
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCurrentDate(new Date(`${todayKey}T00:00:00`));
                  setSelectedDate(todayKey);
                }}
                className="text-xs font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--ux-accent)' }}
              >
                오늘로 이동 ({todayKey})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
              aria-label="다음 달"
              className="lx-btn-ghost w-9 h-9 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* 요일 헤더 */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {dayHeaders.map((day, i) => (
              <div
                key={day}
                className="text-center text-[11px] font-bold py-1"
                style={{
                  color:
                    i === 0
                      ? 'var(--ux-danger)'
                      : i === 6
                        ? 'var(--ux-accent)'
                        : 'var(--ux-ink-3)',
                }}
              >
                {day}
              </div>
            ))}
          </div>

          {/* 6주 그리드 */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarDays.map(({ date, isCurrentMonth }, idx) => {
              const dateKey = toDateKey(date);
              const isToday = dateKey === todayKey;
              const isSelected = dateKey === selectedDate;
              const dow = date.getDay();
              const holidayInfo = getKoreanHolidayInfo(dateKey);
              const isRedDay = dow === 0 || holidayInfo.isPublicHoliday;

              const dayMemos = memosByDate[dateKey] || [];
              const dayLeaves = leavesByDate[dateKey] || [];
              const dayShipments = shipmentsByDate[dateKey] || [];
              const dayVisas = visaExpiringByDate[dateKey] || [];

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedDate(isSelected ? null : dateKey)}
                  className="relative overflow-hidden min-w-0 flex flex-col items-stretch justify-start text-left rounded-xl transition-all cursor-pointer tabular-nums min-h-[72px] sm:min-h-[112px] p-1 sm:p-2"
                  style={{
                    opacity: isCurrentMonth ? 1 : 0.35,
                    background: isSelected
                      ? 'var(--ux-accent-soft)'
                      : isRedDay && isCurrentMonth
                        ? 'color-mix(in srgb, var(--ux-danger) 5%, var(--ux-surface))'
                        : 'var(--ux-surface)',
                    border: isSelected
                      ? '1.5px solid var(--ux-accent)'
                      : isToday
                        ? '1.5px solid color-mix(in srgb, var(--ux-accent) 45%, transparent)'
                        : '1px solid var(--ux-line)',
                  }}
                >
                  {/* 날짜 헤더 */}
                  <div className="w-full flex items-center justify-between gap-1 min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className="text-[11px] sm:text-xs font-extrabold leading-none shrink-0"
                        style={
                          isToday
                            ? {
                                background: 'var(--ux-accent)',
                                color: '#FFFFFF',
                                width: 20,
                                height: 20,
                                borderRadius: 999,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }
                            : {
                                color: isRedDay
                                  ? 'var(--ux-danger)'
                                  : dow === 6
                                    ? 'var(--ux-accent)'
                                    : 'var(--ux-ink)',
                              }
                        }
                      >
                        {date.getDate()}
                      </span>
                      {holidayInfo.holidayName && isCurrentMonth && (
                        <span
                          className="hidden lg:inline text-[9.5px] font-bold truncate"
                          style={{ color: 'var(--ux-danger)' }}
                        >
                          {holidayInfo.holidayName}
                        </span>
                      )}
                    </div>

                    {dayVisas.length > 0 && (
                      <span
                        className="hidden sm:inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-extrabold shrink-0"
                        style={{
                          background: 'var(--ux-danger-soft)',
                          color: 'var(--ux-danger)',
                        }}
                        title={`비자 만료일: ${dayVisas.map((e) => e.name_ko).join(', ')}`}
                      >
                        <AlertTriangle className="w-2.5 h-2.5" />
                        비자
                      </span>
                    )}
                  </div>

                  {/* 포스트잇 메모 리본 (PC) */}
                  {dayMemos.length > 0 && (
                    <>
                      <div className="hidden sm:flex flex-col gap-1 mt-1.5 w-full min-w-0">
                        {dayMemos.slice(0, 2).map((memo) => {
                          const cSpec = getCalendarMemoColorSpec(memo.color);
                          const sSpec = getCalendarMemoStickerSpec(memo.sticker);
                          const StkIcon = sSpec.Icon;
                          return (
                            <span
                              key={memo.id}
                              style={{ ['--note-accent' as string]: cSpec.swatchHex }}
                              className={`lcm-cell-ribbon ${cSpec.isDarkSurface ? 'is-dark' : ''} ${
                                memo.isDone ? 'is-done' : ''
                              }`}
                            >
                              {memo.isPrivate ? (
                                <Lock className="w-2.5 h-2.5 shrink-0 text-amber-500" />
                              ) : (
                                <StkIcon
                                  className="w-2.5 h-2.5 shrink-0"
                                  style={{
                                    color: cSpec.isDarkSurface
                                      ? '#FDE047'
                                      : sSpec.tintHex,
                                  }}
                                />
                              )}
                              <span className="truncate">
                                {memo.title || memo.content}
                              </span>
                            </span>
                          );
                        })}
                        {dayMemos.length > 2 && (
                          <span
                            className="text-[9.5px] font-bold pl-1"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            +{dayMemos.length - 2} 메모
                          </span>
                        )}
                      </div>

                      {/* 모바일 컬러 도트 */}
                      <div className="flex sm:hidden items-center gap-1 mt-1">
                        {dayMemos.slice(0, 3).map((memo) => (
                          <span
                            key={`d-${memo.id}`}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor: getCalendarMemoColorSpec(memo.color)
                                .swatchHex,
                            }}
                          />
                        ))}
                      </div>
                    </>
                  )}

                  {/* 하단 연동 배지 (연차 / 출고) */}
                  {(dayLeaves.length > 0 || dayShipments.length > 0) && (
                    <div className="mt-auto pt-1 flex flex-wrap gap-1 w-full">
                      {dayLeaves.length > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-bold"
                          style={{
                            background: dayLeaves.some(
                              (l) => l.leave.status === 'PENDING'
                            )
                              ? 'var(--ux-warn-soft)'
                              : 'var(--ux-mint-soft)',
                            color: dayLeaves.some(
                              (l) => l.leave.status === 'PENDING'
                            )
                              ? 'var(--ux-warn)'
                              : 'var(--ux-mint)',
                          }}
                        >
                          <CalendarOff className="w-2.5 h-2.5 shrink-0" />
                          <span>연차 {dayLeaves.length}</span>
                        </span>
                      )}
                      {dayShipments.length > 0 && (
                        <span
                          className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[9.5px] font-bold"
                          style={{
                            background: 'var(--ux-accent-soft)',
                            color: 'var(--ux-accent)',
                          }}
                        >
                          <Ship className="w-2.5 h-2.5 shrink-0" />
                          <span>출고 {dayShipments.length}</span>
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 데스크톱 우측 스프링 슬라이드 메모 드로어 */}
      <div className="hidden lg:flex lcm-desktop-drawer-wrap">{drawerNode}</div>

      {/* 모바일/태블릿 슬라이드 시트 */}
      <div className="lg:hidden">
        <div
          className={`lcm-mobile-backdrop ${isDrawerOpen ? 'is-open' : ''}`}
          onClick={() => setSelectedDate(null)}
        />
        <div className={`lcm-mobile-sheet ${isDrawerOpen ? 'is-open' : ''}`}>
          {drawerNode}
        </div>
      </div>
    </div>
  );
}
