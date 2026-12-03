-- ============================================================================
-- BaleSync ERP — PostgreSQL / Supabase 통합 데이터베이스 스키마 (schema.sql)
-- ----------------------------------------------------------------------------
-- 설계 의도 및 핵심 무결성 원칙 (orchestration.md 준수):
-- 1. 단일 진실 공급원(Single Source of Truth):
--    품목별 현재고(Current Stock)를 items 테이블의 정적 숫자 컬럼으로 관리하면
--    다중 현장 기기 동시 타건 및 선적 취소 시 경쟁 상태(Race Condition)와 수량 불일치가
--    발생하므로, 모든 재고 증감은 오직 stock_ledger 원장 합산으로만 도출합니다.
-- 2. 단가 스냅샷 보존(applied_unit_price):
--    추후 품목 기본 단가(items.unit_price)가 인상/인하되더라도 과거 생산·선적 시점의
--    재무 자산 평가액이 왜곡되지 않도록 원장과 상차 명세에 거래 시점 단가를 박제합니다.
-- 3. 선적 단계별 차감 멱등성(PREPARING -> OUTBOUND -> SHIPPED):
--    PREPARING(상차대기) 단계의 예정 수량은 shipment_items에만 보존하여 현재고를 유지하고,
--    OUTBOUND/SHIPPED 전환 시에만 stock_ledger에 SHIPMENT 음수 원장을 생성하되
--    부분 유니크 인덱스로 동일 컨테이너·품목의 중복 차감을 DB 엔진 레벨에서 원천 차단합니다.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. organizations (수출 업체 마스터 및 기준 통화·환율 설정)
-- ----------------------------------------------------------------------------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  default_currency text not null default 'USD' check (default_currency in ('USD', 'KRW')),
  exchange_rate_krw numeric(12, 2) not null default 1400 check (exchange_rate_krw > 0),
  created_at timestamptz not null default now()
);

comment on table public.organizations is '헌옷 베일 수출 업체 마스터 및 USD/KRW 환산 기준 설정';

-- ----------------------------------------------------------------------------
-- 2. paired_devices (사무실 PC ↔ 현장 태블릿/스마트폰 PIN·QR 페어링 관리)
--    현장 작업자 기기에 복잡한 이메일 로그인 대신 6자리 PIN/토큰을 부여하고,
--    분실·퇴사 시 관리자가 즉시 원격 차단(is_active = false)할 수 있도록 분리합니다.
-- ----------------------------------------------------------------------------
create table if not exists public.paired_devices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  device_name text not null default '',
  assigned_category text not null default 'ALL' check (
    assigned_category in ('ALL', '바지', '아동', '상의', '스웨터', '자켓', '소품', '보루')
  ),
  pairing_pin varchar(6),
  pin_expires_at timestamptz,
  device_token text unique,
  is_active boolean not null default true,
  is_paired boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.paired_devices is '현장 키오스크 태블릿/스마트폰 페어링 상태 및 파트 권한 관리';

-- ----------------------------------------------------------------------------
-- 3. items (7대 카테고리 수출 베일 품목 및 단가 마스터)
--    유성매직 마대 표기 약자(code)를 업체 내 고유키로 강제하여 현장 오타건과 중복 등록을 방지합니다.
-- ----------------------------------------------------------------------------
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  category_ko text not null check (
    category_ko in ('바지', '아동', '상의', '스웨터', '자켓', '소품', '보루')
  ),
  category_en text not null,
  code text not null,
  name_ko text not null,
  name_en text not null,
  weight_kg integer not null check (weight_kg > 0),
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  is_major boolean not null default false,
  note text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  unique (org_id, code)
);

comment on table public.items is '7대 표준 카테고리(한글/영문 병기) 베일 품목·기준중량·기준단가 마스터';

-- ----------------------------------------------------------------------------
-- 4. daily_closings (일일 생산 마감 및 압축기 실제 카운트 대조)
--    압축기 물리 계수기 수량(press_total_bales)과 전산 타건 합계를 대조해
--    누락·중복 마대를 당일 퇴근 전에 잡아내기 위해 일자별 헤더 테이블을 둡니다.
-- ----------------------------------------------------------------------------
create table if not exists public.daily_closings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  work_date date not null,
  press_total_bales integer not null default 0 check (press_total_bales >= 0),
  status text not null default 'OPEN' check (status in ('OPEN', 'CONFIRMED')),
  memo text not null default '',
  unique (org_id, work_date)
);

comment on table public.daily_closings is '일자별 압축기 실제 생산 총수량 및 일일 마감 확정 상태';

-- ----------------------------------------------------------------------------
-- 5. daily_category_metrics (일일 파트별 다회차 쓰레기 kg 계근 및 매장 반출)
--    현장에서 하루에 여러 번 계근하는 쓰레기(Trash) 무게 이력을 배열(jsonb)로 보존하여
--    어느 회차에 얼마가 기록되었는지 역추적할 수 있도록 설계했습니다.
-- ----------------------------------------------------------------------------
create table if not exists public.daily_category_metrics (
  id uuid primary key default gen_random_uuid(),
  closing_id uuid not null references public.daily_closings(id) on delete cascade,
  work_date date not null,
  category_ko text not null check (
    category_ko in ('바지', '아동', '상의', '스웨터', '자켓', '소품', '보루')
  ),
  trash_weights_json jsonb not null default '[]'::jsonb,
  trash_total_kg numeric(12, 2) not null default 0 check (trash_total_kg >= 0),
  shop_out_qty integer not null default 0 check (shop_out_qty >= 0),
  unique (closing_id, category_ko)
);

comment on table public.daily_category_metrics is '파트별 다회차 쓰레기 계근 배열(kg) 및 내수/매장 반출 집계';

-- ----------------------------------------------------------------------------
-- 6. shipments (컨테이너 출고 및 선적 단계 관리)
--    PREPARING(상차대기·재고유지) -> OUTBOUND(출고완료·재고차감) -> SHIPPED(선적완료)
--    3단계 상태 전이를 명확히 추적합니다.
-- ----------------------------------------------------------------------------
create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  ship_date date not null,
  title text not null,
  container_no text not null default '',
  buyer_name text not null default '',
  status text not null default 'PREPARING' check (status in ('PREPARING', 'OUTBOUND', 'SHIPPED')),
  shipped_at date,
  memo text not null default '',
  created_at timestamptz not null default now()
);

comment on table public.shipments is '수출 컨테이너 상차·반출·선적 상태 헤더';

-- ----------------------------------------------------------------------------
-- 7. shipment_items (컨테이너 상차 예정 및 확정 품목 명세 보조 테이블)
--    PREPARING 상태에서는 stock_ledger를 건드리지 않아야 하므로, 패킹리스트 예정 수량과
--    적용 단가를 별도 보조 테이블에 안전하게 보관합니다.
-- ----------------------------------------------------------------------------
create table if not exists public.shipment_items (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  qty integer not null check (qty > 0),
  applied_unit_price numeric(12, 2) not null default 0 check (applied_unit_price >= 0),
  unique (shipment_id, item_id)
);

comment on table public.shipment_items is '컨테이너별 상차 품목 수량 및 계약 단가 명세 (PREPARING 상태 보존용)';

-- ----------------------------------------------------------------------------
-- 8. stock_ledger (통합 재고 수불 원장 — 단일 진실 공급원 / Single Source of Truth)
--    창고의 모든 재고 변동은 반드시 이 테이블의 트랜잭션 행(PRODUCTION +, SHIPMENT -, ADJUSTMENT ±)
--    추가로만 기록되며, 현재고는 SUM(qty_change)로 계산됩니다.
-- ----------------------------------------------------------------------------
create table if not exists public.stock_ledger (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  tx_date date not null,
  tx_type text not null check (tx_type in ('PRODUCTION', 'SHIPMENT', 'ADJUSTMENT')),
  item_id uuid not null references public.items(id) on delete restrict,
  qty_change integer not null check (qty_change <> 0),
  applied_unit_price numeric(12, 2) not null default 0 check (applied_unit_price >= 0),
  closing_id uuid references public.daily_closings(id) on delete set null,
  shipment_id uuid references public.shipments(id) on delete set null,
  device_id uuid references public.paired_devices(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

comment on table public.stock_ledger is '재고 수불 원장 (단일 진실 공급원: 생산입고 +, 컨테이너출고 -, 실사보정 ±)';

-- ============================================================================
-- 조회 성능 최적화 및 무결성 방어용 인덱스
-- ============================================================================

-- 카테고리별·노출순서별 품목 그리드 고속 로딩용 인덱스
create index if not exists idx_items_org_category_sort
  on public.items (org_id, category_ko, sort_order);

-- 현장 기기 6자리 PIN 페어링 검증 및 토큰 인증 고속 조회용 인덱스
create index if not exists idx_paired_devices_org_pin
  on public.paired_devices (org_id, pairing_pin)
  where is_active = true;

-- 일자별 마감 시트 빠른 탐색용 인덱스
create index if not exists idx_daily_closings_org_work_date
  on public.daily_closings (org_id, work_date desc);

-- 선적 상태별 컨테이너 목록 조회용 인덱스
create index if not exists idx_shipments_org_status_date
  on public.shipments (org_id, status, ship_date desc);

-- 품목별 현재고 합산(SUM) 및 일자별 생산 수량 집계 최적화 인덱스
create index if not exists idx_stock_ledger_org_item
  on public.stock_ledger (org_id, item_id);

create index if not exists idx_stock_ledger_org_tx_date_type
  on public.stock_ledger (org_id, tx_date desc, tx_type);

-- [핵심 재무/재고 무결성 방어벽]
-- OUTBOUND에서 SHIPPED로 넘어갈 때 동일 컨테이너·동일 품목에 대해 SHIPMENT 차감 원장이
-- 중복 생성되는 사고를 데이터베이스 엔진 차원에서 원천 봉쇄합니다.
create unique index if not exists idx_stock_ledger_unique_shipment_deduction
  on public.stock_ledger (shipment_id, item_id)
  where tx_type = 'SHIPMENT' and shipment_id is not null;

-- ============================================================================
-- 실시간 현재고 및 자산 가치 집계 뷰 (리포팅·검증 보조용)
-- ============================================================================
create or replace view public.v_item_current_stock as
select
  i.id as item_id,
  i.org_id,
  i.category_ko,
  i.category_en,
  i.code,
  i.name_ko,
  i.name_en,
  i.weight_kg,
  i.unit_price,
  i.is_major,
  coalesce(sum(l.qty_change), 0)::integer as current_stock_qty,
  (coalesce(sum(l.qty_change), 0) * i.weight_kg)::bigint as total_weight_kg,
  round(coalesce(sum(l.qty_change), 0) * i.unit_price, 2) as est_value_usd
from public.items i
left join public.stock_ledger l
  on l.item_id = i.id
  and l.org_id = i.org_id
group by
  i.id,
  i.org_id,
  i.category_ko,
  i.category_en,
  i.code,
  i.name_ko,
  i.name_en,
  i.weight_kg,
  i.unit_price,
  i.is_major;

-- ============================================================================
-- Supabase Realtime Publication 등록
-- (현장 태블릿 타건 즉시 사무실 PC 관제 화면에 0.5초 내 하이라이트 전파)
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'organizations',
    'paired_devices',
    'items',
    'daily_closings',
    'daily_category_metrics',
    'shipments',
    'shipment_items',
    'stock_ledger'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
