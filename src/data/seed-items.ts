import type { BaleItem, CategoryKo } from '@/types/balesync';

/**
 * 기본 시연 및 초기 테넌트용 업체 고정 UUID
 * - 로컬 모드와 Supabase 초기 시딩 간 참조 일관성을 유지하기 위해 결정론적 UUID를 사용합니다.
 */
export const DEFAULT_ORG_ID = '00000000-0000-4000-8000-000000000001';

/**
 * 원시 품목 시드 튜플 타입
 * [유성매직코드, 기준중량(kg), 한글품목명, 영문품목명, USD기준단가, 주요제품여부?, 비고?]
 */
type RawItemSeedTuple = readonly [
  code: string,
  weightKg: number,
  nameKo: string,
  nameEn: string,
  unitPriceUsd: number,
  isMajor?: boolean,
  note?: string,
];

interface CategorySeedGroup {
  categoryKo: CategoryKo;
  categoryEn: string;
  rows: readonly RawItemSeedTuple[];
}

/**
 * 현장 7대 표준 카테고리 총 194종 전수 품목 마스터 정의
 * - 바지 52종 + 아동 16종 + 상의 26종 + 스웨터 24종 + 자켓 36종 + 소품 37종 + 보루 3종 = 194종
 * - 단가(USD)는 실제 헌옷 베일 수출 시장의 품목군·등급(A급/정품/B급/보루)·중량(100/90/80/70/50/45kg)을 반영했습니다.
 */
const CATEGORY_SEED_GROUPS: readonly CategorySeedGroup[] = [
  // ==========================================================================
  // 1. 바지 (Pants & Skirts) — 52종
  // ==========================================================================
  {
    categoryKo: '바지',
    categoryEn: 'Pants & Skirts',
    rows: [
      ['005-ASP', 100, '면반바지', 'Cotton Shorts', 175, true, '동남아 연중 주력 (SEA Best Seller)'],
      ['005ASP-0', 90, '면반바지', 'Cotton Shorts (90kg)', 160],
      ['ASP-B0', 90, '면반바지 B급', 'Cotton Shorts B-Grade', 95],
      ['005-N', 100, '나일론운동복', 'Nylon Track Pants', 185, true],
      ['005N-B', 100, '나일론운동복 B급', 'Nylon Track Pants B', 105],
      ['005-CT', 80, '면추리닝', 'Cotton Sweatpants', 145],
      ['014-H', 80, '수면잠옷', 'Fleece Sleep Pants', 120],
      ['03L', 100, '여자면바지', 'Ladies Cotton Pants', 165, true],
      ['03L-0', 90, '여자면바지', 'Ladies Cotton Pants (90kg)', 150],
      ['03M', 100, '남자면바지', 'Men Cotton Pants', 175, true],
      ['03M-0', 90, '남자면바지', 'Men Cotton Pants (90kg)', 158],
      ['11', 100, '칠부바지', 'Capri Pants', 148],
      ['11-0', 90, '칠부바지', 'Capri Pants (90kg)', 135],
      ['13L', 80, '카고긴바지', 'Cargo Long Pants', 195, false, '카고 포켓 인기 품목 (High Demand)'],
      ['13S', 80, '카고반바지', 'Cargo Shorts', 185],
      ['14', 100, '골댄바지', 'Corduroy Pants', 155],
      ['15PL', 100, '땀복바지', 'Sauna Track Pants', 140],
      ['16J', 100, '청반바지', 'Denim Shorts', 190],
      ['51', 100, '여자여름정장바지', 'Ladies Summer Slacks', 152],
      ['51-0', 90, '여자여름정장바지', 'Ladies Summer Slacks (90kg)', 138],
      ['58-0', 100, 'B급청바지', 'Jeans B-Grade', 98],
      ['63', 80, '여자겨울스키니기모', 'Ladies Winter Fleece Skinny', 132],
      ['67', 80, '등산얇은바지', 'Light Trekking Pants', 192],
      ['67-B', 80, '등산얇은바지 B급', 'Light Trekking Pants B', 105],
      ['85', 80, '나일론파카바지', 'Nylon Padded Pants', 150],
      ['CP', 100, '어린이바지', 'Children Pants', 155],
      ['CP-0', 90, '어린이바지', 'Children Pants (90kg)', 140],
      ['CS', 100, '면치마', 'Cotton Skirts', 150],
      ['PS-L', 100, '폴리롱스커트', 'Poly Long Skirts', 162],
      ['JPS', 100, '여자오버롤', 'Ladies Overalls', 185],
      ['JPS-0', 90, '여자오버롤', 'Ladies Overalls (90kg)', 168],
      ['JS', 100, '청치마', 'Denim Skirts', 178],
      ['LBJ', 100, '여자청바지', 'Ladies Blue Jeans', 205, true, '수출 대표 청바지 (Core Export Item)'],
      ['LBJ-0', 90, '여자청바지', 'Ladies Blue Jeans (90kg)', 186],
      ['LJP', 100, '여자진바지', 'Ladies Jean Pants', 190],
      ['LCJ-0', 90, '여자컬러청바지', 'Ladies Color Jeans (90kg)', 155],
      ['LEG', 80, '레깅스', 'Leggings', 150, true],
      ['LTP-S', 100, '여자겨울바지', 'Ladies Winter Pants', 142],
      ['LWS', 100, '여자겨울치마', 'Ladies Winter Skirts', 138],
      ['MBJ', 100, '남자청바지', 'Men Blue Jeans', 225, true, '바이어 최우선 발주 (Top Priority)'],
      ['MBJ-0', 90, '남자청바지', 'Men Blue Jeans (90kg)', 204],
      ['MJP', 100, '남자진바지', 'Men Jean Pants', 210],
      ['MCJ', 100, '남자컬러청바지', 'Men Color Jeans', 175],
      ['MCJ-0', 90, '남자컬러청바지', 'Men Color Jeans (90kg)', 158],
      ['MTP', 100, '남자양복바지', 'Men Dress Trousers', 168],
      ['MTP-B', 100, '남자양복바지 B급', 'Men Trousers B-Grade', 92],
      ['MUP', 80, '남자겨울등산바지', 'Men Winter Trekking Pants', 188],
      ['LTPZ', 100, '여자바지 기타', 'Ladies Pants Misc', 125],
      ['PAP119', 80, '성인파카바지', 'Adult Padded Ski Pants', 165],
      ['CPT', 80, '여자골덴추리닝바지', 'Ladies Corduroy Joggers', 142],
      ['TPS', 100, '남자겨울바지', 'Men Winter Pants', 148],
      ['VR', 80, '벨벳바지', 'Velvet Pants', 135],
    ],
  },

  // ==========================================================================
  // 2. 아동 (Kids Wear) — 16종
  // ==========================================================================
  {
    categoryKo: '아동',
    categoryEn: 'Kids Wear',
    rows: [
      ['006B', 100, '어린이 여름옷 B급', 'Kids Summer Wear B', 105],
      ['006B-0', 90, '어린이 여름옷 B급', 'Kids Summer Wear B (90kg)', 95],
      ['006-S', 100, '어린이 봄가을옷', 'Kids Spring/Autumn Wear', 185, true],
      ['006-S-0', 90, '어린이 봄가을옷', 'Kids Spring/Autumn (90kg)', 168],
      ['006C', 90, '어린이 의류 C', 'Kids Wear C', 78],
      ['006J', 90, '어린이 점퍼류', 'Kids Jumpers', 155],
      ['41', 100, '어린이 남방', 'Kids Shirts', 162],
      ['CSW', 100, '어린이 여름옷', 'Kids Summer Wear', 215, true, '필리핀·캄보디아 주력 (High Demand)'],
      ['CSW-P', 90, '어린이 여름옷', 'Kids Summer Wear (90kg)', 195],
      ['CTW', 100, '어린이 운동복', 'Kids Tracksuits', 178, true],
      ['CTWN', 100, '어린이 나일론운동복', 'Kids Nylon Tracksuits', 182],
      ['CTW-0', 90, '어린이 운동복', 'Kids Tracksuits (90kg)', 162],
      ['CWW', 100, '어린이 겨울옷', 'Kids Winter Wear', 145],
      ['CD', 80, '어린이 원피스', 'Kids Dresses', 190],
      ['JUMPSUIT', 80, '점퍼슈트', 'Kids Jumpsuits', 172],
      ['TK', 100, '태권도복', 'Taekwondo Uniforms', 135, false, '특수 카테고리 (Specialty Uniforms)'],
    ],
  },

  // ==========================================================================
  // 3. 상의 (Tops & T-Shirts) — 26종
  // ==========================================================================
  {
    categoryKo: '상의',
    categoryEn: 'Tops & T-Shirts',
    rows: [
      ['032', 100, '축구유니폼', 'Soccer Jerseys', 245, false, '스포츠 유니폼 고단가 (Premium Sport)'],
      ['06MX', 100, '남자카라 라운드긴팔믹스', 'Men Polo & Crew Long Sleeve Mix', 155],
      ['06M-0', 90, '남자라운드긴팔티', 'Men Crew Neck L/S Tees', 148],
      ['07-L', 100, '여자카라반팔티', 'Ladies Polo S/S Shirts', 162],
      ['07M', 100, '남자반팔카라티', 'Men Polo S/S Shirts', 185],
      ['07M-B0', 90, '남자반팔카라티 B급', 'Men Polo S/S B-Grade', 96],
      ['08', 100, '여자긴팔티', 'Ladies Long Sleeve Tees', 150],
      ['08-0', 90, '여자긴팔티', 'Ladies L/S Tees (90kg)', 136],
      ['08M', 100, '남자긴팔카라티', 'Men Long Sleeve Polo', 165],
      ['09-0', 90, '여자여름티', 'Ladies Summer Tees (90kg)', 168],
      ['09-R', 100, '여자여름티', 'Ladies Summer Tees', 185, true],
      ['09-R-0', 90, '여자여름티', 'Ladies Summer Tees R (90kg)', 168],
      ['117', 80, '후드티', 'Hoodies', 198, true, '후드 A급 선별 (Selected A-Grade)'],
      ['117-B', 80, '후드티 B급', 'Hoodies B-Grade', 102],
      ['LCD', 100, '여자면원피스', 'Ladies Cotton Dresses', 192],
      ['LCD-0', 90, '여자면원피스', 'Ladies Cotton Dresses (90kg)', 174],
      ['LDS', 80, '여자겨울원피스', 'Ladies Winter Dresses', 148],
      ['MTM', 80, '맨투맨', 'Sweatshirts (Crewneck)', 182, true],
      ['MTM-B', 80, '맨투맨 B급', 'Sweatshirts B-Grade', 95],
      ['MUT', 100, '등산복상의', 'Outdoor Sport Tops', 195],
      ['MUTH', 80, '등산복상의 두꺼운', 'Heavy Outdoor Tops', 175],
      ['RTS', 100, '남자라운드반팔티', 'Men Round S/S T-Shirts', 210, true, '수출 최다 회전 품목 (Fastest Moving)'],
      ['RTS-0', 90, '남자라운드반팔티', 'Men Round S/S Tees (90kg)', 190],
      ['RTS-B0', 90, '남자라운드반팔티 B급', 'Men Round S/S Tees B', 104],
      ['CT', 80, '크롭탑티', 'Crop Tops', 176],
      ['NAMMI-ST', 100, '남미 스페셜티셔츠', 'South America Special Tees', 235, true, '남미 스페셜 (South America Spec)'],
    ],
  },

  // ==========================================================================
  // 4. 스웨터 (Sweaters & Shirts) — 24종
  // ==========================================================================
  {
    categoryKo: '스웨터',
    categoryEn: 'Sweaters & Shirts',
    rows: [
      ['CDN', 80, '가디건', 'Cardigans', 168, true],
      ['02', 100, '남자흰색와이셔츠', 'Men White Dress Shirts', 158],
      ['02B', 100, '남자흰색와이셔츠 B급', 'Men White Dress Shirts B', 88],
      ['08S', 80, '얇은니트', 'Light Knitwear', 152],
      ['10', 100, '여자실크블라우스', 'Ladies Silk Blouses', 185],
      ['31', 100, '남자반팔와이셔츠', 'Men S/S Dress Shirts', 172],
      ['31L', 100, '남자얇은와이셔츠긴팔', 'Men Light L/S Dress Shirts', 165],
      ['32', 100, '남자봄가을남방', 'Men Casual L/S Shirts', 180, true],
      ['43', 100, '여자면남방', 'Ladies Cotton Shirts', 162],
      ['44', 100, '성인겨울남방', 'Adult Winter Flannel Shirts', 168],
      ['56-S', 100, '까칠한니트', 'Coarse Wool Knits', 85],
      ['62', 100, 'B급남방', 'Casual Shirts B-Grade', 92],
      ['124F', 80, '패션스웨터', 'Fashion Sweaters', 160],
      ['124M', 80, '남자스웨터', 'Men Sweaters', 155],
      ['124', 100, '스웨터', 'Mixed Sweaters', 145],
      ['124CH', 80, '아동스웨터', 'Kids Sweaters', 138],
      ['AGS', 80, '앙고라스웨터', 'Angora Sweaters', 175],
      ['CDN-W', 80, '두꺼운가디건', 'Heavy Cardigans', 150],
      ['LFN-0', 100, '패션니트', 'Ladies Fashion Knits', 165],
      ['SD', 100, '실크원피스', 'Silk Dresses', 205],
      ['SD-0', 90, '실크원피스', 'Silk Dresses (90kg)', 186],
      ['124SM', 80, '스웨터(인도네시아)', 'Sweaters (Indonesia Spec)', 178, true, '인도네시아 전용 (Indonesia Spec)'],
      ['SS', 100, '실크치마', 'Silk Skirts', 170],
      ['VS', 80, '니트조끼', 'Knit Vests', 140],
    ],
  },

  // ==========================================================================
  // 5. 자켓 (Jackets & Coats) — 36종
  // ==========================================================================
  {
    categoryKo: '자켓',
    categoryEn: 'Jackets & Coats',
    rows: [
      ['025', 80, '낚시조끼', 'Utility/Fishing Vests', 175],
      ['12', 100, '얇은지퍼자켓', 'Light Zip-Up Jackets', 192],
      ['17', 100, '청자켓', 'Denim Jackets', 230, true, '빈티지 청자켓 인기 (Vintage Denim)'],
      ['17-0', 100, '청자켓(서브)', 'Denim Jackets Sub', 195],
      ['17-C', 90, '어린이진자켓', 'Kids Denim Jackets (90kg)', 168],
      ['17C-0', 100, '어린이진자켓', 'Kids Denim Jackets', 182],
      ['23', 90, '군복', 'Military Uniforms', 160],
      ['26', 100, '남여가죽자켓', 'Leather Jackets', 310, false, '고가 특수 선별 (Premium Leather)'],
      ['64', 100, '무스탕', 'Shearling/Mustang Coats', 295],
      ['65', 80, '여자겨울잠바', 'Ladies Winter Jumpers', 158],
      ['69', 80, '남자여자야상', 'Field Parkas', 172],
      ['104B', 80, '오리털패딩', 'Down Puffer Jackets', 265, true, '동절기 고단가 주력 (Winter Prime)'],
      ['104L', 80, '여자롱파카', 'Ladies Long Parkas', 195],
      ['106', 80, '파카조끼', 'Padded Vests', 168],
      ['APK104', 80, '성인파카', 'Adult Parkas', 185],
      ['APK104-A', 80, '성인파카 A급', 'Adult Parkas A-Grade', 235, true],
      ['AWJ-A', 80, '겨울잠바 A급', 'Winter Jumpers A-Grade', 215],
      ['AWJ', 80, '남자겨울잠바 B급', 'Men Winter Jumpers B', 110],
      ['AWJ-M', 80, '남자겨울잠바 B급(M)', 'Men Winter Jumpers B-Mix', 102],
      ['COC', 80, '어린이코트', 'Kids Coats', 138],
      ['CPA112', 80, '어린이파카', 'Kids Parkas', 155],
      ['CPA112V', 80, '어린이파카조끼', 'Kids Padded Vests', 142],
      ['CWZ', 80, '어린이겨울잠바', 'Kids Winter Jumpers', 148],
      ['FUR', 80, '퍼 자켓', 'Fur Coats', 220],
      ['FUR-B', 80, '퍼 B급', 'Fur Coats B-Grade', 108],
      ['FU', 100, '작업복', 'Workwear Uniforms', 145],
      ['LOC', 80, '여자겨울코트', 'Ladies Winter Wool Coats', 152],
      ['MOC', 80, '남자겨울코트', 'Men Winter Wool Coats', 160],
      ['LSJ', 80, '여자얇은자켓', 'Ladies Light Blazers', 150],
      ['MSJ', 100, '남자양복자켓', 'Men Suit Jackets', 165],
      ['LSOW', 80, '여자겨울자켓', 'Ladies Winter Jackets', 154],
      ['MSOW', 80, '남자겨울자켓', 'Men Winter Jackets', 162],
      ['PZJ', 80, '폴라폴리스지퍼자켓', 'Polar Fleece Zip Jackets', 178, true],
      ['PP', 80, '어린이폴라폴리스', 'Kids Polar Fleece', 146],
      ['TRC', 80, '트렌치코트', 'Trench Coats', 185],
      ['73', 80, '교복', 'School Uniforms', 115],
    ],
  },

  // ==========================================================================
  // 6. 소품 (Accessories & Bedding) — 37종
  // ==========================================================================
  {
    categoryKo: '소품',
    categoryEn: 'Accessories & Bedding',
    rows: [
      ['014-L-0', 90, '면잠옷', 'Cotton Pajamas', 148],
      ['18', 100, '수영복', 'Swimwear', 220, true],
      ['18-0', 90, '수영복', 'Swimwear (90kg)', 198],
      ['19', 50, '브래지어', 'Brassieres', 195, false, '50kg 소포장 규격 (50kg Small Bale)'],
      ['42', 100, '거들', 'Girdles & Shapewear', 160],
      ['20', 80, '수건', 'Towels', 155],
      ['21', 80, '벨트', 'Belts', 165],
      ['22', 100, '실크잠옷', 'Silk Sleepwear', 178],
      ['27', 50, '인형', 'Stuffed Toys', 145, false, '50kg 부피형 마대 (50kg Soft Bale)'],
      ['29', 80, '스카프', 'Scarves', 142],
      ['35', 80, '도어매트', 'Door Mats', 118],
      ['BAG', 70, '가방', 'Mixed Bags', 185],
      ['BAG-A', 100, '가방 A급', 'Bags A-Grade', 320, true, '수출 최고단가 A급 (Top Grade Bags)'],
      ['BAG-B', 80, '가방 B급', 'Bags B-Grade', 115],
      ['BAG-S', 80, '스쿨가방', 'School Backpacks', 195],
      ['BBC', 80, '아기띠', 'Baby Carriers', 168],
      ['BOXERS', 80, '남자사각팬티', 'Men Boxers', 152],
      ['BRF', 80, '남자삼각팬티', 'Men Briefs', 138],
      ['CA', 80, '카페트', 'Carpets', 128],
      ['CAP-L', 45, '여름모자', 'Summer Caps', 175, false, '45kg 모자 전용 규격 (45kg Cap Bale)'],
      ['CAR', 80, '두꺼운카페트', 'Heavy Carpets', 132],
      ['CUH', 80, '두꺼운커튼', 'Heavy Curtains', 140],
      ['DOG', 80, '애견의류', 'Pet Clothing', 145],
      ['HAT', 80, '겨울모자', 'Winter Hats & Beanies', 135],
      ['HK', 80, '손수건', 'Handkerchiefs', 125],
      ['LUW', 80, '여자팬티', 'Ladies Underwear', 158],
      ['MB', 80, '밍크이불', 'Mink Blankets', 172],
      ['MBS', 80, '밍크이불(소)', 'Small Mink Blankets', 158],
      ['MUF', 80, '머플러', 'Mufflers', 130],
      ['PC', 80, '베개커버', 'Pillow Covers', 136],
      ['QBLK', 80, '이불', 'Quilts & Comforters', 164],
      ['QBLK-C', 80, '유아이불', 'Baby Quilts', 156],
      ['QMB', 80, '극세사이불', 'Microfiber Blankets', 162],
      ['SHW', 80, '숄', 'Shawls', 134],
      ['SINGLET', 80, '런닝구', 'Singlets & Tank Tops', 150],
      ['STK', 80, '스타킹', 'Stockings & Tights', 118],
      ['#180', 80, '양말', 'Socks', 165, true],
    ],
  },

  // ==========================================================================
  // 7. 보루 (Wiping Rags) — 3종
  // ==========================================================================
  {
    categoryKo: '보루',
    categoryEn: 'Wiping Rags',
    rows: [
      ['WIP-A', 100, 'A보루', 'Industrial Wipers A', 85, true, '백색면 산업용 보루 (White Cotton Wiper)'],
      ['WIP-C', 100, 'C보루', 'Color Cotton Wipers C', 65, false, '유색면 산업용 보루 (Color Cotton Wiper)'],
      ['WIP-TW', 100, '수건보루', 'Towel Wiping Rags', 92, false, '고흡수 타월 보루 (High Absorbency)'],
    ],
  },
];

/**
 * 순번(1~194)을 PostgreSQL UUID 규격과 100% 호환되는 결정론적 UUID로 변환합니다.
 * 예: 1 -> '10000000-0000-4000-8000-000000000001'
 */
function buildDeterministicItemId(seq: number): string {
  return `10000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
}

/**
 * 7대 카테고리 총 194개 현장 품목 시드 배열
 */
export const SEED_ITEMS: BaleItem[] = (() => {
  const result: BaleItem[] = [];
  let globalSeq = 0;

  for (const group of CATEGORY_SEED_GROUPS) {
    group.rows.forEach((row, indexInCategory) => {
      globalSeq += 1;
      const [code, weightKg, nameKo, nameEn, unitPrice, isMajor = false, note = ''] = row;

      result.push({
        id: buildDeterministicItemId(globalSeq),
        org_id: DEFAULT_ORG_ID,
        category_ko: group.categoryKo,
        category_en: group.categoryEn,
        code,
        name_ko: nameKo,
        name_en: nameEn,
        weight_kg: weightKg,
        unit_price: unitPrice,
        is_major: isMajor,
        note,
        sort_order: (indexInCategory + 1) * 10,
        is_active: true,
      });
    });
  }

  return result;
})();

/**
 * 유성매직 코드(code)로 품목 마스터를 O(1) 조회하기 위한 인덱스 맵
 */
export const SEED_ITEM_BY_CODE: Record<string, BaleItem> = SEED_ITEMS.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<string, BaleItem>
);
