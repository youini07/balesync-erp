import type { Metadata, Viewport } from 'next';
import '@/styles/lucian-tokens.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.onnurild.com'),
  title: '온누리LD무역 (Onnuri LD Trading) · 헌옷 수출 · 통합 ERP',
  description:
    '온누리엘디 무역(Onnuri LD Trading Co., Ltd.) 공식 회사소개 홈페이지 및 사내 전용 통합 ERP 시스템',
  openGraph: {
    siteName: '온누리LD무역 (Onnuri LD Trading)',
    locale: 'ko_KR',
    type: 'website',
    url: 'https://www.onnurild.com',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: '온누리LD ERP',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icon.svg?v=2', type: 'image/svg+xml' },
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
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700;800&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-blue-500/20">
        {children}
      </body>
    </html>
  );
}
