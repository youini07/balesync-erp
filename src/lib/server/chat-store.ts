import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import { getServerSnapshot } from '@/lib/server/lan-state-hub';
import { translateChatText } from '@/lib/server/translate-service';
import type {
  AdminChatSessionDetail,
  AdminChatSessionSummary,
  ChatMessage,
  ChatSession,
  ChatSessionStatus,
  ChatSseEvent,
  VisitorChatSessionView,
} from '@/types/chat';
import { formatChatLangLabel } from '@/types/chat';

/**
 * 온누리LD무역 (Onnuri LD Trading) — 홈페이지 실시간 상담 채팅 영속 저장소 & 전용 SSE 허브
 *
 * [설계 의도]
 * 1. 사내 재고 수불 원장(.balesync-data.json)과 완전히 분리된 `${BALESYNC_DATA_DIR}/.balesync-chats.json`에
 *    원자적 쓰기로 보관하여, 외부 방문자 채팅이 ERP 원장 버전을 건드리지 않도록 격리합니다.
 * 2. 각 상담방마다 32바이트 `visitorToken`을 발급해 바이어가 타인의 상담 내용을 열람할 수 없도록 보호합니다.
 * 3. 바이어가 메시지를 보내면 실제 언어를 자동 감지(`detectedLang`)해 한국어로 번역 저장하고,
 *    사무실이 한국어로 답장하면 `detectedLang`으로 자동 번역 저장한 뒤 전용 SSE로 0.1초 만에 전파합니다.
 * 4. 선택적으로 `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID` 또는 `CHAT_WEBHOOK_URL`이 설정되어 있으면
 *    사무실 PC가 꺼져 있을 때도 사장님 스마트폰으로 번역된 알림을 즉시 발송합니다.
 */

const MAX_STORED_SESSIONS = 300;
const MAX_MESSAGES_PER_SESSION = 200;
const MAX_IMAGE_DATA_URL_LEN = 560_000; // Base64 JPEG ~400KB 상한

type AdminListener = (event: ChatSseEvent) => void;
type VisitorListener = (event: ChatSseEvent) => void;

interface GlobalChatHub {
  sessions: ChatSession[];
  loadedFromDir: string;
  adminListeners: Set<AdminListener>;
  visitorListeners: Map<string, Set<VisitorListener>>;
}

declare global {
  // eslint-disable-next-line no-var
  var __balesyncChatHub: GlobalChatHub | undefined;
}

function getDataDir(): string {
  return process.env.BALESYNC_DATA_DIR?.trim() || process.cwd();
}

function getChatsFilePath(): string {
  return path.join(getDataDir(), '.balesync-chats.json');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a, 'utf8').digest();
  const db = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(da, db);
}

/** 관리자(OWNER 또는 STAFF) PIN 서버 검증 */
export function verifyChatAdminPin(suppliedPin: string | null | undefined): boolean {
  const pin = (suppliedPin || '').trim();
  if (!pin) return false;
  const snap = getServerSnapshot();
  const ownerPin = snap.organization?.security_pin?.trim() || '1234';
  const staffPin = snap.organization?.staff_pin?.trim() || '0000';
  return timingSafeEqualStr(pin, ownerPin) || timingSafeEqualStr(pin, staffPin);
}

export function verifyChatAdminRequest(req: NextRequest): boolean {
  const headerPin = req.headers.get('x-admin-pin');
  if (headerPin) return verifyChatAdminPin(headerPin);
  return false;
}

function readSessionsFromDisk(): ChatSession[] {
  try {
    const filePath = getChatsFilePath();
    if (!fs.existsSync(filePath)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is ChatSession =>
        Boolean(s) &&
        typeof s === 'object' &&
        typeof (s as ChatSession).id === 'string' &&
        typeof (s as ChatSession).visitorToken === 'string' &&
        Array.isArray((s as ChatSession).messages)
    );
  } catch {
    return [];
  }
}

function writeSessionsToDisk(sessions: ChatSession[]): void {
  try {
    const dir = getDataDir();
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const target = getChatsFilePath();
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(sessions, null, 2), 'utf8');
    fs.renameSync(tmp, target);
  } catch {
    // 읽기 전용 환경에서는 메모리 상태만 유지
  }
}

function getHub(): GlobalChatHub {
  const currentDir = getDataDir();
  if (!globalThis.__balesyncChatHub || globalThis.__balesyncChatHub.loadedFromDir !== currentDir) {
    globalThis.__balesyncChatHub = {
      sessions: readSessionsFromDisk(),
      loadedFromDir: currentDir,
      adminListeners: new Set<AdminListener>(),
      visitorListeners: new Map<string, Set<VisitorListener>>(),
    };
  }
  return globalThis.__balesyncChatHub;
}

function makeChatRefNo(): string {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const rnd = String(1000 + Math.floor(Math.random() * 9000));
  return `CHAT-${mm}${dd}-${rnd}`;
}

export function toAdminSummary(s: ChatSession): AdminChatSessionSummary {
  return {
    id: s.id,
    refNo: s.refNo,
    visitorName: s.visitorName,
    visitorContact: s.visitorContact,
    visitorCompany: s.visitorCompany,
    countryCode: s.countryCode,
    initialUiLang: s.initialUiLang,
    detectedLang: s.detectedLang,
    selectedCodes: s.selectedCodes,
    status: s.status,
    unreadByAdmin: s.unreadByAdmin,
    adminNote: s.adminNote,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    lastMessageAt: s.lastMessageAt,
    messageCount: s.messages.length,
    lastMessage: s.messages.length > 0 ? s.messages[s.messages.length - 1] : null,
  };
}

export function toAdminDetail(s: ChatSession): AdminChatSessionDetail {
  const { visitorToken: _omit, ...rest } = s;
  void _omit;
  return rest;
}

export function toVisitorView(s: ChatSession): VisitorChatSessionView {
  return {
    id: s.id,
    refNo: s.refNo,
    visitorName: s.visitorName,
    visitorContact: s.visitorContact,
    detectedLang: s.detectedLang,
    status: s.status,
    unreadByVisitor: s.unreadByVisitor,
    messages: s.messages,
    updatedAt: s.updatedAt,
  };
}

function broadcastEvent(event: ChatSseEvent): void {
  const hub = getHub();

  // 모든 접속 중인 ERP 관리자에게 즉시 브로드캐스트
  hub.adminListeners.forEach((fn) => {
    try {
      fn(event);
    } catch {
      // 끊어진 스트림 무시
    }
  });

  // 해당 상담방의 바이어에게만 격리 브로드캐스트
  const vSet = hub.visitorListeners.get(event.sessionId);
  if (vSet) {
    vSet.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // 끊어진 스트림 무시
      }
    });
  }
}

export function subscribeAdminChatEvents(listener: AdminListener): () => void {
  const hub = getHub();
  hub.adminListeners.add(listener);
  return () => {
    hub.adminListeners.delete(listener);
  };
}

export function subscribeVisitorChatEvents(
  sessionId: string,
  listener: VisitorListener
): () => void {
  const hub = getHub();
  let set = hub.visitorListeners.get(sessionId);
  if (!set) {
    set = new Set<VisitorListener>();
    hub.visitorListeners.set(sessionId, set);
  }
  set.add(listener);
  return () => {
    const cur = hub.visitorListeners.get(sessionId);
    if (!cur) return;
    cur.delete(listener);
    if (cur.size === 0) {
      hub.visitorListeners.delete(sessionId);
    }
  };
}

/** 안전한 이미지 Data URL 검증 (JPEG/PNG/WebP, ≤400KB) */
export function sanitizeImageDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_DATA_URL_LEN) return null;
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * 선택 외부 스마트폰 알림 발송 (Telegram 봇 / Discord·Slack 웹훅)
 * - 사무실 PC가 꺼진 퇴근 후·주말에도 바이어 채팅을 1초 만에 스마트폰으로 받아볼 수 있습니다.
 * - 환경변수가 없으면 조용히 건너뛰며, 실패해도 채팅 흐름을 절대 막지 않습니다.
 */
async function dispatchExternalChatAlert(session: ChatSession, msg: ChatMessage): Promise<void> {
  const langLabel = formatChatLangLabel(msg.originalLang || session.detectedLang);
  const translatedLine = msg.translatedText
    ? `🇰🇷 번역: ${msg.translatedText}\n💬 원문: ${msg.text}`
    : `💬 내용: ${msg.text}`;
  const codesLine =
    session.selectedCodes.length > 0
      ? `\n📦 관심코드: ${session.selectedCodes.slice(0, 8).join(', ')}`
      : '';
  const contactLine = session.visitorContact ? `\n📞 연락처: ${session.visitorContact}` : '';
  const imgLine = msg.imageDataUrl ? '\n🖼️ [바이어가 사진을 첨부했습니다]' : '';
  const alertText =
    `🔔 [온누리LD무역 실시간 채팅]\n` +
    `방번호: ${session.refNo} · ${session.visitorName} (${langLabel})\n` +
    `${translatedLine}${imgLine}${contactLine}${codesLine}\n` +
    `👉 바로 답변: https://www.onnurild.com/admin/chat?session=${session.id}`;

  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (tgToken && tgChatId) {
    try {
      await fetch(`https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          chat_id: tgChatId,
          text: alertText,
          disable_web_page_preview: true,
        }),
      });
    } catch {
      // 외부 푸시 실패는 채팅 본 흐름에 영향 주지 않음
    }
  }

  const webhookUrl = (process.env.CHAT_WEBHOOK_URL || '').trim();
  if (webhookUrl && /^https:\/\//i.test(webhookUrl)) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          content: alertText, // Discord 호환
          text: alertText, // Slack 호환
        }),
      });
    } catch {
      // 무시
    }
  }
}

/** 백업용 전체 세션 원시 배열 반환 */
export function listAllChatSessionsRaw(): ChatSession[] {
  return [...getHub().sessions];
}

/** 백업 복원 시 채팅 세션 전체 안전 교체 */
export function replaceAllChatSessions(rows: unknown[]): ChatSession[] {
  const sanitized = rows
    .filter(
      (s): s is ChatSession =>
        Boolean(s) &&
        typeof s === 'object' &&
        typeof (s as ChatSession).id === 'string' &&
        typeof (s as ChatSession).visitorToken === 'string' &&
        Array.isArray((s as ChatSession).messages)
    )
    .slice(0, MAX_STORED_SESSIONS);

  const hub = getHub();
  hub.sessions = sanitized;
  writeSessionsToDisk(sanitized);
  return sanitized;
}

/** 관리자용: 미읽음 총건수 및 상담방 요약 목록 조회 */
export function listAdminChatSessions(): {
  sessions: AdminChatSessionSummary[];
  totalUnread: number;
  openCount: number;
} {
  const hub = getHub();
  const sorted = [...hub.sessions].sort((a, b) =>
    b.lastMessageAt.localeCompare(a.lastMessageAt)
  );
  let totalUnread = 0;
  let openCount = 0;
  for (const s of sorted) {
    totalUnread += s.unreadByAdmin;
    if (s.status === 'OPEN') openCount += 1;
  }
  return {
    sessions: sorted.map(toAdminSummary),
    totalUnread,
    openCount,
  };
}

export function getAdminChatSessionById(sessionId: string): AdminChatSessionDetail | null {
  const hit = getHub().sessions.find((s) => s.id === sessionId);
  return hit ? toAdminDetail(hit) : null;
}

/**
 * PIN 인증된 관리자 전용: 특정 상담방의 기기 간 이어하기 URL 해시(`#chat_resume=<id>.<token>`) 생성
 * - 평소 상담방 목록·상세·SSE 응답에는 `visitorToken`을 노출하지 않고,
 *   사장님이 명시적으로 '이어하기 링크 복사'를 눌렀을 때만 단건 반환합니다.
 */
export function getAdminChatResumeHash(sessionId: string): {
  refNo: string;
  resumeHash: string;
} | null {
  const hit = getHub().sessions.find((s) => s.id === sessionId);
  if (!hit) return null;
  return {
    refNo: hit.refNo,
    resumeHash: `#chat_resume=${encodeURIComponent(`${hit.id}.${hit.visitorToken}`)}`,
  };
}

/** 바이어 토큰 검증 후 세션 반환 */
export function verifyVisitorSession(
  sessionId: string,
  visitorToken: string
): ChatSession | null {
  if (!sessionId || !visitorToken) return null;
  const hit = getHub().sessions.find((s) => s.id === sessionId);
  if (!hit) return null;
  if (!timingSafeEqualStr(hit.visitorToken, visitorToken)) return null;
  return hit;
}

/** 신규 바이어 상담 세션 생성 */
export function createVisitorChatSession(params: {
  visitorName?: string;
  visitorContact?: string;
  visitorCompany?: string;
  countryCode?: string | null;
  uiLang?: string;
  selectedCodes?: string[];
}): ChatSession {
  const hub = getHub();
  const nowIso = new Date().toISOString();
  const uiLang = (params.uiLang || 'ko').trim().toLowerCase().slice(0, 8) || 'ko';
  const defaultName =
    uiLang === 'th'
      ? 'ผู้ซื้อจากเว็บไซต์'
      : uiLang === 'es'
        ? 'Comprador Web'
        : uiLang === 'en'
          ? 'Website Buyer'
          : '홈페이지 방문자';

  const session: ChatSession = {
    id: `chat_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    visitorToken: crypto.randomBytes(24).toString('hex'),
    refNo: makeChatRefNo(),
    visitorName: (params.visitorName || '').trim().slice(0, 60) || defaultName,
    ...(params.visitorContact?.trim()
      ? { visitorContact: params.visitorContact.trim().slice(0, 100) }
      : {}),
    ...(params.visitorCompany?.trim()
      ? { visitorCompany: params.visitorCompany.trim().slice(0, 80) }
      : {}),
    countryCode: params.countryCode || null,
    initialUiLang: uiLang,
    detectedLang: uiLang,
    selectedCodes: (params.selectedCodes || []).slice(0, 30),
    status: 'OPEN',
    unreadByAdmin: 0,
    unreadByVisitor: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
    lastMessageAt: nowIso,
    messages: [],
  };

  hub.sessions = [session, ...hub.sessions].slice(0, MAX_STORED_SESSIONS);
  writeSessionsToDisk(hub.sessions);
  return session;
}

/** 바이어 프로필/관심 품목 갱신 및 바이어 읽음 처리 */
export function updateVisitorSessionProfile(params: {
  sessionId: string;
  visitorToken: string;
  visitorName?: string;
  visitorContact?: string;
  selectedCodes?: string[];
  markReadByVisitor?: boolean;
}): ChatSession | null {
  const session = verifyVisitorSession(params.sessionId, params.visitorToken);
  if (!session) return null;

  let changed = false;
  if (params.visitorName?.trim()) {
    session.visitorName = params.visitorName.trim().slice(0, 60);
    changed = true;
  }
  if (params.visitorContact !== undefined) {
    session.visitorContact = params.visitorContact.trim().slice(0, 100) || undefined;
    changed = true;
  }
  if (Array.isArray(params.selectedCodes)) {
    session.selectedCodes = params.selectedCodes.slice(0, 30);
    changed = true;
  }
  if (params.markReadByVisitor && session.unreadByVisitor > 0) {
    session.unreadByVisitor = 0;
    changed = true;
  }

  if (changed) {
    session.updatedAt = new Date().toISOString();
    writeSessionsToDisk(getHub().sessions);
    broadcastEvent({
      type: 'session_updated',
      sessionId: session.id,
      summary: toAdminSummary(session),
    });
  }
  return session;
}

/**
 * 바이어 메시지 수신:
 * 1) 실제 메시지의 언어를 자동 감지(`detectedLang`)하고 한국어(`ko`)로 자동 번역
 * 2) 세션의 `detectedLang`을 최신 감지 언어로 자동 업데이트(이후 사무실 답장 시 해당 언어로 자동 번역!)
 * 3) 원본 + 번역문 동시 저장 후 SSE 브로드캐스트 + 선택 외부 푸시 발송
 */
export async function appendVisitorMessage(params: {
  sessionId: string;
  visitorToken: string;
  text: string;
  imageDataUrl?: string | null;
  visitorName?: string;
  visitorContact?: string;
  selectedCodes?: string[];
}): Promise<{ session: ChatSession; message: ChatMessage } | null> {
  const session = verifyVisitorSession(params.sessionId, params.visitorToken);
  if (!session) return null;

  const cleanText = params.text.trim().slice(0, 1000);
  const safeImage = sanitizeImageDataUrl(params.imageDataUrl);
  if (!cleanText && !safeImage) return null;

  if (params.visitorName?.trim()) {
    session.visitorName = params.visitorName.trim().slice(0, 60);
  }
  if (params.visitorContact?.trim()) {
    session.visitorContact = params.visitorContact.trim().slice(0, 100);
  }
  if (Array.isArray(params.selectedCodes) && params.selectedCodes.length > 0) {
    session.selectedCodes = Array.from(
      new Set([...session.selectedCodes, ...params.selectedCodes])
    ).slice(0, 30);
  }

  const tr = cleanText
    ? await translateChatText({
        text: cleanText,
        targetLang: 'ko',
        hintLang: session.detectedLang || session.initialUiLang,
      })
    : {
        detectedLang: session.detectedLang || session.initialUiLang || 'en',
        translatedText: null,
        targetLang: 'ko',
        provider: 'same-lang' as const,
      };

  // 숫자·이모지·사진만 보낸 경우가 아니면 실제 감지된 바이어 언어를 방의 기본 응답 언어로 자동 반영
  if (cleanText && tr.detectedLang && tr.detectedLang !== 'auto') {
    const hasLetters = /[a-zA-Z\u00C0-\u024F\u0E00-\u0E7F\uAC00-\uD7A3\u0600-\u06FF\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF\u1780-\u17FF]/.test(
      cleanText
    );
    if (hasLetters) {
      session.detectedLang = tr.detectedLang;
    }
  }

  const nowIso = new Date().toISOString();
  const message: ChatMessage = {
    id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    sender: 'VISITOR',
    senderName: session.visitorName,
    text: cleanText || '(사진 첨부)',
    originalLang: tr.detectedLang || session.detectedLang || 'en',
    translatedText: tr.translatedText,
    translatedLang: tr.translatedText ? 'ko' : null,
    translationProvider: tr.provider,
    ...(safeImage ? { imageDataUrl: safeImage } : {}),
    createdAt: nowIso,
  };

  session.messages = [...session.messages, message].slice(-MAX_MESSAGES_PER_SESSION);
  session.status = 'OPEN';
  session.unreadByAdmin += 1;
  session.unreadByVisitor = 0;
  session.updatedAt = nowIso;
  session.lastMessageAt = nowIso;

  writeSessionsToDisk(getHub().sessions);

  broadcastEvent({
    type: 'new_message',
    sessionId: session.id,
    message,
    summary: toAdminSummary(session),
  });

  // 퇴근 후 스마트폰 푸시(Telegram/Webhook)는 응답 지연을 주지 않도록 비동기 실행
  void dispatchExternalChatAlert(session, message);

  return { session, message };
}

/**
 * 사무실(관리자) 답장 전송:
 * - autoTranslate=true(기본)이면 세션의 자동 감지 언어(`session.detectedLang`) 또는 지정 대상 언어로 자동 번역
 * - 원본(한국어)과 번역문(상대방 언어)을 함께 저장·전송하여 양쪽 모두에서 동시 표시
 */
export async function appendAdminReply(params: {
  sessionId: string;
  text: string;
  senderName?: string;
  autoTranslate?: boolean;
  targetLangOverride?: string;
  imageDataUrl?: string | null;
}): Promise<{ session: ChatSession; message: ChatMessage } | null> {
  const session = getHub().sessions.find((s) => s.id === params.sessionId);
  if (!session) return null;

  const cleanText = params.text.trim().slice(0, 1000);
  const safeImage = sanitizeImageDataUrl(params.imageDataUrl);
  if (!cleanText && !safeImage) return null;

  const targetLang = (params.targetLangOverride || session.detectedLang || session.initialUiLang || 'en')
    .trim();
  const shouldTranslate = params.autoTranslate !== false && Boolean(cleanText);

  const tr = shouldTranslate
    ? await translateChatText({
        text: cleanText,
        targetLang,
        sourceLang: 'auto',
        hintLang: 'ko',
      })
    : {
        detectedLang: 'ko',
        translatedText: null,
        targetLang,
        provider: 'same-lang' as const,
      };

  const nowIso = new Date().toISOString();
  const message: ChatMessage = {
    id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    sender: 'ADMIN',
    senderName: (params.senderName || '온누리LD무역 (Onnuri LD)').trim().slice(0, 60),
    text: cleanText || '(사진 첨부)',
    originalLang: tr.detectedLang || 'ko',
    translatedText: tr.translatedText,
    translatedLang: tr.translatedText ? tr.targetLang : null,
    translationProvider: tr.provider,
    ...(safeImage ? { imageDataUrl: safeImage } : {}),
    createdAt: nowIso,
  };

  session.messages = [...session.messages, message].slice(-MAX_MESSAGES_PER_SESSION);
  session.unreadByAdmin = 0;
  session.unreadByVisitor += 1;
  session.updatedAt = nowIso;
  session.lastMessageAt = nowIso;

  writeSessionsToDisk(getHub().sessions);

  broadcastEvent({
    type: 'new_message',
    sessionId: session.id,
    message,
    summary: toAdminSummary(session),
  });

  return { session, message };
}

/** 특정 메시지 재번역 (일시 번역 실패 또는 대상 언어 변경 후 재시도용) */
export async function retranslateChatMessage(params: {
  sessionId: string;
  messageId: string;
  targetLang?: string;
}): Promise<{ session: ChatSession; message: ChatMessage } | null> {
  const session = getHub().sessions.find((s) => s.id === params.sessionId);
  if (!session) return null;
  const msg = session.messages.find((m) => m.id === params.messageId);
  if (!msg) return null;

  const target =
    params.targetLang?.trim() ||
    (msg.sender === 'VISITOR' ? 'ko' : session.detectedLang || 'en');

  const tr = await translateChatText({
    text: msg.text,
    targetLang: target,
    hintLang: msg.originalLang,
  });

  msg.originalLang = tr.detectedLang || msg.originalLang;
  msg.translatedText = tr.translatedText;
  msg.translatedLang = tr.translatedText ? tr.targetLang : null;
  msg.translationProvider = tr.provider;
  if (msg.sender === 'VISITOR' && tr.detectedLang && tr.detectedLang !== 'auto') {
    session.detectedLang = tr.detectedLang;
  }
  session.updatedAt = new Date().toISOString();

  writeSessionsToDisk(getHub().sessions);
  broadcastEvent({
    type: 'session_updated',
    sessionId: session.id,
    summary: toAdminSummary(session),
  });

  return { session, message: msg };
}

/** 관리자용 상담방 메타 수정 (읽음 처리, 상태 OPEN/CLOSED, 메모, 감지 언어 수동 보정) */
export function updateAdminChatSession(
  sessionId: string,
  patch: {
    markRead?: boolean;
    status?: ChatSessionStatus;
    adminNote?: string;
    detectedLang?: string;
  }
): AdminChatSessionDetail | null {
  const session = getHub().sessions.find((s) => s.id === sessionId);
  if (!session) return null;

  if (patch.markRead) session.unreadByAdmin = 0;
  if (patch.status) session.status = patch.status;
  if (patch.adminNote !== undefined) session.adminNote = patch.adminNote.slice(0, 600);
  if (patch.detectedLang?.trim()) {
    session.detectedLang = patch.detectedLang.trim().slice(0, 10);
  }
  session.updatedAt = new Date().toISOString();

  writeSessionsToDisk(getHub().sessions);
  broadcastEvent({
    type: 'session_updated',
    sessionId: session.id,
    summary: toAdminSummary(session),
  });

  return toAdminDetail(session);
}

/** 관리자용 모든 미읽음 상담방 일괄 읽음 처리 */
export function markAllChatsReadByAdmin(): number {
  const hub = getHub();
  let updated = 0;
  const nowIso = new Date().toISOString();
  for (const s of hub.sessions) {
    if (s.unreadByAdmin > 0) {
      s.unreadByAdmin = 0;
      s.updatedAt = nowIso;
      updated += 1;
      broadcastEvent({
        type: 'session_updated',
        sessionId: s.id,
        summary: toAdminSummary(s),
      });
    }
  }
  if (updated > 0) {
    writeSessionsToDisk(hub.sessions);
  }
  return updated;
}

/** 관리자용 상담방 삭제 */
export function deleteAdminChatSession(sessionId: string): boolean {
  const hub = getHub();
  const prevLen = hub.sessions.length;
  hub.sessions = hub.sessions.filter((s) => s.id !== sessionId);
  if (hub.sessions.length === prevLen) return false;
  writeSessionsToDisk(hub.sessions);
  broadcastEvent({ type: 'session_deleted', sessionId });
  return true;
}
