import { NextResponse } from 'next/server';
import { getServerHealthReport } from '@/lib/server/backup-service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Railway 무중단 배포 · UptimeRobot · Cloudflare 헬스체크 엔드포인트
 * - 영속 볼륨(/data) 읽기·쓰기 및 ERP 스냅샷 무결성을 실시간 검증합니다.
 * - 정상 시 HTTP 200, 볼륨/스냅샷 이상 시 HTTP 503을 반환해 배포 롤백·장애 알림을 트리거합니다.
 * - 민감한 단가·PIN·바이어 연락처·비밀키는 일체 노출하지 않습니다.
 */
export async function GET() {
  const report = getServerHealthReport();
  return NextResponse.json(report, {
    status: report.ok ? 200 : 503,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
