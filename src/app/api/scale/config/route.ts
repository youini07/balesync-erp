import { NextRequest, NextResponse } from 'next/server';
import {
  getWifiScaleTelemetry,
  updateWifiScaleConfig,
} from '@/lib/server/wifi-scale-hub';
import type { WifiScaleConfig } from '@/types/balesync';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(
    { telemetry: getWifiScaleTelemetry() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<WifiScaleConfig>;
    const telemetry = updateWifiScaleConfig(body ?? {});
    return NextResponse.json({ telemetry });
  } catch {
    return NextResponse.json(
      { error: 'Wi-Fi 저울 설정 저장에 실패했습니다.' },
      { status: 400 }
    );
  }
}
