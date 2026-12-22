# DB

먼저 볼 파일: `packages/db/src/migrate.ts`, `packages/db/migrations`

## 함정

- 마이그레이션은 서버가 뜰 때 자동으로 적용된다.
- 이미 적용한 파일의 내용이 바뀌면 체크섬이 달라 서버가 뜨지 않는다. 새 번호 파일을 만든다.
- 트랜잭션은 파일마다 따로다. 뒤 번호가 실패해도 앞 번호는 적용된 채 남는다.
- 표를 더하면 `packages/db/src/migrate.test.ts`의 표 이름 목록도 고친다.

## 이어지는 폴더

`apps/api/src`(기동 · 시드), `packages/shared`
