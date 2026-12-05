import type { Metadata, Viewport } from 'next';
import '@/styles/lucian-tokens.css';
import './globals.css';
import { BaleSyncProvider } from '@/lib/store/balesync-store';

export const metadata: Metadata = {
  title: '온누리엘디 무역 · BaleSync ERP — 수출 재고·생산·선적 관제',
  description:
    '온누리엘디 무역(Onnuri LD Trading) 압축 베일(Bale) 수출 공장용 PC 통합 관제(/admin) 및 현장 작업자 키오스크(/field) 실시간 수불 원장 시스템',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#0B0E17',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark" data-theme="dark" suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-blue-500/25">
        <BaleSyncProvider>{children}</BaleSyncProvider>
      </body>
    </html>
  );
}
