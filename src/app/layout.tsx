import type { Metadata, Viewport } from 'next';
import '@/styles/lucian-tokens.css';
import './globals.css';
import { BaleSyncProvider } from '@/lib/store/balesync-store';

export const metadata: Metadata = {
  title: '온누리엘디 무역 (Onnuri LD Trading) · 전용 통합 ERP',
  description:
    '온누리엘디 무역(Onnuri LD Trading) 사내 전용 일정·생산·재고·컨테이너 선적·직원 비자·급여 통합 관제 시스템',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#090C12',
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
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-blue-500/20">
        <BaleSyncProvider>{children}</BaleSyncProvider>
      </body>
    </html>
  );
}
