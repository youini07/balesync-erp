# BaleSync ERP — Supreme Orchestration & Integrity Authority (`orchestration.md`)

본 문서는 **헌옷 베일 수출업체 전용 실시간 재고·생산·선적 관리 SaaS (BaleSync ERP)** 프로젝트의 최상위 실행 규칙 및 아키텍처 헌법입니다. 메인 코디네이터 및 모든 하네스 서브에이전트는 작업 수행 시 본 문서를 최우선 기준으로 준수합니다.

---

## 1. 언어 및 도메인 표기 헌법 (Bilingual `한글 (English)` Rule)
1. **현장·수출 실무 이중언어 표기 필수:** 모든 사이드바 네비게이션, 카테고리 헤더, 테이블 컬럼 헤더, 주요 상태 배지, 품목 표시는 외국인 현장 작업자 및 해외 바이어 수출 서류 호환을 위해 반드시 **`한글 (English)`** 병기 형태로 렌더링한다.
   - 7대 표준 카테고리:
     1. `바지 (Pants & Skirts)`
     2. `아동 (Kids Wear)`
     3. `상의 (Tops & T-Shirts)`
     4. `스웨터 (Sweaters & Shirts)`
     5. `자켓 (Jackets & Coats)`
     6. `소품 (Accessories & Bedding)`
     7. `보루 (Wiping Rags)`
2. **코드 및 주석 언어:** 모든 코드 주석(‘무엇’보다 ‘왜’ 이렇게 설계했는지 설명)과 사용자 보고는 **한국어**로 작성한다.

---

## 2. 재고 및 재무 무결성 헌법 (Financial & Inventory Ledger Integrity)
1. **단일 진실 공급원 (`stock_ledger`):**
   - 품목별 현재고(`Current Stock`)는 임의의 숫자 필드를 직접 덮어쓰지 않고 반드시 `stock_ledger` 원장(`PRODUCTION` 입고 `+`, `SHIPMENT` 출고 `-`, `ADJUSTMENT` 실사보정 `±`)의 합산으로 계산한다.
2. **단가 스냅샷 보존 (`applied_unit_price`):**
   - 품목 마스터(`items.unit_price`) 단가가 추후 변경되더라도 과거 입고·출고 시점의 자산 가치가 왜곡되지 않도록 `stock_ledger.applied_unit_price`에 거래 시점 단가 스냅샷을 기록한다.
3. **선적 단계별 재고 차감 멱등성 (`PREPARING` → `OUTBOUND` → `SHIPPED`):**
   - `PREPARING (출고준비 / 상차대기)`: 상차 예정 명세(`shipment_items`)만 보존하며 **창고 현재고는 차감하지 않는다.**
   - `OUTBOUND (당일 출고완료)`: 해당 `shipment_id`에 대응하는 `SHIPMENT` 음수(`-qty`) 원장을 **정확히 1회** 생성하여 창고 재고를 차감한다.
   - `SHIPPED (선적완료)`: 이미 `OUTBOUND`에서 차감된 원장을 그대로 유지하며 **절대 중복 차감하지 않는다** (`PREPARING`에서 곧바로 `SHIPPED`로 변경 시에는 1회 차감 생성).
   - 만약 관리자가 `OUTBOUND`/`SHIPPED` 건을 다시 `PREPARING`으로 되돌리면 해당 `shipment_id`의 `SHIPMENT` 원장을 즉시 제거하여 재고를 오차 없이 복원한다.
4. **일일 생산 오차 검증:**
   - 압축기 실제 카운트(`press_total_bales`)와 전산 체크 합계(`정품 + 보루 금일 생산 합계`)를 실시간 대조하여 불일치 시 즉시 시각적 경고 배지(`오차 N Bales (Mismatch)`)를 노출한다.

---

## 3. 멀티 에이전트 하네스 파이프라인 (Harness Agent Roles)
프로젝트의 설계·구현·디자인 최적화·검증은 `.agents/plugins/balesync-harness/agents/`에 정의된 6종의 전문 에이전트 역할 분담을 따른다.

1. **`schema-seed-architect`**: Supabase PostgreSQL 스키마(`supabase/schema.sql`), 도메인 타입, 7대 카테고리 194개 실제 현장 품목 시드 및 초기 창고 샘플 데이터 전담.
2. **`realtime-sync-engineer`**: Supabase Realtime ↔ LocalStorage + `BroadcastChannel` 듀얼 모드 어댑터, 기기 PIN/QR 페어링 토큰 인증, `일일총계.xlsx` 엑셀 다운로드 엔진 전담.
3. **`admin-erp-builder`**: 사무실용 PC 웹 관제(`/admin/production`, `/admin/inventory`, `/admin/shipments`, `/admin/items`, `/admin/devices`) 및 상단 `[/field 새 창 열기]` 시연 런처 전담.
4. **`field-pwa-builder`**: 현장 작업자용 태블릿/스마트폰 키오스크 PWA(`/field/pair`, `/field/work`), 유성매직 마대 표기 대형 카드, Undo 토스트, 한글 초성/코드 검색, 쓰레기 다회차 계근 전담.
5. **`lucian-uxui-specialist`**: `https://github.com/Seokwoooo/lucian-uxui-prompt?v=2` (`lucian-uxui` CLI) 카탈로그에서 실제 요소를 검색·추출하여 `--ux-*` 테마 토큰 매핑, 스프링/이지 모션 보존, MIT 라이선스 주석 명시, 모바일/키보드/접근성 UI/UX 최적화 전담.
6. **`qa-ledger-verifier`**: `tsc --noEmit`, `npm run build`, 수불 원장 무결성, 듀얼 창 실시간 연동 및 한영 병기 전수 검증 전담.

---

## 4. Plan Mode & Verification 원칙
- 사용자 요청에 의한 신규 기능/수정 작업 시 사전 계획 및 승인 절차를 준수한다.
- 모든 코드 수정 직후 반드시 타입 검사(`npx tsc --noEmit`) 및 프로덕션 빌드(`npm run build`)를 자체 수행하여 무결성을 입증한 뒤 완료 보고한다.
