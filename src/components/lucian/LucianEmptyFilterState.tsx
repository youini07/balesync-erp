// Lucian UX/UI Prompt #092 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#092
'use client';

import React, { useMemo } from 'react';
import './LucianEmptyFilterState.css';

export interface LucianFilterRelaxOption {
  id: string;
  /** 현재 활성화된 필터명 (예: '금일 생산만 (Today Only)', '파트: 바지 (Pants)') */
  label: string;
  /** 이 필터 하나만 해제했을 때 즉시 나타나는 품목 수 */
  resultingCount: number;
  /** 클릭 시 해당 필터만 해제하는 핸들러 */
  onRelax: () => void;
}

export interface LucianQuickQuerySuggestion {
  label: string;
  query: string;
}

export interface LucianEmptyFilterStateProps {
  /** 현재 입력된 검색어 */
  searchQuery?: string;
  /** 활성 필터 목록과 개별 해제 시 복원되는 결과 개수 */
  relaxOptions: LucianFilterRelaxOption[];
  /** 모든 필터·검색어를 한 번에 초기화하는 콜백 */
  onResetAll?: () => void;
  /** 추천 검색어 클릭 시 검색어를 채워 주는 콜백 */
  onApplySuggestedQuery?: (query: string) => void;
  /** 추천 검색어 목록 */
  suggestedQueries?: readonly LucianQuickQuerySuggestion[];
  /** md: PC 관리자 테이블용, lg: 현장 키오스크 48px+ 장갑 터치용 */
  size?: 'md' | 'lg';
  /** 추가 클래스 */
  className?: string;
}

const DEFAULT_SUGGESTIONS: readonly LucianQuickQuerySuggestion[] = [
  { label: 'LBJ-0 · 여자청바지 (Ladies Jeans)', query: 'LBJ-0' },
  { label: '104B · 반팔티 (Short Sleeve T)', query: '104B' },
  { label: '보루 · 면보루 (Cotton Wipers)', query: '보루' },
];

/**
 * 마지막 글자 받침 여부에 따라 한국어 조사(이/가, 과/와)를 자연스럽게 선택합니다 (#092 원본 로직 계승)
 */
function pickJosa(word: string, withBatchim: string, withoutBatchim: string): string {
  const trimmed = word.trim();
  if (!trimmed) return withBatchim;
  const code = trimmed.charCodeAt(trimmed.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${withBatchim}(${withoutBatchim})`;
  return code % 28 === 0 ? withoutBatchim : withBatchim;
}

/**
 * 필터를 풀어 주는 빈 검색 결과 (#092 포팅)
 * - 검색 결과가 0건일 때 빈 선반을 훑는 돋보기 일러스트와 함께,
 *   현재 켜져 있는 필터 중 어떤 것을 해제하면 몇 개의 품목이 다시 나타나는지 미리 계산해 원클릭 버튼으로 제안합니다.
 */
export function LucianEmptyFilterState({
  searchQuery = '',
  relaxOptions,
  onResetAll,
  onApplySuggestedQuery,
  suggestedQueries = DEFAULT_SUGGESTIONS,
  size = 'md',
  className = '',
}: LucianEmptyFilterStateProps) {
  const trimmedQuery = searchQuery.trim();

  // 해제했을 때 결과가 1개 이상 나오는 필터를 결과 수가 많은 순으로 정렬 (최대 3개 노출)
  const effectiveRelaxSuggestions = useMemo(() => {
    return [...relaxOptions]
      .filter((opt) => opt.resultingCount > 0)
      .sort((a, b) => b.resultingCount - a.resultingCount)
      .slice(0, 3);
  }, [relaxOptions]);

  const hasRelaxableWithResults = effectiveRelaxSuggestions.length > 0;

  const headline = trimmedQuery
    ? `‘${trimmedQuery}’${pickJosa(trimmedQuery, '과', '와')} 일치하는 품목이 없습니다 (No Matching SKUs)`
    : '현재 필터 조합에 해당하는 품목이 없습니다 (No Matching Items)';

  const subline = hasRelaxableWithResults
    ? '아래 필터 중 하나만 해제해도 조건에 맞는 품목이 즉시 표시됩니다 (Drop one filter below to reveal items)'
    : '마대 표기 약호(예: LBJ-0, 104B)나 초성(예: ㅇㅈㅊㅂㅈ)을 다시 확인하거나 추천 검색어를 눌러 보세요';

  return (
    <div
      className={`ux u092 empty ${size === 'lg' ? 'is-lg' : ''} ${className}`.trim()}
      role="region"
      aria-label="빈 검색 결과 및 필터 해제 제안 (Empty Search Results & Filter Suggestions)"
    >
      {/* 현재 적용된 필터 칩 스트립 */}
      {relaxOptions.length > 0 && (
        <div className="u092-fs" role="group" aria-label="적용된 필터 (Active Filters)">
          {relaxOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="u092-ch"
              onClick={opt.onRelax}
              aria-label={`${opt.label} 필터 해제 (Remove Filter)`}
            >
              <span>{opt.label}</span>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 5l6 6M11 5l-6 6" />
              </svg>
            </button>
          ))}

          {onResetAll && relaxOptions.length > 1 && (
            <button type="button" className="u092-rs" onClick={onResetAll}>
              <svg viewBox="0 0 13 13" aria-hidden="true">
                <path d="M2.5 6.5a4 4 0 1 0 1.2-2.9M2.5 1.8v2.4h2.4" />
              </svg>
              <span>전체 초기화 (Reset All)</span>
            </button>
          )}
        </div>
      )}

      <div className="u092-none">
        {/* 빈 창고 선반 스캔 돋보기 일러스트 */}
        <div className="u092-art" aria-hidden="true">
          <svg viewBox="0 0 150 92">
            <path className="u092-shelf" d="M8 30h134M8 56h134M8 82h134" />
            <g className="u092-lens">
              <circle cx="34" cy="38" r="20" />
              <path className="gl" d="M24 30a12 12 0 0 1 8-5" />
              <path d="M48 52l14 14" />
            </g>
          </svg>
        </div>

        <p className="u092-nt">{headline}</p>
        <p className="u092-ns">{subline}</p>

        {hasRelaxableWithResults ? (
          <div className="u092-sgs">
            {effectiveRelaxSuggestions.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                className="u092-sg"
                style={{ '--i': idx } as React.CSSProperties}
                onClick={opt.onRelax}
                aria-label={`${opt.label} 해제 시 ${opt.resultingCount}개 품목 표시`}
              >
                <s>{opt.label}</s>
                <span className="u092-sg-txt">
                  해제 시 <b>{opt.resultingCount.toLocaleString('en-US')}개 품목</b> 표시 (Unlocks{' '}
                  {opt.resultingCount})
                </span>
                <svg viewBox="0 0 15 15" aria-hidden="true">
                  <path d="M3 7.5h9M8.5 4l3.5 3.5L8.5 11" />
                </svg>
              </button>
            ))}
          </div>
        ) : (
          <div className="u092-sgs pop">
            {onApplySuggestedQuery &&
              suggestedQueries.map((sq, idx) => (
                <button
                  key={sq.query}
                  type="button"
                  className="u092-sg"
                  style={{ '--i': idx } as React.CSSProperties}
                  onClick={() => onApplySuggestedQuery(sq.query)}
                >
                  <span>{sq.label}</span>
                </button>
              ))}

            {onResetAll && relaxOptions.length > 0 && (
              <button
                type="button"
                className="u092-sg"
                style={{ '--i': suggestedQueries.length } as React.CSSProperties}
                onClick={onResetAll}
              >
                <span>모든 필터 초기화 (Clear All Filters)</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
