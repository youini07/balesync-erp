/**
 * 온누리LD무역 (Onnuri LD Trading Co., Ltd.) — 공식 회사소개 홈페이지 중앙 프로필 설정
 *
 * [왜 별도 파일로 분리했는가?]
 * 실제 공장 주소·대표번호·이메일·WhatsApp·사업자번호가 확정되거나 변경될 때
 * 여러 화면을 찾아 헤매지 않고 이 파일 한 곳만 수정하면 헤더·회사소개·문의·푸터에 동시 반영됩니다.
 */
export interface CompanyProfile {
  nameKo: string;
  nameEn: string;
  shortKo: string;
  shortEn: string;
  businessTypeKo: string;
  businessTypeEn: string;
  hsCodes: string;
  portsKo: string;
  portsEn: string;
  /** 실제 대표 전화번호 확정 시 수정하세요 */
  phone: string;
  phoneEn: string;
  phonePlaceholder: boolean;
  /** 해외 바이어 WhatsApp / WeChat 번호 */
  whatsapp: string;
  whatsappPlaceholder: boolean;
  email: string;
  emailPlaceholder: boolean;
  addressKo: string;
  addressEn: string;
  addressPlaceholder: boolean;
  businessRegNo: string;
  businessRegNoEn: string;
  ceoNameKo: string;
  ceoNameEn: string;
  hoursKo: string;
  hoursEn: string;
  packingWeightsKg: number[];
}

export const COMPANY_PROFILE: CompanyProfile = {
  nameKo: '온누리엘디 무역',
  nameEn: 'Onnuri LD Trading Co., Ltd.',
  shortKo: '온누리LD무역',
  shortEn: 'ONNURI LD',
  businessTypeKo: '헌옷 · 구제의류 · 신발/가방 · 산업용 보루 선별 및 해외 수출',
  businessTypeEn: 'Used Clothing, Vintage Apparel, Shoes/Bags & Industrial Wiping Rags Export',
  hsCodes: 'HS 6309.00 (Used Clothing) · HS 6310.10 / 6310.90 (Wiping Rags)',
  portsKo: '인천항 · 부산항 (Incheon / Busan Port, Korea)',
  portsEn: 'Incheon Port · Busan Port, Republic of Korea',
  phone: '031-000-0000 (번호 입력 예정)',
  phoneEn: '+82-31-000-0000 (TBD)',
  phonePlaceholder: true,
  whatsapp: '+82-10-0000-0000 (TBD)',
  whatsappPlaceholder: true,
  email: 'export@onnurild.co.kr',
  emailPlaceholder: true,
  addressKo: '대한민국 경기도 (상세 공장 주소 입력 예정)',
  addressEn: 'Gyeonggi-do, Republic of Korea (Factory address to be updated)',
  addressPlaceholder: true,
  businessRegNo: '000-00-00000 (입력 예정)',
  businessRegNoEn: '000-00-00000 (TBD)',
  ceoNameKo: '대표이사 (입력 예정)',
  ceoNameEn: 'CEO (TBD)',
  hoursKo: '월–토 08:30 – 18:00 (KST · 일요일/공휴일 휴무)',
  hoursEn: 'Mon–Sat 08:30 – 18:00 KST (GMT+9)',
  packingWeightsKg: [45, 50, 70, 80, 90, 100],
};

/** 주요 수출 권역별 대표 인기 품목 정보 */
export interface ExportMarketRegion {
  id: string;
  regionKo: string;
  regionEn: string;
  portsKo: string;
  portsEn: string;
  seasonKo: string;
  seasonEn: string;
  topItemsKo: string[];
  topItemsEn: string[];
  shareTag: string;
}

export const EXPORT_MARKETS: ExportMarketRegion[] = [
  {
    id: 'sea',
    regionKo: '동남아시아',
    regionEn: 'Southeast Asia',
    portsKo: '자카르타 · 마닐라 · 프놈펜 · 방콕 · 호치민 · 포트클랑',
    portsEn: 'Jakarta · Manila · Phnom Penh · Bangkok · Ho Chi Minh · Port Klang',
    seasonKo: '연중 하절기 · 사계절 믹스',
    seasonEn: 'Year-Round Summer & Light Mix',
    topItemsKo: ['면반바지 (005-ASP)', '반팔 라운드티', '여성 원피스·블라우스', '아동 여름복', '청반바지'],
    topItemsEn: ['Cotton Shorts', 'Summer T-Shirts', 'Ladies Dress & Blouse', 'Kids Summer Mix', 'Denim Shorts'],
    shareTag: 'Core Market',
  },
  {
    id: 'africa',
    regionKo: '아프리카',
    regionEn: 'Africa',
    portsKo: '몸바사 · 라고스 · 아크라 · 다르에스살람 · 테마',
    portsEn: 'Mombasa · Lagos · Accra · Dar es Salaam · Tema',
    seasonKo: '하절기 주력 · 실속형 A/B급',
    seasonEn: 'Tropical Wear · Grade A & B Mix',
    topItemsKo: ['남녀 면바지·데님', '나일론 운동복', '신발·운동화 짝맞춤', '가방·백팩', '침구·커튼'],
    topItemsEn: ['Men/Ladies Denim & Chino', 'Nylon Track Pants', 'Paired Sneakers & Shoes', 'Bags & Backpacks', 'Household Bedding'],
    shareTag: 'High Volume',
  },
  {
    id: 'mesa',
    regionKo: '중동 · 서남아 · 중앙아',
    regionEn: 'Middle East & South Asia',
    portsKo: '두바이(제벨알리) · 카라치 · 다카 · 콜롬보 · 알마티',
    portsEn: 'Dubai (Jebel Ali) · Karachi · Dhaka · Colombo · Almaty',
    seasonKo: '동절기 · 간절기 수요 높음',
    seasonEn: 'Winter & Transitional Focus',
    topItemsKo: ['겨울 패딩·다운점퍼', '니트·스웨터', '플리스·후드티', '긴팔 셔츠', '모직 코트'],
    topItemsEn: ['Winter Down Parkas', 'Knit Sweaters', 'Fleece & Hoodies', 'Long-Sleeve Shirts', 'Wool Coats'],
    shareTag: 'Winter Hub',
  },
  {
    id: 'latam',
    regionKo: '중남미 · 기타 산업용',
    regionEn: 'Latin America & Industrial',
    portsKo: '발파라이소 · 이키케 · 과테말라 · 파나마 · 글로벌 항구',
    portsEn: 'Valparaiso · Iquique · Guatemala · Panama · Global Ports',
    seasonKo: '사계절 빈티지 · 산업용 보루',
    seasonEn: 'All-Season Vintage & Wiping Rags',
    topItemsKo: ['Cream 빈티지 자켓', '카고바지·데님', '남녀 정장바지', '백색 면보루 (HS 6310)', '칼라 면보루'],
    topItemsEn: ['Cream Vintage Jackets', 'Cargo & Denim Pants', 'Formal Slacks', 'White Cotton Rags', 'Color Cotton Rags'],
    shareTag: 'Growing',
  },
];

/** 티커(Lucian #421)에 표시할 글로벌 수출 거점 목록 */
export const EXPORT_PORT_TICKER = [
  { name: 'JAKARTA', sub: 'Indonesia', styleIdx: 1 },
  { name: 'MANILA', sub: 'Philippines', styleIdx: 2 },
  { name: 'Phnom Penh', sub: 'Cambodia', styleIdx: 3 },
  { name: 'BANGKOK', sub: 'Thailand', styleIdx: 6 },
  { name: 'Ho Chi Minh', sub: 'Vietnam', styleIdx: 5 },
  { name: 'MOMBASA', sub: 'Kenya', styleIdx: 2 },
  { name: 'LAGOS', sub: 'Nigeria', styleIdx: 7 },
  { name: 'Dubai · Jebel Ali', sub: 'UAE', styleIdx: 8 },
  { name: 'KARACHI', sub: 'Pakistan', styleIdx: 6 },
  { name: 'Valparaiso', sub: 'Chile', styleIdx: 4 },
  { name: 'PORT KLANG', sub: 'Malaysia', styleIdx: 2 },
  { name: 'ACCRA', sub: 'Ghana', styleIdx: 1 },
] as const;
