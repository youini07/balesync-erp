'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarOff,
  CheckCircle2,
  Clock3,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  computeEmployeeLeaveBalance,
  LEAVE_TYPE_META,
} from '@/lib/utils/hr-calc';
import type { Employee, LeaveRecord, LeaveType } from '@/types/balesync';

export interface LeaveTabProps {
  employees: Employee[];
  leaveRecords: LeaveRecord[];
  defaultDate: string;
  onRequestLeave: (params: {
    employeeId: string;
    leaveDate: string;
    leaveType: LeaveType;
    reason: string;
    requestedBy: 'STAFF_SELF' | 'ADMIN';
  }) => { ok: boolean; error?: string };
  onReviewLeave: (
    leaveId: string,
    decision: 'APPROVED' | 'REJECTED',
    rejectReason?: string
  ) => void;
  onDeleteLeave: (leaveId: string) => void;
}

/**
 * 연차 신청 결재(승인/거부) + 직원별 잔여 연차 현황판 + 데스크 직접 등록
 */
export function LeaveTab({
  employees,
  leaveRecords,
  defaultDate,
  onRequestLeave,
  onReviewLeave,
  onDeleteLeave,
}: LeaveTabProps) {
  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status !== 'RESIGNED'),
    [employees]
  );
  const empById = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const currentYear = defaultDate.slice(0, 4);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // 데스크 직접 연차 등록 폼
  const [empId, setEmpId] = useState(activeEmployees[0]?.id ?? '');
  const [leaveDate, setLeaveDate] = useState(defaultDate);
  const [leaveType, setLeaveType] = useState<LeaveType>('ANNUAL');
  const [reason, setReason] = useState('');

  const pendingLeaves = useMemo(
    () => leaveRecords.filter((l) => l.status === 'PENDING'),
    [leaveRecords]
  );

  const handleDirectCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmpId = empId || activeEmployees[0]?.id;
    if (!targetEmpId) return;
    const res = onRequestLeave({
      employeeId: targetEmpId,
      leaveDate,
      leaveType,
      reason,
      requestedBy: 'ADMIN',
    });
    if (res.ok) {
      setReason('');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. 사무실 직접 연차·휴가 등록 (즉시 승인 반영) */}
      <section className="lx-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            사무실 연차·휴가 직접 등록 (Office Leave Registration)
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
            등록 즉시 승인되며 출근부·잔여연차·캘린더에 자동 반영됩니다.
          </span>
        </div>
        <form
          onSubmit={handleDirectCreate}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs"
        >
          <div className="sm:col-span-3 space-y-1">
            <label className="font-semibold">직원 선택</label>
            <select
              value={empId || activeEmployees[0]?.id || ''}
              onChange={(e) => setEmpId(e.target.value)}
              className="lx-input w-full h-9 px-2.5"
            >
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name_ko} ({e.department})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="font-semibold">휴가 날짜</label>
            <input
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="lx-input w-full h-9 px-2.5 font-mono"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label className="font-semibold">휴가 종류</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              className="lx-input w-full h-9 px-2.5"
            >
              {(Object.keys(LEAVE_TYPE_META) as LeaveType[]).map((k) => (
                <option key={k} value={k}>
                  {LEAVE_TYPE_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="font-semibold">사유</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="사유 입력"
              className="lx-input w-full h-9 px-2.5"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="lx-btn-primary w-full h-9 inline-flex items-center justify-center gap-1 text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>연차 등록</span>
            </button>
          </div>
        </form>
      </section>

      {/* 미처리 대기 건이 남아 있을 때만 결재함 표시 */}
      {pendingLeaves.length > 0 && (
        <section className="lx-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock3 className="w-4 h-4" style={{ color: 'var(--ux-warn)' }} />
              <h3 className="text-sm font-bold">
                미처리 연차·휴가 확인 (Pending Leave)
              </h3>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums"
                style={{
                  background: 'var(--ux-warn-soft)',
                  color: 'var(--ux-warn)',
                }}
              >
                {pendingLeaves.length}건 대기
              </span>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              승인 시 출근부·잔여연차·캘린더에 자동 반영됩니다.
            </span>
          </div>

          <div className="space-y-2">
            {pendingLeaves.map((leave) => {
              const emp = empById.get(leave.employee_id);
              const isRejecting = rejectingId === leave.id;
              return (
                <div
                  key={leave.id}
                  className="lx-sub rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold">
                        {emp?.name_ko ?? '직원'}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono"
                        style={{
                          background: 'var(--ux-accent-soft)',
                          color: 'var(--ux-accent)',
                        }}
                      >
                        {leave.leave_date}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          background: 'var(--ux-warn-soft)',
                          color: 'var(--ux-warn)',
                        }}
                      >
                        {LEAVE_TYPE_META[leave.leave_type].shortLabel}
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--ux-ink-2)' }}>
                      사유: {leave.reason}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isRejecting ? (
                      <>
                        <input
                          type="text"
                          autoFocus
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="거부 사유 입력 (예: 컨테이너 상차일)"
                          className="lx-input h-8 w-52 px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onReviewLeave(leave.id, 'REJECTED', rejectReason);
                            setRejectingId(null);
                            setRejectReason('');
                          }}
                          className="h-8 px-3 rounded-lg text-xs font-bold text-white cursor-pointer"
                          style={{ background: 'var(--ux-danger)' }}
                        >
                          거부 확정
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(null);
                            setRejectReason('');
                          }}
                          className="lx-btn-ghost h-8 px-2.5 text-xs cursor-pointer"
                        >
                          취소
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onReviewLeave(leave.id, 'APPROVED')}
                          className="h-8 px-3.5 rounded-lg text-xs font-extrabold text-white inline-flex items-center gap-1 cursor-pointer"
                          style={{ background: 'var(--ux-mint)' }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>승인 (Approve)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(leave.id);
                            setRejectReason('');
                          }}
                          className="h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            background: 'var(--ux-danger-soft)',
                            color: 'var(--ux-danger)',
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>거부 (Reject)</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. 직원별 연간 연차 잔여 현황 */}
      <section className="lx-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <CalendarOff className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
            <span>{currentYear}년 직원별 연차 잔여 현황 (Annual Leave Balance)</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {activeEmployees.map((emp) => {
            const bal = computeEmployeeLeaveBalance(emp, leaveRecords, currentYear);
            const pct =
              bal.total > 0 ? Math.min(100, Math.round((bal.used / bal.total) * 100)) : 0;

            return (
              <div key={emp.id} className="lx-sub rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {emp.name_ko}
                    </div>
                    <div className="text-[10.5px] truncate" style={{ color: 'var(--ux-ink-3)' }}>
                      {emp.department}
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <span
                      className="text-base font-black"
                      style={{ color: 'var(--ux-accent)' }}
                    >
                      {bal.remaining}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                      {' '}
                      / {bal.total}일
                    </span>
                  </div>
                </div>

                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ background: 'var(--ux-surface-3)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      background:
                        bal.remaining <= 2 ? 'var(--ux-danger)' : 'var(--ux-mint)',
                    }}
                  />
                </div>

                <div
                  className="flex items-center justify-between text-[10.5px] tabular-nums"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  <span>사용 {bal.used}일</span>
                  {bal.pending > 0 ? (
                    <span style={{ color: 'var(--ux-warn)' }}>
                      승인대기 {bal.pending}일
                    </span>
                  ) : (
                    <span>잔여 {bal.remaining}일</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. 전체 연차 등록 이력 */}
      <section className="lx-card p-4 space-y-3">
        <h3 className="text-sm font-bold">
          전체 연차·휴가 이력 (Leave History)
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2 px-3">휴가일</th>
                <th className="py-2 px-3">직원</th>
                <th className="py-2 px-3">유형 (차감)</th>
                <th className="py-2 px-3">사유 / 거부 사유</th>
                <th className="py-2 px-3">결재 상태</th>
                <th className="py-2 px-3 text-right">관리</th>
              </tr>
            </thead>
            <tbody>
              {leaveRecords.map((l) => {
                const emp = empById.get(l.employee_id);
                return (
                  <tr key={l.id} className="lx-table-row">
                    <td className="py-2 px-3 font-mono font-bold">{l.leave_date}</td>
                    <td className="py-2 px-3 font-semibold">
                      {emp?.name_ko ?? l.employee_id}
                    </td>
                    <td className="py-2 px-3">
                      {LEAVE_TYPE_META[l.leave_type].shortLabel} ({l.days}일)
                    </td>
                    <td className="py-2 px-3">
                      <div>{l.reason}</div>
                      {l.reject_reason && (
                        <div
                          className="text-[10.5px] font-semibold"
                          style={{ color: 'var(--ux-danger)' }}
                        >
                          거부 사유: {l.reject_reason}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                        style={{
                          background:
                            l.status === 'APPROVED'
                              ? 'var(--ux-mint-soft)'
                              : l.status === 'REJECTED'
                                ? 'var(--ux-danger-soft)'
                                : 'var(--ux-warn-soft)',
                          color:
                            l.status === 'APPROVED'
                              ? 'var(--ux-mint)'
                              : l.status === 'REJECTED'
                                ? 'var(--ux-danger)'
                                : 'var(--ux-warn)',
                        }}
                      >
                        {l.status === 'APPROVED'
                          ? '승인됨 (Approved)'
                          : l.status === 'REJECTED'
                            ? '거부됨 (Rejected)'
                            : '승인대기 (Pending)'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteLeave(l.id)}
                        className="p-1 rounded cursor-pointer hover:opacity-75"
                        style={{ color: 'var(--ux-danger)' }}
                        title="기록 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
