// Stop Hook (/codemap이 건다): 끝내려는 순간 체크리스트의 빈 칸을 센다. 남았으면 남은 폴더를 알려 주고 돌려보낸다.
// once: true라서 막는 동안에는 계속 돌고, 한 번 통과하면 이 대화에서 빠진다.
// 돌려보내도 빈 칸이 줄지 않는 일이 세 번 이어지면, 끝없이 돌지 않게 알리고 끝낸다.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAX_STUCK = 3;
const input = JSON.parse(readFileSync(0, "utf8"));
const memo = join(tmpdir(), `codemap-left-${input.session_id}`); // 지난번에 남은 칸 수
const checklist = join(process.env.CLAUDE_PROJECT_DIR ?? input.cwd, ".work/codemap/checklist.md");

// 1. 빈 칸(- [ ])을 센다
const text = existsSync(checklist) ? readFileSync(checklist, "utf8") : "";
const left = [...text.matchAll(/^\s*- \[ \] (.+)$/gm)].map((m) => m[1].trim());
const done = /^\s*- \[x\]/im.test(text);
if (done && left.length === 0) {
  rmSync(memo, { force: true });
  process.exit(0); // 다 채웠다
}

// 2. 돌려보낸 뒤로 줄었는지 본다
const last = existsSync(memo) ? JSON.parse(readFileSync(memo, "utf8")) : { left: Infinity, stuck: 0 };
const stuck = left.length < (last.left ?? Infinity) ? 0 : last.stuck + 1;
if (stuck >= MAX_STUCK) {
  rmSync(memo, { force: true });
  console.log(JSON.stringify({ systemMessage: `코드맵 체크리스트에 ${left.length}칸이 빈 채로 끝냈어요.` }));
  process.exit(0);
}
writeFileSync(memo, JSON.stringify({ left: left.length, stuck }));

// 3. 돌려보낸다
console.error(left.length ? `아직 조사하지 않은 폴더가 ${left.length}곳 남았다. 조사하고 체크한 뒤 끝내라.\n${left.map((x) => `- ${x}`).join("\n")}` : "체크리스트가 없다. .work/codemap/checklist.md에 폴더 목록부터 만들어라.");
process.exit(2);
