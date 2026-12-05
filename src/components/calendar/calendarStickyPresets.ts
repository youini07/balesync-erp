import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  CloudRain,
  Coffee,
  Gift,
  Heart,
  Megaphone,
  Package,
  Phone,
  Pin,
  Star,
  Truck,
  Wallet,
  Wrench,
} from 'lucide-react';
import type {
  CalendarMemoColorKey,
  CalendarMemoStickerKey,
} from '@/types/balesync';

/**
 * '옷장정리' Lucian UX/UI Prompt #020 큐레이션 6색 포스트잇 스와치 & #475 16종 듀오톤 벡터 스티커 이식
 */

export interface CalendarMemoColorSpec {
  key: CalendarMemoColorKey;
  label: string;
  subtitle: string;
  swatchHex: string;
  cardBg: string;
  cardBorder: string;
  textColor: string;
  mutedTextColor: string;
  isDarkSurface?: boolean;
}

export const CALENDAR_MEMO_COLORS: CalendarMemoColorSpec[] = [
  {
    key: 'butter',
    label: '버터',
    subtitle: '따뜻한 기본 포스트잇',
    swatchHex: '#E9B949',
    cardBg: '#FFFBEB',
    cardBorder: '#F6E09E',
    textColor: '#2B2412',
    mutedTextColor: '#7A6736',
  },
  {
    key: 'sage',
    label: '세이지',
    subtitle: '차분한 선적·완료 메모',
    swatchHex: '#5E9B79',
    cardBg: '#F1FAF5',
    cardBorder: '#BEE4CF',
    textColor: '#132A1E',
    mutedTextColor: '#3E6F55',
  },
  {
    key: 'coral',
    label: '코랄',
    subtitle: '긴급·비자 만료 주의',
    swatchHex: '#E86C5D',
    cardBg: '#FFF4F2',
    cardBorder: '#F9CBC4',
    textColor: '#361613',
    mutedTextColor: '#8B4239',
  },
  {
    key: 'lavender',
    label: '코발트',
    subtitle: '기획·바이어·일정',
    swatchHex: '#1D4ED8',
    cardBg: '#EFF6FF',
    cardBorder: '#BFDBFE',
    textColor: '#0F172A',
    mutedTextColor: '#1E40AF',
  },
  {
    key: 'sky',
    label: '스카이',
    subtitle: '일정·통화·안내',
    swatchHex: '#3B97E3',
    cardBg: '#F0F8FF',
    cardBorder: '#BFE0FA',
    textColor: '#12263A',
    mutedTextColor: '#3B668A',
  },
  {
    key: 'midnight',
    label: '미드나잇',
    subtitle: '최중요 다크 포스트잇',
    swatchHex: '#25314D',
    cardBg: '#1C2438',
    cardBorder: '#324163',
    textColor: '#F8FAFC',
    mutedTextColor: '#9FB0D1',
    isDarkSurface: true,
  },
];

export interface CalendarMemoStickerSpec {
  key: CalendarMemoStickerKey;
  label: string;
  group: 'OPS' | 'LIFE';
  tintHex: string;
  Icon: LucideIcon;
}

export const CALENDAR_MEMO_STICKERS: CalendarMemoStickerSpec[] = [
  { key: 'pin', label: '고정', group: 'OPS', tintHex: '#2563EB', Icon: Pin },
  { key: 'star', label: '중요', group: 'OPS', tintHex: '#D97706', Icon: Star },
  { key: 'truck', label: '출고', group: 'OPS', tintHex: '#0284C7', Icon: Truck },
  { key: 'phone', label: '통화', group: 'OPS', tintHex: '#059669', Icon: Phone },
  { key: 'alert', label: '주의', group: 'OPS', tintHex: '#DC2626', Icon: AlertTriangle },
  { key: 'box', label: '물량', group: 'OPS', tintHex: '#B45309', Icon: Package },
  { key: 'wallet', label: '정산', group: 'OPS', tintHex: '#15803D', Icon: Wallet },
  { key: 'wrench', label: '정비', group: 'OPS', tintHex: '#475569', Icon: Wrench },
  { key: 'megaphone', label: '공지', group: 'LIFE', tintHex: '#EA580C', Icon: Megaphone },
  { key: 'calendar', label: '일정', group: 'LIFE', tintHex: '#1D4ED8', Icon: CalendarClock },
  { key: 'weather', label: '기상', group: 'LIFE', tintHex: '#0369A1', Icon: CloudRain },
  { key: 'coffee', label: '휴무', group: 'LIFE', tintHex: '#92400E', Icon: Coffee },
  { key: 'gift', label: '이벤트', group: 'LIFE', tintHex: '#DB2777', Icon: Gift },
  { key: 'heart', label: '단골', group: 'LIFE', tintHex: '#E11D48', Icon: Heart },
  { key: 'check', label: '완료', group: 'LIFE', tintHex: '#10B981', Icon: CheckCircle2 },
  { key: 'sparkles', label: '메모', group: 'LIFE', tintHex: '#0284C7', Icon: Bookmark },
];

export function getCalendarMemoColorSpec(key?: string | null): CalendarMemoColorSpec {
  return (
    CALENDAR_MEMO_COLORS.find((c) => c.key === key) || CALENDAR_MEMO_COLORS[0]
  );
}

export function getCalendarMemoStickerSpec(key?: string | null): CalendarMemoStickerSpec {
  return (
    CALENDAR_MEMO_STICKERS.find((s) => s.key === key) || CALENDAR_MEMO_STICKERS[0]
  );
}
