# 정산 (옛 방식)

먼저 볼 파일: `apps/api/src/settlement/settlementService.ts`, `apps/api/src/settlement/domain/settlementCalc.ts`, `apps/api/src/settlement/infra/settlementQueries.ts`

## 함정

- 일별 · 월별 `net`은 상품 + 배송비 - 쿠폰 - 포인트다. `refunded_amount`를 빼지 않고, `cancelled` 주문만 제외한다.
- 환불은 `apps/api/src/settlement/settlementReports.ts`에서 따로 집계한다.
- 같은 날을 다시 마감하면 `settlement_daily`의 그 날 줄을 지우고 새로 쓴다. 이전 값은 남지 않는다.
- 주문의 날짜는 `created_at`(ISO 문자열) 앞 10자로 자른다. 시간대 처리는 UNKNOWN.
- 월별 합계는 `settlementCalc.ts`의 `monthRow`가 SQL 합계로 따로 계산한다. 정산식을 바꾸면 `settleOrder`와 같이 고친다.

## 이어지는 폴더

`apps/api/src/batch`(일 마감), `apps/api/src/legacy`(공용 함수 · 시드)
