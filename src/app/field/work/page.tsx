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
  LogOut,
  PackagePlus,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { BaleCounterCard } from '@/components/field/BaleCounterCard';
import {
  clearStoredDeviceToken,
  readStoredDeviceToken,
} from '@/components/field/field-auth';
import { TrashScalePanel } from '@/components/field/TrashScalePanel';
import { ScaleWeighPopup } from '@/components/field/ScaleWeighPopup';
import {
  LucianBottomTabBar,
  LucianPillTabs,
  LucianUndoToast,
  type LucianBottomTabItem,
  type LucianPillTabItem,
  type LucianToastItem,
} from '@/components/lucian';
import { CATEGORIES } from '@/constants/categories';
import { useBaleSync, useHighlightedItemIds } from '@/lib/store/balesync-store';
import { matchesItemQuery } from '@/lib/utils/choseong';
import { MobileLangSwitch, useMobileLang } from '@/lib/utils/mobile-i18n';
import type {
  AssignedCategory,
  BaleItem,
  CategoryKo,
  WifiScaleTelemetry,
} from '@/types/balesync';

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
 * - 슬림 상단 헤더 + Lucian #039 슬라이딩 카테고리 탭 + #018 롤링 마대 카드 +
 *   #435 Undo 토스트 + #041 홈 파인 하단 탭 바 + useDeferredValue/React.memo 최적화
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
  const [activeCategory, setActiveCategory] = useState<AssignedCategory>('ALL');
  const [trashCategory, setTrashCategory] = useState<CategoryKo>('바지');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [todayOnly, setTodayOnly] = useState(false);

  const [toasts, setToasts] = useState<LucianToastItem[]>([]);
  const [undoStack, setUndoStack] = useState<UndoRecord[]>([]);
  const undoStackRef = useRef<UndoRecord[]>([]);
  const initDeviceIdRef = useRef<string | null>(null);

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
    setActiveCategory(activeDevice.assigned_category);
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

  const categoryTabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'ALL', label: isEn ? 'All' : '전체 (All)' },
      ...CATEGORIES.map((cat) => ({
        id: cat.ko,
        label: isEn ? cat.en.split('&')[0].trim() : cat.compactLabel,
        accentColor: cat.accentHex,
      })),
    ],
    [isEn]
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

  const filteredStocks = useMemo(() => {
    return selectedComputedStocks.filter((row) => {
      if (activeCategory !== 'ALL' && row.item.category_ko !== activeCategory) {
        return false;
      }
      if (todayOnly && row.todayProdQty <= 0) return false;
      if (deferredQuery.trim() && !matchesItemQuery(row.item, deferredQuery)) {
        return false;
      }
      return true;
    });
  }, [activeCategory, deferredQuery, selectedComputedStocks, todayOnly]);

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
          <div className="px-3 pb-2.5 max-w-4xl mx-auto space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ux-ink-3)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(
                    '코드(LBJ) 또는 초성(ㅇㅈㅊㅂㅈ)...',
                    'Search code (LBJ) or item name...'
                  )}
                  className="lx-input w-full h-10 pl-9 pr-8 text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => startTransition(() => setTodayOnly((v) => !v))}
                className="h-10 px-3 rounded-[10px] text-xs font-bold shrink-0 cursor-pointer transition-colors"
                style={{
                  background: todayOnly ? 'var(--ux-mint-soft)' : 'var(--ux-surface-2)',
                  color: todayOnly ? 'var(--ux-mint)' : 'var(--ux-ink-2)',
                  border: `1px solid ${todayOnly ? 'var(--ux-mint)' : 'var(--ux-line)'}`,
                }}
              >
                {t('오늘만', 'Today')}
              </button>
            </div>

            <LucianPillTabs
              tabs={categoryTabs}
              activeId={activeCategory}
              onChange={(id) =>
                startTransition(() => setActiveCategory(id as AssignedCategory))
              }
              size="md"
            />
          </div>
        )}
      </header>

      <main className="px-3 py-3 max-w-4xl mx-auto">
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
        ) : filteredStocks.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-xs" style={{ color: 'var(--ux-ink-3)' }}>
            <p>{t('조건에 맞는 품목이 없습니다.', 'No matching items found.')}</p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('ALL');
                setSearchQuery('');
                setTodayOnly(false);
              }}
              className="lx-btn-ghost px-3 py-1.5 text-xs cursor-pointer"
            >
              {t('필터 초기화', 'Reset Filters')}
            </button>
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
