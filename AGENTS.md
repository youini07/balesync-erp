# BaleSync ERP Workspace Rules (`AGENTS.md`)

1. 작업 전 반드시 루트의 `orchestration.md`를 확인하고 최상위 아키텍처·재고원장 무결성 규칙을 따르십시오.
2. 모든 화면의 카테고리, 테이블 헤더, 상태 배지, 품목명은 반드시 `한글 (English)` 병기 원칙을 준수하십시오.
3. 재고 수량은 오직 `stock_ledger` 수불 원장 트랜잭션(`PRODUCTION`, `SHIPMENT`, `ADJUSTMENT`)을 통해서만 증감되어야 합니다.
4. UI/UX 인터랙티브 요소 추가 및 개선 시 `.agents/plugins/balesync-harness/agents/lucian-uxui-specialist.md` 지침 및 `lucian-uxui` 스킬 CLI를 활용하여 고대비 물류 테마(`Slate-900` + Blue/Emerald)와 `--ux-*` 토큰 일관성을 유지하십시오.
5. 코드 작성 후 반드시 `npx tsc --noEmit`과 `npm run build`를 통과시켜야 합니다.
