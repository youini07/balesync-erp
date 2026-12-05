'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Lock, Wallet } from 'lucide-react';
import { LucianDownloadButton } from '@/components/lucian';
import { computeMonthlyPayrollForEmployee } from '@/lib/utils/hr-calc';
import type { AttendanceRecord, Employee } from '@/types/balesync';

export interface PayrollTabProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  orgName: string;
  defaultMonth: string; // 'YYYY-MM'
  isOwner: boolean;
}

/**
 * 사장님(OWNER) 전용 월별 급여 자동 정산표 + 원클릭 계좌번호 복사 + 급여대장 엑셀 출력
 */
export function PayrollTab({
  employees,
  attendanceRecords,
  orgName,
  defaultMonth,
  isOwner,
}: PayrollTabProps) {
  const [month, setMonth] = useState(defaultMonth);
  const [copiedEmpId, setCopiedEmpId] = useState<string | null>(null);

  const payrollRows = useMemo(() => {
    return employees
      .filter((e) => e.status !== 'RESIGNED')
      .map((emp) =>
        computeMonthlyPayrollForEmployee(emp, attendanceRecords, month)
      );
  }, [attendanceRecords, employees, month]);

  const totals = useMemo(() => {
    let gross = 0;
    let deduction = 0;
    let net = 0;
    let otHours = 0;
    for (const r of payrollRows) {
      gross += r.grossPayKrw;
      deduction += r.deductionKrw;
      net += r.netPayKrw;
      otHours += r.overtimeHours;
    }
    return {
      gross,
      deduction,
      net,
      otHours: Number(otHours.toFixed(1)),
    };
  }, [payrollRows]);

  if (!isOwner) {
    return (
      <div className="lx-card p-10 text-center space-y-2">
        <Lock
          className="w-8 h-8 mx-auto"
          style={{ color: 'var(--ux-ink-3)' }}
        />
        <h3 className="text-sm font-extrabold">
          급여 자동 정산 및 계좌 정보는 사장님(Owner) 전용입니다.
        </h3>
        <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
          급여 기밀 보호를 위해 사장님 계정으로 로그인한 경우에만 열람·계좌 복사·급여대장 엑셀 출력이 가능합니다.
        </p>
      </div>
    );
  }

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
    <div className="space-y-4">
      {/* 상단 정산월 선택 + 총 지급 요약 + 엑셀 */}
      <div className="lx-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <label className="lx-input inline-flex items-center gap-1.5 h-9 px-3 text-xs font-bold">
            <Wallet className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
            <span>정산 월:</span>
            <input
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
              className="bg-transparent font-mono focus:outline-none cursor-pointer"
            />
          </label>

          <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                총 지급액 (Gross)
              </div>
              <div className="text-base font-extrabold">
                ₩{totals.gross.toLocaleString('en-US')}
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                총 공제액 (Deduction)
              </div>
              <div className="text-base font-extrabold" style={{ color: 'var(--ux-danger)' }}>
                -₩{totals.deduction.toLocaleString('en-US')}
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                실지급 합계 (Net Pay)
              </div>
              <div className="text-lg font-black" style={{ color: 'var(--ux-mint)' }}>
                ₩{totals.net.toLocaleString('en-US')}
              </div>
            </div>
          </div>
        </div>

        <LucianDownloadButton
          label="월 급여대장 (.xlsx)"
          doneLabel="저장 완료"
          onDownload={handleExportExcel}
        />
      </div>

      {/* 직원별 급여 정산 테이블 */}
      <div className="lx-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2.5 px-4 font-semibold">직원명 / 급여형태</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">출근/연차</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">정규 / 연장 / 휴일</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">기본급</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">연장·휴일수당</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">수당 / 공제</th>
                <th className="py-2.5 px-3 font-semibold text-right">실지급 예상액</th>
                <th className="py-2.5 px-4 font-semibold">급여 계좌 (이체 복사)</th>
              </tr>
            </thead>
            <tbody className="text-xs tabular-nums">
              {payrollRows.map((row) => {
                const { employee: emp } = row;
                const extraPay = row.overtimePayKrw + row.holidayPayKrw;
                const payLabel =
                  emp.pay_type === 'HOURLY'
                    ? `시급 ₩${emp.base_pay_krw.toLocaleString('en-US')}`
                    : emp.pay_type === 'DAILY'
                      ? `일당 ₩${emp.base_pay_krw.toLocaleString('en-US')}`
                      : `월급 ₩${emp.base_pay_krw.toLocaleString('en-US')}`;

                return (
                  <tr key={emp.id} className="lx-table-row">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-extrabold">{emp.name_ko}</div>
                      <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                        {payLabel}
                      </div>
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                      {row.workDays}일
                      {row.paidLeaveDays > 0 && (
                        <span style={{ color: 'var(--ux-mint)' }}>
                          {' '}
                          (연차 {row.paidLeaveDays})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                      {row.regularHours}h /{' '}
                      <span style={{ color: 'var(--ux-warn)' }}>
                        +{row.overtimeHours}h
                      </span>
                      {row.holidayHours > 0 && (
                        <span style={{ color: 'var(--ux-danger)' }}>
                          {' '}
                          / 휴{row.holidayHours}h
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono font-semibold whitespace-nowrap">
                      ₩{row.basePayKrw.toLocaleString('en-US')}
                    </td>
                    <td
                      className="py-3 px-2.5 text-right font-mono font-semibold whitespace-nowrap"
                      style={{ color: extraPay > 0 ? 'var(--ux-warn)' : 'var(--ux-ink-3)' }}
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
                      className="py-3 px-3 text-right font-mono text-sm font-black whitespace-nowrap"
                      style={{ color: 'var(--ux-mint)' }}
                    >
                      ₩{row.netPayKrw.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {emp.bank_account ? (
                        <div className="flex items-center gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold">
                              {emp.bank_name} · {emp.bank_account}
                            </div>
                            <div
                              className="text-[10px]"
                              style={{ color: 'var(--ux-ink-3)' }}
                            >
                              예금주: {emp.bank_holder || emp.name_ko}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyAccount(emp)}
                            className="lx-btn-ghost h-7 px-2 inline-flex items-center gap-1 text-[10.5px] font-bold cursor-pointer shrink-0"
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
                        </div>
                      ) : (
                        <span style={{ color: 'var(--ux-ink-3)' }}>계좌 미등록</span>
                      )}
                    </td>
                  </tr>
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
          ※ 본 자동 급여 정산표는 출퇴근 기록·연장/휴일 배율 기반의 실무 참고용 계산치이며, 4대보험 요율 및 원천세 최종 신고는 세무사 확인을 권장합니다.
        </div>
      </div>
    </div>
  );
}
