// Stop Hook: PRD를 보고 구현한 세션이면, 그 PRD가 docs/prds/에 올라갔는지 본다.
// 표준 입력으로 Hook 입력 JSON을 받는다. 빠졌으면 종료 코드 2와 할 일을 돌려준다.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0); // 한 번 돌려보냈으면 다시 막지 않는다

const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
const inRepo = (path) => relative(root, path).split(sep).join("/");

// 1. 세션 기록의 도구 호출(Read · Bash · Skill · Edit ...)에서 이 세션이 본 PRD와 고친 코드를 찾는다
const features = new Set();
let editedCode = false;
for (const line of readFileSync(input.transcript_path, "utf8").split("\n")) {
  if (!line.includes('"tool_use"')) continue;
  const content = JSON.parse(line).message?.content;
  if (!Array.isArray(content)) continue;
  for (const use of content) {
    if (use.type !== "tool_use") continue;
    for (const [, feature] of JSON.stringify(use.input).replace(/\\+/g, "/").matchAll(/\.work\/([\w가-힣.-]+)\/prd\.md/g)) features.add(feature);
    if (!/^(Edit|Write)$/.test(use.name)) continue;
    if (!/^(\.work|docs|\.\.)\//.test(inRepo(use.input.file_path))) editedCode = true;
  }
}
if (!editedCode || features.size === 0) process.exit(0); // PRD로 구현한 세션이 아니다

// 2. docs/prds/에 같은 기능의 PRD가 있고, 결정 번호가 다 있는지 본다
const dir = join(root, "docs/prds");
const docs = existsSync(dir)
  ? readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => ({ file: `docs/prds/${f}`, text: readFileSync(join(dir, f), "utf8") }))
  : [];
const problems = [];
for (const feature of features) {
  const work = join(root, ".work", feature);
  const doc = docs.find((d) => d.text.includes(feature));
  if (!doc) {
    problems.push(`.work/${feature}/prd.md로 구현했는데 docs/prds/에 없다. 올리고 끝내라.`);
    continue;
  }
  const decisions = join(work, "decisions.md");
  const ids = existsSync(decisions) ? new Set(readFileSync(decisions, "utf8").match(/\bD-\d+\b/g)) : [];
  const missing = [...ids].filter((id) => !doc.text.includes(id));
  if (missing.length) problems.push(`${doc.file}에 ${missing.join(", ")}이 없다. 적고 끝내라.`);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(2);
}
