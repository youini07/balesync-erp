import type { Metadata, Viewport } from 'next';
import React from 'react';
import { BaleSyncProvider } from '@/lib/store/balesync-store';

/**
 * 현장 베일 카운터 독립 PWA 웹앱 레이아웃 (/field/*)
 * - /manifest-field.webmanifest 를 바인딩하여 공장 태블릿·스마트폰 홈 화면에 독립 앱으로 설치됩니다.
 * - 아이콘은 온누리LD무역 공식 골드 LD 마크로 통일되어 있습니다.
 */
export const metadata: Metadata = {
  title: '온누리LD 현장 (Onnuri LD Field) — 베일 카운터',
  description: '온누리LD무역 현장 작업자 전용 베일 카운터 및 기기 페어링 웹앱',
  manifest: '/manifest-field.webmanifest',
  appleWebApp: {
    capable: true,
    title: '온누리LD 현장',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icon-192.png?v=2', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png?v=2', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#2A2A34',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function FieldLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // 공개 홈페이지(/)와 스토어를 격리하기 위해 /field/* 하위에서만 실시간 ERP 프로바이더를 마운트합니다.
  return <BaleSyncProvider>{children}</BaleSyncProvider>;
}
