// Lucian UX/UI Prompt #074 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#074
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BellRing,
  CheckCheck,
  MessageCircle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AdminChatSessionSummary,
  ChatMessage,
  ChatSseEvent,
} from '@/types/chat';
import { formatChatLangLabel } from '@/types/chat';
import './lucian-074.css';

export interface AdminChatNotifierProps {
  adminPin: string;
  onUnreadChange: (count: number) => void;
}

interface IncomingToast {
  id: string;
  sessionId: string;
  visitorName: string;
  langLabel: string;
  translated: string | null;
  original: string;
  createdAt: string;
}

const SOUND_MUTE_KEY = 'balesync-chat-sound-muted';

/** 외부 오디오 파일 없이 맑은 2음 차임벨(E5 → A5) 재생 */
function playAdminChatChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 659.25, start: 0, dur: 0.16 },
      { freq: 880.0, start: 0.14, dur: 0.24 },
      { freq: 1046.5, start: 0.28, dur: 0.28 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
    setTimeout(() => void ctx.close(), 750);
  } catch {
    // 자동재생 정책 차단 시 무시
  }
}

function formatAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return '방금';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;
  return `${Math.floor(diffSec / 86400)}일 전`;
}

/**
 * ERP 전 화면 상단 실시간 채팅 알림벨 (Lucian #074 포팅)
 * - 5중 알림 중 PC 웹 4종을 담당합니다:
 *   1) 흔들리는 상단 알림벨 + 드롭다운 목록 + 사이드바 `!N` 배지 동기화
 *   2) 우측 상단 번역 미리보기 팝업 토스트 (`[바로 답변하기]`)
 *   3) 맑은 3음 차임벨 사운드 (음소거 토글 + 테스트 재생)
 *   4) OS 브라우저 데스크톱 푸시(`Notification API`) + 탭 제목 깜빡임
 */
export function AdminChatNotifier({
  adminPin,
  onUnreadChange,
}: AdminChatNotifierProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [ringing, setRinging] = useState(false);
  const [totalUnread, setTotalUnread] = useState(0);
  const [sessions, setSessions] = useState<AdminChatSessionSummary[]>([]);
  const [toasts, setToasts] = useState<IncomingToast[]>([]);
  const [muted, setMuted] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>('default');

  const wrapRef = useRef<HTMLDivElement>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const baseTitleRef = useRef<string>('');

  // 초기 설정 로드 (음소거 / 브라우저 알림 권한)
  useEffect(() => {
    try {
      setMuted(window.localStorage.getItem(SOUND_MUTE_KEY) === '1');
    } catch {
      // 무시
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPerm(window.Notification.permission);
    } else {
      setNotifPerm('unsupported');
    }
    if (typeof document !== 'undefined' && !baseTitleRef.current) {
      baseTitleRef.current = document.title;
    }
  }, []);

  // 미읽음 건수가 있을 때 브라우저 탭 제목에 `(N) 🔔 새 채팅!` 표시
  useEffect(() => {
    onUnreadChange(totalUnread);
    if (typeof document === 'undefined') return;
    const base = baseTitleRef.current || '온누리LD무역 · 통합 ERP';
    if (totalUnread <= 0) {
      document.title = base;
      return;
    }
    let flip = false;
    document.title = `(${totalUnread}) 🔔 새 채팅! · ${base}`;
    const timer = window.setInterval(() => {
      flip = !flip;
      document.title = flip ? `(${totalUnread}) 💬 바이어 문의 도착!` : `(${totalUnread}) 🔔 ${base}`;
    }, 1800);
    return () => {
      window.clearInterval(timer);
      document.title = base;
    };
  }, [onUnreadChange, totalUnread]);

  // 드롭다운 외부 클릭·Esc 닫기
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const fetchSummary = useCallback(async () => {
    if (!adminPin) return;
    try {
      const res = await fetch('/api/chat/admin?countOnly=1', {
        cache: 'no-store',
        headers: { 'x-admin-pin': adminPin },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        totalUnread?: number;
        recentSessions?: AdminChatSessionSummary[];
      };
      if (data.ok) {
        setTotalUnread(data.totalUnread ?? 0);
        setSessions(data.recentSessions ?? []);
      }
    } catch {
      // 오프라인 무시
    }
  }, [adminPin]);

  useEffect(() => {
    void fetchSummary();
    const onExternalRefresh = () => void fetchSummary();
    window.addEventListener('balesync-chat-refresh', onExternalRefresh);
    return () => window.removeEventListener('balesync-chat-refresh', onExternalRefresh);
  }, [fetchSummary]);

  // 실시간 관리자 SSE 구독 (어느 ERP 화면에서도 0.1초 수신)
  useEffect(() => {
    if (!adminPin) return;
    const url = `/api/chat/events?role=admin&pin=${encodeURIComponent(adminPin)}`;
    const es = new EventSource(url);

    const onChat = (ev: MessageEvent) => {
      try {
        const evt = JSON.parse(String(ev.data)) as ChatSseEvent;

        // /admin/chat 화면에도 실시간 전파
        window.dispatchEvent(new CustomEvent('balesync-chat-sse', { detail: evt }));

        if (evt.type === 'new_message') {
          setSessions((prev) => {
            const without = prev.filter((s) => s.id !== evt.summary.id);
            const next = [evt.summary, ...without].slice(0, 15);
            const sum = next.reduce((acc, s) => acc + s.unreadByAdmin, 0);
            setTotalUnread(sum);
            return next;
          });

          if (evt.message.sender === 'VISITOR') {
            triggerVisitorAlert(evt.summary, evt.message);
          }
        } else if (evt.type === 'session_updated') {
          setSessions((prev) => {
            const exists = prev.some((s) => s.id === evt.summary.id);
            const next = exists
              ? prev.map((s) => (s.id === evt.summary.id ? evt.summary : s))
              : [evt.summary, ...prev].slice(0, 15);
            setTotalUnread(next.reduce((acc, s) => acc + s.unreadByAdmin, 0));
            return next;
          });
        } else if (evt.type === 'session_deleted') {
          setSessions((prev) => {
            const next = prev.filter((s) => s.id !== evt.sessionId);
            setTotalUnread(next.reduce((acc, s) => acc + s.unreadByAdmin, 0));
            return next;
          });
        }
      } catch {
        // 무시
      }
    };

    const triggerVisitorAlert = (summary: AdminChatSessionSummary, msg: ChatMessage) => {
      // 1) 벨 흔들림 애니메이션
      setRinging(false);
      requestAnimationFrame(() => setRinging(true));

      // 2) 차임벨 사운드
      if (!mutedRef.current) {
        playAdminChatChime();
      }

      // 3) 우측 상단 팝업 토스트 (번역 + 원문 동시 표시)
      const langLabel = formatChatLangLabel(msg.originalLang || summary.detectedLang);
      const toast: IncomingToast = {
        id: msg.id,
        sessionId: summary.id,
        visitorName: summary.visitorName,
        langLabel,
        translated: msg.translatedText,
        original: msg.text,
        createdAt: msg.createdAt,
      };
      setToasts((prev) => [toast, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 10_000);

      // 4) OS 브라우저 데스크톱 알림 (ERP 창 최소화·백그라운드 상태에서도 알림!)
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted' &&
        (document.hidden || !pathnameRef.current.startsWith('/admin/chat'))
      ) {
        try {
          const body = msg.translatedText
            ? `${msg.translatedText}\n(${msg.text})`
            : msg.text;
          const n = new window.Notification(
            `💬 새 채팅 · ${summary.visitorName} (${langLabel})`,
            {
              body: body.slice(0, 180),
              icon: '/icon-192.png?v=2',
              tag: `chat-${summary.id}`,
            }
          );
          n.onclick = () => {
            window.focus();
            router.push(`/admin/chat?session=${encodeURIComponent(summary.id)}`);
            n.close();
          };
        } catch {
          // 무시
        }
      }
    };

    es.addEventListener('chat', onChat as EventListener);
    return () => {
      es.removeEventListener('chat', onChat as EventListener);
      es.close();
    };
  }, [adminPin, router]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      window.localStorage.setItem(SOUND_MUTE_KEY, next ? '1' : '0');
    } catch {
      // 무시
    }
    if (!next) playAdminChatChime();
  };

  const requestDesktopNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === 'granted') {
        playAdminChatChime();
        new window.Notification('🔔 온누리LD무역 채팅 알림 활성화', {
          body: '이제 홈페이지 바이어 채팅이 오면 번역된 내용으로 바로 알려드립니다.',
          icon: '/icon-192.png?v=2',
        });
      }
    } catch {
      // 무시
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch('/api/chat/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      setTotalUnread(0);
      setSessions((prev) => prev.map((s) => ({ ...s, unreadByAdmin: 0 })));
      window.dispatchEvent(new CustomEvent('balesync-chat-refresh'));
    } catch {
      // 무시
    }
  };

  const jumpToSession = (sessionId: string) => {
    setOpen(false);
    setToasts((prev) => prev.filter((t) => t.sessionId !== sessionId));
    router.push(`/admin/chat?session=${encodeURIComponent(sessionId)}`);
  };

  return (
    <>
      <div ref={wrapRef} className={`ux u074-wrap ${open ? '' : 'is-closed'}`}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          onAnimationEnd={() => setRinging(false)}
          aria-expanded={open}
          aria-label={`실시간 채팅 알림, 안 읽음 ${totalUnread}건`}
          title="실시간 바이어 채팅 알림 (Live Chat Alerts)"
          className={`u074-bell ${ringing ? 'ring' : ''}`}
        >
          <Bell />
          <span className={`u074-badge ${totalUnread <= 0 ? 'zero' : ''}`} aria-hidden="true">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        </button>

        {/* 알림 드롭다운 패널 */}
        <div className="u074-pan" role="region" aria-label="실시간 채팅 알림 목록">
          <div
            className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
              <span>실시간 채팅 알림 (Chat)</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleMute}
                title={muted ? '알림음 켜기' : '알림음 끄기'}
                className="h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer border"
                style={{
                  background: 'var(--ux-surface)',
                  borderColor: 'var(--ux-line)',
                  color: muted ? 'var(--ux-ink-3)' : 'var(--ux-ink)',
                }}
              >
                {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3 text-emerald-400" />}
                <span>{muted ? '음소거' : '소리'}</span>
              </button>
              {totalUnread > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  className="h-7 px-2 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                  style={{ color: 'var(--ux-accent)' }}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>모두 읽음</span>
                </button>
              )}
            </div>
          </div>

          {/* Windows/OS 데스크톱 알림 켜기 배너 */}
          {notifPerm === 'default' && (
            <div
              className="px-3.5 py-2 border-b flex items-center justify-between gap-2 text-[11px]"
              style={{
                background: 'var(--ux-accent-soft)',
                borderColor: 'var(--ux-line)',
              }}
            >
              <span className="font-semibold" style={{ color: 'var(--ux-ink)' }}>
                창 최소화 시에도 PC 알림 받기
              </span>
              <button
                type="button"
                onClick={() => void requestDesktopNotification()}
                className="px-2.5 py-1 rounded-md text-[10.5px] font-bold text-white cursor-pointer shrink-0 inline-flex items-center gap-1"
                style={{ background: 'var(--ux-accent)' }}
              >
                <BellRing className="w-3 h-3" />
                <span>PC 알림 켜기</span>
              </button>
            </div>
          )}

          {/* 최근 채팅방 목록 */}
          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 max-h-80">
            {sessions.length === 0 ? (
              <div className="py-8 text-center text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                아직 접수된 실시간 채팅이 없습니다.
              </div>
            ) : (
              sessions.map((s) => {
                const preview =
                  s.lastMessage?.translatedText || s.lastMessage?.text || '새 상담방 생성';
                const hasOrig =
                  Boolean(s.lastMessage?.translatedText) &&
                  s.lastMessage?.translatedText !== s.lastMessage?.text;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => jumpToSession(s.id)}
                    className="w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition-colors hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <span
                      className="w-8 h-8 rounded-full shrink-0 grid place-items-center text-xs font-extrabold text-white mt-0.5"
                      style={{
                        background:
                          s.unreadByAdmin > 0
                            ? 'linear-gradient(135deg, #2563eb, #10b981)'
                            : 'var(--ux-surface-2)',
                        color: s.unreadByAdmin > 0 ? '#fff' : 'var(--ux-ink-3)',
                      }}
                    >
                      {s.detectedLang.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold truncate">
                          {s.visitorName}
                        </span>
                        <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--ux-ink-3)' }}>
                          {formatAgo(s.lastMessageAt)}
                        </span>
                      </div>
                      <div className="text-[11.5px] font-semibold truncate mt-0.5" style={{ color: 'var(--ux-ink)' }}>
                        {preview}
                      </div>
                      {hasOrig && (
                        <div className="text-[10.5px] truncate opacity-70" style={{ color: 'var(--ux-ink-3)' }}>
                          원문: {s.lastMessage?.text}
                        </div>
                      )}
                    </div>
                    {s.unreadByAdmin > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold shrink-0 self-center">
                        {s.unreadByAdmin}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div
            className="p-2 border-t flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
          >
            <button
              type="button"
              onClick={() => {
                playAdminChatChime();
              }}
              className="text-[11px] font-semibold px-2 py-1 rounded-md cursor-pointer hover:underline"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              🔊 알림음 테스트
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push('/admin/chat');
              }}
              className="text-xs font-bold px-3 py-1.5 rounded-lg text-white cursor-pointer"
              style={{ background: 'var(--ux-accent)' }}
            >
              실시간 상담실 열기 →
            </button>
          </div>
        </div>
      </div>

      {/* 우측 상단 실시간 도착 팝업 토스트 (번역문 + 원문 동시 표시) */}
      {toasts.length > 0 && (
        <div className="u074-toast-stack" role="status" aria-live="assertive">
          {toasts.map((toast) => (
            <div key={toast.id} className="u074-toast space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                  <span className="text-xs font-extrabold truncate">
                    새 바이어 채팅 · {toast.visitorName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                  }
                  className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                  aria-label="알림 닫기"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ux-accent)' }}>
                {toast.langLabel}
              </div>

              <div className="text-xs font-bold leading-snug line-clamp-2">
                {toast.translated || toast.original}
              </div>
              {toast.translated && toast.translated !== toast.original && (
                <div
                  className="text-[11px] line-clamp-2 pt-1 border-t"
                  style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-3)' }}
                >
                  원문: {toast.original}
                </div>
              )}

              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() => jumpToSession(toast.sessionId)}
                  className="h-7 px-3 rounded-lg text-[11px] font-bold text-white cursor-pointer"
                  style={{ background: 'var(--ux-accent)' }}
                >
                  바로 번역 답변하기 →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
