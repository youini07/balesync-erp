'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Lock,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import {
  LucianDownloadButton,
  LucianPayTypePicker,
} from '@/components/lucian';
import {
  computeMonthlyPayrollForEmployee,
  PAY_TYPE_LABEL,
} from '@/lib/utils/hr-calc';
import type { AttendanceRecord, Employee, PayType } from '@/types/balesync';

export interface PayrollTabProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  orgName: string;
  defaultMonth: string; // 'YYYY-MM'
  isOwner: boolean;
  onUpdateEmployeePay?: (
    emp: Employee,
    patch: Pick<
      Employee,
      | 'pay_type'
      | 'base_pay_krw'
      | 'include_weekly_holiday_pay'
      | 'overtime_multiplier'
      | 'holiday_multiplier'
      | 'monthly_allowance_krw'
      | 'monthly_deduction_krw'
    >
  ) => void;
}

interface PayEditDraft {
  pay_type: PayType;
  base_pay_krw: string;
  include_weekly_holiday_pay: boolean;
  overtime_multiplier: string;
  holiday_multiplier: string;
  monthly_allowance_krw: string;
  monthly_deduction_krw: string;
}

/**
 * 대표(OWNER) 전용 월별 급여 자동 정산표
 * - 시급제(Hourly) · 월급제(Monthly) · 일당제(Daily) 필터 및 소계 집계
 * - 행 내 [급여 설정] 인라인 패널로 시급 ↔ 월급 즉시 전환 및 실시간 재계산
 * - 1클릭 계좌 복사 + 온누리엘디 급여대장(.xlsx) 출력
 */
export function PayrollTab({
  employees,
  attendanceRecords,
  orgName,
  defaultMonth,
  isOwner,
  onUpdateEmployeePay,
}: PayrollTabProps) {
  const [month, setMonth] = useState(defaultMonth);
  const [payFilter, setPayFilter] = useState<'ALL' | PayType>('ALL');
  const [copiedEmpId, setCopiedEmpId] = useState<string | null>(null);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<PayEditDraft | null>(null);
  const [savedEmpId, setSavedEmpId] = useState<string | null>(null);

  const allPayrollRows = useMemo(() => {
    return employees
      .filter((e) => e.status !== 'RESIGNED')
      .map((emp) =>
        computeMonthlyPayrollForEmployee(emp, attendanceRecords, month)
      );
  }, [attendanceRecords, employees, month]);

  const payrollRows = useMemo(() => {
    if (payFilter === 'ALL') return allPayrollRows;
    return allPayrollRows.filter((r) => r.employee.pay_type === payFilter);
  }, [allPayrollRows, payFilter]);

  const totals = useMemo(() => {
    let gross = 0;
    let deduction = 0;
    let net = 0;
    let hourlyCount = 0;
    let hourlyNet = 0;
    let monthlyCount = 0;
    let monthlyNet = 0;
    let dailyCount = 0;

    for (const r of allPayrollRows) {
      if (r.employee.pay_type === 'HOURLY') {
        hourlyCount += 1;
        hourlyNet += r.netPayKrw;
      } else if (r.employee.pay_type === 'MONTHLY') {
        monthlyCount += 1;
        monthlyNet += r.netPayKrw;
      } else {
        dailyCount += 1;
      }
    }

    for (const r of payrollRows) {
      gross += r.grossPayKrw;
      deduction += r.deductionKrw;
      net += r.netPayKrw;
    }

    return {
      gross,
      deduction,
      net,
      hourlyCount,
      hourlyNet,
      monthlyCount,
      monthlyNet,
      dailyCount,
    };
  }, [allPayrollRows, payrollRows]);

  if (!isOwner) {
    return (
      <div className="lx-card p-10 text-center space-y-2">
        <Lock
          className="w-7 h-7 mx-auto"
          style={{ color: 'var(--ux-ink-3)' }}
        />
        <h3 className="text-sm font-bold">
          급여 자동 정산 및 계좌 정보는 대표(Owner) 전용입니다.
        </h3>
        <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
          급여 기밀 보호를 위해 대표 계정으로 로그인한 경우에만 시급/월급 세팅·계좌 복사·급여대장 출력을 할 수 있습니다.
        </p>
      </div>
    );
  }

  const openInlineEdit = (emp: Employee) => {
    if (editingEmpId === emp.id) {
      setEditingEmpId(null);
      setEditDraft(null);
      return;
    }
    setEditingEmpId(emp.id);
    setEditDraft({
      pay_type: emp.pay_type,
      base_pay_krw: String(emp.base_pay_krw),
      include_weekly_holiday_pay: Boolean(emp.include_weekly_holiday_pay),
      overtime_multiplier: String(emp.overtime_multiplier || 1.5),
      holiday_multiplier: String(emp.holiday_multiplier || 1.5),
      monthly_allowance_krw: String(emp.monthly_allowance_krw || 0),
      monthly_deduction_krw: String(emp.monthly_deduction_krw || 0),
    });
  };

  const handleDraftPayTypeChange = (nextType: PayType) => {
    setEditDraft((prev) => {
      if (!prev) return prev;
      const cur = Math.max(0, Number(prev.base_pay_krw) || 0);
      let nextBase = cur;
      if (nextType === 'HOURLY' && cur > 100000) {
        nextBase = Math.max(10030, Math.round(cur / 209));
      } else if (nextType === 'MONTHLY' && cur < 500000) {
        nextBase = Math.max(2100000, Math.round((cur * 209) / 10000) * 10000);
      } else if (nextType === 'DAILY' && (cur < 30000 || cur > 1000000)) {
        nextBase = 100000;
      }
      return { ...prev, pay_type: nextType, base_pay_krw: String(nextBase) };
    });
  };

  const handleSaveInlineEdit = (emp: Employee) => {
    if (!editDraft || !onUpdateEmployeePay) return;
    onUpdateEmployeePay(emp, {
      pay_type: editDraft.pay_type,
      base_pay_krw: Math.max(0, Math.round(Number(editDraft.base_pay_krw) || 0)),
      include_weekly_holiday_pay:
        editDraft.pay_type === 'HOURLY' && editDraft.include_weekly_holiday_pay,
      overtime_multiplier: Math.max(1, Number(editDraft.overtime_multiplier) || 1.5),
      holiday_multiplier: Math.max(1, Number(editDraft.holiday_multiplier) || 1.5),
      monthly_allowance_krw: Math.max(
        0,
        Math.round(Number(editDraft.monthly_allowance_krw) || 0)
      ),
      monthly_deduction_krw: Math.max(
        0,
        Math.round(Number(editDraft.monthly_deduction_krw) || 0)
      ),
    });
    setEditingEmpId(null);
    setEditDraft(null);
    setSavedEmpId(emp.id);
    window.setTimeout(() => setSavedEmpId(null), 1600);
  };

  const handleCopyAccount = (emp: Employee) => {
    const text = `${emp.bank_name ?? ''} ${emp.bank_account ?? ''} (${
      emp.bank_holder || emp.name_ko
    })`.trim();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedEmpId(emp.id);
    window.setTimeout(() => setCopiedEmpId(null), 1600);
  };

  const handleExportExcel = async () => {
    const { exportMonthlyPayrollExcel } = await import(
      '@/lib/utils/excel-export'
    );
    await exportMonthlyPayrollExcel({
      month,
      orgName,
      rows: payrollRows,
    });
  };

  return (
    <div className="space-y-3.5">
      {/* 상단 정산월 · 시급/월급 필터 · 총 지급 요약 */}
      <div className="lx-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="lx-input inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-semibold">
              <Wallet className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
              <span>정산 월</span>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  if (e.target.value) setMonth(e.target.value);
                }}
                className="bg-transparent font-mono font-bold focus:outline-none cursor-pointer"
              />
            </label>

            {/* 시급제 / 월급제 필터 */}
            <div
              className="inline-flex items-center h-8 p-0.5 rounded-[8px] text-xs"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
              role="group"
              aria-label="급여 형태 필터"
            >
              {(
                [
                  { id: 'ALL', label: `전체 ${allPayrollRows.length}` },
                  { id: 'HOURLY', label: `시급제 ${totals.hourlyCount}` },
                  { id: 'MONTHLY', label: `월급제 ${totals.monthlyCount}` },
                  ...(totals.dailyCount > 0
                    ? [{ id: 'DAILY' as const, label: `일당제 ${totals.dailyCount}` }]
                    : []),
                ] as const
              ).map((tab) => {
                const active = payFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPayFilter(tab.id)}
                    className="h-7 px-2.5 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-all"
                    style={{
                      background: active ? 'var(--ux-surface)' : 'transparent',
                      color: active ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                      boxShadow: active
                        ? '0 1px 2px var(--ux-shadow-strong)'
                        : 'none',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <LucianDownloadButton
            label="월 급여대장 (.xlsx)"
            doneLabel="저장 완료"
            onDownload={handleExportExcel}
          />
        </div>

        {/* 정산 금액 요약 스트립 (시급제/월급제 소계 포함) */}
        <div
          className="pt-3 border-t flex flex-wrap items-baseline justify-between gap-4 text-xs tabular-nums"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <div className="flex flex-wrap items-baseline gap-6">
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                총 지급액 (Gross)
              </div>
              <div className="text-base font-bold mt-0.5 font-mono">
                ₩{totals.gross.toLocaleString('en-US')}
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                총 공제액 (Deduction)
              </div>
              <div
                className="text-base font-bold mt-0.5 font-mono"
                style={{ color: 'var(--ux-danger)' }}
              >
                -₩{totals.deduction.toLocaleString('en-US')}
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                실지급 합계 (Net Pay)
              </div>
              <div
                className="text-lg font-extrabold mt-0.5 font-mono"
                style={{ color: 'var(--ux-mint)' }}
              >
                ₩{totals.net.toLocaleString('en-US')}
              </div>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-4 text-[11px]"
            style={{ color: 'var(--ux-ink-3)' }}
          >
            <span>
              시급제 ({totals.hourlyCount}명){' '}
              <strong className="font-mono" style={{ color: 'var(--ux-ink)' }}>
                ₩{totals.hourlyNet.toLocaleString('en-US')}
              </strong>
            </span>
            <span>
              월급제 ({totals.monthlyCount}명){' '}
              <strong className="font-mono" style={{ color: 'var(--ux-ink)' }}>
                ₩{totals.monthlyNet.toLocaleString('en-US')}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* 직원별 급여 정산 테이블 (행 내 시급/월급 즉시 설정 지원) */}
      <div className="lx-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2.5 px-4 font-semibold">직원명 · 급여방식 (Pay Type)</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">출근 / 연차</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">정규 / 연장</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">기본급 · 주휴</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">연장·휴일수당</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">수당 / 공제</th>
                <th className="py-2.5 px-3 font-semibold text-right">실지급 예상액</th>
                <th className="py-2.5 px-4 font-semibold">급여 계좌 · 설정</th>
              </tr>
            </thead>
            <tbody className="text-xs tabular-nums">
              {payrollRows.map((row) => {
                const { employee: emp } = row;
                const extraPay = row.overtimePayKrw + row.holidayPayKrw;
                const isEditing = editingEmpId === emp.id && editDraft !== null;
                const payMeta = PAY_TYPE_LABEL[emp.pay_type];
                const payRateText =
                  emp.pay_type === 'HOURLY'
                    ? `₩${emp.base_pay_krw.toLocaleString('en-US')}/h`
                    : emp.pay_type === 'DAILY'
                      ? `₩${emp.base_pay_krw.toLocaleString('en-US')}/일`
                      : `₩${emp.base_pay_krw.toLocaleString('en-US')}/월`;

                return (
                  <React.Fragment key={emp.id}>
                    <tr
                      className="lx-table-row"
                      style={
                        savedEmpId === emp.id
                          ? { background: 'var(--ux-mint-soft)' }
                          : isEditing
                            ? { background: 'var(--ux-accent-soft)' }
                            : undefined
                      }
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold whitespace-nowrap">
                            {emp.name_ko}
                          </span>
                          <span
                            className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap"
                            style={{
                              background:
                                emp.pay_type === 'MONTHLY'
                                  ? 'var(--ux-accent-soft)'
                                  : 'var(--ux-surface-2)',
                              color:
                                emp.pay_type === 'MONTHLY'
                                  ? 'var(--ux-accent)'
                                  : 'var(--ux-ink-2)',
                            }}
                          >
                            {payMeta.ko} {payRateText}
                          </span>
                        </div>
                        <div
                          className="text-[10.5px] font-mono mt-1 truncate max-w-[300px]"
                          style={{ color: 'var(--ux-ink-3)' }}
                          title={row.formulaSummary}
                        >
                          {row.formulaSummary}
                        </div>
                      </td>

                      <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                        {row.workDays}일
                        {row.paidLeaveDays > 0 && (
                          <span style={{ color: 'var(--ux-mint)' }}>
                            {' '}
                            +{row.paidLeaveDays}연차
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                        {row.regularHours}h
                        {row.overtimeHours > 0 && (
                          <span style={{ color: 'var(--ux-warn)' }}>
                            {' '}
                            / +{row.overtimeHours}h
                          </span>
                        )}
                        {row.holidayHours > 0 && (
                          <span style={{ color: 'var(--ux-danger)' }}>
                            {' '}
                            / 휴{row.holidayHours}h
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                        <div className="font-semibold">
                          ₩{row.basePayKrw.toLocaleString('en-US')}
                        </div>
                        {row.weeklyHolidayPayKrw > 0 && (
                          <div
                            className="text-[10.5px]"
                            style={{ color: 'var(--ux-accent)' }}
                          >
                            주휴 +₩{row.weeklyHolidayPayKrw.toLocaleString('en-US')}
                          </div>
                        )}
                      </td>

                      <td
                        className="py-3 px-2.5 text-right font-mono font-semibold whitespace-nowrap"
                        style={{
                          color: extraPay > 0 ? 'var(--ux-warn)' : 'var(--ux-ink-3)',
                        }}
                      >
                        +₩{extraPay.toLocaleString('en-US')}
                      </td>

                      <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                        <div style={{ color: 'var(--ux-accent)' }}>
                          +₩{row.allowanceKrw.toLocaleString('en-US')}
                        </div>
                        <div style={{ color: 'var(--ux-danger)' }}>
                          -₩{row.deductionKrw.toLocaleString('en-US')}
                        </div>
                      </td>

                      <td
                        className="py-3 px-3 text-right font-mono text-sm font-extrabold whitespace-nowrap"
                        style={{ color: 'var(--ux-mint)' }}
                      >
                        ₩{row.netPayKrw.toLocaleString('en-US')}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            {emp.bank_account ? (
                              <>
                                <div className="text-[11px] font-semibold">
                                  {emp.bank_name} · {emp.bank_account}
                                </div>
                                <div
                                  className="text-[10px]"
                                  style={{ color: 'var(--ux-ink-3)' }}
                                >
                                  예금주 {emp.bank_holder || emp.name_ko}
                                </div>
                              </>
                            ) : (
                              <span
                                className="text-[11px]"
                                style={{ color: 'var(--ux-ink-3)' }}
                              >
                                계좌 미등록
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {emp.bank_account && (
                              <button
                                type="button"
                                onClick={() => handleCopyAccount(emp)}
                                className="lx-btn-ghost h-7 px-2 inline-flex items-center gap-1 text-[10.5px] cursor-pointer"
                                title="이체용 계좌정보 복사"
                              >
                                {copiedEmpId === emp.id ? (
                                  <>
                                    <Check
                                      className="w-3 h-3"
                                      style={{ color: 'var(--ux-mint)' }}
                                    />
                                    <span>복사됨</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>복사</span>
                                  </>
                                )}
                              </button>
                            )}

                            {onUpdateEmployeePay && (
                              <button
                                type="button"
                                onClick={() => openInlineEdit(emp)}
                                className="lx-btn-ghost h-7 px-2 inline-flex items-center gap-1 text-[10.5px] cursor-pointer"
                                style={
                                  isEditing
                                    ? {
                                        borderColor: 'var(--ux-accent)',
                                        color: 'var(--ux-accent)',
                                      }
                                    : undefined
                                }
                                title="시급제 / 월급제 변경 및 기준급여 수정"
                              >
                                {isEditing ? (
                                  <X className="w-3 h-3" />
                                ) : (
                                  <SlidersHorizontal className="w-3 h-3" />
                                )}
                                <span>{isEditing ? '닫기' : '급여 설정'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* 인라인 시급/월급 즉시 변경 패널 */}
                    {isEditing && editDraft && (
                      <tr
                        className="border-b"
                        style={{
                          borderColor: 'var(--ux-line)',
                          background: 'var(--ux-surface-2)',
                        }}
                      >
                        <td colSpan={8} className="p-4">
                          <div className="space-y-3 max-w-4xl">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-bold">
                                {emp.name_ko} 급여 계산 방식 세팅 (시급제 · 월급제 · 일당제 즉시 전환)
                              </div>
                              <span
                                className="text-[11px]"
                                style={{ color: 'var(--ux-ink-3)' }}
                              >
                                저장 시 {month} 정산표에 즉시 반영됩니다.
                              </span>
                            </div>

                            <LucianPayTypePicker
                              value={editDraft.pay_type}
                              onChange={handleDraftPayTypeChange}
                            />

                            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                              <div className="col-span-2 space-y-1">
                                <label className="text-[11px] font-semibold">
                                  {editDraft.pay_type === 'HOURLY'
                                    ? '시급 (₩/시간)'
                                    : editDraft.pay_type === 'DAILY'
                                      ? '일당 (₩/일)'
                                      : '월급 (₩/월)'}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step={editDraft.pay_type === 'MONTHLY' ? 50000 : 100}
                                  value={editDraft.base_pay_krw}
                                  onChange={(e) =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? { ...prev, base_pay_krw: e.target.value }
                                        : prev
                                    )
                                  }
                                  className="lx-input w-full h-8 px-2.5 font-mono font-bold"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold">
                                  연장 배율
                                </label>
                                <input
                                  type="number"
                                  step="0.1"
                                  min={1}
                                  value={editDraft.overtime_multiplier}
                                  onChange={(e) =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            overtime_multiplier: e.target.value,
                                          }
                                        : prev
                                    )
                                  }
                                  className="lx-input w-full h-8 px-2 font-mono"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold">
                                  휴일 배율
                                </label>
                                <input
                                  type="number"
                                  step="0.1"
                                  min={1}
                                  value={editDraft.holiday_multiplier}
                                  onChange={(e) =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            holiday_multiplier: e.target.value,
                                          }
                                        : prev
                                    )
                                  }
                                  className="lx-input w-full h-8 px-2 font-mono"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold">
                                  고정 수당 (₩)
                                </label>
                                <input
                                  type="number"
                                  step={10000}
                                  min={0}
                                  value={editDraft.monthly_allowance_krw}
                                  onChange={(e) =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            monthly_allowance_krw: e.target.value,
                                          }
                                        : prev
                                    )
                                  }
                                  className="lx-input w-full h-8 px-2 font-mono"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold">
                                  고정 공제 (₩)
                                </label>
                                <input
                                  type="number"
                                  step={10000}
                                  min={0}
                                  value={editDraft.monthly_deduction_krw}
                                  onChange={(e) =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            monthly_deduction_krw: e.target.value,
                                          }
                                        : prev
                                    )
                                  }
                                  className="lx-input w-full h-8 px-2 font-mono"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div>
                                {editDraft.pay_type === 'HOURLY' && (
                                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={editDraft.include_weekly_holiday_pay}
                                      onChange={(e) =>
                                        setEditDraft((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                include_weekly_holiday_pay:
                                                  e.target.checked,
                                              }
                                            : prev
                                        )
                                      }
                                    />
                                    <span>주휴수당 자동 합산 (+20%)</span>
                                  </label>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEmpId(null);
                                    setEditDraft(null);
                                  }}
                                  className="lx-btn-ghost h-8 px-3 text-xs cursor-pointer"
                                >
                                  취소
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineEdit(emp)}
                                  className="lx-btn-primary h-8 px-3.5 text-xs cursor-pointer"
                                >
                                  저장 및 즉시 재계산
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <div
          className="px-4 py-2.5 border-t text-[11px]"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
            color: 'var(--ux-ink-3)',
          }}
        >
          ※ 시급제는 출근 기록(정규·연장·휴일시간) 기준, 월급제는 고정 월급 + 연장/휴일수당(통상시급=월급÷209h) 기준으로 자동 계산됩니다. 4대보험·원천세 최종 신고는 세무사 확인을 권장합니다.
        </div>
      </div>
    </div>
  );
}
