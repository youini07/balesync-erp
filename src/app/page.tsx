import React from 'react';
import type { Metadata } from 'next';
import { HomePageClient } from '@/components/home/HomePageClient';
import { detectHomePanelMedia } from '@/lib/server/home-media';
import { getPublicCatalogData } from '@/lib/utils/public-catalog';

export const metadata: Metadata = {
  title:
    '온누리LD무역 (Onnuri LD Trading) · 대한민국 헌옷 · 구제의류 · 보루 수출 전문기업',
  description:
    '7대 표준 카테고리 · 194종 정밀 선별, 45~100kg 유압 압축 베일, 20ft/40ft HQ 직수출. 자체 실시간 ERP 검수로 오차 없는 정량·정품 컨테이너를 공급합니다. (Korean Used Clothing & Wiping Rags Exporter, HS 6309 / 6310)',
  keywords: [
    '온누리LD무역',
    '온누리엘디 무역',
    'Onnuri LD Trading',
    '헌옷 수출',
    '구제의류 수출',
    '보루 수출',
    '압축 베일',
    'Korean used clothing exporter',
    'second hand clothes bale Korea',
    'wiping rags HS 6310',
    'HS 6309',
  ],
  alternates: {
    canonical: 'https://www.onnurild.com/',
  },
  openGraph: {
    title: '온누리LD무역 (Onnuri LD Trading) · 헌옷 · 구제의류 · 보루 수출 전문기업',
    description:
      '7대 표준 카테고리 · 194종 정밀 선별, 45~100kg 유압 압축 베일, 20ft/40ft HQ 직수출. 자체 실시간 ERP 검수로 오차 없는 정량·정품 컨테이너를 공급합니다.',
    url: 'https://www.onnurild.com/',
    siteName: '온누리LD무역 (Onnuri LD Trading)',
    locale: 'ko_KR',
    type: 'website',
    images: [
      {
        url: '/images/home/hero-warehouse.jpg?v=2',
        width: 1600,
        height: 900,
        alt: '온누리LD무역 수출용 압축 베일 전용 창고 (Onnuri LD Trading Bale Warehouse)',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '온누리LD무역 (Onnuri LD Trading) · 헌옷 수출 전문기업',
    description:
      '7대 표준 카테고리 · 194종 정밀 선별, 45~100kg 유압 압축 베일, 20ft/40ft HQ 직수출.',
    images: ['/images/home/hero-warehouse.jpg?v=2'],
  },
};

/**
 * 온누리LD무역 공식 회사소개 홈페이지 (/) — 정적 프리렌더 서버 컴포넌트
 *
 * [보안 의도]
 * getPublicCatalogData()를 서버에서 실행해 unit_price(단가)와 내부 재고가 완전히 제외된
 * 194종 공개 품목 목록만 클라이언트로 전달합니다.
 */
export default function HomePage() {
  const { items, categories, totalCount, majorCount } = getPublicCatalogData();
  const panelMedia = detectHomePanelMedia();

  return (
    <HomePageClient
      items={items}
      categories={categories}
      totalCount={totalCount}
      majorCount={majorCount}
      panelMedia={panelMedia}
    />
  );
}
