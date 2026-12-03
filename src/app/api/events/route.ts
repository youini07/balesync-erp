import { subscribeLanEvents } from '@/lib/server/lan-state-hub';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * PC 관제 화면(/admin)과 현장 스마트폰(/field) 간 실시간 양방향 동기화를 위한
 * Server-Sent Events (SSE) 스트림 엔드포인트
 */
export async function GET() {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendRaw = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // 클라이언트가 이미 연결을 닫은 경우 무시
        }
      };

      // 연결 직후 핸드셰이크 이벤트 전송
      sendRaw(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: Date.now() })}\n\n`);

      unsubscribe = subscribeLanEvents((payload) => {
        sendRaw(`event: state\ndata: ${JSON.stringify(payload)}\n\n`);
      });

      // 프록시/모바일 브라우저 유휴 타임아웃 방지용 20초 킵얼라이브 핑
      keepAliveTimer = setInterval(() => {
        sendRaw(`: keep-alive ${Date.now()}\n\n`);
      }, 20_000);
    },
    cancel() {
      if (keepAliveTimer) {
        clearInterval(keepAliveTimer);
        keepAliveTimer = null;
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
