# 옛 운영 화면

먼저 볼 파일: `apps/web/src/legacy/legacyApi.ts`, `apps/web/src/router.tsx`

## 함정

- `legacyApi.ts`는 응답을 스키마로 검사하지 않는다. 서버 응답 모양을 바꿔도 타입 검사에 걸리지 않으니 화면을 직접 확인한다.
- 밖에서도 쓰는 파일이 있다: `ui.tsx`, `notify-bell.tsx`(공용 부품이 import), `checkout-benefits.tsx`, `money.ts`, `payments.ts`(주문서 · 주문 화면이 import).
- 금액은 음수 · 소수가 있어 `formatWon` 대신 `money.ts`를 쓴다.

## 이어지는 폴더

`apps/web/src/components`, `apps/web/src/routes`, `apps/web/src/api`
