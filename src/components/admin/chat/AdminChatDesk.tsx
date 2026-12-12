'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Eye,
  Globe2,
  ImagePlus,
  Languages,
  Link2,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useBaleSync } from '@/lib/store/balesync-store';
import type {
  AdminChatSessionDetail,
  AdminChatSessionSummary,
  ChatSseEvent,
} from '@/types/chat';
import { formatChatLangLabel } from '@/types/chat';

/**
 * 온누리LD무역 ERP — 실시간 양방향 자동 번역 상담실 (/admin/chat)
 *
 * [핵심 기능]
 * 1. 바이어가 입력한 언어를 자동 감지(`detectedLang`)해 한국어로 번역 표시 + 원문 동시 병기
 * 2. 사장님/직원이 한국어로 답장하면 감지된 상대방 언어로 자동 번역해 전송 + 원문/번역 동시 표시
 * 3. 전송 전 `[번역 미리보기]`, 대상 언어 수동 변경, `[자동 번역 ON/OFF]`, 빠른 수출 응대 문구, 사진 첨부 지원
 */

const TARGET_LANG_OPTIONS = [
  { code: 'auto', label: '자동 감지 언어 사용 (Auto)' },
  { code: 'th', label: '🇹🇭 태국어 (Thai)' },
  { code: 'es', label: '🇪🇸 스페인어 (Spanish)' },
  { code: 'en', label: '🇺🇸 영어 (English)' },
  { code: 'id', label: '🇮🇩 인도네시아어 (Indonesian)' },
  { code: 'vi', label: '🇻🇳 베트남어 (Vietnamese)' },
  { code: 'km', label: '🇰🇭 캄보디아어 (Khmer)' },
  { code: 'ar', label: '🇦🇪 아랍어 (Arabic)' },
  { code: 'fr', label: '🇫🇷 프랑스어 (French)' },
  { code: 'ru', label: '🇷🇺 러시아어 (Russian)' },
  { code: 'zh-CN', label: '🇨🇳 중국어 간체 (Chinese)' },
  { code: 'ja', label: '🇯🇵 일본어 (Japanese)' },
  { code: 'ko', label: '🇰🇷 한국어 (번역 안 함)' },
];

const QUICK_REPLIES = [
  {
    label: '인사 · 도착항 문의',
    text: '안녕하세요, 온누리LD무역입니다! 희망하시는 품목과 도착 항구, 컨테이너 규격(20ft/40ft HQ)을 알려주시면 바로 맞춤 견적 안내드리겠습니다.',
  },
  {
    label: '40ft HQ 적재 안내',
    text: '40ft HQ 기준 25~28톤(100kg 베일 약 250~285개) 믹스 적재가 가능하며, 주문 확정 후 보통 7~14일 내 인천/부산항에서 선적됩니다.',
  },
  {
    label: '공장 방문 검수 안내',
    text: '사전 예약해 주시면 언제든 한국 선별 공장에 방문하셔서 실제 선별 라인과 샘플 베일을 직접 검수하실 수 있습니다.',
  },
];

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

async function resizeAdminImage(file: File): Promise<string> {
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
        if (!ctx) return reject(new Error('canvas'));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AdminChatDesk() {
  const { state, adminRole } = useBaleSync();
  const searchParams = useSearchParams();
  const querySessionId = searchParams.get('session') || '';

  const adminPin = useMemo(() => {
    if (adminRole === 'OWNER') {
      return state.organization.security_pin?.trim() || '1234';
    }
    return state.organization.staff_pin?.trim() || '0000';
  }, [adminRole, state.organization.security_pin, state.organization.staff_pin]);

  const [sessions, setSessions] = useState<AdminChatSessionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [detail, setDetail] = useState<AdminChatSessionDetail | null>(null);
  const [engineInfo, setEngineInfo] = useState<{
    primaryEngine: 'gemini' | 'free-auto';
    geminiConfigured: boolean;
    geminiModel?: string | null;
  }>({ primaryEngine: 'free-auto', geminiConfigured: false, geminiModel: null });

  const [loadingList, setLoadingList] = useState(true);
  const [filterMode, setFilterMode] = useState<'ALL' | 'UNREAD' | 'CLOSED'>('ALL');
  const [search, setSearch] = useState('');

  // 입력 · 자동 번역 제어 상태
  const [replyText, setReplyText] = useState('');
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [targetOverride, setTargetOverride] = useState('auto');
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [pendingImg, setPendingImg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [retranslatingId, setRetranslatingId] = useState<string | null>(null);

  const [memoInput, setMemoInput] = useState('');
  const [savingMemo, setSavingMemo] = useState(false);
  const [copiedResume, setCopiedResume] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const msgEndRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const loadSessions = useCallback(
    async (focusId?: string) => {
      if (!adminRole) return;
      setLoadingList(true);
      try {
        const targetId = focusId || selectedIdRef.current;
        const q = targetId ? `?sessionId=${encodeURIComponent(targetId)}` : '';
        const res = await fetch(`/api/chat/admin${q}`, {
          cache: 'no-store',
          headers: { 'x-admin-pin': adminPin },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          sessions?: AdminChatSessionSummary[];
          detail?: AdminChatSessionDetail | null;
          engine?: {
            primaryEngine: 'gemini' | 'free-auto';
            geminiConfigured: boolean;
            geminiModel?: string | null;
          };
        };
        if (!data.ok) return;
        const list = data.sessions ?? [];
        setSessions(list);
        if (data.engine) setEngineInfo(data.engine);

        if (data.detail) {
          setDetail(data.detail);
          setMemoInput(data.detail.adminNote || '');
          setSelectedId(data.detail.id);
        } else if (!targetId && list.length > 0) {
          const firstId = list[0].id;
          setSelectedId(firstId);
          void loadDetail(firstId);
        }
      } finally {
        setLoadingList(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adminPin, adminRole]
  );

  const loadDetail = useCallback(
    async (sessionId: string, markRead = true) => {
      if (!sessionId || !adminRole) return;
      try {
        const res = await fetch(
          `/api/chat/admin?sessionId=${encodeURIComponent(sessionId)}`,
          {
            cache: 'no-store',
            headers: { 'x-admin-pin': adminPin },
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          detail?: AdminChatSessionDetail | null;
        };
        if (data.ok && data.detail) {
          setDetail(data.detail);
          setMemoInput(data.detail.adminNote || '');
          setTargetOverride('auto');
          setPreviewText(null);

          if (markRead && data.detail.unreadByAdmin > 0) {
            await fetch('/api/chat/admin', {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                'x-admin-pin': adminPin,
              },
              body: JSON.stringify({ sessionId, markRead: true }),
            });
            setSessions((prev) =>
              prev.map((s) => (s.id === sessionId ? { ...s, unreadByAdmin: 0 } : s))
            );
            window.dispatchEvent(new CustomEvent('balesync-chat-refresh'));
          }
        }
      } catch {
        // 무시
      }
    },
    [adminPin, adminRole]
  );

  useEffect(() => {
    void loadSessions(querySessionId || undefined);
  }, [loadSessions, querySessionId]);

  useEffect(() => {
    if (querySessionId && querySessionId !== selectedId) {
      setSelectedId(querySessionId);
      void loadDetail(querySessionId);
    }
  }, [loadDetail, querySessionId, selectedId]);

  // AdminChatNotifier가 중계하는 실시간 SSE 이벤트 수신
  useEffect(() => {
    const onSse = (e: Event) => {
      const evt = (e as CustomEvent<ChatSseEvent>).detail;
      if (!evt) return;

      if (evt.type === 'new_message') {
        setSessions((prev) => [evt.summary, ...prev.filter((s) => s.id !== evt.summary.id)]);
        if (evt.sessionId === selectedIdRef.current) {
          setDetail((prev) => {
            if (!prev) return prev;
            if (prev.messages.some((m) => m.id === evt.message.id)) return prev;
            return {
              ...prev,
              detectedLang: evt.summary.detectedLang,
              status: evt.summary.status,
              selectedCodes: evt.summary.selectedCodes,
              messages: [...prev.messages, evt.message],
              updatedAt: evt.message.createdAt,
              lastMessageAt: evt.message.createdAt,
            };
          });
          // 현재 보고 있는 방에 바이어 메시지가 오면 즉시 읽음 동기화
          if (evt.message.sender === 'VISITOR') {
            void fetch('/api/chat/admin', {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                'x-admin-pin': adminPin,
              },
              body: JSON.stringify({ sessionId: evt.sessionId, markRead: true }),
            }).then(() => {
              window.dispatchEvent(new CustomEvent('balesync-chat-refresh'));
            });
          }
        }
      } else if (evt.type === 'session_updated') {
        setSessions((prev) => {
          const exists = prev.some((s) => s.id === evt.summary.id);
          return exists
            ? prev.map((s) => (s.id === evt.summary.id ? evt.summary : s))
            : [evt.summary, ...prev];
        });
        if (evt.sessionId === selectedIdRef.current) {
          void loadDetail(evt.sessionId, false);
        }
      } else if (evt.type === 'session_deleted') {
        setSessions((prev) => prev.filter((s) => s.id !== evt.sessionId));
        if (evt.sessionId === selectedIdRef.current) {
          setDetail(null);
          setSelectedId('');
        }
      }
    };

    window.addEventListener('balesync-chat-sse', onSse);
    return () => window.removeEventListener('balesync-chat-sse', onSse);
  }, [adminPin, loadDetail]);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail?.messages.length, detail?.id]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filterMode === 'UNREAD' && s.unreadByAdmin <= 0) return false;
      if (filterMode === 'CLOSED' && s.status !== 'CLOSED') return false;
      if (!q) return true;
      return (
        s.visitorName.toLowerCase().includes(q) ||
        s.refNo.toLowerCase().includes(q) ||
        (s.visitorContact || '').toLowerCase().includes(q) ||
        s.detectedLang.toLowerCase().includes(q) ||
        (s.lastMessage?.text || '').toLowerCase().includes(q) ||
        (s.lastMessage?.translatedText || '').toLowerCase().includes(q)
      );
    });
  }, [filterMode, search, sessions]);

  const effectiveTargetLang =
    targetOverride === 'auto' ? detail?.detectedLang || 'en' : targetOverride;

  const handlePreviewTranslate = async () => {
    if (!replyText.trim() || !detail) return;
    setPreviewing(true);
    try {
      const res = await fetch('/api/chat/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({
          action: 'preview',
          text: replyText,
          targetLang: effectiveTargetLang,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; translatedText?: string | null };
      if (data.ok) {
        setPreviewText(data.translatedText || '(동일 언어라 번역 없이 원문 그대로 전송됩니다)');
      }
    } finally {
      setPreviewing(false);
    }
  };

  const handleSendReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!detail || sending || (!replyText.trim() && !pendingImg)) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/chat/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({
          action: 'reply',
          sessionId: detail.id,
          text: replyText,
          imageDataUrl: pendingImg || undefined,
          senderName:
            adminRole === 'OWNER' ? '온누리LD무역 (대표)' : '온누리LD무역 (수출팀)',
          autoTranslate,
          targetLangOverride: targetOverride === 'auto' ? undefined : targetOverride,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        detail?: AdminChatSessionDetail;
      };
      if (!res.ok || !data.ok || !data.detail) {
        setFeedback(data.error || '답장 전송에 실패했습니다.');
        return;
      }
      setDetail(data.detail);
      setReplyText('');
      setPreviewText(null);
      setPendingImg(null);
      window.dispatchEvent(new CustomEvent('balesync-chat-refresh'));
    } finally {
      setSending(false);
    }
  };

  const handleRetranslate = async (messageId: string, targetLang?: string) => {
    if (!detail) return;
    setRetranslatingId(messageId);
    try {
      const res = await fetch('/api/chat/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({
          action: 'retranslate',
          sessionId: detail.id,
          messageId,
          targetLang,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: AdminChatSessionDetail };
      if (data.ok && data.detail) {
        setDetail(data.detail);
      }
    } finally {
      setRetranslatingId(null);
    }
  };

  const handleToggleStatus = async () => {
    if (!detail) return;
    const nextStatus = detail.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    const res = await fetch('/api/chat/admin', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin,
      },
      body: JSON.stringify({ sessionId: detail.id, status: nextStatus }),
    });
    const data = (await res.json()) as { ok?: boolean; detail?: AdminChatSessionDetail };
    if (data.ok && data.detail) setDetail(data.detail);
  };

  const handleSaveMemo = async () => {
    if (!detail) return;
    setSavingMemo(true);
    try {
      const res = await fetch('/api/chat/admin', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({ sessionId: detail.id, adminNote: memoInput }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: AdminChatSessionDetail };
      if (data.ok && data.detail) {
        setDetail(data.detail);
        setFeedback('내부 메모가 저장되었습니다.');
        setTimeout(() => setFeedback(null), 2200);
      }
    } finally {
      setSavingMemo(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!detail) return;
    if (!window.confirm(`${detail.visitorName} (${detail.refNo}) 상담방을 삭제할까요?`)) return;
    await fetch(`/api/chat/admin?sessionId=${encodeURIComponent(detail.id)}`, {
      method: 'DELETE',
      headers: { 'x-admin-pin': adminPin },
    });
    setDetail(null);
    setSelectedId('');
    void loadSessions();
    window.dispatchEvent(new CustomEvent('balesync-chat-refresh'));
  };

  /** 바이어에게 보낼 수 있는 기기 간 대화 이어하기 보안 해시 링크 복사 */
  const handleCopyVisitorResumeLink = async () => {
    if (!detail) return;
    try {
      const res = await fetch('/api/chat/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({ action: 'resume_link', sessionId: detail.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        refNo?: string;
        resumeHash?: string;
      };
      if (!res.ok || !data.ok || !data.resumeHash) {
        setFeedback('이어하기 링크 생성에 실패했습니다.');
        return;
      }
      const fullUrl = `${window.location.origin}/${data.resumeHash}`;
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(fullUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = fullUrl;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedResume(true);
      setFeedback(`바이어 대화 이어하기 링크(${data.refNo})가 복사되었습니다. WhatsApp·이메일로 바로 전달하세요.`);
      setTimeout(() => {
        setCopiedResume(false);
        setFeedback(null);
      }, 3200);
    } catch {
      setFeedback('링크 복사에 실패했습니다.');
    }
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !f.type.startsWith('image/')) return;
    try {
      const dataUrl = await resizeAdminImage(f);
      setPendingImg(dataUrl);
    } catch {
      setFeedback('이미지 처리에 실패했습니다.');
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* 상단 엔진 상태 & 안내 바 */}
      <div
        className="lx-card px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        style={{ border: '1px solid var(--ux-line)' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
            style={{
              background: engineInfo.geminiConfigured
                ? 'rgba(16,185,129,0.16)'
                : 'var(--ux-accent-soft)',
              color: engineInfo.geminiConfigured ? '#10b981' : 'var(--ux-accent)',
            }}
          >
            {engineInfo.geminiConfigured ? (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  Gemini AI 양방향 무역 번역 활성
                  {engineInfo.geminiModel ? ` · ${engineInfo.geminiModel}` : ''}
                </span>
              </>
            ) : (
              <>
                <Languages className="w-3.5 h-3.5" />
                <span>무료 자동 번역 엔진 활성 (GEMINI_API_KEY 등록 시 AI 자동 업그레이드)</span>
              </>
            )}
          </span>
          <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
            상대방 언어 자동 감지 · 원본 + 번역 동시 표시
          </span>
        </div>

        <button
          type="button"
          onClick={() => void loadSessions()}
          className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border"
          style={{
            background: 'var(--ux-surface-2)',
            borderColor: 'var(--ux-line)',
            color: 'var(--ux-ink)',
          }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          <span>새로고침 (Refresh)</span>
        </button>
      </div>

      {/* 2컬럼 실시간 상담실 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[620px]">
        {/* 좌측: 상담방 목록 (4컬럼) */}
        <div
          className="lg:col-span-4 lx-card flex flex-col overflow-hidden max-h-[720px]"
          style={{ border: '1px solid var(--ux-line)' }}
        >
          <div className="p-3 border-b space-y-2.5" style={{ borderColor: 'var(--ux-line)' }}>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--ux-ink-3)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="바이어명 · 언어 · 대화 내용 검색..."
                className="lx-input w-full h-9 pl-8 pr-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 text-[11px] font-bold">
              {(
                [
                  { id: 'ALL', label: `전체 (${sessions.length})` },
                  {
                    id: 'UNREAD',
                    label: `미응답 (${sessions.filter((s) => s.unreadByAdmin > 0).length})`,
                  },
                  {
                    id: 'CLOSED',
                    label: `완료 (${sessions.filter((s) => s.status === 'CLOSED').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className="h-7 rounded-lg cursor-pointer transition-colors"
                  style={{
                    background:
                      filterMode === tab.id ? 'var(--ux-accent-soft)' : 'var(--ux-surface-2)',
                    color: filterMode === tab.id ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: 'var(--ux-line)' }}>
            {filteredSessions.length === 0 ? (
              <div className="py-16 px-4 text-center space-y-2" style={{ color: 'var(--ux-ink-3)' }}>
                <MessageCircle className="w-8 h-8 mx-auto opacity-40" />
                <div className="text-xs font-semibold">표시할 상담방이 없습니다.</div>
                <p className="text-[11px]">
                  홈페이지 우측 하단 채팅에서 바이어가 말을 걸면 이곳에 실시간으로 표시됩니다.
                </p>
              </div>
            ) : (
              filteredSessions.map((s) => {
                const active = s.id === selectedId;
                const mainPreview =
                  s.lastMessage?.translatedText || s.lastMessage?.text || '대화 시작됨';
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(s.id);
                      void loadDetail(s.id);
                    }}
                    className="w-full text-left p-3.5 transition-colors cursor-pointer space-y-1.5"
                    style={{
                      background: active ? 'var(--ux-accent-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-extrabold truncate">{s.visitorName}</span>
                        {s.status === 'CLOSED' && (
                          <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-emerald-500/15 text-emerald-400">
                            완료
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--ux-ink-3)' }}>
                        {formatDateTime(s.lastMessageAt)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10.5px] font-semibold truncate"
                        style={{ color: 'var(--ux-accent)' }}
                      >
                        {formatChatLangLabel(s.detectedLang)} · {s.refNo}
                      </span>
                      {s.unreadByAdmin > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold shrink-0">
                          {s.unreadByAdmin}
                        </span>
                      )}
                    </div>

                    <div
                      className="text-xs truncate"
                      style={{ color: s.unreadByAdmin > 0 ? 'var(--ux-ink)' : 'var(--ux-ink-2)' }}
                    >
                      {mainPreview}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* 우측: 선택된 상담방 대화창 (8컬럼) */}
        <div
          className="lg:col-span-8 lx-card flex flex-col overflow-hidden max-h-[720px]"
          style={{ border: '1px solid var(--ux-line)' }}
        >
          {!detail ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2" style={{ color: 'var(--ux-ink-3)' }}>
              <Globe2 className="w-10 h-10 opacity-40" />
              <div className="text-sm font-bold" style={{ color: 'var(--ux-ink)' }}>
                좌측에서 상담방을 선택해 주세요 (Select a Chat)
              </div>
              <p className="text-xs max-w-md">
                외국인 바이어가 태국어·스페인어·영어 등으로 문의하면 한국어로 자동 번역되고,
                사장님이 한국어로 답장하시면 상대방의 감지 언어로 자동 번역되어 전송됩니다.
              </p>
            </div>
          ) : (
            <>
              {/* 대화방 상단 바 */}
              <div
                className="px-4 py-3 border-b space-y-2"
                style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-extrabold">{detail.visitorName}</h2>
                      <span className="font-mono text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                        {detail.refNo}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                        style={{
                          background: 'var(--ux-accent-soft)',
                          color: 'var(--ux-accent)',
                        }}
                      >
                        감지 언어: {formatChatLangLabel(detail.detectedLang)}
                      </span>
                      {detail.countryCode && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
                          style={{ background: 'var(--ux-surface)', color: 'var(--ux-ink-2)' }}
                        >
                          IP {detail.countryCode}
                        </span>
                      )}
                    </div>
                    {detail.visitorContact && (
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ux-ink-2)' }}>
                        연락처: <strong>{detail.visitorContact}</strong>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyVisitorResumeLink()}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border"
                      style={{
                        background: 'var(--ux-surface)',
                        borderColor: 'var(--ux-line)',
                        color: copiedResume ? '#10b981' : 'var(--ux-accent)',
                      }}
                      title="바이어가 다른 기기에서도 이 채팅방을 바로 열 수 있는 보안 링크 복사"
                    >
                      {copiedResume ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                      <span>{copiedResume ? '링크 복사됨' : '이어하기 링크'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus()}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border"
                      style={{
                        background: 'var(--ux-surface)',
                        borderColor: 'var(--ux-line)',
                        color: detail.status === 'CLOSED' ? '#10b981' : 'var(--ux-ink)',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{detail.status === 'CLOSED' ? '완료됨 (재오픈)' : '상담 완료'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession()}
                      className="h-8 px-2 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer border"
                      style={{ borderColor: 'var(--ux-line)' }}
                      title="상담방 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 바이어 선택 품목 + 내부 메모 */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {detail.selectedCodes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-bold" style={{ color: 'var(--ux-ink-3)' }}>
                        관심코드:
                      </span>
                      {detail.selectedCodes.map((c) => (
                        <span
                          key={c}
                          className="px-1.5 py-0.5 rounded font-mono text-[10.5px] font-bold"
                          style={{
                            background: 'var(--ux-surface)',
                            border: '1px solid var(--ux-line)',
                          }}
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex-1 min-w-[200px] flex items-center gap-1.5 ml-auto">
                    <input
                      type="text"
                      value={memoInput}
                      onChange={(e) => setMemoInput(e.target.value)}
                      placeholder="사내 전용 상담 메모 (바이어에게 비공개)..."
                      className="lx-input flex-1 h-7 px-2.5 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveMemo()}
                      disabled={savingMemo}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border"
                      style={{
                        background: 'var(--ux-surface)',
                        borderColor: 'var(--ux-line)',
                      }}
                    >
                      <Save className="w-3 h-3" />
                      <span>메모</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 대화 내역 — 모든 메시지에 원본 + 번역문 동시 표시 */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {detail.messages.map((msg) => {
                  const isAdmin = msg.sender === 'ADMIN';
                  const hasTranslation =
                    Boolean(msg.translatedText) &&
                    msg.translatedText!.trim() !== msg.text.trim();

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className="max-w-[82%] rounded-2xl px-3.5 py-2.5 space-y-2 border"
                        style={
                          isAdmin
                            ? {
                                background: 'color-mix(in srgb, var(--ux-accent) 14%, var(--ux-surface))',
                                borderColor: 'color-mix(in srgb, var(--ux-accent) 35%, var(--ux-line))',
                                borderBottomRightRadius: '6px',
                              }
                            : {
                                background: 'var(--ux-surface-2)',
                                borderColor: 'var(--ux-line)',
                                borderBottomLeftRadius: '6px',
                              }
                        }
                      >
                        <div className="flex items-center justify-between gap-3 text-[10.5px]">
                          <span className="font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                            {msg.senderName}
                          </span>
                          <span className="font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                            {formatDateTime(msg.createdAt)}
                          </span>
                        </div>

                        {msg.imageDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={msg.imageDataUrl}
                            alt="chat attachment"
                            onClick={() => setZoomImg(msg.imageDataUrl || null)}
                            className="rounded-xl max-h-52 w-auto object-cover cursor-zoom-in border"
                            style={{ borderColor: 'var(--ux-line)' }}
                          />
                        )}

                        {msg.text !== '(사진 첨부)' && (
                          isAdmin ? (
                            /* 관리자 답장: 위=한국어 원문, 아래=상대방 언어로 전송된 번역문 동시 표시 */
                            <div className="space-y-1.5">
                              <div>
                                <div className="text-[10px] font-bold opacity-65 mb-0.5">
                                  원본 ({(msg.originalLang || 'KO').toUpperCase()})
                                </div>
                                <div className="text-sm font-semibold whitespace-pre-wrap leading-relaxed">
                                  {msg.text}
                                </div>
                              </div>
                              {hasTranslation && (
                                <div
                                  className="pt-1.5 border-t"
                                  style={{ borderColor: 'var(--ux-line)' }}
                                >
                                  <div
                                    className="text-[10px] font-bold mb-0.5 flex items-center gap-1.5"
                                    style={{ color: 'var(--ux-accent)' }}
                                  >
                                    <span>
                                      전송된 번역 ({(msg.translatedLang || '').toUpperCase()})
                                    </span>
                                    <span className="font-mono opacity-75">
                                      · {msg.translationProvider}
                                    </span>
                                  </div>
                                  <div
                                    className="text-xs whitespace-pre-wrap leading-relaxed"
                                    style={{ color: 'var(--ux-ink-2)' }}
                                  >
                                    {msg.translatedText}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            /* 바이어 메시지: 위=한국어 번역(크게), 아래=외국어 원문 동시 표시 */
                            <div className="space-y-1.5">
                              {hasTranslation ? (
                                <>
                                  <div>
                                    <div
                                      className="text-[10px] font-bold mb-0.5 flex items-center gap-1.5"
                                      style={{ color: '#10b981' }}
                                    >
                                      <span>🇰🇷 한국어 자동 번역 (KO)</span>
                                      <span className="font-mono opacity-75">
                                        · {msg.translationProvider}
                                      </span>
                                    </div>
                                    <div className="text-sm font-bold whitespace-pre-wrap leading-relaxed">
                                      {msg.translatedText}
                                    </div>
                                  </div>
                                  <div
                                    className="pt-1.5 border-t"
                                    style={{ borderColor: 'var(--ux-line)' }}
                                  >
                                    <div className="text-[10px] font-bold opacity-65 mb-0.5">
                                      원본 ({(msg.originalLang || '').toUpperCase()})
                                    </div>
                                    <div
                                      className="text-xs whitespace-pre-wrap leading-relaxed"
                                      style={{ color: 'var(--ux-ink-2)' }}
                                    >
                                      {msg.text}
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div>
                                  <div className="text-[10px] font-bold opacity-65 mb-0.5">
                                    원본 ({(msg.originalLang || '').toUpperCase()})
                                  </div>
                                  <div className="text-sm font-semibold whitespace-pre-wrap leading-relaxed">
                                    {msg.text}
                                  </div>
                                </div>
                              )}

                              {/* 번역 누락/오역 시 원클릭 재번역 */}
                              {msg.originalLang !== 'ko' && (
                                <button
                                  type="button"
                                  disabled={retranslatingId === msg.id}
                                  onClick={() => void handleRetranslate(msg.id, 'ko')}
                                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold opacity-70 hover:opacity-100 cursor-pointer"
                                  style={{ color: 'var(--ux-ink-3)' }}
                                >
                                  <RotateCcw
                                    className={`w-3 h-3 ${
                                      retranslatingId === msg.id ? 'animate-spin' : ''
                                    }`}
                                  />
                                  <span>재번역</span>
                                </button>
                              )}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={msgEndRef} />
              </div>

              {/* 빠른 수출 응대 문구 + 자동 번역 설정 바 */}
              <div
                className="px-4 py-2.5 border-t space-y-2"
                style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoTranslate}
                        onChange={(e) => setAutoTranslate(e.target.checked)}
                        className="accent-blue-500"
                      />
                      <span>자동 번역 전송</span>
                    </label>
                    {autoTranslate && (
                      <select
                        value={targetOverride}
                        onChange={(e) => {
                          setTargetOverride(e.target.value);
                          setPreviewText(null);
                        }}
                        className="h-7 px-2 rounded-lg text-[11px] font-semibold border outline-none"
                        style={{
                          background: 'var(--ux-surface)',
                          borderColor: 'var(--ux-line)',
                          color: 'var(--ux-ink)',
                        }}
                      >
                        {TARGET_LANG_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.code === 'auto'
                              ? `자동 감지 → ${formatChatLangLabel(detail.detectedLang)}`
                              : opt.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr.label}
                        type="button"
                        onClick={() => {
                          setReplyText(qr.text);
                          setPreviewText(null);
                        }}
                        className="px-2 py-1 rounded-md text-[10.5px] font-semibold border cursor-pointer hover:opacity-85"
                        style={{
                          background: 'var(--ux-surface)',
                          borderColor: 'var(--ux-line)',
                          color: 'var(--ux-ink-2)',
                        }}
                      >
                        {qr.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 전송 전 번역 미리보기 박스 */}
                {previewText && (
                  <div
                    className="rounded-lg px-3 py-2 text-xs flex items-start justify-between gap-2 border"
                    style={{
                      background: 'var(--ux-surface)',
                      borderColor: 'color-mix(in srgb, var(--ux-accent) 40%, var(--ux-line))',
                    }}
                  >
                    <div>
                      <span
                        className="text-[10px] font-bold block mb-0.5"
                        style={{ color: 'var(--ux-accent)' }}
                      >
                        전송 예정 번역 미리보기 ({effectiveTargetLang.toUpperCase()})
                      </span>
                      <span>{previewText}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewText(null)}
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {pendingImg && (
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingImg}
                      alt="preview"
                      className="w-12 h-12 rounded-lg object-cover border"
                      style={{ borderColor: 'var(--ux-line)' }}
                    />
                    <button
                      type="button"
                      onClick={() => setPendingImg(null)}
                      className="text-xs text-rose-400 hover:underline cursor-pointer"
                    >
                      사진 제거
                    </button>
                  </div>
                )}

                {feedback && (
                  <div className="text-xs font-semibold text-amber-400">{feedback}</div>
                )}

                {/* 답장 입력 폼 */}
                <form
                  onSubmit={(e) => void handleSendReply(e)}
                  className="flex items-end gap-2"
                >
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handlePickImage(e)}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    title="사진 첨부"
                    className="h-10 w-10 rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      background: 'var(--ux-surface)',
                      borderColor: 'var(--ux-line)',
                      color: 'var(--ux-ink-2)',
                    }}
                  >
                    <ImagePlus className="w-4 h-4" />
                  </button>
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendReply();
                      }
                    }}
                    placeholder={
                      autoTranslate
                        ? `한국어로 입력하면 ${formatChatLangLabel(effectiveTargetLang)}로 자동 번역해 전송합니다 (Enter 전송, Shift+Enter 줄바꿈)...`
                        : '원문 그대로 전송합니다 (자동 번역 OFF)...'
                    }
                    className="lx-input flex-1 px-3 py-2 text-sm resize-none"
                  />
                  {autoTranslate && (
                    <button
                      type="button"
                      disabled={previewing || !replyText.trim()}
                      onClick={() => void handlePreviewTranslate()}
                      title="전송 전 번역 미리보기"
                      className="h-10 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45"
                      style={{
                        background: 'var(--ux-surface)',
                        borderColor: 'var(--ux-line)',
                        color: 'var(--ux-ink)',
                      }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {previewing ? '번역 중' : '미리보기'}
                      </span>
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={sending || (!replyText.trim() && !pendingImg)}
                    className="h-10 px-4 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-45"
                    style={{ background: 'var(--ux-accent)' }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sending ? '번역·전송 중...' : '전송'}</span>
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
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
    </div>
  );
}
