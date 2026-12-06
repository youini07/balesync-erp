'use client';

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Package,
  RotateCcw,
  Scale,
  Search,
} from 'lucide-react';
import { CATEGORY_MAP } from '@/constants/categories';
import type {
  AuditLogEntry,
  BaleItem,
  CategoryKo,
  StockLedgerEntry,
} from '@/types/balesync';

type ActivityKindFilter = 'ALL' | 'BALE' | 'TRASH';
type ActivityScope = 'mine' | 'all';

interface ActivityRow {
  id: string;
  timestamp: string;
  tsMs: number;
  kind: 'BALE' | 'TRASH';
  isUndo: boolean;
  deviceId: string | null;
  actorLabel: string;
  itemCode?: string;
  itemNameKo?: string;
  itemNameEn?: string;
  categoryKo?: CategoryKo;
  qtyDelta?: number;
  weightKg?: number;
}

export interface FieldTodayActivityListProps {
  workDate: string;
  activeDeviceId: string;
  auditLogs: AuditLogEntry[];
  ledger: StockLedgerEntry[];
  items: BaleItem[];
  totalFactoryBales: number;
  totalFactoryTrashKg: number;
  isEn: boolean;
  /** 베일 행 탭 시 즉시 +1하지 않고 검색창에 해당 코드를 안전하게 채웁니다. */
  onSelectItemCode: (code: string) => void;
  /** 쓰레기 요약/행 탭 시 쓰레기 계근 탭으로 이동합니다. */
  onOpenTrashTab: () => void;
}

function formatTimeHms(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function compactActorName(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const parenIdx = trimmed.indexOf(' (');
  return parenIdx > 0 ? trimmed.slice(0, parenIdx) : trimmed;
}

/**
 * 현장 작업자용 '오늘 내가 처리한 내역 (베일 + 쓰레기)' 타임라인
 * - 검색어가 비어 있을 때 194종 전체 리스트 대신 노출되어 스크롤 중 오터치를 차단합니다.
 * - 읽기 전용 타임라인이며, 베일 행을 누르면 해당 코드로 검색창이 채워져 안전하게 확인·수정할 수 있습니다.
 */
export const FieldTodayActivityList = React.memo(function FieldTodayActivityList({
  workDate,
  activeDeviceId,
  auditLogs,
  ledger,
  items,
  totalFactoryBales,
  totalFactoryTrashKg,
  isEn,
  onSelectItemCode,
  onOpenTrashTab,
}: FieldTodayActivityListProps) {
  const [kindFilter, setKindFilter] = useState<ActivityKindFilter>('ALL');
  const [scope, setScope] = useState<ActivityScope>('mine');

  const itemById = useMemo(() => {
    const map = new Map<string, BaleItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  // auditLogs(초단위 생산·취소·쓰레기)를 기본 소스로 사용하고,
  // 감사 로그 이전에 생성된 시드/과거 stock_ledger 생산 건은 중복 없이 보완합니다.
  const allTodayRows = useMemo<ActivityRow[]>(() => {
    const result: ActivityRow[] = [];
    const loggedProductionKeys: Array<{
      itemId: string;
      delta: number;
      deviceId: string | null;
      tsMs: number;
    }> = [];

    for (const log of auditLogs) {
      if (log.work_date !== workDate) continue;
      if (
        log.action !== 'PRODUCTION_DELTA' &&
        log.action !== 'PRODUCTION_UNDO' &&
        log.action !== 'TRASH_WEIGHED'
      ) {
        continue;
      }

      const tsMs = Date.parse(log.timestamp) || 0;
      const actorLabel =
        compactActorName(log.actor_name) ||
        compactActorName(log.device_name) ||
        (log.actor_type === 'FIELD'
          ? isEn
            ? 'Field Device'
            : '현장 기기'
          : isEn
            ? 'Office PC'
            : '사무실 PC');

      if (log.action === 'TRASH_WEIGHED') {
        result.push({
          id: log.id,
          timestamp: log.timestamp,
          tsMs,
          kind: 'TRASH',
          isUndo: false,
          deviceId: log.device_id ?? null,
          actorLabel,
          categoryKo: log.category_ko ?? undefined,
          weightKg: typeof log.weight_kg === 'number' ? log.weight_kg : undefined,
        });
        continue;
      }

      const matchedItem = log.item_id ? itemById.get(log.item_id) : undefined;
      const qtyDelta = typeof log.qty_delta === 'number' ? log.qty_delta : 0;
      if (log.item_id) {
        loggedProductionKeys.push({
          itemId: log.item_id,
          delta: qtyDelta,
          deviceId: log.device_id ?? null,
          tsMs,
        });
      }

      result.push({
        id: log.id,
        timestamp: log.timestamp,
        tsMs,
        kind: 'BALE',
        isUndo: log.action === 'PRODUCTION_UNDO',
        deviceId: log.device_id ?? null,
        actorLabel,
        itemCode: log.item_code ?? matchedItem?.code ?? '-',
        itemNameKo: matchedItem?.name_ko ?? log.item_name ?? '',
        itemNameEn: matchedItem?.name_en ?? '',
        categoryKo: log.category_ko ?? matchedItem?.category_ko,
        qtyDelta,
        weightKg:
          typeof log.weight_kg === 'number'
            ? log.weight_kg
            : matchedItem?.weight_kg,
      });
    }

    // auditLogs에 아직 없는 당일 stock_ledger(PRODUCTION) 레코드 보완 (중복 제외)
    for (const entry of ledger) {
      if (entry.tx_type !== 'PRODUCTION' || entry.tx_date !== workDate) continue;
      const tsMs = Date.parse(entry.created_at) || 0;
      const entryDevId = entry.device_id ?? null;

      const duplicate = loggedProductionKeys.some(
        (k) =>
          k.itemId === entry.item_id &&
          k.delta === entry.qty_change &&
          k.deviceId === entryDevId &&
          Math.abs(k.tsMs - tsMs) <= 2500
      );
      if (duplicate) continue;

      const matchedItem = itemById.get(entry.item_id);
      result.push({
        id: `ledger-${entry.id}`,
        timestamp: entry.created_at,
        tsMs,
        kind: 'BALE',
        isUndo: false,
        deviceId: entryDevId,
        actorLabel: entryDevId
          ? isEn
            ? 'Field Device'
            : '현장 기기'
          : isEn
            ? 'Office PC'
            : '사무실 PC',
        itemCode: matchedItem?.code ?? '-',
        itemNameKo: matchedItem?.name_ko ?? '',
        itemNameEn: matchedItem?.name_en ?? '',
        categoryKo: matchedItem?.category_ko,
        qtyDelta: entry.qty_change,
        weightKg:
          typeof entry.measured_weight_kg === 'number'
            ? entry.measured_weight_kg
            : matchedItem
              ? matchedItem.weight_kg * Math.abs(entry.qty_change)
              : undefined,
      });
    }

    result.sort((a, b) => b.tsMs - a.tsMs);
    return result;
  }, [auditLogs, isEn, itemById, ledger, workDate]);

  const myTodayRows = useMemo(
    () => allTodayRows.filter((r) => r.deviceId === activeDeviceId),
    [activeDeviceId, allTodayRows]
  );

  const scopedRows = scope === 'mine' ? myTodayRows : allTodayRows;

  const stats = useMemo(() => {
    let myBaleNet = 0;
    let myBaleEvents = 0;
    let myTrashKg = 0;
    let myTrashEvents = 0;
    let allBaleEvents = 0;
    let allTrashEvents = 0;

    for (const r of allTodayRows) {
      if (r.kind === 'BALE') {
        allBaleEvents += 1;
        if (r.deviceId === activeDeviceId) {
          myBaleNet += r.qtyDelta ?? 0;
          myBaleEvents += 1;
        }
      } else {
        allTrashEvents += 1;
        if (r.deviceId === activeDeviceId) {
          myTrashKg += r.weightKg ?? 0;
          myTrashEvents += 1;
        }
      }
    }

    return {
      myBaleNet,
      myBaleEvents,
      myTrashKg: Number(myTrashKg.toFixed(1)),
      myTrashEvents,
      allBaleEvents,
      allTrashEvents,
    };
  }, [activeDeviceId, allTodayRows]);

  const visibleRows = useMemo(() => {
    if (kindFilter === 'ALL') return scopedRows;
    return scopedRows.filter((r) => r.kind === kindFilter);
  }, [kindFilter, scopedRows]);

  const displayBales = scope === 'mine' ? stats.myBaleNet : totalFactoryBales;
  const displayBaleCount = scope === 'mine' ? stats.myBaleEvents : stats.allBaleEvents;
  const displayTrashKg = scope === 'mine' ? stats.myTrashKg : totalFactoryTrashKg;
  const displayTrashCount = scope === 'mine' ? stats.myTrashEvents : stats.allTrashEvents;

  return (
    <section
      className="space-y-3"
      aria-label={isEn ? "Today's processed log" : '오늘 처리 내역 (Today Activity)'}
    >
      {/* 상단 2개 실적 요약 카드 */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          className="lx-card px-3.5 py-3 flex flex-col justify-between"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--ux-ink-3)' }}>
              {scope === 'mine'
                ? isEn
                  ? 'My Bales Today'
                  : '내 처리 베일 (Bales)'
                : isEn
                  ? 'Factory Bales'
                  : '전체 베일 (Bales)'}
            </span>
            <Package className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
            <span
              className="text-2xl font-black font-mono leading-none"
              style={{ color: displayBales > 0 ? 'var(--ux-mint)' : 'var(--ux-ink)' }}
            >
              {displayBales}
            </span>
            <span className="text-xs font-semibold" style={{ color: 'var(--ux-ink-3)' }}>
              Bales
            </span>
          </div>
          <div className="mt-1 text-[10.5px] tabular-nums" style={{ color: 'var(--ux-ink-3)' }}>
            {scope === 'mine'
              ? isEn
                ? `${displayBaleCount} logs · Factory ${totalFactoryBales}`
                : `${displayBaleCount}건 기록 · 공장 전체 ${totalFactoryBales}`
              : isEn
                ? `${displayBaleCount} recorded actions`
                : `총 ${displayBaleCount}건 기록`}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenTrashTab}
          className="lx-card px-3.5 py-3 flex flex-col justify-between text-left cursor-pointer transition-opacity active:opacity-80"
          style={{ borderColor: 'var(--ux-line)' }}
          title={isEn ? 'Open Trash Weight tab' : '쓰레기 계근 탭 열기'}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--ux-ink-3)' }}>
              {scope === 'mine'
                ? isEn
                  ? 'My Trash (kg)'
                  : '내 쓰레기 (Trash)'
                : isEn
                  ? 'Factory Trash'
                  : '전체 쓰레기 (Trash)'}
            </span>
            <Scale className="w-3.5 h-3.5" style={{ color: 'var(--ux-warn)' }} />
          </div>
          <div className="mt-1 flex items-baseline gap-1 tabular-nums">
            <span
              className="text-2xl font-black font-mono leading-none"
              style={{ color: displayTrashKg > 0 ? 'var(--ux-warn)' : 'var(--ux-ink)' }}
            >
              {displayTrashKg}
            </span>
            <span className="text-xs font-semibold" style={{ color: 'var(--ux-ink-3)' }}>
              kg
            </span>
          </div>
          <div className="mt-1 text-[10.5px] tabular-nums" style={{ color: 'var(--ux-ink-3)' }}>
            {scope === 'mine'
              ? isEn
                ? `${displayTrashCount} logs · Factory ${totalFactoryTrashKg}kg`
                : `${displayTrashCount}회 계근 · 공장 전체 ${totalFactoryTrashKg}kg`
              : isEn
                ? `${displayTrashCount} logs · Tap to weigh`
                : `${displayTrashCount}회 기록 · 눌러서 입력`}
          </div>
        </button>
      </div>

      {/* 타임라인 카드 */}
      <div className="lx-card overflow-hidden">
        <div
          className="px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <h2 className="text-xs font-bold">
              {isEn ? "Today's Activity Log" : '오늘 처리 내역 (Today Log)'}
            </h2>
            <span
              className="text-[11px] font-mono tabular-nums"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              {visibleRows.length}
            </span>
          </div>

          {/* 내 기기 / 전체 전환 */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg text-[11px] font-bold"
            style={{
              background: 'var(--ux-surface-2)',
              border: '1px solid var(--ux-line)',
            }}
            role="group"
            aria-label={isEn ? 'Log scope' : '내역 범위'}
          >
            {(
              [
                { id: 'mine', ko: '내 기기', en: 'Mine' },
                { id: 'all', ko: '전체', en: 'All' },
              ] as const
            ).map((opt) => {
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  aria-pressed={active}
                  className="px-2.5 py-1 rounded-md cursor-pointer transition-colors"
                  style={{
                    background: active ? 'var(--ux-surface)' : 'transparent',
                    color: active ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                  }}
                >
                  {isEn ? opt.en : opt.ko}
                </button>
              );
            })}
          </div>
        </div>

        {/* 유형 필터 칩 */}
        <div
          className="px-3.5 py-2 border-b flex items-center gap-1.5"
          style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
        >
          {(
            [
              { id: 'ALL', label: isEn ? 'All' : '전체 (All)', count: scopedRows.length },
              {
                id: 'BALE',
                label: isEn ? 'Bales' : '베일 (Bales)',
                count: scopedRows.filter((r) => r.kind === 'BALE').length,
              },
              {
                id: 'TRASH',
                label: isEn ? 'Trash' : '쓰레기 (Trash)',
                count: scopedRows.filter((r) => r.kind === 'TRASH').length,
              },
            ] as const
          ).map((chip) => {
            const active = kindFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setKindFilter(chip.id)}
                aria-pressed={active}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 transition-colors"
                style={{
                  background: active ? 'var(--ux-ink)' : 'var(--ux-surface)',
                  color: active ? 'var(--ux-page)' : 'var(--ux-ink-2)',
                  border: `1px solid ${active ? 'var(--ux-ink)' : 'var(--ux-line)'}`,
                }}
              >
                <span>{chip.label}</span>
                <span className="font-mono text-[10px] opacity-80 tabular-nums">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 타임라인 리스트 */}
        {visibleRows.length === 0 ? (
          <div className="px-5 py-10 text-center space-y-2.5">
            <div
              className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center"
              style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-3)' }}
            >
              <Search className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold" style={{ color: 'var(--ux-ink-2)' }}>
              {scope === 'mine'
                ? isEn
                  ? 'No entries recorded on this device yet.'
                  : '오늘 이 기기에서 처리한 내역이 아직 없습니다.'
                : isEn
                  ? 'No entries recorded for this filter today.'
                  : '선택한 조건의 오늘 처리 내역이 없습니다.'}
            </p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-3)' }}>
              {isEn
                ? 'Type a bale code (e.g. LBJ, 03M, 005-ASP) in the search bar above to count without accidental taps.'
                : '위 검색창에 마대 코드(예: LBJ, 03M)나 초성을 입력하면 해당 품목만 표시되어 오터치 없이 입력할 수 있습니다.'}
            </p>
            {scope === 'mine' && allTodayRows.length > 0 && (
              <button
                type="button"
                onClick={() => setScope('all')}
                className="lx-btn-ghost mt-1 px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                {isEn
                  ? `View all factory logs (${allTodayRows.length})`
                  : `전체 기기 내역 보기 (${allTodayRows.length}건)`}
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y" style={{ borderColor: 'var(--ux-line)' }}>
            {visibleRows.map((row) => {
              const catMeta = row.categoryKo ? CATEGORY_MAP[row.categoryKo] : undefined;

              if (row.kind === 'TRASH') {
                return (
                  <li key={row.id} style={{ borderColor: 'var(--ux-line)' }}>
                    <button
                      type="button"
                      onClick={onOpenTrashTab}
                      className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors hover:opacity-90"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="text-[11px] font-mono tabular-nums shrink-0 w-[58px]"
                          style={{ color: 'var(--ux-ink-3)' }}
                        >
                          {formatTimeHms(row.timestamp)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                              style={{
                                background: 'var(--ux-warn-soft)',
                                color: 'var(--ux-warn)',
                              }}
                            >
                              <Scale className="w-3 h-3" />
                              {isEn ? 'Trash' : '쓰레기 (Trash)'}
                            </span>
                            <span className="text-sm font-bold truncate">
                              {catMeta
                                ? isEn
                                  ? catMeta.shortEn
                                  : catMeta.compactLabel
                                : row.categoryKo ?? '-'}
                            </span>
                          </div>
                          {scope === 'all' && row.actorLabel && (
                            <p
                              className="text-[11px] truncate mt-0.5"
                              style={{ color: 'var(--ux-ink-3)' }}
                            >
                              {row.actorLabel}
                            </p>
                          )}
                        </div>
                      </div>

                      <span
                        className="px-2.5 py-1 rounded-lg text-sm font-mono font-black tabular-nums shrink-0"
                        style={{
                          background: 'var(--ux-warn-soft)',
                          color: 'var(--ux-warn)',
                        }}
                      >
                        +{row.weightKg ?? 0}kg
                      </span>
                    </button>
                  </li>
                );
              }

              const delta = row.qtyDelta ?? 0;
              const isPositive = delta > 0;
              const deltaStr = isPositive ? `+${delta}` : `${delta}`;

              return (
                <li key={row.id} style={{ borderColor: 'var(--ux-line)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (row.itemCode && row.itemCode !== '-') {
                        onSelectItemCode(row.itemCode);
                      }
                    }}
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors hover:opacity-90"
                    title={
                      isEn
                        ? `Tap to search ${row.itemCode}`
                        : `눌러서 ${row.itemCode} 검색창에 열기`
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="text-[11px] font-mono tabular-nums shrink-0 w-[58px]"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        {formatTimeHms(row.timestamp)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-base font-black font-mono tracking-tight">
                            {row.itemCode}
                          </span>
                          {typeof row.weightKg === 'number' && row.weightKg > 0 && (
                            <span
                              className="text-[10.5px] font-mono px-1.5 py-0.5 rounded"
                              style={{
                                background: 'var(--ux-surface-2)',
                                color: 'var(--ux-ink-3)',
                              }}
                            >
                              {row.weightKg}kg
                            </span>
                          )}
                          {row.isUndo && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold"
                              style={{
                                background: 'var(--ux-warn-soft)',
                                color: 'var(--ux-warn)',
                              }}
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              {isEn ? 'Undo' : '취소'}
                            </span>
                          )}
                        </div>
                        <p
                          className="text-xs truncate mt-0.5"
                          style={{ color: 'var(--ux-ink-2)' }}
                        >
                          {row.itemNameKo}
                          {row.itemNameEn ? (
                            <span style={{ color: 'var(--ux-ink-3)' }}>
                              {' '}
                              ({row.itemNameEn})
                            </span>
                          ) : null}
                          {scope === 'all' && row.actorLabel ? (
                            <span style={{ color: 'var(--ux-ink-3)' }}>
                              {' '}
                              · {row.actorLabel}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="min-w-[44px] text-center px-2 py-1 rounded-lg text-sm font-mono font-black tabular-nums"
                        style={{
                          background: isPositive
                            ? 'var(--ux-mint-soft)'
                            : 'color-mix(in srgb, var(--ux-danger) 15%, transparent)',
                          color: isPositive ? 'var(--ux-mint)' : 'var(--ux-danger)',
                        }}
                      >
                        {deltaStr}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {visibleRows.length > 0 && (
        <p className="text-center text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
          {isEn
            ? 'Tip: Tap any bale row to open it in search for quick recount or adjustment.'
            : '팁: 베일 내역을 누르면 바로 수량이 바뀌지 않고 검색창에 열립니다.'}
        </p>
      )}
    </section>
  );
});
