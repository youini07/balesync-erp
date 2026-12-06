'use client';

import React, {
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Lock,
  LogOut,
  PackagePlus,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { BaleCounterCard } from '@/components/field/BaleCounterCard';
import { FieldTodayActivityList } from '@/components/field/FieldTodayActivityList';
import {
  clearStoredDeviceToken,
  readStoredDeviceToken,
} from '@/components/field/field-auth';
import { TrashScalePanel } from '@/components/field/TrashScalePanel';
import { ScaleWeighPopup } from '@/components/field/ScaleWeighPopup';
import {
  LucianBottomTabBar,
  LucianUndoToast,
  type LucianBottomTabItem,
  type LucianToastItem,
} from '@/components/lucian';
import { getCategoryLabel } from '@/constants/categories';
import { useBaleSync, useHighlightedItemIds } from '@/lib/store/balesync-store';
import { matchesItemQuery } from '@/lib/utils/choseong';
import { MobileLangSwitch, useMobileLang } from '@/lib/utils/mobile-i18n';
import type {
  BaleItem,
  CategoryKo,
  ComputedItemStock,
  WifiScaleTelemetry,
} from '@/types/balesync';

/**
 * 검색 시 코드 완전 일치 → 코드 접두 일치 → 하이픈 제거 일치 순으로 최상단에 노출합니다.
 */
function rankStockMatch(stock: ComputedItemStock, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  const qNorm = q.replace(/[-\s]/g, '');
  const code = stock.item.code.toLowerCase();
  const codeNorm = code.replace(/[-\s]/g, '');

  if (code === q || (qNorm && codeNorm === qNorm)) return 0;
  if (code.startsWith(q)) return 1;
  if (qNorm && codeNorm.startsWith(qNorm)) return 2;
  if (code.includes(q) || stock.item.name_ko.toLowerCase().startsWith(q)) return 3;
  return 4;
}

type FieldMode = 'counter' | 'trash';

interface UndoRecord {
  id: string;
  itemId: string;
  code: string;
  weightKg: number;
  delta: number;
  workDate: string;
}

/**
 * 현장 작업자 카운터 & 쓰레기 계근 화면 (/field/work)
 * - 오터치 방지를 위해 기본 화면에서 194종 전체 스크롤 리스트를 숨기고,
 *   초대형 검색창으로 찾은 품목만 입력하도록 설계했습니다.
 * - 검색어가 비어 있을 때는 오늘 처리한 베일·쓰레기 시간별 내역을 하단에 노출합니다.
 */
export default function FieldWorkPage() {
  const router = useRouter();
  const { lang, setLang, isEn, t } = useMobileLang();
  const {
    state,
    isHydrated,
    selectedDate,
    selectedComputedStocks,
    getDailyClosing,
    getCategoryMetrics,
    recordProductionDelta,
    addTrashWeight,
    removeTrashWeight,
    getDeviceByToken,
    heartbeatDevice,
  } = useBaleSync();

  const highlightedItemIds = useHighlightedItemIds();

  const [storedToken, setStoredToken] = useState<string | null>(null);
  const [tokenLoaded, setTokenLoaded] = useState(false);
  const [mode, setMode] = useState<FieldMode>('counter');
  const [searchAllCategories, setSearchAllCategories] = useState(false);
  const [trashCategory, setTrashCategory] = useState<CategoryKo>('바지');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const deferredQuery = useDeferredValue(searchQuery);

  const [toasts, setToasts] = useState<LucianToastItem[]>([]);
  const [undoStack, setUndoStack] = useState<UndoRecord[]>([]);
  const undoStackRef = useRef<UndoRecord[]>([]);
  const initDeviceIdRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 선택형 Wi-Fi 전자저울(CI-200A) SSE 상태 (옵션 OFF 시 화면에 일절 개입하지 않음)
  const [scaleTelemetry, setScaleTelemetry] = useState<WifiScaleTelemetry | null>(null);
  const [scaleSoundMuted, setScaleSoundMuted] = useState(false);
  const [handledCycleId, setHandledCycleId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('EventSource' in window)) return undefined;
    const es = new EventSource('/api/scale/events');
    es.addEventListener('scale', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent<string>).data) as WifiScaleTelemetry;
        setScaleTelemetry(data);
        if (data.phase === 'IDLE') {
          setHandledCycleId(null);
        }
      } catch {
        // 파싱 오류 무시
      }
    });
    return () => es.close();
  }, []);

  // 선택형 Android Kiosk APK 네이티브 저울 TCP 브릿지 수신 훅 (APK에서 저울 옵션 ON 시에만 호출됨)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const bridgeWindow = window as unknown as {
      __balesyncNativeScalePacket?: (rawLine: string) => void;
    };
    bridgeWindow.__balesyncNativeScalePacket = (rawLine: string) => {
      if (!rawLine || !rawLine.trim()) return;
      void fetch('/api/scale/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawLine }),
      }).catch(() => {});
    };
    return () => {
      delete bridgeWindow.__balesyncNativeScalePacket;
    };
  }, []);

  useEffect(() => {
    setStoredToken(readStoredDeviceToken());
    setTokenLoaded(true);
  }, []);

  const activeDevice = useMemo(() => {
    if (!isHydrated || !storedToken) return null;
    return getDeviceByToken(storedToken);
  }, [getDeviceByToken, isHydrated, storedToken]);

  useEffect(() => {
    if (!isHydrated || !tokenLoaded) return;
    if (!storedToken) {
      router.replace('/field/pair');
      return;
    }
    if (!activeDevice) {
      const wasRevoked = state.devices.some(
        (d) => d.device_token === storedToken && (!d.is_active || !d.is_paired)
      );
      clearStoredDeviceToken();
      router.replace(wasRevoked ? '/field/pair?revoked=1' : '/field/pair');
    }
  }, [activeDevice, isHydrated, router, state.devices, storedToken, tokenLoaded]);

  useEffect(() => {
    if (!activeDevice || initDeviceIdRef.current === activeDevice.id) return;
    initDeviceIdRef.current = activeDevice.id;
    setSearchAllCategories(activeDevice.assigned_category === 'ALL');
    if (activeDevice.assigned_category !== 'ALL') {
      setTrashCategory(activeDevice.assigned_category);
    }
  }, [activeDevice]);

  useEffect(() => {
    if (!activeDevice) return;
    heartbeatDevice(activeDevice.device_token);
    const id = window.setInterval(
      () => heartbeatDevice(activeDevice.device_token),
      20_000
    );
    return () => window.clearInterval(id);
  }, [activeDevice, heartbeatDevice]);

  const closing = useMemo(
    () => getDailyClosing(selectedDate),
    [getDailyClosing, selectedDate]
  );
  const categoryMetrics = useMemo(
    () => getCategoryMetrics(selectedDate),
    [getCategoryMetrics, selectedDate]
  );

  const isConfirmed = closing.status === 'CONFIRMED';

  const totalTodayBales = useMemo(
    () => selectedComputedStocks.reduce((s, r) => s + r.todayProdQty, 0),
    [selectedComputedStocks]
  );

  const totalTrashKg = useMemo(
    () =>
      Number(categoryMetrics.reduce((s, m) => s + m.trash_total_kg, 0).toFixed(1)),
    [categoryMetrics]
  );

  const bottomTabs = useMemo<LucianBottomTabItem[]>(
    () => [
      {
        id: 'counter',
        label: isEn ? 'Bale Counter' : '베일 카운터 (Counter)',
        badge: totalTodayBales,
        icon: <PackagePlus className="w-5 h-5" />,
      },
      {
        id: 'trash',
        label: isEn ? 'Trash Weight (kg)' : '쓰레기 계근 (Trash kg)',
        badge: `${totalTrashKg}kg`,
        icon: <Scale className="w-5 h-5" />,
      },
    ],
    [isEn, totalTodayBales, totalTrashKg]
  );

  const hasSearchQuery = searchQuery.trim().length > 0;
  const trimmedDeferredQuery = deferredQuery.trim();
  const isPartRestrictedDevice =
    Boolean(activeDevice) && activeDevice?.assigned_category !== 'ALL';

  const filteredStocks = useMemo(() => {
    if (!trimmedDeferredQuery) return [];
    const limitCategory =
      !searchAllCategories &&
      activeDevice &&
      activeDevice.assigned_category !== 'ALL'
        ? activeDevice.assigned_category
        : null;

    const matched = selectedComputedStocks.filter((row) => {
      if (limitCategory && row.item.category_ko !== limitCategory) {
        return false;
      }
      return matchesItemQuery(row.item, trimmedDeferredQuery);
    });

    matched.sort((a, b) => {
      const ra = rankStockMatch(a, trimmedDeferredQuery);
      const rb = rankStockMatch(b, trimmedDeferredQuery);
      if (ra !== rb) return ra - rb;
      return a.item.code.localeCompare(b.item.code);
    });
    return matched;
  }, [activeDevice, searchAllCategories, selectedComputedStocks, trimmedDeferredQuery]);

  const handleClearForNextSearch = useCallback(() => {
    setSearchQuery('');
    searchInputRef.current?.focus();
  }, []);

  const handleCloseSearchToLog = useCallback(() => {
    setSearchQuery('');
    searchInputRef.current?.blur();
  }, []);

  const handleSelectCodeFromLog = useCallback((code: string) => {
    // 타 파트 코드를 내역에서 누른 경우에도 검색되도록 전체 허용
    setSearchAllCategories(true);
    setSearchQuery(code);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const performUndo = useCallback(
    (recordId?: string) => {
      const target = recordId
        ? undoStackRef.current.find((r) => r.id === recordId)
        : undoStackRef.current[0];
      if (!target) return;

      const res = recordProductionDelta({
        itemId: target.itemId,
        delta: -target.delta,
        workDate: target.workDate,
        deviceId: activeDevice?.id ?? null,
        isUndo: true,
      });

      if (res.ok) {
        const nextStack = undoStackRef.current.filter((r) => r.id !== target.id);
        undoStackRef.current = nextStack;
        setUndoStack(nextStack);
        setToasts((prev) => prev.filter((t) => t.id !== target.id));
      }
    },
    [activeDevice?.id, recordProductionDelta]
  );

  const handleStep = useCallback(
    (
      itemId: string,
      code: string,
      weightKg: number,
      delta: number,
      measuredWeightKg?: number
    ) => {
      if (isConfirmed) return;
      const res = recordProductionDelta({
        itemId,
        delta,
        workDate: selectedDate,
        deviceId: activeDevice?.id ?? null,
        measuredWeightKg,
      });
      if (!res.ok) return;

      const recId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const record: UndoRecord = {
        id: recId,
        itemId,
        code,
        weightKg,
        delta,
        workDate: selectedDate,
      };
      const nextStack = [record, ...undoStackRef.current].slice(0, 10);
      undoStackRef.current = nextStack;
      setUndoStack(nextStack);

      setToasts((prev) => [
        {
          id: recId,
          title: isEn
            ? `Mark on Bale: ${code} (${measuredWeightKg ? `${measuredWeightKg.toFixed(1)}kg` : `${weightKg}kg`}) → Today ${res.newTodayQty}`
            : `마대 표기: ${code} (${measuredWeightKg ? `실측 ${measuredWeightKg.toFixed(1)}kg` : `${weightKg}kg`}) → 금일 누적 ${res.newTodayQty}개`,
          subtitle:
            delta > 0
              ? `Write ${code} on bale · Today ${res.newTodayQty}`
              : isEn
                ? `Adjusted -1 · Today ${res.newTodayQty}`
                : `수량 -1 조정 · 금일 ${res.newTodayQty}개`,
          canUndo: true,
        },
        ...prev.slice(0, 2),
      ]);
    },
    [activeDevice?.id, isConfirmed, isEn, recordProductionDelta, selectedDate]
  );

  const ackScaleCycle = useCallback(async (cycleId: string | null) => {
    setHandledCycleId(cycleId);
    try {
      await fetch('/api/scale/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ack', cycleId }),
      });
    } catch {
      // 오프라인 무시
    }
  }, []);

  const handleScaleSelectItem = useCallback(
    (item: BaleItem) => {
      const measured = scaleTelemetry?.netWeightKg;
      const cycleId = scaleTelemetry?.weighCycleId ?? null;
      handleStep(item.id, item.code, item.weight_kg, 1, measured);
      void ackScaleCycle(cycleId);
    },
    [ackScaleCycle, handleStep, scaleTelemetry?.netWeightKg, scaleTelemetry?.weighCycleId]
  );

  const handleScaleSaveTrash = useCallback(
    (cat: CategoryKo, weightKg: number) => {
      const cycleId = scaleTelemetry?.weighCycleId ?? null;
      addTrashWeight(selectedDate, cat, weightKg, activeDevice?.id ?? null);
      setToasts((prev) => [
        {
          id: `trash-${Date.now()}`,
          title: `쓰레기 계근 저장: ${cat} +${weightKg.toFixed(1)}kg`,
          subtitle: 'Wi-Fi 저울 실측 자동 저장 완료',
          canUndo: false,
        },
        ...prev.slice(0, 2),
      ]);
      void ackScaleCycle(cycleId);
    },
    [ackScaleCycle, activeDevice?.id, addTrashWeight, scaleTelemetry?.weighCycleId, selectedDate]
  );

  const scaleEnabled = Boolean(scaleTelemetry?.config.enabled);
  const scalePopupOpen = Boolean(
    scaleEnabled &&
      scaleTelemetry?.config.autoPopup &&
      !isConfirmed &&
      scaleTelemetry?.phase === 'READY_TO_CLASSIFY' &&
      scaleTelemetry?.weighCycleId &&
      scaleTelemetry.weighCycleId !== handledCycleId
  );

  const lastUndo = undoStack[0] ?? null;

  if (!isHydrated || !tokenLoaded || !activeDevice) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center text-xs"
        style={{ background: 'var(--ux-page)', color: 'var(--ux-ink-3)' }}
      >
        {t('기기 세션 확인 중...', 'Checking device session...')}
      </div>
    );
  }

  return (
    <div
      className="min-h-dvh pb-36"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      <LucianUndoToast
        toasts={toasts}
        onUndo={(id) => performUndo(id)}
        onDismiss={dismissToast}
        className="!top-3 !bottom-auto"
      />

      {/* 슬림 고정 상단 바 */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md border-b"
        style={{ background: 'var(--ux-glass)', borderColor: 'var(--ux-line)' }}
      >
        <div className="h-12 px-3 max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <OnnuriBrandMark size="sm" />
            <span className="text-sm font-bold truncate">
              {activeDevice.worker_name?.trim()
                ? `${activeDevice.worker_name} · ${activeDevice.device_name}`
                : activeDevice.device_name}
            </span>
            <span
              className="text-[11px] font-mono shrink-0"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              {selectedDate.slice(5)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {scaleEnabled && scaleTelemetry && (
              <span
                className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums inline-flex items-center gap-1"
                style={{
                  background:
                    scaleTelemetry.phase === 'READY_TO_CLASSIFY'
                      ? 'var(--ux-accent-soft)'
                      : 'var(--ux-surface-2)',
                  color:
                    scaleTelemetry.phase === 'READY_TO_CLASSIFY'
                      ? 'var(--ux-accent)'
                      : 'var(--ux-ink-2)',
                }}
              >
                <Scale className="w-3 h-3" />
                <span>{scaleTelemetry.netWeightKg.toFixed(1)}kg</span>
              </span>
            )}
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums"
              style={{ background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }}
            >
              {totalTodayBales} Bales
            </span>
            <MobileLangSwitch lang={lang} onChange={setLang} />
            <button
              type="button"
              onClick={() => {
                clearStoredDeviceToken();
                router.replace('/field/pair');
              }}
              aria-label={t('기기 전환', 'Switch device')}
              title={t('기기 전환', 'Switch device')}
              className="p-2 rounded-lg cursor-pointer"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {mode === 'counter' && (
          <div className="px-3 pb-3 pt-1 max-w-4xl mx-auto space-y-2">
            {/* 초대형 고대비 코드/초성 검색창 (장갑·현장 시야 최적화) */}
            <div
              className="relative flex items-center rounded-2xl transition-all"
              style={{
                background: 'var(--ux-surface)',
                border: `2px solid ${
                  searchFocused || hasSearchQuery
                    ? 'var(--ux-accent)'
                    : 'var(--ux-line-2)'
                }`,
                boxShadow: searchFocused
                  ? '0 0 0 3px var(--ux-accent-soft)'
                  : '0 2px 10px -4px var(--ux-shadow-strong)',
              }}
            >
              <Search
                className="w-6 h-6 ml-3.5 shrink-0 pointer-events-none"
                style={{
                  color:
                    searchFocused || hasSearchQuery
                      ? 'var(--ux-accent)'
                      : 'var(--ux-ink-3)',
                }}
              />
              <input
                ref={searchInputRef}
                type="search"
                inputMode="search"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchQuery) {
                    handleCloseSearchToLog();
                  }
                }}
                placeholder={t(
                  '코드(LBJ, 03M) · 초성 검색',
                  'Type code (LBJ, 03M)...'
                )}
                aria-label={t('품목 코드 또는 초성 검색', 'Search item code or name')}
                className="w-full h-14 sm:h-16 px-3 bg-transparent text-xl sm:text-2xl font-black font-mono tracking-tight placeholder:font-sans placeholder:font-medium placeholder:text-base sm:placeholder:text-lg focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                style={{ color: 'var(--ux-ink)' }}
              />
              {hasSearchQuery && (
                <button
                  type="button"
                  onClick={handleClearForNextSearch}
                  aria-label={t('검색어 지우기', 'Clear search')}
                  title={t('검색어 지우기', 'Clear search')}
                  className="w-11 h-11 mr-1.5 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-opacity active:opacity-70"
                  style={{
                    background: 'var(--ux-surface-2)',
                    color: 'var(--ux-ink)',
                  }}
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* 특정 파트 전용 기기일 때만 범위 전환 보조 칩 노출 */}
            {isPartRestrictedDevice && activeDevice && (
              <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
                <span style={{ color: 'var(--ux-ink-3)' }}>
                  {t('검색 범위:', 'Scope:')}{' '}
                  <strong style={{ color: 'var(--ux-ink-2)' }}>
                    {searchAllCategories
                      ? t('전체 194종 (All)', 'All 194 items')
                      : getCategoryLabel(activeDevice.assigned_category, true)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSearchAllCategories((v) => !v)}
                  className="font-bold underline underline-offset-2 cursor-pointer"
                  style={{ color: 'var(--ux-accent)' }}
                >
                  {searchAllCategories
                    ? t('담당 파트만 검색', 'My section only')
                    : t('전체 품목 검색', 'Search all items')}
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="px-3 py-3 max-w-4xl mx-auto space-y-3">
        {isConfirmed && (
          <div
            className="px-3.5 py-2.5 rounded-xl flex items-center gap-2 text-xs font-bold"
            style={{
              background: 'var(--ux-warn-soft)',
              color: 'var(--ux-warn)',
              border: '1px solid color-mix(in srgb, var(--ux-warn) 35%, transparent)',
            }}
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {t(
                '오늘 생산이 마감 확정되어 수량 변경이 잠겨 있습니다.',
                'Today is closed & locked. Quantity changes are disabled.'
              )}
            </span>
          </div>
        )}

        {mode === 'trash' ? (
          <TrashScalePanel
            selectedCategory={trashCategory}
            onSelectCategory={setTrashCategory}
            metrics={categoryMetrics}
            disabled={isConfirmed}
            onAddWeight={(cat, kg) =>
              addTrashWeight(selectedDate, cat, kg, activeDevice.id)
            }
            onRemoveWeight={(cat, idx) =>
              removeTrashWeight(selectedDate, cat, idx)
            }
          />
        ) : !hasSearchQuery ? (
          <FieldTodayActivityList
            workDate={selectedDate}
            activeDeviceId={activeDevice.id}
            auditLogs={state.auditLogs ?? []}
            ledger={state.ledger}
            items={state.items}
            totalFactoryBales={totalTodayBales}
            totalFactoryTrashKg={totalTrashKg}
            isEn={isEn}
            onSelectItemCode={handleSelectCodeFromLog}
            onOpenTrashTab={() => startTransition(() => setMode('trash'))}
          />
        ) : (
          <div className="space-y-3">
            {/* 검색 결과 상태 바 + 완료(내역 복귀) 버튼 */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-xs font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                {isEn
                  ? `Matches: ${filteredStocks.length}`
                  : `검색 결과 ${filteredStocks.length}건`}
              </span>
              <button
                type="button"
                onClick={handleCloseSearchToLog}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  background: 'var(--ux-surface-2)',
                  color: 'var(--ux-ink)',
                  border: '1px solid var(--ux-line)',
                }}
              >
                <Check className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
                <span>{t('완료 · 내역 보기', 'Done · View Log')}</span>
              </button>
            </div>

            {filteredStocks.length === 0 && searchQuery.trim() === trimmedDeferredQuery ? (
              <div
                className="lx-card py-12 px-4 text-center space-y-3"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                <p className="text-sm font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  {isEn
                    ? `No items matched "${searchQuery.trim()}".`
                    : `"${searchQuery.trim()}" 일치하는 품목이 없습니다.`}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {isPartRestrictedDevice && !searchAllCategories && (
                    <button
                      type="button"
                      onClick={() => setSearchAllCategories(true)}
                      className="lx-btn-primary px-4 py-2.5 text-xs font-bold cursor-pointer"
                    >
                      {t('전체 194종에서 찾기', 'Search All 194 Items')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearForNextSearch}
                    className="lx-btn-ghost px-4 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    {t('검색어 지우기', 'Clear Search')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredStocks.map((stock) => (
                  <BaleCounterCard
                    key={stock.item.id}
                    stock={stock}
                    isHighlighted={Boolean(highlightedItemIds[stock.item.id])}
                    disabled={isConfirmed}
                    onIncrement={() =>
                      handleStep(stock.item.id, stock.item.code, stock.item.weight_kg, 1)
                    }
                    onDecrement={() =>
                      handleStep(stock.item.id, stock.item.code, stock.item.weight_kg, -1)
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 선택형 Wi-Fi 전자저울 자동 계근 강제 팝업 */}
      <ScaleWeighPopup
        open={scalePopupOpen}
        cycleId={scaleTelemetry?.weighCycleId ?? null}
        netWeightKg={scaleTelemetry?.netWeightKg ?? 0}
        defaultCategory={activeDevice.assigned_category}
        stocks={selectedComputedStocks}
        soundMuted={scaleSoundMuted}
        onToggleSound={() => setScaleSoundMuted((m) => !m)}
        onSelectItem={handleScaleSelectItem}
        onSaveTrash={handleScaleSaveTrash}
        onSkipRefill={() => void ackScaleCycle(scaleTelemetry?.weighCycleId ?? null)}
      />

      {/* 최근 입력 취소(Undo) 플로팅 바 + Lucian #041 홈 파인 하단 탭 바 */}
      <div className="fixed inset-x-0 bottom-0 z-30 pointer-events-none">
        <div className="max-w-4xl mx-auto px-3 pb-2 space-y-2 pointer-events-auto">
          {lastUndo && mode === 'counter' && (
            <button
              type="button"
              onClick={() => performUndo()}
              className="w-full h-10 rounded-xl flex items-center justify-center gap-2 text-xs font-bold cursor-pointer shadow-lg"
              style={{
                background: 'var(--ux-surface)',
                border: '1px solid var(--ux-warn)',
                color: 'var(--ux-warn)',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {isEn ? 'Undo last entry' : '최근 입력 취소 (Undo)'}: {lastUndo.code}{' '}
                {lastUndo.delta > 0 ? `+${lastUndo.delta}` : lastUndo.delta}
              </span>
            </button>
          )}

          <LucianBottomTabBar
            tabs={bottomTabs}
            activeId={mode}
            onChange={(id) => startTransition(() => setMode(id as FieldMode))}
          />
        </div>
      </div>
    </div>
  );
}
