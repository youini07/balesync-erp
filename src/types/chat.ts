/**
 * 온누리LD무역 (Onnuri LD Trading) — 홈페이지 실시간 상담 채팅 & 양방향 자동 번역 공통 타입
 *
 * [설계 의도]
 * 1. 바이어의 실제 메시지 언어를 자동 감지(`detectedLang`)해 상담방에 반영하고,
 *    사무실 한국어 답장 시 해당 언어로 자동 번역해 전송합니다.
 * 2. 원본(`text`)과 번역문(`translatedText`)을 메시지에 함께 영속 저장해
 *    바이어 채팅창과 ERP 상담실 모두에서 원본과 번역을 동시에 표시합니다.
 */

export type ChatSender = 'VISITOR' | 'ADMIN' | 'SYSTEM';

export type ChatSessionStatus = 'OPEN' | 'CLOSED';

export type TranslationProvider = 'gemini' | 'google-gtx' | 'mymemory' | 'same-lang' | 'none';

export interface ChatMessage {
  id: string;
  sender: ChatSender;
  senderName: string;
  /** 실제 입력된 원본 메시지 */
  text: string;
  /** 원문의 감지(또는 지정) ISO 언어 코드 (예: 'ko', 'en', 'es', 'th', 'id', 'vi', 'ar') */
  originalLang: string;
  /** 상대방 언어로 자동 번역된 텍스트 (동일 언어이거나 실패 시 null) */
  translatedText: string | null;
  /** 번역 대상 언어 코드 (바이어→사무실은 'ko', 사무실→바이어는 바이어 감지 언어) */
  translatedLang: string | null;
  /** 사용된 번역 엔진 */
  translationProvider: TranslationProvider;
  /** 선택 첨부 이미지 Data URL (JPEG/PNG/WebP ≤400KB) */
  imageDataUrl?: string | null;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  /** 바이어 본인 인증용 32바이트 보안 토큰 (타인 열람 원천 차단; 관리자 목록 요약엔 미노출) */
  visitorToken: string;
  /** 표시용 짧은 접수번호 (예: CHAT-1212-4821) */
  refNo: string;
  visitorName: string;
  visitorContact?: string;
  visitorCompany?: string;
  /** 접속 시 감지된 국가 코드 (예: 'TH', 'CL', 'KR') */
  countryCode?: string | null;
  /** 홈페이지 접속 시 UI 언어 ('ko' | 'en' | 'es' | 'th') */
  initialUiLang: string;
  /**
   * 바이어의 실제 메시지에서 자동 감지된 최신 언어 코드
   * (예: 영어 화면으로 들어왔더라도 태국어로 입력하면 'th'로 자동 갱신)
   */
  detectedLang: string;
  /** 카탈로그에서 선택한 관심 품목 코드 */
  selectedCodes: string[];
  status: ChatSessionStatus;
  /** 사무실에서 아직 읽지 않은 바이어 메시지 수 */
  unreadByAdmin: number;
  /** 바이어가 아직 읽지 않은 사무실 답장 수 */
  unreadByVisitor: number;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  messages: ChatMessage[];
}

/** 관리자 목록·알림용 경량 요약 (visitorToken 제외) */
export interface AdminChatSessionSummary {
  id: string;
  refNo: string;
  visitorName: string;
  visitorContact?: string;
  visitorCompany?: string;
  countryCode?: string | null;
  initialUiLang: string;
  detectedLang: string;
  selectedCodes: string[];
  status: ChatSessionStatus;
  unreadByAdmin: number;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  messageCount: number;
  lastMessage: ChatMessage | null;
}

/** 관리자 상세 조회용 (visitorToken 제외) */
export interface AdminChatSessionDetail extends Omit<ChatSession, 'visitorToken'> {}

/** 바이어 클라이언트용 세션 응답 */
export interface VisitorChatSessionView {
  id: string;
  refNo: string;
  visitorName: string;
  visitorContact?: string;
  detectedLang: string;
  status: ChatSessionStatus;
  unreadByVisitor: number;
  messages: ChatMessage[];
  updatedAt: string;
}

/** SSE 실시간 이벤트 페이로드 */
export type ChatSseEvent =
  | {
      type: 'new_message';
      sessionId: string;
      message: ChatMessage;
      summary: AdminChatSessionSummary;
    }
  | {
      type: 'session_updated';
      sessionId: string;
      summary: AdminChatSessionSummary;
    }
  | {
      type: 'session_deleted';
      sessionId: string;
    };

/** 주요 ISO 언어 코드 → 한글(원어) 표시 매핑 */
export const CHAT_LANG_LABELS: Record<
  string,
  { ko: string; native: string; flag: string }
> = {
  ko: { ko: '한국어', native: '한국어', flag: '🇰🇷' },
  en: { ko: '영어', native: 'English', flag: '🇺🇸' },
  th: { ko: '태국어', native: 'ไทย', flag: '🇹🇭' },
  es: { ko: '스페인어', native: 'Español', flag: '🇪🇸' },
  id: { ko: '인도네시아어', native: 'Indonesia', flag: '🇮🇩' },
  vi: { ko: '베트남어', native: 'Tiếng Việt', flag: '🇻🇳' },
  km: { ko: '캄보디아어', native: 'ខ្មែរ', flag: '🇰🇭' },
  tl: { ko: '필리핀어', native: 'Tagalog', flag: '🇵🇭' },
  ms: { ko: '말레이어', native: 'Melayu', flag: '🇲🇾' },
  ar: { ko: '아랍어', native: 'العربية', flag: '🇦🇪' },
  fr: { ko: '프랑스어', native: 'Français', flag: '🇫🇷' },
  pt: { ko: '포르투갈어', native: 'Português', flag: '🇧🇷' },
  ru: { ko: '러시아어', native: 'Русский', flag: '🇷🇺' },
  ja: { ko: '일본어', native: '日本語', flag: '🇯🇵' },
  zh: { ko: '중국어', native: '中文', flag: '🇨🇳' },
  'zh-CN': { ko: '중국어(간체)', native: '简体中文', flag: '🇨🇳' },
  'zh-TW': { ko: '중국어(번체)', native: '繁體中文', flag: '🇹🇼' },
  ur: { ko: '우르두어', native: 'اردو', flag: '🇵🇰' },
  bn: { ko: '벵골어', native: 'বাংলা', flag: '🇧🇩' },
  sw: { ko: '스와힐리어', native: 'Kiswahili', flag: '🇰🇪' },
};

export function formatChatLangLabel(code: string | null | undefined): string {
  const c = (code || 'en').trim();
  const hit = CHAT_LANG_LABELS[c] || CHAT_LANG_LABELS[c.toLowerCase()] || CHAT_LANG_LABELS[c.split('-')[0].toLowerCase()];
  if (hit) return `${hit.flag} ${hit.ko} (${c.toUpperCase()})`;
  return `🌐 ${c.toUpperCase()}`;
}
