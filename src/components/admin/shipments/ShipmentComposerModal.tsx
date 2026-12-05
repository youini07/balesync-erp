'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
 * [비즈니스 및 UX 설계 의도]
 * 1. Lucian 시맨틱 토큰(--ux-*) 기반으로 라이트/다크 테마를 100% 일관되게 따릅니다.
 * 2. 상차 품목 선택 테이블이 전체 모달 높이의 핵심 영역(flex-1)을 차지하도록 확장하고,
 *    상단 기본 정보는 컴팩트 2행 + 접기/펼치기 토글로 설계해 한 화면에 많은 품목을 쾌적하게 작업합니다.
 * 3. 상차 수량 입력 시 보유 현재고(currentStockQty) 초과 시 즉시 경고 배지를 띄워 과출고를 예방합니다.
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
  const [metaExpanded, setMetaExpanded] = useState(true);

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
    setMetaExpanded(true);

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
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 lg:p-4 bg-black/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipment-composer-title"
      onClick={onClose}
    >
      <div
        className="lx-card w-full max-w-[96vw] xl:max-w-7xl h-[93vh] flex flex-col overflow-hidden"
        style={{
          color: 'var(--ux-ink)',
          boxShadow: '0 28px 70px -18px var(--ux-shadow-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 상단 헤더 (컴팩트) */}
        <div
          className="px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'var(--ux-accent-soft)',
                color: 'var(--ux-accent)',
                border: '1px solid color-mix(in srgb, var(--ux-accent) 28%, transparent)',
              }}
            >
              <Ship className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="shipment-composer-title"
                className="text-sm sm:text-base font-extrabold truncate"
                style={{ color: 'var(--ux-ink)' }}
              >
                {editingShipment
                  ? '컨테이너 상차 명세 수정 (Edit Container Shipment)'
                  : '+ 신규 컨테이너 출고 등록 (New Container Shipment)'}
              </h2>
              <p className="text-[11px] truncate" style={{ color: 'var(--ux-ink-3)' }}>
                출고준비(Preparing)는 창고 재고를 유지하며, 출고완료(Outbound)·선적완료(Shipped)는 원장에서 1회 자동 차감합니다.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMetaExpanded((v) => !v)}
              className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
              title="상단 컨테이너 기본정보 접기/펼치기"
            >
              {metaExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">기본정보 접기</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">기본정보 펼치기</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="lx-btn-ghost p-1.5 rounded-lg cursor-pointer"
              aria-label="모달 닫기 (Close Modal)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="flex-1 min-h-0 flex flex-col">
          {/* 본문 전체를 Flex Column으로 배치하여 하단 품목 테이블이 남은 높이를 100% 점유 */}
          <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 gap-2.5 overflow-hidden">
            {formError && (
              <div
                className="px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0"
                style={{
                  background: 'var(--ux-danger-soft)',
                  borderColor: 'color-mix(in srgb, var(--ux-danger) 40%, transparent)',
                  color: 'var(--ux-danger)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* 컨테이너 메타 정보 폼 (컴팩트 6컬럼 · 접기 가능) */}
            {metaExpanded ? (
              <div className="grid grid-cols-2 md:grid-cols-6 gap-2 shrink-0">
                <div>
                  <label
                    className="block text-[10.5px] font-bold mb-1"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    출고일자 (Ship Date) *
                  </label>
                  <input
                    type="date"
                    required
                    value={shipDate}
                    onChange={(e) => setShipDate(e.target.value)}
                    className="lx-input w-full h-8 px-2.5 text-xs font-bold tabular-nums"
                  />
                </div>

                <div className="col-span-2 md:col-span-3">
                  <label
                    className="block text-[10.5px] font-bold mb-1"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    컨테이너 별칭 (Shipment Title) *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 26.12.02 컨테이너 #4 (필리핀)"
                    className="lx-input w-full h-8 px-2.5 text-xs font-bold"
                  />
                </div>

                <div className="col-span-2">
                  <label
                    className="block text-[10.5px] font-bold mb-1"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    초기 상태 (Shipment Status) *
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
                    className="lx-input w-full h-8 px-2.5 text-xs font-bold"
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

                <div className="col-span-1 md:col-span-2">
                  <label
                    className="block text-[10.5px] font-bold mb-1"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    컨테이너 번호 (Container No.)
                  </label>
                  <input
                    type="text"
                    value={containerNo}
                    onChange={(e) => setContainerNo(e.target.value)}
                    placeholder="예: MSCU-849210-4"
                    className="lx-input w-full h-8 px-2.5 text-xs font-mono font-bold"
                  />
                </div>

                <div className="col-span-1 md:col-span-2">
                  <label
                    className="block text-[10.5px] font-bold mb-1"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    해외 바이어명 (Buyer Name)
                  </label>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="예: Manila Metro Apparel"
                    className="lx-input w-full h-8 px-2.5 text-xs font-semibold"
                  />
                </div>

                <div className="col-span-2 md:col-span-2">
                  <label
                    className="block text-[10.5px] font-bold mb-1"
                    style={{ color: 'var(--ux-ink-2)' }}
                  >
                    선적 비고 / 패킹 메모 (Packing Memo)
                  </label>
                  <input
                    type="text"
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    placeholder="예: 40ft HQ 씰 번호 확인 완료..."
                    className="lx-input w-full h-8 px-2.5 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div
                className="lx-sub rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <span className="font-mono font-bold">{shipDate}</span>
                  <span className="font-extrabold truncate" style={{ color: 'var(--ux-ink)' }}>
                    {title || '(제목 미입력)'}
                  </span>
                  {containerNo && <span className="font-mono">{containerNo}</span>}
                  {buyerName && <span>· {buyerName}</span>}
                </div>
                <span className="font-bold" style={{ color: 'var(--ux-accent)' }}>
                  {SHIPMENT_STATUS_META[status].shortLabel}
                </span>
              </div>
            )}

            {/* 현재고 초과 경고 배너 */}
            {liveTotals.exceededItemCount > 0 && (
              <div
                className="rounded-xl border-2 px-3.5 py-2 text-xs flex items-center gap-2 shrink-0"
                style={{
                  background: 'var(--ux-danger-soft)',
                  borderColor: 'color-mix(in srgb, var(--ux-danger) 55%, transparent)',
                  color: 'var(--ux-danger)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <div>
                  <span className="font-black">
                    현재고 초과 경고! (Stock Overflow Warning):
                  </span>{' '}
                  보유 수량보다 많이 입력된 품목이 <b>{liveTotals.exceededItemCount}종</b> 있습니다.
                </div>
              </div>
            )}

            {/* 상차 품목 선택 필터 바 (컴팩트) */}
            <div className="lx-sub rounded-xl p-2.5 space-y-2 shrink-0">
              <LucianPillTabs
                tabs={pillTabs}
                activeId={activeCategory}
                onChange={(id) => setActiveCategory(id as AssignedCategory)}
                ariaLabel="상차 품목 카테고리 탭 (Packing List Category Tabs)"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 w-full sm:w-auto sm:min-w-[240px]">
                  <Search
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--ux-ink-3)' }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="상차할 품목코드(LBJ), 품목명, 초성 검색 (Search Items to Load)..."
                    aria-label="상차할 품목 검색 (Search Items to Load)"
                    className="lx-input w-full h-8 pl-8 pr-8 text-xs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="검색어 지우기 (Clear Search)"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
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

            {/* 핵심 영역: 품목별 상차 수량 입력 테이블 (남은 모달 높이를 100% 사용) */}
            <div
              className="flex-1 min-h-[260px] rounded-xl border flex flex-col overflow-hidden"
              style={{
                borderColor: 'var(--ux-line)',
                background: 'var(--ux-surface)',
              }}
            >
              <div className="flex-1 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead
                    className="sticky top-0 z-10 lx-table-head text-[11px] font-extrabold uppercase"
                    style={{ background: 'var(--ux-surface-2)' }}
                  >
                    <tr>
                      <th className="py-2.5 pl-3.5 pr-2 whitespace-nowrap">
                        카테고리 (Category)
                      </th>
                      <th className="py-2.5 px-2 whitespace-nowrap">
                        품목코드 (Code)
                      </th>
                      <th className="py-2.5 px-2 min-w-[200px]">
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
                      <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                        상차 금액 (Subtotal)
                      </th>
                    </tr>
                  </thead>

                  <tbody className="text-xs">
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
                            className="lx-table-row transition-colors"
                            style={
                              isExceeding
                                ? { background: 'var(--ux-danger-soft)' }
                                : loadQty > 0
                                  ? { background: 'var(--ux-accent-soft)' }
                                  : undefined
                            }
                          >
                            <td className="py-2.5 pl-3.5 pr-2 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                  catMeta?.badgeClass ?? ''
                                }`}
                              >
                                {catMeta?.compactLabel ?? item.category_ko}
                              </span>
                            </td>

                            <td className="py-2.5 px-2 whitespace-nowrap">
                              <span
                                className="px-2 py-0.5 rounded font-mono font-extrabold"
                                style={{
                                  background: 'var(--ux-warn-soft)',
                                  color: 'var(--ux-warn)',
                                  border: '1px solid color-mix(in srgb, var(--ux-warn) 28%, transparent)',
                                }}
                              >
                                {item.code}
                              </span>
                            </td>

                            <td className="py-2.5 px-2">
                              <div className="font-bold" style={{ color: 'var(--ux-ink)' }}>
                                {formatItemBilingual(item)}
                              </div>
                              <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                                {item.weight_kg} kg / Bale
                              </div>
                            </td>

                            <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                              <span
                                className="font-extrabold"
                                style={{
                                  color:
                                    availableQty > 0
                                      ? 'var(--ux-ink)'
                                      : 'var(--ux-ink-3)',
                                }}
                              >
                                {availableQty.toLocaleString('en-US')}
                              </span>
                              <span
                                className="ml-1 text-[11px]"
                                style={{ color: 'var(--ux-ink-3)' }}
                              >
                                Bales
                              </span>
                            </td>

                            <td
                              className="py-2.5 px-2 text-right font-semibold tabular-nums whitespace-nowrap"
                              style={{ color: 'var(--ux-ink-2)' }}
                            >
                              {formatCurrency(
                                appliedPrice,
                                currency,
                                exchangeRateKrw
                              )}
                            </td>

                            {/* 상차 수량 입력 + 초과 즉시 경고 배지 */}
                            <td className="py-2.5 px-3 whitespace-nowrap">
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
                                    className="lx-btn-ghost w-7 h-7 rounded-lg disabled:opacity-35 flex items-center justify-center cursor-pointer"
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
                                    className="lx-input w-16 h-7 text-center text-xs font-black tabular-nums"
                                    style={
                                      isExceeding
                                        ? {
                                            borderColor: 'var(--ux-danger)',
                                            color: 'var(--ux-danger)',
                                          }
                                        : loadQty > 0
                                          ? {
                                              borderColor: 'var(--ux-accent)',
                                              color: 'var(--ux-accent)',
                                            }
                                          : undefined
                                    }
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemQty(item.id, loadQty + 1)
                                    }
                                    className="lx-btn-ghost w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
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
                                      className="lx-btn-ghost px-2 h-7 rounded-lg text-[10.5px] font-bold cursor-pointer"
                                      title="보유 전량 입력 (Fill Max Available)"
                                    >
                                      전량
                                    </button>
                                  )}
                                </div>

                                {isExceeding && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-white text-[10px] font-extrabold"
                                    style={{ background: 'var(--ux-danger)' }}
                                  >
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    현재고 초과! (보유 {availableQty}개)
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 pl-2 pr-4 text-right tabular-nums whitespace-nowrap">
                              <span
                                className={loadQty > 0 ? 'font-extrabold' : ''}
                                style={{
                                  color:
                                    loadQty > 0
                                      ? 'var(--ux-mint)'
                                      : 'var(--ux-ink-3)',
                                }}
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
          <div
            className="px-4 sm:px-5 py-3 border-t space-y-2 shrink-0"
            style={{
              borderColor: 'var(--ux-line)',
              background: 'var(--ux-surface-2)',
            }}
          >
            {/* 카테고리별 출고 베일 소계 배지 */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
              <span className="font-bold mr-1" style={{ color: 'var(--ux-ink-3)' }}>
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
                <span style={{ color: 'var(--ux-ink-3)' }}>
                  아직 선택된 품목이 없습니다 (0 Bales selected)
                </span>
              )}
            </div>

            {/* 총 베일 · 총 중량 · 총 수출 금액 & 제출 버튼 */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
              <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                <div>
                  <span style={{ color: 'var(--ux-ink-3)' }}>
                    총 베일 (Total Bales):{' '}
                  </span>
                  <b className="text-base font-black" style={{ color: 'var(--ux-ink)' }}>
                    {liveTotals.totalBales.toLocaleString('en-US')} Bales
                  </b>
                  <span className="ml-1" style={{ color: 'var(--ux-ink-3)' }}>
                    ({liveTotals.selectedItemCount}종)
                  </span>
                </div>

                <div>
                  <span style={{ color: 'var(--ux-ink-3)' }}>
                    총 중량 (Total Weight):{' '}
                  </span>
                  <b className="text-sm font-extrabold" style={{ color: 'var(--ux-accent)' }}>
                    {formatWeight(liveTotals.totalWeightKg)}
                  </b>
                </div>

                <div>
                  <span style={{ color: 'var(--ux-ink-3)' }}>
                    총 수출액 (Total Value):{' '}
                  </span>
                  <b className="text-base font-black" style={{ color: 'var(--ux-mint)' }}>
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
                  className="lx-btn-ghost px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  취소 (Cancel)
                </button>
                <button
                  type="submit"
                  className="lx-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold cursor-pointer"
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
