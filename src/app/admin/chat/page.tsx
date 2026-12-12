import React, { Suspense } from 'react';
import { AdminChatDesk } from '@/components/admin/chat/AdminChatDesk';

/**
 * 온누리LD무역 — 실시간 자동 번역 상담실 페이지 (/admin/chat)
 */
export default function AdminChatPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm opacity-60">
          실시간 상담실 불러오는 중...
        </div>
      }
    >
      <AdminChatDesk />
    </Suspense>
  );
}
