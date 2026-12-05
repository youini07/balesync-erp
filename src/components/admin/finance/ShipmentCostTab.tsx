'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, Ship, SlidersHorizontal, X } from 'lucide-react';
import type { EnrichedShipmentFinance } from '@/lib/utils/finance-calc';
import type { ShipmentFinanceCost, ShipmentPaymentStatus } from '@/types/balesync';

export interface ShipmentCostTabProps {
  month: string;
  rows: EnrichedShipmentFinance[];
  defaultFxKrw: number;
  onSaveCost: (shipmentId: string, cost: ShipmentFinanceCost) => void;
}

const PAYMENT_META: Record<
  ShipmentPaymentStatus,
  { label: string; color: string; bg: string }
> = {
  UNPAID: { label: '미수금', color: 'var(--ux-warn)', bg: 'var(--ux-warn-soft)' },
  PARTIAL: { label: '부분입금', color: 'var(--ux-accent)', bg: 'var(--ux-accent-soft)' },
  PAID: { label: '입금완료', color: 'var(--ux-mint)', bg: 'var(--ux-mint-soft)' },
};

const STATUS_KO: Record<string, string> = {
  PREPARING: '출고준비',
  OUTBOUND: '출고완료',
  SHIPPED: '선적완료',
};

interface CostDraft {
  applied_fx_krw: string;
  ocean_freight_krw: string;
  customs_fee_krw: string;
  trucking_krw: string;
  other_cost_krw: string;
  payment_status: ShipmentPaymentStatus;
  paid_amount_usd: string;
  note: string;
}

/**
 * 컨테이너별 수출 매출 · 적용 입금 환율 · 수출 부대비용(운임/통관/내륙운송/포장) 인라인 관리 탭
 */
export function ShipmentCostTab({
  month,
  rows,
  defaultFxKrw,
  onSaveCost,
}: ShipmentCostTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CostDraft | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const openEdit = (row: EnrichedShipmentFinance) => {
    if (editingId === row.shipment.id) {
      setEditingId(null);
      setDraft(null);
      return;
    }
    setEditingId(row.shipment.id);
    setDraft({
      applied_fx_krw: row.cost.applied_fx_krw ? String(row.cost.applied_fx_krw) : '',
      ocean_freight_krw: String(row.cost.ocean_freight_krw || 0),
      customs_fee_krw: String(row.cost.customs_fee_krw || 0),
      trucking_krw: String(row.cost.trucking_krw || 0),
      other_cost_krw: String(row.cost.other_cost_krw || 0),
      payment_status: row.cost.payment_status || 'UNPAID',
      paid_amount_usd:
        row.cost.paid_amount_usd != null ? String(row.cost.paid_amount_usd) : '',
      note: row.cost.note ?? '',
    });
  };

  const commit = (shipmentId: string) => {
    if (!draft) return;
    onSaveCost(shipmentId, {
      applied_fx_krw: draft.applied_fx_krw.trim()
        ? Math.max(1, Number(draft.applied_fx_krw) || defaultFxKrw)
        : null,
      ocean_freight_krw: Math.max(0, Math.round(Number(draft.ocean_freight_krw) || 0)),
      customs_fee_krw: Math.max(0, Math.round(Number(draft.customs_fee_krw) || 0)),
      trucking_krw: Math.max(0, Math.round(Number(draft.trucking_krw) || 0)),
      other_cost_krw: Math.max(0, Math.round(Number(draft.other_cost_krw) || 0)),
      payment_status: draft.payment_status,
      paid_amount_usd: draft.paid_amount_usd.trim()
        ? Math.max(0, Number(draft.paid_amount_usd) || 0)
        : null,
      note: draft.note.trim() || undefined,
    });
    setEditingId(null);
    setDraft(null);
    setSavedId(shipmentId);
    window.setTimeout(() => setSavedId(null), 1500);
  };

  if (rows.length === 0) {
    return (
      <div className="lx-card p-8 text-center space-y-2.5">
        <Ship className="w-7 h-7 mx-auto" style={{ color: 'var(--ux-ink-3)' }} />
        <div className="text-sm font-bold">
          {month}에 등록된 컨테이너 출고/선적 건이 없습니다.
        </div>
        <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
          컨테이너 출고/선적 메뉴에서 선적을 등록하면 수출 매출이 이곳에 자동 연동됩니다.
        </p>
        <Link
          href="/admin/shipments"
          className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs"
        >
          <span>컨테이너 출고/선적 열기</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="lx-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="lx-table-head text-[11px]">
              <th className="py-2.5 px-4 font-semibold">출고일 · 컨테이너 (Shipment)</th>
              <th className="py-2.5 px-2.5 font-semibold text-center">상태</th>
              <th className="py-2.5 px-2.5 font-semibold text-right">수량 / 중량</th>
              <th className="py-2.5 px-2.5 font-semibold text-right">수출액 (USD)</th>
              <th className="py-2.5 px-2.5 font-semibold text-right">적용환율 · 원화매출</th>
              <th className="py-2.5 px-2.5 font-semibold text-right">수출 부대비용</th>
              <th className="py-2.5 px-2.5 font-semibold text-right">순 수출액</th>
              <th className="py-2.5 px-2.5 font-semibold text-center">입금</th>
              <th className="py-2.5 px-4 font-semibold text-right">비용 입력</th>
            </tr>
          </thead>
          <tbody className="text-xs tabular-nums">
            {rows.map((row) => {
              const isEditing = editingId === row.shipment.id && draft !== null;
              const pay = PAYMENT_META[row.cost.payment_status || 'UNPAID'];

              return (
                <React.Fragment key={row.shipment.id}>
                  <tr
                    className="lx-table-row"
                    style={{
                      opacity: row.isIncludedInPnl ? 1 : 0.55,
                      background:
                        savedId === row.shipment.id
                          ? 'var(--ux-mint-soft)'
                          : isEditing
                            ? 'var(--ux-accent-soft)'
                            : undefined,
                    }}
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold">{row.shipment.title}</div>
                      <div className="text-[10.5px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                        {row.shipment.ship_date}
                        {row.shipment.buyer_name ? ` · ${row.shipment.buyer_name}` : ''}
                        {row.shipment.container_no ? ` · ${row.shipment.container_no}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10.5px] font-semibold"
                        style={{
                          background: 'var(--ux-surface-2)',
                          color: row.isIncludedInPnl ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                        }}
                      >
                        {STATUS_KO[row.shipment.status] ?? row.shipment.status}
                      </span>
                      {!row.isIncludedInPnl && (
                        <div className="text-[9.5px] mt-0.5" style={{ color: 'var(--ux-ink-3)' }}>
                          손익 제외
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                      <div>{row.totalBales.toLocaleString('en-US')} Bales</div>
                      <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                        {row.totalWeightKg.toLocaleString('en-US')} kg
                      </div>
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono font-semibold whitespace-nowrap">
                      ${row.revenueUsd.toLocaleString('en-US')}
                    </td>

                    <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                      <div className="font-bold">
                        ₩{row.revenueKrw.toLocaleString('en-US')}
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--ux-ink-3)' }}>
                        @₩{Math.round(row.appliedFxKrw).toLocaleString('en-US')} ·{' '}
                        {row.pricePerKgKrw.toLocaleString('en-US')}/kg
                      </div>
                    </td>

                    <td
                      className="py-3 px-2.5 text-right font-mono font-semibold whitespace-nowrap"
                      style={{
                        color:
                          row.totalExportCostKrw > 0
                            ? 'var(--ux-danger)'
                            : 'var(--ux-ink-3)',
                      }}
                    >
                      -₩{row.totalExportCostKrw.toLocaleString('en-US')}
                    </td>

                    <td
                      className="py-3 px-2.5 text-right font-mono font-extrabold whitespace-nowrap"
                      style={{ color: 'var(--ux-mint)' }}
                    >
                      ₩{row.netExportKrw.toLocaleString('en-US')}
                    </td>

                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-semibold"
                        style={{ background: pay.bg, color: pay.color }}
                      >
                        {pay.label}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="lx-btn-ghost h-7 px-2 inline-flex items-center gap-1 text-[11px] cursor-pointer"
                      >
                        {savedId === row.shipment.id ? (
                          <>
                            <Check className="w-3 h-3" style={{ color: 'var(--ux-mint)' }} />
                            <span>저장됨</span>
                          </>
                        ) : isEditing ? (
                          <>
                            <X className="w-3 h-3" />
                            <span>닫기</span>
                          </>
                        ) : (
                          <>
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>비용/환율</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>

                  {isEditing && draft && (
                    <tr
                      className="border-b"
                      style={{
                        borderColor: 'var(--ux-line)',
                        background: 'var(--ux-surface-2)',
                      }}
                    >
                      <td colSpan={9} className="p-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs items-end">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold">
                              입금 환율 (₩/USD)
                            </label>
                            <input
                              type="number"
                              step="0.5"
                              value={draft.applied_fx_krw}
                              onChange={(e) =>
                                setDraft((p) =>
                                  p ? { ...p, applied_fx_krw: e.target.value } : p
                                )
                              }
                              placeholder={`자동 ${Math.round(defaultFxKrw)}`}
                              className="lx-input w-full h-8 px-2 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold">
                              해상운임 (₩)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              value={draft.ocean_freight_krw}
                              onChange={(e) =>
                                setDraft((p) =>
                                  p ? { ...p, ocean_freight_krw: e.target.value } : p
                                )
                              }
                              className="lx-input w-full h-8 px-2 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold">
                              통관·포워딩 (₩)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              value={draft.customs_fee_krw}
                              onChange={(e) =>
                                setDraft((p) =>
                                  p ? { ...p, customs_fee_krw: e.target.value } : p
                                )
                              }
                              className="lx-input w-full h-8 px-2 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold">
                              내륙운송·상차 (₩)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              value={draft.trucking_krw}
                              onChange={(e) =>
                                setDraft((p) =>
                                  p ? { ...p, trucking_krw: e.target.value } : p
                                )
                              }
                              className="lx-input w-full h-8 px-2 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold">
                              포장·기타 (₩)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              value={draft.other_cost_krw}
                              onChange={(e) =>
                                setDraft((p) =>
                                  p ? { ...p, other_cost_krw: e.target.value } : p
                                )
                              }
                              className="lx-input w-full h-8 px-2 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold">
                              바이어 입금 상태
                            </label>
                            <select
                              value={draft.payment_status}
                              onChange={(e) =>
                                setDraft((p) =>
                                  p
                                    ? {
                                        ...p,
                                        payment_status: e.target
                                          .value as ShipmentPaymentStatus,
                                      }
                                    : p
                                )
                              }
                              className="lx-input w-full h-8 px-2 font-semibold"
                            >
                              <option value="UNPAID">미수금 (Unpaid)</option>
                              <option value="PARTIAL">부분입금 (Partial)</option>
                              <option value="PAID">입금완료 (Paid)</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => commit(row.shipment.id)}
                              className="lx-btn-primary h-8 flex-1 text-xs cursor-pointer"
                            >
                              저장
                            </button>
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
    </div>
  );
}
