'use client';

import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Clock,
  Filter,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import {
  LucianDownloadButton,
  LucianPillTabs,
  type LucianPillTabItem,
} from '@/components/lucian';
import { useBaleSync } from '@/lib/store/balesync-store';
import type { AuditActionType, AuditLogEntry } from '@/types/balesync';

type ActionGroup = 'ALL' | 'PRODUCTION' | 'TRASH' | 'ADJUST' | 'SHIPMENT' | 'OTHER';

const ACTION_META: Record<
  AuditActionType,
  { label: string; group: ActionGroup; color: string; bg: string }
> = {
  PRODUCTION_DELTA: {
    label: '베일 생산 (Prod)',
    group: 'PRODUCTION',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
  PRODUCTION_UNDO: {
    label: '생산 취소 (Undo)',
    group: 'PRODUCTION',
    color: 'var(--ux-warn)',
    bg: 'var(--ux-warn-soft)',
  },
  TRASH_WEIGHED: {
    label: '쓰레기 계근 (Trash)',
    group: 'TRASH',
    color: 'var(--ux-warn)',
    bg: 'var(--ux-warn-soft)',
  },
  QUICK_ADJUST: {
    label: '실사 보정 (Adjust)',
    group: 'ADJUST',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  STOCK_RESET: {
    label: '재고 0 리셋 (Reset)',
    group: 'ADJUST',
    color: 'var(--ux-danger)',
    bg: 'var(--ux-danger-soft)',
  },
  SHIPMENT_CREATE: {
    label: '컨테이너 등록',
    group: 'SHIPMENT',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  SHIPMENT_UPDATE: {
    label: '컨테이너 수정',
    group: 'SHIPMENT',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  SHIPMENT_STATUS: {
    label: '선적 상태 변경',
    group: 'SHIPMENT',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
  SHIPMENT_DELETE: {
    label: '컨테이너 삭제',
    group: 'SHIPMENT',
    color: 'var(--ux-danger)',
    bg: 'var(--ux-danger-soft)',
  },
  ITEM_UPDATE: {
    label: '품목/단가 수정',
    group: 'OTHER',
    color: 'var(--ux-ink-2)',
    bg: 'var(--ux-surface-2)',
  },
  DEVICE_PAIRED: {
    label: '기기 페어링',
    group: 'OTHER',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
  DEVICE_UPDATED: {
    label: '기기/작업자 관리',
    group: 'OTHER',
    color: 'var(--ux-ink-2)',
    bg: 'var(--ux-surface-2)',
  },
  EMPLOYEE_UPDATED: {
    label: '직원/비자 관리',
    group: 'OTHER',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  ATTENDANCE_SAVED: {
    label: '근태/출퇴근',
    group: 'OTHER',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
  LEAVE_REQUESTED: {
    label: '연차 신청',
    group: 'OTHER',
    color: 'var(--ux-warn)',
    bg: 'var(--ux-warn-soft)',
  },
  LEAVE_REVIEWED: {
    label: '연차 결재',
    group: 'OTHER',
    color: 'var(--ux-mint)',
    bg: 'var(--ux-mint-soft)',
  },
  CALENDAR_MEMO: {
    label: '캘린더 메모',
    group: 'OTHER',
    color: 'var(--ux-ink-2)',
    bg: 'var(--ux-surface-2)',
  },
  FINANCE_UPDATED: {
    label: '매출·비용 정산',
    group: 'OTHER',
    color: 'var(--ux-accent)',
    bg: 'var(--ux-accent-soft)',
  },
  OTZZANG_SYNCED: {
    label: '외부 연동 (구)',
    group: 'OTHER',
    color: 'var(--ux-ink-3)',
    bg: 'var(--ux-surface-2)',
  },
};

function formatSecondTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * 6. 작업자/기기별 초단위 입력 로그 (/admin/logs)
 * - 어느 현장 직원(기기) 또는 사무실 관리자가 몇 시 몇 분 몇 초에 어떤 베일을 입력/수정했는지 추적합니다.
 */
export default function AdminLogsPage() {
  const { state, selectedDate } = useBaleSync();

  const [actionGroup, setActionGroup] = useState<ActionGroup>('ALL');
  const [actorFilter, setActorFilter] = useState<string>('ALL');
  const [dateScope, setDateScope] = useState<'ALL' | 'SELECTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const logs = useMemo<AuditLogEntry[]>(
    () => state.auditLogs ?? [],
    [state.auditLogs]
  );

  // 기기·작업자별 선택 옵션 생성
  const actorOptions = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();

    // 등록된 현장 기기도 0건이어도 선택지에 표시
    for (const dev of state.devices) {
      const worker = dev.worker_name?.trim() || dev.device_name;
      map.set(`dev:${dev.id}`, {
        key: `dev:${dev.id}`,
        label: `[현장] ${worker} · ${dev.device_name.split('(')[0].trim()}`,
        count: 0,
      });
    }

    for (const log of logs) {
      const key = log.device_id ? `dev:${log.device_id}` : `role:${log.actor_type}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        const prefix =
          log.actor_type === 'FIELD'
            ? '[현장]'
            : log.actor_type === 'STAFF'
              ? '[사무직원]'
              : '[사장님]';
        map.set(key, {
          key,
          label: `${prefix} ${log.actor_name}`,
          count: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [logs, state.devices]);

  // 작업자별 베일 생산 누적 요약
  const workerProdRanking = useMemo(() => {
    const map = new Map<
      string,
      { name: string; deviceName: string; bales: number; count: number; lastAt: string }
    >();
    for (const log of logs) {
      if (dateScope === 'SELECTED' && log.work_date !== selectedDate) continue;
      if (log.action !== 'PRODUCTION_DELTA' && log.action !== 'PRODUCTION_UNDO') {
        continue;
      }
      const key = log.device_id || log.actor_name;
      const cur = map.get(key) ?? {
        name: log.actor_name,
        deviceName: log.device_name || (log.actor_type === 'FIELD' ? '현장 기기' : '사무실 PC'),
        bales: 0,
        count: 0,
        lastAt: log.timestamp,
      };
      cur.bales += log.qty_delta ?? 0;
      cur.count += 1;
      if (log.timestamp > cur.lastAt) cur.lastAt = log.timestamp;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.bales - a.bales);
  }, [dateScope, logs, selectedDate]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (dateScope === 'SELECTED' && log.work_date !== selectedDate) {
        return false;
      }
      if (actionGroup !== 'ALL') {
        const meta = ACTION_META[log.action];
        if (!meta || meta.group !== actionGroup) return false;
      }
      if (actorFilter !== 'ALL') {
        const logKey = log.device_id
          ? `dev:${log.device_id}`
          : `role:${log.actor_type}`;
        if (logKey !== actorFilter) return false;
      }
      if (q) {
        const haystack = [
          log.actor_name,
          log.device_name ?? '',
          log.item_code ?? '',
          log.item_name ?? '',
          log.summary,
          log.note ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [actionGroup, actorFilter, dateScope, logs, searchQuery, selectedDate]);

  const actionTabs = useMemo<LucianPillTabItem[]>(() => {
    const countByGroup: Record<ActionGroup, number> = {
      ALL: logs.length,
      PRODUCTION: 0,
      TRASH: 0,
      ADJUST: 0,
      SHIPMENT: 0,
      OTHER: 0,
    };
    for (const log of logs) {
      const g = ACTION_META[log.action]?.group ?? 'OTHER';
      countByGroup[g] += 1;
    }
    return [
      { id: 'ALL', label: '전체 로그 (All)', count: countByGroup.ALL },
      { id: 'PRODUCTION', label: '베일 생산 (Prod)', count: countByGroup.PRODUCTION, accentColor: '#10B981' },
      { id: 'TRASH', label: '쓰레기 계근 (Trash)', count: countByGroup.TRASH, accentColor: '#F59E0B' },
      { id: 'ADJUST', label: '보정·리셋 (Adjust)', count: countByGroup.ADJUST, accentColor: '#3B82F6' },
      { id: 'SHIPMENT', label: '컨테이너 출고 (Ship)', count: countByGroup.SHIPMENT, accentColor: '#0EA5E9' },
      { id: 'OTHER', label: '기기·품목 (System)', count: countByGroup.OTHER, accentColor: '#64748B' },
    ];
  }, [logs]);

  const handleExportLogs = async () => {
    const { exportAuditLogsExcel } = await import('@/lib/utils/excel-export');
    await exportAuditLogsExcel({
      logs: filteredLogs,
      orgName: state.organization.name,
      dateLabel: dateScope === 'SELECTED' ? selectedDate : 'ALL',
    });
  };

  return (
    <div className="space-y-4">
      {/* 작업자별 입력 요약 카드 */}
      <section className="lx-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
            <h2 className="text-sm font-bold">
              작업자별 베일 입력 집계 (Worker Input Summary)
            </h2>
            <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              {dateScope === 'SELECTED' ? `기준일 ${selectedDate}` : '전체 기간'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center h-8 p-0.5 rounded-lg text-[11px] font-semibold"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
            >
              <button
                type="button"
                onClick={() => setDateScope('ALL')}
                className="h-7 px-2.5 rounded-md cursor-pointer"
                style={{
                  background: dateScope === 'ALL' ? 'var(--ux-surface)' : 'transparent',
                  color: dateScope === 'ALL' ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                }}
              >
                전체 날짜
              </button>
              <button
                type="button"
                onClick={() => setDateScope('SELECTED')}
                className="h-7 px-2.5 rounded-md cursor-pointer"
                style={{
                  background:
                    dateScope === 'SELECTED' ? 'var(--ux-surface)' : 'transparent',
                  color: dateScope === 'SELECTED' ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                }}
              >
                기준일 ({selectedDate})
              </button>
            </div>

            <LucianDownloadButton
              label="로그 엑셀 (.xlsx)"
              doneLabel="저장 완료"
              onDownload={handleExportLogs}
            />
          </div>
        </div>

        {workerProdRanking.length === 0 ? (
          <p className="text-xs py-2" style={{ color: 'var(--ux-ink-3)' }}>
            선택한 기간에 기록된 베일 생산 로그가 없습니다. 현장 기기나 PC에서 베일을 입력하면 초단위로 즉시 기록됩니다.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {workerProdRanking.map((w) => (
              <div key={`${w.name}-${w.deviceName}`} className="lx-sub rounded-xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold truncate inline-flex items-center gap-1.5">
                    <UserRound
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: 'var(--ux-accent)' }}
                    />
                    {w.name}
                  </span>
                  <span
                    className="text-sm font-black font-mono tabular-nums"
                    style={{ color: 'var(--ux-mint)' }}
                  >
                    {w.bales >= 0 ? `+${w.bales}` : w.bales} B
                  </span>
                </div>
                <div
                  className="text-[11px] truncate mt-1"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  {w.deviceName} · {w.count}회 입력
                </div>
                <div
                  className="text-[10.5px] font-mono tabular-nums mt-0.5"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  최근: {formatSecondTimestamp(w.lastAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 필터 바 */}
      <div className="lx-card p-3.5 space-y-3">
        <LucianPillTabs
          tabs={actionTabs}
          activeId={actionGroup}
          onChange={(id) => setActionGroup(id as ActionGroup)}
          ariaLabel="작업 로그 유형 필터"
        />

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Filter className="w-3.5 h-3.5" style={{ color: 'var(--ux-ink-3)' }} />
              <span>작업자 / 기기:</span>
            </div>
            <select
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              className="lx-input h-8 px-2.5 text-xs font-semibold min-w-[210px]"
            >
              <option value="ALL">전체 작업자 · 기기 ({logs.length}건)</option>
              {actorOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({opt.count}건)
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ux-ink-3)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="작업자명·품목코드·내용 검색..."
              className="lx-input w-full h-8 pl-8 pr-7 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 초단위 로그 테이블 */}
      <section className="lx-card overflow-hidden">
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between text-xs"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <span className="font-bold inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>초단위 입력 타임라인 (Second-Precision Audit Trail)</span>
          </span>
          <span className="tabular-nums" style={{ color: 'var(--ux-ink-3)' }}>
            조회 {filteredLogs.length.toLocaleString('en-US')}건 / 전체{' '}
            {logs.length.toLocaleString('en-US')}건
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                  입력 일시 (YYYY-MM-DD HH:mm:ss)
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  작업자 / 기기 (Worker &amp; Device)
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  구분 (Action)
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  품목코드 (Code)
                </th>
                <th className="py-2.5 px-3 font-semibold min-w-[260px]">
                  상세 내역 (Details)
                </th>
                <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                  수량 / 중량 (Delta)
                </th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    조건에 해당하는 작업 로그가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredLogs.slice(0, 300).map((log) => {
                  const meta = ACTION_META[log.action] ?? {
                    label: log.action,
                    group: 'OTHER',
                    color: 'var(--ux-ink-2)',
                    bg: 'var(--ux-surface-2)',
                  };

                  return (
                    <tr key={log.id} className="lx-table-row">
                      <td className="py-2.5 px-4 font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatSecondTimestamp(log.timestamp)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-bold">
                          {log.actor_type === 'FIELD' ? (
                            <Smartphone
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--ux-mint)' }}
                            />
                          ) : log.actor_type === 'OWNER' ? (
                            <ShieldCheck
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--ux-accent)' }}
                            />
                          ) : (
                            <UserCheck
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--ux-warn)' }}
                            />
                          )}
                          <span>{log.actor_name}</span>
                        </div>
                        {log.device_name && (
                          <div
                            className="text-[10.5px] pl-5 truncate max-w-[220px]"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            {log.device_name}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className="inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                          style={{ background: meta.bg, color: meta.color }}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {log.item_code ? (
                          <span
                            className="px-2 py-0.5 rounded font-mono font-extrabold text-[11px]"
                            style={{
                              background: 'var(--ux-warn-soft)',
                              color: 'var(--ux-warn)',
                            }}
                          >
                            {log.item_code}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--ux-ink-3)' }}>—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium">{log.summary}</div>
                        {log.note && (
                          <div
                            className="text-[10.5px] mt-0.5"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            메모: {log.note}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-extrabold tabular-nums whitespace-nowrap">
                        {typeof log.qty_delta === 'number' && log.qty_delta !== 0 ? (
                          <span
                            style={{
                              color:
                                log.qty_delta > 0
                                  ? 'var(--ux-mint)'
                                  : 'var(--ux-danger)',
                            }}
                          >
                            {log.qty_delta > 0 ? `+${log.qty_delta}` : log.qty_delta} B
                          </span>
                        ) : typeof log.weight_kg === 'number' && log.weight_kg > 0 ? (
                          <span style={{ color: 'var(--ux-warn)' }}>
                            +{log.weight_kg} kg
                          </span>
                        ) : (
                          <span style={{ color: 'var(--ux-ink-3)' }}>—</span>
                        )}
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
