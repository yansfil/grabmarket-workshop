# 옛 기능 연결부

먼저 볼 파일: `apps/api/src/legacy/legacyBootstrap.ts`, `apps/api/src/legacy/orderHooks.ts`, `apps/api/src/legacy/legacyUtils.ts`

## 함정

- `initLegacy`는 전역 DB · 서비스를 덮어쓴다. 앱 조립과 시드(`apps/api/src/legacy/legacySeed.ts`)가 모두 부른다.
- `orderHooks.ts`는 `composition.ts`에서 `OrderService`의 취소 리스너로 들어가 취소 `tx` 안에서 돈다. 여기서 예외가 나면 취소 전체가 되돌아간다.
- 반대로 `emit`으로 보낸 이벤트의 예외는 삼켜지고 로그만 남는다.
- 결제 내역이 없는 주문을 취소하면 결제사를 부르지 않고 전액 환불된 내역 한 줄을 만든다.
- 라우트는 `LegacyRoutes`의 등록 순서를 따른다. 작업자 · 스케줄러는 `startLegacyWorkers`를 불러야 켜진다.

## 이어지는 폴더

`apps/api/src/orders`, `apps/api/src/points`, `apps/api/src/coupons`, `apps/api/src/notifications`, `apps/api/src/batch`
