// Lucian UX/UI Prompt Component Suite for BaleSync ERP · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/

export {
  LucianRollingKpi,
  type LucianRollingKpiProps,
  type LucianKpiTone,
} from './LucianRollingKpi';

export {
  LucianStepper,
  type LucianStepperProps,
} from './LucianStepper';

export {
  LucianProportionBar,
  type LucianProportionBarProps,
  type LucianProportionSegment,
} from './LucianProportionBar';

export {
  LucianPillTabs,
  type LucianPillTabsProps,
  type LucianPillTabItem,
} from './LucianPillTabs';

export {
  LucianStageGate,
  type LucianStageGateProps,
  type ShipmentGateStatus,
} from './LucianStageGate';

export {
  LucianSpringSwitch,
  type LucianSpringSwitchProps,
} from './LucianSpringSwitch';

export {
  LucianUndoToast,
  type LucianUndoToastProps,
  type LucianToastItem,
} from './LucianUndoToast';

export {
  LucianPinKeypad,
  type LucianPinKeypadProps,
  type LucianPinVerifyResult,
} from './LucianPinKeypad';

export {
  LucianBottomTabBar,
  type LucianBottomTabBarProps,
  type LucianBottomTabItem,
} from './LucianBottomTabBar';

export {
  LucianQrShareCard,
  type LucianQrShareCardProps,
} from './LucianQrShareCard';

export {
  LucianDownloadButton,
  type LucianDownloadButtonProps,
} from './LucianDownloadButton';

export { LucianThemeToggle } from './LucianThemeToggle';

export {
  LucianEmptyFilterState,
  type LucianEmptyFilterStateProps,
  type LucianFilterRelaxOption,
  type LucianQuickQuerySuggestion,
} from './LucianEmptyFilterState';

export {
  LucianDeviceRadar,
  type LucianDeviceRadarProps,
  type LucianRadarDeviceNode,
} from './LucianDeviceRadar';

export {
  LucianPayTypePicker,
  type LucianPayTypePickerProps,
} from './LucianPayTypePicker';

export {
  LucianProfitWaterfall,
  type LucianProfitWaterfallProps,
} from './LucianProfitWaterfall';

export {
  LucianExportMarquee,
  type LucianExportMarqueeProps,
  type ExportPortTickerItem,
} from './LucianExportMarquee';

export {
  LucianLiveChatWidget,
  type LucianLiveChatWidgetProps,
} from './LucianLiveChatWidget';

export {
  LucianPhotoAccordion,
  type LucianPhotoAccordionProps,
  type PhotoAccordionPanel,
} from './LucianPhotoAccordion';

export {
  LucianFaqAccordion,
  type LucianFaqAccordionProps,
  type FaqAccordionItem,
} from './LucianFaqAccordion';

export {
  LucianInquiryForm,
  type LucianInquiryFormProps,
  type HomeInquiryType,
} from './LucianInquiryForm';

export {
  LucianCtaCard,
  type LucianCtaCardProps,
} from './LucianCtaCard';

export interface LucianPortedElementMeta {
  id: string;
  titleKo: string;
  component: string;
  usedIn: string[];
  adaptationSummary: string;
  url: string;
}

/**
 * BaleSync ERP에 실제 포팅된 Lucian UX/UI 요소 카탈로그 레지스트리
 */
export const LUCIAN_PORTED_ELEMENTS: readonly LucianPortedElementMeta[] = [
  {
    id: '098',
    titleKo: '자리마다 굴러가는 실시간 지표',
    component: 'LucianRollingKpi',
    usedIn: ['/admin/production', '/admin/inventory', '/admin/shipments', '/admin/devices'],
    adaptationSummary:
      '고정 정사각형 래퍼를 반응형 유동 폭(Fluid Width) KPI 카드로 확장하고 자리별 주행거리계 롤링 이징을 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#098',
  },
  {
    id: '018',
    titleKo: '굴러가는 수량 스테퍼',
    component: 'LucianStepper',
    usedIn: ['/admin/production', '/field/work'],
    adaptationSummary:
      '4자리(최대 9,999 Bales) 주행거리계 롤링 확장, 테이블용 compact 및 장갑 터치용 jumbo 규격 지원, 0 미만 감소 시 흔들림 모션 유지',
    url: 'https://lucianlabs.dev/uxui-prompt/#018',
  },
  {
    id: '472',
    titleKo: '저장 공간 미터',
    component: 'LucianProportionBar',
    usedIn: ['/admin/inventory'],
    adaptationSummary:
      '7대 헌옷 카테고리 재고 비중 막대로 매핑, 세그먼트·범례 호버/포커스 시 부풀어 오름 및 상단 상세 수치 스왑 모션 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#472',
  },
  {
    id: '039',
    titleKo: '미끄러지는 알약 탭',
    component: 'LucianPillTabs',
    usedIn: ['/admin/production', '/admin/inventory', '/admin/shipments', '/admin/items', '/field/work'],
    adaptationSummary:
      '한영 병기 8개 탭 모바일 가로 스크롤 트랙 호환 및 스프링 알약 인디케이터·수량 배지·카테고리 컬러 도트 결합',
    url: 'https://lucianlabs.dev/uxui-prompt/#039',
  },
  {
    id: '416',
    titleKo: '탭 (분할 컨트롤)',
    component: 'LucianPillTabs',
    usedIn: ['/admin/production', '/admin/inventory', '/admin/shipments', '/admin/items', '/field/work'],
    adaptationSummary:
      'WAI-ARIA tablist 접근성 및 좌우 방향키·Home·End 키보드 포커스 네비게이션 결합',
    url: 'https://lucianlabs.dev/uxui-prompt/#416',
  },
  {
    id: '189',
    titleKo: '환경 승격 게이트',
    component: 'LucianStageGate',
    usedIn: ['/admin/shipments'],
    adaptationSummary:
      '출고준비(PREPARING) → 당일 출고완료(OUTBOUND) → 선적완료(SHIPPED) 원클릭 3단계 선적 게이트 및 복원 스위치로 매핑',
    url: 'https://lucianlabs.dev/uxui-prompt/#189',
  },
  {
    id: '433',
    titleKo: '체크박스·라디오·스위치',
    component: 'LucianSpringSwitch',
    usedIn: ['/admin/production', '/admin/inventory', '/admin/shipments', '/admin/items', '/field/work'],
    adaptationSummary:
      '누르는 동안 손잡이가 늘어났다가 스프링 탄성으로 미끄러지는 재고/금일 생산 필터 전용 스위치 추출',
    url: 'https://lucianlabs.dev/uxui-prompt/#433',
  },
  {
    id: '435',
    titleKo: '토스트 알림',
    component: 'LucianUndoToast',
    usedIn: ['/field/work'],
    adaptationSummary:
      '최대 3단 카드 스택, 호버 일시정지, 좌우 스와이프 닫기 및 즉시 작동하는 [최근 입력 취소 (Undo)] 되돌림 아이콘 모션 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#435',
  },
  {
    id: '480',
    titleKo: '간편 비밀번호 키패드',
    component: 'LucianPinKeypad',
    usedIn: ['/field/pair'],
    adaptationSummary:
      '기본 1~9,0 정배열 및 선택형 셔플을 지원하는 장갑 터치용 대형 PIN 키패드와 눌림 리플 피드백 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#480',
  },
  {
    id: '406',
    titleKo: '인증 코드 입력',
    component: 'LucianPinKeypad',
    usedIn: ['/field/pair'],
    adaptationSummary:
      '6칸 슬롯 숫자 팝업, 성공 시 중앙 민트 체크 병합 모션, 실패 시 좌우 흔들림 후 자동 초기화 및 클립보드 붙여넣기 결합',
    url: 'https://lucianlabs.dev/uxui-prompt/#406',
  },
  {
    id: '041',
    titleKo: '홈 파인 하단 탭 바',
    component: 'LucianBottomTabBar',
    usedIn: ['/field/work'],
    adaptationSummary:
      '베일 수량 카운터 ↔ 쓰레기 계근 입력 전환용 하단 노치 마스크 및 물리 스프링 버블 탭 바로 적응',
    url: 'https://lucianlabs.dev/uxui-prompt/#041',
  },
  {
    id: '092',
    titleKo: '필터를 풀어 주는 빈 검색 결과',
    component: 'LucianEmptyFilterState',
    usedIn: ['/admin/production', '/admin/inventory', '/admin/shipments', '/admin/items', '/field/work'],
    adaptationSummary:
      '0건 조회 시 활성 필터별 해제 시 복원 품목 수를 사전 계산해 원클릭 칩/버튼으로 제안하고 장갑 터치용 lg 사이즈 지원',
    url: 'https://lucianlabs.dev/uxui-prompt/#092',
  },
  {
    id: '186',
    titleKo: '기기 페어링 레이더',
    component: 'LucianDeviceRadar',
    usedIn: ['/admin/devices'],
    adaptationSummary:
      '현장 등록 기기(Online/Pending PIN/Revoked) 실시간 레이더 스윕 시각화 및 노드 클릭 시 QR/PIN 스포트라이트·기기 카드 포커스 연동',
    url: 'https://lucianlabs.dev/uxui-prompt/#186',
  },
  {
    id: '015',
    titleKo: '요금제 라디오 카드',
    component: 'LucianPayTypePicker',
    usedIn: ['/admin/employees'],
    adaptationSummary:
      '직원 시급제·월급제·일당제 급여 계산 방식 선택기로 적응, 슬라이딩 테두리 프레임 및 스프링 내부 점 모션 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#015',
  },
  {
    id: '417',
    titleKo: '접히는 사이드바',
    component: 'AdminLayout',
    usedIn: ['/admin/*'],
    adaptationSummary:
      '온누리엘디 무역 PC 관제 사이드바에 스프링 슬라이딩 선택 배경 및 데스크톱 레일 접기 모션 적용',
    url: 'https://lucianlabs.dev/uxui-prompt/#417',
  },
  {
    id: '158',
    titleKo: '증감을 잇는 손익 다리',
    component: 'LucianProfitWaterfall',
    usedIn: ['/admin/finance'],
    adaptationSummary:
      '수출·기타 매출에서 원물매입비·수출비용·직원급여·운영비가 차감되어 월 순이익에 이르는 7단계 유동 폭포 차트 및 비용 포함/제외 토글 적용',
    url: 'https://lucianlabs.dev/uxui-prompt/#158',
  },
  {
    id: '421',
    titleKo: '고객사 로고 띠',
    component: 'LucianExportMarquee',
    usedIn: ['/'],
    adaptationSummary:
      '글로벌 수출 항구·국가 티커로 적응, rAF 부드러운 감속 정지 및 호버 포커스 모션 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#421',
  },
  {
    id: '389',
    titleKo: '옆으로 펼쳐지는 사진 패널',
    component: 'LucianPhotoAccordion',
    usedIn: ['/'],
    adaptationSummary:
      '헌옷 수출 4단계(보루 제외) 5:4 가로 풀폭 실제 현장 영상 패널로 적응, 활성 패널 단독 자동재생·포스터 페이드인·재생/정지 토글 및 모바일 5:4 대응',
    url: 'https://lucianlabs.dev/uxui-prompt/#389',
  },
  {
    id: '424',
    titleKo: 'FAQ 아코디언',
    component: 'LucianFaqAccordion',
    usedIn: ['/'],
    adaptationSummary:
      '바이어·국내 거래처 자주 묻는 질문 6종에 단일 열림 + → − 스프링 회전 및 방향키 내비게이션 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#424',
  },
  {
    id: '295',
    titleKo: '문의 종류에 따라 바뀌는 문의 폼',
    component: 'LucianInquiryForm',
    usedIn: ['/'],
    adaptationSummary:
      '해외 수출 견적·국내 원물 매입·공장 방문 3종 전환 폼, 카탈로그 선택 코드 첨부 및 POST /api/inquiries 연동',
    url: 'https://lucianlabs.dev/uxui-prompt/#295',
  },
  {
    id: '425',
    titleKo: 'CTA 카드',
    component: 'LucianCtaCard',
    usedIn: ['/'],
    adaptationSummary:
      '딥 차콜 × 샴페인 골드 브랜드 팔레트, 포인터 추적 글로우 및 빛줄기 셔머 버튼 모션 보존',
    url: 'https://lucianlabs.dev/uxui-prompt/#425',
  },
  {
    id: '215',
    titleKo: '말풍선에서 펼쳐지는 상담 채팅',
    component: 'LucianLiveChatWidget',
    usedIn: ['/'],
    adaptationSummary:
      '홈페이지 우측 하단 실시간 자동 번역 상담 채팅, 원본+번역 동시 표시, 사진 첨부 및 WhatsApp 채널 전환 탭으로 적응',
    url: 'https://lucianlabs.dev/uxui-prompt/#215',
  },
  {
    id: '074',
    titleKo: '알림 벨과 드롭다운',
    component: 'AdminChatNotifier',
    usedIn: ['/admin/*'],
    adaptationSummary:
      'ERP 상단 헤더 실시간 채팅 알림벨, 흔들림 애니메이션·미읽음 배지·번역 미리보기 토스트·차임벨·OS 푸시 연동',
    url: 'https://lucianlabs.dev/uxui-prompt/#074',
  },
] as const;
