#!/usr/bin/env node
// fetch_web.mjs — CLI 入口：調用 fetchWeb 抓取網頁文章內容
//
// 用法：
//   node fetch_web.mjs <url> [outputPath] [--method=auto|curl|playwright|playwright-headed|camofox] [--allow-headed]
//
// 預設不升級到 Playwright 有頭階（會在桌面開出可見之瀏覽器視窗）：傳 allowHeaded:false 給 fetchWeb，
// 該階於 attempts 留一列 status:'skipped'、reason:'headed-not-allowed'，Camofox（無頭）照常可升。
// 使用者在場且同意開視窗時才加 --allow-headed；--method=playwright-headed 亦須同時加 --allow-headed。

import { fetchWeb } from "./fetchWeb.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

// Windows reserved-device-name guard — 避免 fs 寫入 nul/con/prn 等產生無法刪除的檔案
const _WIN_RESERVED_RE = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
function _guardPath(p) {
  if (_WIN_RESERVED_RE.test(p.replace(/.*[/\\]/, '')))
    throw new Error(`禁止寫入 Windows 保留裝置名稱: ${p}`);
}

// ---------- 解析參數 ----------
const USAGE =
  "用法: node fetch_web.mjs <url> [outputPath] [--method=auto|curl|playwright|playwright-headed|camofox] [--allow-headed]";
const args = process.argv.slice(2);

if (args.length === 0) {
  console.error(USAGE);
  process.exit(1);
}

let url = "";
let outputPath = "";
let method = "auto";
let allowHeaded = false;

for (const arg of args) {
  if (arg.startsWith("--method=")) {
    method = arg.slice("--method=".length);
  } else if (arg === "--allow-headed") {
    allowHeaded = true;
  } else if (arg.startsWith("--")) {
    console.error("錯誤: 不認得的旗標 " + arg + "\n" + USAGE);
    process.exit(1);
  } else if (!url) {
    url = arg;
  } else if (!outputPath) {
    outputPath = arg;
  }
}

if (!url) {
  console.error("錯誤: 未提供 URL");
  process.exit(1);
}

// ---------- 執行 ----------
const result = await fetchWeb(url, { method, allowHeaded });

if (outputPath) {
  _guardPath(outputPath);
  const dir = dirname(outputPath);
  if (dir && dir !== '.') mkdirSync(dir, { recursive: true });
  writeFileSync(outputPath, JSON.stringify(result, null, 2), "utf-8");
  console.log(
    result.status === "success"
      ? "OK (" + result.method + "): " + result.contentLength + " chars -> " + outputPath
      : "FAIL: " + result.message + " -> " + outputPath
  );
} else {
  console.log(JSON.stringify(result, null, 2));
}

process.exit(result.status === "success" ? 0 : 1);
