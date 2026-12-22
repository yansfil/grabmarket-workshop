# 계약

먼저 볼 파일: `packages/contracts/src/endpoints.ts`, `packages/contracts/src/generate.ts`

## 함정

- 스키마를 바꾸면 `npm run gen`으로 `packages/contracts/generated`를 다시 만들어 함께 커밋한다. 다르면 테스트가 실패한다.
- `packages/contracts/src/generate.test.ts`의 타입 일치 검사는 `expectTypeOf`라 `npm test`가 아니라 타입 검사에서만 걸린다.
- 파일 본문(사진)은 `generate.ts`의 `BINARY_BODIES`에 그 스키마 객체를 등록해야 한다.
- 옛 API 경로는 이 계약 표에 없다.

## 이어지는 폴더

`apps/api/src`, `apps/web/src/api`
