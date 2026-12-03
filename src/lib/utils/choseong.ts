import type { BaleItem } from '@/types/balesync';

/**
 * BaleSync ERP — 한글 초성 추출 및 현장 품목 통합 검색 유틸리티
 *
 * [설계 의도]
 * - 장갑을 끼고 작업하는 현장 작업자나 빠른 코드 조회가 필요한 사무실 관리자가
 *   마대 약호('LBJ'), 영문명('Jeans'), 한글 품목명('여자청바지'), 또는 한글 초성('ㅇㅈㅊㅂㅈ')
 *   어느 방식으로 입력하더라도 띄어쓰기/대소문자에 구애받지 않고 즉시 품목을 찾을 수 있게 합니다.
 */

const CHOSEONG_LIST = [
  'ㄱ',
  'ㄲ',
  'ㄴ',
  'ㄷ',
  'ㄸ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅃ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅉ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
] as const;

const HANGUL_SYLLABLE_START = 0xac00; // '가'
const HANGUL_SYLLABLE_END = 0xd7a3; // '힣'
const HANGUL_CHOSEONG_UNIT = 588; // 중성(21) * 종성(28)

/**
 * 문자열 내 완성형 한글 음절(가~힣)을 초성 자모로 변환합니다.
 * 예: '여자청바지' -> 'ㅇㅈㅊㅂㅈ', '면보루(백)' -> 'ㅁㅂㄹ(ㅂ)'
 */
export function extractChoseong(str: string): string {
  if (!str) return '';

  let result = '';
  for (let i = 0; i < str.length; i += 1) {
    const charCode = str.charCodeAt(i);
    if (charCode >= HANGUL_SYLLABLE_START && charCode <= HANGUL_SYLLABLE_END) {
      const choseongIndex = Math.floor(
        (charCode - HANGUL_SYLLABLE_START) / HANGUL_CHOSEONG_UNIT
      );
      result += CHOSEONG_LIST[choseongIndex] ?? str[i];
    } else {
      result += str[i];
    }
  }

  return result;
}

/**
 * 검색 비교 시 공백과 대소문자 차이로 인해 매칭이 누락되지 않도록 정규화합니다.
 */
function normalizeQueryToken(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase();
}

/**
 * 검색어가 품목의 약호(code), 한글/영문 품목명, 한글/영문 카테고리명,
 * 혹은 한글 품목명/카테고리명의 초성 문자열에 부분 일치하는지 판별합니다.
 */
export function matchesItemQuery(item: BaleItem, query: string): boolean {
  const normalizedQuery = normalizeQueryToken(query);
  if (!normalizedQuery) {
    return true;
  }

  const normalizedNameKo = normalizeQueryToken(item.name_ko);
  const normalizedCategoryKo = normalizeQueryToken(item.category_ko);

  const searchableTargets = [
    normalizeQueryToken(item.code),
    normalizedNameKo,
    normalizeQueryToken(item.name_en),
    normalizedCategoryKo,
    normalizeQueryToken(item.category_en),
    // 공백을 먼저 제거한 뒤 초성을 추출하여 '여자 청바지'를 'ㅇㅈㅊㅂㅈ'로 검색해도 일치되도록 보장
    extractChoseong(normalizedNameKo),
    extractChoseong(normalizedCategoryKo),
  ];

  return searchableTargets.some((target) => target.includes(normalizedQuery));
}
