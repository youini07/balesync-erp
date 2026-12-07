'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Package,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { LucianPillTabs, type LucianPillTabItem } from '@/components/lucian';
import { useBaleSync } from '@/lib/store/balesync-store';
import type {
  InquiryStatus,
  InquiryType,
  WebsiteInquiry,
} from '@/lib/server/inquiry-store';

const TYPE_META: Record<
  InquiryType,
  { ko: string; en: string; color: string; bg: string }
> = {
  EXPORT: {
    ko: '해외 수출 견적',
    en: 'Export',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  SUPPLY: {
    ko: '국내 원물 매입',
    en: 'Supply',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
  VISIT: {
    ko: '공장 방문 · 일반',
    en: 'Visit',
    color: 'var(--ux-warn)',
    bg: 'var(--ux-warn-soft)',
  },
};

const STATUS_META: Record<
  InquiryStatus,
  { ko: string; en: string; color: string; bg: string }
> = {
  NEW: {
    ko: '신규 접수',
    en: 'New',
    color: 'var(--ux-warn)',
    bg: 'var(--ux-warn-soft)',
  },
  IN_PROGRESS: {
    ko: '상담 중',
    en: 'In Progress',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  DONE: {
    ko: '처리 완료',
    en: 'Done',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function notifySidebarBadge(newCount: number): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('balesync-inquiries-changed', { detail: { newCount } })
    );
  }
}

/**
 * 홈페이지 문의함 (/admin/inquiries)
 * - 공개 회사소개 홈페이지(/)에서 접수된 해외 바이어 견적·국내 원물 매입·공장 방문 문의를
 *   사무실 PC에서 바로 확인·상태 관리·내부 메모 저장합니다.
 */
export default function AdminInquiriesPage() {
  const { state, adminRole } = useBaleSync();

  const activePin = useMemo(() => {
    if (adminRole === 'OWNER') {
      return state.organization.security_pin?.trim() || '1234';
    }
    return state.organization.staff_pin?.trim() || '0000';
  }, [adminRole, state.organization.security_pin, state.organization.staff_pin]);

  const [inquiries, setInquiries] = useState<WebsiteInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | InquiryStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | InquiryType>('ALL');
  const [query, setQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/inquiries', {
        cache: 'no-store',
        headers: { 'x-admin-pin': activePin },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        inquiries?: WebsiteInquiry[];
        newCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || '문의 목록을 불러오지 못했습니다.');
        return;
      }
      const list = data.inquiries ?? [];
      setInquiries(list);
      setNoteDrafts((prev) => {
        const next = { ...prev };
        for (const r of list) {
          if (next[r.id] === undefined) next[r.id] = r.adminNote ?? '';
        }
        return next;
      });
      notifySidebarBadge(data.newCount ?? 0);
    } catch {
      setError('서버와 통신할 수 없습니다.');
    } finally {
      setLoading(false);
    }
  }, [activePin]);

  useEffect(() => {
    if (!adminRole) return;
    void loadInquiries();
  }, [adminRole, loadInquiries]);

  const counts = useMemo(() => {
    let newCnt = 0;
    let progCnt = 0;
    let doneCnt = 0;
    for (const r of inquiries) {
      if (r.status === 'NEW') newCnt += 1;
      else if (r.status === 'IN_PROGRESS') progCnt += 1;
      else doneCnt += 1;
    }
    return { total: inquiries.length, newCnt, progCnt, doneCnt };
  }, [inquiries]);

  const statusTabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'ALL', label: '전체 (All)', count: counts.total },
      {
        id: 'NEW',
        label: '신규 접수 (New)',
        count: counts.newCnt,
        accentColor: counts.newCnt > 0 ? '#F59E0B' : undefined,
      },
      { id: 'IN_PROGRESS', label: '상담 중 (Active)', count: counts.progCnt },
      { id: 'DONE', label: '처리 완료 (Done)', count: counts.doneCnt },
    ],
    [counts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inquiries.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.refNo.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.company ?? '').toLowerCase().includes(q) ||
        r.contact.toLowerCase().includes(q) ||
        (r.region ?? '').toLowerCase().includes(q) ||
        r.message.toLowerCase().includes(q) ||
        r.selectedCodes.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [inquiries, query, statusFilter, typeFilter]);

  const handlePatch = async (
    id: string,
    patch: { status?: InquiryStatus; adminNote?: string }
  ) => {
    setSavingId(id);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': activePin,
        },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        inquiry?: WebsiteInquiry;
        newCount?: number;
      };
      if (res.ok && data.ok && data.inquiry) {
        setInquiries((prev) =>
          prev.map((row) => (row.id === id ? data.inquiry! : row))
        );
        if (typeof data.newCount === 'number') {
          notifySidebarBadge(data.newCount);
        }
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setSavingId(id);
    try {
      const res = await fetch(`/api/inquiries?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-pin': activePin },
      });
      const data = (await res.json()) as { ok?: boolean; newCount?: number };
      if (res.ok && data.ok) {
        setInquiries((prev) => prev.filter((row) => row.id !== id));
        setConfirmDeleteId(null);
        if (typeof data.newCount === 'number') {
          notifySidebarBadge(data.newCount);
        }
      }
    } finally {
      setSavingId(null);
    }
  };

  const copyContact = async (id: string, contact: string) => {
    try {
      await navigator.clipboard.writeText(contact);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // 클립보드 권한 없음 무시
    }
  };

  return (
    <div className="space-y-4">
      {/* 상단 액션 바 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
          공식 회사소개 홈페이지(<code className="font-mono">/</code>)에서 접수된 해외 바이어 견적·국내 원물 매입·공장 방문 문의를 실시간 확인합니다.
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/#contact"
            target="_blank"
            className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>홈페이지 문의 폼 열기</span>
          </Link>
          <button
            type="button"
            onClick={() => void loadInquiries()}
            className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>새로고침</span>
          </button>
        </div>
      </div>

      {/* 4대 KPI 카드 */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            전체 문의 (Total)
          </div>
          <div className="text-2xl font-extrabold font-mono mt-1">{counts.total}</div>
        </div>
        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            신규 미확인 (New)
          </div>
          <div
            className="text-2xl font-extrabold font-mono mt-1"
            style={{ color: counts.newCnt > 0 ? 'var(--ux-warn)' : 'var(--ux-ink)' }}
          >
            {counts.newCnt}
          </div>
        </div>
        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            상담 진행 중 (Active)
          </div>
          <div
            className="text-2xl font-extrabold font-mono mt-1"
            style={{ color: 'var(--ux-accent)' }}
          >
            {counts.progCnt}
          </div>
        </div>
        <div className="lx-card p-4">
          <div className="text-[11px] font-medium" style={{ color: 'var(--ux-ink-3)' }}>
            처리 완료 (Done)
          </div>
          <div
            className="text-2xl font-extrabold font-mono mt-1"
            style={{ color: 'var(--ux-mint)' }}
          >
            {counts.doneCnt}
          </div>
        </div>
      </section>

      {/* 필터 바 */}
      <div className="lx-card p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <LucianPillTabs
          tabs={statusTabs}
          activeId={statusFilter}
          onChange={(id) => setStatusFilter(id as 'ALL' | InquiryStatus)}
          size="sm"
          ariaLabel="문의 처리 상태 필터"
        />

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | InquiryType)}
            className="lx-input h-8 px-2.5 text-xs font-semibold shrink-0"
            aria-label="문의 유형 필터"
          >
            <option value="ALL">전체 유형 (All Types)</option>
            <option value="EXPORT">해외 수출 견적 (Export)</option>
            <option value="SUPPLY">국내 원물 매입 (Supply)</option>
            <option value="VISIT">공장 방문 · 일반 (Visit)</option>
          </select>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ux-ink-3)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="접수번호·회사·코드..."
              className="lx-input h-8 pl-8 pr-3 text-xs w-44"
            />
          </div>
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl p-3.5 text-xs font-semibold"
          style={{ background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }}
        >
          {error}
        </div>
      )}

      {/* 문의 카드 리스트 */}
      {loading && inquiries.length === 0 ? (
        <div className="lx-card p-12 text-center text-xs" style={{ color: 'var(--ux-ink-3)' }}>
          문의 내역을 불러오는 중...
        </div>
      ) : filtered.length === 0 ? (
        <div className="lx-card p-12 text-center space-y-2">
          <Mail className="w-7 h-7 mx-auto" style={{ color: 'var(--ux-ink-3)' }} />
          <div className="text-sm font-bold">
            {inquiries.length === 0
              ? '아직 접수된 홈페이지 문의가 없습니다.'
              : '필터 조건에 맞는 문의가 없습니다.'}
          </div>
          <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
            회사소개 홈페이지(/)에서 바이어나 거래처가 문의를 등록하면 이 화면에 즉시 표시됩니다.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => {
            const tm = TYPE_META[row.type];
            const sm = STATUS_META[row.status];
            const draft = noteDrafts[row.id] ?? row.adminNote ?? '';
            const noteDirty = draft.trim() !== (row.adminNote ?? '').trim();
            const isBusy = savingId === row.id;

            return (
              <article key={row.id} className="lx-card p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-bold"
                        style={{ background: tm.bg, color: tm.color }}
                      >
                        {tm.ko} ({tm.en})
                      </span>
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-bold"
                        style={{ background: sm.bg, color: sm.color }}
                      >
                        {sm.ko}
                      </span>
                      <span
                        className="font-mono text-[11px] font-bold"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        {row.refNo}
                      </span>
                      <span
                        className="text-[10.5px] font-mono px-1.5 py-0.5 rounded"
                        style={{
                          background: 'var(--ux-surface-2)',
                          color: 'var(--ux-ink-3)',
                        }}
                      >
                        {row.lang === 'es'
                          ? 'ES · 스페인어'
                          : row.lang === 'th'
                            ? 'TH · 태국어'
                            : row.lang === 'en'
                              ? 'EN · English'
                              : 'KO · 한국어'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                      <h3 className="text-sm font-extrabold">
                        {row.company ? `${row.company} · ${row.name}` : row.name}
                      </h3>
                      <span
                        className="text-[11px] font-mono"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        {formatDateTime(row.createdAt)}
                      </span>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
                      style={{ color: 'var(--ux-ink-2)' }}
                    >
                      <button
                        type="button"
                        onClick={() => void copyContact(row.id, row.contact)}
                        className="inline-flex items-center gap-1 font-mono font-semibold hover:underline cursor-pointer"
                        title="연락처 복사"
                      >
                        <span>{row.contact}</span>
                        {copiedId === row.id ? (
                          <Check className="w-3 h-3" style={{ color: 'var(--ux-mint)' }} />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                      {row.region && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 opacity-70" />
                          {row.region}
                        </span>
                      )}
                      {row.optionTag && (
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Package className="w-3 h-3 opacity-70" />
                          {row.optionTag}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 상태 변경 & 삭제 */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={row.status}
                      disabled={isBusy}
                      onChange={(e) =>
                        void handlePatch(row.id, {
                          status: e.target.value as InquiryStatus,
                        })
                      }
                      aria-label="문의 상태 변경"
                      className="lx-input h-8 px-2.5 text-xs font-bold cursor-pointer"
                    >
                      <option value="NEW">신규 접수 (New)</option>
                      <option value="IN_PROGRESS">상담 중 (Active)</option>
                      <option value="DONE">처리 완료 (Done)</option>
                    </select>

                    {confirmDeleteId === row.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(row.id)}
                          className="h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer"
                          style={{
                            background: 'var(--ux-danger)',
                            color: '#fff',
                          }}
                        >
                          삭제 확인
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="lx-btn-ghost h-8 px-2 text-[11px] cursor-pointer"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(row.id)}
                        className="lx-btn-ghost w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                        title="문의 삭제"
                        aria-label="문의 삭제"
                      >
                        <Trash2
                          className="w-3.5 h-3.5"
                          style={{ color: 'var(--ux-ink-3)' }}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {/* 첨부된 견적 품목 코드 */}
                {row.selectedCodes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold" style={{ color: 'var(--ux-ink-3)' }}>
                      선택 품목 ({row.selectedCodes.length}):
                    </span>
                    {row.selectedCodes.map((code) => (
                      <span
                        key={code}
                        className="font-mono font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: 'var(--ux-accent-soft)',
                          color: 'var(--ux-accent)',
                        }}
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                )}

                {/* 문의 본문 */}
                <div
                  className="lx-sub rounded-xl p-3.5 text-xs leading-relaxed whitespace-pre-wrap"
                  style={{ color: 'var(--ux-ink)' }}
                >
                  {row.message}
                </div>

                {/* 사무실 내부 메모 */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [row.id]: e.target.value,
                      }))
                    }
                    placeholder="사무실 내부 응대 메모 (예: 12/08 FOB 견적서 발송 완료)"
                    className="lx-input flex-1 h-8 px-3 text-xs"
                  />
                  <button
                    type="button"
                    disabled={isBusy || !noteDirty}
                    onClick={() =>
                      void handlePatch(row.id, { adminNote: draft.trim() })
                    }
                    className="lx-btn-primary h-8 px-3 inline-flex items-center justify-center gap-1 text-xs disabled:opacity-35 cursor-pointer shrink-0"
                  >
                    <Save className="w-3 h-3" />
                    <span>메모 저장</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
