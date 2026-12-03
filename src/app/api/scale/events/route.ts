import {
  getWifiScaleTelemetry,
  subscribeWifiScaleEvents,
} from '@/lib/server/wifi-scale-hub';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * CAS CI-200A Wi-Fi 저울 실시간 무게 및 계근 강제 상태 SSE 스트림
 */
export async function GET() {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // 스트림 종료 무시
        }
      };

      // 접속 직후 현재 저울 상태 즉시 전송
      send(`event: scale\ndata: ${JSON.stringify(getWifiScaleTelemetry())}\n\n`);

      unsubscribe = subscribeWifiScaleEvents((telemetry) => {
        send(`event: scale\ndata: ${JSON.stringify(telemetry)}\n\n`);
      });

      keepAlive = setInterval(() => {
        send(`: ping ${Date.now()}\n\n`);
      }, 20_000);
    },
    cancel() {
      if (keepAlive) {
        clearInterval(keepAlive);
        keepAlive = null;
      }
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
