import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  appendBackupRun,
  buildDownloadPayload,
  readLocalSnapshotFile,
  verifyOwnerAccess,
} from '@/lib/server/backup-service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 사장님(OWNER) 전용 PC 수동 백업 다운로드 API
 * - `?format=json|gz|enc` : 현재 Live 원장 + 문의함 즉시 다운로드
 * - `?file=balesync-YYYYMMDD-HHmmss-xxx.json.gz` : 보관된 특정 로컬 스냅샷 다운로드
 */
export async function GET(req: NextRequest) {
  const auth = verifyOwnerAccess(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const started = Date.now();
  const fileParam = req.nextUrl.searchParams.get('file')?.trim();

  try {
    if (fileParam) {
      const buf = readLocalSnapshotFile(fileParam);
      const sha = crypto.createHash('sha256').update(buf).digest('hex');

      appendBackupRun({
        triggerType: 'LOCAL_DOWNLOAD',
        storageTarget: 'PC_DOWNLOAD',
        status: 'SUCCESS',
        objectKey: fileParam,
        byteSize: buf.length,
        sha256Short: sha.slice(0, 12),
        encrypted: false,
        durationMs: Date.now() - started,
        triggeredBy: '사장님 (OWNER)',
        summary: `로컬 스냅샷 다운로드 (${fileParam})`,
        errorMessage: null,
      });

      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/gzip',
          'Content-Disposition': `attachment; filename="${fileParam}"`,
          'Content-Length': String(buf.length),
          'X-Backup-Sha256': sha,
          'Cache-Control': 'no-store',
        },
      });
    }

    const rawFmt = (req.nextUrl.searchParams.get('format') || 'gz').toLowerCase();
    const format: 'json' | 'gz' | 'enc' =
      rawFmt === 'json' ? 'json' : rawFmt === 'enc' ? 'enc' : 'gz';

    const payload = await buildDownloadPayload(format);

    appendBackupRun({
      triggerType: 'LOCAL_DOWNLOAD',
      storageTarget: 'PC_DOWNLOAD',
      status: 'SUCCESS',
      objectKey: payload.fileName,
      byteSize: payload.buffer.length,
      sha256Short: payload.sha256.slice(0, 12),
      encrypted: payload.encrypted,
      durationMs: Date.now() - started,
      triggeredBy: '사장님 (OWNER)',
      summary: `PC 다운로드 (${format.toUpperCase()} · 원장 ${payload.counts.ledger}건 · 문의 ${payload.counts.inquiries}건)`,
      errorMessage: null,
    });

    return new NextResponse(new Uint8Array(payload.buffer), {
      status: 200,
      headers: {
        'Content-Type': payload.contentType,
        'Content-Disposition': `attachment; filename="${payload.fileName}"`,
        'Content-Length': String(payload.buffer.length),
        'X-Backup-Sha256': payload.sha256,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '백업 다운로드에 실패했습니다.';
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
}
