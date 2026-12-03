'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  Search,
  Ship,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  SHIPMENT_STATUS_META,
} from '@/constants/categories';
import {
  LucianEmptyFilterState,
  LucianPillTabs,
  LucianSpringSwitch,
  type LucianFilterRelaxOption,
  type LucianPillTabItem,
} from '@/components/lucian';
import { matchesItemQuery } from '@/lib/utils/choseong';
import {
  formatCurrency,
  formatItemBilingual,
  formatWeight,
} from '@/lib/utils/format';
import type {
  AssignedCategory,
  ComputedItemStock,
  CurrencyCode,
  Shipment,
  ShipmentStatus,
} from '@/types/balesync';

/**
 * 신규 컨테이너 출고 등록 및 기존 출고 수정 모달 (Shipment Composer Modal)
 *
 * [비즈니스 및 원장 무결성 의도]
 * 1. 상차 수량 입력 시 해당 품목의 현재고(currentStockQty)를 초과하면 즉시 빨간색
 *    `현재고 초과! (Exceeds Current Stock: 보유 N개)` 경고를 띄워 과출고 사고를 예방합니다.
 * 2. 하단 고정 요약 바에서 7대 카테고리별 상차 베일 소계, 총 베일 수, 총 중량(kg/Ton),
 *    총 수출 금액(단가 스냅샷 기준)을 실시간 집계합니다.
 */

export interface ShipmentComposerModalProps {
  open: boolean;
  defaultShipDate: string;
  computedStocks: ComputedItemStock[];
  currency: CurrencyCode;
  exchangeRateKrw: number;
  editingShipment?: Shipment | null;
  onClose: () => void;
  onSubmitNew: (params: {
    shipDate: string;
    title: string;
    containerNo: string;
    buyerName: string;
    status: ShipmentStatus;
    memo: string;
    lines: { item_id: string; qty: number; applied_unit_price: number }[];
  }) => void;
  onSubmitUpdate?: (
    shipmentId: string,
    patch: {
      ship_date: string;
      title: string;
      container_no: string;
      buyer_name: string;
      status: ShipmentStatus;
      memo: string;
      lines: { item_id: string; qty: number; applied_unit_price: number }[];
    }
  ) => void;
}

export function ShipmentComposerModal({
  open,
  defaultShipDate,
  computedStocks,
  currency,
  exchangeRateKrw,
  editingShipment = null,
  onClose,
  onSubmitNew,
  onSubmitUpdate,
}: ShipmentComposerModalProps) {
  const [shipDate, setShipDate] = useState(defaultShipDate);
  const [title, setTitle] = useState('');
  const [containerNo, setContainerNo] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [status, setStatus] = useState<ShipmentStatus>('PREPARING');
  const [memo, setMemo] = useState('');

  // item_id -> 상차 수량 매핑
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [activeCategory, setActiveCategory] = useState<AssignedCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setActiveCategory('ALL');
    setSearchQuery('');
    setSelectedOnly(false);

    if (editingShipment) {
      setShipDate(editingShipment.ship_date);
      setTitle(editingShipment.title);
      setContainerNo(editingShipment.container_no);
      setBuyerName(editingShipment.buyer_name);
      setStatus(editingShipment.status);
      setMemo(editingShipment.memo);
      const nextMap: Record<string, number> = {};
      for (const line of editingShipment.lines) {
        nextMap[line.item_id] = line.qty;
      }
      setQtyMap(nextMap);
      setInStockOnly(false);
    } else {
      setShipDate(defaultShipDate);
      setTitle(
        `${defaultShipDate.slice(2).replace(/-/g, '.')} 컨테이너 #4 (필리핀 Manila)`
      );
      setContainerNo('MSCU-849210-4');
      setBuyerName('Manila Metro Apparel Trading');
      setStatus('PREPARING');
      setMemo('');
      setQtyMap({});
      setInStockOnly(true);
    }
  }, [defaultShipDate, editingShipment, open]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, open]);

  // 기존 출고건이 이미 OUTBOUND/SHIPPED인 경우 해당 출고건이 차감해둔 수량을 가용 기준에 복원하여 공정 비교
  const originalDeductedQtyByItem = useMemo(() => {
    const map = new Map<string, number>();
    if (editingShipment && editingShipment.status !== 'PREPARING') {
      for (const l of editingShipment.lines) {
        map.set(l.item_id, l.qty);
      }
    }
    return map;
  }, [editingShipment]);

  const getAvailableStock = (row: ComputedItemStock): number => {
    return (
      row.currentStockQty + (originalDeductedQtyByItem.get(row.item.id) ?? 0)
    );
  };

  // 기존 스냅샷 단가가 있으면 유지, 없으면 품목 기준 단가 사용
  const existingPriceByItem = useMemo(() => {
    const map = new Map<string, number>();
    if (editingShipment) {
      for (const l of editingShipment.lines) {
        map.set(l.item_id, l.applied_unit_price);
      }
    }
    return map;
  }, [editingShipment]);

  // 실시간 선택 집계 및 초과 품목 감지
  const liveTotals = useMemo(() => {
    let totalBales = 0;
    let totalWeightKg = 0;
    let totalValueUsd = 0;
    let selectedItemCount = 0;
    let exceededItemCount = 0;

    const categorySubtotals: Record<string, number> = {};
    for (const cat of CATEGORIES) {
      categorySubtotals[cat.ko] = 0;
    }

    for (const row of computedStocks) {
      const qty = qtyMap[row.item.id] ?? 0;
      if (qty <= 0) continue;

      const available =
        row.currentStockQty + (originalDeductedQtyByItem.get(row.item.id) ?? 0);
      if (qty > available) {
        exceededItemCount += 1;
      }

      const appliedPrice =
        existingPriceByItem.get(row.item.id) ?? row.item.unit_price;

      selectedItemCount += 1;
      totalBales += qty;
      totalWeightKg += qty * row.item.weight_kg;
      totalValueUsd += qty * appliedPrice;
      categorySubtotals[row.item.category_ko] =
        (categorySubtotals[row.item.category_ko] ?? 0) + qty;
    }

    return {
      totalBales,
      totalWeightKg,
      totalValueUsd,
      selectedItemCount,
      exceededItemCount,
      categorySubtotals,
    };
  }, [
    computedStocks,
    existingPriceByItem,
    originalDeductedQtyByItem,
    qtyMap,
  ]);

  const pillTabs = useMemo<LucianPillTabItem[]>(() => {
    return [
      {
        id: 'ALL',
        label: '전체 (All)',
        count: liveTotals.totalBales,
      },
      ...CATEGORIES.map((cat) => ({
        id: cat.ko,
        label: cat.compactLabel,
        count: liveTotals.categorySubtotals[cat.ko] ?? 0,
        accentColor: cat.accentHex,
      })),
    ];
  }, [liveTotals.categorySubtotals, liveTotals.totalBales]);

  const filteredStocks = useMemo(() => {
    return computedStocks.filter((row) => {
      const selectedQty = qtyMap[row.item.id] ?? 0;
      const available =
        row.currentStockQty + (originalDeductedQtyByItem.get(row.item.id) ?? 0);

      if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) {
        return false;
      }
      if (selectedOnly && selectedQty <= 0) {
        return false;
      }
      if (inStockOnly && available <= 0 && selectedQty <= 0) {
        return false;
      }
      if (searchQuery.trim() && !matchesItemQuery(row.item, searchQuery)) {
        return false;
      }
      return true;
    });
  }, [
    activeCategory,
    computedStocks,
    inStockOnly,
    originalDeductedQtyByItem,
    qtyMap,
    searchQuery,
    selectedOnly,
  ]);

  const emptyRelaxOptions = useMemo<LucianFilterRelaxOption[]>(() => {
    if (filteredStocks.length > 0) return [];
    const options: LucianFilterRelaxOption[] = [];
    const trimmed = searchQuery.trim();

    if (activeCategory !== 'ALL') {
      const cnt = computedStocks.filter((row) => {
        const selectedQty = qtyMap[row.item.id] ?? 0;
        const available =
          row.currentStockQty + (originalDeductedQtyByItem.get(row.item.id) ?? 0);
        if (selectedOnly && selectedQty <= 0) return false;
        if (inStockOnly && available <= 0 && selectedQty <= 0) return false;
        if (trimmed && !matchesItemQuery(row.item, trimmed)) return false;
        return true;
      }).length;
      options.push({
        id: 'category',
        label: `파트: ${CATEGORY_MAP[activeCategory]?.compactLabel ?? activeCategory}`,
        resultingCount: cnt,
        onRelax: () => setActiveCategory('ALL'),
      });
    }

    if (selectedOnly) {
      const cnt = computedStocks.filter((row) => {
        const selectedQty = qtyMap[row.item.id] ?? 0;
        const available =
          row.currentStockQty + (originalDeductedQtyByItem.get(row.item.id) ?? 0);
        if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) return false;
        if (inStockOnly && available <= 0 && selectedQty <= 0) return false;
        if (trimmed && !matchesItemQuery(row.item, trimmed)) return false;
        return true;
      }).length;
      options.push({
        id: 'selectedOnly',
        label: '상차 선택 품목만 (Selected Only)',
        resultingCount: cnt,
        onRelax: () => setSelectedOnly(false),
      });
    }

    if (inStockOnly) {
      const cnt = computedStocks.filter((row) => {
        const selectedQty = qtyMap[row.item.id] ?? 0;
        if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) return false;
        if (selectedOnly && selectedQty <= 0) return false;
        if (trimmed && !matchesItemQuery(row.item, trimmed)) return false;
        return true;
      }).length;
      options.push({
        id: 'inStockOnly',
        label: '보유 재고 품목만 (In-Stock Only)',
        resultingCount: cnt,
        onRelax: () => setInStockOnly(false),
      });
    }

    if (trimmed) {
      const cnt = computedStocks.filter((row) => {
        const selectedQty = qtyMap[row.item.id] ?? 0;
        const available =
          row.currentStockQty + (originalDeductedQtyByItem.get(row.item.id) ?? 0);
        if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) return false;
        if (selectedOnly && selectedQty <= 0) return false;
        if (inStockOnly && available <= 0 && selectedQty <= 0) return false;
        return true;
      }).length;
      options.push({
        id: 'searchQuery',
        label: `검색어: "${trimmed}"`,
        resultingCount: cnt,
        onRelax: () => setSearchQuery(''),
      });
    }

    return options;
  }, [
    activeCategory,
    computedStocks,
    filteredStocks.length,
    inStockOnly,
    originalDeductedQtyByItem,
    qtyMap,
    searchQuery,
    selectedOnly,
  ]);

  if (!open) return null;

  const setItemQty = (itemId: string, nextQty: number) => {
    const sanitized = Math.max(0, Math.floor(Number(nextQty) || 0));
    setQtyMap((prev) => {
      const copy = { ...prev };
      if (sanitized <= 0) {
        delete copy[itemId];
      } else {
        copy[itemId] = sanitized;
      }
      return copy;
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('컨테이너 별칭을 입력해 주세요. (Shipment title is required)');
      return;
    }

    const lines = computedStocks
      .map((row) => {
        const qty = qtyMap[row.item.id] ?? 0;
        if (qty <= 0) return null;
        return {
          item_id: row.item.id,
          qty,
          applied_unit_price:
            existingPriceByItem.get(row.item.id) ?? row.item.unit_price,
        };
      })
      .filter(
        (
          entry
        ): entry is {
          item_id: string;
          qty: number;
          applied_unit_price: number;
        } => entry !== null
      );

    if (lines.length === 0) {
      setFormError(
        '최소 1개 이상의 상차 품목 수량을 입력해 주세요. (Please select at least 1 bale to load)'
      );
      return;
    }

    if (editingShipment && onSubmitUpdate) {
      onSubmitUpdate(editingShipment.id, {
        ship_date: shipDate,
        title: title.trim(),
        container_no: containerNo.trim(),
        buyer_name: buyerName.trim(),
        status,
        memo: memo.trim(),
        lines,
      });
    } else {
      onSubmitNew({
        shipDate,
        title: title.trim(),
        containerNo: containerNo.trim(),
        buyerName: buyerName.trim(),
        status,
        memo: memo.trim(),
        lines,
      });
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 lg:p-6 bg-slate-950/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipment-composer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-[#0F172A] border border-slate-700/90 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 상단 헤더 */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/35 flex items-center justify-center text-blue-400">
              <Ship className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="shipment-composer-title"
                className="text-base lg:text-lg font-extrabold text-white"
              >
                {editingShipment
                  ? '컨테이너 상차 명세 수정 (Edit Container Shipment)'
                  : '+ 신규 컨테이너 출고 등록 (New Container Shipment)'}
              </h2>
              <p className="text-[11px] text-slate-400">
                출고준비(Preparing)는 창고 재고를 유지하며, 출고완료(Outbound) 및 선적완료(Shipped)는 원장에서 1회 자동 차감합니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="모달 닫기 (Close Modal)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 min-h-0 flex flex-col">
          {/* 스크롤 가능 본문 */}
          <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
            {formError && (
              <div className="px-4 py-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-xs font-bold text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* 컨테이너 메타 정보 폼 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  출고일자 (Ship Date) *
                </label>
                <input
                  type="date"
                  required
                  value={shipDate}
                  onChange={(e) => setShipDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-blue-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  컨테이너 별칭 (Shipment Title) *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 26.12.02 컨테이너 #4 (필리핀)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  초기 상태 (Shipment Status) *
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-blue-400"
                >
                  <option value="PREPARING">
                    출고준비 (Preparing - 재고유지)
                  </option>
                  <option value="OUTBOUND">
                    당일 출고완료 (Outbound - 재고차감)
                  </option>
                  <option value="SHIPPED">
                    선적완료 (Shipped - 출항확정)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  컨테이너 번호 (Container No.)
                </label>
                <input
                  type="text"
                  value={containerNo}
                  onChange={(e) => setContainerNo(e.target.value)}
                  placeholder="예: MSCU-849210-4"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono font-bold text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  해외 바이어명 (Buyer Name)
                </label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="예: Manila Metro Apparel"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  선적 비고 / 패킹 메모 (Packing Memo)
                </label>
                <input
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="예: 40ft HQ 씰 번호 확인 완료, 상단 보루 완충 적재..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                />
              </div>
            </div>

            {/* 현재고 초과 경고 배너 (1건이라도 초과 시 상단에 즉시 점등) */}
            {liveTotals.exceededItemCount > 0 && (
              <div className="rounded-xl bg-rose-950/75 border-2 border-rose-500/70 px-4 py-3 text-xs text-rose-100 flex items-center gap-2.5 animate-pulse">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                <div>
                  <span className="font-black text-rose-200">
                    현재고 초과 경고! (Stock Overflow Warning):
                  </span>{' '}
                  현재 창고 보유 수량보다 많이 입력된 품목이{' '}
                  <b>{liveTotals.exceededItemCount}종</b> 있습니다. 빨간색 경고 배지가 표시된 행의 수량을 확인해 주세요.
                </div>
              </div>
            )}

            {/* 상차 품목 선택 필터 바 */}
            <div className="rounded-xl bg-slate-950/65 border border-slate-800 p-3 space-y-2.5">
              <LucianPillTabs
                tabs={pillTabs}
                activeId={activeCategory}
                onChange={(id) => setActiveCategory(id as AssignedCategory)}
                ariaLabel="상차 품목 카테고리 탭 (Packing List Category Tabs)"
              />

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative flex-1 w-full sm:w-auto sm:min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="상차할 품목코드(LBJ), 품목명, 초성 검색 (Search Items to Load)..."
                    aria-label="상차할 품목 검색 (Search Items to Load)"
                    className="w-full pl-9 pr-8 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="검색어 지우기 (Clear Search)"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <LucianSpringSwitch
                    checked={inStockOnly}
                    onChange={setInStockOnly}
                    label="보유 재고 품목만 (In-Stock Only)"
                  />
                  <LucianSpringSwitch
                    checked={selectedOnly}
                    onChange={setSelectedOnly}
                    label={`상차 선택 품목만 (${liveTotals.selectedItemCount}종)`}
                  />
                </div>
              </div>
            </div>

            {/* 품목별 상차 수량 입력 테이블 */}
            <div className="rounded-xl border border-slate-800 overflow-hidden">
              <div className="max-h-[320px] overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-950 border-b border-slate-800 text-[11px] font-extrabold text-slate-300 uppercase">
                    <tr>
                      <th className="py-2.5 pl-3.5 pr-2 whitespace-nowrap">
                        카테고리 (Category)
                      </th>
                      <th className="py-2.5 px-2 whitespace-nowrap">
                        품목코드 (Code)
                      </th>
                      <th className="py-2.5 px-2 min-w-[190px]">
                        품목명 (Item Name)
                      </th>
                      <th className="py-2.5 px-2 text-right whitespace-nowrap">
                        보유 현재고 (Available)
                      </th>
                      <th className="py-2.5 px-2 text-right whitespace-nowrap">
                        적용단가 (Unit Price)
                      </th>
                      <th className="py-2.5 px-3 text-center whitespace-nowrap">
                        상차 베일 수량 (Load Qty)
                      </th>
                      <th className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap">
                        상차 금액 (Subtotal)
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-800/75 text-xs">
                    {filteredStocks.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 px-4">
                          <LucianEmptyFilterState
                            searchQuery={searchQuery}
                            relaxOptions={emptyRelaxOptions}
                            onResetAll={() => {
                              setActiveCategory('ALL');
                              setSelectedOnly(false);
                              setInStockOnly(false);
                              setSearchQuery('');
                            }}
                            onApplySuggestedQuery={(q) => {
                              setActiveCategory('ALL');
                              setSelectedOnly(false);
                              setInStockOnly(false);
                              setSearchQuery(q);
                            }}
                          />
                        </td>
                      </tr>
                    ) : (
                      filteredStocks.map((row) => {
                        const { item } = row;
                        const catMeta = CATEGORY_MAP[item.category_ko];
                        const availableQty = getAvailableStock(row);
                        const loadQty = qtyMap[item.id] ?? 0;
                        const isExceeding = loadQty > availableQty;
                        const appliedPrice =
                          existingPriceByItem.get(item.id) ?? item.unit_price;
                        const lineUsd = loadQty * appliedPrice;

                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors ${
                              isExceeding
                                ? 'bg-rose-950/35 hover:bg-rose-950/45'
                                : loadQty > 0
                                  ? 'bg-blue-950/25 hover:bg-blue-950/35'
                                  : 'hover:bg-slate-800/50'
                            }`}
                          >
                            <td className="py-2 pl-3.5 pr-2 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                  catMeta?.badgeClass ??
                                  'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                {catMeta?.compactLabel ?? item.category_ko}
                              </span>
                            </td>

                            <td className="py-2 px-2 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono font-extrabold text-amber-300">
                                {item.code}
                              </span>
                            </td>

                            <td className="py-2 px-2">
                              <div className="font-bold text-slate-100">
                                {formatItemBilingual(item)}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.weight_kg} kg / Bale
                              </div>
                            </td>

                            <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">
                              <span
                                className={`font-extrabold ${
                                  availableQty > 0
                                    ? 'text-slate-200'
                                    : 'text-slate-500'
                                }`}
                              >
                                {availableQty.toLocaleString('en-US')}
                              </span>
                              <span className="ml-1 text-[11px] text-slate-500">
                                Bales
                              </span>
                            </td>

                            <td className="py-2 px-2 text-right font-semibold text-slate-300 tabular-nums whitespace-nowrap">
                              {formatCurrency(
                                appliedPrice,
                                currency,
                                exchangeRateKrw
                              )}
                            </td>

                            {/* 상차 수량 입력 + 초과 즉시 경고 배지 */}
                            <td className="py-2 px-3 whitespace-nowrap">
                              <div className="flex flex-col items-center gap-1">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemQty(
                                        item.id,
                                        Math.max(0, loadQty - 1)
                                      )
                                    }
                                    disabled={loadQty <= 0}
                                    className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-slate-700 flex items-center justify-center text-white cursor-pointer"
                                    aria-label={`${item.code} 상차 수량 1 감소`}
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>

                                  <input
                                    type="number"
                                    min={0}
                                    max={9999}
                                    value={loadQty === 0 ? '' : loadQty}
                                    placeholder="0"
                                    onChange={(e) =>
                                      setItemQty(
                                        item.id,
                                        Number(e.target.value || 0)
                                      )
                                    }
                                    aria-label={`${item.code} 상차 수량 입력 (Load Bales)`}
                                    className={`w-16 h-7 rounded-lg text-center text-xs font-black tabular-nums focus:outline-none border ${
                                      isExceeding
                                        ? 'bg-rose-950 border-rose-500 text-rose-200'
                                        : loadQty > 0
                                          ? 'bg-blue-950 border-blue-400 text-white'
                                          : 'bg-slate-950 border-slate-700 text-slate-200'
                                    }`}
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemQty(item.id, loadQty + 1)
                                    }
                                    className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-white cursor-pointer"
                                    aria-label={`${item.code} 상차 수량 1 증가`}
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>

                                  {availableQty > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setItemQty(item.id, availableQty)
                                      }
                                      className="px-1.5 h-7 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                                      title="보유 전량 입력 (Fill Max Available)"
                                    >
                                      전량
                                    </button>
                                  )}
                                </div>

                                {isExceeding && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600/90 text-white text-[10px] font-extrabold shadow-sm">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    현재고 초과! (Exceeds Current Stock: 보유{' '}
                                    {availableQty}개)
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-2 pl-2 pr-3.5 text-right tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  loadQty > 0
                                    ? 'font-extrabold text-emerald-300'
                                    : 'text-slate-600'
                                }
                              >
                                {loadQty > 0
                                  ? formatCurrency(
                                      lineUsd,
                                      currency,
                                      exchangeRateKrw
                                    )
                                  : '—'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 하단 고정 실시간 집계 바 & 저장 버튼 */}
          <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/90 space-y-2.5 shrink-0">
            {/* 카테고리별 출고 베일 소계 배지 */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
              <span className="text-slate-400 font-bold mr-1">
                카테고리별 상차 소계 (Category Subtotals):
              </span>
              {CATEGORIES.map((cat) => {
                const sub = liveTotals.categorySubtotals[cat.ko] ?? 0;
                if (sub <= 0) return null;
                return (
                  <span
                    key={cat.ko}
                    className={`px-2 py-0.5 rounded-md font-bold border ${cat.badgeClass}`}
                  >
                    {cat.compactLabel}: {sub} B
                  </span>
                );
              })}
              {liveTotals.totalBales === 0 && (
                <span className="text-slate-500">
                  아직 선택된 품목이 없습니다 (0 Bales selected)
                </span>
              )}
            </div>

            {/* 총 베일 · 총 중량 · 총 수출 금액 & 제출 버튼 */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                <div>
                  <span className="text-slate-400">총 베일 (Total Bales): </span>
                  <b className="text-base font-black text-white">
                    {liveTotals.totalBales.toLocaleString('en-US')} Bales
                  </b>
                  <span className="text-slate-500 ml-1">
                    ({liveTotals.selectedItemCount}종)
                  </span>
                </div>

                <div>
                  <span className="text-slate-400">총 중량 (Total Weight): </span>
                  <b className="text-sm font-extrabold text-sky-300">
                    {formatWeight(liveTotals.totalWeightKg)}
                  </b>
                </div>

                <div>
                  <span className="text-slate-400">총 수출액 (Total Value): </span>
                  <b className="text-base font-black text-emerald-300">
                    {formatCurrency(
                      liveTotals.totalValueUsd,
                      currency,
                      exchangeRateKrw
                    )}
                  </b>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  취소 (Cancel)
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-extrabold text-white shadow-lg shadow-blue-950/60 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {editingShipment
                      ? '출고 내역 저장 (Save Changes)'
                      : `출고 등록 완료 (${SHIPMENT_STATUS_META[status].shortLabel})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
