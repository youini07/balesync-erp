import type {
  AttendanceRecord,
  Employee,
  LeaveRecord,
  LeaveType,
  VisaType,
} from '@/types/balesync';
import { getTodayKstDateStr } from './korean-holidays';

/**
 * 온누리엘디 무역 — 직원 인사·외국인 비자 D-Day·출퇴근 시간·월 급여·연차 계산 엔진
 */

export const VISA_TYPE_OPTIONS: Array<{ value: VisaType; label: string }> = [
  { value: 'NONE', label: '내국인 (Korean / No Visa)' },
  { value: 'E-9', label: 'E-9 (비전문취업 · EPS)' },
  { value: 'H-2', label: 'H-2 (방문취업)' },
  { value: 'F-4', label: 'F-4 (재외동포)' },
  { value: 'F-2', label: 'F-2 (거주)' },
  { value: 'F-5', label: 'F-5 (영주)' },
  { value: 'F-6', label: 'F-6 (결혼이민)' },
  { value: 'D-2', label: 'D-2 (유학·시간제취업)' },
  { value: 'D-4', label: 'D-4 (일반연수)' },
  { value: 'OTHER', label: '기타 비자 (Other)' },
];

export const BANK_OPTIONS = [
  'KB국민은행',
  '신한은행',
  '하나은행',
  '우리은행',
  'NH농협은행',
  'IBK기업은행',
  '카카오뱅크',
  '토스뱅크',
  '케이뱅크',
  '새마을금고',
  '우체국',
  'SC제일은행',
  '부산은행',
  '대구은행(iM)',
] as const;

export const LEAVE_TYPE_META: Record<
  LeaveType,
  { label: string; shortLabel: string; days: number }
> = {
  ANNUAL: { label: '연차 휴가 (Annual Leave · 1일)', shortLabel: '연차 (1일)', days: 1 },
  HALF_AM: { label: '오전 반차 (AM Half · 0.5일)', shortLabel: '오전반차', days: 0.5 },
  HALF_PM: { label: '오후 반차 (PM Half · 0.5일)', shortLabel: '오후반차', days: 0.5 },
  SICK: { label: '병가 (Sick Leave · 연차 미차감)', shortLabel: '병가', days: 0 },
  UNPAID: { label: '무급 휴가 (Unpaid Leave)', shortLabel: '무급휴가', days: 0 },
};

export type ExpiryUrgency = 'NONE' | 'EXPIRED' | 'URGENT_30' | 'SOON_60' | 'OK';

export interface ExpiryStatusInfo {
  daysLeft: number | null;
  urgency: ExpiryUrgency;
  badgeText: string;
}

/**
 * 기준일 대비 만료일(YYYY-MM-DD)의 D-Day 및 긴급도 등급을 계산합니다.
 */
export function getExpiryStatus(
  expiryDate?: string | null,
  refDateStr: string = getTodayKstDateStr()
): ExpiryStatusInfo {
  const clean = expiryDate?.trim();
  if (!clean || !/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { daysLeft: null, urgency: 'NONE', badgeText: '미등록' };
  }

  const refMs = new Date(`${refDateStr}T00:00:00Z`).getTime();
  const expMs = new Date(`${clean}T00:00:00Z`).getTime();
  if (Number.isNaN(refMs) || Number.isNaN(expMs)) {
    return { daysLeft: null, urgency: 'NONE', badgeText: '미등록' };
  }

  const daysLeft = Math.round((expMs - refMs) / (24 * 60 * 60 * 1000));
  if (daysLeft < 0) {
    return {
      daysLeft,
      urgency: 'EXPIRED',
      badgeText: `만료 D+${Math.abs(daysLeft)}`,
    };
  }
  if (daysLeft === 0) {
    return { daysLeft: 0, urgency: 'EXPIRED', badgeText: '오늘 만료 (D-Day)' };
  }
  if (daysLeft <= 30) {
    return { daysLeft, urgency: 'URGENT_30', badgeText: `긴급 D-${daysLeft}` };
  }
  if (daysLeft <= 60) {
    return { daysLeft, urgency: 'SOON_60', badgeText: `주의 D-${daysLeft}` };
  }
  return { daysLeft, urgency: 'OK', badgeText: `D-${daysLeft}` };
}

/**
 * 개인정보 보호를 위해 외국인등록번호/주민번호 뒷자리를 마스킹합니다. (예: 940512-5******)
 */
export function maskArcNumber(raw?: string | null): string {
  const clean = (raw ?? '').trim();
  if (!clean) return '—';
  const digits = clean.replace(/[^0-9]/g, '');
  if (digits.length >= 7) {
    return `${digits.slice(0, 6)}-${digits.slice(6, 7)}******`;
  }
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, Math.min(6, clean.length))}****`;
}

/**
 * 출근 시각('08:30'), 퇴근 시각('18:30'), 휴게시간(60분)으로부터
 * 실근무시간을 정규시간(최대 8시간)과 연장근무시간(8시간 초과분)으로 자동 분리합니다.
 */
export function computeWorkHours(
  checkIn: string,
  checkOut: string,
  breakMinutes = 60
): { totalHours: number; regularHours: number; overtimeHours: number } {
  const parseMin = (hhmm: string): number | null => {
    const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };

  const start = parseMin(checkIn);
  const end = parseMin(checkOut);
  if (start === null || end === null) {
    return { totalHours: 0, regularHours: 0, overtimeHours: 0 };
  }

  let diffMin = end - start;
  // 자정 넘김 야간 근무 대응
  if (diffMin < 0) diffMin += 24 * 60;
  const netMin = Math.max(0, diffMin - Math.max(0, Math.floor(breakMinutes || 0)));
  const totalHours = Number((netMin / 60).toFixed(2));
  const regularHours = Number(Math.min(8, totalHours).toFixed(2));
  const overtimeHours = Number(Math.max(0, totalHours - 8).toFixed(2));
  return { totalHours, regularHours, overtimeHours };
}

/**
 * 입사일 기준 한국 근로기준법 권장 연간 연차 일수를 계산합니다.
 * - 1년 미만: 월 1일 (최대 11일)
 * - 1년 이상: 15일 + 2년마다 1일 가산 (최대 25일)
 */
export function recommendAnnualLeaveDays(
  hireDate?: string,
  refDateStr: string = getTodayKstDateStr()
): number {
  if (!hireDate || !/^\d{4}-\d{2}-\d{2}$/.test(hireDate)) return 15;
  const hire = new Date(`${hireDate}T00:00:00Z`);
  const ref = new Date(`${refDateStr}T00:00:00Z`);
  if (Number.isNaN(hire.getTime()) || Number.isNaN(ref.getTime()) || ref < hire) {
    return 11;
  }

  const diffDays = Math.floor((ref.getTime() - hire.getTime()) / (24 * 60 * 60 * 1000));
  const years = Math.floor(diffDays / 365);
  if (years < 1) {
    const months = Math.min(11, Math.max(1, Math.floor(diffDays / 30)));
    return months;
  }
  const extra = Math.floor((years - 1) / 2);
  return Math.min(25, 15 + extra);
}

/**
 * 특정 연도(YYYY)의 직원별 승인된 연차 사용 일수 및 잔여 연차를 계산합니다.
 */
export function computeEmployeeLeaveBalance(
  employee: Employee,
  leaveRecords: LeaveRecord[],
  yearPrefix: string
): { total: number; used: number; pending: number; remaining: number } {
  let used = 0;
  let pending = 0;
  for (const r of leaveRecords) {
    if (r.employee_id !== employee.id) continue;
    if (!r.leave_date.startsWith(yearPrefix)) continue;
    if (r.status === 'APPROVED') used += r.days;
    else if (r.status === 'PENDING') pending += r.days;
  }
  const total = Math.max(0, Number(employee.annual_leave_total) || 0);
  return {
    total,
    used: Number(used.toFixed(1)),
    pending: Number(pending.toFixed(1)),
    remaining: Number(Math.max(0, total - used).toFixed(1)),
  };
}

export const PAY_TYPE_LABEL: Record<Employee['pay_type'], { ko: string; en: string }> = {
  HOURLY: { ko: '시급제', en: 'Hourly' },
  MONTHLY: { ko: '월급제', en: 'Monthly' },
  DAILY: { ko: '일당제', en: 'Daily' },
};

export interface MonthlyPayrollRow {
  employee: Employee;
  workDays: number;
  paidLeaveDays: number;
  regularHours: number;
  overtimeHours: number;
  holidayHours: number;
  hourlyEquivalentKrw: number;
  basePayKrw: number;
  weeklyHolidayPayKrw: number;
  overtimePayKrw: number;
  holidayPayKrw: number;
  allowanceKrw: number;
  deductionKrw: number;
  grossPayKrw: number;
  netPayKrw: number;
  /** 급여 산출 근거 1줄 요약 (사장님 확인용) */
  formulaSummary: string;
}

/**
 * 선택한 월(YYYY-MM)의 직원 출퇴근·연장·휴일근무·연차 데이터를 기반으로 급여를 자동 정산합니다.
 * - 시급제(HOURLY): 정규근무시간(+유급연차 8h) × 시급 + (선택)주휴수당 + 연장/휴일수당
 * - 월급제(MONTHLY): 고정 월급 + 연장/휴일수당(통상시급=월급÷209h 기준)
 * - 일당제(DAILY): (출근일+유급연차) × 일당 + 연장/휴일수당(통상시급=일당÷8h 기준)
 */
export function computeMonthlyPayrollForEmployee(
  employee: Employee,
  attendanceRecords: AttendanceRecord[],
  monthPrefix: string
): MonthlyPayrollRow {
  let workDays = 0;
  let paidLeaveDays = 0;
  let regularHours = 0;
  let overtimeHours = 0;
  let holidayHours = 0;

  for (const rec of attendanceRecords) {
    if (rec.employee_id !== employee.id) continue;
    if (!rec.work_date.startsWith(monthPrefix)) continue;

    if (rec.status === 'ANNUAL_LEAVE') {
      paidLeaveDays += 1;
      continue;
    }
    if (rec.status === 'HALF_LEAVE') {
      paidLeaveDays += 0.5;
      workDays += 0.5;
      regularHours += rec.regular_hours;
      overtimeHours += rec.overtime_hours;
      continue;
    }
    if (rec.status === 'PRESENT' || rec.status === 'LATE') {
      workDays += 1;
      if (rec.is_holiday_work) {
        holidayHours += rec.regular_hours + rec.overtime_hours;
      } else {
        regularHours += rec.regular_hours;
        overtimeHours += rec.overtime_hours;
      }
    }
  }

  regularHours = Number(regularHours.toFixed(2));
  overtimeHours = Number(overtimeHours.toFixed(2));
  holidayHours = Number(holidayHours.toFixed(2));

  const otMult = Number(employee.overtime_multiplier) || 1.5;
  const holMult = Number(employee.holiday_multiplier) || 1.5;
  const baseUnit = Math.max(0, Number(employee.base_pay_krw) || 0);

  // 통상시급 환산 (월급제는 법정 월 소정근로시간 209시간 기준, 일당제는 8시간 기준)
  const hourlyEquivalentKrw =
    employee.pay_type === 'HOURLY'
      ? baseUnit
      : employee.pay_type === 'DAILY'
        ? Math.round(baseUnit / 8)
        : Math.round(baseUnit / 209);

  let basePayKrw = 0;
  let weeklyHolidayPayKrw = 0;
  let formulaSummary = '';

  if (employee.pay_type === 'MONTHLY') {
    basePayKrw = baseUnit;
    formulaSummary = `고정 월급 ₩${baseUnit.toLocaleString('en-US')} (통상시급 ₩${hourlyEquivalentKrw.toLocaleString('en-US')}/h)`;
  } else if (employee.pay_type === 'DAILY') {
    const totalDays = Number((workDays + paidLeaveDays).toFixed(1));
    basePayKrw = Math.round(totalDays * baseUnit);
    formulaSummary = `일당 ₩${baseUnit.toLocaleString('en-US')} × ${totalDays}일`;
  } else {
    // 시급제: 정규근무시간 + 유급연차(1일=8h) 기준 기본급
    const paidHours = Number((regularHours + paidLeaveDays * 8).toFixed(2));
    basePayKrw = Math.round(paidHours * baseUnit);
    if (employee.include_weekly_holiday_pay && paidHours >= 15) {
      // 근로기준법 주휴수당 근사: 소정근로시간의 20% (주 40h 기준 주 8h)
      weeklyHolidayPayKrw = Math.round(paidHours * 0.2 * baseUnit);
    }
    formulaSummary = `시급 ₩${baseUnit.toLocaleString('en-US')} × ${paidHours}h${
      weeklyHolidayPayKrw > 0
        ? ` + 주휴 ₩${weeklyHolidayPayKrw.toLocaleString('en-US')}`
        : ''
    }`;
  }

  const overtimePayKrw = Math.round(overtimeHours * hourlyEquivalentKrw * otMult);
  const holidayPayKrw = Math.round(holidayHours * hourlyEquivalentKrw * holMult);
  const allowanceKrw = Math.max(0, Math.round(employee.monthly_allowance_krw || 0));
  const deductionKrw = Math.max(0, Math.round(employee.monthly_deduction_krw || 0));

  if (overtimeHours > 0) {
    formulaSummary += ` + 연장 ${overtimeHours}h×${otMult}x`;
  }
  if (holidayHours > 0) {
    formulaSummary += ` + 휴일 ${holidayHours}h×${holMult}x`;
  }

  const grossPayKrw =
    basePayKrw + weeklyHolidayPayKrw + overtimePayKrw + holidayPayKrw + allowanceKrw;
  const netPayKrw = Math.max(0, grossPayKrw - deductionKrw);

  return {
    employee,
    workDays,
    paidLeaveDays,
    regularHours,
    overtimeHours,
    holidayHours,
    hourlyEquivalentKrw,
    basePayKrw,
    weeklyHolidayPayKrw,
    overtimePayKrw,
    holidayPayKrw,
    allowanceKrw,
    deductionKrw,
    grossPayKrw,
    netPayKrw,
    formulaSummary,
  };
}

/**
 * 증명사진 파일을 브라우저 Canvas에서 320x320px 정사각형 크롭 + JPEG(0.78) 압축하여
 * 영속 JSON/로컬스토리지 용량을 ~20KB 이하로 유지합니다.
 */
export function compressIdPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지 파일을 읽을 수 없습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('지원하지 않는 이미지 형식입니다.'));
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('브라우저 캔버스 초기화 실패'));
          return;
        }
        // 중앙 정사각형 크롭 (증명사진 상단 얼굴 중심을 위해 약간 위쪽 바이어스 적용)
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = Math.max(0, (img.height - minSide) * 0.25);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
