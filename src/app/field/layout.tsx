import type { Metadata } from 'next';
import '@/components/field/field-kiosk.css';

export const metadata: Metadata = {
  title: 'BaleSync Field Kiosk — 현장 작업자 카운터 & 계근 (Field Worker PWA)',
  description:
    '헌옷 베일 압축 현장 작업자용 유성매직 마대 표기 안내, 원터치 생산 수량 카운터 및 파트별 쓰레기 계근 키오스크',
};

/**
 * 현장 모바일/태블릿 키오스크 전용 레이아웃 (/field/*)
 *
 * [설계 의도]
 * - 장갑 터치 중 의도치 않은 텍스트 드래그 선택으로 인한 오작동을 막기 위해 루트에 `select-none`을 기본 적용하되,
 *   검색창·날짜·무게 입력창에는 개별적으로 `select-text`를 부여해 키보드/복사 입력 호환성을 유지합니다.
 * - 어둡고 먼지 많은 창고에서도 시인성이 극대화되도록 다크 슬레이트(`#0B1120`) 고대비 배경을 강제합니다.
 */
export default function FieldLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div
      data-theme="dark"
      className="dark min-h-dvh w-full overflow-x-hidden bg-[#0B1120] text-slate-100 select-none"
    >
      {children}
    </div>
  );
}
