/**
 * CAS CI-200A 산업용 전자저울 RS-232C 패킷 파서
 *
 * [지원 포맷]
 * 1. CAS 22바이트 표준 (F30=0): "ST,NT,+00090.5 kg" / "US,GS,+00084.2 kg" / "OL,GS,+99999.9 kg"
 * 2. CAS 10바이트 단축 (F30=1): "+00090.5kg" 또는 "00090.5"
 * 3. A&D 18바이트 포맷 (F30=2): "ST,+00090.50 kg"
 * 4. 범용 숫자 문자열 폴백: "90.4" / "+90.4kg"
 */

export interface ParsedScalePacket {
  weightKg: number;
  stable: boolean;
  overload: boolean;
  weightMode: 'NT' | 'GS';
  unit: 'kg' | 'g' | 'lb';
  raw: string;
}

const CAS_HEADER_REGEX = /^(ST|US|OL)\s*,\s*(NT|GS)\s*,\s*([+-]?\s*\d+(?:\.\d+)?)\s*(kg|g|lb)?/i;
const AND_HEADER_REGEX = /^(ST|US|OL)\s*,\s*([+-]?\s*\d+(?:\.\d+)?)\s*(kg|g|lb)?/i;
const GENERIC_WEIGHT_REGEX = /([+-]?\s*\d+(?:\.\d+)?)\s*(kg|g|lb)?/i;

function convertToKg(value: number, unit: 'kg' | 'g' | 'lb'): number {
  if (unit === 'g') return Number((value / 1000).toFixed(2));
  if (unit === 'lb') return Number((value * 0.453592).toFixed(2));
  return Number(value.toFixed(2));
}

export function parseCi200aLine(rawLine: string): ParsedScalePacket | null {
  const cleaned = rawLine.replace(/[\x00-\x1f\x7f]+/g, ' ').trim();
  if (!cleaned) return null;

  // 1) CAS 22바이트 표준 포맷 (ST,NT,+00090.5 kg)
  const casMatch = cleaned.match(CAS_HEADER_REGEX);
  if (casMatch) {
    const status = casMatch[1].toUpperCase();
    const mode = casMatch[2].toUpperCase() === 'NT' ? 'NT' : 'GS';
    const numeric = Number(casMatch[3].replace(/\s+/g, ''));
    const unitRaw = (casMatch[4] ?? 'kg').toLowerCase();
    const unit: 'kg' | 'g' | 'lb' =
      unitRaw === 'g' ? 'g' : unitRaw === 'lb' ? 'lb' : 'kg';

    if (!Number.isFinite(numeric)) return null;
    return {
      weightKg: convertToKg(numeric, unit),
      stable: status === 'ST',
      overload: status === 'OL',
      weightMode: mode,
      unit,
      raw: cleaned,
    };
  }

  // 2) A&D 18바이트 포맷 (ST,+00090.50 kg)
  const andMatch = cleaned.match(AND_HEADER_REGEX);
  if (andMatch) {
    const status = andMatch[1].toUpperCase();
    const numeric = Number(andMatch[2].replace(/\s+/g, ''));
    const unitRaw = (andMatch[3] ?? 'kg').toLowerCase();
    const unit: 'kg' | 'g' | 'lb' =
      unitRaw === 'g' ? 'g' : unitRaw === 'lb' ? 'lb' : 'kg';

    if (!Number.isFinite(numeric)) return null;
    return {
      weightKg: convertToKg(numeric, unit),
      stable: status === 'ST',
      overload: status === 'OL',
      weightMode: 'GS',
      unit,
      raw: cleaned,
    };
  }

  // 3) CAS 10바이트 또는 범용 숫자 문자열 폴백
  const genericMatch = cleaned.match(GENERIC_WEIGHT_REGEX);
  if (genericMatch) {
    const numeric = Number(genericMatch[1].replace(/\s+/g, ''));
    const unitRaw = (genericMatch[2] ?? 'kg').toLowerCase();
    const unit: 'kg' | 'g' | 'lb' =
      unitRaw === 'g' ? 'g' : unitRaw === 'lb' ? 'lb' : 'kg';

    if (!Number.isFinite(numeric)) return null;
    return {
      weightKg: convertToKg(numeric, unit),
      stable: true,
      overload: false,
      weightMode: 'GS',
      unit,
      raw: cleaned,
    };
  }

  return null;
}
