import { redirect } from 'next/navigation';

/**
 * /admin 루트 진입 시 최상단 메뉴인 일정 캘린더(/admin/calendar)로 즉시 이동합니다.
 */
export default function AdminIndexPage() {
  redirect('/admin/calendar');
}
