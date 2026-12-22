# 주문서 · 결제 (옛 방식)

먼저 볼 파일: `apps/api/src/checkout/application/checkoutService.ts`, `apps/api/src/checkout/application/checkoutQuote.ts`

## 함정

- 결제 길이 둘이다. 쿠폰 · 포인트가 없으면 `OrderService.place`를 타고, 있으면 여기서 주문 · 재고 표에 직접 쓴다. 주문 생성 규칙을 바꾸면 두 곳을 같이 고친다.
- 직접 쓰는 길은 `InventoryService`를 거치지 않고, 시각도 `Clock` 대신 `new Date()`를 읽는다.
- 같은 멱등 키를 다시 보내면 직접 쓰는 길은 내용을 비교하지 않고 기존 주문을 돌려준다. `OrderService.place`는 내용이 다르면 거절한다.
- 재고를 두 번 본다. 제휴 포인트 잔액 확인을 기다리는 동안 줄 수 있어 `tx` 안의 재확인을 빼면 안 된다.
- 결제사 승인은 `tx` 안에서 부른다. 지금은 가짜 결제사가 같은 SQLite에 써서 같이 롤백되지만, 실제 외부 호출로 바꾸면 롤백되지 않는다.

## 이어지는 폴더

`apps/api/src/orders`, `apps/api/src/inventory`, `apps/api/src/coupons`, `apps/api/src/points`, `apps/api/src/partners`, `apps/api/src/legacy`
