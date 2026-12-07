import { SEED_ITEMS } from '@/data/seed-items';
import { CATEGORY_MAP } from '@/constants/categories';
import { CATEGORY_I18N_ES_TH, ITEM_I18N_ES_TH } from '@/data/catalog-i18n-es-th';
import type { CategoryKo } from '@/types/balesync';

/**
 * 외부 공개 회사소개 홈페이지(/) 전용 품목 DTO (KO · EN · ES · TH 4개국어 지원)
 *
 * [보안 의도]
 * 내부 ERP 품목 마스터(SEED_ITEMS)에서 수출 기준단가(unit_price) 및 재고 수량을
 * 서버 컴포넌트 단계에서 원천 제외하여, 브라우저 번들/HTML로 민감 단가가 유출되지 않도록 합니다.
 */
export interface PublicCatalogItem {
  code: string;
  weightKg: number;
  categoryKo: CategoryKo;
  categoryEn: string;
  categoryEs: string;
  categoryTh: string;
  nameKo: string;
  nameEn: string;
  nameEs: string;
  nameTh: string;
  hsCode: '6309.00' | '6310.90';
  isMajor: boolean;
  isWiper: boolean;
  note?: string;
}

export interface PublicCategorySummary {
  ko: CategoryKo;
  en: string;
  shortEn: string;
  es: string;
  shortEs: string;
  th: string;
  shortTh: string;
  accentHex: string;
  count: number;
  hsCode: '6309.00' | '6310.90';
}

/**
 * 서버 컴포넌트(src/app/page.tsx)에서만 호출하여 단가가 제거된 194종 공개 목록을 반환합니다.
 */
export function getPublicCatalogData(): {
  items: PublicCatalogItem[];
  categories: PublicCategorySummary[];
  totalCount: number;
  majorCount: number;
} {
  const counts = new Map<CategoryKo, number>();

  const items: PublicCatalogItem[] = SEED_ITEMS.filter((it) => it.is_active).map((it) => {
    counts.set(it.category_ko, (counts.get(it.category_ko) ?? 0) + 1);
    const isWiper = it.category_ko === '보루';
    const catLoc = CATEGORY_I18N_ES_TH[it.category_ko];
    const itemLoc = ITEM_I18N_ES_TH[it.code];
    return {
      code: it.code,
      weightKg: it.weight_kg,
      categoryKo: it.category_ko,
      categoryEn: it.category_en,
      categoryEs: catLoc?.es ?? it.category_en,
      categoryTh: catLoc?.th ?? it.category_en,
      nameKo: it.name_ko,
      nameEn: it.name_en,
      nameEs: itemLoc?.[0] ?? it.name_en,
      nameTh: itemLoc?.[1] ?? it.name_en,
      hsCode: isWiper ? '6310.90' : '6309.00',
      isMajor: Boolean(it.is_major),
      isWiper,
      ...(it.note ? { note: it.note } : {}),
    };
  });

  const order: CategoryKo[] = ['바지', '아동', '상의', '스웨터', '자켓', '소품', '보루'];
  const categories: PublicCategorySummary[] = order.map((ko) => {
    const meta = CATEGORY_MAP[ko];
    const catLoc = CATEGORY_I18N_ES_TH[ko];
    return {
      ko,
      en: meta.en,
      shortEn: meta.shortEn,
      es: catLoc.es,
      shortEs: catLoc.shortEs,
      th: catLoc.th,
      shortTh: catLoc.shortTh,
      accentHex: meta.accentHex,
      count: counts.get(ko) ?? 0,
      hsCode: meta.isWiper ? '6310.90' : '6309.00',
    };
  });

  const majorCount = items.filter((i) => i.isMajor).length;

  return {
    items,
    categories,
    totalCount: items.length,
    majorCount,
  };
}
