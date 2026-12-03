import type { BaleItem, CurrencyCode } from '@/types/balesync';

/**
 * BaleSync ERP — 수출 통화(USD/KRW), 베일 중량(kg/Ton), 한영 병기 포매터
 *
 * [설계 의도]
 * - 원장(stock_ledger)과 품목 마스터는 기준 통화인 USD로 일관되게 저장하여 환율 변동에 따른 원장 오염을 막고,
 *   화면 표시 및 입력 시점에만 본 유틸리티를 통해 USD($) ↔ KRW(₩) 환산을 수행합니다.
 */

export const DEFAULT_EXCHANGE_RATE_KRW = 1400;

/**
 * USD 기준 금액을 선택된 통화(USD 또는 KRW) 문자열로 포맷합니다.
 * - USD: 정수 금액이면 '$1,250', 소수점이 존재하면 '$1,250.50'
 * - KRW: 기준 환율 적용 후 원 단위 반올림하여 '₩1,750,000'
 */
export function formatCurrency(
  amountUsd: number,
  currency: CurrencyCode,
  exchangeRateKrw: number = DEFAULT_EXCHANGE_RATE_KRW
): string {
  const safeUsd = Number.isFinite(amountUsd) ? amountUsd : 0;
  const safeRate =
    Number.isFinite(exchangeRateKrw) && exchangeRateKrw > 0
      ? exchangeRateKrw
      : DEFAULT_EXCHANGE_RATE_KRW;

  if (currency === 'KRW') {
    const krwValue = Math.round(safeUsd * safeRate);
    const isNegative = krwValue < 0;
    const formattedAbs = Math.abs(krwValue).toLocaleString('en-US');
    return `${isNegative ? '-' : ''}₩${formattedAbs}`;
  }

  const isNegative = safeUsd < 0;
  const absUsd = Math.abs(safeUsd);
  // 부동소수점 미세 오차(예: 1250.0000001)로 인해 불필요한 .00이 붙지 않도록 센트 단위로 판별
  const isWholeDollar = Math.abs(absUsd - Math.round(absUsd)) < 1e-6;

  const formattedAbs = isWholeDollar
    ? Math.round(absUsd).toLocaleString('en-US')
    : absUsd.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

  return `${isNegative ? '-' : ''}$${formattedAbs}`;
}

/**
 * 단가 입력/편집 폼에 노출할 현재 통화 기준 수치로 변환합니다.
 */
export function toDisplayPrice(
  unitPriceUsd: number,
  currency: CurrencyCode,
  exchangeRateKrw: number = DEFAULT_EXCHANGE_RATE_KRW
): number {
  const safeUsd = Number.isFinite(unitPriceUsd) ? unitPriceUsd : 0;
  const safeRate =
    Number.isFinite(exchangeRateKrw) && exchangeRateKrw > 0
      ? exchangeRateKrw
      : DEFAULT_EXCHANGE_RATE_KRW;

  if (currency === 'KRW') {
    return Math.round(safeUsd * safeRate);
  }

  return Number(safeUsd.toFixed(2));
}

/**
 * 사용자가 화면 통화(USD 또는 KRW)로 입력한 단가를 내부 저장용 USD 단가로 역변환합니다.
 * - KRW에서 USD로 역산할 때 소수점 4자리까지 보존하여, 다시 KRW로 표시할 때 1원 단위 반올림 오차가 생기지 않도록 방지합니다.
 */
export function fromDisplayPriceToUsd(
  displayPrice: number,
  currency: CurrencyCode,
  exchangeRateKrw: number = DEFAULT_EXCHANGE_RATE_KRW
): number {
  const safeInput = Number.isFinite(displayPrice) ? Math.max(0, displayPrice) : 0;
  const safeRate =
    Number.isFinite(exchangeRateKrw) && exchangeRateKrw > 0
      ? exchangeRateKrw
      : DEFAULT_EXCHANGE_RATE_KRW;

  if (currency === 'KRW') {
    return Number((safeInput / safeRate).toFixed(4));
  }

  return Number(safeInput.toFixed(4));
}

export interface FormatWeightOptions {
  /** 1,000kg 이상일 때 Ton 환산치를 함께 병기할지 여부 (기본값: true) */
  showTon?: boolean;
}

/**
 * 중량(kg)을 수출 실무 포맷으로 변환합니다.
 * - 1,000kg 이상이고 Ton 병기 옵션(기본 활성)이 켜져 있으면 '12,450 kg (12.45 Ton)' 형태로 반환합니다.
 */
export function formatWeight(
  kg: number,
  options: boolean | FormatWeightOptions = true
): string {
  const safeKg = Number.isFinite(kg) ? kg : 0;
  const showTon =
    typeof options === 'boolean' ? options : (options.showTon ?? true);

  const formattedKg = Number.isInteger(safeKg)
    ? safeKg.toLocaleString('en-US')
    : safeKg.toLocaleString('en-US', { maximumFractionDigits: 1 });

  if (showTon && Math.abs(safeKg) >= 1000) {
    const tons = (safeKg / 1000).toFixed(2);
    return `${formattedKg} kg (${tons} Ton)`;
  }

  return `${formattedKg} kg`;
}

/**
 * orchestration.md의 이중언어 헌법에 따라 품목명을 '한글 (English)' 형태로 반환합니다.
 */
export function formatItemBilingual(
  item: Pick<BaleItem, 'name_ko' | 'name_en'>
): string {
  const ko = item.name_ko?.trim() ?? '';
  const en = item.name_en?.trim() ?? '';
  if (!en) return ko;
  if (!ko) return en;
  return `${ko} (${en})`;
}
