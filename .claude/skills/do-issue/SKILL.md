---
name: do-issue
description: 승인된 PRD 하나를 받아 구현, 리뷰, 검사까지 사람에게 묻지 않고 끝내고 합칠 준비가 된 브랜치로 남긴다. "/do-issue docs/prds/low-stock.md", "이 PRD 맡아줘" 요청에 쓴다. PRD가 없으면 쓰지 않는다(먼저 /interview, /prd). 합치는 일에는 쓰지 않는다.
argument-hint: <PRD 경로>
hooks:
  Stop:
    - hooks:
        - type: command
          command: node "$CLAUDE_PROJECT_DIR/.claude/hooks/verify-before-stop.mjs"
          timeout: 600
---

# PRD 하나 끝내기

PRD: `$ARGUMENTS`

## 규칙

- PRD는 사람이 이미 승인했다. 승인을 다시 받지 않고, 끝날 때까지 묻지 않는다.
- PRD에 없는 작은 것은 PRD의 목표와 지금 코드의 방식에 맞게 스스로 정하고, 보고의 「스스로 정한 것」에 적는다.
- 그대로 가면 돈 · 권한 · 데이터가 잘못될 때만 멈춘다. PRD 파일이 없거나 PRD끼리 어긋날 때도 멈춘다.
- PRD에 적힌 것만 만든다. PRD는 고치지 않는다.
- 지금 폴더와 지금 브랜치에서만 일한다. 다른 브랜치에 합치거나 push하지 않는다. 합치는 것은 사람이 정한다.

## 순서

1. **준비**: PRD 파일이 이 작업 폴더에 없으면, 원래 폴더의 브랜치(`git worktree list`의 첫 줄)를 `git merge`로 받는다. PRD를 읽는다. `git rev-parse HEAD`를 시작점으로 적어 둔다. `node_modules`가 없으면 `npm ci`를 돌린다.
2. **구현**: `/implement`의 순서대로 PRD 전체를 만든다. 테스트는 `TESTING.md`를 따른다. 끝나면 커밋한다.
3. **리뷰**: `/review-work`의 순서대로 시작점부터 리뷰한다. 확인 담당이 「맞음」으로 판정한 지적만 고치고 커밋한다. 리뷰는 한 번만 돌린다.
4. **검사**: 커밋한 뒤 `npm run ci`를 돌린다. 실패하면 로그를 보고 고쳐 다시 돌린다. 두 번 고쳐도 실패하면 멈춘다. 이것과 따로, 끝내려 할 때마다 Hook이 `npm run verify`를 돌려 실패하면 돌려보낸다.
5. **보고**: 아래 모양으로 끝낸다.

다른 세션이 맡긴 일이면 단계가 끝날 때마다 그 세션에 한 줄로 알리고(예: `low-stock · 2 구현 끝 · 리뷰 시작`), 마지막 보고도 보낸다.

## 보고 모양

- 결과: 「합칠 준비 됨」 또는 「멈춤」과 이유
- 브랜치와 마지막 커밋
- 만든 것 두세 줄, 화면에서 볼 곳
- 스스로 정한 것
- 리뷰: 맞는 지적 몇 개 중 몇 개를 고쳤나, `npm run ci` 결과
- 확인하지 못한 것
