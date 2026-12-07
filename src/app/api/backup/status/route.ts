import { NextRequest, NextResponse } from 'next/server';
import { getBackupOverview, verifyOwnerAccess } from '@/lib/server/backup-service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 사장님(OWNER) 전용 백업 · 보안 관제 현황 및 환경변수 비비밀 자가진단 API
 */
export async function GET(req: NextRequest) {
  const auth = verifyOwnerAccess(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const overview = getBackupOverview();
    return NextResponse.json(
      { ok: true, ...overview },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '백업 상태 조회에 실패했습니다.';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
