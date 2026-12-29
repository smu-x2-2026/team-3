// 웹 전체를 HTML 파일 하나로 묶는다. Node.js가 없는 컴퓨터에서도 더블클릭하면 열린다.
// 쓰는 법: node release/make-html.mjs   (먼저 npm.cmd run db:seed로 자료를 넣어 둔다)
// 화면과 계산은 웹과 같은 코드를 쓴다. 서버가 하던 일(app/api)도 브라우저 안에서 돌린다. KEY는 넣지 않는다.
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";
import { loadPlaces } from "../db/trips.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "release", "befseoul-v1.0.html");
const need = createRequire(join(root, "package.json"));
const read = (path) => readFileSync(join(root, path), "utf8");
const json = (path) => JSON.parse(read(path));
const safe = (text) => text.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

// 1. 여행 자료. 웹의 lib/server-trips.ts와 같은 방법으로 읽는다.
if (!existsSync(join(root, ".pgdata"))) throw new Error("여행 자료가 없어요. 먼저 npm.cmd run db:seed를 실행해 주세요.");
const db = await PGlite.create(join(root, ".pgdata"));
const places = await loadPlaces(db, json("data/conditions.json"), json("data/plan-rules.json"), json("data/bars.json"), json("data/seoul/photos.json"), {
  picked: json("data/place-tips.json"), visit: json("data/seoul/visit_tips.json"), parking: json("data/seoul/parking.json"),
  missing: json("data/seoul/missing-needs.json"), written: json("data/short-tips.json"),
}, json("data/detail-notes.json"));
await db.close();
if (!places.length) throw new Error("여행 자료가 비어 있어요.");

// 2. 브라우저에서 쓸 수 없는 것만 바꿔 끼운다.
const logo = `data:image/png;base64,${readFileSync(join(root, "public/logo.png")).toString("base64")}`;
const swapped = {
  "next/image": `const { jsx } = require("react/jsx-runtime");
    exports.__esModule = true;
    exports.default = ({ fill, unoptimized, priority, src, style, ...rest }) => jsx("img", { ...rest, src: src === "/logo.png" ? ${JSON.stringify(logo)} : src, style: fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style });`,
  "lib/server-trips.ts": `class NoDataError extends Error {}
    exports.NoDataError = NoDataError;
    const places = JSON.parse(document.getElementById("places").textContent);
    exports.getPlaces = async () => places;`,
  "start": `const { createElement } = require("react");
    const page = require("app/page.tsx").default;
    const api = { "/api/recommend": require("app/api/recommend/route.ts").POST, "/api/places": require("app/api/places/route.ts").GET };
    const real = window.fetch.bind(window);
    window.fetch = async (to, options) => {
      const url = new URL(String(to), "http://localhost");
      const answer = String(to).startsWith("/api/") && api[url.pathname];
      if (!answer) return real(to, options);
      await new Promise((done) => setTimeout(done, 60)); // "짜고 있어요" 화면이 먼저 보이게 한다
      options?.signal?.throwIfAborted();
      return answer(new Request(url, { method: options?.method, headers: options?.headers, body: options?.body }));
    };
    require("react-dom/client").createRoot(document.getElementById("app")).render(createElement(page));`,
};
const packages = {
  "react": "react/cjs/react.production.js", "react/jsx-runtime": "react/cjs/react-jsx-runtime.production.js",
  "react-dom": "react-dom/cjs/react-dom.production.js", "react-dom/client": "react-dom/cjs/react-dom-client.production.js", "scheduler": "scheduler/cjs/scheduler.production.js",
};

// 3. 첫 화면에서 시작해 쓰는 파일을 모두 모은다.
const modules = new Map();
const find = (from, name) => {
  if (name in swapped || name in packages) return name;
  if (!name.startsWith(".")) {
    if (existsSync(join(root, name))) return name;
    throw new Error(`${from}에서 쓰는 ${name}을 묶을 수 없어요.`);
  }
  const base = join(root, dirname(from), name);
  const file = [base, `${base}.ts`, `${base}.tsx`].find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) throw new Error(`${from}에서 쓰는 ${name}을 찾지 못했어요.`);
  return relative(root, file).replaceAll("\\", "/");
};
function add(id) {
  if (modules.has(id)) return;
  let code = swapped[id];
  if (id in packages) code = readFileSync(join(dirname(need.resolve(`${id.split("/")[0]}/package.json`)), "..", packages[id]), "utf8");
  else if (!code && id.endsWith(".json")) code = `module.exports = ${JSON.stringify(json(id))};`;
  else if (!code) {
    code = ts.transpileModule(read(id), { fileName: id, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  }
  modules.set(id, "");
  code = code.replace(/\brequire\("([^"]+)"\)/g, (_, name) => {
    const found = find(id, name);
    add(found);
    return `require(${JSON.stringify(found)})`;
  });
  modules.set(id, code);
}
add("start");

// 4. 디자인(CSS)
const { default: postcss } = await import(new URL(`file:///${need.resolve("postcss").replaceAll("\\", "/")}`).href);
const css = (await postcss([need("@tailwindcss/postcss")({ base: root, optimize: true })]).process(read("app/globals.css"), { from: join(root, "app/globals.css") })).css;

// 5. 파일 하나로 쓴다.
const brand = json("data/brand.json");
const code = [...modules].map(([id, text]) => `${JSON.stringify(id)}: function (module, exports, require, process) {\n${text}\n}`).join(",\n");
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${brand.name} - ${brand.slogan}</title>
<link rel="icon" href="${logo}">
<style>${css}</style>
</head>
<body class="font-sans leading-normal antialiased">
<div id="app"></div>
<noscript>자바스크립트를 켜야 볼 수 있어요.</noscript>
<script type="application/json" id="places">${JSON.stringify(places).replaceAll("<", "\\u003c")}</script>
<script>
(() => {
const files = {
${safe(code)}
};
const made = {};
const load = (id) => {
  if (!made[id]) { made[id] = { exports: {} }; files[id](made[id], made[id].exports, load, { env: { NODE_ENV: "production" } }); }
  return made[id].exports;
};
load("start");
})();
</script>
</body>
</html>
`;
writeFileSync(out, html);
console.log(`${relative(root, out)} 만듦: 장소 ${places.length}곳, 코드 ${modules.size}개, ${(Buffer.byteLength(html) / 1048576).toFixed(1)}MB`);
