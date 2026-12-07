import { NextRequest, NextResponse } from 'next/server';
import {
  getBackupOverview,
  runFullBackup,
  runRealtimeSyncIfDirty,
  verifyCronSecret,
  verifyOwnerAccess,
} from '@/lib/server/backup-service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 즉시 백업 실행 API (1차 로컬 /data/backups/ + 2차 R2/S3 AES-256-GCM 암호화 업로드)
 * - 사장님(OWNER) PIN 또는 외부 스케줄러용 BACKUP_CRON_SECRET 인증 필수
 */
export async function POST(req: NextRequest) {
  const isCron = verifyCronSecret(req);
  if (!isCron) {
    const auth = verifyOwnerAccess(req);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }
  }

  let includeExternal = true;
  let mode: 'full' | 'realtime' = 'full';
  try {
    const text = await req.text();
    if (text.trim()) {
      const body = JSON.parse(text) as { includeExternal?: boolean; mode?: string };
      if (typeof body.includeExternal === 'boolean') {
        includeExternal = body.includeExternal;
      }
      if (body.mode === 'realtime') {
        mode = 'realtime';
      }
    }
  } catch {
    // 빈 바디 허용
  }

  try {
    if (mode === 'realtime') {
      const syncRes = await runRealtimeSyncIfDirty({
        triggeredBy: isCron ? 'EXTERNAL_CRON_5M' : 'MANUAL_SYNC_5M',
      });
      return NextResponse.json(
        {
          ok: syncRes.ok,
          mode: 'realtime',
          skipped: syncRes.skipped,
          slotKey: syncRes.slotKey,
          run: syncRes.run,
          overview: getBackupOverview(),
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await runFullBackup({
      triggerType: isCron ? 'CRON_API' : 'MANUAL',
      triggeredBy: isCron ? 'EXTERNAL_CRON' : '사장님 (OWNER)',
      includeExternal,
    });

    const overview = getBackupOverview();
    return NextResponse.json(
      {
        ok: result.ok,
        localRun: result.localRun,
        externalRun: result.externalRun,
        externalSkippedReason: result.externalSkippedReason,
        overview,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '백업 실행 중 오류가 발생했습니다.';
    return NextResponse.json({ ok: false, error: msg }, { status: 409 });
  }
}
