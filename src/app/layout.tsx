import type { Metadata, Viewport } from 'next';
import '@/styles/lucian-tokens.css';
import './globals.css';
import { BaleSyncProvider } from '@/lib/store/balesync-store';

export const metadata: Metadata = {
  title: 'BaleSync ERP — 헌옷 베일 수출 실시간 재고·생산·선적 관제',
  description:
    '헌옷 압축 베일(Bale) 수출 공장용 PC 통합 관제(/admin) 및 현장 작업자 키오스크 PWA(/field) 실시간 수불 원장 시스템',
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
