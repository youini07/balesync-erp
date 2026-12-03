import { NextRequest, NextResponse } from 'next/server';
import {
  commitServerSnapshot,
  getServerSnapshot,
} from '@/lib/server/lan-state-hub';
import type { BaleSyncStateSnapshot } from '@/types/balesync';

export const dynamic = 'force-dynamic';

/**
 * PC와 스마트폰/태블릿이 동일한 최신 BaleSync 상태(기기 PIN, 수불 원장, 마감 등)를 조회합니다.
 */
export async function GET() {
  const snapshot = getServerSnapshot();
  return NextResponse.json(
    { snapshot },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}

/**
 * 어느 기기(PC 또는 스마트폰)에서든 발생한 상태 변경을 서버 허브에 커밋하고
 * SSE로 연결된 모든 기기에 즉시 전파합니다.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      snapshot?: BaleSyncStateSnapshot;
      senderTabId?: string;
      highlightedIds?: string[];
      forceReset?: boolean;
    };

    if (!body?.snapshot) {
      return NextResponse.json(
        { error: 'snapshot 필드가 누락되었습니다.' },
        { status: 400 }
      );
    }

    const persisted = commitServerSnapshot({
      snapshot: body.snapshot,
      senderTabId: body.senderTabId ?? 'unknown',
      highlightedIds: Array.isArray(body.highlightedIds)
        ? body.highlightedIds
        : [],
      forceReset: Boolean(body.forceReset),
    });

    return NextResponse.json({ snapshot: persisted });
  } catch {
    return NextResponse.json(
      { error: '상태 저장 요청을 처리할 수 없습니다.' },
      { status: 400 }
    );
  }
}
