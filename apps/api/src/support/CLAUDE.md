# 상담

먼저 볼 파일: `apps/api/src/support/application/support-service.ts`, `apps/api/src/support/application/refund-service.ts`, `apps/api/src/support/domain/refund.ts`

## 함정

- 부분 환불은 미리보기만 있고 실행이 없다. 그래서 `apps/api/src/support/infra/sqlite-refund-records.ts`는 환불한 수량을 항상 0으로 준다. 실행을 만들면 여기부터 고친다.
- 반품 수량은 승인된 것뿐 아니라 신청 중인 것도 뺀다.
- 환불 정책을 바꾸기 전에 `docs/adr`의 결정을 읽는다.

## 이어지는 폴더

`apps/api/src/partners`(결제 · 택배 · 알림톡), `apps/api/src/reviews`(신고 처리), `apps/api/src/mcp`(문의 조회)
