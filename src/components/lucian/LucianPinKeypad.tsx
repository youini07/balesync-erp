// Lucian UX/UI Prompt #480 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#480
// Lucian UX/UI Prompt #406 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#406
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import './LucianPinKeypad.css';

export interface LucianPinVerifyResult {
  ok: boolean;
  error?: string;
}

export interface LucianPinKeypadProps {
  /** 6자리 입력 완료 시 검증 핸들러 (동기 또는 비동기 Promise 지원) */
  onComplete: (
    pin: string
  ) => Promise<LucianPinVerifyResult> | LucianPinVerifyResult;
  /** 키패드 셔플 여부 (현장 작업자 편의를 위해 기본값 false: 1~9, 0 정배열) */
  shuffle?: boolean;
  /** QR 스캔 URL(?pin=...) 등으로 전달된 초기 PIN */
  initialPin?: string;
  /** 상단 안내 문구 */
  title?: string;
  /** 표시 언어 ('ko' | 'en') */
  lang?: 'ko' | 'en';
  /** 추가 클래스 */
  className?: string;
}

const ORDERED_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

function createShuffledDigits(): string[] {
  const arr = [...ORDERED_DIGITS];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 6자리 인증 슬롯(#406) + 터치 숫자 키패드(#480) 결합 컴포넌트
 * - 숫자 입력 시 슬롯 내부 숫자가 통통 튀어 오르며(.is-pop),
 * - 검증 성공 시 6칸이 중앙으로 모여 민트색 체크 원으로 합쳐지고(.is-merge),
 * - 검증 실패 시 붉게 흔들린 뒤(.is-err.is-shake) 자동으로 초기화됩니다.
 * - 물리 키보드 숫자/백스페이스 및 클립보드 붙여넣기(Ctrl+V)를 완벽 지원합니다.
 */
export function LucianPinKeypad({
  onComplete,
  shuffle = false,
  initialPin,
  title,
  lang = 'ko',
  className = '',
}: LucianPinKeypadProps) {
  const isEn = lang === 'en';
  const resolvedTitle =
    title ?? (isEn ? 'Enter 6-Digit Pairing PIN' : '페어링 PIN 6자리 입력 (Enter 6-Digit PIN)');
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLParagraphElement>(null);
  const timersRef = useRef<number[]>([]);
  const unmountedRef = useRef(false);
  const busyRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [slots, setSlots] = useState<string[]>(['', '', '', '', '', '']);
  const slotsRef = useRef<string[]>(['', '', '', '', '', '']);
  const [popCounts, setPopCounts] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [cursorIndex, setCursorIndex] = useState<number>(0);

  // SSR/클라이언트 하이드레이션 일치를 위해 첫 렌더는 항상 정배열로 시작하고, shuffle=true면 마운트 직후 섞음
  const [keypadDigits, setKeypadDigits] = useState<string[]>(ORDERED_DIGITS);
  const [mixingKeys, setMixingKeys] = useState(false);
  const [pressedDigit, setPressedDigit] = useState<string | null>(null);

  const [phase, setPhase] = useState<'idle' | 'checking' | 'success' | 'error'>('idle');
  const [errorText, setErrorText] = useState<string>('');
  const [headerText, setHeaderText] = useState<string>(resolvedTitle);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!unmountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    const savedTimers = timersRef.current;
    return () => {
      unmountedRef.current = true;
      savedTimers.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (phase === 'idle') {
      setHeaderText(resolvedTitle);
    }
  }, [resolvedTitle, phase]);

  const runShuffle = useCallback(
    (animate: boolean) => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const next = shuffle ? createShuffledDigits() : ORDERED_DIGITS;
      if (!animate || reduced) {
        setKeypadDigits(next);
        setMixingKeys(false);
        return;
      }
      setMixingKeys(true);
      scheduleTimer(() => {
        setKeypadDigits(next);
        setMixingKeys(false);
      }, 170);
    },
    [scheduleTimer, shuffle]
  );

  useEffect(() => {
    if (shuffle) {
      runShuffle(false);
    } else {
      setKeypadDigits(ORDERED_DIGITS);
    }
  }, [shuffle, runShuffle]);

  const flashKey = useCallback(
    (keyToken: string) => {
      setPressedDigit(keyToken);
      scheduleTimer(() => {
        setPressedDigit((cur) => (cur === keyToken ? null : cur));
      }, 140);
    },
    [scheduleTimer]
  );

  const swapHeader = useCallback((text: string) => {
    setHeaderText(text);
    const el = titleRef.current;
    if (el) {
      el.classList.remove('is-swap');
      void el.offsetWidth;
      el.classList.add('is-swap');
    }
  }, []);

  const verifyPin = useCallback(
    async (pinCode: string) => {
      if (busyRef.current || pinCode.length !== 6) return;
      busyRef.current = true;
      setPhase('checking');
      setErrorText('');

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let result: LucianPinVerifyResult;
      try {
        result = await Promise.resolve(onCompleteRef.current(pinCode));
      } catch (err) {
        result = {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'PIN 확인 중 오류가 발생했습니다 (Verification Failed)',
        };
      }

      if (unmountedRef.current) return;

      if (result.ok) {
        setPhase('success');
        swapHeader(isEn ? 'Device Paired!' : '기기 페어링 완료 (Device Paired)');
        // 성공 후 상위 라우터 이동을 기다리되, 같은 화면에 머무는 시연 상황이면 2.4초 뒤 재입력 가능 상태로 복귀
        scheduleTimer(() => {
          const empty = ['', '', '', '', '', ''];
          slotsRef.current = empty;
          setSlots(empty);
          setCursorIndex(0);
          setPhase('idle');
          swapHeader(resolvedTitle);
          busyRef.current = false;
        }, reduced ? 1200 : 2400);
        return;
      }

      // 실패: 붉은 흔들림 후 자동 초기화
      setPhase('error');
      setErrorText(
        result.error ||
          (isEn
            ? 'Invalid or expired PIN. Please try again.'
            : '유효하지 않거나 만료된 PIN입니다 (Invalid or Expired PIN)')
      );

      scheduleTimer(() => {
        const empty = ['', '', '', '', '', ''];
        slotsRef.current = empty;
        setSlots(empty);
        setCursorIndex(0);
        setPhase('idle');
        if (shuffle) {
          runShuffle(true);
        }
        busyRef.current = false;
      }, reduced ? 300 : 680);
    },
    [isEn, resolvedTitle, runShuffle, scheduleTimer, shuffle, swapHeader]
  );

  const applyDigitsFrom = useCallback(
    (startIndex: number, rawDigits: string) => {
      if (busyRef.current) return;
      const clean = rawDigits.replace(/\D/g, '');
      if (!clean) return;

      const base = [...slotsRef.current];
      const targetStart = clean.length >= 6 ? 0 : Math.max(0, Math.min(5, startIndex));
      const changedIndices: number[] = [];

      for (let j = 0; j < clean.length && targetStart + j < 6; j += 1) {
        base[targetStart + j] = clean[j];
        changedIndices.push(targetStart + j);
      }

      slotsRef.current = base;
      setSlots(base);
      setErrorText('');
      setPopCounts((prev) =>
        prev.map((c, idx) => (changedIndices.includes(idx) ? c + 1 : c))
      );

      const nextEmpty = base.findIndex((ch) => ch === '');
      if (nextEmpty === -1) {
        setCursorIndex(-1);
        const fullPin = base.join('');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        scheduleTimer(() => {
          void verifyPin(fullPin);
        }, reduced ? 0 : 180);
      } else {
        setCursorIndex(nextEmpty);
      }
    },
    [scheduleTimer, verifyPin]
  );

  const handleDigitInput = useCallback(
    (digit: string) => {
      if (busyRef.current) return;
      const firstEmpty = slotsRef.current.findIndex((ch) => ch === '');
      const idx =
        cursorIndex >= 0 && cursorIndex < 6 && slotsRef.current[cursorIndex] === ''
          ? cursorIndex
          : firstEmpty;
      if (idx < 0 || idx >= 6) return;
      applyDigitsFrom(idx, digit);
    },
    [applyDigitsFrom, cursorIndex]
  );

  const handleBackspace = useCallback(() => {
    if (busyRef.current) return;
    const cur = [...slotsRef.current];
    let targetIdx = cursorIndex;

    if (targetIdx < 0 || targetIdx >= 6) {
      targetIdx = 5;
    }

    if (cur[targetIdx]) {
      cur[targetIdx] = '';
    } else {
      // 마지막으로 채워진 칸을 찾아 지움
      let lastFilled = -1;
      for (let i = Math.min(5, targetIdx); i >= 0; i -= 1) {
        if (cur[i]) {
          lastFilled = i;
          break;
        }
      }
      if (lastFilled === -1) {
        for (let i = 5; i >= 0; i -= 1) {
          if (cur[i]) {
            lastFilled = i;
            break;
          }
        }
      }
      if (lastFilled === -1) return;
      cur[lastFilled] = '';
      targetIdx = lastFilled;
    }

    slotsRef.current = cur;
    setSlots(cur);
    setCursorIndex(targetIdx);
  }, [cursorIndex]);

  const handleClearAll = useCallback(() => {
    if (busyRef.current) return;
    const empty = ['', '', '', '', '', ''];
    slotsRef.current = empty;
    setSlots(empty);
    setCursorIndex(0);
    setErrorText('');
  }, []);

  // initialPin 지원 (React StrictMode 이중 마운트 시 첫 번째 가짜 마운트의 타이머는 즉시 취소되어 1회용 토큰 중복 소진을 원천 방지)
  useEffect(() => {
    const clean = (initialPin ?? '').replace(/\D/g, '').slice(0, 6);
    if (!clean) return;

    const nextSlots = ['', '', '', '', '', ''];
    for (let i = 0; i < clean.length; i += 1) {
      nextSlots[i] = clean[i];
    }
    slotsRef.current = nextSlots;
    setSlots(nextSlots);
    setPopCounts((prev) => prev.map((c, i) => (i < clean.length ? c + 1 : c)));
    setCursorIndex(clean.length < 6 ? clean.length : -1);

    if (clean.length === 6) {
      const autoTimer = window.setTimeout(() => {
        if (!unmountedRef.current) {
          void verifyPin(clean);
        }
      }, 220);
      return () => window.clearTimeout(autoTimer);
    }
    return undefined;
  }, [initialPin, verifyPin]);

  // 전역 키보드(0~9, Backspace, 좌우 화살표) 및 붙여넣기(Ctrl+V) 지원
  useEffect(() => {
    const isExternalInputFocused = () => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return false;
      if (rootRef.current?.contains(active)) return false;
      const tag = active.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isExternalInputFocused() || busyRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        flashKey(e.key);
        handleDigitInput(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        flashKey('del');
        handleBackspace();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCursorIndex((prev) => Math.max(0, (prev < 0 ? 5 : prev) - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCursorIndex((prev) => Math.min(5, (prev < 0 ? 0 : prev) + 1));
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      if (isExternalInputFocused() || busyRef.current) return;
      const text = e.clipboardData?.getData('text') ?? '';
      const digits = text.replace(/\D/g, '');
      if (!digits) return;
      e.preventDefault();
      applyDigitsFrom(0, digits.slice(0, 6));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [applyDigitsFrom, flashKey, handleBackspace, handleDigitInput]);

  const filledCount = slots.filter(Boolean).length;
  const topNineDigits = keypadDigits.slice(0, 9);
  const tenthDigit = keypadDigits[9] ?? '0';

  return (
    <div ref={rootRef} className={`ux u480 ${className}`.trim()}>
      <section className="u480-c" aria-label="PIN 키패드 (PIN Security Keypad)">
        <p
          ref={titleRef}
          className="u480-t"
          style={phase === 'success' ? { color: 'var(--ux-mint)' } : undefined}
        >
          {headerText}
        </p>

        <div className="u406-wrap">
          <div
            className={`u406-row ${phase === 'checking' ? 'is-busy' : ''} ${
              phase === 'success' ? 'is-merge' : ''
            } ${phase === 'error' ? 'is-err is-shake' : ''}`.trim()}
            role="group"
            aria-label="인증 코드 6자리 (6-Digit Verification Slots)"
          >
            {slots.map((ch, idx) => {
              const isCurrent = phase === 'idle' && cursorIndex === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`u406-b ${ch ? 'is-fill' : ''} ${
                    isCurrent ? 'is-cur' : ''
                  }`.trim()}
                  aria-label={`PIN ${idx + 1}번째 자리 (${ch ? `입력됨 ${ch}` : '비어 있음'})`}
                  style={
                    {
                      '--i': idx,
                      '--mx': `${(2.5 - idx) * 50}px`,
                      '--d': Math.abs(2.5 - idx) * 2,
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    if (!busyRef.current) setCursorIndex(idx);
                  }}
                >
                  <span
                    key={popCounts[idx]}
                    className={`u406-g ${ch && popCounts[idx] > 0 ? 'is-pop' : ''}`.trim()}
                    aria-hidden="true"
                  >
                    {ch}
                  </span>
                </button>
              );
            })}
          </div>

          <svg className="u406-ck" viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="30" />
            <path d="M18 30.5l8 8L42.5 22" />
          </svg>
        </div>

        <p className={`u480-m ${errorText ? 'is-on' : ''}`.trim()} aria-live="polite">
          {errorText}
        </p>

        <div
          className={`u480-pad ${phase !== 'idle' ? 'is-lock' : ''}`.trim()}
          role="group"
          aria-label="숫자 키패드 (Numeric Pad)"
        >
          {topNineDigits.map((dg, idx) => (
            <button
              key={`k-${idx}`}
              type="button"
              className={`u480-k ${pressedDigit === dg ? 'is-down' : ''} ${
                mixingKeys ? 'is-mix' : ''
              }`.trim()}
              onPointerDown={() => flashKey(dg)}
              onClick={() => handleDigitInput(dg)}
            >
              <span>{dg}</span>
            </button>
          ))}

          {shuffle ? (
            <button
              type="button"
              className={`u480-k u480-fn ${pressedDigit === 'mix' ? 'is-down' : ''}`.trim()}
              onPointerDown={() => flashKey('mix')}
              onClick={() => {
                if (!busyRef.current) runShuffle(true);
              }}
            >
              <span>{isEn ? 'Shuffle' : '재배열'}</span>
            </button>
          ) : (
            <button
              type="button"
              className={`u480-k u480-fn ${pressedDigit === 'clr' ? 'is-down' : ''}`.trim()}
              onPointerDown={() => flashKey('clr')}
              onClick={handleClearAll}
            >
              <span>{isEn ? 'Clear' : '초기화'}</span>
            </button>
          )}

          <button
            type="button"
            className={`u480-k ${pressedDigit === tenthDigit ? 'is-down' : ''} ${
              mixingKeys ? 'is-mix' : ''
            }`.trim()}
            onPointerDown={() => flashKey(tenthDigit)}
            onClick={() => handleDigitInput(tenthDigit)}
          >
            <span>{tenthDigit}</span>
          </button>

          <button
            type="button"
            className={`u480-k u480-fn ${pressedDigit === 'del' ? 'is-down' : ''}`.trim()}
            aria-label="한 자리 지우기 (Backspace)"
            onPointerDown={() => flashKey('del')}
            onClick={handleBackspace}
          >
            <span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-6-6.5Z" />
                <path d="m11.5 9.5 5 5m0-5-5 5" />
              </svg>
            </span>
          </button>
        </div>
      </section>

      <p className="u480-live" role="status" aria-live="polite">
        {phase === 'success'
          ? isEn
            ? 'Device pairing verified'
            : '기기 페어링 인증 완료'
          : errorText ||
            (isEn ? `${filledCount} digits entered` : `${filledCount}자리 입력됨`)}
      </p>
    </div>
  );
}
