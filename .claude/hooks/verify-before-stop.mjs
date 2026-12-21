#!/usr/bin/env node
// Stop Hook (/do-issue가 건다): 끝내려는 순간 npm run verify를 직접 돌린다.
// 실패하면 로그 끝을 주고 돌려보낸다. 같은 코드 상태는 다시 돌리지 않고, 돌려보내기는 3번까지다.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAX_BLOCKS = 3;
const input = JSON.parse(readFileSync(0, "utf8"));
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
const sha1 = (text) => createHash("sha1").update(text).digest("hex");

function git(...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git ${args[0]} 실패: ${result.stderr ?? result.error}`);
  return result.stdout;
}

// 의존성을 깔기 전(PRD를 읽다 멈춘 때)에는 검사할 코드가 없다
if (!existsSync(join(root, "node_modules"))) process.exit(0);

// 지금 코드 상태의 지문: 커밋 + 커밋하지 않은 변경 + 새 파일
const hash = createHash("sha1").update(git("rev-parse", "HEAD")).update(git("diff", "HEAD"));
for (const name of git("ls-files", "-o", "--exclude-standard", "-z").split("\0").filter(Boolean)) hash.update(name).update(readFileSync(join(root, name)));
const state = hash.digest("hex");

const passFile = join(tmpdir(), `grabmarket-verify-pass-${sha1(root).slice(0, 8)}`);
if (existsSync(passFile) && readFileSync(passFile, "utf8") === state) process.exit(0);

// npm을 거치지 않고 지금 node로 돌려 Mac과 Windows가 같게 돈다
const run = spawnSync(process.execPath, ["scripts/verify.mjs"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (run.status === 0) {
  writeFileSync(passFile, state);
  process.exit(0);
}

const countFile = join(tmpdir(), `grabmarket-verify-blocks-${input.session_id}`);
const blocks = existsSync(countFile) ? Number(readFileSync(countFile, "utf8")) : 0;
if (blocks >= MAX_BLOCKS) {
  console.log(JSON.stringify({ systemMessage: `npm run verify가 ${MAX_BLOCKS}번 돌려보낸 뒤에도 실패합니다. 실패한 채로 끝냈어요.` }));
  process.exit(0);
}
writeFileSync(countFile, String(blocks + 1));
const tail = `${run.stdout}\n${run.stderr}`.trim().split("\n").slice(-40).join("\n");
console.log(JSON.stringify({ decision: "block", reason: `npm run verify가 실패해서 아직 끝낼 수 없어요(${blocks + 1}/${MAX_BLOCKS}번째 돌려보냄). 아래 실패를 고치세요. 테스트의 기대값을 약하게 고치지 마세요.\n\n${tail}` }));
