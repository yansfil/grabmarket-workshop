// CI: 문서에 적은 파일 경로가 지금 레포에 있는지 본다. 없으면 목록을 찍고 실패한다.
// docs/와 CLAUDE.md만 본다. 아직 커밋하지 않은 새 문서도 본다. 레포 루트 기준 경로만, 첫 칸이 레포에 있는 폴더일 때만 경로로 여긴다.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const tops = new Set(readdirSync(".", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name));
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "docs/*.md", "CLAUDE.md", "*/CLAUDE.md"], { encoding: "utf8" }).split("\0").filter((file) => file && existsSync(file));

// 백틱으로 감싼 경로와, ADR 머리말의 code: 아래에 「- 경로」로 적은 것
const PATH = /(?:`|^ {2}- )([\w.@-]+(?:\/[\w.@-]+)+)\/?(?:`|$)/g;

let checked = 0;
const dead = [];
for (const file of files) {
  readFileSync(file, "utf8").split(/\r?\n/).forEach((line, i) => {
    for (const [, path] of line.matchAll(PATH)) {
      if (!tops.has(path.split("/")[0])) continue;
      checked += 1;
      if (!existsSync(path)) dead.push(`${file}:${i + 1}  ${path}`);
    }
  });
}
if (dead.length) {
  console.error(`문서가 없는 파일을 가리킨다 (${dead.length}곳)\n${dead.map((d) => `  ✗ ${d}`).join("\n")}`);
  process.exit(1);
}
console.log(`✓ 문서 ${files.length}개, 경로 ${checked}개가 모두 있다`);
