# 그랩마켓

## 목적

가상의 교육용 쇼핑몰: API 서버(Express 5)와 웹(React + Vite)을 npm workspaces로 묶은 레포.

## 자주 쓰는 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버. API 127.0.0.1:3001 (`/api/health`), 웹 127.0.0.1:5173 |
| `npm test` | 테스트만 |
| `npm run db:reset` | DB를 지우고 마이그레이션 + 시드 |
| `npm run gen` | `packages/contracts`의 생성물 다시 만들기 |
| `npm run verify` | **끝났다고 말하기 전에 돌린다.** 타입 검사, lint, 문서 경로, 테스트, 빌드 |
| `npm run check:docs` | 문서에 적힌 파일 경로가 지금도 있는지 본다 |
| `npm run ci` | 커밋한 뒤 PR 검사와 같은 검사 |

## 코드 지도

| 위치 | 내용 |
| --- | --- |
| `apps/api/src` | API. 진입점 `main.ts`, 조립 `composition.ts`, 환경 변수 `config.ts`, 모듈별 폴더 |
| `apps/web/src` | 웹. 화면 경로 `router.tsx`, 화면 `routes/`, Tailwind 토큰 `styles.css` |
| `packages/contracts` | 요청·응답 zod 스키마, 경로 상수, `generated/`(생성물) |
| `packages/db` | SQLite 연결, `migrations/`, 테스트용 메모리 DB |
| `packages/shared` | `Money`, `Clock` |
| `tests` | API 통합 테스트(supertest) |
| `tools`, `scripts` | 관찰 · 실습 도구, npm 명령의 스크립트 |
| `docs` | 개발 문서(위키) |
| `docs/codemap.md` | 코드맵. 폴더마다 하는 일과 함정 |
| `docs/prds` | 기능마다 무엇을 만드나(PRD) |
| `docs/adr` | 오래 지키는 설계 결정(ADR) |
| `docs/runbooks` | 신고 · 장애가 생기면 따르는 순서(Runbook) |

## 꼭 지킬 것

- DB 스키마는 `packages/db/migrations/`에 다음 번호 파일을 새로 만들어 바꾸고, 기존 파일은 고치지 않는다. ([DB 마이그레이션](docs/DB_마이그레이션_가이드.md))
- 재고 수량은 `InventoryService`로만 바꾼다. ([재고](<docs/재고 관련 주의사항.md>))
- 주문 `status`는 orders 도메인의 전이 함수로만 바꾸고, `paid → preparing → shipping → delivered`를 건너뛰거나 되돌리지 않는다. ([주문 상태](<docs/주문_상태_정리(최종).md>))
- 실패한 기존 테스트의 기대값은 고치지 않고 코드를 고치며, 바뀌는 동작은 새 테스트로 적는다. ([테스트](<docs/테스트 작성 팁.md>))
- 금액은 `@grabmarket/shared`의 `Money`(정수 원)로만 다룬다. ([개발 가이드](docs/개발가이드.md))
- 현재 시각은 주입받은 `Clock`의 `now()`로만 읽고 `new Date()`를 직접 부르지 않는다. ([개발 가이드](docs/개발가이드.md))
- 도메인 객체를 응답 DTO로 바꾸는 일은 `web` 계층의 mapper에서만 한다. ([개발 가이드](docs/개발가이드.md))
- 의존성은 `apps/api/src/composition.ts`에서만 `new` 하고 생성자로 넘긴다. ([아키텍처](docs/architecture.md))
- 고객 ID는 세션에서만 읽고, 요청 본문·쿼리·경로의 값은 쓰지 않는다. ([보안](docs/보안체크리스트_v2.md))
- 남의 주문 번호로 들어오면 404로 답한다. ([보안](docs/보안체크리스트_v2.md))
- `.env`는 커밋하지 않는다. ([보안](docs/보안체크리스트_v2.md))
- 서버는 127.0.0.1에만 바인딩한다. ([보안](docs/보안체크리스트_v2.md))

## 더 보기

- 이슈 번호(GM-005 등)로 일을 맡으면 `tools/setup/issues/<번호>.md`를 먼저 읽는다.
- 처음 띄우거나 시드 계정, npm 명령을 확인할 때는 [README](README.md)를 본다.
- 어느 폴더 · 파일부터 볼지 찾을 때는 [코드맵](docs/codemap.md)을 먼저 본다.
- 모듈 구조, 계층, import 방향, 시드 데이터를 확인할 때는 [아키텍처 개요](docs/architecture.md)를 본다.
- 금액, 시각, API 응답을 다룰 때는 [개발 가이드](docs/개발가이드.md)를 본다.
- DB 스키마를 바꿀 때는 [DB 마이그레이션 가이드](docs/DB_마이그레이션_가이드.md)를 본다.
- 재고를 바꾸는 코드를 만질 때는 [재고 관련 주의사항](<docs/재고 관련 주의사항.md>)을 본다.
- 주문 상태를 다룰 때는 [주문 상태 정리](<docs/주문_상태_정리(최종).md>)를 본다.
- 환불 · 결제 · 정산 정책을 바꿀 때는 [docs/adr/](docs/adr/)의 결정을 먼저 읽고, 다르게 하려면 먼저 묻는다.
- 오래 지킬 결정을 새로 정했으면 [ADR 쓰는 법](docs/adr/README.md)의 틀로 남긴다.
- 환불 금액이 틀렸다는 신고가 오면 [Runbook](docs/runbooks/환불-금액-신고-조사.md)의 순서를 따른다.
- 테스트를 쓰거나 고칠 때는 [테스트 작성 팁](<docs/테스트 작성 팁.md>)을 본다.
- 테스트에 어떤 경우와 기대값을 담을지 정할 때는 [TESTING.md](TESTING.md)를 본다.
- 코드를 리뷰할 때는 [REVIEW.md](REVIEW.md)를 본다.
- 인증, 권한, 고객 데이터를 다룰 때는 [보안 체크리스트](docs/보안체크리스트_v2.md)를 본다.
- 팀에 처음 합류했을 때는 [온보딩](docs/온보딩.md)을 본다.

## 코드 찾기

- 문구 · 설정 키 · 함수 이름은 grep으로 찾고, 찾은 줄의 둘레만 읽는다.
- 여러 줄에 걸친 모양을 찾거나 한꺼번에 바꿀 때는 ast-grep을 쓴다. 바꾸기 전에 diff를 먼저 본다.
- 같은 이름이 많아 결과가 섞이면 LSP의 참조 찾기로 가린다. `any`가 많은 옛 코드는 놓칠 수 있어 grep으로 한 번 더 본다.
- ast-grep이나 LSP가 없는 PC에서는 grep으로 찾는다.

## 작업물
- 작업하면서 나오는 중간 결과물 · 기록 · 아티팩트(조사 메모, 계획, 인계 메모 등)는 .work/ 아래에 저장한다.
- .work/는 .gitignore에 넣어 git에 올리지 않는다.
