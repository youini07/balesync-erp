import type { Metadata, Viewport } from 'next';
import React from 'react';

/**
 * 직원 전용 모바일 독립 PWA 웹앱 레이아웃 (/staff)
 * - /manifest-staff.webmanifest 를 바인딩하여 현장 베일 카운터(/field)와 별개의 앱으로 홈 화면에 설치됩니다.
 * - 아이콘은 온누리LD무역 공식 골드 LD 마크로 통일되어 있습니다.
 */
export const metadata: Metadata = {
  title: '온누리LD 직원앱 (Onnuri LD Staff Portal)',
  description: '온누리LD무역 직원 전용 모바일 웹앱 — 프로필·비자·근무시간·연차신청·일정',
  manifest: '/manifest-staff.webmanifest',
  appleWebApp: {
    capable: true,
    title: '온누리LD 직원',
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

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
