'use client';

import React, { useMemo } from 'react';
import { Lock, Ship, StickyNote, Users } from 'lucide-react';
import { BaleSyncCalendarView } from '@/components/calendar/BaleSyncCalendarView';
import { useBaleSync } from '@/lib/store/balesync-store';

/**
 * 1. 일정 캘린더 & 포스트잇 메모 스튜디오 (/admin/calendar)
 * - 최상단 메인 화면: 중복 소개 배너를 제거하고 캘린더 본문에 시선이 바로 집중되도록 구성했습니다.
 */
export default function AdminCalendarPage() {
  const {
    state,
    adminRole,
    selectedDate,
    createCalendarMemo,
    updateCalendarMemo,
    deleteCalendarMemo,
  } = useBaleSync();

  const isOwner = adminRole === 'OWNER';
  const memos = useMemo(() => state.calendarMemos ?? [], [state.calendarMemos]);
  const privateCount = useMemo(
    () => memos.filter((m) => m.isPrivate).length,
    [memos]
  );
  const pendingLeaves = useMemo(
    () => (state.leaveRecords ?? []).filter((l) => l.status === 'PENDING').length,
    [state.leaveRecords]
  );

  return (
    <div className="space-y-3">
      {/* 1줄 미니멀 요약 스트립 (중복 제목 배너 제거) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <StickyNote className="w-3.5 h-3.5" style={{ color: 'var(--ux-warn)' }} />
            <span>포스트잇 메모</span>
            <strong className="font-mono" style={{ color: 'var(--ux-ink)' }}>
              {memos.length}
            </strong>
          </span>

          <span className="inline-flex items-center gap-1.5 font-medium">
            <Ship className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>선적 일정</span>
            <strong className="font-mono" style={{ color: 'var(--ux-ink)' }}>
              {state.shipments.length}
            </strong>
          </span>

          {pendingLeaves > 0 && (
            <span
              className="inline-flex items-center gap-1.5 font-semibold"
              style={{ color: 'var(--ux-warn)' }}
            >
              <Users className="w-3.5 h-3.5" />
              <span>연차 결재 대기 {pendingLeaves}건</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-[11px]">
          {isOwner && privateCount > 0 && (
            <span
              className="inline-flex items-center gap-1 font-semibold"
              style={{ color: 'var(--ux-warn)' }}
            >
              <Lock className="w-3 h-3" />
              <span>나만보기 {privateCount}</span>
            </span>
          )}
          <span style={{ color: 'var(--ux-ink-3)' }}>
            날짜 클릭 시 우측 포스트잇 메모 드로어가 열립니다
          </span>
        </div>
      </div>

      <BaleSyncCalendarView
        memos={isOwner ? memos : memos.filter((m) => !m.isPrivate)}
        employees={state.employees ?? []}
        leaveRecords={state.leaveRecords ?? []}
        shipments={state.shipments}
        readOnly={false}
        canPrivate={isOwner}
        initialDate={selectedDate}
        onCreateMemo={(payload) => createCalendarMemo(payload)}
        onUpdateMemo={(id, patch) => updateCalendarMemo(id, patch)}
        onDeleteMemo={(id) => deleteCalendarMemo(id)}
      />
    </div>
  );
}
