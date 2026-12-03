'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { TabletSmartphone } from 'lucide-react';
import { readStoredDeviceToken } from '@/components/field/field-auth';
import { useBaleSync } from '@/lib/store/balesync-store';

/**
 * /field 루트 게이트웨이 페이지
 *
 * [설계 의도]
 * - 로컬스토리지 및 멀티탭 스토어 하이드레이션 완료 직후 저장된 기기 토큰(`balesync-field-device-token`)이
 *   현재 유효한 활성 기기(`is_active && is_paired`)인지 검사하여,
 *   유효하면 즉시 작업 카운터(`/field/work`)로, 없거나 해제되었으면 페어링 화면(`/field/pair`)으로 분기합니다.
 */
export default function FieldIndexPage() {
  const router = useRouter();
  const { isHydrated, getDeviceByToken } = useBaleSync();

  useEffect(() => {
    if (!isHydrated) return;

    const storedToken = readStoredDeviceToken();
    const activeDevice = storedToken ? getDeviceByToken(storedToken) : null;

    if (activeDevice) {
      router.replace('/field/work');
    } else {
      router.replace('/field/pair');
    }
  }, [getDeviceByToken, isHydrated, router]);

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 text-center">
      <div className="rounded-3xl bg-[#0F172A] border border-slate-700/80 px-8 py-10 max-w-md w-full shadow-2xl space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-400/35 flex items-center justify-center">
          <TabletSmartphone className="w-7 h-7 text-blue-400 animate-pulse" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-extrabold text-white">
            현장 기기 인증 확인 중...
          </h1>
          <p className="text-sm font-semibold text-slate-400">
            Checking Field Kiosk Session...
          </p>
        </div>
      </div>
    </main>
  );
}
