import { NextRequest, NextResponse } from 'next/server';
import { appendVisitorMessage, toVisitorView } from '@/lib/server/chat-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** IP당 1분 최대 20메시지 빈도 제한 (스팸 방지) */
const MSG_WINDOW_MS = 60 * 1000;
const MSG_MAX = 20;
const msgRateMap = new Map<string, number[]>();

function isMsgRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (msgRateMap.get(ip) ?? []).filter((ts) => now - ts < MSG_WINDOW_MS);
  if (prev.length >= MSG_MAX) {
    msgRateMap.set(ip, prev);
    return true;
  }
  prev.push(now);
  msgRateMap.set(ip, prev);
  return false;
}

function getClientIp(req: NextRequest): string {
  const cf = req.headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf;
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'local';
}

/**
 * 바이어 채팅 메시지 전송 (`POST /api/chat/messages`)
 * - 바이어 언어를 자동 감지해 한국어(ko)로 자동 번역하고, 원본 + 번역문을 동시에 저장·전파합니다.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (isMsgRateLimited(ip)) {
      return NextResponse.json(
        { ok: false, error: '메시지를 너무 빠르게 보내고 있습니다. 잠시 후 다시 시도해 주세요.' },
        { status: 429 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const visitorToken =
      req.headers.get('x-visitor-token')?.trim() ||
      (typeof body.visitorToken === 'string' ? body.visitorToken.trim() : '');
    const text = typeof body.text === 'string' ? body.text : '';
    const imageDataUrl =
      typeof body.imageDataUrl === 'string' ? body.imageDataUrl : undefined;

    if (!sessionId || !visitorToken) {
      return NextResponse.json(
        { ok: false, error: '세션 인증 정보가 필요합니다.' },
        { status: 401 }
      );
    }

    if (!text.trim() && !imageDataUrl) {
      return NextResponse.json(
        { ok: false, error: '메시지 내용이나 이미지를 입력해 주세요.' },
        { status: 400 }
      );
    }

    const result = await appendVisitorMessage({
      sessionId,
      visitorToken,
      text,
      imageDataUrl,
      visitorName: typeof body.visitorName === 'string' ? body.visitorName : undefined,
      visitorContact:
        typeof body.visitorContact === 'string' ? body.visitorContact : undefined,
      selectedCodes: Array.isArray(body.selectedCodes)
        ? body.selectedCodes.filter((c): c is string => typeof c === 'string')
        : undefined,
    });

    if (!result) {
      return NextResponse.json(
        { ok: false, error: '유효하지 않은 상담 세션이거나 허용되지 않은 첨부 형식입니다.' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: result.message,
        session: toVisitorView(result.session),
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: '메시지 전송 중 오류가 발생했습니다.' },
      { status: 400 }
    );
  }
}
