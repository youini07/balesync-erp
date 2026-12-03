import { redirect } from 'next/navigation';

/**
 * 루트 접속 시 사무실 PC 통합 관제 메인 화면(/admin/production)으로 즉시 연결합니다.
 * 현장 태블릿/모바일은 상단 바로가기 버튼 또는 /field 경로로 직접 진입합니다.
 */
export default function HomePage() {
  redirect('/admin/production');
}
