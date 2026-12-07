import type { HomeLang } from '@/lib/utils/home-i18n';

/**
 * 온누리LD무역 공식 회사소개 홈페이지(/) 전 섹션 4개국어(KO · EN · ES · TH) 번역 사전
 * - 중남미(칠레·페루·과테말라 등) 및 태국·동남아 의류 수입 바이어가 실제 사용하는 무역 용어로 작성했습니다.
 */

export interface HomeTranslation {
  header: {
    brandName: string;
    brandSub: string;
    navAria: string;
    nav: {
      about: string;
      products: string;
      process: string;
      containers: string;
      markets: string;
      faq: string;
      contact: string;
    };
    quoteBadge: string;
    erpBtn: string;
    erpTitle: string;
    erpMobile: string;
    fieldMobile: string;
    menuOpen: string;
    menuClose: string;
    langLabel: string;
  };
  hero: {
    imgAlt: string;
    pill: string;
    line1: string;
    line2: string;
    line3Gold: string;
    desc: string;
    ctaPrimary: string;
    ctaSecondary: (total: number) => string;
    stats: {
      categories: string;
      weights: string;
      payload: string;
      erp: string;
    };
  };
  marquee: {
    caption: string;
    aria: string;
  };
  about: {
    eyebrow: string;
    titleLine1: string;
    titleLine2: string;
    desc: string;
    features: { title: string; sub: string }[];
    imgAlt: string;
    imgCaption: string;
    profileLabels: {
      company: string;
      business: string;
      hs: string;
      ports: string;
      weights: string;
      location: string;
    };
    profileValues: {
      company: string;
      business: string;
      ports: string;
      weights: string;
      location: string;
      phone: string;
      hours: string;
      bizReg: string;
    };
    gradesTitle: string;
    gradesSub: string;
    grades: { tier: string; title: string; desc: string; tone: string }[];
  };
  facility: {
    eyebrow: string;
    title: string;
    hint: string;
    aria: string;
    panels: {
      sourcing: { title: string; desc: string; badge: string; alt: string };
      grading: { title: string; desc: string; badge: string; alt: string };
      baling: { title: string; desc: string; badge: string; alt: string };
      loading: { title: string; desc: string; badge: string; alt: string };
    };
  };
  catalog: {
    eyebrow: string;
    title: (total: number) => string;
    desc: string;
    downloadLabel: string;
    downloadDone: string;
    allTab: string;
    codesUnit: string;
    searchPlaceholder: string;
    searchAria: string;
    clearSearchAria: string;
    bestOnly: (majorCount: number) => string;
    filterAria: string;
    showing: (visible: number, total: number) => string;
    priceNote: string;
    emptyTitle: string;
    resetFilters: string;
    cols: {
      code: string;
      category: string;
      name: string;
      weight: string;
      quote: string;
    };
    btnAdded: string;
    btnQuote: string;
    btnAddShort: string;
    showLess: string;
    showAll: (total: number, hidden: number) => string;
    requestSelected: (count: number) => string;
    excelTitle: string;
    excelSub: string;
    excelLocalCol: string | null;
  };
  process: {
    eyebrow: string;
    title: string;
    desc: string;
    steps: { num: string; title: string; desc: string }[];
    erpEyebrow: string;
    erpTitle: string;
    erpDesc: string;
    erpChecks: [string, string, string, string];
  };
  containers: {
    eyebrow: string;
    title: string;
    desc: string;
    footnote: string;
    imgAlt: string;
    imgBadge: string;
    items: {
      name: string;
      tag: string;
      recommended: boolean;
      weight: string;
      bales100: string;
      bales45: string;
      dimensions: string;
      desc: string;
    }[];
    maxWeightLabel: string;
    bales100Label: string;
    bales45Label: string;
  };
  markets: {
    eyebrow: string;
    title: string;
    desc: string;
    regions: Record<
      string,
      {
        title: string;
        ports: string;
        season: string;
        shareTag: string;
        topItems: string[];
      }
    >;
  };
  faq: {
    eyebrow: string;
    title: string;
    desc: string;
    items: { id: string; question: string; answer: string }[];
  };
  contact: {
    eyebrow: string;
    title: string;
    desc: string;
    cardSub: string;
    labels: {
      phone: string;
      whatsapp: string;
      email: string;
      factory: string;
      ports: string;
      hours: string;
    };
    visitTitle: string;
    visitBody: string;
  };
  inquiryForm: {
    title: string;
    sub: string;
    typeAria: string;
    tabs: [string, string, string];
    exportCompanyLabel: string;
    exportCompanyPh: string;
    exportRegionLabel: string;
    exportRegionPh: string;
    containerLabel: string;
    containers: { key: '20ft' | '40ft_hq' | 'multi' | 'tbd'; label: string; tag: string }[];
    supplyCompanyLabel: string;
    supplyCompanyPh: string;
    supplyRegionLabel: string;
    supplyRegionPh: string;
    supplyVolLabel: string;
    supplyVols: { key: 'lt1' | '1to5' | 'gt5' | 'regular'; label: string; tag: string }[];
    visitOrgLabel: string;
    visitOrgPh: string;
    visitDateLabel: string;
    visitFlexible: string;
    nameLabel: string;
    namePh: string;
    contactLabel: string;
    contactPh: string;
    selectedAria: string;
    selectedTitle: (n: number) => string;
    clearAll: string;
    removeCodeAria: (code: string) => string;
    msgLabel: string;
    msgPhExport: string;
    msgPhSupply: string;
    msgPhVisit: string;
    errGeneric: string;
    errNetwork: string;
    submitting: string;
    submit: string;
    doneTitle: string;
    doneBody: string;
    refLabel: string;
    resetBtn: string;
  };
  cta: {
    eyebrow: string;
    headline: string;
    desc: string;
    primary: string;
    secondary: string;
  };
  footer: {
    tagline: string;
    addrPrefix: string;
    telPrefix: string;
    bizPrefix: string;
    quickLinks: string;
    links: {
      about: string;
      products: string;
      process: string;
      containers: string;
      faq: string;
      contact: string;
    };
    internalTitle: string;
    internalDesc: string;
    adminErp: string;
    fieldApp: string;
    tabletApk: string;
  };
  dock: {
    aria: string;
    selected: string;
    cta: string;
    clearAria: string;
  };
}

export const HOME_TRANSLATIONS: Record<HomeLang, HomeTranslation> = {
  // =========================================================================
  // 1. 한국어 (KO)
  // =========================================================================
  ko: {
    header: {
      brandName: '온누리LD무역',
      brandSub: 'ONNURI LD TRADING',
      navAria: '주요 메뉴',
      nav: {
        about: '회사소개',
        products: '수출 품목',
        process: '수출 공정',
        containers: '컨테이너',
        markets: '수출 지역',
        faq: 'FAQ',
        contact: '문의하기',
      },
      quoteBadge: '견적',
      erpBtn: 'ERP 로그인',
      erpTitle: '사내 전용 ERP 관리자 로그인',
      erpMobile: '사내 ERP 로그인 (/admin)',
      fieldMobile: '현장 앱',
      menuOpen: '메뉴 열기',
      menuClose: '메뉴 닫기',
      langLabel: '언어 선택',
    },
    hero: {
      imgAlt: '온누리LD무역 헌옷 수출 선별 및 베일 적재 공장',
      pill: 'KOREA EXPORTER · HS 6309 / 6310',
      line1: '대한민국에서 선별해',
      line2: '전 세계로 선적하는',
      line3Gold: '헌옷 수출 전문 파트너',
      desc: '온누리엘디 무역(Onnuri LD Trading)은 7대 표준 카테고리 · 194종 정밀 선별과 고압 유압 압축, 자체 실시간 ERP 베일 검수 시스템을 통해 전 세계 바이어에게 오차 없는 정량·정품 컨테이너를 직수출합니다.',
      ctaPrimary: '수출 견적 · 매입 문의',
      ctaSecondary: (t) => `${t}종 수출 품목 보기`,
      stats: {
        categories: '표준 카테고리 · 선별 품목',
        weights: '고압 유압 압축 베일 규격',
        payload: '40ft HQ 최대 적재 중량',
        erp: '베일 단위 실시간 오차 검증',
      },
    },
    marquee: {
      caption: '인천항 · 부산항 직수출 주요 도착 항구 (마우스를 올리면 잠시 멈춥니다)',
      aria: '주요 수출 항구 목록',
    },
    about: {
      eyebrow: 'ABOUT US · 회사소개',
      titleLine1: '깨끗한 한국 의류에',
      titleLine2: '정확한 선별과 시스템을 더합니다',
      desc: '온누리엘디 무역은 대한민국 전역에서 수거된 양질의 원물 의류를 7개 전문 파트 · 194개 표준 품목으로 정밀 선별해 전 세계로 직수출하는 전문 무역기업입니다. 종이 장부에 의존하던 기존 방식에서 벗어나 자체 개발 통합 ERP로 베일 1개 단위까지 실시간 계수·검증하여, 바이어가 신뢰할 수 있는 정량·정품 컨테이너와 투명한 선적 서류를 제공합니다.',
      features: [
        { title: '3단계 품질 검수', sub: '오염·파손 원천 배제' },
        { title: '실시간 ERP 검수', sub: '압축기·전산 오차 0건' },
        { title: '신속한 직선적', sub: '인천·부산항 상시 출항' },
      ],
      imgAlt: '온누리LD무역 의류 선별 및 품질 검수 라인',
      imgCaption: '숙련 작업자 수작업 7대 파트 정밀 선별',
      profileLabels: {
        company: '회사명',
        business: '주요 사업',
        hs: 'HS Codes',
        ports: '수출 선적항',
        weights: '표준 베일 중량',
        location: '공장 소재지',
      },
      profileValues: {
        company: '온누리엘디 무역 (Onnuri LD Trading Co., Ltd.)',
        business: '헌옷 · 구제의류 · 신발/가방 · 산업용 보루 선별 및 해외 수출',
        ports: '인천항 · 부산항 (Incheon / Busan Port, Korea)',
        weights: '45 / 50 / 70 / 80 / 90 / 100 kg (맞춤 규격 가능)',
        location: '대한민국 경기도 (상세 공장 주소 입력 예정)',
        phone: '031-000-0000 (번호 입력 예정)',
        hours: '월–토 08:30 – 18:00 (KST · 일요일/공휴일 휴무)',
        bizReg: '000-00-00000 (입력 예정)',
      },
      gradesTitle: '표준 품질 등급 기준 (Quality Grades)',
      gradesSub: '국가·바이어 요청에 맞춘 등급별 믹스 선별 가능',
      grades: [
        {
          tier: 'CREAM / VIP',
          title: '특A급 · 빈티지',
          desc: '사용감이 거의 없고 최신 한국 패션 트렌드에 부합하는 최상급 선별 의류 (새상품·택 포함 비중 높음).',
          tone: '#d7bc9f',
        },
        {
          tier: 'GRADE A',
          title: 'A급 · 정품 주력',
          desc: '오염·찢김·보풀·지퍼 불량 없이 세탁·수선 없이 현지 매장에서 즉시 판매 가능한 수출 표준 등급.',
          tone: '#10b981',
        },
        {
          tier: 'GRADE B',
          title: 'B급 · 실속형',
          desc: '착용에는 문제 없으나 경미한 사용감이 있는 합리적 단가의 대량 공급 등급 (신흥시장 수요 높음).',
          tone: '#3b82f6',
        },
        {
          tier: 'WIPING RAGS',
          title: '산업용 보루 (HS 6310)',
          desc: '선박·기계·인쇄·정비 공장용 백색/칼라 면보루 및 재활용 텍스타일 닦이걸레 규격 압축 공급.',
          tone: '#64748b',
        },
      ],
    },
    facility: {
      eyebrow: 'FACILITY · 실제 현장 공정 영상',
      title: '입고부터 압축·선적까지 한눈에 보는 공정',
      hint: '카드를 올리거나 눌러 단계별 실제 현장 영상을 재생해 보세요',
      aria: '공장 선별 및 선적 공정 영상 갤러리',
      panels: {
        sourcing: {
          title: '원물 입고 · 보관',
          desc: '대한민국 전역에서 수거된 원물 의류가 공장 야드로 매일 입고되어 체계적으로 보관됩니다.',
          badge: '국내 원물 확보',
          alt: '헌옷 수출 공장 원물 입고 현장',
        },
        grading: {
          title: '194종 정밀 선별',
          desc: '대규모 선별 라인에서 숙련 작업자가 계절·소재·등급별로 오염·파손 의류를 배제해 정밀 분류합니다.',
          badge: '194종 품목 보기',
          alt: '의류 수작업 정밀 선별 현장',
        },
        baling: {
          title: '유압 베일 압축',
          desc: '45~100kg 규격 고압 유압 압축 후 방수 PP 마대 포장·철선 결속 및 표준 코드를 표기합니다.',
          badge: '45 · 80 · 90 · 100kg',
          alt: '유압 압축기 베일 결속 현장',
        },
        loading: {
          title: '컨테이너 상차 · 선적',
          desc: '베일 클램프 지게차로 40ft HQ 최대 28톤까지 고밀도 상차하고 CI/PL/BL 서류를 일괄 처리합니다.',
          badge: '선적 견적 문의',
          alt: '40ft HQ 컨테이너 지게차 상차 현장',
        },
      },
    },
    catalog: {
      eyebrow: 'PRODUCTS · 수출 품목 카탈로그',
      title: (t) => `7대 표준 카테고리 · ${t}종 정밀 선별 품목`,
      desc: '실제 공장에서 압축·출고하는 표준 마대 표기 코드(HS 6309.00 · 6310.90) 전수 목록입니다. 희망 품목을 [견적 담기]하면 하단 문의 폼에 자동 첨부되며, 단가는 바이어별 컨테이너 구성에 맞춰 개별 견적드립니다.',
      downloadLabel: '수출 품목표 다운로드 (.xlsx)',
      downloadDone: '다운로드 완료',
      allTab: '전체 (All)',
      codesUnit: '종',
      searchPlaceholder: '품목 코드(005-ASP), 품목명(청바지·패딩·보루) 또는 초성(ㅊㅂㅈ) 검색...',
      searchAria: '수출 품목 검색',
      clearSearchAria: '검색어 지우기',
      bestOnly: (m) => `수출 주력 품목만 (${m}종)`,
      filterAria: '수출 품목 카테고리 필터',
      showing: (v, t) => `조회 결과 ${t}종 중 ${v}종 표시`,
      priceNote: '단가 · 재고 수량은 비공개 (견적 문의 시 안내)',
      emptyTitle: '검색 조건에 일치하는 품목이 없습니다.',
      resetFilters: '필터 초기화',
      cols: {
        code: '마대 코드 (Code)',
        category: '카테고리 (Category)',
        name: '품목명 (한글 / English)',
        weight: '베일 중량',
        quote: '견적 담기',
      },
      btnAdded: '담김',
      btnQuote: '견적 담기',
      btnAddShort: '담기',
      showLess: '목록 접기',
      showAll: (t, h) => `전체 ${t}종 모두 보기 (+${h}종)`,
      requestSelected: (n) => `선택한 ${n}종 견적 문의하기 →`,
      excelTitle: '온누리엘디 무역 (Onnuri LD Trading Co., Ltd.) — 수출 베일 품목 카탈로그 (194종)',
      excelSub: '안내: 수출 단가(FOB/CIF)는 컨테이너 품목 구성 및 시즌에 따라 별도 견적드립니다. 희망 수량(Bales)을 기입해 문의해 주세요.',
      excelLocalCol: null,
    },
    process: {
      eyebrow: 'PROCESS · 수출 진행 절차',
      title: '견적부터 선적까지, 투명한 6단계 원스톱 수출',
      desc: '첫 거래 바이어부터 정기 선적 파트너까지 모든 단계의 생산·상차 현황과 서류를 명확하게 안내합니다.',
      steps: [
        { num: '01', title: '품목 · 견적 협의', desc: '희망 품목 코드, 등급, 베일 중량, 도착항을 확인하고 FOB/CIF 맞춤 견적을 회신합니다.' },
        { num: '02', title: '오더 확정 · 계약 (PI)', desc: '컨테이너 패킹 비율을 확정하고 Proforma Invoice 발행 및 계약금을 확인합니다.' },
        { num: '03', title: '7대 파트 정밀 선별', desc: '바지·아동·상의·스웨터·자켓·소품·보루 전문 작업자가 오염·파손을 걸러 선별합니다.' },
        { num: '04', title: '압축 · 마대 마킹', desc: '45~100kg 유압 압축 후 방수 PP 마대 포장, 밴딩 및 바이어 전용 마킹을 완료합니다.' },
        { num: '05', title: '검수 · 컨테이너 상차', desc: '공장 방문 검수 또는 실시간 사진·영상 공유를 통해 씰(Seal) 봉인까지 투명하게 상차합니다.' },
        { num: '06', title: '통관 · 선적 서류', desc: '수출 통관 완료 후 Commercial Invoice, Packing List, B/L, 필요 시 훈증/원산지 서류를 발송합니다.' },
      ],
      erpEyebrow: 'IN-HOUSE DIGITAL QUALITY SYSTEM',
      erpTitle: '자체 개발 실시간 ERP로 “수량·중량 오차 0건”을 실현합니다',
      erpDesc: '공장 각 압축기 옆 태블릿에서 생산된 베일을 즉시 전산 기록하고, 일일 마감 시 실제 압축 카운트와 대조 검증합니다. 바이어용 영문 Commercial Invoice · Packing List 역시 확정 출고 원장에서 오차 없이 자동 생성됩니다.',
      erpChecks: ['실시간 베일 카운팅', '압축기 오차 검증', '영문 CI/PL 자동발행', '초단위 입출고 이력'],
    },
    containers: {
      eyebrow: 'CONTAINERS · 포장 및 적재 규격',
      title: '맞춤 베일 중량과 고밀도 컨테이너 적재',
      desc: '고압 유압 압축기로 부피를 최소화해 컨테이너당 최대 적재량을 확보합니다. 방수 PP 우븐 마대와 고강도 밴딩으로 해상 운송 중 습기·파손을 예방하며, 모든 마대에 표준 코드와 바이어 맞춤 마킹을 표기합니다.',
      footnote: '* 45·50·70·80·90·100kg 표준 압축 베일 / 신발·가방류는 별도 소포장(마대) 대응',
      imgAlt: '40ft HQ 수출 컨테이너 베일 상차 작업',
      imgBadge: 'MAX PAYLOAD · UP TO 28,000 KG / 40FT HQ',
      items: [
        {
          name: '20ft GP Container',
          tag: '소량 · 첫 거래 추천',
          recommended: false,
          weight: '12 ~ 14 MT',
          bales100: '120~145',
          bales45: '265~310',
          dimensions: '5.90 × 2.35 × 2.39 m (33 CBM)',
          desc: '신규 바이어 테스트 오더나 특정 시즌 소량 수입에 적합한 표준 컨테이너입니다.',
        },
        {
          name: '40ft HQ Container',
          tag: '수출 주력 · 운임 효율 최고',
          recommended: true,
          weight: '25 ~ 28 MT',
          bales100: '250~285',
          bales45: '550~620',
          dimensions: '12.03 × 2.35 × 2.69 m (76 CBM)',
          desc: 'kg당 해상운임이 가장 경제적인 주력 규격입니다. 원하는 품목 조합으로 믹스 적재 가능합니다.',
        },
      ],
      maxWeightLabel: '적재 중량',
      bales100Label: '100kg 베일 기준',
      bales45Label: '45kg 베일 기준',
    },
    markets: {
      eyebrow: 'MARKETS · 주요 수출 권역',
      title: '현지 기후·시장에 맞춘 글로벌 4대 수출 권역',
      desc: '인천항·부산항 출발 기준으로 동남아·아프리카·중동/서남아·중남미 주요 항구로 국가별 인기 품목 비율에 맞춰 직수출합니다.',
      regions: {
        sea: {
          title: '동남아시아 (Southeast Asia)',
          ports: '자카르타 · 마닐라 · 프놈펜 · 방콕 · 호치민 · 포트클랑',
          season: '연중 하절기 · 사계절 믹스',
          shareTag: 'Core Market',
          topItems: ['면반바지 (005-ASP)', '반팔 라운드티', '여성 원피스·블라우스', '아동 여름복', '청반바지'],
        },
        africa: {
          title: '아프리카 (Africa)',
          ports: '몸바사 · 라고스 · 아크라 · 다르에스살람 · 테마',
          season: '하절기 주력 · 실속형 A/B급',
          shareTag: 'High Volume',
          topItems: ['남녀 면바지·데님', '나일론 운동복', '신발·운동화 짝맞춤', '가방·백팩', '침구·커튼'],
        },
        mesa: {
          title: '중동 · 서남아 · 중앙아 (Middle East & South Asia)',
          ports: '두바이(제벨알리) · 카라치 · 다카 · 콜롬보 · 알마티',
          season: '동절기 · 간절기 수요 높음',
          shareTag: 'Winter Hub',
          topItems: ['겨울 패딩·다운점퍼', '니트·스웨터', '플리스·후드티', '긴팔 셔츠', '모직 코트'],
        },
        latam: {
          title: '중남미 · 기타 산업용 (Latin America & Industrial)',
          ports: '발파라이소 · 이키케 · 과테말라 · 파나마 · 글로벌 항구',
          season: '사계절 빈티지 · 산업용 보루',
          shareTag: 'Growing',
          topItems: ['Cream 빈티지 자켓', '카고바지·데님', '남녀 정장바지', '백색 면보루 (HS 6310)', '칼라 면보루'],
        },
      },
    },
    faq: {
      eyebrow: 'FAQ · 자주 묻는 질문',
      title: '바이어 · 거래처 주요 문의 안내',
      desc: '최소 주문량, 믹스 컨테이너, 결제 조건, 공장 검수 및 국내 대량 매입 안내입니다.',
      items: [
        {
          id: 'moq',
          question: '최소 주문 수량(MOQ)은 어떻게 되나요?',
          answer: '기본 최소 주문 단위는 20ft GP 컨테이너 1대(약 12~14톤, 100kg 기준 120~145베일)입니다. kg당 해상운임 효율이 가장 높은 40ft HQ 컨테이너(25~28톤)를 가장 많이 이용하십니다.',
        },
        {
          id: 'mix',
          question: '한 컨테이너에 여러 품목을 섞어서(Mix Loading) 주문할 수 있나요?',
          answer: '네, 가능합니다. 바지·아동·상의·스웨터·자켓·소품·보루 194종 중에서 현지 계절과 판매 수요에 맞춰 자유롭게 믹스 구성하실 수 있습니다. 위 카탈로그에서 원하는 품목의 [견적 담기]를 눌러 한 번에 문의해 주세요.',
        },
        {
          id: 'weight',
          question: '베일 중량 규격과 바이어 맞춤 마킹이 가능한가요?',
          answer: '품목에 따라 45kg, 50kg, 70kg, 80kg, 90kg, 100kg 규격으로 압축하며, 바이어 요청 시 마대 중량 조정 및 전용 Shipping Mark 표기·투명/불투명 PP 마대 선택이 가능합니다.',
        },
        {
          id: 'payment',
          question: '결제 조건, 무역 조건 및 선적 소요 기간은 어떻게 되나요?',
          answer: 'FOB 인천/부산 및 CIF 도착항 조건을 모두 지원합니다. 결제는 T/T(계약금 후 선적 전 잔금 또는 B/L 사본 결제 협의)가 기본이며, 컨테이너 품목 구성에 따라 통상 7~14일 내 상차·출고됩니다.',
        },
        {
          id: 'inspect',
          question: '선적 전 공장 방문 검수나 상차 사진·영상 확인이 가능한가요?',
          answer: '물론입니다. 사전 예약 시 언제든 선별 공장을 방문해 실제 선별 라인과 샘플 베일을 직접 검수하실 수 있습니다. 원격 바이어에게는 선별·압축·상차 전 과정의 사진/영상과 컨테이너 씰(Seal) 번호를 투명하게 공유합니다.',
        },
        {
          id: 'supply',
          question: '국내 헌옷 수거업체·매장 재고 의류 대량 매입도 진행하나요?',
          answer: '네, 전국 헌옷 수거업체·자원업체·의류 매장 이월/재고 원물의 단발 및 정기 대량 매입을 상시 진행하고 있습니다. 아래 문의 폼에서 [국내 원물 매입] 탭을 선택해 지역과 예상 물량을 남겨주세요.',
        },
      ],
    },
    contact: {
      eyebrow: 'CONTACT · 견적 및 매입 문의',
      title: '수출 견적 · 국내 원물 매입 문의하기',
      desc: '해외 바이어 컨테이너 견적, 국내 수거업체·매장 재고 매입, 공장 방문 예약을 유형별로 간편하게 접수하세요.',
      cardSub: '해외 수출 견적 · 국내 원물 매입 데스크',
      labels: {
        phone: '대표 전화',
        whatsapp: 'WhatsApp / Mobile',
        email: '수출 · 제휴 이메일',
        factory: '선별 공장 주소',
        ports: '주요 선적항',
        hours: '영업 시간',
      },
      visitTitle: '공장 방문 검수 상시 환영:',
      visitBody: '사전 예약 시 해외 바이어 및 국내 파트너사의 선별 공장 방문 견학, 샘플 개봉 검수 및 컨테이너 상차 참관이 가능합니다.',
    },
    inquiryForm: {
      title: '온라인 견적 · 제휴 문의',
      sub: '접수 즉시 본사 사무실 ERP 문의함에 등록됩니다. 영업일 기준 24시간 내 회신드립니다.',
      typeAria: '문의 종류',
      tabs: ['해외 수출 견적', '국내 원물 매입', '공장 방문 · 일반'],
      exportCompanyLabel: '회사 / 바이어명',
      exportCompanyPh: '예: PT. Nusantara Trading',
      exportRegionLabel: '수출 국가 / 도착항',
      exportRegionPh: '예: 인도네시아 자카르타',
      containerLabel: '희망 컨테이너 규격',
      containers: [
        { key: '20ft', label: '20ft GP', tag: '20ft GP' },
        { key: '40ft_hq', label: '40ft HQ (주력)', tag: '40ft HQ' },
        { key: 'multi', label: '복수 컨테이너', tag: 'Multi-Container' },
        { key: 'tbd', label: '협의 필요', tag: 'Sample / TBD' },
      ],
      supplyCompanyLabel: '업체명 / 수거팀명',
      supplyCompanyPh: '예: OO자원 / 의류도매',
      supplyRegionLabel: '소재 지역',
      supplyRegionPh: '예: 경기 시흥 · 인천 · 서울',
      supplyVolLabel: '예상 물량 (1회 / 월간)',
      supplyVols: [
        { key: 'lt1', label: '1톤 미만', tag: '1톤 미만 (Under 1MT)' },
        { key: '1to5', label: '1–5톤', tag: '1–5톤 (1–5MT)' },
        { key: 'gt5', label: '5톤 이상', tag: '5톤 이상 (5MT+)' },
        { key: 'regular', label: '정기 납품', tag: '정기 납품 (Regular)' },
      ],
      visitOrgLabel: '소속 / 회사명',
      visitOrgPh: '선택 입력',
      visitDateLabel: '희망 방문 예정일',
      visitFlexible: '일정 협의',
      nameLabel: '담당자 성함',
      namePh: '예: 홍길동',
      contactLabel: '이메일 · 전화 · WhatsApp *',
      contactPh: '010-0000-0000 또는 이메일',
      selectedAria: '선택한 품목 코드',
      selectedTitle: (n) => `견적 요청 품목 코드 (${n}종 자동 첨부)`,
      clearAll: '전체 비우기',
      removeCodeAria: (code) => `${code} 제거`,
      msgLabel: '문의 내용 (희망 품목 · 베일 중량 · 시즌 등) *',
      msgPhExport: '예: 40ft HQ 하절기 믹스(100kg 베일) 자카르타 FOB 인천 견적 요청드립니다.',
      msgPhSupply: '원물 종류(수거 헌옷 / 매장 재고 / 보루 원물), 상태 및 상차 가능 일정을 남겨주세요.',
      msgPhVisit: '공장 선별 라인 견학, 샘플 검수 또는 기타 문의 사항을 남겨주세요.',
      errGeneric: '문의 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      errNetwork: '네트워크 오류가 발생했습니다. 연결 상태를 확인해 주세요.',
      submitting: '접수 중...',
      submit: '문의 접수하기',
      doneTitle: '문의가 정상 접수되었습니다',
      doneBody: '온누리LD무역에 문의해 주셔서 감사합니다. 담당자가 확인 후 남겨주신 연락처로 신속히 회신드리겠습니다.',
      refLabel: '접수 번호',
      resetBtn: '추가 문의 작성하기',
    },
    cta: {
      eyebrow: 'GLOBAL EXPORT PARTNER · ONNURI LD TRADING',
      headline: '믿고 오래 거래할 한국 헌옷 수출 파트너를 찾으시나요?',
      desc: '국가별 인기 품목 비율 제안부터 20ft·40ft HQ 믹스 선적까지, 온누리LD무역이 처음부터 끝까지 책임지고 함께합니다.',
      primary: '맞춤 컨테이너 견적 요청',
      secondary: '사내 ERP 로그인 →',
    },
    footer: {
      tagline: '대한민국 헌옷 · 구제의류 · 산업용 보루 수출 전문기업',
      addrPrefix: '주소: ',
      telPrefix: '전화: ',
      bizPrefix: '사업자등록번호: ',
      quickLinks: '바로가기',
      links: {
        about: '회사소개 · 품질 등급',
        products: '194종 수출 품목',
        process: '수출 진행 절차',
        containers: '컨테이너 적재 규격',
        faq: 'FAQ',
        contact: '견적 · 매입 문의',
      },
      internalTitle: '사내 전용 시스템 (임직원)',
      internalDesc: '온누리LD무역 임직원 및 현장 기기 전용 보안 접속 메뉴입니다.',
      adminErp: '관리자 ERP',
      fieldApp: '현장 카운터',
      tabletApk: '태블릿 APK',
    },
    dock: {
      aria: '선택한 견적 품목',
      selected: '견적 품목',
      cta: '문의 폼으로 이동',
      clearAria: '선택 비우기',
    },
  },

  // =========================================================================
  // 2. 영어 (EN)
  // =========================================================================
  en: {
    header: {
      brandName: 'ONNURI LD',
      brandSub: 'TRADING CO., LTD.',
      navAria: 'Main Navigation',
      nav: {
        about: 'About',
        products: 'Products',
        process: 'Process',
        containers: 'Containers',
        markets: 'Markets',
        faq: 'FAQ',
        contact: 'Contact',
      },
      quoteBadge: 'Quote',
      erpBtn: 'Staff ERP',
      erpTitle: 'Staff ERP Portal Sign-In',
      erpMobile: 'Staff ERP Portal (/admin)',
      fieldMobile: 'Field',
      menuOpen: 'Open menu',
      menuClose: 'Close menu',
      langLabel: 'Select language',
    },
    hero: {
      imgAlt: 'Onnuri LD Trading Korean used clothing export warehouse',
      pill: 'KOREA EXPORTER · HS 6309 / 6310',
      line1: 'Trusted Korean',
      line2: 'Used Clothing &',
      line3Gold: 'Bale Export Partner',
      desc: 'Onnuri LD Trading grades clean Korean second-hand apparel, paired shoes, bags, and industrial wiping rags into 194 standardized export codes—backed by real-time in-house ERP bale verification for accurate 20ft & 40ft HQ shipments.',
      ctaPrimary: 'Request Container Quote',
      ctaSecondary: (t) => `Browse ${t} Product Codes`,
      stats: {
        categories: 'Categories · Bale Codes',
        weights: 'Hydraulic Compressed Bales',
        payload: 'Max Payload / 40ft HQ',
        erp: 'Verified Bale Ledger',
      },
    },
    marquee: {
      caption: 'Active Destination Ports · Direct Ocean Freight from Incheon & Busan, Korea',
      aria: 'Major Export Destination Ports',
    },
    about: {
      eyebrow: 'ABOUT ONNURI LD TRADING',
      titleLine1: 'Korean Fashion Quality,',
      titleLine2: 'Sorted & Tracked by the Bale',
      desc: 'Onnuri LD Trading Co., Ltd. sources quality original used clothing across South Korea and grades every piece strictly across 7 departments and 194 standardized export codes. Unlike conventional warehouses relying on handwritten tallies, our in-house BaleSync ERP records every compressed bale in real time—ensuring accurate container weights, consistent grading, and clear export documents for long-term global partners.',
      features: [
        { title: '3-Step QC Grading', sub: 'Zero wet / torn goods' },
        { title: 'Real-Time ERP', sub: 'Press-to-stock verified' },
        { title: 'Direct Port Loading', sub: 'Incheon & Busan FOB/CIF' },
      ],
      imgAlt: 'Garment sorting and quality control station',
      imgCaption: 'Manual Category-by-Category Grading Line',
      profileLabels: {
        company: 'Company Name',
        business: 'Core Business',
        hs: 'HS Codes',
        ports: 'Loading Ports',
        weights: 'Bale Weights',
        location: 'Factory Location',
      },
      profileValues: {
        company: 'Onnuri LD Trading Co., Ltd.',
        business: 'Used Clothing, Vintage Apparel, Shoes/Bags & Industrial Wiping Rags Export',
        ports: 'Incheon Port · Busan Port, Republic of Korea',
        weights: '45 / 50 / 70 / 80 / 90 / 100 kg (Custom Available)',
        location: 'Gyeonggi-do, Republic of Korea (Factory address to be updated)',
        phone: '+82-31-000-0000 (TBD)',
        hours: 'Mon–Sat 08:30 – 18:00 KST (GMT+9)',
        bizReg: '000-00-00000 (TBD)',
      },
      gradesTitle: 'Quality Grading Standards',
      gradesSub: 'Tailored sorting ratio available per buyer market',
      grades: [
        {
          tier: 'CREAM / VIP',
          title: 'Top Boutiques & Trendy Vintage',
          desc: 'Like-new, minimal wear, fashionable Korean styles ideal for retail & vintage boutiques.',
          tone: '#d7bc9f',
        },
        {
          tier: 'GRADE A',
          title: 'Clean Everyday Export Standard',
          desc: 'No stains, tears, or defects. Clean, wearable garments ready for direct wholesale resale.',
          tone: '#10b981',
        },
        {
          tier: 'GRADE B',
          title: 'Value Volume Wholesale',
          desc: 'Lightly worn garments priced competitively for high-volume developing markets.',
          tone: '#3b82f6',
        },
        {
          tier: 'WIPING RAGS',
          title: 'Cotton Industrial Cleaning Cloths',
          desc: 'Absorbent white & colored recycled cotton rags compressed for marine, factory & workshop use.',
          tone: '#64748b',
        },
      ],
    },
    facility: {
      eyebrow: 'LIVE FACTORY FOOTAGE',
      title: 'From Raw Arrival to Sealed Container',
      hint: 'Hover, tap, or use ←/→ keys to play each stage video',
      aria: 'Factory sorting & loading videos',
      panels: {
        sourcing: {
          title: 'Raw Sourcing',
          desc: 'Clean, dry original Korean clothing arrives daily at our sorting yard and weather-protected warehouse.',
          badge: 'Korea Origin',
          alt: 'Used clothing warehouse arrival',
        },
        grading: {
          title: '194-Code Sorting',
          desc: 'Manual inspection across 7 specialized departments—strictly separating stains, tears, and seasons.',
          badge: 'View 194 Codes',
          alt: 'Garment sorting line',
        },
        baling: {
          title: 'Hydraulic Baling',
          desc: 'Uniform 45–100kg waterproof PP woven bales compressed tightly by hydraulic balers and wire-strapped.',
          badge: '45 · 80 · 90 · 100kg',
          alt: 'Hydraulic bale press',
        },
        loading: {
          title: '40ft HQ Loading',
          desc: 'Up to 25–28 MT high-density clamp-forklift loading per 40ft HQ with full photo/video verification.',
          badge: 'Request Quote',
          alt: '40ft container forklift loading',
        },
      },
    },
    catalog: {
      eyebrow: 'EXPORT PRODUCT CATALOG',
      title: (t) => `7 Standard Categories · ${t} Export Bale Codes`,
      desc: 'Browse our standardized factory bale codes (HS 6309.00 & 6310.90). Select items to attach directly to your container quote request. FOB/CIF prices are quoted privately upon inquiry.',
      downloadLabel: 'Download Catalog (.xlsx)',
      downloadDone: 'Downloaded',
      allTab: 'All Items',
      codesUnit: 'codes',
      searchPlaceholder: 'Search by code (e.g. 005-ASP, denim, jacket, wiping rag)...',
      searchAria: 'Search export items',
      clearSearchAria: 'Clear search',
      bestOnly: (m) => `Best Sellers Only (${m})`,
      filterAria: 'Product category filter',
      showing: (v, t) => `Showing ${v} of ${t} items`,
      priceNote: 'FOB / CIF pricing available upon inquiry',
      emptyTitle: 'No matching export items found.',
      resetFilters: 'Reset filters',
      cols: {
        code: 'Bale Code',
        category: 'Category',
        name: 'Product Name (EN / KO)',
        weight: 'Std. Weight',
        quote: 'Quote List',
      },
      btnAdded: 'Added',
      btnQuote: 'Quote',
      btnAddShort: 'Add',
      showLess: 'Show fewer items',
      showAll: (t, h) => `Show all ${t} items (+${h} more)`,
      requestSelected: (n) => `Request quote for ${n} selected →`,
      excelTitle: 'Onnuri LD Trading Co., Ltd. — Export Bale Product Catalog (194 Standardized Items)',
      excelSub: 'Note: Unit prices (FOB/CIF) are quoted upon request based on container mix & market season. Fill in the "Order Qty (Bales)" column and send back.',
      excelLocalCol: null,
    },
    process: {
      eyebrow: 'EXPORT WORKFLOW',
      title: 'From Inquiry to Port Departure in 6 Clear Steps',
      desc: 'First-time buyers and repeat importers alike receive transparent progress photos, weight checks, and verified paperwork at every stage.',
      steps: [
        { num: '01', title: 'Inquiry & Quotation', desc: 'Confirm item mix, grading, bale weights & destination port for a tailored FOB/CIF quote.' },
        { num: '02', title: 'Order & Proforma Invoice', desc: 'Finalize container packing ratio, issue Proforma Invoice, and confirm deposit terms.' },
        { num: '03', title: '7-Dept Expert Sorting', desc: 'Skilled teams grade garments by season, style & condition across 194 standardized codes.' },
        { num: '04', title: 'Hydraulic Baling & Marking', desc: 'Compress to 45–100kg waterproof PP woven bales with PET strapping & custom shipping marks.' },
        { num: '05', title: 'QC & Container Loading', desc: 'On-site buyer inspection or live photo/video updates from loading bay to container sealing.' },
        { num: '06', title: 'Customs & Export Docs', desc: 'Complete Korean customs clearance and issue full CI, PL, B/L & certificates promptly.' },
      ],
      erpEyebrow: 'IN-HOUSE DIGITAL QUALITY SYSTEM',
      erpTitle: 'Powered by Our Proprietary BaleSync ERP — Zero Count Errors',
      erpDesc: 'Every press machine records bales directly into our real-time ledger. Physical press totals are cross-checked daily against digital inventory, and bilingual Commercial Invoices & Packing Lists are generated straight from verified loading records.',
      erpChecks: ['Live Bale Counting', 'Press Cross-Check', 'Auto CI / PL Docs', 'Full Audit Trail'],
    },
    containers: {
      eyebrow: 'PACKING & LOADING SPECS',
      title: 'Flexible Bale Weights & High-Density Container Loading',
      desc: 'All garments are compressed using high-pressure hydraulic balers into double-protected waterproof PP woven bags secured with steel/PET straps. Every bale carries clear oil-marker codes and optional custom buyer marks.',
      footnote: '* 45kg / 80kg / 90kg / 100kg standard bales; 25kg sacks available for shoes & paired accessories.',
      imgAlt: '40ft High Cube shipping container loading bales',
      imgBadge: 'MAX PAYLOAD · UP TO 28,000 KG / 40FT HQ',
      items: [
        {
          name: '20ft GP Container',
          tag: 'Trial & Medium Orders',
          recommended: false,
          weight: '12 ~ 14 MT',
          bales100: '120~145',
          bales45: '265~310',
          dimensions: '5.90 × 2.35 × 2.39 m (33 CBM)',
          desc: 'Ideal for initial trial orders, seasonal restocks, or boutique regional shipments.',
        },
        {
          name: '40ft HQ Container',
          tag: 'Most Popular · Best Freight Ratio',
          recommended: true,
          weight: '25 ~ 28 MT',
          bales100: '250~285',
          bales45: '550~620',
          dimensions: '12.03 × 2.35 × 2.69 m (76 CBM)',
          desc: 'Lowest ocean freight cost per kilogram. Fully customizable mixed-item loading.',
        },
      ],
      maxWeightLabel: 'Max Weight',
      bales100Label: '100kg Bales',
      bales45Label: '45kg Bales',
    },
    markets: {
      eyebrow: 'GLOBAL EXPORT NETWORK',
      title: 'Season-Matched Supply Across 4 Major Global Regions',
      desc: 'We ship FOB Incheon / Busan and CIF to major destination ports across Southeast Asia, Africa, Middle East, South Asia, and Latin America.',
      regions: {
        sea: {
          title: 'Southeast Asia',
          ports: 'Jakarta · Manila · Phnom Penh · Bangkok · Ho Chi Minh · Port Klang',
          season: 'Year-Round Summer & Light Mix',
          shareTag: 'Core Market',
          topItems: ['Cotton Shorts', 'Summer T-Shirts', 'Ladies Dress & Blouse', 'Kids Summer Mix', 'Denim Shorts'],
        },
        africa: {
          title: 'Africa',
          ports: 'Mombasa · Lagos · Accra · Dar es Salaam · Tema',
          season: 'Tropical Wear · Grade A & B Mix',
          shareTag: 'High Volume',
          topItems: ['Men/Ladies Denim & Chino', 'Nylon Track Pants', 'Paired Sneakers & Shoes', 'Bags & Backpacks', 'Household Bedding'],
        },
        mesa: {
          title: 'Middle East & South Asia',
          ports: 'Dubai (Jebel Ali) · Karachi · Dhaka · Colombo · Almaty',
          season: 'Winter & Transitional Focus',
          shareTag: 'Winter Hub',
          topItems: ['Winter Down Parkas', 'Knit Sweaters', 'Fleece & Hoodies', 'Long-Sleeve Shirts', 'Wool Coats'],
        },
        latam: {
          title: 'Latin America & Industrial',
          ports: 'Valparaiso · Iquique · Guatemala · Panama · Global Ports',
          season: 'All-Season Vintage & Wiping Rags',
          shareTag: 'Growing',
          topItems: ['Cream Vintage Jackets', 'Cargo & Denim Pants', 'Formal Slacks', 'White Cotton Rags', 'Color Cotton Rags'],
        },
      },
    },
    faq: {
      eyebrow: 'FREQUENTLY ASKED QUESTIONS',
      title: 'Everything Buyers & Suppliers Ask',
      desc: 'Minimum orders, mixed containers, payment terms, factory visits, and bulk Korean supply.',
      items: [
        {
          id: 'moq',
          question: 'What is the Minimum Order Quantity (MOQ)?',
          answer: 'Our standard MOQ is one 20ft GP container (approx. 12–14 MT / 120–145 bales at 100kg). Most repeat buyers choose a 40ft HQ container (25–28 MT) for the lowest ocean freight cost per kilogram.',
        },
        {
          id: 'mix',
          question: 'Can we mix multiple items and categories in one container?',
          answer: 'Yes. You can freely combine items from our 194 standardized export codes across pants, tops, kids wear, sweaters, jackets, shoes/bags, and wiping rags according to your local season and demand. Use the [Quote] button in our catalog above to send your exact list.',
        },
        {
          id: 'weight',
          question: 'What bale weights and custom markings do you offer?',
          answer: 'Standard export bales are packed at 45kg, 50kg, 70kg, 80kg, 90kg, or 100kg depending on the item. Shoes and paired accessories can be packed in 20–25kg sacks. Custom shipping marks on woven PP bags are supported upon request.',
        },
        {
          id: 'payment',
          question: 'What are the trade terms, payment methods, and lead time?',
          answer: 'We support FOB Incheon/Busan and CIF destination ports. Standard payment is T/T (deposit upon order confirmation, balance prior to loading or against B/L copy per contract). Typical preparation takes 7–14 days depending on item mix.',
        },
        {
          id: 'inspect',
          question: 'Can we visit the factory or inspect bales before shipment?',
          answer: 'Absolutely. Overseas buyers are welcome to visit our factory by appointment to inspect sorting lines and open sample bales. For remote buyers, we provide detailed sorting/baling photos, real-time loading videos, and seal numbers.',
        },
        {
          id: 'supply',
          question: 'Do you also buy bulk original clothing in South Korea?',
          answer: 'Yes. We continuously purchase clean, dry bulk used clothing, store deadstock, shoes/bags, and cotton rag materials across Korea. Switch to the [Korea Supply] tab in the inquiry form below with your region and estimated tonnage.',
        },
      ],
    },
    contact: {
      eyebrow: 'CONTACT & QUOTATION',
      title: 'Request Your Custom Container Quote',
      desc: 'Choose your inquiry category below. Messages go straight into our office ERP inbox for rapid follow-up.',
      cardSub: 'Direct Export & Domestic Sourcing Desk',
      labels: {
        phone: 'Office Phone',
        whatsapp: 'WhatsApp / Mobile',
        email: 'Export Email',
        factory: 'Sorting Factory',
        ports: 'Departure Ports',
        hours: 'Business Hours',
      },
      visitTitle: 'Factory Inspection Welcome:',
      visitBody: 'Overseas buyers are welcome to visit our sorting facility in Korea by appointment to inspect bale quality in person before loading.',
    },
    inquiryForm: {
      title: 'Send an Inquiry',
      sub: 'Submitted directly to our office ERP. Typical response within 1 business day.',
      typeAria: 'Inquiry type',
      tabs: ['Export Quote', 'Korea Supply', 'Factory Visit'],
      exportCompanyLabel: 'Company Name',
      exportCompanyPh: 'e.g. Global Apparel Ltd.',
      exportRegionLabel: 'Destination Country / Port',
      exportRegionPh: 'e.g. Jakarta, Indonesia',
      containerLabel: 'Preferred Container Size',
      containers: [
        { key: '20ft', label: '20ft GP', tag: '20ft GP' },
        { key: '40ft_hq', label: '40ft HQ', tag: '40ft HQ' },
        { key: 'multi', label: 'Multi-Container', tag: 'Multi-Container' },
        { key: 'tbd', label: 'Sample / TBD', tag: 'Sample / TBD' },
      ],
      supplyCompanyLabel: 'Supplier / Organization',
      supplyCompanyPh: 'e.g. Textile Collectors',
      supplyRegionLabel: 'Pickup Region',
      supplyRegionPh: 'e.g. Gyeonggi-do',
      supplyVolLabel: 'Estimated Volume',
      supplyVols: [
        { key: 'lt1', label: 'Under 1 MT', tag: '1톤 미만 (Under 1MT)' },
        { key: '1to5', label: '1–5 MT', tag: '1–5톤 (1–5MT)' },
        { key: 'gt5', label: '5 MT+', tag: '5톤 이상 (5MT+)' },
        { key: 'regular', label: 'Regular Supply', tag: '정기 납품 (Regular)' },
      ],
      visitOrgLabel: 'Organization',
      visitOrgPh: 'Optional',
      visitDateLabel: 'Preferred Visit Date',
      visitFlexible: 'Flexible date',
      nameLabel: 'Contact Name',
      namePh: 'Your name',
      contactLabel: 'Email / Phone / WhatsApp *',
      contactPh: 'buyer@company.com or +82...',
      selectedAria: 'Selected bale codes',
      selectedTitle: (n) => `Selected Catalog Items (${n})`,
      clearAll: 'Clear all',
      removeCodeAria: (code) => `Remove ${code}`,
      msgLabel: 'Message / Item & Bale Weight Requirements *',
      msgPhExport: 'e.g. Looking for 1x40ft HQ summer mix (100kg bales) to Jakarta, FOB Incheon quotation.',
      msgPhSupply: 'Please describe clothing type, condition, and desired pickup schedule.',
      msgPhVisit: 'Please share your visit purpose and number of visitors.',
      errGeneric: 'Failed to submit inquiry. Please try again.',
      errNetwork: 'Network error. Please check your connection and try again.',
      submitting: 'Sending...',
      submit: 'Submit Inquiry',
      doneTitle: 'Inquiry Received',
      doneBody: 'Thank you for contacting Onnuri LD Trading. Our export team will reply via your provided contact shortly.',
      refLabel: 'Reference Number',
      resetBtn: 'Send another inquiry',
    },
    cta: {
      eyebrow: 'READY TO SHIP FROM KOREA',
      headline: 'Looking for a reliable long-term Korean bale exporter?',
      desc: 'Start with a customized packing list tailored to your country and season—with verified weights and live ERP traceability.',
      primary: 'Get FOB / CIF Quote',
      secondary: 'Staff ERP Portal →',
    },
    footer: {
      tagline: 'Korean Used Clothing & Wiping Rags Exporter',
      addrPrefix: 'Address: ',
      telPrefix: 'Tel: ',
      bizPrefix: 'Business Reg. No: ',
      quickLinks: 'Quick Links',
      links: {
        about: 'About Us & Grades',
        products: '194 Product Catalog',
        process: 'Export Process',
        containers: 'Container Specs',
        faq: 'FAQ',
        contact: 'Request a Quote',
      },
      internalTitle: 'Internal Systems (Staff Only)',
      internalDesc: 'PIN-protected workspace for Onnuri LD Trading office & factory staff.',
      adminErp: 'Admin ERP',
      fieldApp: 'Field App',
      tabletApk: 'Tablet APK',
    },
    dock: {
      aria: 'Selected quote items bar',
      selected: 'Selected:',
      cta: 'Attach & Inquire',
      clearAria: 'Clear selected items',
    },
  },

  // =========================================================================
  // 3. 스페인어 (ES) — 중남미(칠레·페루·과테말라·파나마 등) 의류 수입 바이어 표준
  // =========================================================================
  es: {
    header: {
      brandName: 'ONNURI LD',
      brandSub: 'TRADING CO., LTD.',
      navAria: 'Navegación principal',
      nav: {
        about: 'Nosotros',
        products: 'Productos',
        process: 'Proceso',
        containers: 'Contenedores',
        markets: 'Mercados',
        faq: 'FAQ',
        contact: 'Contacto',
      },
      quoteBadge: 'Lista',
      erpBtn: 'ERP Interno',
      erpTitle: 'Acceso exclusivo personal ERP',
      erpMobile: 'Portal ERP Interno (/admin)',
      fieldMobile: 'Planta',
      menuOpen: 'Abrir menú',
      menuClose: 'Cerrar menú',
      langLabel: 'Cambiar idioma',
    },
    hero: {
      imgAlt: 'Almacén de fardos de ropa usada de exportación de Onnuri LD Trading en Corea',
      pill: 'EXPORTADOR DE COREA · HS 6309 / 6310',
      line1: 'Socio Confiable en',
      line2: 'Ropa Usada Coreana y',
      line3Gold: 'Exportación por Fardos',
      desc: 'Onnuri LD Trading clasifica ropa americana/coreana de segunda mano, calzado, bolsos y trapos industriales en 194 códigos estandarizados, respaldados por nuestro sistema ERP en tiempo real para contenedores de 20ft y 40ft HQ sin errores de peso ni cantidad.',
      ctaPrimary: 'Solicitar Cotización',
      ctaSecondary: (t) => `Ver ${t} Códigos`,
      stats: {
        categories: 'Categorías · Códigos',
        weights: 'Fardos Prensados Hidráulicos',
        payload: 'Carga Máx. / 40ft HQ',
        erp: 'Control ERP por Fardo',
      },
    },
    marquee: {
      caption: 'Puertos de Destino Activos · Envío Marítimo Directo desde Incheon y Busan, Corea',
      aria: 'Principales puertos de destino',
    },
    about: {
      eyebrow: 'SOBRE ONNURI LD TRADING',
      titleLine1: 'Calidad de Moda Coreana,',
      titleLine2: 'Clasificada y Verificada Fardo a Fardo',
      desc: 'Onnuri LD Trading Co., Ltd. recolecta ropa original limpia en toda Corea del Sur y la clasifica rigurosamente en 7 departamentos y 194 códigos de exportación. A diferencia de bodegas tradicionales con conteo manual en papel, nuestro ERP BaleSync registra cada fardo prensado en tiempo real, garantizando pesos exactos, calidad uniforme y documentación aduanera transparente.',
      features: [
        { title: 'Control QC 3 Pasos', sub: 'Sin humedad ni roturas' },
        { title: 'ERP en Tiempo Real', sub: 'Cero error de conteo' },
        { title: 'Embarque Directo', sub: 'Incheon y Busan FOB/CIF' },
      ],
      imgAlt: 'Línea de clasificación y control de calidad de prendas',
      imgCaption: 'Clasificación Manual Especializada en 7 Líneas',
      profileLabels: {
        company: 'Razón Social',
        business: 'Actividad Principal',
        hs: 'Códigos HS',
        ports: 'Puertos de Salida',
        weights: 'Peso por Fardo',
        location: 'Ubicación de Planta',
      },
      profileValues: {
        company: 'Onnuri LD Trading Co., Ltd.',
        business: 'Exportación de ropa usada, vintage, bolsos/calzado y trapos industriales',
        ports: 'Puerto de Incheon · Puerto de Busan, Corea del Sur',
        weights: '45 / 50 / 70 / 80 / 90 / 100 kg (A medida disponible)',
        location: 'Gyeonggi-do, República de Corea (Dirección por actualizar)',
        phone: '+82-31-000-0000 (Por confirmar)',
        hours: 'Lun–Sáb 08:30 – 18:00 KST (GMT+9)',
        bizReg: '000-00-00000 (Por confirmar)',
      },
      gradesTitle: 'Estándares de Calidad (Grados)',
      gradesSub: 'Proporción de mezcla personalizable según su mercado',
      grades: [
        {
          tier: 'CREAM / VIP',
          title: 'Boutique y Vintage Premium',
          desc: 'Prendas como nuevas, mínimo uso y moda coreana actual (alta proporción con etiqueta), ideal para boutiques.',
          tone: '#d7bc9f',
        },
        {
          tier: 'GRADE A',
          title: 'Primera Calidad Estándar',
          desc: 'Sin manchas, roturas ni fallas de cierre. Prendas limpias listas para reventa inmediata al por mayor.',
          tone: '#10b981',
        },
        {
          tier: 'GRADE B',
          title: 'Calidad Comercial / Volumen',
          desc: 'Prendas con uso ligero a precios muy competitivos para mercados de alta rotación y volumen.',
          tone: '#3b82f6',
        },
        {
          tier: 'WIPING RAGS',
          title: 'Trapos Industriales (HS 6310)',
          desc: 'Trapos de algodón blanco y de color reciclados, altamente absorbentes, para industria, talleres y barcos.',
          tone: '#64748b',
        },
      ],
    },
    facility: {
      eyebrow: 'VIDEOS REALES DE PLANTA',
      title: 'Desde el Ingreso hasta el Contenedor Sellado',
      hint: 'Pase el cursor, toque o use ←/→ para reproducir cada etapa',
      aria: 'Galería de videos del proceso de planta',
      panels: {
        sourcing: {
          title: 'Ingreso de Materia Prima',
          desc: 'Ropa original coreana limpia y seca llega a diario a nuestra planta y bodega techada.',
          badge: 'Origen Corea',
          alt: 'Llegada de ropa usada al almacén',
        },
        grading: {
          title: 'Selección de 194 Códigos',
          desc: 'Inspección manual en 7 departamentos, separando estrictamente manchas, roturas y temporadas.',
          badge: 'Ver 194 Códigos',
          alt: 'Línea de clasificación de prendas',
        },
        baling: {
          title: 'Prensado Hidráulico',
          desc: 'Fardos impermeables de PP tejido de 45–100 kg prensados a alta presión y zunchados con alambre.',
          badge: '45 · 80 · 90 · 100kg',
          alt: 'Prensa hidráulica de fardos',
        },
        loading: {
          title: 'Carga 40ft HQ',
          desc: 'Carga de alta densidad de 25–28 toneladas por 40ft HQ con fotos, video y número de sello.',
          badge: 'Pedir Cotización',
          alt: 'Carga de contenedor 40ft con montacargas',
        },
      },
    },
    catalog: {
      eyebrow: 'CATÁLOGO DE EXPORTACIÓN',
      title: (t) => `7 Categorías Estándar · ${t} Códigos de Fardos`,
      desc: 'Explore nuestros códigos oficiales de planta (HS 6309.00 y 6310.90). Seleccione los productos deseados para adjuntarlos a su solicitud de cotización. Los precios FOB/CIF se cotizan de forma privada según la mezcla.',
      downloadLabel: 'Descargar Catálogo (.xlsx)',
      downloadDone: 'Descargado',
      allTab: 'Todos',
      codesUnit: 'códigos',
      searchPlaceholder: 'Buscar por código (005-ASP), prenda (jeans, chaqueta, trapo)...',
      searchAria: 'Buscar productos de exportación',
      clearSearchAria: 'Limpiar búsqueda',
      bestOnly: (m) => `Solo Más Vendidos (${m})`,
      filterAria: 'Filtrar por categoría',
      showing: (v, t) => `Mostrando ${v} de ${t} productos`,
      priceNote: 'Precios FOB / CIF disponibles bajo consulta',
      emptyTitle: 'No se encontraron productos que coincidan.',
      resetFilters: 'Restablecer filtros',
      cols: {
        code: 'Código',
        category: 'Categoría',
        name: 'Producto (Español / English)',
        weight: 'Peso Est.',
        quote: 'Cotizar',
      },
      btnAdded: 'Agregado',
      btnQuote: 'Cotizar',
      btnAddShort: 'Agregar',
      showLess: 'Mostrar menos',
      showAll: (t, h) => `Ver los ${t} productos (+${h} más)`,
      requestSelected: (n) => `Cotizar ${n} seleccionados →`,
      excelTitle: 'Onnuri LD Trading Co., Ltd. — Catálogo de Fardos de Exportación (194 Códigos)',
      excelSub: 'Nota: Los precios unitarios (FOB/CIF) se cotizan según mezcla del contenedor y temporada. Complete la columna "Order Qty (Bales)" y envíenoslo.',
      excelLocalCol: 'Item Name (Español)',
    },
    process: {
      eyebrow: 'PROCESO DE EXPORTACIÓN',
      title: 'De la Consulta al Embarque en 6 Pasos Claros',
      desc: 'Tanto compradores nuevos como importadores frecuentes reciben fotos de avance, control de peso y documentos verificados en cada etapa.',
      steps: [
        { num: '01', title: 'Consulta y Cotización', desc: 'Confirmamos códigos, calidades, pesos de fardo y puerto de destino para enviar oferta FOB/CIF.' },
        { num: '02', title: 'Pedido y Factura Proforma (PI)', desc: 'Definimos la proporción de carga, emitimos la Proforma Invoice y confirmamos el depósito.' },
        { num: '03', title: 'Clasificación en 7 Líneas', desc: 'Equipos expertos seleccionan por temporada, estilo y estado en 194 códigos estandarizados.' },
        { num: '04', title: 'Prensado y Marcado', desc: 'Fardos de 45–100 kg en sacos PP impermeables con zunchos resistentes y marca del cliente.' },
        { num: '05', title: 'Inspección y Carga', desc: 'Inspección presencial o reportes en foto/video en vivo hasta el sellado del contenedor.' },
        { num: '06', title: 'Aduana y Documentos', desc: 'Despacho aduanero en Corea y envío puntual de CI, Packing List, B/L y certificados.' },
      ],
      erpEyebrow: 'SISTEMA DIGITAL DE CALIDAD PROPIO',
      erpTitle: 'Impulsado por BaleSync ERP — Cero Errores de Conteo',
      erpDesc: 'Cada prensa registra los fardos directamente en nuestro inventario en vivo. Validamos a diario los conteos físicos contra el sistema y generamos Commercial Invoice y Packing List automáticos desde la carga confirmada.',
      erpChecks: ['Conteo en Vivo', 'Cruce con Prensa', 'CI / PL Automático', 'Trazabilidad Total'],
    },
    containers: {
      eyebrow: 'EMPAQUE Y CARGA',
      title: 'Pesos Flexibles y Carga de Alta Densidad',
      desc: 'Comprimimos con prensas hidráulicas de alta presión en sacos tejidos de PP impermeables con doble protección y zunchos de acero/PET. Cada fardo lleva código claro y marca personalizada opcional.',
      footnote: '* Fardos estándar de 45·50·70·80·90·100 kg / Sacos de 25 kg disponibles para calzado y accesorios.',
      imgAlt: 'Carga de fardos en contenedor marítimo 40ft High Cube',
      imgBadge: 'CARGA MÁX. · HASTA 28,000 KG / 40FT HQ',
      items: [
        {
          name: 'Contenedor 20ft GP',
          tag: 'Prueba y Pedidos Medianos',
          recommended: false,
          weight: '12 ~ 14 MT',
          bales100: '120~145',
          bales45: '265~310',
          dimensions: '5.90 × 2.35 × 2.39 m (33 CBM)',
          desc: 'Ideal para pedidos de prueba, reposición de temporada o importaciones regionales medianas.',
        },
        {
          name: 'Contenedor 40ft HQ',
          tag: 'Más Popular · Mejor Flete/kg',
          recommended: true,
          weight: '25 ~ 28 MT',
          bales100: '250~285',
          bales45: '550~620',
          dimensions: '12.03 × 2.35 × 2.69 m (76 CBM)',
          desc: 'El menor costo de flete marítimo por kilogramo. Carga mixta 100% personalizable.',
        },
      ],
      maxWeightLabel: 'Peso Máx.',
      bales100Label: 'Fardos 100kg',
      bales45Label: 'Fardos 45kg',
    },
    markets: {
      eyebrow: 'RED GLOBAL DE EXPORTACIÓN',
      title: 'Suministro por Temporada en 4 Grandes Regiones',
      desc: 'Embarcamos FOB Incheon/Busan y CIF a los principales puertos de Latinoamérica, Sudeste Asiático, África, Medio Oriente y Sur de Asia.',
      regions: {
        sea: {
          title: 'Sudeste Asiático',
          ports: 'Yakarta · Manila · Nom Pen · Bangkok · Ho Chi Minh · Port Klang',
          season: 'Verano Todo el Año · Mezcla Ligera',
          shareTag: 'Core Market',
          topItems: ['Shorts de Algodón', 'Camisetas Verano', 'Vestidos y Blusas', 'Infantil Verano', 'Shorts Denim'],
        },
        africa: {
          title: 'África',
          ports: 'Mombasa · Lagos · Acra · Dar es-Salam · Tema',
          season: 'Clima Tropical · Mezcla Grado A y B',
          shareTag: 'High Volume',
          topItems: ['Jeans y Algodón', 'Deportivo Nailon', 'Calzado Emparejado', 'Bolsos y Mochilas', 'Ropa de Hogar'],
        },
        mesa: {
          title: 'Medio Oriente y Sur de Asia',
          ports: 'Dubái (Jebel Ali) · Karachi · Daca · Colombo · Almatý',
          season: 'Enfoque Invierno y Media Estación',
          shareTag: 'Winter Hub',
          topItems: ['Parkas de Pluma', 'Suéteres de Punto', 'Polar y Hoodies', 'Camisas M/L', 'Abrigos de Lana'],
        },
        latam: {
          title: 'Latinoamérica e Industrial',
          ports: 'Valparaíso · Iquique · Guatemala · Panamá · Puertos Globales',
          season: 'Vintage 4 Estaciones · Trapos Industriales',
          shareTag: 'En Crecimiento',
          topItems: ['Chaquetas Vintage Cream', 'Cargo y Jeans', 'Pantalón Formal', 'Trapo Blanco (HS 6310)', 'Trapo de Color'],
        },
      },
    },
    faq: {
      eyebrow: 'PREGUNTAS FRECUENTES',
      title: 'Todo lo que Consultan Nuestros Compradores',
      desc: 'Pedido mínimo, contenedores mixtos, condiciones de pago, visitas a planta y suministro en Corea.',
      items: [
        {
          id: 'moq',
          question: '¿Cuál es el pedido mínimo (MOQ)?',
          answer: 'Nuestro MOQ estándar es un contenedor 20ft GP (aprox. 12–14 toneladas / 120–145 fardos de 100 kg). La mayoría de los clientes frecuentes eligen 40ft HQ (25–28 toneladas) para obtener el flete más económico por kilogramo.',
        },
        {
          id: 'mix',
          question: '¿Podemos mezclar varios productos en un mismo contenedor?',
          answer: 'Sí. Puede combinar libremente nuestros 194 códigos estandarizados (pantalones, camisetas, infantil, suéteres, chaquetas, bolsos/calzado y trapos) según su temporada y demanda local. Use el botón [Cotizar] en el catálogo para enviar su lista exacta.',
        },
        {
          id: 'weight',
          question: '¿Qué pesos de fardo y marcas personalizadas ofrecen?',
          answer: 'Ofrecemos fardos estándar de 45 kg, 50 kg, 70 kg, 80 kg, 90 kg y 100 kg según el producto. El calzado y accesorios pueden ir en sacos de 20–25 kg. También imprimimos su Shipping Mark personalizado en el saco PP.',
        },
        {
          id: 'payment',
          question: '¿Cuáles son los términos comerciales, pago y tiempo de entrega?',
          answer: 'Trabajamos FOB Incheon/Busan y CIF puerto de destino. El pago estándar es transferencia bancaria T/T (depósito al confirmar pedido y saldo antes de carga o contra copia de B/L según contrato). La preparación toma normalmente 7–14 días.',
        },
        {
          id: 'inspect',
          question: '¿Podemos visitar la planta o inspeccionar antes del embarque?',
          answer: 'Por supuesto. Los compradores internacionales son bienvenidos con cita previa para revisar la línea de selección y abrir fardos de muestra. Para compras a distancia enviamos fotos, videos en vivo de carga y número de sello.',
        },
        {
          id: 'supply',
          question: '¿También compran ropa usada al por mayor en Corea del Sur?',
          answer: 'Sí. Compramos continuamente ropa original seca y limpia, saldos de tienda, calzado/bolsos y material para trapos en toda Corea. Use la pestaña [Suministro Corea] en el formulario inferior.',
        },
      ],
    },
    contact: {
      eyebrow: 'CONTACTO Y COTIZACIÓN',
      title: 'Solicite su Cotización de Contenedor',
      desc: 'Elija el tipo de consulta abajo. Su mensaje ingresa directo al sistema ERP de nuestra oficina para respuesta rápida.',
      cardSub: 'Mesa Directa de Exportación y Compras',
      labels: {
        phone: 'Teléfono Oficina',
        whatsapp: 'WhatsApp / Móvil',
        email: 'Correo de Exportación',
        factory: 'Planta de Selección',
        ports: 'Puertos de Salida',
        hours: 'Horario de Atención',
      },
      visitTitle: 'Visitas de Inspección Bienvenidas:',
      visitBody: 'Los importadores pueden visitar nuestra planta en Corea con cita previa para verificar la calidad de los fardos en persona antes del embarque.',
    },
    inquiryForm: {
      title: 'Enviar Consulta',
      sub: 'Recibido al instante en nuestro ERP. Respuesta habitual en 1 día hábil.',
      typeAria: 'Tipo de consulta',
      tabs: ['Cotizar Export.', 'Suministro Corea', 'Visita Planta'],
      exportCompanyLabel: 'Empresa / Comprador',
      exportCompanyPh: 'ej. Importadora Andes Ltda.',
      exportRegionLabel: 'País / Puerto de Destino',
      exportRegionPh: 'ej. Iquique / Valparaíso, Chile',
      containerLabel: 'Tamaño de Contenedor',
      containers: [
        { key: '20ft', label: '20ft GP', tag: '20ft GP' },
        { key: '40ft_hq', label: '40ft HQ', tag: '40ft HQ' },
        { key: 'multi', label: 'Varios Cont.', tag: 'Multi-Container' },
        { key: 'tbd', label: 'Por definir', tag: 'Sample / TBD' },
      ],
      supplyCompanyLabel: 'Proveedor / Empresa',
      supplyCompanyPh: 'ej. Recolectora Textil',
      supplyRegionLabel: 'Región en Corea',
      supplyRegionPh: 'ej. Gyeonggi-do / Seúl',
      supplyVolLabel: 'Volumen Estimado',
      supplyVols: [
        { key: 'lt1', label: 'Menos de 1 MT', tag: '1톤 미만 (Under 1MT)' },
        { key: '1to5', label: '1–5 MT', tag: '1–5톤 (1–5MT)' },
        { key: 'gt5', label: '5 MT+', tag: '5톤 이상 (5MT+)' },
        { key: 'regular', label: 'Regular', tag: '정기 납품 (Regular)' },
      ],
      visitOrgLabel: 'Empresa / Organización',
      visitOrgPh: 'Opcional',
      visitDateLabel: 'Fecha Preferida de Visita',
      visitFlexible: 'Fecha flexible',
      nameLabel: 'Nombre de Contacto',
      namePh: 'Su nombre',
      contactLabel: 'Email / Teléfono / WhatsApp *',
      contactPh: 'correo@empresa.com o +56...',
      selectedAria: 'Códigos seleccionados',
      selectedTitle: (n) => `Códigos Seleccionados (${n})`,
      clearAll: 'Limpiar todo',
      removeCodeAria: (code) => `Quitar ${code}`,
      msgLabel: 'Mensaje (Productos, peso de fardo, temporada) *',
      msgPhExport: 'ej. Cotización FOB Incheon para 1x40ft HQ mezcla de verano (fardos 45/100kg) destino Valparaíso.',
      msgPhSupply: 'Indique tipo de ropa, estado y fecha estimada de retiro.',
      msgPhVisit: 'Indique motivo de visita y número de visitantes.',
      errGeneric: 'Error al enviar la consulta. Inténtelo nuevamente.',
      errNetwork: 'Error de red. Verifique su conexión e inténtelo de nuevo.',
      submitting: 'Enviando...',
      submit: 'Enviar Consulta',
      doneTitle: 'Consulta Recibida',
      doneBody: 'Gracias por contactar a Onnuri LD Trading. Nuestro equipo de exportación le responderá a la brevedad.',
      refLabel: 'Número de Referencia',
      resetBtn: 'Enviar otra consulta',
    },
    cta: {
      eyebrow: 'LISTOS PARA EMBARCAR DESDE COREA',
      headline: '¿Busca un exportador coreano confiable a largo plazo?',
      desc: 'Comience con una lista de empaque adaptada a su país y temporada, con pesos verificados y trazabilidad ERP en vivo.',
      primary: 'Pedir Cotización FOB / CIF',
      secondary: 'Portal ERP Interno →',
    },
    footer: {
      tagline: 'Exportador Coreano de Ropa Usada y Trapos Industriales',
      addrPrefix: 'Dirección: ',
      telPrefix: 'Tel: ',
      bizPrefix: 'Reg. Comercial: ',
      quickLinks: 'Enlaces Rápidos',
      links: {
        about: 'Nosotros y Calidades',
        products: 'Catálogo 194 Códigos',
        process: 'Proceso de Exportación',
        containers: 'Contenedores',
        faq: 'FAQ',
        contact: 'Solicitar Cotización',
      },
      internalTitle: 'Sistemas Internos (Solo Personal)',
      internalDesc: 'Acceso protegido con PIN para personal de oficina y planta de Onnuri LD Trading.',
      adminErp: 'Admin ERP',
      fieldApp: 'App Planta',
      tabletApk: 'APK Tablet',
    },
    dock: {
      aria: 'Barra de códigos seleccionados',
      selected: 'Seleccionados:',
      cta: 'Adjuntar y Cotizar',
      clearAria: 'Vaciar selección',
    },
  },

  // =========================================================================
  // 4. 태국어 (TH) — 태국(방콕·롱끌르아 등) 의류 수입 바이어 표준
  // =========================================================================
  th: {
    header: {
      brandName: 'ONNURI LD',
      brandSub: 'TRADING CO., LTD.',
      navAria: 'เมนูหลัก',
      nav: {
        about: 'เกี่ยวกับเรา',
        products: 'สินค้าส่งออก',
        process: 'ขั้นตอน',
        containers: 'ตู้คอนเทนเนอร์',
        markets: 'ตลาดส่งออก',
        faq: 'คำถามที่พบบ่อย',
        contact: 'ติดต่อเรา',
      },
      quoteBadge: 'รายการ',
      erpBtn: 'ระบบ ERP',
      erpTitle: 'เข้าสู่ระบบ ERP สำหรับพนักงาน',
      erpMobile: 'ระบบ ERP พนักงาน (/admin)',
      fieldMobile: 'แอปโรงงาน',
      menuOpen: 'เปิดเมนู',
      menuClose: 'ปิดเมนู',
      langLabel: 'เลือกภาษา',
    },
    hero: {
      imgAlt: 'คลังสินค้าและโรงคัดแยกเสื้อผ้ามือสองส่งออก Onnuri LD Trading ประเทศเกาหลีใต้',
      pill: 'ผู้ส่งออกจากเกาหลี · HS 6309 / 6310',
      line1: 'คัดแยกตรงจากเกาหลี',
      line2: 'ส่งออกทั่วโลกด้วยระบบมาตรฐาน',
      line3Gold: 'พันธมิตรผ้ากระสอบมือสอง',
      desc: 'Onnuri LD Trading คัดแยกเสื้อผ้ามือสองเกาหลีคุณภาพดี รองเท้า กระเป๋า และผ้าเช็ดเครื่องจักรอุตสาหกรรม ครบ 7 หมวดหมู่ 194 รหัสมาตรฐาน ควบคุมทุกกระสอบด้วยระบบ ERP แบบเรียลไทม์ เพื่อการส่งออกตู้ 20ft และ 40ft HQ ที่แม่นยำทั้งน้ำหนักและจำนวน',
      ctaPrimary: 'ขอใบเสนอราคาส่งออก',
      ctaSecondary: (t) => `ดูรายการสินค้า ${t} รหัส`,
      stats: {
        categories: 'หมวดหมู่ · รหัสสินค้า',
        weights: 'ขนาดกระสอบอัดไฮดรอลิก',
        payload: 'น้ำหนักสูงสุด / 40ft HQ',
        erp: 'ตรวจสอบกระสอบด้วย ERP',
      },
    },
    marquee: {
      caption: 'ท่าเรือปลายทางหลัก · ส่งออกทางเรือโดยตรงจากท่าเรืออินชอนและปูซาน เกาหลีใต้',
      aria: 'รายชื่อท่าเรือปลายทางหลัก',
    },
    about: {
      eyebrow: 'เกี่ยวกับ ONNURI LD TRADING',
      titleLine1: 'แฟชั่นเกาหลีคุณภาพสะอาด',
      titleLine2: 'คัดแยกแม่นยำ ตรวจสอบได้ทุกกระสอบ',
      desc: 'บริษัท Onnuri LD Trading จำกัด รวบรวมเสื้อผ้ามือสองต้นทางคุณภาพดีทั่วประเทศเกาหลีใต้ และคัดแยกอย่างละเอียดโดยทีมงานชำนาญการ 7 แผนก 194 รหัสมาตรฐาน แตกต่างจากโกดังทั่วไปที่จดบันทึกด้วยกระดาษ เราพัฒนาระบบ BaleSync ERP ของตัวเองเพื่อบันทึกและตรวจสอบทุกกระสอบแบบเรียลไทม์ มั่นใจได้ในน้ำหนักตรง คุณภาพสม่ำเสมอ และเอกสารส่งออกที่โปร่งใส',
      features: [
        { title: 'ตรวจคุณภาพ 3 ขั้นตอน', sub: 'คัดเปื้อน·ขาดออกชัดเจน' },
        { title: 'ระบบ ERP เรียลไทม์', sub: 'จำนวน·น้ำหนักแม่นยำ 0%' },
        { title: 'ส่งออกตรงจากท่าเรือ', sub: 'อินชอน·ปูซาน FOB/CIF' },
      ],
      imgAlt: 'ไลน์คัดแยกและตรวจสอบคุณภาพเสื้อผ้ามือสอง',
      imgCaption: 'คัดแยกด้วยมืออย่างละเอียดโดยพนักงานชำนาญการ 7 แผนก',
      profileLabels: {
        company: 'ชื่อบริษัท',
        business: 'ธุรกิจหลัก',
        hs: 'รหัสพิกัด HS',
        ports: 'ท่าเรือต้นทาง',
        weights: 'น้ำหนักกระสอบ',
        location: 'ที่ตั้งโรงงาน',
      },
      profileValues: {
        company: 'Onnuri LD Trading Co., Ltd.',
        business: 'คัดแยกและส่งออกเสื้อผ้ามือสอง วินเทจ กระเป๋า/รองเท้า และผ้าวนอุตสาหกรรม',
        ports: 'ท่าเรืออินชอน · ท่าเรือปูซาน ประเทศเกาหลีใต้',
        weights: '45 / 50 / 70 / 80 / 90 / 100 กก. (ปรับตามสั่งได้)',
        location: 'จังหวัดคยองกี ประเทศเกาหลีใต้ (อยู่ระหว่างอัปเดตที่อยู่)',
        phone: '+82-31-000-0000 (รออัปเดต)',
        hours: 'จันทร์–เสาร์ 08:30 – 18:00 น. เวลาเกาหลี (KST / GMT+9)',
        bizReg: '000-00-00000 (รออัปเดต)',
      },
      gradesTitle: 'มาตรฐานเกรดสินค้า (Quality Grades)',
      gradesSub: 'สามารถจัดสัดส่วนการคัดแยกตามตลาดของผู้ซื้อได้',
      grades: [
        {
          tier: 'CREAM / VIP',
          title: 'เกรดหัวผ้า · วินเทจพรีเมียม',
          desc: 'สภาพใหม่มาก แทบไม่ผ่านการใช้งาน แฟชั่นเกาหลีทันสมัย (มีป้ายห้อยปนสูง) เหมาะสำหรับร้านคัดหัวและบูทีค',
          tone: '#d7bc9f',
        },
        {
          tier: 'GRADE A',
          title: 'เกรด A · มาตรฐานส่งออกหลัก',
          desc: 'ไม่มีคราบเปื้อน ขาด หรือซิปเสีย สะอาด สวมใส่ได้ทันที เหมาะสำหรับขายส่งและวางขายหน้าร้านโดยตรง',
          tone: '#10b981',
        },
        {
          tier: 'GRADE B',
          title: 'เกรด B · คุ้มค่าราคาประหยัด',
          desc: 'มีร่องรอยใช้งานเล็กน้อยแต่ใส่ได้ปกติ ราคาแข่งขันได้สูง เหมาะสำหรับตลาดขายส่งปริมาณมาก',
          tone: '#3b82f6',
        },
        {
          tier: 'WIPING RAGS',
          title: 'ผ้าเช็ดเครื่องจักร (HS 6310)',
          desc: 'ผ้าฝ้ายสีขาวและคละสีซับน้ำ·น้ำมันดี อัดกระสอบมาตรฐาน สำหรับโรงงาน อู่ซ่อม และงานเดินเรือ',
          tone: '#64748b',
        },
      ],
    },
    facility: {
      eyebrow: 'วิดีโอโรงงานจริง',
      title: 'ชมทุกขั้นตอน ตั้งแต่รับผ้าจนโหลดขึ้นตู้',
      hint: 'วางเมาส์ แตะ หรือกดปุ่ม ←/→ เพื่อเล่นวิดีโอแต่ละขั้นตอน',
      aria: 'แกลเลอรีวิดีโอขั้นตอนการทำงานในโรงงาน',
      panels: {
        sourcing: {
          title: 'รับเข้าและจัดเก็บผ้าดิบ',
          desc: 'เสื้อผ้ามือสองเกาหลีแท้แห้งสะอาดเข้าสู่โรงงานทุกวัน และจัดเก็บในคลังในร่มอย่างเป็นระบบ',
          badge: 'ต้นทางเกาหลีแท้',
          alt: 'บรรยากาศรับเข้าผ้าดิบที่โกดังส่งออก',
        },
        grading: {
          title: 'คัดแยกละเอียด 194 รหัส',
          desc: 'พนักงานชำนาญการคัดแยกด้วยมือ 7 แผนก แยกตามฤดูกาล เนื้อผ้า และเกรด พร้อมคัดตำหนิออก',
          badge: 'ดูครบ 194 รหัส',
          alt: 'ไลน์คัดแยกเสื้อผ้ามือสอง',
        },
        baling: {
          title: 'อัดกระสอบไฮดรอลิก',
          desc: 'อัดแน่น 45–100 กก. หุ้มกระสอบ PP กันน้ำ รัดลวดแข็งแรง และเขียนรหัสมาตรฐานชัดเจน',
          badge: '45 · 80 · 90 · 100kg',
          alt: 'เครื่องอัดกระสอบไฮดรอลิก',
        },
        loading: {
          title: 'โหลดตู้ 40ft HQ',
          desc: 'โหลดด้วยรถโฟล์คลิฟท์หนีบกระสอบสูงสุด 25–28 ตัน/ตู้ พร้อมถ่ายภาพ วิดีโอ และเลขซีลครบถ้วน',
          badge: 'ขอใบเสนอราคา',
          alt: 'การโหลดกระสอบขึ้นตู้คอนเทนเนอร์ 40ft HQ',
        },
      },
    },
    catalog: {
      eyebrow: 'แคตตาล็อกสินค้าส่งออก',
      title: (t) => `7 หมวดหมู่มาตรฐาน · ${t} รหัสผ้ากระสอบ`,
      desc: 'รายการรหัสกระสอบมาตรฐานจริงจากโรงงาน (HS 6309.00 และ 6310.90) กดปุ่ม [เพิ่มใบราคา] เพื่อแนบรหัสเข้าแบบฟอร์มติดต่อโดยอัตโนมัติ ราคา FOB/CIF เสนอเป็นรายตู้ตามสัดส่วนสินค้า',
      downloadLabel: 'ดาวน์โหลดแคตตาล็อก (.xlsx)',
      downloadDone: 'ดาวน์โหลดแล้ว',
      allTab: 'ทั้งหมด',
      codesUnit: 'รหัส',
      searchPlaceholder: 'ค้นหาด้วยรหัส (005-ASP) หรือชื่อสินค้า (ยีนส์, เสื้อยืด, แจ็คเก็ต)...',
      searchAria: 'ค้นหาสินค้าส่งออก',
      clearSearchAria: 'ล้างคำค้นหา',
      bestOnly: (m) => `เฉพาะสินค้าขายดี (${m})`,
      filterAria: 'ตัวกรองหมวดหมู่สินค้า',
      showing: (v, t) => `แสดง ${v} จากทั้งหมด ${t} รายการ`,
      priceNote: 'แจ้งราคา FOB / CIF เมื่อส่งคำขอใบเสนอราคา',
      emptyTitle: 'ไม่พบสินค้าที่ตรงกับเงื่อนไขการค้นหา',
      resetFilters: 'ล้างตัวกรอง',
      cols: {
        code: 'รหัสกระสอบ',
        category: 'หมวดหมู่',
        name: 'ชื่อสินค้า (ไทย / English)',
        weight: 'น้ำหนัก',
        quote: 'ขอราคา',
      },
      btnAdded: 'เพิ่มแล้ว',
      btnQuote: 'เพิ่มใบราคา',
      btnAddShort: 'เพิ่ม',
      showLess: 'ย่อรายการ',
      showAll: (t, h) => `ดูทั้งหมด ${t} รายการ (+อีก ${h})`,
      requestSelected: (n) => `ขอราคา ${n} รายการที่เลือก →`,
      excelTitle: 'Onnuri LD Trading Co., Ltd. — แคตตาล็อกผ้ากระสอบส่งออก (194 รหัสมาตรฐาน)',
      excelSub: 'หมายเหตุ: ราคา FOB/CIF เสนอตามสัดส่วนสินค้าในตู้และฤดูกาล กรุณากรอกจำนวนกระสอบในช่อง "Order Qty (Bales)" แล้วส่งกลับ',
      excelLocalCol: 'Item Name (ไทย)',
    },
    process: {
      eyebrow: 'ขั้นตอนการส่งออก',
      title: 'ครบจบใน 6 ขั้นตอน โปร่งใสตั้งแต่สอบถามจนออกเรือ',
      desc: 'ทั้งผู้นำเข้ารายใหม่และลูกค้าประจำจะได้รับภาพความคืบหน้า การตรวจน้ำหนัก และเอกสารส่งออกที่ถูกต้องในทุกขั้นตอน',
      steps: [
        { num: '01', title: 'สอบถามและเสนอราคา', desc: 'ยืนยันรหัสสินค้า เกรด น้ำหนักกระสอบ และท่าเรือปลายทาง เพื่อเสนอราคา FOB/CIF' },
        { num: '02', title: 'ยืนยันออเดอร์ (PI)', desc: 'สรุปสัดส่วนสินค้าในตู้ ออกใบ Proforma Invoice และยืนยันการวางมัดจำ' },
        { num: '03', title: 'คัดแยกละเอียด 7 แผนก', desc: 'ทีมงานผู้เชี่ยวชาญคัดแยกตามฤดูกาล รูปแบบ และสภาพ ครบ 194 รหัสมาตรฐาน' },
        { num: '04', title: 'อัดกระสอบและทำเครื่องหมาย', desc: 'อัดกระสอบกันน้ำ 45–100 กก. รัดสายแข็งแรง พร้อมทำ Shipping Mark ตามต้องการ' },
        { num: '05', title: 'ตรวจสินค้าและโหลดตู้', desc: 'เข้าตรวจที่โรงงานจริง หรือรับภาพ/วิดีโอสดขณะโหลดจนถึงปิดซีลตู้คอนเทนเนอร์' },
        { num: '06', title: 'พิธีการศุลกากรและเอกสาร', desc: 'ผ่านพิธีการส่งออกเกาหลี และจัดส่ง CI, Packing List, B/L และใบรับรองอย่างรวดเร็ว' },
      ],
      erpEyebrow: 'ระบบควบคุมคุณภาพดิจิทัลเฉพาะของบริษัท',
      erpTitle: 'ขับเคลื่อนด้วย BaleSync ERP — แม่นยำไร้ข้อผิดพลาด',
      erpDesc: 'เครื่องอัดทุกตัวบันทึกจำนวนกระสอบเข้าสู่ระบบแบบเรียลไทม์ ตรวจสอบยอดเครื่องอัดจริงเทียบสต็อกทุกวัน และออกเอกสาร Commercial Invoice · Packing List ภาษาอังกฤษจากยอดโหลดจริงโดยอัตโนมัติ',
      erpChecks: ['นับกระสอบเรียลไทม์', 'เทียบยอดเครื่องอัดทุกวัน', 'ออก CI / PL อัตโนมัติ', 'บันทึกประวัติทุกวินาที'],
    },
    containers: {
      eyebrow: 'ขนาดกระสอบและการโหลดตู้',
      title: 'น้ำหนักกระสอบยืดหยุ่น โหลดตู้แน่นเต็มพิกัด',
      desc: 'อัดแน่นด้วยเครื่องไฮดรอลิกแรงดันสูง ห่อหุ้มด้วยกระสอบทอ PP กันน้ำสองชั้นและสายรัดเหล็ก/PET ป้องกันความชื้นและเสียหายระหว่างเดินเรือ พร้อมรหัสชัดเจนและเครื่องหมายลูกค้า',
      footnote: '* กระสอบมาตรฐาน 45·50·70·80·90·100 กก. / รองเท้าและกระเป๋ามีแบบถุงเล็ก 25 กก.',
      imgAlt: 'การโหลดกระสอบเสื้อผ้าขึ้นตู้คอนเทนเนอร์ 40ft High Cube',
      imgBadge: 'น้ำหนักสูงสุด · 28,000 กก. / 40FT HQ',
      items: [
        {
          name: 'ตู้คอนเทนเนอร์ 20ft GP',
          tag: 'เหมาะสำหรับทดลองสั่งซื้อ',
          recommended: false,
          weight: '12 ~ 14 ตัน',
          bales100: '120~145',
          bales45: '265~310',
          dimensions: '5.90 × 2.35 × 2.39 m (33 CBM)',
          desc: 'เหมาะสำหรับลูกค้าใหม่ที่ต้องการทดลองตลาด หรือนำเข้าสินค้าเฉพาะฤดูกาลปริมาณปานกลาง',
        },
        {
          name: 'ตู้คอนเทนเนอร์ 40ft HQ',
          tag: 'ยอดนิยม · ค่าเรือคุ้มที่สุด',
          recommended: true,
          weight: '25 ~ 28 ตัน',
          bales100: '250~285',
          bales45: '550~620',
          dimensions: '12.03 × 2.35 × 2.69 m (76 CBM)',
          desc: 'ประหยัดค่าขนส่งทางเรือต่อกิโลกรัมมากที่สุด สามารถคละรหัสสินค้าได้ตามต้องการ',
        },
      ],
      maxWeightLabel: 'น้ำหนักบรรจุ',
      bales100Label: 'กระสอบ 100กก.',
      bales45Label: 'กระสอบ 45กก.',
    },
    markets: {
      eyebrow: 'เครือข่ายส่งออกทั่วโลก',
      title: 'จัดสัดส่วนตรงฤดูกาล ครอบคลุม 4 ภูมิภาคหลัก',
      desc: 'ส่งออก FOB อินชอน/ปูซาน และ CIF ไปยังท่าเรือหลักในเอเชียตะวันออกเฉียงใต้ (รวมไทย) แอฟริกา ตะวันออกกลาง เอเชียใต้ และอเมริกาใต้',
      regions: {
        sea: {
          title: 'เอเชียตะวันออกเฉียงใต้',
          ports: 'กรุงเทพฯ · จาการ์ตา · มะนิลา · พนมเปญ · โฮจิมินห์ · พอร์ตกลัง',
          season: 'ผ้าหน้าร้อนตลอดปี · คละผ้าบาง',
          shareTag: 'ตลาดหลัก',
          topItems: ['กางเกงขาสั้นฝ้าย (005-ASP)', 'เสื้อยืดแขนสั้น', 'เดรสและเบลาส์หญิง', 'เสื้อผ้าเด็กหน้าร้อน', 'ยีนส์ขาสั้น'],
        },
        africa: {
          title: 'แอฟริกา',
          ports: 'มอมบาซา · ลากอส · อักกรา · ดาร์เอสซาลาม · เทมา',
          season: 'เมืองร้อน · คละเกรด A และ B',
          shareTag: 'ปริมาณสูง',
          topItems: ['ยีนส์และกางเกงฝ้าย', 'กางเกงวอร์มไนลอน', 'รองเท้าผ้าใบจับคู่', 'กระเป๋าและเป้', 'เครื่องนอน·ผ้าม่าน'],
        },
        mesa: {
          title: 'ตะวันออกกลางและเอเชียใต้',
          ports: 'ดูไบ (เจเบลอาลี) · การาจี · ธากา · โคลัมโบ · อัลมาตี',
          season: 'เน้นหน้าหนาวและผ้าหนา',
          shareTag: 'ศูนย์ผ้าหนาว',
          topItems: ['เสื้อขนเป็ดกันหนาว', 'สเวตเตอร์ไหมพรม', 'ฟลีซและฮู้ด', 'เสื้อเชิ้ตแขนยาว', 'โค้ทผ้าวูล'],
        },
        latam: {
          title: 'อเมริกาใต้และอุตสาหกรรม',
          ports: 'บัลปาราอีโซ · อิกิเก · กัวเตมาลา · ปานามา · ท่าเรือทั่วโลก',
          season: 'วินเทจ 4 ฤดู · ผ้าวนอุตสาหกรรม',
          shareTag: 'เติบโตสูง',
          topItems: ['แจ็คเก็ตวินเทจ Cream', 'คาร์โก้และยีนส์', 'สแล็คชาย·หญิง', 'ผ้าวนขาว (HS 6310)', 'ผ้าวนคละสี'],
        },
      },
    },
    faq: {
      eyebrow: 'คำถามที่พบบ่อย (FAQ)',
      title: 'รวมคำตอบสำหรับผู้นำเข้าและคู่ค้า',
      desc: 'จำนวนสั่งซื้อขั้นต่ำ การคละสินค้าในตู้ เงื่อนไขชำระเงิน การเยี่ยมชมโรงงาน และการรับซื้อในเกาหลี',
      items: [
        {
          id: 'moq',
          question: 'จำนวนสั่งซื้อขั้นต่ำ (MOQ) คือเท่าไร?',
          answer: 'ขั้นต่ำมาตรฐานคือ 1 ตู้คอนเทนเนอร์ 20ft GP (ประมาณ 12–14 ตัน หรือ 120–145 กระสอบขนาด 100 กก.) ลูกค้าประจำส่วนใหญ่นิยมสั่งตู้ 40ft HQ (25–28 ตัน) เพราะได้ค่าเรือต่อกิโลกรัมคุ้มค่าที่สุด',
        },
        {
          id: 'mix',
          question: 'สามารถคละหลายรหัสสินค้าในตู้เดียวได้หรือไม่?',
          answer: 'ได้ครับ สามารถเลือกคละได้อย่างอิสระจาก 194 รหัสมาตรฐาน (กางเกง เสื้อ เด็ก สเวตเตอร์ แจ็คเก็ต กระเป๋า/รองเท้า และผ้าวน) ให้เหมาะกับฤดูกาลและตลาดในไทย กดปุ่ม [เพิ่มใบราคา] ในแคตตาล็อกด้านบนแล้วส่งรายการมาได้เลย',
        },
        {
          id: 'weight',
          question: 'มีน้ำหนักกระสอบขนาดใดบ้าง และพิมพ์มาร์กเฉพาะได้ไหม?',
          answer: 'กระสอบมาตรฐานมี 45 กก., 50 กก., 70 กก., 80 กก., 90 กก. และ 100 กก. ตามชนิดสินค้า รองเท้าและของใช้มีแบบถุง 20–25 กก. พร้อมบริการพิมพ์ Shipping Mark เฉพาะของลูกค้าบนกระสอบ PP',
        },
        {
          id: 'payment',
          question: 'เงื่อนไขการค้า การชำระเงิน และระยะเวลาเตรียมสินค้าเป็นอย่างไร?',
          answer: 'รองรับทั้ง FOB อินชอน/ปูซาน และ CIF ท่าเรือปลายทาง ชำระผ่านการโอนเงิน T/T (มัดจำเมื่อยืนยันออเดอร์ และส่วนที่เหลือก่อนโหลดหรือเทียบสำเนา B/L ตามสัญญา) ใช้เวลาเตรียมสินค้าประมาณ 7–14 วัน',
        },
        {
          id: 'inspect',
          question: 'สามารถเข้าชมโรงงานหรือตรวจสินค้าก่อนส่งได้หรือไม่?',
          answer: 'ยินดีมากครับ ผู้นำเข้าสามารถนัดหมายล่วงหน้าเพื่อเข้าชมไลน์คัดแยกและเปิดตรวจกระสอบตัวอย่างที่เกาหลีได้ สำหรับลูกค้าทางไกลเรามีภาพถ่าย วิดีโอสดตอนโหลดตู้ และเลขซีลส่งให้ครบถ้วน',
        },
        {
          id: 'supply',
          question: 'รับซื้อเสื้อผ้ามือสองล็อตใหญ่ในประเทศเกาหลีด้วยหรือไม่?',
          answer: 'ใช่ครับ เรารับซื้อเสื้อผ้ามือสองแห้งสะอาด สต็อกร้านค้า รองเท้า/กระเป๋า และวัตถุดิบผ้าวนทั่วประเทศเกาหลีเป็นประจำ สามารถเลือกแท็บ [ขายผ้าในเกาหลี] ในแบบฟอร์มด้านล่างได้เลย',
        },
      ],
    },
    contact: {
      eyebrow: 'ติดต่อและขอใบเสนอราคา',
      title: 'ขอใบเสนอราคาตู้คอนเทนเนอร์ของคุณ',
      desc: 'เลือกประเภทคำถามด้านล่าง ข้อความจะส่งตรงเข้ากล่องรับ ERP สำนักงานใหญ่เพื่อการตอบกลับที่รวดเร็ว',
      cardSub: 'ฝ่ายส่งออกต่างประเทศและจัดซื้อโดยตรง',
      labels: {
        phone: 'โทรศัพท์สำนักงาน',
        whatsapp: 'WhatsApp / มือถือ',
        email: 'อีเมลฝ่ายส่งออก',
        factory: 'ที่ตั้งโรงงานคัดแยก',
        ports: 'ท่าเรือส่งออกหลัก',
        hours: 'เวลาทำการ',
      },
      visitTitle: 'ยินดีต้อนรับการเข้าตรวจโรงงาน:',
      visitBody: 'ผู้นำเข้าจากต่างประเทศสามารถนัดหมายล่วงหน้าเพื่อเยี่ยมชมโรงงานคัดแยกและตรวจสอบคุณภาพกระสอบจริงในเกาหลีใต้ก่อนโหลดตู้ได้ตลอดเวลา',
    },
    inquiryForm: {
      title: 'ส่งข้อความสอบถาม',
      sub: 'ส่งตรงเข้าสู่ระบบ ERP ของบริษัท ตอบกลับภายใน 1 วันทำการ',
      typeAria: 'ประเภทคำถาม',
      tabs: ['ขอราคาส่งออก', 'ขายผ้าในเกาหลี', 'เยี่ยมชมโรงงาน'],
      exportCompanyLabel: 'ชื่อบริษัท / ผู้ซื้อ',
      exportCompanyPh: 'เช่น Siam Vintage Trading Co., Ltd.',
      exportRegionLabel: 'ประเทศ / ท่าเรือปลายทาง',
      exportRegionPh: 'เช่น กรุงเทพฯ / แหลมฉบัง ประเทศไทย',
      containerLabel: 'ขนาดตู้คอนเทนเนอร์ที่ต้องการ',
      containers: [
        { key: '20ft', label: '20ft GP', tag: '20ft GP' },
        { key: '40ft_hq', label: '40ft HQ', tag: '40ft HQ' },
        { key: 'multi', label: 'หลายตู้', tag: 'Multi-Container' },
        { key: 'tbd', label: 'ปรึกษาก่อน', tag: 'Sample / TBD' },
      ],
      supplyCompanyLabel: 'ชื่อผู้ขาย / ทีมงาน',
      supplyCompanyPh: 'เช่น บริษัท/ร้านค้า',
      supplyRegionLabel: 'พื้นที่ในเกาหลี',
      supplyRegionPh: 'เช่น คยองกี / โซล',
      supplyVolLabel: 'ปริมาณโดยประมาณ',
      supplyVols: [
        { key: 'lt1', label: 'ต่ำกว่า 1 ตัน', tag: '1톤 미만 (Under 1MT)' },
        { key: '1to5', label: '1–5 ตัน', tag: '1–5톤 (1–5MT)' },
        { key: 'gt5', label: '5 ตันขึ้นไป', tag: '5톤 이상 (5MT+)' },
        { key: 'regular', label: 'ส่งประจำ', tag: '정기 납품 (Regular)' },
      ],
      visitOrgLabel: 'ชื่อบริษัท / หน่วยงาน',
      visitOrgPh: 'ไม่บังคับ',
      visitDateLabel: 'วันที่ต้องการเข้าชม',
      visitFlexible: 'นัดหมายภายหลัง',
      nameLabel: 'ชื่อผู้ติดต่อ',
      namePh: 'ระบุชื่อของคุณ',
      contactLabel: 'อีเมล / โทรศัพท์ / WhatsApp *',
      contactPh: 'buyer@company.com หรือ +66...',
      selectedAria: 'รหัสสินค้าที่เลือก',
      selectedTitle: (n) => `รหัสสินค้าที่แนบ (${n} รายการ)`,
      clearAll: 'ล้างทั้งหมด',
      removeCodeAria: (code) => `ลบ ${code}`,
      msgLabel: 'รายละเอียด (สินค้าที่ต้องการ · น้ำหนักกระสอบ · ฤดูกาล) *',
      msgPhExport: 'เช่น ขอราคา FOB อินชอน ตู้ 40ft HQ ผ้าหน้าร้อนคละ (กระสอบ 100กก.) ส่งท่าเรือกรุงเทพฯ/แหลมฉบัง',
      msgPhSupply: 'กรุณาระบุประเภทผ้า สภาพสินค้า และวันที่สะดวกรับของ',
      msgPhVisit: 'กรุณาระบุวัตถุประสงค์และจำนวนผู้เข้าเยี่ยมชม',
      errGeneric: 'ส่งคำถามไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
      errNetwork: 'เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาตรวจสอบอินเทอร์เน็ต',
      submitting: 'กำลังส่ง...',
      submit: 'ส่งคำขอใบเสนอราคา',
      doneTitle: 'ได้รับคำถามเรียบร้อยแล้ว',
      doneBody: 'ขอบคุณที่ติดต่อ Onnuri LD Trading ทีมส่งออกจะตรวจสอบและติดต่อกลับทางช่องทางที่ท่านระบุโดยเร็วที่สุด',
      refLabel: 'หมายเลขอ้างอิง',
      resetBtn: 'ส่งคำถามเพิ่มเติม',
    },
    cta: {
      eyebrow: 'พร้อมส่งออกตรงจากเกาหลีใต้',
      headline: 'กำลังมองหาผู้ส่งออกผ้ากระสอบเกาหลีที่ไว้ใจได้ระยะยาว?',
      desc: 'เริ่มต้นด้วย Packing List ที่ปรับให้เหมาะกับตลาดไทยและฤดูกาลของคุณ พร้อมน้ำหนักแม่นยำและระบบ ERP ตรวจสอบได้จริง',
      primary: 'ขอใบเสนอราคา FOB / CIF',
      secondary: 'ระบบ ERP พนักงาน →',
    },
    footer: {
      tagline: 'ผู้เชี่ยวชาญส่งออกเสื้อผ้ามือสองและผ้าวนอุตสาหกรรมจากเกาหลีใต้',
      addrPrefix: 'ที่อยู่: ',
      telPrefix: 'โทร: ',
      bizPrefix: 'เลขทะเบียนนิติบุคคล: ',
      quickLinks: 'ลิงก์ด่วน',
      links: {
        about: 'เกี่ยวกับเราและเกรดสินค้า',
        products: 'แคตตาล็อก 194 รหัส',
        process: 'ขั้นตอนการส่งออก',
        containers: 'ขนาดตู้คอนเทนเนอร์',
        faq: 'คำถามที่พบบ่อย',
        contact: 'ขอใบเสนอราคา',
      },
      internalTitle: 'ระบบภายใน (เฉพาะพนักงาน)',
      internalDesc: 'พื้นที่ป้องกันด้วยรหัส PIN สำหรับพนักงานสำนักงานและโรงงาน Onnuri LD Trading',
      adminErp: 'Admin ERP',
      fieldApp: 'แอปโรงงาน',
      tabletApk: 'APK แท็บเล็ต',
    },
    dock: {
      aria: 'แถบรายการขอราคาที่เลือก',
      selected: 'เลือกแล้ว:',
      cta: 'แนบและขอราคา',
      clearAria: 'ล้างรายการที่เลือก',
    },
  },
};
