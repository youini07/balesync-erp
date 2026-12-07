'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  LucianDownloadButton,
  LucianPillTabs,
  type LucianPillTabItem,
} from '@/components/lucian';
import { extractChoseong } from '@/lib/utils/choseong';
import type {
  PublicCatalogItem,
  PublicCategorySummary,
} from '@/lib/utils/public-catalog';
import { exportPublicCatalogExcel } from '@/lib/utils/public-catalog-export';
import type { CategoryKo } from '@/types/balesync';
import type { MobileLang } from '@/lib/utils/mobile-i18n';

export interface HomeProductCatalogProps {
  lang: MobileLang;
  items: PublicCatalogItem[];
  categories: PublicCategorySummary[];
  majorCount: number;
  selectedCodes: string[];
  onToggleCode: (code: string) => void;
  onJumpContact: () => void;
}

const DEFAULT_VISIBLE_LIMIT = 12;

/**
 * 온누리LD무역 7대 카테고리 · 194종 공개 수출 품목 카탈로그
 *
 * [보안 의도]
 * 서버 컴포넌트에서 unit_price(수출 단가)와 현재고 수량이 완전히 제거된
 * PublicCatalogItem[]만 전달받아 렌더링합니다.
 */
export function HomeProductCatalog({
  lang,
  items,
  categories,
  majorCount,
  selectedCodes,
  onToggleCode,
  onJumpContact,
}: HomeProductCatalogProps) {
  const isEn = lang === 'en';
  const [activeCat, setActiveCat] = useState<'ALL' | CategoryKo>('ALL');
  const [query, setQuery] = useState('');
  const [majorOnly, setMajorOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const tabItems = useMemo<LucianPillTabItem[]>(() => {
    const base: LucianPillTabItem = {
      id: 'ALL',
      label: isEn ? 'All Items' : '전체 (All)',
      count: items.length,
    };
    const catTabs: LucianPillTabItem[] = categories.map((c) => ({
      id: c.ko,
      label: isEn ? c.shortEn : `${c.ko} (${c.shortEn})`,
      count: c.count,
      accentColor: c.accentHex,
    }));
    return [base, ...catTabs];
  }, [categories, isEn, items.length]);

  const filtered = useMemo(() => {
    const q = query.replace(/\s+/g, '').toLowerCase();
    const list = items.filter((item) => {
      if (activeCat !== 'ALL' && item.categoryKo !== activeCat) return false;
      if (majorOnly && !item.isMajor) return false;
      if (!q) return true;
      const nameKo = item.nameKo.replace(/\s+/g, '').toLowerCase();
      const catKo = item.categoryKo.replace(/\s+/g, '').toLowerCase();
      return (
        item.code.replace(/\s+/g, '').toLowerCase().includes(q) ||
        nameKo.includes(q) ||
        item.nameEn.replace(/\s+/g, '').toLowerCase().includes(q) ||
        catKo.includes(q) ||
        item.categoryEn.replace(/\s+/g, '').toLowerCase().includes(q) ||
        extractChoseong(nameKo).includes(q) ||
        extractChoseong(catKo).includes(q) ||
        item.hsCode.includes(q)
      );
    });
    // 주력(Best Seller) 품목 우선 정렬
    return [...list].sort((a, b) => Number(b.isMajor) - Number(a.isMajor));
  }, [activeCat, items, majorOnly, query]);

  const isExpanded = showAll || query.trim().length > 0 || activeCat !== 'ALL';
  const visibleRows = isExpanded
    ? filtered
    : filtered.slice(0, DEFAULT_VISIBLE_LIMIT);
  const hiddenCount = Math.max(0, filtered.length - visibleRows.length);

  return (
    <section
      id="products"
      className="onnuri-anchor py-16 sm:py-24 border-t"
      style={{ borderColor: 'var(--ux-line)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        {/* 섹션 헤더 */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <span className="onnuri-section-eyebrow">
              {isEn ? 'EXPORT PRODUCT CATALOG' : 'PRODUCTS · 수출 품목 카탈로그'}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {isEn
                ? `7 Standard Categories · ${items.length} Export Bale Codes`
                : `7대 표준 카테고리 · ${items.length}종 정밀 선별 품목`}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              {isEn
                ? 'Browse our standardized factory bale codes (HS 6309.00 & 6310.90). Select items to attach directly to your container quote request. FOB/CIF prices are quoted privately upon inquiry.'
                : '실제 공장에서 압축·출고하는 표준 마대 표기 코드(HS 6309.00 · 6310.90) 전수 목록입니다. 희망 품목을 [견적 담기]하면 하단 문의 폼에 자동 첨부되며, 단가는 바이어별 컨테이너 구성에 맞춰 개별 견적드립니다.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <LucianDownloadButton
              label={
                isEn
                  ? 'Download Catalog (.xlsx)'
                  : '수출 품목표 다운로드 (.xlsx)'
              }
              doneLabel={isEn ? 'Downloaded' : '다운로드 완료'}
              onDownload={() => exportPublicCatalogExcel(items, lang)}
            />
          </div>
        </div>

        {/* 7대 카테고리 요약 카드 그리드 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {categories.map((cat) => {
            const isSelected = activeCat === cat.ko;
            return (
              <button
                key={cat.ko}
                type="button"
                onClick={() => {
                  setActiveCat(isSelected ? 'ALL' : cat.ko);
                  setShowAll(false);
                }}
                className="lx-card p-3.5 text-left transition-all cursor-pointer hover:-translate-y-0.5"
                style={{
                  borderColor: isSelected ? cat.accentHex : 'var(--ux-line)',
                  boxShadow: isSelected
                    ? `0 0 0 1px ${cat.accentHex}`
                    : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: cat.accentHex }}
                  />
                  <span
                    className="text-[10px] font-mono font-semibold"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    HS {cat.hsCode.slice(0, 4)}
                  </span>
                </div>
                <div className="mt-2.5 text-sm font-extrabold leading-tight truncate">
                  {isEn ? cat.shortEn : cat.ko}
                </div>
                <div
                  className="text-[11px] truncate mt-0.5"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  {isEn ? cat.ko : cat.shortEn}
                </div>
                <div
                  className="mt-2 text-xs font-mono font-bold"
                  style={{ color: isSelected ? cat.accentHex : 'var(--ux-ink-2)' }}
                >
                  {cat.count} {isEn ? 'codes' : '종'}
                </div>
              </button>
            );
          })}
        </div>

        {/* 검색 · 탭 · 주력 필터 툴바 */}
        <div className="lx-card p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ux-ink-3)' }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search by code (e.g. 005-ASP, denim, jacket, wiping rag)...'
                    : '품목 코드(005-ASP), 품목명(청바지·패딩·보루) 또는 초성(ㅊㅂㅈ) 검색...'
                }
                aria-label={isEn ? 'Search export items' : '수출 품목 검색'}
                className="lx-input w-full h-10 pl-9 pr-9 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded hover:opacity-75 cursor-pointer"
                  style={{ color: 'var(--ux-ink-3)' }}
                  aria-label="검색어 지우기"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMajorOnly((v) => !v)}
              aria-pressed={majorOnly}
              className="h-10 px-3.5 rounded-lg border inline-flex items-center justify-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer transition-colors"
              style={
                majorOnly
                  ? {
                      background: 'var(--gold-soft)',
                      borderColor: 'var(--gold)',
                      color: 'var(--gold)',
                    }
                  : {
                      background: 'var(--ux-surface-2)',
                      borderColor: 'var(--ux-line)',
                      color: 'var(--ux-ink-2)',
                    }
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? `Best Sellers Only (${majorCount})`
                  : `수출 주력 품목만 (${majorCount}종)`}
              </span>
            </button>
          </div>

          <LucianPillTabs
            tabs={tabItems}
            activeId={activeCat}
            onChange={(id) => {
              setActiveCat(id as 'ALL' | CategoryKo);
              setShowAll(false);
            }}
            size="sm"
            ariaLabel={isEn ? 'Product category filter' : '수출 품목 카테고리 필터'}
          />
        </div>

        {/* 품목 리스트 테이블 (데스크톱) / 카드 (모바일) */}
        <div className="lx-card overflow-hidden">
          <div
            className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            <span className="font-bold">
              {isEn
                ? `Showing ${visibleRows.length} of ${filtered.length} items`
                : `조회 결과 ${filtered.length}종 중 ${visibleRows.length}종 표시`}
            </span>
            <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              {isEn
                ? 'FOB / CIF pricing available upon inquiry'
                : '단가 · 재고 수량은 비공개 (견적 문의 시 안내)'}
            </span>
          </div>

          {visibleRows.length === 0 ? (
            <div
              className="py-14 px-4 text-center space-y-2"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              <p className="text-sm font-semibold">
                {isEn
                  ? 'No matching export items found.'
                  : '검색 조건에 일치하는 품목이 없습니다.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveCat('ALL');
                  setMajorOnly(false);
                }}
                className="lx-btn-ghost h-8 px-3 text-xs cursor-pointer"
              >
                {isEn ? 'Reset filters' : '필터 초기화'}
              </button>
            </div>
          ) : (
            <>
              {/* 데스크톱 테이블 */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="lx-table-head text-[11px]">
                      <th className="py-2.5 px-4 font-semibold">
                        {isEn ? 'Bale Code' : '마대 코드 (Code)'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        {isEn ? 'Category' : '카테고리 (Category)'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        {isEn ? 'Product Name (EN / KO)' : '품목명 (한글 / English)'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {isEn ? 'Std. Weight' : '베일 중량'}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-center">
                        HS Code
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-right">
                        {isEn ? 'Quote List' : '견적 담기'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-[13px] tabular-nums">
                    {visibleRows.map((item) => {
                      const inQuote = selectedSet.has(item.code);
                      return (
                        <tr key={item.code} className="lx-table-row">
                          <td className="py-2.5 px-4 font-mono font-bold whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <span>{item.code}</span>
                              {item.isMajor && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[9.5px] font-sans font-bold"
                                  style={{
                                    background: 'var(--gold-soft)',
                                    color: 'var(--gold)',
                                  }}
                                >
                                  BEST
                                </span>
                              )}
                            </span>
                          </td>
                          <td
                            className="py-2.5 px-3 text-xs whitespace-nowrap"
                            style={{ color: 'var(--ux-ink-2)' }}
                          >
                            {isEn
                              ? item.categoryEn
                              : `${item.categoryKo} (${item.categoryEn})`}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">
                              {isEn ? item.nameEn : item.nameKo}
                              <span
                                className="ml-1.5 text-xs font-normal"
                                style={{ color: 'var(--ux-ink-3)' }}
                              >
                                {isEn ? item.nameKo : `(${item.nameEn})`}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                            {item.weightKg} kg
                          </td>
                          <td
                            className="py-2.5 px-3 text-center font-mono text-xs whitespace-nowrap"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            {item.hsCode}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onToggleCode(item.code)}
                              className="h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              style={
                                inQuote
                                  ? {
                                      background: 'var(--ux-mint-soft)',
                                      color: 'var(--ux-mint)',
                                      border:
                                        '1px solid color-mix(in srgb, var(--ux-mint) 35%, transparent)',
                                    }
                                  : {
                                      background: 'var(--ux-surface-2)',
                                      color: 'var(--ux-ink)',
                                      border: '1px solid var(--ux-line-2)',
                                    }
                              }
                            >
                              {inQuote ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>{isEn ? 'Added' : '담김'}</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  <span>{isEn ? 'Quote' : '견적 담기'}</span>
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 모바일 카드 리스트 (375px 최적화, 가로 스크롤 없음) */}
              <div
                className="md:hidden divide-y"
                style={{ borderColor: 'var(--ux-line)' }}
              >
                {visibleRows.map((item) => {
                  const inQuote = selectedSet.has(item.code);
                  return (
                    <div
                      key={item.code}
                      className="p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-sm font-extrabold">
                            {item.code}
                          </span>
                          <span
                            className="text-[10.5px] font-mono px-1.5 py-0.5 rounded"
                            style={{
                              background: 'var(--ux-surface-2)',
                              color: 'var(--ux-ink-2)',
                            }}
                          >
                            {item.weightKg}kg
                          </span>
                          {item.isMajor && (
                            <span
                              className="text-[9.5px] font-bold px-1.5 py-0.5 rounded"
                              style={{
                                background: 'var(--gold-soft)',
                                color: 'var(--gold)',
                              }}
                            >
                              BEST
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold truncate">
                          {isEn ? item.nameEn : item.nameKo}
                        </div>
                        <div
                          className="text-[11px] truncate"
                          style={{ color: 'var(--ux-ink-3)' }}
                        >
                          {isEn ? item.nameKo : item.nameEn} · HS {item.hsCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleCode(item.code)}
                        className="h-8 px-3 rounded-full text-[11px] font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer"
                        style={
                          inQuote
                            ? {
                                background: 'var(--ux-mint-soft)',
                                color: 'var(--ux-mint)',
                              }
                            : {
                                background: 'var(--ux-surface-2)',
                                color: 'var(--ux-ink)',
                                border: '1px solid var(--ux-line-2)',
                              }
                        }
                      >
                        {inQuote ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {inQuote
                            ? isEn
                              ? 'Added'
                              : '담김'
                            : isEn
                              ? 'Add'
                              : '담기'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* 전체 펼치기 / 접기 */}
          {(hiddenCount > 0 || (showAll && activeCat === 'ALL' && !query.trim())) && (
            <div
              className="p-3 border-t flex flex-wrap items-center justify-center gap-3"
              style={{
                borderColor: 'var(--ux-line)',
                background: 'var(--ux-surface-2)',
              }}
            >
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="lx-btn-ghost h-9 px-4 inline-flex items-center gap-1.5 text-xs cursor-pointer"
              >
                {showAll ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    <span>{isEn ? 'Show fewer items' : '목록 접기'}</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    <span>
                      {isEn
                        ? `Show all ${filtered.length} items (+${hiddenCount} more)`
                        : `전체 ${filtered.length}종 모두 보기 (+${hiddenCount}종)`}
                    </span>
                  </>
                )}
              </button>
              {selectedCodes.length > 0 && (
                <button
                  type="button"
                  onClick={onJumpContact}
                  className="lx-btn-primary h-9 px-4 text-xs cursor-pointer"
                >
                  {isEn
                    ? `Request quote for ${selectedCodes.length} selected →`
                    : `선택한 ${selectedCodes.length}종 견적 문의하기 →`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
