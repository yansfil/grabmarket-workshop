# 배송 (옛 방식)

먼저 볼 파일: `apps/api/src/delivery/deliveryManager.ts`, `apps/api/src/delivery/domain/trackingSteps.ts`

## 함정

- 배송 진행과 완료는 택배사 수신이 아니라 등록 시각에서 흐른 시간으로 계산한다. 배치의 동기화가 돌아야 주문이 배송완료가 된다.
- 송장은 `shipments`와 택배사 쪽 `partner_parcels` 두 곳에 저장된다. 배송 완료 때는 `shipments`만 갱신한다.
- `trackingSteps.ts`는 `apps/api/src/partners`도 쓴다. 단계를 바꾸면 상담원 화면의 택배 조회도 바뀐다.
- `shipment.delivered` 알림이 실패해도 동기화의 실패 건수에 잡히지 않는다(`emit`이 삼킨다).

## 이어지는 폴더

`apps/api/src/partners`, `apps/api/src/orders`(상태 전이), `apps/api/src/batch`, `apps/api/src/notifications`
