'use client';

import type { PublicCatalogItem } from './public-catalog';

/**
 * 해외 바이어 · 국내 거래처 배포용 공개 수출 품목 카탈로그 (.xlsx) 생성
 * - 단가(USD/KRW)와 창고 현재고는 포함하지 않습니다. (견적 요청용 Order Qty 빈칸 제공)
 */
export async function exportPublicCatalogExcel(
  items: PublicCatalogItem[],
  lang: 'ko' | 'en'
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const headerTitle =
    lang === 'en'
      ? 'Onnuri LD Trading Co., Ltd. — Export Bale Product Catalog (194 Standardized Items)'
      : '온누리엘디 무역 (Onnuri LD Trading Co., Ltd.) — 수출 베일 품목 카탈로그 (194종)';

  const subTitle =
    lang === 'en'
      ? 'Note: Unit prices (FOB/CIF) are quoted upon request based on container mix & market season. Fill in the "Order Qty (Bales)" column and send back.'
      : '안내: 수출 단가(FOB/CIF)는 컨테이너 품목 구성 및 시즌에 따라 별도 견적드립니다. 희망 수량(Bales)을 기입해 문의해 주세요.';

  const rows: (string | number)[][] = [
    [headerTitle],
    [subTitle],
    [],
    [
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
    ],
    ...items.map((item, idx) => [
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
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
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
    lang === 'en'
      ? `OnnuriLD_Export_Product_Catalog_${today}.xlsx`
      : `온누리LD무역_수출품목카탈로그_${today}.xlsx`;
  XLSX.writeFile(wb, filename);
}
