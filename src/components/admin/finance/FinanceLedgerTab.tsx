'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CopyPlus,
  ExternalLink,
  Plus,
  Repeat,
  Trash2,
  Users,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FINANCE_CATEGORY_META,
  INCOME_CATEGORIES,
  type MonthlyFinanceSummary,
} from '@/lib/utils/finance-calc';
import type {
  FinanceCategoryKey,
  FinanceEntry,
  FinanceEntryKind,
} from '@/types/balesync';

export interface FinanceLedgerTabProps {
  month: string;
  defaultDate: string;
  summary: MonthlyFinanceSummary;
  onAddEntry: (
    entry: Omit<
      FinanceEntry,
      'id' | 'org_id' | 'month_key' | 'created_at' | 'updated_at'
    >
  ) => void;
  onDeleteEntry: (id: string) => void;
  onCopyPrevRecurring: (month: string) => number;
}

/**
 * 직원 급여 자동연동 요약 + 고정비/수지전표(내수매출 · 부산물 매각 · 임대료 · 폐기물 등) 관리 탭
 */
export function FinanceLedgerTab({
  month,
  defaultDate,
  summary,
  onAddEntry,
  onDeleteEntry,
  onCopyPrevRecurring,
}: FinanceLedgerTabProps) {
  const [kind, setKind] = useState<FinanceEntryKind>('EXPENSE');
  const [category, setCategory] = useState<FinanceCategoryKey>('FACTORY_RENT');
  const [entryDate, setEntryDate] = useState(() =>
    defaultDate.startsWith(month) ? defaultDate : `${month}-01`
  );
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [memo, setMemo] = useState('');

  const [filterKind, setFilterKind] = useState<'ALL' | FinanceEntryKind>('ALL');
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  const categoryOptions =
    kind === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSwitchKind = (next: FinanceEntryKind) => {
    setKind(next);
    setCategory(next === 'INCOME' ? 'BYPRODUCT_SALES' : 'FACTORY_RENT');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(0, Math.round(Number(amount) || 0));
    if (!title.trim() || num <= 0) return;

    const targetDate = entryDate.startsWith(month) ? entryDate : `${month}-01`;
    onAddEntry({
      entry_date: targetDate,
      kind,
      category,
      title: title.trim(),
      amount_krw: num,
      is_recurring: isRecurring,
      counterparty: counterparty.trim() || undefined,
      memo: memo.trim() || undefined,
    });
    setTitle('');
    setAmount('');
    setCounterparty('');
    setMemo('');
    setIsRecurring(false);
  };

  const handleCopyPrev = () => {
    const cnt = onCopyPrevRecurring(month);
    setCopyMsg(
      cnt > 0
        ? `전월 반복 고정비 ${cnt}건을 ${month}에 복사했습니다.`
        : '전월에서 새로 복사할 반복 고정비 전표가 없습니다.'
    );
    window.setTimeout(() => setCopyMsg(null), 3000);
  };

  const filteredEntries = useMemo(() => {
    if (filterKind === 'ALL') return summary.monthEntries;
    return summary.monthEntries.filter((e) => e.kind === filterKind);
  }, [filterKind, summary.monthEntries]);

  return (
    <div className="space-y-4">
      {/* 1. 직원 급여 자동 연동 박스 (/admin/employees) */}
      <section className="lx-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Users
            className="w-4 h-4 mt-0.5 shrink-0"
            style={{ color: 'var(--ux-accent)' }}
          />
          <div className="space-y-0.5 text-xs">
            <div className="font-bold">
              직원 급여 자동 연동 ({month} · {summary.payrollRows.length}명)
            </div>
            <div className="tabular-nums" style={{ color: 'var(--ux-ink-2)' }}>
              총 지급액(Gross){' '}
              <strong className="font-mono" style={{ color: 'var(--ux-ink)' }}>
                ₩{summary.employeePayrollGrossKrw.toLocaleString('en-US')}
              </strong>{' '}
              (월급제 ₩{summary.monthlyPayrollKrw.toLocaleString('en-US')} · 시급/일당제 ₩
              {summary.hourlyPayrollKrw.toLocaleString('en-US')} · 실지급 ₩
              {summary.employeePayrollNetKrw.toLocaleString('en-US')})
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              수거 기사님 별도 급여나 4대보험 사업주 부담금은 아래 전표에서 [추가 인건비]로 입력하면 이중 합산 없이 깔끔하게 반영됩니다.
            </p>
          </div>
        </div>

        <Link
          href="/admin/employees"
          className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs shrink-0"
        >
          <span>시급 · 월급 상세 수정</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </section>

      {/* 2. 수동 수지전표 등록 폼 */}
      <section className="lx-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold">수입 · 지출 전표 빠른 등록</h3>
            <div
              className="inline-flex items-center h-7 p-0.5 rounded-[7px]"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
            >
              <button
                type="button"
                onClick={() => handleSwitchKind('EXPENSE')}
                className="h-6 px-2.5 rounded-[5px] text-[11px] font-semibold cursor-pointer"
                style={{
                  background:
                    kind === 'EXPENSE' ? 'var(--ux-danger-soft)' : 'transparent',
                  color: kind === 'EXPENSE' ? 'var(--ux-danger)' : 'var(--ux-ink-3)',
                }}
              >
                지출 (−)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchKind('INCOME')}
                className="h-6 px-2.5 rounded-[5px] text-[11px] font-semibold cursor-pointer"
                style={{
                  background:
                    kind === 'INCOME' ? 'var(--ux-mint-soft)' : 'transparent',
                  color: kind === 'INCOME' ? 'var(--ux-mint)' : 'var(--ux-ink-3)',
                }}
              >
                수입 (+)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {copyMsg && (
              <span className="text-[11px] font-medium" style={{ color: 'var(--ux-mint)' }}>
                {copyMsg}
              </span>
            )}
            <button
              type="button"
              onClick={handleCopyPrev}
              className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-[11px] cursor-pointer"
              title="전월에 '매월 고정' 체크된 임대료·기숙사비 등을 이번 달로 복사"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>전월 고정비 복사</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 text-xs items-end"
        >
          <div className="lg:col-span-2 space-y-1">
            <label className="text-[11px] font-semibold">거래일</label>
            <input
              type="date"
              required
              value={entryDate.startsWith(month) ? entryDate : `${month}-01`}
              onChange={(e) => setEntryDate(e.target.value)}
              className="lx-input w-full h-8 px-2 font-mono"
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="text-[11px] font-semibold">계정 과목</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FinanceCategoryKey)}
              className="lx-input w-full h-8 px-2"
            >
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {FINANCE_CATEGORY_META[c].ko}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="text-[11px] font-semibold">적요 (내용) *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'INCOME'
                  ? '예: 고철·책 매각 정산'
                  : '예: 원물 매입, 공장 월세, 전기요금'
              }
              className="lx-input w-full h-8 px-2.5"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label className="text-[11px] font-semibold">금액 (₩) *</label>
            <input
              type="number"
              required
              min={1}
              step={1000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="lx-input w-full h-8 px-2.5 font-mono font-bold text-right"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="lx-btn-primary w-full h-8 inline-flex items-center justify-center gap-1 text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>전표 추가</span>
            </button>
          </div>

          <div className="lg:col-span-4 space-y-1">
            <input
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder="거래처 (선택)"
              className="lx-input w-full h-7 px-2.5 text-[11px]"
            />
          </div>
          <div className="lg:col-span-5 space-y-1">
            <input
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="메모 (선택)"
              className="lx-input w-full h-7 px-2.5 text-[11px]"
            />
          </div>
          <div className="lg:col-span-3 flex items-center h-7">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
              />
              <span>매월 반복 고정비로 표시</span>
            </label>
          </div>
        </form>
      </section>

      {/* 3. 당월 수지전표 원장 테이블 */}
      <section className="lx-card overflow-hidden">
        <div
          className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <span className="font-bold">
            {month} 수지전표 내역 ({filteredEntries.length}건)
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'ALL', label: '전체' },
                { id: 'INCOME', label: '수입' },
                { id: 'EXPENSE', label: '지출' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterKind(f.id)}
                className="h-6 px-2.5 rounded text-[11px] font-semibold cursor-pointer"
                style={{
                  background:
                    filterKind === f.id ? 'var(--ux-accent-soft)' : 'transparent',
                  color:
                    filterKind === f.id ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2 px-4 font-semibold">거래일</th>
                <th className="py-2 px-2.5 font-semibold">구분</th>
                <th className="py-2 px-2.5 font-semibold">계정 과목</th>
                <th className="py-2 px-2.5 font-semibold">적요 / 메모</th>
                <th className="py-2 px-2.5 font-semibold">거래처</th>
                <th className="py-2 px-3 font-semibold text-right">금액 (KRW)</th>
                <th className="py-2 px-4 font-semibold text-right">삭제</th>
              </tr>
            </thead>
            <tbody className="text-xs tabular-nums">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-xs"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    등록된 수지전표가 없습니다. 위 폼에서 원물·수거 매입, 임대료, 폐기물 처리비, 부산물 매각 등을 입력하세요.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const meta = FINANCE_CATEGORY_META[entry.category];
                  const isInc = entry.kind === 'INCOME';
                  return (
                    <tr key={entry.id} className="lx-table-row">
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {entry.entry_date}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10.5px] font-semibold"
                          style={
                            isInc
                              ? {
                                  background: 'var(--ux-mint-soft)',
                                  color: 'var(--ux-mint)',
                                }
                              : {
                                  background: 'var(--ux-danger-soft)',
                                  color: 'var(--ux-danger)',
                                }
                          }
                        >
                          {isInc ? '수입' : '지출'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        {meta?.ko ?? entry.category}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <div className="flex items-center gap-1.5 font-medium">
                          <span>{entry.title}</span>
                          {entry.is_recurring && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.2 rounded"
                              style={{
                                background: 'var(--ux-surface-2)',
                                color: 'var(--ux-ink-3)',
                              }}
                              title="매월 반복 고정비"
                            >
                              <Repeat className="w-2.5 h-2.5" />
                              고정
                            </span>
                          )}
                        </div>
                        {entry.memo && (
                          <div
                            className="text-[10.5px]"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            {entry.memo}
                          </div>
                        )}
                      </td>
                      <td
                        className="py-2.5 px-2.5 whitespace-nowrap"
                        style={{ color: 'var(--ux-ink-2)' }}
                      >
                        {entry.counterparty || '—'}
                      </td>
                      <td
                        className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap"
                        style={{
                          color: isInc ? 'var(--ux-mint)' : 'var(--ux-danger)',
                        }}
                      >
                        {isInc ? '+' : '-'}₩
                        {entry.amount_krw.toLocaleString('en-US')}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="p-1 rounded hover:opacity-75 cursor-pointer"
                          style={{ color: 'var(--ux-ink-3)' }}
                          title="전표 삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
