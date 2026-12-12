import { NextRequest, NextResponse } from 'next/server';
import {
  subscribeAdminChatEvents,
  subscribeVisitorChatEvents,
  verifyChatAdminPin,
  verifyVisitorSession,
} from '@/lib/server/chat-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 실시간 상담 채팅 전용 Server-Sent Events (SSE) 스트림
 * - 사내 원장 SSE(/api/events)와 완전히 격리되어 공개 방문자가 /api/state나 원장 이벤트에 접근할 수 없습니다.
 * - `role=admin&pin=...`: ERP 전 화면 실시간 알림 및 상담실 스트림 (PIN 서버 검증 필수)
 * - `role=visitor&sessionId=...&token=...`: 해당 바이어 1명의 상담방 전용 스트림 (visitorToken 검증 필수)
 */
export async function GET(req: NextRequest) {
  const role = req.nextUrl.searchParams.get('role')?.trim() || 'visitor';

  if (role === 'admin') {
    const pin =
      req.headers.get('x-admin-pin')?.trim() ||
      req.nextUrl.searchParams.get('pin')?.trim() ||
      '';
    if (!verifyChatAdminPin(pin)) {
      return NextResponse.json({ ok: false, error: '관리자 인증이 필요합니다.' }, { status: 401 });
    }
  } else {
    const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim() || '';
    const token = req.nextUrl.searchParams.get('token')?.trim() || '';
    if (!verifyVisitorSession(sessionId, token)) {
      return NextResponse.json({ ok: false, error: '유효하지 않은 세션입니다.' }, { status: 403 });
    }
  }

  const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim() || '';
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendRaw = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // 클라이언트가 스트림을 닫은 경우 무시
        }
      };

      sendRaw(
        `event: connected\ndata: ${JSON.stringify({ ok: true, role, ts: Date.now() })}\n\n`
      );

      if (role === 'admin') {
        unsubscribe = subscribeAdminChatEvents((evt) => {
          sendRaw(`event: chat\ndata: ${JSON.stringify(evt)}\n\n`);
        });
      } else {
        unsubscribe = subscribeVisitorChatEvents(sessionId, (evt) => {
          // 바이어에게는 관리자 요약의 내부 메모(adminNote)가 절대 나가지 않도록 메시지만 전달
          if (evt.type === 'new_message') {
            sendRaw(
              `event: chat\ndata: ${JSON.stringify({
                type: 'new_message',
                sessionId: evt.sessionId,
                message: evt.message,
              })}\n\n`
            );
          } else if (evt.type === 'session_updated') {
            sendRaw(
              `event: chat\ndata: ${JSON.stringify({
                type: 'session_updated',
                sessionId: evt.sessionId,
                detectedLang: evt.summary.detectedLang,
                status: evt.summary.status,
              })}\n\n`
            );
          } else {
            sendRaw(`event: chat\ndata: ${JSON.stringify(evt)}\n\n`);
          }
        });
      }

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
