# 재고

먼저 볼 파일: `apps/api/src/inventory/application/inventory-service.ts`

## 함정

- 마이그레이션 0003이 재고 표를 다시 만들면서 `quantity >= 0` 제약을 뺐다. 음수를 막는 것은 코드의 검사뿐이다.
- 같은 마이그레이션이 더한 `reserved` 열은 API 코드가 읽지도 쓰지도 않는다. 예약 단계는 없고 주문할 때 바로 뺀다.
- `apps/api/src/checkout/application/checkoutService.ts`가 `InventoryService`를 거치지 않고 재고와 이력을 직접 쓴다. 재고 규칙을 바꾸면 거기도 고친다.

## 이어지는 폴더

`apps/api/src/orders`, `apps/api/src/checkout`, `apps/api/src/returns`, `packages/db`
