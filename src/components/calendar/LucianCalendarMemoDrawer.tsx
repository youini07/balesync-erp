'use client';

// Lucian UX/UI Prompt #273 · #020 · #014 · #475 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Lock,
  Pencil,
  Pin,
  Plus,
  Ship,
  Trash2,
  X,
} from 'lucide-react';
import {
  CALENDAR_MEMO_COLORS,
  CALENDAR_MEMO_STICKERS,
  getCalendarMemoColorSpec,
  getCalendarMemoStickerSpec,
} from './calendarStickyPresets';
import { getKoreanHolidayInfo } from '@/lib/utils/korean-holidays';
import { LEAVE_TYPE_META } from '@/lib/utils/hr-calc';
import type {
  CalendarMemoColorKey,
  CalendarMemoStickerKey,
  CalendarStickyMemo,
  Employee,
  LeaveRecord,
  Shipment,
} from '@/types/balesync';
import './lucian-calendar-memo.css';

export interface LucianCalendarMemoDrawerProps {
  selectedDate: string | null;
  memos: CalendarStickyMemo[];
  dayLeaves?: Array<{ leave: LeaveRecord; employee?: Employee }>;
  dayShipments?: Shipment[];
  dayVisaExpiring?: Employee[];
  readOnly?: boolean;
  canPrivate?: boolean;
  onClose: () => void;
  onShiftDate: (deltaDays: number) => void;
  onCreateMemo?: (payload: {
    dateKey: string;
    color: CalendarMemoColorKey;
    sticker: CalendarMemoStickerKey;
    title: string;
    content: string;
    isPinned: boolean;
    isPrivate?: boolean;
  }) => void;
  onUpdateMemo?: (
    id: string,
    patch: Partial<
      Pick<
        CalendarStickyMemo,
        'color' | 'sticker' | 'title' | 'content' | 'isPinned' | 'isDone' | 'isPrivate'
      >
    >
  ) => void;
  onDeleteMemo?: (id: string) => void;
}

function formatKoreanDateHeader(dateKey: string): {
  mainLabel: string;
  weekdayLabel: string;
  holidayName: string | null;
} {
  const d = new Date(`${dateKey}T00:00:00`);
  const dayNames = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const holiday = getKoreanHolidayInfo(dateKey);
  return {
    mainLabel: `${d.getMonth() + 1}월 ${d.getDate()}일`,
    weekdayLabel: dayNames[d.getDay()] || '',
    holidayName: holiday.holidayName || null,
  };
}

/**
 * '옷장정리' 이식 우측 스프링 슬라이드 포스트잇 메모 스튜디오 (#273 · #020 · #014 · #475)
 * + 해당 날짜 연차/휴가·컨테이너 출고·비자 만료 연동 요약 포함
 */
export function LucianCalendarMemoDrawer({
  selectedDate,
  memos,
  dayLeaves = [],
  dayShipments = [],
  dayVisaExpiring = [],
  readOnly = false,
  canPrivate = true,
  onClose,
  onShiftDate,
  onCreateMemo,
  onUpdateMemo,
  onDeleteMemo,
}: LucianCalendarMemoDrawerProps) {
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [color, setColor] = useState<CalendarMemoColorKey>('butter');
  const [washSeq, setWashSeq] = useState(0);
  const [sticker, setSticker] = useState<CalendarMemoStickerKey>('pin');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [justSavedBadge, setJustSavedBadge] = useState(false);
  const [navDirection, setNavDirection] = useState<'next' | 'prev' | null>(null);

  const prevDateRef = useRef<string | null>(selectedDate);
  const swatchBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [ringPos, setRingPos] = useState<{ x: number; y: number; ready: boolean }>({
    x: 0,
    y: 0,
    ready: false,
  });

  useEffect(() => {
    if (selectedDate && prevDateRef.current && selectedDate !== prevDateRef.current) {
      setNavDirection(selectedDate > prevDateRef.current ? 'next' : 'prev');
    } else {
      setNavDirection(null);
    }
    prevDateRef.current = selectedDate;
    setEditingMemoId(null);
    setTitle('');
    setContent('');
    setIsPinned(false);
    setIsPrivate(false);
  }, [selectedDate]);

  useEffect(() => {
    if (!selectedDate) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isComposerOpen) {
          setIsComposerOpen(false);
          setEditingMemoId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedDate, isComposerOpen, onClose]);

  const selectedColorIndex = useMemo(
    () => Math.max(0, CALENDAR_MEMO_COLORS.findIndex((c) => c.key === color)),
    [color]
  );

  useEffect(() => {
    if (!isComposerOpen) return;
    const btn = swatchBtnRefs.current[selectedColorIndex];
    if (!btn) return;
    setRingPos({
      x: btn.offsetLeft - 5,
      y: btn.offsetTop - 5,
      ready: true,
    });
  }, [isComposerOpen, selectedColorIndex]);

  const sortedMemos = useMemo(() => {
    return [...memos].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [memos]);

  const totalCount = sortedMemos.length;
  const doneCount = sortedMemos.filter((m) => m.isDone).length;
  const progressRatio = totalCount > 0 ? doneCount / totalCount : 0;
  const isAllDone = totalCount > 0 && doneCount === totalCount;

  if (!selectedDate) return null;

  const activeColorSpec = getCalendarMemoColorSpec(color);
  const activeStickerSpec = getCalendarMemoStickerSpec(sticker);
  const ActiveStickerIcon = activeStickerSpec.Icon;
  const headerInfo = formatKoreanDateHeader(selectedDate);
  const pageAnimClass =
    navDirection === 'next'
      ? 'lcm-page-enter-next'
      : navDirection === 'prev'
        ? 'lcm-page-enter-prev'
        : '';

  const handleSave = () => {
    if (readOnly || !content.trim()) return;
    if (editingMemoId) {
      onUpdateMemo?.(editingMemoId, {
        color,
        sticker,
        title: title.trim(),
        content: content.trim(),
        isPinned,
        isPrivate: canPrivate ? isPrivate : false,
      });
    } else {
      onCreateMemo?.({
        dateKey: selectedDate,
        color,
        sticker,
        title: title.trim(),
        content: content.trim(),
        isPinned,
        isPrivate: canPrivate ? isPrivate : false,
      });
    }
    setEditingMemoId(null);
    setTitle('');
    setContent('');
    setIsPinned(false);
    setIsPrivate(false);
    setIsComposerOpen(false);
    setJustSavedBadge(true);
    window.setTimeout(() => setJustSavedBadge(false), 1500);
  };

  return (
    <aside
      className="lcm-panel h-full max-h-[calc(100dvh-24px)] lg:max-h-none"
      aria-label="선택 날짜 포스트잇 메모 및 일정 패널"
    >
      {/* 상단 툴바 */}
      <div
        className="px-4 pt-3.5 pb-2.5 border-b flex items-center justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onShiftDate(-1)}
            className="lcm-nav-btn"
            title="전날"
            aria-label="전날"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onShiftDate(1)}
            className="lcm-nav-btn"
            title="다음날"
            aria-label="다음날"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span
            className="ml-1.5 text-xs font-mono font-bold"
            style={{ color: 'var(--ux-ink-3)' }}
          >
            {selectedDate}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="lcm-nav-btn"
          title="패널 닫기 (ESC)"
          aria-label="닫기"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 본문 */}
      <div
        key={selectedDate}
        className={`flex-1 overflow-y-auto p-4 space-y-4 ${pageAnimClass}`}
      >
        {/* 날짜 헤더 + #014 체크리스트 진행률 링 */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="text-xl font-extrabold tracking-tight">
                {headerInfo.mainLabel}
              </h3>
              <span className="text-xs font-semibold" style={{ color: 'var(--ux-ink-3)' }}>
                {headerInfo.weekdayLabel}
              </span>
            </div>
            {headerInfo.holidayName && (
              <span
                className="inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold"
                style={{ background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }}
              >
                {headerInfo.holidayName}
              </span>
            )}
          </div>

          {totalCount > 0 && (
            <div
              className={`lcm-ring ${isAllDone ? 'is-all' : ''}`}
              style={{ ['--p' as string]: progressRatio }}
              title={`완료 ${doneCount}/${totalCount}`}
            >
              <svg viewBox="0 0 44 44">
                <circle className="bg" cx="22" cy="22" r="18" />
                <circle className="fg" cx="22" cy="22" r="18" />
              </svg>
              <div className="lcm-ring-num">
                {doneCount}/{totalCount}
              </div>
              <div className="lcm-ring-done">
                <Check className="w-4 h-4" />
              </div>
            </div>
          )}
        </div>

        {/* 연동 일정 요약 (연차 · 컨테이너 출고 · 비자 만료) */}
        {(dayLeaves.length > 0 ||
          dayShipments.length > 0 ||
          dayVisaExpiring.length > 0) && (
          <div className="space-y-2">
            {dayVisaExpiring.map((emp) => (
              <div
                key={`visa-${emp.id}`}
                className="rounded-xl px-3 py-2 text-xs flex items-center gap-2 font-semibold"
                style={{
                  background: 'var(--ux-danger-soft)',
                  color: 'var(--ux-danger)',
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  [비자 만료일] {emp.name_ko} ({emp.visa_type})
                </span>
              </div>
            ))}

            {dayLeaves.map(({ leave, employee }) => (
              <div
                key={`lv-${leave.id}`}
                className="rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2"
                style={{
                  background:
                    leave.status === 'PENDING'
                      ? 'var(--ux-warn-soft)'
                      : 'var(--ux-mint-soft)',
                  color:
                    leave.status === 'PENDING'
                      ? 'var(--ux-warn)'
                      : 'var(--ux-mint)',
                }}
              >
                <span className="inline-flex items-center gap-1.5 font-bold truncate">
                  <CalendarOff className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {employee?.name_ko ?? '직원'} ·{' '}
                    {LEAVE_TYPE_META[leave.leave_type].shortLabel}
                  </span>
                </span>
                <span className="text-[10.5px] font-extrabold shrink-0">
                  {leave.status === 'PENDING'
                    ? '승인대기'
                    : leave.status === 'APPROVED'
                      ? '승인됨'
                      : '거부됨'}
                </span>
              </div>
            ))}

            {dayShipments.map((s) => (
              <div
                key={`sh-${s.id}`}
                className="rounded-xl px-3 py-2 text-xs flex items-center gap-2 font-semibold"
                style={{
                  background: 'var(--ux-accent-soft)',
                  color: 'var(--ux-accent)',
                }}
              >
                <Ship className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">[출고] {s.title}</span>
              </div>
            ))}
          </div>
        )}

        {/* 새 포스트잇 메모 버튼 (#475 모핑 필 버튼) */}
        {!readOnly && (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (isComposerOpen) {
                  setIsComposerOpen(false);
                  setEditingMemoId(null);
                } else {
                  setEditingMemoId(null);
                  setTitle('');
                  setContent('');
                  setIsPinned(false);
                  setIsPrivate(false);
                  setIsComposerOpen(true);
                }
              }}
              className={`lcm-morph-btn ${isComposerOpen ? 'is-open' : ''} ${
                justSavedBadge ? 'is-saved' : ''
              }`}
            >
              <span className="lcm-morph-icon">
                {justSavedBadge ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Plus className="w-3 h-3" />
                )}
              </span>
              <span>
                {justSavedBadge
                  ? '저장 완료!'
                  : isComposerOpen
                    ? '작성 닫기'
                    : '새 포스트잇 메모'}
              </span>
            </button>

            <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              총 {totalCount}개 메모
            </span>
          </div>
        )}

        {/* 포스트잇 작성기 (#020 리퀴드 스와치 + #475 16종 스티커) */}
        {!readOnly && isComposerOpen && (
          <div className="space-y-3">
            {/* 6색 스와치 */}
            <div className="flex items-center justify-between gap-2">
              <div className="lcm-swatch-row">
                {ringPos.ready && (
                  <span
                    className="lcm-swatch-ring"
                    style={{
                      transform: `translate(${ringPos.x}px, ${ringPos.y}px)`,
                    }}
                  />
                )}
                {CALENDAR_MEMO_COLORS.map((c, idx) => (
                  <button
                    key={c.key}
                    ref={(el) => {
                      swatchBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => {
                      if (c.key !== color) {
                        setColor(c.key);
                        setWashSeq((v) => v + 1);
                      }
                    }}
                    title={`${c.label} — ${c.subtitle}`}
                    className="lcm-swatch-btn"
                    style={{ ['--sw-c' as string]: c.swatchHex }}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold" style={{ color: 'var(--ux-ink-3)' }}>
                {activeColorSpec.label}
              </span>
            </div>

            {/* 라이브 포스트잇 입력 카드 */}
            <div
              className="lcm-live-note p-3.5 border space-y-2.5"
              style={{
                background: activeColorSpec.cardBg,
                borderColor: activeColorSpec.cardBorder,
                color: activeColorSpec.textColor,
              }}
            >
              {washSeq > 0 && (
                <div
                  key={washSeq}
                  className="lcm-liquid-wash"
                  style={{ background: activeColorSpec.cardBg }}
                />
              )}

              <div className="relative z-10 space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      background: activeColorSpec.isDarkSurface
                        ? 'rgba(255,255,255,0.12)'
                        : `${activeStickerSpec.tintHex}1f`,
                      color: activeColorSpec.isDarkSurface
                        ? '#FDE047'
                        : activeStickerSpec.tintHex,
                    }}
                  >
                    <ActiveStickerIcon className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="메모 제목 (선택)"
                    className="flex-1 bg-transparent text-xs font-extrabold focus:outline-none placeholder:opacity-55"
                    style={{ color: activeColorSpec.textColor }}
                  />
                </div>

                <textarea
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="일정, 비자 연장, 바이어 통화, 컨테이너 출고 메모를 적어주세요..."
                  className="w-full bg-transparent text-xs leading-relaxed resize-none focus:outline-none placeholder:opacity-55"
                  style={{ color: activeColorSpec.textColor }}
                />

                {/* 16종 스티커 팔레트 */}
                <div
                  className="grid grid-cols-8 gap-1 pt-2 border-t"
                  style={{
                    borderColor: activeColorSpec.isDarkSurface
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(15,23,42,0.08)',
                  }}
                >
                  {CALENDAR_MEMO_STICKERS.map((s) => {
                    const Icon = s.Icon;
                    const active = sticker === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setSticker(s.key)}
                        title={s.label}
                        className={`lcm-sticker-tile ${active ? 'is-active' : ''}`}
                        style={{ ['--stk-c' as string]: s.tintHex }}
                      >
                        <span className="lcm-sticker-badge">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 하단 옵션 (고정 / 나만보기) + 저장 */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsPinned((v) => !v)}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        background: isPinned
                          ? activeColorSpec.swatchHex
                          : 'rgba(15,23,42,0.08)',
                        color: isPinned ? '#FFFFFF' : activeColorSpec.textColor,
                      }}
                    >
                      <Pin className="w-3 h-3" />
                      <span>상단 고정</span>
                    </button>

                    {canPrivate && (
                      <button
                        type="button"
                        onClick={() => setIsPrivate((v) => !v)}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          background: isPrivate
                            ? '#D97706'
                            : 'rgba(15,23,42,0.08)',
                          color: isPrivate ? '#FFFFFF' : activeColorSpec.textColor,
                        }}
                        title="켜면 대표(Owner) 계정에서만 보이는 비공개 메모로 저장됩니다"
                      >
                        {isPrivate ? (
                          <Lock className="w-3 h-3" />
                        ) : (
                          <Globe className="w-3 h-3" />
                        )}
                        <span>{isPrivate ? '나만보기' : '사무실 공유'}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={!content.trim()}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white disabled:opacity-40 cursor-pointer"
                    style={{ background: 'var(--ux-accent)' }}
                  >
                    {editingMemoId ? '메모 수정' : '메모 붙이기'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 저장된 포스트잇 목록 */}
        {sortedMemos.length === 0 ? (
          <div
            className="lx-sub rounded-xl p-5 text-center text-xs"
            style={{ color: 'var(--ux-ink-3)' }}
          >
            {readOnly
              ? '이 날짜에 공유된 회사 일정 메모가 없습니다.'
              : '이 날짜에 붙은 포스트잇 메모가 없습니다. 위 버튼으로 첫 메모를 남겨보세요.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedMemos.map((memo) => {
              const cSpec = getCalendarMemoColorSpec(memo.color);
              const sSpec = getCalendarMemoStickerSpec(memo.sticker);
              const StkIcon = sSpec.Icon;

              return (
                <div
                  key={memo.id}
                  className="lcm-note-card"
                  style={{
                    ['--note-accent' as string]: cSpec.swatchHex,
                    ['--note-bg' as string]: cSpec.cardBg,
                    ['--note-border' as string]: cSpec.cardBorder,
                    ['--note-text' as string]: cSpec.textColor,
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMemo?.(memo.id, { isDone: !memo.isDone })
                        }
                        className={`lcm-chk mt-0.5 ${memo.isDone ? 'is-checked' : ''}`}
                        style={{ color: cSpec.mutedTextColor }}
                        aria-label="완료 체크"
                      >
                        <svg viewBox="0 0 24 24">
                          <path d="M6.5 12.5L10.3 16.2L17.8 8.5" />
                        </svg>
                      </button>
                    )}

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StkIcon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{
                            color: cSpec.isDarkSurface ? '#FDE047' : sSpec.tintHex,
                          }}
                        />
                        {memo.isPinned && (
                          <Pin className="w-3 h-3 shrink-0 opacity-75" />
                        )}
                        {memo.isPrivate && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-700">
                            <Lock className="w-2.5 h-2.5" />
                            나만보기
                          </span>
                        )}
                        {memo.title && (
                          <span
                            className={`lcm-strike-text text-xs font-extrabold ${
                              memo.isDone ? 'is-done' : ''
                            }`}
                          >
                            {memo.title}
                          </span>
                        )}
                      </div>

                      <p
                        className={`lcm-strike-text text-xs leading-relaxed whitespace-pre-line block ${
                          memo.isDone ? 'is-done' : ''
                        }`}
                      >
                        {memo.content}
                      </p>

                      <div
                        className="flex items-center justify-between gap-2 pt-1 text-[10.5px]"
                        style={{ color: cSpec.mutedTextColor }}
                      >
                        <span>
                          {memo.authorName || '관리자'} · {sSpec.label}
                        </span>
                        {!readOnly && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemoId(memo.id);
                                setColor(memo.color);
                                setSticker(memo.sticker);
                                setTitle(memo.title);
                                setContent(memo.content);
                                setIsPinned(memo.isPinned);
                                setIsPrivate(Boolean(memo.isPrivate));
                                setIsComposerOpen(true);
                              }}
                              className="p-1 rounded hover:bg-black/10 cursor-pointer"
                              title="수정"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMemo?.(memo.id)}
                              className="p-1 rounded hover:bg-black/10 cursor-pointer"
                              title="삭제"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
