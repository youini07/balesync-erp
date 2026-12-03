import { NextRequest, NextResponse } from 'next/server';
import {
  acknowledgeWeighCycle,
  ingestScalePacket,
} from '@/lib/server/wifi-scale-hub';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 1) USR-W610 HTTP Client 푸시 수신 (`{ raw: "ST,NT,+00090.5 kg" }`)
 * 2) 컨버터 구매 전 가상 시뮬레이터 (`{ weightKg: 90.4, stable: true }`)
 * 3) 현장 작업자 계근 처리 완료 후 영점 복귀 락 설정 (`{ action: "ack", cycleId: "..." }`)
 */
export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') ?? '';

    // 컨버터가 순수 text/plain으로 CI-200A 문자열을 직접 POST하는 경우도 호환
    if (contentType.includes('text/plain')) {
      const rawText = await request.text();
      const telemetry = ingestScalePacket({ raw: rawText });
      return NextResponse.json({ telemetry });
    }

    const body = (await request.json()) as {
      action?: 'ack' | 'ingest';
      cycleId?: string | null;
      raw?: string;
      weightKg?: number;
      stable?: boolean;
    };

    if (body?.action === 'ack') {
      const telemetry = acknowledgeWeighCycle(body.cycleId);
      return NextResponse.json({ telemetry });
    }

    const telemetry = ingestScalePacket({
      raw: body?.raw,
      weightKg: body?.weightKg,
      stable: body?.stable,
    });

    return NextResponse.json({ telemetry });
  } catch {
    return NextResponse.json(
      { error: '저울 데이터 처리에 실패했습니다.' },
      { status: 400 }
    );
  }
}
