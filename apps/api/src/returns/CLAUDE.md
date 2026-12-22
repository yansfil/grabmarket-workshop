# 반품 · 교환 (옛 방식)

먼저 볼 파일: `apps/api/src/returns/returnManager.ts`, `apps/api/src/returns/domain/returnPolicy.ts`

## 함정

- 환불액은 상품 단가 × 수량이다. 쿠폰 할인 몫 때문에 카드 남은 금액과 안 돌려준 포인트를 넘으면 `RETURN_REFUND_OVER_PAID`로 승인이 거절된다.
- 카드에서 먼저 돌려주고 남는 금액만 포인트로 돌려준다.
- 교환은 환불 0원이고 재고를 되돌리지 않는다.
- 결제 내역이 없는 주문은 결제사 · 포인트를 건드리지 않고 금액만 적는다.
- 환불 · 결제 정책을 바꾸기 전에 `docs/adr`를 읽는다.

## 이어지는 폴더

`apps/api/src/partners`, `apps/api/src/points`, `apps/api/src/inventory`, `apps/api/src/batch`(교환 재배송 동기화)
