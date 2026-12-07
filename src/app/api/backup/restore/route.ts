import { NextRequest, NextResponse } from 'next/server';
import {
  getBackupOverview,
  readLocalSnapshotFile,
  restoreFromBackupBuffer,
  verifyOwnerAccess,
} from '@/lib/server/backup-service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 사장님(OWNER) 전용 안전 백업 복원 API
 * - JSON 요청: `{ fileName: "balesync-....json.gz" }` (로컬 스냅샷 1클릭 복원)
 * - Multipart FormData 요청: `file` (`.json` / `.json.gz` / `.json.gz.enc`) + 선택 `passphrase`
 * - 복원 직전 현재 Live 상태를 무조건 `pre-restore-*` 로컬 스냅샷으로 먼저 백업합니다.
 */
export async function POST(req: NextRequest) {
  const auth = verifyOwnerAccess(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const contentType = (req.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const uploaded = form.get('file');
      const passphraseRaw = form.get('passphrase');
      const customPassphrase = typeof passphraseRaw === 'string' ? passphraseRaw : undefined;

      if (!(uploaded instanceof File) || uploaded.size === 0) {
        return NextResponse.json(
          { ok: false, error: '복원할 백업 파일을 선택해 주세요.' },
          { status: 400 }
        );
      }

      const buf = Buffer.from(await uploaded.arrayBuffer());
      const result = await restoreFromBackupBuffer({
        buffer: buf,
        sourceLabel: uploaded.name || 'uploaded-backup',
        triggeredBy: '사장님 (OWNER)',
        customPassphrase,
      });

      return NextResponse.json(
        { ok: true, restored: result, overview: getBackupOverview() },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const body = (await req.json()) as { fileName?: string };
    const fileName = body.fileName?.trim() || '';
    if (!fileName) {
      return NextResponse.json(
        { ok: false, error: '복원할 로컬 스냅샷 파일명이 누락되었습니다.' },
        { status: 400 }
      );
    }

    const buf = readLocalSnapshotFile(fileName);
    const result = await restoreFromBackupBuffer({
      buffer: buf,
      sourceLabel: fileName,
      triggeredBy: '사장님 (OWNER)',
    });

    return NextResponse.json(
      { ok: true, restored: result, overview: getBackupOverview() },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '백업 복원에 실패했습니다.';
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
}
