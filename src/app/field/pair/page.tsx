'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, ArrowRight, Boxes, CheckCircle2 } from 'lucide-react';
import {
  clearStoredDeviceToken,
  readStoredDeviceToken,
  writeStoredDeviceToken,
} from '@/components/field/field-auth';
import { LucianPinKeypad, type LucianPinVerifyResult } from '@/components/lucian';
import { getCategoryLabel } from '@/constants/categories';
import { useBaleSync } from '@/lib/store/balesync-store';

/**
 * 현장 기기 페어링 화면 (/field/pair)
 * - QR 스캔(`?pin=XXXXXX`) 진입 시 `isServerSynced` 완료 직후 자동 검증하여
 *   신규 스마트폰에서도 PC가 방금 발급한 PIN이 100% 정상 페어링됩니다.
 */
function FieldPairContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    state,
    isHydrated,
    isServerSynced,
    pairDeviceByPin,
    getDeviceByToken,
    heartbeatDevice,
  } = useBaleSync();

  const urlPinParam = searchParams.get('pin')?.trim() ?? '';
  const urlTokenParam = searchParams.get('token')?.trim() ?? '';
  const isRevokedNotice = searchParams.get('revoked') === '1';

  const redirectTimerRef = useRef<number | null>(null);
  const autoHandledRef = useRef<boolean>(false);

  const [quickPinTrigger, setQuickPinTrigger] = useState<{
    pin: string;
    nonce: number;
  }>({ pin: '', nonce: 0 });
  const [urlError, setUrlError] = useState('');
  const [existingToken, setExistingToken] = useState<string | null>(null);

  useEffect(() => {
    setExistingToken(readStoredDeviceToken());
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const existingDevice = useMemo(() => {
    if (!isHydrated || !existingToken) return null;
    return getDeviceByToken(existingToken);
  }, [existingToken, getDeviceByToken, isHydrated]);

  const activeDevices = useMemo(
    () => state.devices.filter((d) => d.is_active),
    [state.devices]
  );

  const handlePinComplete = useCallback(
    (pin: string): LucianPinVerifyResult => {
      setUrlError('');
      const res = pairDeviceByPin(pin);
      if (res.ok && res.device) {
        writeStoredDeviceToken(res.device.device_token);
        setExistingToken(res.device.device_token);
        if (redirectTimerRef.current !== null) {
          window.clearTimeout(redirectTimerRef.current);
        }
        redirectTimerRef.current = window.setTimeout(() => {
          router.replace('/field/work');
        }, 420);
        return { ok: true };
      }
      return {
        ok: false,
        error: res.error || 'PIN 번호가 일치하지 않거나 만료되었습니다.',
      };
    },
    [pairDeviceByPin, router]
  );

  // QR URL 접속 시 서버 최신 PIN 목록 동기화(isServerSynced) 완료 후 자동 검증
  useEffect(() => {
    if (!isServerSynced || autoHandledRef.current) return;

    if (urlPinParam) {
      autoHandledRef.current = true;
      const digits = urlPinParam.replace(/\D/g, '').slice(0, 6);
      if (digits.length === 6) {
        setQuickPinTrigger((prev) => ({ pin: digits, nonce: prev.nonce + 1 }));
      } else {
        setUrlError('QR 링크의 PIN 형식이 올바르지 않습니다.');
      }
      return;
    }

    if (urlTokenParam) {
      autoHandledRef.current = true;
      const matched = state.devices.find((d) => d.device_token === urlTokenParam);
      if (!matched || !matched.is_active) {
        clearStoredDeviceToken();
        setUrlError('연결이 해제된 기기입니다. 새 PIN을 입력해 주세요.');
        return;
      }
      writeStoredDeviceToken(matched.device_token);
      heartbeatDevice(matched.device_token);
      router.replace('/field/work');
    }
  }, [heartbeatDevice, isServerSynced, router, state.devices, urlPinParam, urlTokenParam]);

  const waitingForQrSync = Boolean((urlPinParam || urlTokenParam) && !isServerSynced);

  return (
    <div
      className="min-h-dvh flex flex-col justify-between px-4 py-5 max-w-md mx-auto"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white"
            style={{ background: 'var(--ux-accent)' }}
          >
            <Boxes className="w-4 h-4" />
          </span>
          <div>
            <div className="text-sm font-bold leading-none">BaleSync Field</div>
            <div
              className="text-[11px] mt-1 leading-none"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              현장 기기 연결 (Device Pairing)
            </div>
          </div>
        </div>

        <Link href="/admin/devices" className="lx-btn-ghost text-xs px-3 py-1.5">
          PC 관리
        </Link>
      </header>

      <main className="my-auto py-6 space-y-4">
        {isRevokedNotice && (
          <div
            className="rounded-xl p-3 flex items-center gap-2 text-xs font-medium"
            style={{ background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>관리자에 의해 연결이 해제되었습니다. 새 PIN을 입력해 주세요.</span>
          </div>
        )}

        {urlError && (
          <div
            className="rounded-xl p-3 text-xs font-medium"
            style={{ background: 'var(--ux-warn-soft)', color: 'var(--ux-warn)' }}
          >
            {urlError}
          </div>
        )}

        {existingDevice && !urlPinParam && !urlTokenParam && !isRevokedNotice && (
          <Link
            href="/field/work"
            className="rounded-xl p-3 flex items-center justify-between gap-2 text-xs font-semibold transition-opacity hover:opacity-90"
            style={{ background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{existingDevice.device_name} 이어서 작업</span>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        )}

        <div className="text-center space-y-1">
          <h1 className="text-lg font-extrabold tracking-tight">6자리 PIN 번호 입력</h1>
          <p className="text-xs" style={{ color: 'var(--ux-ink-2)' }}>
            PC 기기 관리 화면의 PIN을 입력하세요 (Enter 6-digit PIN)
          </p>
        </div>

        {waitingForQrSync || !isHydrated ? (
          <div
            className="lx-card h-80 flex items-center justify-center text-xs"
            style={{ color: 'var(--ux-ink-2)' }}
          >
            PC 서버와 페어링 정보 동기화 중...
          </div>
        ) : (
          <div className="flex justify-center">
            <LucianPinKeypad
              key={quickPinTrigger.nonce}
              initialPin={quickPinTrigger.pin || undefined}
              shuffle={false}
              onComplete={handlePinComplete}
            />
          </div>
        )}
      </main>

      <footer
        className="pt-3 border-t space-y-2"
        style={{ borderColor: 'var(--ux-line)' }}
      >
        <div
          className="text-[11px] text-center font-medium"
          style={{ color: 'var(--ux-ink-3)' }}
        >
          빠른 연결 (Quick Pair)
        </div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {activeDevices.slice(0, 4).map((dev) => (
            <button
              key={dev.id}
              type="button"
              onClick={() => {
                setUrlError('');
                setQuickPinTrigger((prev) => ({
                  pin: dev.pairing_pin,
                  nonce: prev.nonce + 1,
                }));
              }}
              className="lx-btn-ghost px-2.5 py-1.5 text-[11px] cursor-pointer"
            >
              <span className="font-mono font-bold" style={{ color: 'var(--ux-accent)' }}>
                {dev.pairing_pin}
              </span>{' '}
              <span style={{ color: 'var(--ux-ink-2)' }}>
                {getCategoryLabel(dev.assigned_category, true).split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}

export default function FieldPairPage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-dvh flex items-center justify-center text-xs"
          style={{ background: 'var(--ux-page)', color: 'var(--ux-ink-3)' }}
        >
          로딩 중 (Loading)...
        </div>
      }
    >
      <FieldPairContent />
    </Suspense>
  );
}
