import { NextRequest, NextResponse } from 'next/server';
import { getServerSnapshot } from '@/lib/server/lan-state-hub';
import {
  countNewInquiries,
  createInquiry,
  deleteInquiry,
  listInquiries,
  updateInquiry,
  type InquiryLang,
  type InquiryStatus,
  type InquiryType,
} from '@/lib/server/inquiry-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * 단순 메모리 기반 IP 빈도 제한 (10분당 최대 10건)
 * - 공개 문의 폼 스팸 도배를 1차 차단합니다.
 */
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  return false;
}

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'local';
}

/**
 * 관리자(OWNER 또는 STAFF) PIN 서버 검증
 * - 외부 방문자가 타인의 바이어 연락처/문의 내용을 열람·삭제하지 못하도록 보호합니다.
 */
function verifyAdminHeaderPin(req: NextRequest): boolean {
  const supplied = req.headers.get('x-admin-pin')?.trim() ?? '';
  if (!supplied) return false;
  const snap = getServerSnapshot();
  const ownerPin = snap.organization?.security_pin?.trim() || '1234';
  const staffPin = snap.organization?.staff_pin?.trim() || '0000';
  return supplied === ownerPin || supplied === staffPin;
}

function clampText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

/** 공개 홈페이지 문의 접수 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { ok: false, error: '잠시 후 다시 시도해 주세요. (Too many requests)' },
        { status: 429 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;

    // 스팸 봇 차단용 숨김 허니팟 필드: 값이 채워져 있으면 저장하지 않고 성공 응답
    if (typeof body.website_hp === 'string' && body.website_hp.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        refNo: 'INQ-RECEIVED',
      });
    }

    const rawType = clampText(body.type, 16).toUpperCase();
    const type: InquiryType =
      rawType === 'SUPPLY' || rawType === 'VISIT' ? rawType : 'EXPORT';

    const name = clampText(body.name, 80);
    const company = clampText(body.company, 100);
    const contact = clampText(body.contact, 120);
    const region = clampText(body.region, 100);
    const optionTag = clampText(body.optionTag, 80);
    const message = clampText(body.message, 1500);
    const rawLang = clampText(body.lang, 8).toLowerCase();
    const lang: InquiryLang =
      rawLang === 'en' || rawLang === 'es' || rawLang === 'th' ? rawLang : 'ko';

    const errContact: Record<InquiryLang, string> = {
      ko: '연락처(이메일·전화번호·WhatsApp)를 입력해 주세요.',
      en: 'Please provide an email, phone, or WhatsApp contact.',
      es: 'Por favor ingrese un correo, teléfono o WhatsApp de contacto.',
      th: 'กรุณาระบุอีเมล โทรศัพท์ หรือ WhatsApp สำหรับติดต่อกลับ',
    };
    const errMessage: Record<InquiryLang, string> = {
      ko: '문의 내용을 입력해 주세요.',
      en: 'Please enter your inquiry message.',
      es: 'Por favor escriba el mensaje de su consulta.',
      th: 'กรุณากรอกรายละเอียดคำถามของคุณ',
    };
    const defaultVisitor: Record<InquiryLang, string> = {
      ko: '홈페이지 방문자',
      en: 'Website Visitor',
      es: 'Visitante Web',
      th: 'ผู้เยี่ยมชมเว็บไซต์',
    };

    const selectedCodes = Array.isArray(body.selectedCodes)
      ? body.selectedCodes
          .filter((c): c is string => typeof c === 'string')
          .map((c) => c.trim().slice(0, 24))
          .filter(Boolean)
          .slice(0, 40)
      : [];

    if (!contact || contact.length < 3) {
      return NextResponse.json({ ok: false, error: errContact[lang] }, { status: 400 });
    }

    if (!message || message.length < 2) {
      return NextResponse.json({ ok: false, error: errMessage[lang] }, { status: 400 });
    }

    const saved = createInquiry({
      type,
      name: name || company || defaultVisitor[lang],
      ...(company ? { company } : {}),
      contact,
      ...(region ? { region } : {}),
      ...(optionTag ? { optionTag } : {}),
      selectedCodes,
      message,
      lang,
    });

    return NextResponse.json({
      ok: true,
      id: saved.id,
      refNo: saved.refNo,
      createdAt: saved.createdAt,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: '요청 형식이 올바르지 않습니다. (Invalid request)' },
      { status: 400 }
    );
  }
}

/** 관리자 ERP 전용 문의 목록 / 미확인 건수 조회 */
export async function GET(req: NextRequest) {
  if (!verifyAdminHeaderPin(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const countOnly = req.nextUrl.searchParams.get('countOnly') === '1';
  if (countOnly) {
    return NextResponse.json({ ok: true, newCount: countNewInquiries() });
  }

  const inquiries = listInquiries();
  const newCount = inquiries.filter((r) => r.status === 'NEW').length;
  return NextResponse.json({ ok: true, inquiries, newCount });
}

/** 관리자 ERP 전용 문의 상태 / 내부 메모 업데이트 */
export async function PATCH(req: NextRequest) {
  if (!verifyAdminHeaderPin(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = clampText(body.id, 64);
    if (!id) {
      return NextResponse.json({ ok: false, error: 'Missing id' }, { status: 400 });
    }

    const rawStatus = typeof body.status === 'string' ? body.status.toUpperCase() : undefined;
    const status: InquiryStatus | undefined =
      rawStatus === 'NEW' || rawStatus === 'IN_PROGRESS' || rawStatus === 'DONE'
        ? rawStatus
        : undefined;

    const adminNote =
      typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 600) : undefined;

    const updated = updateInquiry(id, { status, adminNote });
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      inquiry: updated,
      newCount: countNewInquiries(),
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }
}

/** 관리자 ERP 전용 문의 삭제 */
export async function DELETE(req: NextRequest) {
  if (!verifyAdminHeaderPin(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const id = clampText(req.nextUrl.searchParams.get('id'), 64);
  if (!id) {
    return NextResponse.json({ ok: false, error: 'Missing id' }, { status: 400 });
  }

  const removed = deleteInquiry(id);
  if (!removed) {
    return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, newCount: countNewInquiries() });
}
