// Lucian UX/UI Prompt #215 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#215
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Globe2,
  ImagePlus,
  Mail,
  MessageCircle,
  Phone,
  Send,
  Smartphone,
  UserRound,
  X,
} from 'lucide-react';
import { COMPANY_PROFILE } from '@/data/company-profile';
import type { HomeLang } from '@/lib/utils/home-i18n';
import type { ChatMessage, VisitorChatSessionView } from '@/types/chat';
import './lucian-215.css';

export interface LucianLiveChatWidgetProps {
  lang: HomeLang;
  selectedCodes: string[];
  onJumpContactForm: () => void;
}

interface StoredVisitorCred {
  sessionId: string;
  visitorToken: string;
}

const CHAT_CRED_KEY = 'onnurild-live-chat-cred-v1';

interface WidgetCopy {
  openAria: string;
  closeAria: string;
  statusSub: string;
  autoTrBadge: string;
  welcome: string;
  quickChips: [string, string, string];
  placeholder: string;
  sendAria: string;
  attachAria: string;
  tabChat: string;
  tabDirect: string;
  profileBtn: string;
  namePh: string;
  contactPh: string;
  saveProfile: string;
  origLabel: string;
  trForOffice: string;
  trForYou: string;
  attachedCodes: (n: number) => string;
  directTitle: string;
  directSub: string;
  jumpForm: string;
  errSend: string;
  errImg: string;
}

const WIDGET_COPY: Record<HomeLang, WidgetCopy> = {
  ko: {
    openAria: '실시간 상담 채팅 열기',
    closeAria: '상담 채팅 닫기',
    statusSub: '가능한 빠르게 답변드리겠습니다',
    autoTrBadge: '자동 번역 ON',
    welcome:
      '안녕하세요! 온누리LD무역 수출 상담실입니다. 어떤 언어로 문의하셔도 자동으로 번역되어 실시간 답변드립니다.',
    quickChips: ['40ft HQ 견적 문의', '194종 단가표 요청', '공장 방문 예약'],
    placeholder: '문의 내용을 입력하세요...',
    sendAria: '메시지 전송',
    attachAria: '사진 첨부',
    tabChat: '실시간 채팅',
    tabDirect: 'WhatsApp · 직통',
    profileBtn: '연락처 남기기',
    namePh: '성함 / 회사명 (선택)',
    contactPh: 'WhatsApp / 전화 / 이메일 (선택)',
    saveProfile: '저장',
    origLabel: '원문',
    trForOffice: '한국어 번역',
    trForYou: '자동 번역',
    attachedCodes: (n) => `카탈로그 선택 품목 ${n}종 자동 공유`,
    directTitle: 'WhatsApp · 이메일 직통 상담',
    directSub: '실시간 채팅 외에도 아래 직통 연락처나 정식 견적 폼을 이용하실 수 있습니다.',
    jumpForm: '정식 견적 문의 폼으로 이동 →',
    errSend: '전송에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    errImg: '이미지는 5MB 이하 사진 파일만 첨부할 수 있습니다.',
  },
  en: {
    openAria: 'Open live chat',
    closeAria: 'Close live chat',
    statusSub: 'We will reply as soon as possible',
    autoTrBadge: 'Auto-Translate ON',
    welcome:
      'Hello! Welcome to Onnuri LD Trading export desk. Write in any language — messages are auto-translated both ways in real time.',
    quickChips: ['40ft HQ Quote', '194-Item Price List', 'Factory Visit'],
    placeholder: 'Ask wholesale bale prices...',
    sendAria: 'Send message',
    attachAria: 'Attach photo',
    tabChat: 'Live Chat',
    tabDirect: 'WhatsApp · Direct',
    profileBtn: 'Leave contact',
    namePh: 'Your name / Company (optional)',
    contactPh: 'WhatsApp / Email (optional)',
    saveProfile: 'Save',
    origLabel: 'Original',
    trForOffice: 'Korean Translation',
    trForYou: 'Auto-Translated',
    attachedCodes: (n) => `${n} catalog codes attached automatically`,
    directTitle: 'WhatsApp & Direct Contact',
    directSub: 'Prefer WhatsApp or a detailed container quote form? Reach our export desk directly below.',
    jumpForm: 'Go to Full Quote Form →',
    errSend: 'Failed to send. Please try again.',
    errImg: 'Please select an image file under 5MB.',
  },
  es: {
    openAria: 'Abrir chat en vivo',
    closeAria: 'Cerrar chat',
    statusSub: 'Responderemos lo antes posible',
    autoTrBadge: 'Traducción Auto',
    welcome:
      '¡Hola! Bienvenido a Onnuri LD Trading. Escriba en español o cualquier idioma: traducimos automáticamente en tiempo real.',
    quickChips: ['Cotizar 40ft HQ', 'Lista de 194 códigos', 'Visita a planta'],
    placeholder: 'Consulta precios al por mayor...',
    sendAria: 'Enviar mensaje',
    attachAria: 'Adjuntar foto',
    tabChat: 'Chat en vivo',
    tabDirect: 'WhatsApp · Directo',
    profileBtn: 'Dejar contacto',
    namePh: 'Nombre / Empresa (opcional)',
    contactPh: 'WhatsApp / Correo (opcional)',
    saveProfile: 'Guardar',
    origLabel: 'Original',
    trForOffice: 'Traducido al coreano',
    trForYou: 'Traducido',
    attachedCodes: (n) => `${n} códigos del catálogo adjuntados`,
    directTitle: 'WhatsApp y Contacto Directo',
    directSub: 'También puede escribirnos directo o enviar una solicitud detallada de contenedor.',
    jumpForm: 'Ir al formulario de cotización →',
    errSend: 'Error al enviar. Inténtelo de nuevo.',
    errImg: 'Seleccione una imagen menor a 5MB.',
  },
  th: {
    openAria: 'เปิดแชทสอบถามสด',
    closeAria: 'ปิดหน้าต่างแชท',
    statusSub: 'เราจะตอบกลับไปให้เร็วที่สุด',
    autoTrBadge: 'แปลภาษาอัตโนมัติ',
    welcome:
      'สวัสดีครับ! ยินดีต้อนรับสู่ Onnuri LD Trading พิมพ์ภาษาไทยได้เลย ระบบแปลภาษาอัตโนมัติทั้งสองฝั่งแบบเรียลไทม์ครับ',
    quickChips: ['สอบถามราคาตู้ 40ft HQ', 'ขอรายการสินค้า 194 รหัส', 'นัดเยี่ยมชมโรงงาน'],
    placeholder: 'สอบถามราคาส่ง...',
    sendAria: 'ส่งข้อความ',
    attachAria: 'แนบรูปภาพ',
    tabChat: 'แชทสด',
    tabDirect: 'WhatsApp · ติดต่อด่วน',
    profileBtn: 'ฝากช่องทางติดต่อ',
    namePh: 'ชื่อ / บริษัท (ไม่บังคับ)',
    contactPh: 'WhatsApp / LINE / อีเมล (ไม่บังคับ)',
    saveProfile: 'บันทึก',
    origLabel: 'ต้นฉบับ',
    trForOffice: 'แปลเป็นภาษาเกาหลี',
    trForYou: 'แปลอัตโนมัติ',
    attachedCodes: (n) => `แนบรหัสสินค้าจากแคตตาล็อก ${n} รายการแล้ว`,
    directTitle: 'WhatsApp และช่องทางติดต่อด่วน',
    directSub: 'ติดต่อฝ่ายส่งออกโดยตรง หรือไปที่แบบฟอร์มขอใบเสนอราคาเต็มรูปแบบด้านล่าง',
    jumpForm: 'ไปที่แบบฟอร์มขอใบเสนอราคา →',
    errSend: 'ส่งข้อความไม่สำเร็จ กรุณาลองอีกครั้ง',
    errImg: 'กรุณาเลือกไฟล์รูปภาพขนาดไม่เกิน 5MB',
  },
};

function playSoftReplyChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, now);
    osc.frequency.setValueAtTime(880, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
    setTimeout(() => void ctx.close(), 450);
  } catch {
    // 오디오 자동재생 차단 환경 무시
  }
}

/** 클라이언트 Canvas로 첨부 사진을 최대 960px JPEG로 경량 리사이즈 */
async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode failed'));
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * 온누리LD무역 홈페이지 우측 하단 실시간 번역 상담 채팅 위젯 (Lucian #215 포팅)
 * - 사내 /api/state를 전혀 호출하지 않고 전용 /api/chat/* 엔드포인트와 SSE만 사용합니다.
 * - 바이어가 입력한 원문과 번역문, 사무실의 한국어 원문과 바이어 언어 번역문을 동시에 표시합니다.
 */
export function LucianLiveChatWidget({
  lang,
  selectedCodes,
  onJumpContactForm,
}: LucianLiveChatWidgetProps) {
  const t = WIDGET_COPY[lang];
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'direct'>('chat');
  const [showProfileBar, setShowProfileBar] = useState(false);

  const [cred, setCred] = useState<StoredVisitorCred | null>(null);
  const [session, setSession] = useState<VisitorChatSessionView | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const [input, setInput] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  const [visitorName, setVisitorName] = useState('');
  const [visitorContact, setVisitorContact] = useState('');

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  // 기존 상담 세션 복구 (있을 때만 가볍게 조회, 없으면 서버 호출 0건)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHAT_CRED_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredVisitorCred>;
      if (!parsed.sessionId || !parsed.visitorToken) return;
      const saved: StoredVisitorCred = {
        sessionId: parsed.sessionId,
        visitorToken: parsed.visitorToken,
      };
      setCred(saved);

      void (async () => {
        try {
          const res = await fetch(
            `/api/chat/session?id=${encodeURIComponent(saved.sessionId)}`,
            {
              cache: 'no-store',
              headers: { 'x-visitor-token': saved.visitorToken },
            }
          );
          if (!res.ok) {
            if (res.status === 403 || res.status === 401) {
              window.localStorage.removeItem(CHAT_CRED_KEY);
              setCred(null);
            }
            return;
          }
          const data = (await res.json()) as {
            ok?: boolean;
            session?: VisitorChatSessionView;
          };
          if (data.ok && data.session) {
            setSession(data.session);
            setUnreadCount(data.session.unreadByVisitor || 0);
            if (data.session.visitorName) setVisitorName(data.session.visitorName);
            if (data.session.visitorContact) setVisitorContact(data.session.visitorContact);
          }
        } catch {
          // 오프라인 무시
        }
      })();
    } catch {
      // 스토리지 차단 환경 무시
    }
  }, []);

  // 세션이 활성화되어 있을 때만 전용 바이어 SSE 구독 (사무실 답장 실시간 수신)
  useEffect(() => {
    if (!cred) return;
    const url = `/api/chat/events?role=visitor&sessionId=${encodeURIComponent(
      cred.sessionId
    )}&token=${encodeURIComponent(cred.visitorToken)}`;
    const es = new EventSource(url);

    const onChat = (ev: MessageEvent) => {
      try {
        const payload = JSON.parse(String(ev.data)) as {
          type?: string;
          message?: ChatMessage;
          detectedLang?: string;
        };
        if (payload.type === 'new_message' && payload.message) {
          const incoming = payload.message;
          setSession((prev) => {
            if (!prev) return prev;
            if (prev.messages.some((m) => m.id === incoming.id)) return prev;
            return {
              ...prev,
              messages: [...prev.messages, incoming],
              updatedAt: incoming.createdAt,
            };
          });
          if (incoming.sender === 'ADMIN') {
            playSoftReplyChime();
            if (!openRef.current) {
              setUnreadCount((c) => c + 1);
            }
          }
        } else if (payload.type === 'session_updated' && payload.detectedLang) {
          setSession((prev) =>
            prev ? { ...prev, detectedLang: payload.detectedLang! } : prev
          );
        }
      } catch {
        // 무시
      }
    };

    es.addEventListener('chat', onChat as EventListener);
    return () => {
      es.removeEventListener('chat', onChat as EventListener);
      es.close();
    };
  }, [cred]);

  // Esc 키로 닫기 (#215 접근성)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomImg) setZoomImg(null);
        else setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, zoomImg]);

  // 메시지 추가 시 맨 아래 스크롤
  useEffect(() => {
    if (open && activeTab === 'chat') {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, activeTab, session?.messages.length, sending]);

  // 채팅창 열 때 바이어 읽음 처리
  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setUnreadCount(0);
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 260);
      if (cred) {
        void fetch('/api/chat/session', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-visitor-token': cred.visitorToken,
          },
          body: JSON.stringify({ sessionId: cred.sessionId, markRead: true }),
        }).catch(() => {});
      }
    }
  };

  const ensureSession = useCallback(async (): Promise<StoredVisitorCred | null> => {
    if (cred) return cred;
    const res = await fetch('/api/chat/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorName: visitorName.trim() || undefined,
        visitorContact: visitorContact.trim() || undefined,
        uiLang: lang,
        selectedCodes,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      visitorToken?: string;
      session?: VisitorChatSessionView;
    };
    if (!res.ok || !data.ok || !data.visitorToken || !data.session) {
      return null;
    }
    const created: StoredVisitorCred = {
      sessionId: data.session.id,
      visitorToken: data.visitorToken,
    };
    setCred(created);
    setSession(data.session);
    try {
      window.localStorage.setItem(CHAT_CRED_KEY, JSON.stringify(created));
    } catch {
      // 무시
    }
    return created;
  }, [cred, lang, selectedCodes, visitorContact, visitorName]);

  const sendMessage = useCallback(
    async (textToSend: string, imageOverride?: string | null) => {
      const clean = textToSend.trim();
      const img = imageOverride !== undefined ? imageOverride : pendingImage;
      if ((!clean && !img) || sending) return;

      setSending(true);
      setErrMsg(null);
      try {
        const activeCred = await ensureSession();
        if (!activeCred) {
          setErrMsg(t.errSend);
          return;
        }

        const res = await fetch('/api/chat/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-visitor-token': activeCred.visitorToken,
          },
          body: JSON.stringify({
            sessionId: activeCred.sessionId,
            text: clean,
            imageDataUrl: img || undefined,
            visitorName: visitorName.trim() || undefined,
            visitorContact: visitorContact.trim() || undefined,
            selectedCodes,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          session?: VisitorChatSessionView;
        };

        if (!res.ok || !data.ok || !data.session) {
          setErrMsg(data.error || t.errSend);
          return;
        }

        setSession(data.session);
        setInput('');
        setPendingImage(null);
      } catch {
        setErrMsg(t.errSend);
      } finally {
        setSending(false);
      }
    },
    [ensureSession, pendingImage, selectedCodes, sending, t.errSend, visitorContact, visitorName]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setErrMsg(t.errImg);
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPendingImage(dataUrl);
      setErrMsg(null);
    } catch {
      setErrMsg(t.errImg);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeCred = await ensureSession();
    if (!activeCred) return;
    await fetch('/api/chat/session', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-visitor-token': activeCred.visitorToken,
      },
      body: JSON.stringify({
        sessionId: activeCred.sessionId,
        visitorName: visitorName.trim(),
        visitorContact: visitorContact.trim(),
      }),
    }).catch(() => {});
    setShowProfileBar(false);
  };

  const messages = session?.messages ?? [];

  return (
    <>
      <div className={`ux u215-float ${open ? 'is-open' : ''}`}>
        {/* 펼쳐지는 실시간 상담 채팅 창 */}
        <div
          className="u215-wg"
          role="dialog"
          aria-label="Onnuri LD Trading Live Chat"
          aria-hidden={!open}
        >
          {/* 상단 헤더 */}
          <div className="u215-wh">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="u215-wh-title truncate">ONNURI LD TRADING</span>
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold shrink-0"
                  style={{
                    background: 'var(--ux-accent-soft)',
                    color: 'var(--ux-accent)',
                  }}
                >
                  <Globe2 className="w-2.5 h-2.5" />
                  {t.autoTrBadge}
                </span>
              </div>
              <div className="u215-wh-sub truncate">{t.statusSub}</div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {activeTab === 'chat' && (
                <button
                  type="button"
                  onClick={() => setShowProfileBar((v) => !v)}
                  title={t.profileBtn}
                  tabIndex={open ? 0 : -1}
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  style={{ color: showProfileBar ? 'var(--ux-accent)' : 'var(--ux-ink-3)' }}
                >
                  <UserRound className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.closeAria}
                tabIndex={open ? 0 : -1}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 선택 연락처/이름 입력 바 */}
          {activeTab === 'chat' && showProfileBar && (
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="px-3 py-2.5 border-b space-y-1.5"
              style={{
                background: 'var(--ux-surface-2)',
                borderColor: 'var(--ux-line)',
              }}
            >
              <input
                type="text"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder={t.namePh}
                className="w-full h-8 px-2.5 rounded-lg text-xs border outline-none"
                style={{
                  background: 'var(--ux-surface)',
                  borderColor: 'var(--ux-line)',
                  color: 'var(--ux-ink)',
                }}
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={visitorContact}
                  onChange={(e) => setVisitorContact(e.target.value)}
                  placeholder={t.contactPh}
                  className="flex-1 h-8 px-2.5 rounded-lg text-xs border outline-none"
                  style={{
                    background: 'var(--ux-surface)',
                    borderColor: 'var(--ux-line)',
                    color: 'var(--ux-ink)',
                  }}
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg text-xs font-bold text-white cursor-pointer"
                  style={{ background: 'var(--ux-accent)' }}
                >
                  {t.saveProfile}
                </button>
              </div>
            </form>
          )}

          {/* 탭 1: 실시간 상담 채팅 */}
          {activeTab === 'chat' ? (
            <>
              <div className="u215-ms" aria-live="polite">
                {/* 환영 인사 말풍선 */}
                <div className="u215-b ag">
                  <div>{t.welcome}</div>
                </div>

                {/* 카탈로그에서 담은 품목 코드 안내 */}
                {selectedCodes.length > 0 && (
                  <div
                    className="self-center px-2.5 py-1 rounded-full text-[10.5px] font-bold"
                    style={{
                      background: 'var(--ux-surface)',
                      color: 'var(--gold, #b8966e)',
                      border: '1px solid var(--gold-line, var(--ux-line))',
                    }}
                  >
                    {t.attachedCodes(selectedCodes.length)}: {selectedCodes.slice(0, 4).join(', ')}
                    {selectedCodes.length > 4 ? ` +${selectedCodes.length - 4}` : ''}
                  </div>
                )}

                {/* 첫 메시지 전 빠른 질문 칩 */}
                {messages.length === 0 && (
                  <div className="u215-chips">
                    {t.quickChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        tabIndex={open ? 0 : -1}
                        onClick={() => void sendMessage(chip)}
                        className="u215-chip"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {/* 실제 대화 내역 — 원본과 번역문 동시 표시 */}
                {messages.map((msg) => {
                  const isVisitor = msg.sender === 'VISITOR';
                  const hasTranslation =
                    Boolean(msg.translatedText) &&
                    msg.translatedText!.trim() !== msg.text.trim();

                  // 사무실 답장(ADMIN)은 바이어 언어 번역문을 위에 크게 + 한국어 원문을 아래에 동시 표시
                  // 바이어 메시지(VISITOR)는 내가 쓴 원문을 위에 + 한국어 번역문을 아래에 동시 표시
                  const primaryText =
                    !isVisitor && hasTranslation ? msg.translatedText! : msg.text;
                  const secondaryText = hasTranslation
                    ? isVisitor
                      ? msg.translatedText!
                      : msg.text
                    : null;
                  const secondaryLabel = isVisitor
                    ? `${t.trForOffice} (KO)`
                    : `${t.origLabel} (${(msg.originalLang || 'KO').toUpperCase()})`;

                  return (
                    <div key={msg.id} className={`u215-b ${isVisitor ? 'me' : 'ag'}`}>
                      {msg.imageDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={msg.imageDataUrl}
                          alt="attached"
                          onClick={() => setZoomImg(msg.imageDataUrl || null)}
                          className="mb-1.5 rounded-lg max-h-40 w-auto object-cover cursor-zoom-in"
                        />
                      )}
                      {msg.text !== '(사진 첨부)' && (
                        <div className="whitespace-pre-wrap">{primaryText}</div>
                      )}
                      {secondaryText && (
                        <div className="u215-sub-tr whitespace-pre-wrap">
                          <span className="u215-sub-tag">{secondaryLabel}</span>
                          <span>{secondaryText}</span>
                        </div>
                      )}
                      <div className="mt-1 text-[9.5px] opacity-60 text-right font-mono">
                        {formatClock(msg.createdAt)}
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="u215-ty" aria-label="Sending">
                    <i />
                    <i />
                    <i />
                  </div>
                )}

                {errMsg && (
                  <div className="self-center text-[11px] font-semibold text-red-500 bg-red-500/10 px-2.5 py-1 rounded-lg">
                    {errMsg}
                  </div>
                )}
                <div ref={listEndRef} />
              </div>

              {/* 첨부 이미지 미리보기 */}
              {pendingImage && (
                <div
                  className="px-3 py-2 border-t flex items-center justify-between gap-2"
                  style={{ background: 'var(--ux-surface-2)', borderColor: 'var(--ux-line)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingImage}
                      alt="preview"
                      className="w-10 h-10 rounded-lg object-cover border"
                      style={{ borderColor: 'var(--ux-line)' }}
                    />
                    <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--ux-ink-2)' }}>
                      JPEG Ready
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    className="p-1 rounded-md opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* 메시지 입력 바 */}
              <form
                className="u215-comp"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.placeholder}
                  maxLength={1000}
                  tabIndex={open ? 0 : -1}
                  className="u215-ip"
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e)}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label={t.attachAria}
                  tabIndex={open ? 0 : -1}
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={sending || (!input.trim() && !pendingImage)}
                  aria-label={t.sendAria}
                  tabIndex={open ? 0 : -1}
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white cursor-pointer shrink-0 disabled:opacity-40"
                  style={{ background: 'var(--ux-accent)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          ) : (
            /* 탭 2: WhatsApp · 직통 연락처 (레퍼런스 하단 우측 탭) */
            <div
              className="flex-1 overflow-y-auto p-4 space-y-3"
              style={{ background: 'var(--ux-surface-2)' }}
            >
              <div
                className="rounded-xl p-4 space-y-1.5 border"
                style={{ background: 'var(--ux-surface)', borderColor: 'var(--ux-line)' }}
              >
                <div className="text-sm font-extrabold">{t.directTitle}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                  {t.directSub}
                </p>
              </div>

              <div
                className="rounded-xl divide-y border text-xs"
                style={{ background: 'var(--ux-surface)', borderColor: 'var(--ux-line)' }}
              >
                <div className="p-3 flex items-center gap-2.5">
                  <Smartphone className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <div className="text-[10.5px] font-bold" style={{ color: 'var(--ux-ink-3)' }}>
                      WhatsApp / Mobile
                    </div>
                    <div className="font-semibold">{COMPANY_PROFILE.whatsapp}</div>
                  </div>
                </div>
                <div className="p-3 flex items-center gap-2.5">
                  <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--ux-accent)' }} />
                  <div>
                    <div className="text-[10.5px] font-bold" style={{ color: 'var(--ux-ink-3)' }}>
                      Email
                    </div>
                    <a
                      href={`mailto:${COMPANY_PROFILE.email}`}
                      className="font-semibold hover:underline"
                    >
                      {COMPANY_PROFILE.email}
                    </a>
                  </div>
                </div>
                <div className="p-3 flex items-center gap-2.5">
                  <Phone className="w-4 h-4 shrink-0" style={{ color: 'var(--gold, #b8966e)' }} />
                  <div>
                    <div className="text-[10.5px] font-bold" style={{ color: 'var(--ux-ink-3)' }}>
                      Office Tel
                    </div>
                    <div className="font-semibold">
                      {lang === 'ko' ? COMPANY_PROFILE.phone : COMPANY_PROFILE.phoneEn}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onJumpContactForm();
                }}
                className="w-full h-10 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ background: 'var(--ux-accent)' }}
              >
                {t.jumpForm}
              </button>
            </div>
          )}

          {/* 하단 2단 채널 전환 탭 (실시간 채팅 | WhatsApp) */}
          <div className="u215-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              tabIndex={open ? 0 : -1}
              onClick={() => setActiveTab('chat')}
              className="u215-tab"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.tabChat}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'direct'}
              tabIndex={open ? 0 : -1}
              onClick={() => setActiveTab('direct')}
              className="u215-tab"
            >
              <Smartphone className="w-4 h-4 text-emerald-500" />
              <span>{t.tabDirect}</span>
            </button>
          </div>
        </div>

        {/* 우측 하단 원형 런처 버튼 */}
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-label={open ? t.closeAria : t.openAria}
          className="u215-ln"
        >
          <MessageCircle className="u215-ln-ic u215-ic-c" />
          <X className="u215-ln-ic u215-ic-x" />
          {!open && unreadCount > 0 ? (
            <span className="u215-ln-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
          ) : (
            !open && <span className="u215-ln-dot" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* 첨부 이미지 원본 확대 모달 */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setZoomImg(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg}
            alt="enlarged"
            className="max-w-full max-h-[88vh] rounded-xl shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
