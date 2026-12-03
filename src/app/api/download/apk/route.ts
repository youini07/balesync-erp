import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const APK_FILENAME = 'balesync-field.apk';
const APP_VERSION = process.env.NEXT_PUBLIC_APK_VERSION?.trim() || '1.0.0';

function resolveLocalApkPath(): string | null {
  const candidates: string[] = [];
  const dataDir = process.env.BALESYNC_DATA_DIR?.trim();
  if (dataDir) {
    candidates.push(path.join(dataDir, APK_FILENAME));
  }
  candidates.push(path.join(process.cwd(), 'public', 'downloads', APK_FILENAME));

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        return filePath;
      }
    } catch {
      // 접근 불가 경로 무시
    }
  }
  return null;
}

function resolveExternalApkUrl(): string | null {
  const raw =
    process.env.APK_DOWNLOAD_URL?.trim() ||
    process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL?.trim() ||
    '';
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return null;
}

/**
 * 태블릿 전용 .apk 다운로드 & 메타 정보 조회 API
 * - GET /api/download/apk?meta=1 : APK 준비 상태·파일 크기·버전·소스 타입 조회
 * - GET /api/download/apk        : 로컬 번들 APK 스트리밍 또는 GitHub Releases 최신 APK로 302 리다이렉트
 */
export async function GET(request: NextRequest) {
  const wantsMeta = request.nextUrl.searchParams.get('meta') === '1';
  const localPath = resolveLocalApkPath();
  const externalUrl = resolveExternalApkUrl();

  if (wantsMeta) {
    if (localPath) {
      const stat = fs.statSync(localPath);
      return NextResponse.json({
        available: true,
        source: 'local',
        filename: APK_FILENAME,
        version: APP_VERSION,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
        downloadPath: '/api/download/apk',
      });
    }

    if (externalUrl) {
      return NextResponse.json({
        available: true,
        source: 'external',
        filename: APK_FILENAME,
        version: APP_VERSION,
        sizeBytes: null,
        updatedAt: null,
        downloadPath: '/api/download/apk',
        externalUrl,
      });
    }

    return NextResponse.json({
      available: false,
      source: 'pending',
      filename: APK_FILENAME,
      version: APP_VERSION,
      sizeBytes: null,
      updatedAt: null,
      downloadPath: '/api/download/apk',
    });
  }

  // 1순위: 서버에 직접 올라온 로컬 APK 파일 다운로드
  if (localPath) {
    const fileBuffer = fs.readFileSync(localPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': `attachment; filename="${APK_FILENAME}"`,
        'Content-Length': String(fileBuffer.byteLength),
        'Cache-Control': 'no-cache',
      },
    });
  }

  // 2순위: GitHub Releases 등 외부 호스팅 최신 APK로 즉시 리다이렉트
  if (externalUrl) {
    return NextResponse.redirect(externalUrl, { status: 302 });
  }

  // 3순위: 아직 첫 GitHub Actions 빌드가 연결되지 않은 경우 친절한 안내 JSON 반환
  return NextResponse.json(
    {
      available: false,
      message:
        '아직 APK 파일이 연결되지 않았습니다. GitHub Actions로 .apk를 빌드한 뒤 Railway 환경변수 APK_DOWNLOAD_URL에 GitHub Releases 링크를 등록하거나 public/downloads/balesync-field.apk에 배치하세요.',
    },
    { status: 404 }
  );
}
