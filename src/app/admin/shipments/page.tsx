'use client';

import React, { startTransition, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { LucianPillTabs, type LucianPillTabItem } from '@/components/lucian';
import { SHIPMENT_STATUS_META } from '@/constants/categories';
import { PackingListModal } from '@/components/admin/shipments/PackingListModal';
import { ShipmentComposerModal } from '@/components/admin/shipments/ShipmentComposerModal';
import { useBaleSync } from '@/lib/store/balesync-store';
import { formatCurrency } from '@/lib/utils/format';
import type { BaleItem, Shipment, ShipmentStatus } from '@/types/balesync';

const STATUS_STEPS: Array<{ status: ShipmentStatus; ko: string }> = [
  { status: 'PREPARING', ko: '출고준비' },
  { status: 'OUTBOUND', ko: '출고완료' },
  { status: 'SHIPPED', ko: '선적완료' },
];

/**
 * 3. 컨테이너 출고/선적 관리 (/admin/shipments)
 * - Lucian 시맨틱 표면 + #039 상태 알약 탭 + 3단계 원클릭 선적 스위치
 */
export default function AdminShipmentsPage() {
  const {
    state,
    selectedDate,
    currency,
    exchangeRateKrw,
    selectedComputedStocks,
    createShipment,
    updateShipment,
    updateShipmentStatus,
    updateShipmentPackingMeta,
    deleteShipment,
  } = useBaleSync();

  const [statusFilter, setStatusFilter] = useState<'ALL' | ShipmentStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [packingShipmentId, setPackingShipmentId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const packingShipment = useMemo(
    () => state.shipments.find((s) => s.id === packingShipmentId) ?? null,
    [packingShipmentId, state.shipments]
  );

  const itemById = useMemo(() => {
    const map = new Map<string, BaleItem>();
    state.items.forEach((i) => map.set(i.id, i));
    return map;
  }, [state.items]);

  const enriched = useMemo(() => {
    return state.shipments
      .map((s) => {
        let totalBales = 0;
        let totalWeightKg = 0;
        let totalValueUsd = 0;
        for (const line of s.lines) {
          const item = itemById.get(line.item_id);
          totalBales += line.qty;
          totalWeightKg += line.qty * (item?.weight_kg ?? 0);
          totalValueUsd += line.qty * line.applied_unit_price;
        }
        return { shipment: s, totalBales, totalWeightKg, totalValueUsd };
      })
      .sort((a, b) => b.shipment.ship_date.localeCompare(a.shipment.ship_date));
  }, [itemById, state.shipments]);

  const summary = useMemo(() => {
    let preparing = 0;
    let outbound = 0;
    let shipped = 0;
    let confirmedBales = 0;
    let confirmedValueUsd = 0;

    for (const row of enriched) {
      if (row.shipment.status === 'PREPARING') preparing += 1;
      else if (row.shipment.status === 'OUTBOUND') outbound += 1;
      else shipped += 1;

      if (row.shipment.status !== 'PREPARING') {
        confirmedBales += row.totalBales;
        confirmedValueUsd += row.totalValueUsd;
      }
    }
    return { preparing, outbound, shipped, confirmedBales, confirmedValueUsd };
  }, [enriched]);

  const statusTabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'ALL', label: '전체 (All)', count: enriched.length },
      {
        id: 'PREPARING',
        label: SHIPMENT_STATUS_META.PREPARING.shortLabel,
        count: summary.preparing,
        accentColor: '#F59E0B',
      },
      {
        id: 'OUTBOUND',
        label: SHIPMENT_STATUS_META.OUTBOUND.shortLabel,
        count: summary.outbound,
        accentColor: '#3B82F6',
      },
      {
        id: 'SHIPPED',
        label: SHIPMENT_STATUS_META.SHIPPED.shortLabel,
        count: summary.shipped,
        accentColor: '#10B981',
      },
    ],
    [enriched.length, summary.outbound, summary.preparing, summary.shipped]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched.filter(({ shipment }) => {
      if (statusFilter !== 'ALL' && shipment.status !== statusFilter) return false;
      if (!q) return true;
      return (
        shipment.title.toLowerCase().includes(q) ||
        shipment.buyer_name.toLowerCase().includes(q) ||
        shipment.container_no.toLowerCase().includes(q) ||
        shipment.ship_date.includes(q)
      );
    });
  }, [enriched, searchQuery, statusFilter]);

  return (
    <div className="space-y-4">
      {/* 상단 요약 스트립 */}
      <section className="lx-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-xs tabular-nums">
          <div>
            <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              상차대기 (Preparing)
            </div>
            <div className="text-lg font-extrabold mt-0.5" style={{ color: 'var(--ux-warn)' }}>
              {summary.preparing}건
            </div>
          </div>
          <div className="h-8 w-px" style={{ background: 'var(--ux-line)' }} />
          <div>
            <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              출고완료 (Outbound)
            </div>
            <div className="text-lg font-extrabold mt-0.5" style={{ color: 'var(--ux-accent)' }}>
              {summary.outbound}건
            </div>
          </div>
          <div className="h-8 w-px" style={{ background: 'var(--ux-line)' }} />
          <div>
            <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              선적완료 (Shipped)
            </div>
            <div className="text-lg font-extrabold mt-0.5" style={{ color: 'var(--ux-mint)' }}>
              {summary.shipped}건
            </div>
          </div>
          <div className="h-8 w-px hidden sm:block" style={{ background: 'var(--ux-line)' }} />
          <div className="hidden sm:block">
            <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              출고 확정 합계 (Confirmed)
            </div>
            <div className="text-sm font-bold mt-1">
              {summary.confirmedBales.toLocaleString('en-US')} Bales ·{' '}
              <span style={{ color: 'var(--ux-mint)' }}>
                {formatCurrency(summary.confirmedValueUsd, currency, exchangeRateKrw)}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingShipment(null);
            setComposerOpen(true);
          }}
          className="lx-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 text-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>신규 컨테이너 출고 등록</span>
        </button>
      </section>

      {/* 필터 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LucianPillTabs
          tabs={statusTabs}
          activeId={statusFilter}
          onChange={(id) =>
            startTransition(() => setStatusFilter(id as 'ALL' | ShipmentStatus))
          }
          size="md"
        />

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ux-ink-3)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="컨테이너명·바이어·번호 검색..."
            className="lx-input h-9 w-56 pl-8 pr-7 text-xs"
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

      {/* 컨테이너 리스트 */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="lx-card py-12 text-center text-xs" style={{ color: 'var(--ux-ink-3)' }}>
            해당 조건의 컨테이너 출고 건이 없습니다.
          </div>
        ) : (
          filtered.map(({ shipment, totalBales, totalWeightKg, totalValueUsd }) => {
            const isExpanded = Boolean(expandedIds[shipment.id]);
            const isDeducted = shipment.status !== 'PREPARING';

            return (
              <article key={shipment.id} className="lx-card overflow-hidden">
                <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-xs font-mono tabular-nums"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        {shipment.ship_date}
                      </span>
                      <h3 className="text-sm font-bold">{shipment.title}</h3>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        style={{
                          background: isDeducted
                            ? 'var(--ux-accent-soft)'
                            : 'var(--ux-warn-soft)',
                          color: isDeducted ? 'var(--ux-accent)' : 'var(--ux-warn)',
                        }}
                      >
                        {isDeducted ? '재고 차감됨' : '재고 유지중'}
                      </span>
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-3 text-xs tabular-nums"
                      style={{ color: 'var(--ux-ink-2)' }}
                    >
                      {shipment.buyer_name && <span>바이어: {shipment.buyer_name}</span>}
                      {shipment.container_no && (
                        <span className="font-mono">CNTR: {shipment.container_no}</span>
                      )}
                      <span className="font-bold" style={{ color: 'var(--ux-ink)' }}>
                        {totalBales.toLocaleString('en-US')} Bales
                      </span>
                      <span>{(totalWeightKg / 1000).toFixed(2)} Ton</span>
                      <span className="font-bold" style={{ color: 'var(--ux-mint)' }}>
                        {formatCurrency(totalValueUsd, currency, exchangeRateKrw)}
                      </span>
                    </div>
                  </div>

                  {/* 3단계 세그먼트 상태 스위치 + 액션 */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="lx-sub inline-flex items-center p-0.5 rounded-[10px]"
                      role="group"
                      aria-label="선적 상태 스위치"
                    >
                      {STATUS_STEPS.map((step) => {
                        const active = shipment.status === step.status;
                        const activeBg =
                          step.status === 'PREPARING'
                            ? 'var(--ux-warn)'
                            : step.status === 'OUTBOUND'
                              ? 'var(--ux-accent)'
                              : 'var(--ux-mint)';
                        return (
                          <button
                            key={step.status}
                            type="button"
                            onClick={() =>
                              updateShipmentStatus(shipment.id, step.status)
                            }
                            className="h-7 px-2.5 rounded-[8px] text-[11px] font-semibold transition-all cursor-pointer"
                            style={{
                              background: active ? activeBg : 'transparent',
                              color: active ? '#FFFFFF' : 'var(--ux-ink-3)',
                            }}
                          >
                            {step.ko}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPackingShipmentId(shipment.id)}
                      title="KITA 공식 영문 패킹리스트 미리보기 / 인쇄 / 엑셀 출력"
                      className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                    >
                      <FileText
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--ux-accent)' }}
                      />
                      <span>Packing List</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingShipment(shipment);
                        setComposerOpen(true);
                      }}
                      title="수정"
                      className="lx-btn-ghost h-8 w-8 flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    {confirmDeleteId === shipment.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          deleteShipment(shipment.id);
                          setConfirmDeleteId(null);
                        }}
                        className="h-8 px-2.5 rounded-[10px] text-white text-xs font-semibold cursor-pointer"
                        style={{ background: 'var(--ux-danger)' }}
                      >
                        삭제 확인
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(shipment.id)}
                        title="삭제"
                        className="lx-btn-ghost h-8 w-8 flex items-center justify-center cursor-pointer"
                        style={{ color: 'var(--ux-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({
                          ...prev,
                          [shipment.id]: !prev[shipment.id],
                        }))
                      }
                      className="lx-btn-ghost inline-flex items-center gap-1 h-8 px-2.5 text-xs cursor-pointer"
                    >
                      <span>품목 {shipment.lines.length}종</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    className="border-t overflow-x-auto"
                    style={{
                      borderColor: 'var(--ux-line)',
                      background: 'var(--ux-surface-2)',
                    }}
                  >
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="lx-table-head text-[11px]">
                          <th className="py-2 px-4 font-semibold">품목코드 (Code)</th>
                          <th className="py-2 px-3 font-semibold">품목명 (Item Name)</th>
                          <th className="py-2 px-3 font-semibold text-right">수량 (Bales)</th>
                          <th className="py-2 px-3 font-semibold text-right">중량 (kg)</th>
                          <th className="py-2 px-4 font-semibold text-right">금액 (Value)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shipment.lines.map((line) => {
                          const item = itemById.get(line.item_id);
                          const kg = line.qty * (item?.weight_kg ?? 0);
                          const usd = line.qty * line.applied_unit_price;
                          return (
                            <tr key={line.item_id} className="lx-table-row">
                              <td className="py-2 px-4 font-mono font-bold">
                                {item?.code ?? line.item_id}
                              </td>
                              <td className="py-2 px-3" style={{ color: 'var(--ux-ink-2)' }}>
                                {item ? `${item.name_ko} (${item.name_en})` : '—'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                                {line.qty}
                              </td>
                              <td
                                className="py-2 px-3 text-right font-mono tabular-nums"
                                style={{ color: 'var(--ux-ink-3)' }}
                              >
                                {kg.toLocaleString('en-US')} kg
                              </td>
                              <td className="py-2 px-4 text-right font-mono font-semibold tabular-nums">
                                {formatCurrency(usd, currency, exchangeRateKrw)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      <ShipmentComposerModal
        open={composerOpen}
        defaultShipDate={selectedDate}
        computedStocks={selectedComputedStocks}
        currency={currency}
        exchangeRateKrw={exchangeRateKrw}
        editingShipment={editingShipment}
        onClose={() => {
          setComposerOpen(false);
          setEditingShipment(null);
        }}
        onSubmitNew={(params) => {
          createShipment(params);
          setComposerOpen(false);
        }}
        onSubmitUpdate={(shipmentId, patch) => {
          updateShipment(shipmentId, patch);
          setComposerOpen(false);
          setEditingShipment(null);
        }}
      />
      <PackingListModal
        shipment={packingShipment}
        sellerName={
          state.organization.seller_en_name || 'Onnuri LD Trading Co., Ltd.'
        }
        sellerAddress={
          state.organization.seller_en_address || 'Republic of Korea'
        }
        itemById={itemById}
        onClose={() => setPackingShipmentId(null)}
        onSaveMeta={(shipmentId, meta) => {
          updateShipmentPackingMeta(shipmentId, meta);
        }}
      />
    </div>
  );
}
