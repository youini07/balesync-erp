import { NextRequest, NextResponse } from 'next/server';
import {
  appendAdminReply,
  deleteAdminChatSession,
  getAdminChatResumeHash,
  getAdminChatSessionById,
  listAdminChatSessions,
  markAllChatsReadByAdmin,
  retranslateChatMessage,
  toAdminDetail,
  updateAdminChatSession,
  verifyChatAdminRequest,
} from '@/lib/server/chat-store';
import {
  getTranslationEngineInfo,
  translateChatText,
} from '@/lib/server/translate-service';
import type { ChatSessionStatus } from '@/types/chat';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * ERP 관리자 전용 실시간 상담 채팅 API (`x-admin-pin` 필수)
 * - GET `?sessionId=...`: 특정 상담방 상세 조회 (또는 전체 목록 + 미읽음 건수)
 * - POST:
 *   - `action: 'reply'`: 한국어 답장 → 상대방 감지 언어로 자동 번역 후 원본+번역 동시 저장·전송
 *   - `action: 'preview'`: 전송 전 실시간 번역 미리보기
 *   - `action: 'retranslate'`: 특정 메시지 재번역
 *   - `action: 'mark_all_read'`: 모든 상담방 일괄 읽음 처리
 * - PATCH: 상담방 읽음/상태(OPEN|CLOSED)/메모/감지언어 보정
 * - DELETE `?sessionId=...`: 상담방 삭제
 */

export async function GET(req: NextRequest) {
  if (!verifyChatAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: '관리자 PIN 인증이 필요합니다.' }, { status: 401 });
  }

  const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim();
  const countOnly = req.nextUrl.searchParams.get('countOnly') === '1';
  const list = listAdminChatSessions();

  if (countOnly) {
    return NextResponse.json(
      {
        ok: true,
        totalUnread: list.totalUnread,
        openCount: list.openCount,
        recentSessions: list.sessions.slice(0, 12),
        engine: getTranslationEngineInfo(),
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const detail = sessionId ? getAdminChatSessionById(sessionId) : null;

  return NextResponse.json(
    {
      ok: true,
      sessions: list.sessions,
      totalUnread: list.totalUnread,
      openCount: list.openCount,
      detail,
      engine: getTranslationEngineInfo(),
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  if (!verifyChatAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: '관리자 PIN 인증이 필요합니다.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : 'reply';

    if (action === 'mark_all_read') {
      const updatedCount = markAllChatsReadByAdmin();
      const list = listAdminChatSessions();
      return NextResponse.json({
        ok: true,
        updatedCount,
        totalUnread: list.totalUnread,
      });
    }

    if (action === 'preview') {
      const text = typeof body.text === 'string' ? body.text : '';
      const targetLang = typeof body.targetLang === 'string' ? body.targetLang : 'en';
      if (!text.trim()) {
        return NextResponse.json({ ok: true, translatedText: null, targetLang, provider: 'same-lang' });
      }
      const tr = await translateChatText({
        text,
        targetLang,
        sourceLang: 'auto',
        hintLang: 'ko',
      });
      return NextResponse.json({
        ok: true,
        detectedLang: tr.detectedLang,
        translatedText: tr.translatedText,
        targetLang: tr.targetLang,
        provider: tr.provider,
      });
    }

    if (action === 'resume_link') {
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
      if (!sessionId) {
        return NextResponse.json({ ok: false, error: '상담방 ID가 필요합니다.' }, { status: 400 });
      }
      const info = getAdminChatResumeHash(sessionId);
      if (!info) {
        return NextResponse.json({ ok: false, error: '상담방을 찾을 수 없습니다.' }, { status: 404 });
      }
      return NextResponse.json(
        { ok: true, refNo: info.refNo, resumeHash: info.resumeHash },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (action === 'retranslate') {
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
      const messageId = typeof body.messageId === 'string' ? body.messageId.trim() : '';
      const targetLang = typeof body.targetLang === 'string' ? body.targetLang.trim() : undefined;
      if (!sessionId || !messageId) {
        return NextResponse.json({ ok: false, error: '메시지 식별자가 누락되었습니다.' }, { status: 400 });
      }
      const res = await retranslateChatMessage({ sessionId, messageId, targetLang });
      if (!res) {
        return NextResponse.json({ ok: false, error: '대상 메시지를 찾을 수 없습니다.' }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        message: res.message,
        detail: toAdminDetail(res.session),
      });
    }

    // 기본: 관리자 답장 전송 (상대방 자동 감지 언어로 자동 번역 + 원본/번역 동시 저장)
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const text = typeof body.text === 'string' ? body.text : '';
    const imageDataUrl =
      typeof body.imageDataUrl === 'string' ? body.imageDataUrl : undefined;
    const senderName = typeof body.senderName === 'string' ? body.senderName : undefined;
    const autoTranslate = body.autoTranslate !== false;
    const targetLangOverride =
      typeof body.targetLangOverride === 'string' ? body.targetLangOverride : undefined;

    if (!sessionId || (!text.trim() && !imageDataUrl)) {
      return NextResponse.json(
        { ok: false, error: '상담방 ID와 메시지 내용을 입력해 주세요.' },
        { status: 400 }
      );
    }

    const result = await appendAdminReply({
      sessionId,
      text,
      senderName,
      autoTranslate,
      targetLangOverride,
      imageDataUrl,
    });

    if (!result) {
      return NextResponse.json(
        { ok: false, error: '해당 상담방을 찾을 수 없거나 첨부 형식이 올바르지 않습니다.' },
        { status: 404 }
      );
    }

    const list = listAdminChatSessions();
    return NextResponse.json(
      {
        ok: true,
        message: result.message,
        detail: toAdminDetail(result.session),
        totalUnread: list.totalUnread,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: '답장 처리 중 오류가 발생했습니다.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifyChatAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: '관리자 PIN 인증이 필요합니다.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    if (!sessionId) {
      return NextResponse.json({ ok: false, error: '상담방 ID가 필요합니다.' }, { status: 400 });
    }

    const status: ChatSessionStatus | undefined =
      body.status === 'OPEN' || body.status === 'CLOSED' ? body.status : undefined;

    const detail = updateAdminChatSession(sessionId, {
      markRead: body.markRead === true,
      status,
      adminNote: typeof body.adminNote === 'string' ? body.adminNote : undefined,
      detectedLang: typeof body.detectedLang === 'string' ? body.detectedLang : undefined,
    });

    if (!detail) {
      return NextResponse.json({ ok: false, error: '상담방을 찾을 수 없습니다.' }, { status: 404 });
    }

    const list = listAdminChatSessions();
    return NextResponse.json({
      ok: true,
      detail,
      totalUnread: list.totalUnread,
    });
  } catch {
    return NextResponse.json({ ok: false, error: '업데이트에 실패했습니다.' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!verifyChatAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: '관리자 PIN 인증이 필요합니다.' }, { status: 401 });
  }

  const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim() || '';
  if (!sessionId) {
    return NextResponse.json({ ok: false, error: '삭제할 상담방 ID가 필요합니다.' }, { status: 400 });
  }

  const removed = deleteAdminChatSession(sessionId);
  if (!removed) {
    return NextResponse.json({ ok: false, error: '상담방을 찾을 수 없습니다.' }, { status: 404 });
  }

  const list = listAdminChatSessions();
  return NextResponse.json({
    ok: true,
    totalUnread: list.totalUnread,
  });
}
