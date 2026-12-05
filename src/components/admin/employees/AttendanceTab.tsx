'use client';

import React, { useMemo, useState } from 'react';
import { CalendarCheck2, Check, Clock, Sparkles } from 'lucide-react';
import { computeWorkHours } from '@/lib/utils/hr-calc';
import { getKoreanHolidayInfo } from '@/lib/utils/korean-holidays';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Employee,
} from '@/types/balesync';

export interface AttendanceTabProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  defaultDate: string;
  onSaveRecord: (params: Omit<AttendanceRecord, 'id' | 'updated_at'>) => void;
  onBulkMark: (params: {
    workDate: string;
    checkIn?: string;
    checkOut?: string;
    breakMinutes?: number;
    isHolidayWork?: boolean;
  }) => number;
}

const ATTENDANCE_STATUS_OPTIONS: Array<{ value: AttendanceStatus; label: string }> = [
  { value: 'PRESENT', label: '정상출근 (Present)' },
  { value: 'LATE', label: '지각/조퇴 (Late)' },
  { value: 'ANNUAL_LEAVE', label: '연차휴가 (Annual)' },
  { value: 'HALF_LEAVE', label: '반차 (Half Day)' },
  { value: 'ABSENT', label: '결근 (Absent)' },
  { value: 'OFF', label: '휴무 (Off)' },
];

interface DraftRow {
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  breakMinutes: number;
  isHolidayWork: boolean;
  note: string;
}

/**
 * 일별 직원 출퇴근·근무시간 체크표 (원클릭 전원 출근 + 정규/연장시간 자동 계산)
 */
export function AttendanceTab({
  employees,
  attendanceRecords,
  defaultDate,
  onSaveRecord,
  onBulkMark,
}: AttendanceTabProps) {
  const [workDate, setWorkDate] = useState(defaultDate);
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [savedFlashId, setSavedFlashId] = useState<string | null>(null);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status !== 'RESIGNED'),
    [employees]
  );

  const recordByEmp = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendanceRecords) {
      if (r.work_date === workDate) map.set(r.employee_id, r);
    }
    return map;
  }, [attendanceRecords, workDate]);

  const holidayInfo = useMemo(() => getKoreanHolidayInfo(workDate), [workDate]);

  const getRowDraft = (empId: string): DraftRow => {
    if (drafts[empId]) return drafts[empId];
    const saved = recordByEmp.get(empId);
    if (saved) {
      return {
        status: saved.status,
        checkIn: saved.check_in,
        checkOut: saved.check_out,
        breakMinutes: saved.break_minutes,
        isHolidayWork: saved.is_holiday_work,
        note: saved.note ?? '',
      };
    }
    return {
      status: 'PRESENT',
      checkIn: '08:30',
      checkOut: '17:30',
      breakMinutes: 60,
      isHolidayWork: holidayInfo.isNonOperatingDay,
      note: '',
    };
  };

  const updateDraft = (empId: string, patch: Partial<DraftRow>) => {
    setDrafts((prev) => ({
      ...prev,
      [empId]: { ...getRowDraft(empId), ...patch },
    }));
  };

  const commitRow = (empId: string) => {
    const d = getRowDraft(empId);
    const isWorking =
      d.status === 'PRESENT' || d.status === 'LATE' || d.status === 'HALF_LEAVE';
    const calc = isWorking
      ? computeWorkHours(d.checkIn, d.checkOut, d.breakMinutes)
      : { regularHours: 0, overtimeHours: 0 };

    onSaveRecord({
      employee_id: empId,
      work_date: workDate,
      status: d.status,
      check_in: isWorking ? d.checkIn : '',
      check_out: isWorking ? d.checkOut : '',
      break_minutes: isWorking ? d.breakMinutes : 0,
      regular_hours: calc.regularHours,
      overtime_hours: calc.overtimeHours,
      is_holiday_work: isWorking && d.isHolidayWork,
      note: d.note.trim() || undefined,
    });

    setSavedFlashId(empId);
    window.setTimeout(() => setSavedFlashId(null), 1500);
  };

  const handleBulk = () => {
    const cnt = onBulkMark({
      workDate,
      checkIn: '08:30',
      checkOut: '17:30',
      breakMinutes: 60,
      isHolidayWork: holidayInfo.isNonOperatingDay,
    });
    setDrafts({});
    setBulkNotice(
      cnt > 0
        ? `${workDate} 미입력 직원 ${cnt}명 일괄 출근(08:30~17:30) 등록 완료`
        : `${workDate} 이미 모든 재직 직원의 근태가 등록되어 있습니다.`
    );
    window.setTimeout(() => setBulkNotice(null), 3000);
  };

  return (
    <div className="space-y-3">
      {/* 상단 날짜 & 원클릭 전원 출근 바 */}
      <div className="lx-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="lx-input inline-flex items-center gap-1.5 h-9 px-3 text-xs font-bold">
            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>근무일자:</span>
            <input
              type="date"
              value={workDate}
              onChange={(e) => {
                if (e.target.value) {
                  setWorkDate(e.target.value);
                  setDrafts({});
                }
              }}
              className="bg-transparent font-mono focus:outline-none cursor-pointer"
            />
          </label>

          {holidayInfo.holidayName && (
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-bold"
              style={{ background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }}
            >
              공휴일: {holidayInfo.holidayName} (휴일근무 1.5x)
            </span>
          )}

          {bulkNotice && (
            <span
              className="text-xs font-semibold"
              style={{ color: 'var(--ux-mint)' }}
            >
              {bulkNotice}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleBulk}
          className="lx-btn-primary h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>전원 정상출근 일괄입력 (08:30~17:30)</span>
        </button>
      </div>

      {/* 직원별 출퇴근 테이블 */}
      <div className="lx-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2.5 px-4 font-semibold">직원명 (Employee)</th>
                <th className="py-2.5 px-2 font-semibold">근태 상태</th>
                <th className="py-2.5 px-2 font-semibold">출근 (In)</th>
                <th className="py-2.5 px-2 font-semibold">퇴근 (Out)</th>
                <th className="py-2.5 px-2 font-semibold text-center">휴게(분)</th>
                <th className="py-2.5 px-2 font-semibold text-center">휴일근무</th>
                <th className="py-2.5 px-2 font-semibold text-right">정규 / 연장</th>
                <th className="py-2.5 px-2 font-semibold">메모</th>
                <th className="py-2.5 px-4 font-semibold text-right">저장</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {activeEmployees.map((emp) => {
                const draft = getRowDraft(emp.id);
                const saved = recordByEmp.get(emp.id);
                const isWorking =
                  draft.status === 'PRESENT' ||
                  draft.status === 'LATE' ||
                  draft.status === 'HALF_LEAVE';
                const hours = isWorking
                  ? computeWorkHours(draft.checkIn, draft.checkOut, draft.breakMinutes)
                  : { regularHours: 0, overtimeHours: 0 };

                return (
                  <tr
                    key={emp.id}
                    className="lx-table-row"
                    style={
                      savedFlashId === emp.id
                        ? { background: 'var(--ux-mint-soft)' }
                        : undefined
                    }
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="font-bold">{emp.name_ko}</div>
                      <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                        {emp.department} · {saved ? '기록됨' : '미입력'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          updateDraft(emp.id, {
                            status: e.target.value as AttendanceStatus,
                          })
                        }
                        className="lx-input h-8 px-2 text-xs font-semibold"
                      >
                        {ATTENDANCE_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="time"
                        disabled={!isWorking}
                        value={draft.checkIn}
                        onChange={(e) =>
                          updateDraft(emp.id, { checkIn: e.target.value })
                        }
                        className="lx-input h-8 px-2 font-mono text-xs disabled:opacity-40"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="time"
                        disabled={!isWorking}
                        value={draft.checkOut}
                        onChange={(e) =>
                          updateDraft(emp.id, { checkOut: e.target.value })
                        }
                        className="lx-input h-8 px-2 font-mono text-xs disabled:opacity-40"
                      />
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={240}
                        step={15}
                        disabled={!isWorking}
                        value={draft.breakMinutes}
                        onChange={(e) =>
                          updateDraft(emp.id, {
                            breakMinutes: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="lx-input w-14 h-8 px-1.5 text-center font-mono text-xs disabled:opacity-40"
                      />
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <input
                        type="checkbox"
                        disabled={!isWorking}
                        checked={draft.isHolidayWork}
                        onChange={(e) =>
                          updateDraft(emp.id, { isHolidayWork: e.target.checked })
                        }
                      />
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-bold">{hours.regularHours}h</span>
                      {hours.overtimeHours > 0 && (
                        <span
                          className="ml-1 font-extrabold"
                          style={{ color: 'var(--ux-warn)' }}
                        >
                          +{hours.overtimeHours}h
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        value={draft.note}
                        onChange={(e) =>
                          updateDraft(emp.id, { note: e.target.value })
                        }
                        placeholder="비고"
                        className="lx-input h-8 w-28 px-2 text-xs"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => commitRow(emp.id)}
                        className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
                      >
                        {savedFlashId === emp.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
                            <span>저장됨</span>
                          </>
                        ) : (
                          <>
                            <CalendarCheck2 className="w-3.5 h-3.5" />
                            <span>저장</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
