/**
 * 대한민국 2025~2028년 법정공휴일·대체공휴일 사전 ('옷장정리' koreanScheduleCalendar.ts 이식)
 * - 캘린더 빨간날 표기, 공휴일명 노출, 휴일근무 자동 판별에 공통으로 사용합니다.
 */

export type DayOfWeekKo = '일' | '월' | '화' | '수' | '목' | '금' | '토';

const KO_DOWS: DayOfWeekKo[] = ['일', '월', '화', '수', '목', '금', '토'];

const KOREAN_PUBLIC_HOLIDAYS: Record<string, string> = {
  // 2025년
  '2025-01-01': '신정',
  '2025-01-27': '임시공휴일(설 연휴)',
  '2025-01-28': '설날 연휴',
  '2025-01-29': '설날',
  '2025-01-30': '설날 연휴',
  '2025-03-01': '삼일절',
  '2025-03-03': '대체공휴일(삼일절)',
  '2025-05-05': '어린이날·부처님오신날',
  '2025-05-06': '대체공휴일(어린이날)',
  '2025-06-03': '제21대 대통령선거일',
  '2025-06-06': '현충일',
  '2025-08-15': '광복절',
  '2025-10-03': '개천절',
  '2025-10-05': '추석 연휴',
  '2025-10-06': '추석',
  '2025-10-07': '추석 연휴',
  '2025-10-08': '대체공휴일(추석)',
  '2025-10-09': '한글날',
  '2025-12-25': '성탄절',

  // 2026년
  '2026-01-01': '신정',
  '2026-02-16': '설날 연휴',
  '2026-02-17': '설날',
  '2026-02-18': '설날 연휴',
  '2026-03-01': '삼일절',
  '2026-03-02': '대체공휴일(삼일절)',
  '2026-05-05': '어린이날',
  '2026-05-24': '부처님오신날',
  '2026-05-25': '대체공휴일(부처님오신날)',
  '2026-06-03': '제9회 전국동시지방선거',
  '2026-06-06': '현충일',
  '2026-08-15': '광복절',
  '2026-08-17': '대체공휴일(광복절)',
  '2026-09-24': '추석 연휴',
  '2026-09-25': '추석',
  '2026-09-26': '추석 연휴',
  '2026-10-03': '개천절',
  '2026-10-05': '대체공휴일(개천절)',
  '2026-10-09': '한글날',
  '2026-12-25': '성탄절',

  // 2027년
  '2027-01-01': '신정',
  '2027-02-06': '설날 연휴',
  '2027-02-07': '설날',
  '2027-02-08': '설날 연휴',
  '2027-02-09': '대체공휴일(설날)',
  '2027-03-01': '삼일절',
  '2027-05-05': '어린이날',
  '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일',
  '2027-08-15': '광복절',
  '2027-08-16': '대체공휴일(광복절)',
  '2027-09-14': '추석 연휴',
  '2027-09-15': '추석',
  '2027-09-16': '추석 연휴',
  '2027-10-03': '개천절',
  '2027-10-04': '대체공휴일(개천절)',
  '2027-10-09': '한글날',
  '2027-10-11': '대체공휴일(한글날)',
  '2027-12-25': '성탄절',
  '2027-12-27': '대체공휴일(성탄절)',

  // 2028년
  '2028-01-01': '신정',
  '2028-01-26': '설날 연휴',
  '2028-01-27': '설날',
  '2028-01-28': '설날 연휴',
  '2028-03-01': '삼일절',
  '2028-04-12': '제23대 국회의원선거',
  '2028-05-02': '부처님오신날',
  '2028-05-05': '어린이날',
  '2028-06-06': '현충일',
  '2028-08-15': '광복절',
  '2028-10-02': '추석 연휴',
  '2028-10-03': '추석·개천절',
  '2028-10-04': '추석 연휴',
  '2028-10-05': '대체공휴일(개천절)',
  '2028-10-09': '한글날',
  '2028-12-25': '성탄절',
};

const FIXED_SOLAR_HOLIDAYS: Record<string, string> = {
  '01-01': '신정',
  '03-01': '삼일절',
  '05-05': '어린이날',
  '06-06': '현충일',
  '08-15': '광복절',
  '10-03': '개천절',
  '10-09': '한글날',
  '12-25': '성탄절',
};

export interface KoreanHolidayInfo {
  dateStr: string;
  dow: DayOfWeekKo;
  isSunday: boolean;
  isPublicHoliday: boolean;
  holidayName: string | null;
  isNonOperatingDay: boolean;
}

export function getTodayKstDateStr(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
      new Date()
    );
  } catch {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
}

export function getKoreanHolidayInfo(dateStr: string): KoreanHolidayInfo {
  const normalized =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())
      ? dateStr.trim()
      : getTodayKstDateStr();

  const [y, m, d] = normalized.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const dow = KO_DOWS[utcDay] || '월';
  const isSunday = dow === '일';

  const mmdd = normalized.slice(5, 10);
  const exactHoliday =
    KOREAN_PUBLIC_HOLIDAYS[normalized] || FIXED_SOLAR_HOLIDAYS[mmdd] || null;
  const isPublicHoliday = Boolean(exactHoliday);

  return {
    dateStr: normalized,
    dow,
    isSunday,
    isPublicHoliday,
    holidayName: exactHoliday || null,
    isNonOperatingDay: isSunday || isPublicHoliday,
  };
}
