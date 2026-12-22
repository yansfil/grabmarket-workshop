# 코드맵

코드를 열기 전에 보는 지도다. 계층 규칙은 [아키텍처 개요](architecture.md)를 본다.
"(길잡이)"가 붙은 폴더에는 함정을 적은 `CLAUDE.md`가 있다.

## 어디에 무엇이 있나

### API: 맨 위와 새 방식(4계층)

- `apps/api/src`: 진입점 `apps/api/src/main.ts`, 조립 `apps/api/src/composition.ts`, 환경 변수 `apps/api/src/config.ts`
- `apps/api/src/auth`: 로그인 · 세션. `apps/api/src/auth/application/auth-service.ts`
- `apps/api/src/catalog`: 상품 검색 · 상세 · 자동완성. `apps/api/src/catalog/application/catalog-service.ts`
- `apps/api/src/events`: 기획전(데이터는 코드에 있음). `apps/api/src/events/application/event-service.ts`
- `apps/api/src/orders`: 주문 생성 · 취소 · 상태 전이. `apps/api/src/orders/application/order-service.ts`
- `apps/api/src/inventory` (길잡이): 재고 수량 · 이력. `apps/api/src/inventory/application/inventory-service.ts`
- `apps/api/src/reviews`: 리뷰 · 사진 · 신고. `apps/api/src/reviews/application/review-service.ts`
- `apps/api/src/support` (길잡이): 1:1 문의 · 환불 미리보기. `apps/api/src/support/application/support-service.ts`
- `apps/api/src/partners`: 가짜 결제사 · 택배사 · 알림톡 · 포인트사. `apps/api/src/partners/application`
- `apps/api/src/mcp`: 상담원용 읽기 전용 MCP 서버(개발 모드만). `apps/api/src/mcp/web/mcp-controller.ts`
- `apps/api/src/shared`: 트랜잭션 · 오류 · 컨트롤러 공통. `apps/api/src/shared/infra/sqlite-unit-of-work.ts`
- `apps/api/src/seed`: 데모 데이터. `apps/api/src/seed/seed-database.ts`

### API: 옛 방식(`any`, 전역 `legacyUtils`)

- `apps/api/src/legacy` (길잡이): 옛 기능을 앱에 붙임. `apps/api/src/legacy/legacyBootstrap.ts`
- `apps/api/src/checkout` (길잡이): 주문서 견적 · 결제. `apps/api/src/checkout/application/checkoutService.ts`
- `apps/api/src/points` (길잡이): 포인트 잔액 · 원장. `apps/api/src/points/pointManager.ts`
- `apps/api/src/coupons`: 쿠폰 발급 · 적용 · 되돌리기. `apps/api/src/coupons/couponManager.ts`
- `apps/api/src/returns` (길잡이): 반품 · 교환. `apps/api/src/returns/returnManager.ts`
- `apps/api/src/settlement` (길잡이): 정산 · 마감 · 지급 예정. `apps/api/src/settlement/settlementService.ts`
- `apps/api/src/delivery` (길잡이): 송장 · 배송 추적 · 배송지. `apps/api/src/delivery/deliveryManager.ts`
- `apps/api/src/notifications` (길잡이): 알림 대기열 · 알림함. `apps/api/src/notifications/notificationQueue.ts`
- `apps/api/src/batch` (길잡이): 정해진 시각 작업. `apps/api/src/batch/application/jobs.ts`

### 웹

- `apps/web/src`: 진입점 `apps/web/src/main.tsx`, 화면 경로 `apps/web/src/router.tsx`, 토큰 `apps/web/src/styles.css`
- `apps/web/src/api`: 계약 기반 API 호출. `apps/web/src/api/client.ts`
- `apps/web/src/routes`: 화면과 loader · action. `apps/web/src/routes/root.tsx`
- `apps/web/src/layouts`: 레이아웃과 권한 문지기. `apps/web/src/layouts/support-layout.tsx`
- `apps/web/src/components`: 공용 부품. `apps/web/src/components/loaded.tsx`
- `apps/web/src/state`: 장바구니 · 최근 검색어 · 배송지 초안. `apps/web/src/state/persisted-store.ts`
- `apps/web/src/lib`: 포맷 · 검색 조건 · 로그인 경로. `apps/web/src/lib/search-params.ts`
- `apps/web/src/legacy` (길잡이): 옛 운영 화면. `apps/web/src/legacy/legacyApi.ts`
- `apps/web/src/test`: 가짜 API와 앱 렌더 헬퍼. `apps/web/src/test/fake-api.ts`
- `apps/web/src/assets`: 폰트 · 아이콘. 아이콘 이름표는 `apps/web/src/components/icon.tsx`

### 패키지

- `packages/contracts` (길잡이): zod 스키마 · 경로 · 생성물. `packages/contracts/src/endpoints.ts`
- `packages/db` (길잡이): 연결 · 마이그레이션 · 테스트 DB. `packages/db/src/migrate.ts`
- `packages/shared`: `Money`, `Clock`. `packages/shared/src/money.ts`

## 어떻게 이어지나

- 주문(쿠폰 · 포인트 없음): `apps/api/src/orders` → `apps/api/src/inventory`. 옛 주문서는 `apps/api/src/checkout`을 거쳐 같은 길을 탄다.
- 주문(쿠폰 · 포인트 있음): `apps/api/src/checkout`이 `orders` · `inventory` 서비스를 거치지 않고 표를 직접 쓴 뒤 `coupons` · `points` · `partners`를 부른다.
- 취소: `apps/api/src/orders`(재고 복구) → `apps/api/src/legacy/orderHooks.ts`(결제 · 쿠폰 · 포인트) → 알림.
- 반품 승인: `apps/api/src/returns` → `partners`(카드 취소) → `points` → 재고 복구 → `order_payments`.
- 상담원 환불: `apps/api/src/support`에서 금액 미리보기까지만 있다. 실행은 없다.
- 배송: `apps/api/src/delivery`(송장) → `partners`(택배사) → 배치의 동기화 → 배송완료 → 알림.
- 정산: `apps/api/src/batch` → `apps/api/src/settlement`. 일 마감이 실패하면 그날 자동 포인트 소멸도 건너뛴다.
- 알림: 옛 코드의 `emit` → `apps/api/src/notifications` 대기열 → 작업자 → `partners` 알림톡.
- 웹에서 API: 새 화면은 `apps/web/src/api/client.ts`, 옛 화면은 `apps/web/src/legacy/legacyApi.ts`.

## 무엇을 조심하나

- 옛 코드는 전역 DB · 서비스를 쓴다. 한 프로세스에서 앱이나 시드를 다시 만들면 마지막 것이 이긴다.
- 정산과 옛 코드의 하루는 UTC로 자른다. 한국 시간 오전 9시 전에 들어온 주문은 전날 정산에 잡힌다.
- `emit`은 리스너 예외를 삼킨다. 알림 쪽이 실패해도 부른 쪽은 성공한다.
- 알림 작업자와 배치 스케줄러는 `apps/api/src/main.ts`에서만 켜진다. 테스트 · 시드에서는 돌지 않는다.
- `Clock` · `InventoryService` 규칙을 따르지 않는 옛 코드가 있다(`checkout`, `legacy`). 새 코드의 본보기로 삼지 않는다.
- 웹의 `components`와 `routes` 일부가 `apps/web/src/legacy`를 import한다. 옛 화면 파일을 고치면 새 화면도 확인한다.
