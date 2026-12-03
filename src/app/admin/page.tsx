import { redirect } from 'next/navigation';

/**
 * /admin 루트 진입 시 가장 핵심 실무 화면인 '일일 생산 관제(/admin/production)'로 즉시 이동시킵니다.
 */
export default function AdminIndexPage() {
  redirect('/admin/production');
}
