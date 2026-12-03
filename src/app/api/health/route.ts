import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Railway 무중단 배포 및 서비스 생존 확인용 헬스체크 엔드포인트
 */
export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'balesync-erp',
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
