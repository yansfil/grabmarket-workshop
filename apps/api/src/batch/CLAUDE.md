# 배치 (옛 방식)

먼저 볼 파일: `apps/api/src/batch/batchRunner.ts`, `apps/api/src/batch/application/jobs.ts`

## 함정

- 시각이 정해진 작업은 같은 실행 키에 `failed` · `skipped` 기록이 있으면 자동으로 다시 돌지 않는다. 관리자 화면에서 수동 실행한다.
- 앞 배치 실패를 보고 건너뛰는 검사는 자동 실행에만 있다. 수동 실행은 그대로 돈다.
- 일 마감은 지난 7일의 빠진 날도 함께 마감한다. 한 날이 실패하면 뒤의 날은 마감하지 않는다.
- 끝나지 않고 남은 `running` 기록은 1시간이 지나야 실패로 바뀐다.
- 스케줄러는 서버 프로세스에서만 돈다.

## 이어지는 폴더

`apps/api/src/settlement`, `apps/api/src/points`, `apps/api/src/delivery`, `apps/api/src/returns`, `apps/api/src/coupons`, `apps/api/src/notifications`
