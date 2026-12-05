import { redirect } from 'next/navigation';

/**
 * 온누리엘디 무역 전용 ERP 루트 진입 시
 * 최상단 핵심 메뉴인 일정 캘린더(/admin/calendar)로 즉시 연결합니다.
 */
export default function HomePage() {
  redirect('/admin/calendar');
}
