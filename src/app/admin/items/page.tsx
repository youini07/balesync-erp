'use client';

import React, {
  startTransition,
  useDeferredValue,
  useMemo,
  useState,
} from 'react';
import { Check, Lock, Plus, Search, Star, X } from 'lucide-react';
import { LucianPillTabs, type LucianPillTabItem } from '@/components/lucian';
import { CATEGORIES, CATEGORY_MAP } from '@/constants/categories';
import { useBaleSync } from '@/lib/store/balesync-store';
import { matchesItemQuery } from '@/lib/utils/choseong';
import { fromDisplayPriceToUsd, toDisplayPrice } from '@/lib/utils/format';
import type { AssignedCategory, BaleItem, CategoryKo } from '@/types/balesync';

const InlineMasterRow = React.memo(function InlineMasterRow({
  item,
  currency,
  exchangeRateKrw,
  canEdit,
  onSave,
}: {
  item: BaleItem;
  currency: 'USD' | 'KRW';
  exchangeRateKrw: number;
  canEdit: boolean;
  onSave: (id: string, patch: Partial<BaleItem>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const [code, setCode] = useState(item.code);
  const [nameKo, setNameKo] = useState(item.name_ko);
  const [nameEn, setNameEn] = useState(item.name_en);
  const [weightKg, setWeightKg] = useState(String(item.weight_kg));
  const [priceDraft, setPriceDraft] = useState(
    String(toDisplayPrice(item.unit_price, currency, exchangeRateKrw))
  );
  const [note, setNote] = useState(item.note);

  const startEdit = () => {
    setCode(item.code);
    setNameKo(item.name_ko);
    setNameEn(item.name_en);
    setWeightKg(String(item.weight_kg));
    setPriceDraft(
      String(toDisplayPrice(item.unit_price, currency, exchangeRateKrw))
    );
    setNote(item.note);
    setEditing(true);
  };

  const commit = () => {
    const cleanCode = code.trim() || item.code;
    const cleanWeight = Math.max(1, Math.floor(Number(weightKg) || item.weight_kg));
    const displayNum = Math.max(0, Number(priceDraft) || 0);
    const usdPrice = fromDisplayPriceToUsd(displayNum, currency, exchangeRateKrw);

    onSave(item.id, {
      code: cleanCode,
      name_ko: nameKo.trim() || item.name_ko,
      name_en: nameEn.trim() || item.name_en,
      weight_kg: cleanWeight,
      unit_price: usdPrice,
      note: note.trim(),
    });
    setEditing(false);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1500);
  };

  const displayPrice = toDisplayPrice(item.unit_price, currency, exchangeRateKrw);

  if (editing) {
    return (
      <tr className="lx-table-row" style={{ background: 'var(--ux-accent-soft)' }}>
        <td className="py-1.5 px-3">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="lx-input w-24 h-7 px-2 font-mono text-xs"
          />
        </td>
        <td className="py-1.5 px-3 text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
          {item.category_ko}
        </td>
        <td className="py-1.5 px-3">
          <input
            value={nameKo}
            onChange={(e) => setNameKo(e.target.value)}
            className="lx-input w-full min-w-[120px] h-7 px-2 text-xs"
          />
        </td>
        <td className="py-1.5 px-3">
          <input
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            className="lx-input w-full min-w-[140px] h-7 px-2 text-xs"
          />
        </td>
        <td className="py-1.5 px-3 text-right">
          <input
            type="number"
            min={1}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            className="lx-input w-16 h-7 px-2 text-right font-mono text-xs"
          />
        </td>
        <td className="py-1.5 px-3 text-right">
          <input
            type="number"
            min={0}
            step={currency === 'USD' ? '0.5' : '1000'}
            value={priceDraft}
            onChange={(e) => setPriceDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="lx-input w-24 h-7 px-2 text-right font-mono text-xs"
          />
        </td>
        <td className="py-1.5 px-3">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditing(false);
            }}
            placeholder="비고"
            className="lx-input w-full min-w-[100px] h-7 px-2 text-xs"
          />
        </td>
        <td className="py-1.5 px-3 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={commit}
              className="lx-btn-primary h-7 px-2.5 text-[11px] cursor-pointer"
            >
              저장
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="lx-btn-ghost h-7 px-2 text-[11px] cursor-pointer"
            >
              취소
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr
      className="lx-table-row"
      style={savedFlash ? { background: 'var(--ux-mint-soft)' } : undefined}
    >
      <td className="py-2.5 px-3.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => canEdit && onSave(item.id, { is_major: !item.is_major })}
            title={canEdit ? '주요 품목 지정 (Toggle Major)' : '사장님 권한 전용'}
            className={canEdit ? 'cursor-pointer' : 'cursor-default'}
          >
            <Star
              className="w-3.5 h-3.5"
              style={{
                color: item.is_major ? 'var(--ux-warn)' : 'var(--ux-ink-3)',
                fill: item.is_major ? 'var(--ux-warn)' : 'none',
                opacity: item.is_major ? 1 : 0.45,
              }}
            />
          </button>
          <span className="font-mono font-bold">{item.code}</span>
        </div>
      </td>
      <td className="py-2.5 px-3" style={{ color: 'var(--ux-ink-3)' }}>
        {CATEGORY_MAP[item.category_ko]?.ko ?? item.category_ko}
      </td>
      <td className="py-2.5 px-3 font-medium">{item.name_ko}</td>
      <td className="py-2.5 px-3" style={{ color: 'var(--ux-ink-2)' }}>
        {item.name_en}
      </td>
      <td
        className="py-2.5 px-3 text-right font-mono tabular-nums"
        style={{ color: 'var(--ux-ink-2)' }}
      >
        {item.weight_kg} kg
      </td>
      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
        {currency === 'USD'
          ? `$${displayPrice.toLocaleString('en-US')}`
          : `₩${Math.round(displayPrice).toLocaleString('en-US')}`}
      </td>
      <td
        className="py-2.5 px-3 max-w-[160px] truncate"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        {item.note || '—'}
      </td>
      <td className="py-2.5 px-3.5 text-right">
        {!canEdit ? (
          <span
            className="inline-flex items-center gap-1 text-[11px]"
            style={{ color: 'var(--ux-ink-3)' }}
            title="품목 및 단가 수정은 사장님(Owner) 권한 전용입니다"
          >
            <Lock className="w-3 h-3" />
            읽기전용
          </span>
        ) : savedFlash ? (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold"
            style={{ color: 'var(--ux-mint)' }}
          >
            <Check className="w-3.5 h-3.5" />
            저장됨
          </span>
        ) : (
          <button
            type="button"
            onClick={startEdit}
            className="lx-btn-ghost h-7 px-2.5 text-[11px] cursor-pointer"
          >
            수정
          </button>
        )}
      </td>
    </tr>
  );
});

/**
 * 4. 품목 및 단가표 설정 (/admin/items)
 */
export default function AdminItemsPage() {
  const {
    state,
    adminRole,
    currency,
    exchangeRateKrw,
    setExchangeRateKrw,
    updateItem,
    addItem,
  } = useBaleSync();
  const isOwner = adminRole === 'OWNER';

  const [activeCategory, setActiveCategory] = useState<AssignedCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newCat, setNewCat] = useState<CategoryKo>('바지');
  const [newCode, setNewCode] = useState('');
  const [newNameKo, setNewNameKo] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newWeight, setNewWeight] = useState('100');
  const [newPrice, setNewPrice] = useState('120');
  const [newNote, setNewNote] = useState('');
  const [addError, setAddError] = useState('');

  const categoryTabs = useMemo<LucianPillTabItem[]>(() => {
    const counts: Record<string, number> = {};
    state.items.forEach((it) => {
      counts[it.category_ko] = (counts[it.category_ko] ?? 0) + 1;
    });
    return [
      { id: 'ALL', label: '전체 (All)', count: state.items.length },
      ...CATEGORIES.map((cat) => ({
        id: cat.ko,
        label: cat.compactLabel,
        count: counts[cat.ko] ?? 0,
        accentColor: cat.accentHex,
      })),
    ];
  }, [state.items]);

  const filteredItems = useMemo(() => {
    return state.items.filter((item) => {
      if (activeCategory !== 'ALL' && item.category_ko !== activeCategory) {
        return false;
      }
      if (deferredQuery.trim() && !matchesItemQuery(item, deferredQuery)) {
        return false;
      }
      return true;
    });
  }, [activeCategory, deferredQuery, state.items]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const catMeta = CATEGORY_MAP[newCat];
    const usdPrice = fromDisplayPriceToUsd(
      Math.max(0, Number(newPrice) || 0),
      currency,
      exchangeRateKrw
    );
    const res = addItem({
      category_ko: newCat,
      category_en: catMeta.en,
      code: newCode.trim().toUpperCase(),
      name_ko: newNameKo.trim(),
      name_en: newNameEn.trim(),
      weight_kg: Math.max(1, Math.floor(Number(newWeight) || 80)),
      unit_price: usdPrice,
      is_major: false,
      note: newNote.trim(),
      is_active: true,
    });
    if (!res.ok) {
      setAddError(res.error ?? '품목 추가에 실패했습니다.');
      return;
    }
    setAddModalOpen(false);
    setNewCode('');
    setNewNameKo('');
    setNewNameEn('');
    setNewNote('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LucianPillTabs
          tabs={categoryTabs}
          activeId={activeCategory}
          onChange={(id) =>
            startTransition(() => setActiveCategory(id as AssignedCategory))
          }
          size="md"
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ux-ink-3)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="코드·품목 검색..."
              className="lx-input h-9 w-48 pl-8 pr-7 text-xs"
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

          {isOwner ? (
            <>
              <label className="lx-input inline-flex items-center gap-1.5 h-9 px-2.5 text-[11px]">
                <span style={{ color: 'var(--ux-ink-3)' }}>$1 =</span>
                <input
                  type="number"
                  min={500}
                  step={10}
                  value={exchangeRateKrw}
                  onChange={(e) => setExchangeRateKrw(Number(e.target.value) || 1400)}
                  className="w-16 bg-transparent font-mono font-bold text-right focus:outline-none tabular-nums"
                />
                <span style={{ color: 'var(--ux-ink-3)' }}>₩</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setAddError('');
                  setAddModalOpen(true);
                }}
                className="lx-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>신규 코드 추가</span>
              </button>
            </>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold"
              style={{
                background: 'var(--ux-surface-2)',
                color: 'var(--ux-ink-3)',
                border: '1px solid var(--ux-line)',
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>단가·품목 수정은 사장님(Owner) 전용</span>
            </span>
          )}
        </div>
      </div>

      <div className="lx-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="lx-table-head text-[11px]">
                <th className="py-2.5 px-3.5 font-semibold">품목코드 (Code)</th>
                <th className="py-2.5 px-3 font-semibold">분류 (Category)</th>
                <th className="py-2.5 px-3 font-semibold">한글 품목명 (KO)</th>
                <th className="py-2.5 px-3 font-semibold">영문 품목명 (EN)</th>
                <th className="py-2.5 px-3 font-semibold text-right">기준중량 (Weight kg)</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  베일 단가 ({currency})
                </th>
                <th className="py-2.5 px-3 font-semibold">비고 (Note)</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">편집</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {filteredItems.map((item) => (
                <InlineMasterRow
                  key={`${item.id}-${currency}`}
                  item={item}
                  currency={currency}
                  exchangeRateKrw={exchangeRateKrw}
                  canEdit={isOwner}
                  onSave={updateItem}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="lx-card w-full max-w-md overflow-hidden"
          >
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--ux-line)' }}
            >
              <h2 className="text-sm font-bold">신규 품목 코드 추가 (Add New Item)</h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 cursor-pointer"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              {addError && (
                <div
                  className="p-2.5 rounded-lg font-medium"
                  style={{
                    background: 'var(--ux-danger-soft)',
                    color: 'var(--ux-danger)',
                  }}
                >
                  {addError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold">카테고리</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as CategoryKo)}
                    className="lx-input w-full h-9 px-2.5"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.ko} value={c.ko}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">품목코드 (Code)</label>
                  <input
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="예: LBJ-A"
                    className="lx-input w-full h-9 px-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold">한글 품목명</label>
                <input
                  required
                  value={newNameKo}
                  onChange={(e) => setNewNameKo(e.target.value)}
                  placeholder="예: 여자청바지 특A급"
                  className="lx-input w-full h-9 px-2.5"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold">영문 품목명</label>
                <input
                  required
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder="예: Ladies Blue Jeans Grade-A"
                  className="lx-input w-full h-9 px-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold">기준중량 (kg)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newWeight}
                    onChange={(e) => setNewWeight(e.target.value)}
                    className="lx-input w-full h-9 px-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">베일 단가 ({currency})</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="lx-input w-full h-9 px-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold">비고 (Note)</label>
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="예: 인도네시아 전용"
                  className="lx-input w-full h-9 px-2.5"
                />
              </div>
            </div>

            <div
              className="px-5 py-3 border-t flex justify-end gap-2"
              style={{ borderColor: 'var(--ux-line)' }}
            >
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="lx-btn-ghost h-8 px-3 text-xs cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                className="lx-btn-primary h-8 px-4 text-xs cursor-pointer"
              >
                품목 등록
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
