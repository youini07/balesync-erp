import type { AssignedCategory, CategoryKo, ClosingStatus, ShipmentStatus } from '@/types/balesync';

/**
 * 현장 외국인 작업자 및 수출 실무를 위한 7대 카테고리 표준 정의
 * 모든 UI 표시는 반드시 한글 (English) 병기 형태를 사용합니다.
 */
export interface CategoryMeta {
  ko: CategoryKo;
  en: string;
  shortEn: string;
  /** 표준 병기 라벨: 예) 바지 (Pants & Skirts) */
  label: string;
  /** 탭 공간 절약용 병기 라벨: 예) 바지 (Pants) */
  compactLabel: string;
  /** 보루 여부 (정품 vs 보루 집계 구분용) */
  isWiper: boolean;
  /** 카테고리 대표 강조 컬러 (차트/배지 시인성) */
  accentHex: string;
  badgeClass: string;
  order: number;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    ko: '바지',
    en: 'Pants & Skirts',
    shortEn: 'Pants',
    label: '바지 (Pants & Skirts)',
    compactLabel: '바지 (Pants)',
    isWiper: false,
    accentHex: '#3B82F6',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    order: 1,
  },
  {
    ko: '아동',
    en: 'Kids Wear',
    shortEn: 'Kids',
    label: '아동 (Kids Wear)',
    compactLabel: '아동 (Kids)',
    isWiper: false,
    accentHex: '#10B981',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    order: 2,
  },
  {
    ko: '상의',
    en: 'Tops & T-Shirts',
    shortEn: 'Tops',
    label: '상의 (Tops & T-Shirts)',
    compactLabel: '상의 (Tops)',
    isWiper: false,
    accentHex: '#0EA5E9',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    order: 3,
  },
  {
    ko: '스웨터',
    en: 'Sweaters & Shirts',
    shortEn: 'Sweaters/Shirts',
    label: '스웨터 (Sweaters & Shirts)',
    compactLabel: '스웨터 (Sweaters/Shirts)',
    isWiper: false,
    accentHex: '#8B5CF6',
    badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
    order: 4,
  },
  {
    ko: '자켓',
    en: 'Jackets & Coats',
    shortEn: 'Jackets/Coats',
    label: '자켓 (Jackets & Coats)',
    compactLabel: '자켓 (Jackets/Coats)',
    isWiper: false,
    accentHex: '#F59E0B',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    order: 5,
  },
  {
    ko: '소품',
    en: 'Accessories & Bedding',
    shortEn: 'Accessories/Bedding',
    label: '소품 (Accessories & Bedding)',
    compactLabel: '소품 (Accessories)',
    isWiper: false,
    accentHex: '#EC4899',
    badgeClass: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
    order: 6,
  },
  {
    ko: '보루',
    en: 'Wiping Rags',
    shortEn: 'Wiping Rags',
    label: '보루 (Wiping Rags)',
    compactLabel: '보루 (Wiping Rags)',
    isWiper: true,
    accentHex: '#64748B',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    order: 7,
  },
];

export const CATEGORY_MAP: Record<CategoryKo, CategoryMeta> = CATEGORIES.reduce(
  (acc, cur) => {
    acc[cur.ko] = cur;
    return acc;
  },
  {} as Record<CategoryKo, CategoryMeta>
);

export function getCategoryLabel(cat: AssignedCategory, compact = false): string {
  if (cat === 'ALL') {
    return compact ? '전체 (All)' : '전체 파트 (All Categories)';
  }
  const meta = CATEGORY_MAP[cat];
  if (!meta) return cat;
  return compact ? meta.compactLabel : meta.label;
}

export const SHIPMENT_STATUS_META: Record<
  ShipmentStatus,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  PREPARING: {
    label: '출고준비 (Preparing)',
    shortLabel: '상차대기 (Preparing)',
    description: '상차 대기 중 · 창고 현재고 유지 (Stock Held)',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  OUTBOUND: {
    label: '당일 출고완료 (Outbound)',
    shortLabel: '출고완료 (Outbound)',
    description: '컨테이너 상차·반출 완료 · 창고 재고 차감됨 (Stock Deducted)',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  SHIPPED: {
    label: '선적완료 (Shipped)',
    shortLabel: '선적완료 (Shipped)',
    description: '선박 출항 확정 · 수출 완료 (Vessel Departed)',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
};

export const CLOSING_STATUS_META: Record<
  ClosingStatus,
  { label: string; badgeClass: string }
> = {
  OPEN: {
    label: '입력중 (Open)',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  CONFIRMED: {
    label: '마감확정 (Confirmed)',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
};
