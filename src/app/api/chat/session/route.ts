import { NextRequest, NextResponse } from 'next/server';
import {
  createVisitorChatSession,
  toVisitorView,
  updateVisitorSessionProfile,
  verifyVisitorSession,
} from '@/lib/server/chat-store';
import { extractCountryFromHeaders } from '@/lib/utils/geo-lang';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** IP당 10분 최대 10개 신규 상담방 생성 제한 (봇 스팸 방지) */
const CREATE_WINDOW_MS = 10 * 60 * 1000;
const CREATE_MAX = 10;
const createRateMap = new Map<string, number[]>();

function isCreateRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (createRateMap.get(ip) ?? []).filter((ts) => now - ts < CREATE_WINDOW_MS);
  if (prev.length >= CREATE_MAX) {
    createRateMap.set(ip, prev);
    return true;
  }
  prev.push(now);
  createRateMap.set(ip, prev);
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
 * 기존 바이어 상담방 조회 (`GET /api/chat/session?id=...&token=...`)
 * - 암호학적 visitorToken이 일치하는 본인 방만 반환합니다.
 */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')?.trim() || '';
  const token =
    req.headers.get('x-visitor-token')?.trim() ||
    req.nextUrl.searchParams.get('token')?.trim() ||
    '';

  if (!id || !token) {
    return NextResponse.json(
      { ok: false, error: '세션 인증 정보가 누락되었습니다.' },
      { status: 401 }
    );
  }

  const session = verifyVisitorSession(id, token);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: '유효하지 않거나 만료된 상담 세션입니다.' },
      { status: 403 }
    );
  }

  return NextResponse.json(
    { ok: true, session: toVisitorView(session) },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

/**
 * 신규 바이어 상담방 생성 (`POST /api/chat/session`)
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (isCreateRateLimited(ip)) {
      return NextResponse.json(
        { ok: false, error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const visitorName = typeof body.visitorName === 'string' ? body.visitorName : undefined;
    const visitorContact =
      typeof body.visitorContact === 'string' ? body.visitorContact : undefined;
    const visitorCompany =
      typeof body.visitorCompany === 'string' ? body.visitorCompany : undefined;
    const uiLang = typeof body.uiLang === 'string' ? body.uiLang : 'ko';
    const selectedCodes = Array.isArray(body.selectedCodes)
      ? body.selectedCodes.filter((c): c is string => typeof c === 'string')
      : [];

    const countryCode = extractCountryFromHeaders(req.headers);
    const created = createVisitorChatSession({
      visitorName,
      visitorContact,
      visitorCompany,
      countryCode,
      uiLang,
      selectedCodes,
    });

    return NextResponse.json(
      {
        ok: true,
        visitorToken: created.visitorToken,
        session: toVisitorView(created),
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: '상담 세션 생성에 실패했습니다.' },
      { status: 400 }
    );
  }
}

/**
 * 바이어 이름·연락처·읽음 상태 업데이트 (`PATCH /api/chat/session`)
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const token =
      req.headers.get('x-visitor-token')?.trim() ||
      (typeof body.visitorToken === 'string' ? body.visitorToken.trim() : '');

    if (!id || !token) {
      return NextResponse.json({ ok: false, error: '인증 토큰이 필요합니다.' }, { status: 401 });
    }

    const updated = updateVisitorSessionProfile({
      sessionId: id,
      visitorToken: token,
      visitorName: typeof body.visitorName === 'string' ? body.visitorName : undefined,
      visitorContact:
        typeof body.visitorContact === 'string' ? body.visitorContact : undefined,
      selectedCodes: Array.isArray(body.selectedCodes)
        ? body.selectedCodes.filter((c): c is string => typeof c === 'string')
        : undefined,
      markReadByVisitor: body.markRead === true,
    });

    if (!updated) {
      return NextResponse.json({ ok: false, error: '세션 권한이 없습니다.' }, { status: 403 });
    }

    return NextResponse.json(
      { ok: true, session: toVisitorView(updated) },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ ok: false, error: '요청 처리에 실패했습니다.' }, { status: 400 });
  }
}
