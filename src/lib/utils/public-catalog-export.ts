'use client';

import { HOME_TRANSLATIONS } from '@/data/home-translations';
import type { HomeLang } from './home-i18n';
import type { PublicCatalogItem } from './public-catalog';

/**
 * 해외 바이어 · 국내 거래처 배포용 공개 수출 품목 카탈로그 (.xlsx) 생성 (KO · EN · ES · TH)
 * - 단가(USD/KRW)와 창고 현재고는 포함하지 않습니다. (견적 요청용 Order Qty 빈칸 제공)
 * - 스페인어(ES)/태국어(TH) 선택 시 해당 언어 품목명 열을 국제 영문 표준명과 함께 출력합니다.
 */
export async function exportPublicCatalogExcel(
  items: PublicCatalogItem[],
  lang: HomeLang
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const t = HOME_TRANSLATIONS[lang].catalog;

  const hasLocalCol = lang === 'es' || lang === 'th';

  const headerRow = hasLocalCol
    ? [
        'No.',
        lang === 'es' ? 'Categoría (Category)' : 'หมวดหมู่ (Category)',
        'Bale Code',
        t.excelLocalCol || 'Localized Name',
        'Item Name (English)',
        'Item Name (Korean)',
        'Std. Weight (kg)',
        'HS Code',
        'Best Seller',
        'Order Qty (Bales)',
        'Remarks',
      ]
    : [
        'No.',
        'Category (카테고리)',
        'Bale Code (표기코드)',
        'Item Name (Korean)',
        'Item Name (English)',
        'Std. Weight (kg)',
        'HS Code',
        'Best Seller',
        'Order Qty (Bales)',
        'Remarks',
      ];

  const rows: (string | number)[][] = [
    [t.excelTitle],
    [t.excelSub],
    [],
    headerRow,
    ...items.map((item, idx) =>
      hasLocalCol
        ? [
            idx + 1,
            lang === 'es'
              ? `${item.categoryEs} (${item.categoryEn})`
              : `${item.categoryTh} (${item.categoryEn})`,
            item.code,
            lang === 'es' ? item.nameEs : item.nameTh,
            item.nameEn,
            item.nameKo,
            item.weightKg,
            item.hsCode,
            item.isMajor ? '★ Major' : '',
            '',
            item.note ?? '',
          ]
        : [
            idx + 1,
            `${item.categoryKo} (${item.categoryEn})`,
            item.code,
            item.nameKo,
            item.nameEn,
            item.weightKg,
            item.hsCode,
            item.isMajor ? '★ Major' : '',
            '',
            item.note ?? '',
          ]
    ),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = hasLocalCol
    ? [
        { wch: 6 },
        { wch: 30 },
        { wch: 15 },
        { wch: 32 },
        { wch: 28 },
        { wch: 20 },
        { wch: 14 },
        { wch: 11 },
        { wch: 11 },
        { wch: 16 },
        { wch: 26 },
      ]
    : [
        { wch: 6 },
        { wch: 26 },
        { wch: 15 },
        { wch: 24 },
        { wch: 30 },
        { wch: 14 },
        { wch: 11 },
        { wch: 11 },
        { wch: 16 },
        { wch: 28 },
      ];

  XLSX.utils.book_append_sheet(wb, ws, 'Export_Catalog');

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const filename =
    lang === 'ko'
      ? `온누리LD무역_수출품목카탈로그_${today}.xlsx`
      : lang === 'es'
        ? `OnnuriLD_Catalogo_Exportacion_ES_${today}.xlsx`
        : lang === 'th'
          ? `OnnuriLD_Export_Catalog_TH_${today}.xlsx`
          : `OnnuriLD_Export_Product_Catalog_${today}.xlsx`;

  XLSX.writeFile(wb, filename);
}
