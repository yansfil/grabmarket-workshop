# 알림 (옛 방식)

먼저 볼 파일: `apps/api/src/notifications/notificationQueue.ts`, `apps/api/src/notifications/notificationWorker.ts`

## 함정

- 실제 외부 발송은 없다. 알림톡은 `apps/api/src/partners`의 가짜 채널에 기록된다.
- 끝자리가 0인 번호는 알림톡이 항상 실패한다. 알림함에는 들어가고 대기열은 `failed`가 되며, 다시 보내도 같은 결과다.
- 예외가 난 경우만 다시 시도한다. 알림톡 실패 결과는 바로 `failed`다.
- 주문 알림은 수신 설정으로 끌 수 없다.
- 작업자는 서버 프로세스에서만 돈다. 테스트에서는 `processDue`를 직접 부른다.
- `listen`은 프로세스에서 한 번만 등록된다.

## 이어지는 폴더

`apps/api/src/legacy`(이벤트 · 종류 이름표), `apps/api/src/partners`, `apps/api/src/batch`(오래된 알림 정리)
